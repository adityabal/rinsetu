"""
SIH26092 - Accounts & sessions (standard library only: sqlite3 + hashlib + secrets)

Registration is tied to the Aadhaar sandbox: a user can only be created with an
OTP-verified transaction id (or explicitly as "unverified", which the UI flags
and prompts to complete later). Passwords are stored as PBKDF2-HMAC-SHA256
hashes with a per-user random salt. Sessions are opaque bearer tokens.
"""

from typing import Optional
import hashlib
import json
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from aadhaar import (AadhaarFormatError, fetch_caste_certificate, get_verified_transaction,
                     normalise_mobile, CATEGORY_LABELS)
from db import connect, row_to_dict

SESSION_DAYS = 7
PBKDF2_ROUNDS = 120_000
VALID_CATEGORIES = {"SC", "ST", "OBC", "GEN"}


class AuthError(ValueError):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), PBKDF2_ROUNDS).hex()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _validate_email(email: Optional[str]) -> Optional[str]:
    if not email:
        return None
    email = email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise AuthError("Please enter a valid email address.")
    return email


def _validate_phone(phone: str) -> str:
    m = normalise_mobile(phone)
    if not re.fullmatch(r"[6-9]\d{9}", m):
        raise AuthError("Please enter a valid 10-digit Indian mobile number.")
    return m


def _validate_password(password: str) -> None:
    if not password or len(password) < 6:
        raise AuthError("Password must be at least 6 characters.")


def public_user(row: dict) -> dict:
    cat = row.get("category")
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row.get("email"),
        "phone": row["phone"],
        "phone_masked": f"XXXXXX{row['phone'][-4:]}",
        "gender": row.get("gender"),
        "dob": row.get("dob"),
        "state": row.get("state"),
        "district": row.get("district"),
        "aadhaar_verified": bool(row.get("aadhaar_verified")),
        "aadhaar_masked": f"XXXX XXXX {row['aadhaar_last4']}" if row.get("aadhaar_last4") else None,
        "aadhaar_verified_at": row.get("aadhaar_verified_at"),
        "category": cat,
        "category_label": CATEGORY_LABELS.get(cat, {}).get("en") if cat else None,
        "category_verified": bool(row.get("category_verified")),
        "category_source": row.get("category_source"),
        "category_certificate_no": row.get("category_certificate_no"),
        "category_issuer": row.get("category_issuer"),
        "category_issue_date": row.get("category_issue_date"),
        "created_at": row.get("created_at"),
    }


# --------------------------------------------------------------------------
# Registration / login
# --------------------------------------------------------------------------
def register(name: str, phone: str, password: str, email: Optional[str] = None,
             aadhaar_txn_id: Optional[str] = None, category_declared: Optional[str] = None,
             gender: Optional[str] = None) -> dict:
    name = (name or "").strip()
    if len(name) < 2:
        raise AuthError("Please enter your full name.")
    phone = _validate_phone(phone)
    email = _validate_email(email)
    _validate_password(password)

    aadhaar_fields = {}
    category_fields = {}
    if aadhaar_txn_id:
        txn = get_verified_transaction(aadhaar_txn_id)
        if txn is None:
            raise AuthError("Aadhaar OTP verification is incomplete or expired. Please verify again.")
        if txn.get("consumed"):
            raise AuthError("This Aadhaar verification has already been used to create an account.", 409)
        kyc = json.loads(txn.get("kyc_json") or "{}")
        aadhaar_fields = {
            "aadhaar_ref": txn["aadhaar_ref"],
            "aadhaar_last4": txn["aadhaar_last4"],
            "aadhaar_verified": 1,
            "aadhaar_verified_at": _now().isoformat(),
            "gender": gender or kyc.get("gender"),
            "dob": kyc.get("dob"),
            "state": kyc.get("state"),
            "district": kyc.get("district"),
        }
        # Category from the (sandbox) DigiLocker certificate if one exists.
        try:
            cert = fetch_caste_certificate(aadhaar_txn_id)
        except AadhaarFormatError as e:
            raise AuthError(str(e))
        if cert.get("found"):
            category_fields = {
                "category": cert["category"],
                "category_verified": 1,
                "category_source": "digilocker-sandbox",
                "category_certificate_no": cert.get("certificate_number"),
                "category_issuer": cert.get("issuing_authority"),
                "category_issue_date": cert.get("issue_date"),
            }

    if not category_fields:
        if category_declared:
            cat = category_declared.strip().upper()
            if cat not in VALID_CATEGORIES:
                raise AuthError("Category must be one of SC, ST, OBC or GEN.")
            category_fields = {
                "category": cat, "category_verified": 0, "category_source": "self-declared",
            }
        if gender and "gender" not in aadhaar_fields:
            aadhaar_fields["gender"] = gender

    salt = secrets.token_hex(16)
    fields = {
        "name": name, "email": email, "phone": phone,
        "password_hash": _hash_password(password, salt), "password_salt": salt,
        **aadhaar_fields, **category_fields,
    }
    cols = ", ".join(fields.keys())
    marks = ", ".join("?" for _ in fields)
    with connect() as conn:
        if conn.execute("SELECT 1 FROM users WHERE phone = ?", (phone,)).fetchone():
            raise AuthError("An account with this mobile number already exists. Please log in.", 409)
        if email and conn.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
            raise AuthError("An account with this email already exists. Please log in.", 409)
        if aadhaar_fields.get("aadhaar_ref") and conn.execute(
                "SELECT 1 FROM users WHERE aadhaar_ref = ?", (aadhaar_fields["aadhaar_ref"],)).fetchone():
            raise AuthError("This Aadhaar is already linked to an account. Please log in.", 409)
        try:
            cur = conn.execute(f"INSERT INTO users ({cols}) VALUES ({marks})", tuple(fields.values()))
        except sqlite3.IntegrityError as e:
            raise AuthError(f"Could not create the account: {e}", 409)
        user_id = cur.lastrowid
        if aadhaar_txn_id:
            conn.execute("UPDATE otp_transactions SET consumed = 1 WHERE txn_id = ?", (aadhaar_txn_id,))
        row = row_to_dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
        token = _create_session(conn, user_id)
    return {"token": token, "user": public_user(row)}


def login(identifier: str, password: str) -> dict:
    ident = (identifier or "").strip()
    if not ident or not password:
        raise AuthError("Please enter your mobile/email and password.")
    with connect() as conn:
        if "@" in ident:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (ident.lower(),)).fetchone()
        else:
            row = conn.execute("SELECT * FROM users WHERE phone = ?", (normalise_mobile(ident),)).fetchone()
        row = row_to_dict(row)
        if row is None or _hash_password(password, row["password_salt"]) != row["password_hash"]:
            raise AuthError("Incorrect mobile/email or password.", 401)
        token = _create_session(conn, row["id"])
    return {"token": token, "user": public_user(row)}


def _create_session(conn, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires = (_now() + timedelta(days=SESSION_DAYS)).isoformat()
    conn.execute("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
                 (token, user_id, expires))
    return token


def user_from_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    with connect() as conn:
        row = row_to_dict(conn.execute(
            """SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
               WHERE s.token = ? AND s.expires_at > ?""",
            (token, _now().isoformat())).fetchone())
    return row


def logout(token: Optional[str]) -> None:
    if not token:
        return
    with connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def link_aadhaar(user_id: int, aadhaar_txn_id: str, category_declared: Optional[str] = None) -> dict:
    """Complete verification for an account created without Aadhaar."""
    txn = get_verified_transaction(aadhaar_txn_id)
    if txn is None:
        raise AuthError("Aadhaar OTP verification is incomplete or expired. Please verify again.")
    kyc = json.loads(txn.get("kyc_json") or "{}")
    cert = fetch_caste_certificate(aadhaar_txn_id)
    updates = {
        "aadhaar_ref": txn["aadhaar_ref"], "aadhaar_last4": txn["aadhaar_last4"],
        "aadhaar_verified": 1, "aadhaar_verified_at": _now().isoformat(),
        "gender": kyc.get("gender"), "dob": kyc.get("dob"),
        "state": kyc.get("state"), "district": kyc.get("district"),
    }
    if cert.get("found"):
        updates.update({
            "category": cert["category"], "category_verified": 1, "category_source": "digilocker-sandbox",
            "category_certificate_no": cert.get("certificate_number"),
            "category_issuer": cert.get("issuing_authority"), "category_issue_date": cert.get("issue_date"),
        })
    elif category_declared:
        cat = category_declared.strip().upper()
        if cat not in VALID_CATEGORIES:
            raise AuthError("Category must be one of SC, ST, OBC or GEN.")
        updates.update({"category": cat, "category_verified": 0, "category_source": "self-declared"})
    sets = ", ".join(f"{k} = ?" for k in updates)
    with connect() as conn:
        other = conn.execute("SELECT id FROM users WHERE aadhaar_ref = ? AND id != ?",
                             (txn["aadhaar_ref"], user_id)).fetchone()
        if other:
            raise AuthError("This Aadhaar is already linked to a different account.", 409)
        conn.execute(f"UPDATE users SET {sets} WHERE id = ?", (*updates.values(), user_id))
        conn.execute("UPDATE otp_transactions SET consumed = 1 WHERE txn_id = ?", (aadhaar_txn_id,))
        row = row_to_dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
    return {"user": public_user(row), "certificate": cert}


def set_declared_category(user_id: int, category: str) -> dict:
    cat = (category or "").strip().upper()
    if cat not in VALID_CATEGORIES:
        raise AuthError("Category must be one of SC, ST, OBC or GEN.")
    with connect() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
        if row and row.get("category_verified"):
            raise AuthError("Category is already verified from DigiLocker and cannot be changed here.", 409)
        conn.execute("UPDATE users SET category = ?, category_verified = 0, category_source = 'self-declared' WHERE id = ?",
                     (cat, user_id))
        row = row_to_dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
    return public_user(row)


# --------------------------------------------------------------------------
# Assessment history (server-side, per user)
# --------------------------------------------------------------------------
def save_assessment(user_id: int, assessment_id: str, payload: dict) -> dict:
    now = _now().isoformat()
    with connect() as conn:
        existing = conn.execute("SELECT id FROM assessments WHERE id = ? AND user_id = ?",
                                (assessment_id, user_id)).fetchone()
        if existing:
            conn.execute("UPDATE assessments SET payload = ?, updated_at = ? WHERE id = ?",
                         (json.dumps(payload), now, assessment_id))
        else:
            conn.execute("INSERT INTO assessments (id, user_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                         (assessment_id, user_id, json.dumps(payload), now, now))
    return {"id": assessment_id, "saved_at": now}


def list_assessments(user_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute("SELECT * FROM assessments WHERE user_id = ? ORDER BY updated_at DESC",
                            (user_id,)).fetchall()
    out = []
    for r in rows:
        p = json.loads(r["payload"])
        p["id"] = r["id"]
        p["createdAt"] = p.get("createdAt") or r["created_at"]
        p["updatedAt"] = r["updated_at"]
        out.append(p)
    return out


def get_assessment(user_id: int, assessment_id: str) -> Optional[dict]:
    with connect() as conn:
        r = conn.execute("SELECT * FROM assessments WHERE id = ? AND user_id = ?",
                         (assessment_id, user_id)).fetchone()
    if r is None:
        return None
    p = json.loads(r["payload"])
    p["id"] = r["id"]
    p["updatedAt"] = r["updated_at"]
    return p


def delete_assessment(user_id: int, assessment_id: str) -> bool:
    with connect() as conn:
        cur = conn.execute("DELETE FROM assessments WHERE id = ? AND user_id = ?", (assessment_id, user_id))
    return cur.rowcount > 0
