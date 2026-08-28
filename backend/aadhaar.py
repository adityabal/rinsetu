"""
SIH26092 - Aadhaar & category verification SANDBOX

What is real here
  * Aadhaar number format + Verhoeff checksum validation (the actual algorithm
    UIDAI uses for the 12th digit). Mistyped numbers are rejected client- and
    server-side before any "OTP" is sent.
  * Data minimisation: the full number is never persisted; only a salted
    SHA-256 reference and the last four digits.

What is simulated (clearly labelled "sandbox" in every response)
  * UIDAI OTP authentication. Real Aadhaar OTP / e-KYC is only available to
    licensed AUA/KUA entities; the sandbox keeps a small mock registry of
    Aadhaar-linked mobiles and returns the OTP in the API response so the demo
    works without an SMS gateway.
  * DigiLocker caste-certificate lookup. Aadhaar itself stores no caste or
    category. Category is established from a caste certificate issued by the
    state (Odisha e-District / Tahasildar), which DigiLocker can fetch for the
    Aadhaar-linked account. The sandbox mocks that "issued document" pull.

Swap points for production: `send_otp()` / `verify_otp()` -> UIDAI Auth API via
an AUA/KUA; `fetch_caste_certificate()` -> DigiLocker Issued Documents API.
"""

from typing import Optional
import hashlib
import hmac
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone

from db import connect, row_to_dict

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

SANDBOX_MODE = os.environ.get("RINSETU_SANDBOX", "true").lower() in ("1", "true", "yes")
OTP_TTL_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
# Salt for Aadhaar references. Configurable so the DB cannot be rainbow-tabled
# with a public default in a real deployment.
_AADHAAR_SALT = os.environ.get("RINSETU_AADHAAR_SALT", "rinsetu-sandbox-salt-2026")

# --------------------------------------------------------------------------
# Verhoeff checksum (as used by UIDAI for the 12th digit of an Aadhaar number)
# --------------------------------------------------------------------------
_D = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
_P = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]
_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9]


def verhoeff_check_digit(number: str) -> int:
    c = 0
    for i, ch in enumerate(reversed(number)):
        c = _D[c][_P[(i + 1) % 8][int(ch)]]
    return _INV[c]


def verhoeff_validate(number: str) -> bool:
    c = 0
    for i, ch in enumerate(reversed(number)):
        c = _D[c][_P[i % 8][int(ch)]]
    return c == 0


def normalise_aadhaar(raw: str) -> str:
    return re.sub(r"[\s-]", "", raw or "")


class AadhaarFormatError(ValueError):
    pass


def validate_aadhaar_format(raw: str) -> str:
    """Return the normalised 12-digit number or raise AadhaarFormatError."""
    num = normalise_aadhaar(raw)
    if not re.fullmatch(r"\d{12}", num):
        raise AadhaarFormatError("Aadhaar number must be exactly 12 digits.")
    if num[0] in "01":
        raise AadhaarFormatError("Aadhaar numbers never start with 0 or 1.")
    if not verhoeff_validate(num):
        raise AadhaarFormatError("Invalid Aadhaar number (checksum failed). Please re-check the digits.")
    return num


def aadhaar_ref(num: str) -> str:
    """Salted hash used as the stored reference for an Aadhaar number."""
    return hmac.new(_AADHAAR_SALT.encode(), num.encode(), hashlib.sha256).hexdigest()


def mask_aadhaar(num: str) -> str:
    return f"XXXX XXXX {num[-4:]}"


def mask_mobile(mobile: str) -> str:
    m = re.sub(r"\D", "", mobile or "")
    return f"XXXXXX{m[-4:]}" if len(m) >= 4 else "XXXXXX"


def normalise_mobile(raw: str) -> str:
    m = re.sub(r"\D", "", raw or "")
    if m.startswith("91") and len(m) == 12:
        m = m[2:]
    return m


# --------------------------------------------------------------------------
# Mock registries (sandbox)
# --------------------------------------------------------------------------
def _load_json(name: str) -> dict:
    path = os.path.join(DATA_DIR, name)
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return json.load(f)


_UIDAI_REGISTRY: dict = _load_json("aadhaar_registry.json")
_CASTE_REGISTRY: dict = _load_json("caste_certificates.json")
# Aadhaar numbers not in the seeded registry that got "auto-enrolled" during
# this process lifetime so that any Verhoeff-valid number works in a demo.
_AUTO_ENROLLED: dict = {}


def demo_identities() -> list[dict]:
    """Seeded sandbox identities (returned to the UI only in sandbox mode)."""
    out = []
    for num, rec in _UIDAI_REGISTRY.items():
        cert = _CASTE_REGISTRY.get(num)
        out.append({
            "aadhaar_number": num,
            "aadhaar_display": f"{num[:4]} {num[4:8]} {num[8:]}",
            "name": rec["name"],
            "gender": rec.get("gender"),
            "mobile": rec["mobile"],
            "district": rec.get("district"),
            "state": rec.get("state"),
            "category": cert["category"] if cert else None,
            "category_note": rec.get("note"),
        })
    return out


def _registry_lookup(num: str) -> Optional[dict]:
    return _UIDAI_REGISTRY.get(num) or _AUTO_ENROLLED.get(num)


def _now() -> datetime:
    return datetime.now(timezone.utc)


# --------------------------------------------------------------------------
# OTP flow
# --------------------------------------------------------------------------
def send_otp(aadhaar_raw: str, entered_mobile: Optional[str] = None,
             name_hint: Optional[str] = None, gender_hint: Optional[str] = None,
             dob_hint: Optional[str] = None) -> dict:
    num = validate_aadhaar_format(aadhaar_raw)
    entered = normalise_mobile(entered_mobile) if entered_mobile else None

    rec = _registry_lookup(num)
    source = (rec or {}).get("_source", "uidai-sandbox-registry")
    if rec is None:
        # Unknown but valid number: the sandbox auto-enrols it with the
        # details supplied so any judge-typed number can complete the flow.
        if not entered:
            raise AadhaarFormatError(
                "This Aadhaar number is not in the sandbox registry; provide a mobile number to enrol it."
            )
        rec = {
            "name": (name_hint or "Sandbox Applicant").strip(),
            "gender": gender_hint,
            "dob": dob_hint,
            "mobile": entered,
            "state": "Odisha",
            "district": None,
            "address": None,
            "_source": "uidai-sandbox-autoenrolled",
        }
        _AUTO_ENROLLED[num] = rec
        source = "uidai-sandbox-autoenrolled"

    linked_mobile = normalise_mobile(rec["mobile"])
    mobile_matches = (entered == linked_mobile) if entered else None

    otp = f"{secrets.randbelow(10**6):06d}"
    txn_id = "TXN-" + secrets.token_hex(6).upper()
    expires_at = _now() + timedelta(minutes=OTP_TTL_MINUTES)
    kyc = {
        "name": rec["name"],
        "gender": rec.get("gender"),
        "dob": rec.get("dob"),
        "state": rec.get("state"),
        "district": rec.get("district"),
        "address": rec.get("address"),
        "source": source,
    }
    with connect() as conn:
        conn.execute(
            """INSERT INTO otp_transactions
               (txn_id, aadhaar_ref, aadhaar_last4, linked_mobile, entered_mobile, otp, kyc_json, expires_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (txn_id, aadhaar_ref(num), num[-4:], linked_mobile, entered, otp,
             json.dumps(kyc), expires_at.isoformat()),
        )
    print(f"[sandbox] OTP for Aadhaar {mask_aadhaar(num)} -> mobile {mask_mobile(linked_mobile)}: {otp}")

    result = {
        "txn_id": txn_id,
        "aadhaar_masked": mask_aadhaar(num),
        "otp_sent_to": mask_mobile(linked_mobile),
        "mobile_matches_aadhaar": mobile_matches,
        "expires_in_seconds": OTP_TTL_MINUTES * 60,
        "sandbox": True,
        "source": source,
        "message": (
            "OTP sent to the Aadhaar-linked mobile number."
            if mobile_matches in (True, None)
            else "The mobile you entered is not the number linked to this Aadhaar. "
                 "The OTP has been sent to the Aadhaar-linked mobile instead."
        ),
    }
    if SANDBOX_MODE:
        result["demo_otp"] = otp  # no SMS gateway in the sandbox
    return result


def verify_otp(txn_id: str, otp: str) -> dict:
    with connect() as conn:
        row = row_to_dict(conn.execute(
            "SELECT * FROM otp_transactions WHERE txn_id = ?", (txn_id,)).fetchone())
        if row is None:
            raise AadhaarFormatError("Unknown OTP transaction. Please request a new OTP.")
        if row["verified"]:
            return _kyc_result(row)
        if datetime.fromisoformat(row["expires_at"]) < _now():
            raise AadhaarFormatError("This OTP has expired. Please request a new one.")
        if row["attempts"] >= OTP_MAX_ATTEMPTS:
            raise AadhaarFormatError("Too many incorrect attempts. Please request a new OTP.")
        if str(otp).strip() != row["otp"]:
            conn.execute("UPDATE otp_transactions SET attempts = attempts + 1 WHERE txn_id = ?", (txn_id,))
            remaining = OTP_MAX_ATTEMPTS - row["attempts"] - 1
            raise AadhaarFormatError(f"Incorrect OTP. {remaining} attempt(s) remaining.")
        conn.execute("UPDATE otp_transactions SET verified = 1 WHERE txn_id = ?", (txn_id,))
        row["verified"] = 1
    return _kyc_result(row)


def _kyc_result(row: dict) -> dict:
    kyc = json.loads(row["kyc_json"] or "{}")
    return {
        "txn_id": row["txn_id"],
        "verified": True,
        "aadhaar_masked": f"XXXX XXXX {row['aadhaar_last4']}",
        "aadhaar_last4": row["aadhaar_last4"],
        "name": kyc.get("name"),
        "gender": kyc.get("gender"),
        "dob": kyc.get("dob"),
        "state": kyc.get("state"),
        "district": kyc.get("district"),
        "address": kyc.get("address"),
        "source": kyc.get("source"),
        "sandbox": True,
        "verified_at": _now().isoformat(),
    }


def get_verified_transaction(txn_id: str) -> Optional[dict]:
    with connect() as conn:
        row = row_to_dict(conn.execute(
            "SELECT * FROM otp_transactions WHERE txn_id = ? AND verified = 1", (txn_id,)).fetchone())
    return row


# --------------------------------------------------------------------------
# Category (caste certificate) verification via mock DigiLocker
# --------------------------------------------------------------------------
CATEGORY_LABELS = {
    "SC": {"en": "Scheduled Caste (SC)", "hi": "अनुसूचित जाति (SC)"},
    "ST": {"en": "Scheduled Tribe (ST)", "hi": "अनुसूचित जनजाति (ST)"},
    "OBC": {"en": "Other Backward Class (OBC / SEBC)", "hi": "अन्य पिछड़ा वर्ग (OBC / SEBC)"},
    "GEN": {"en": "General (Unreserved)", "hi": "सामान्य (अनारक्षित)"},
}


def fetch_caste_certificate(txn_id: str) -> dict:
    """Mock DigiLocker 'issued documents' pull for the Aadhaar behind a verified OTP txn."""
    row = get_verified_transaction(txn_id)
    if row is None:
        raise AadhaarFormatError("Aadhaar must be verified by OTP before fetching documents.")
    ref = row["aadhaar_ref"]
    match = None
    for num, cert in _CASTE_REGISTRY.items():
        if aadhaar_ref(num) == ref:
            match = dict(cert)
            break
    if match is None:
        return {
            "found": False,
            "verified": False,
            "category": None,
            "source": "digilocker-sandbox",
            "sandbox": True,
            "message": "No caste / category certificate is linked to this Aadhaar in the sandbox "
                       "DigiLocker. You can self-declare your category; the channel partner will "
                       "verify the physical certificate at application time.",
        }
    match.update({
        "found": True,
        "verified": True,
        "source": "digilocker-sandbox",
        "sandbox": True,
        "category_label": CATEGORY_LABELS.get(match["category"], {}).get("en", match["category"]),
        "message": "Caste certificate fetched from DigiLocker (sandbox) and matched to the verified Aadhaar.",
    })
    return match
