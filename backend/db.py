"""
SIH26092 - tiny SQLite persistence layer (standard library only).

Stores user accounts, login sessions and Aadhaar OTP transactions. Nothing here
keeps a full Aadhaar number: only a salted SHA-256 reference and the last four
digits are persisted (Aadhaar Act / UIDAI data-minimisation guidance).
"""

from typing import Optional
import os
import sqlite3
import threading
from contextlib import contextmanager

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("RINSETU_DB_PATH", os.path.join(BASE_DIR, "rinsetu.db"))

_lock = threading.Lock()
_schema_ready = False

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT NOT NULL,
    email             TEXT,
    phone             TEXT NOT NULL UNIQUE,
    password_hash     TEXT NOT NULL,
    password_salt     TEXT NOT NULL,
    gender            TEXT,
    dob               TEXT,
    state             TEXT,
    district          TEXT,
    aadhaar_ref       TEXT,            -- salted hash, never the number itself
    aadhaar_last4     TEXT,
    aadhaar_verified  INTEGER NOT NULL DEFAULT 0,
    aadhaar_verified_at TEXT,
    category          TEXT,            -- SC / ST / OBC / GEN
    category_verified INTEGER NOT NULL DEFAULT 0,
    category_source   TEXT,            -- digilocker-sandbox / self-declared
    category_certificate_no TEXT,
    category_issuer   TEXT,
    category_issue_date TEXT,
    created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions (
    token       TEXT PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_transactions (
    txn_id        TEXT PRIMARY KEY,
    aadhaar_ref   TEXT NOT NULL,
    aadhaar_last4 TEXT NOT NULL,
    linked_mobile TEXT NOT NULL,
    entered_mobile TEXT,
    otp           TEXT NOT NULL,
    attempts      INTEGER NOT NULL DEFAULT 0,
    verified      INTEGER NOT NULL DEFAULT 0,
    consumed      INTEGER NOT NULL DEFAULT 0,
    kyc_json      TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessments (
    id          TEXT PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    payload     TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


def init_db() -> None:
    global _schema_ready
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    try:
        conn.executescript(SCHEMA)
        conn.commit()
    finally:
        conn.close()
    _schema_ready = True


@contextmanager
def connect():
    # Lazily (re)create the schema so deleting rinsetu.db while the server
    # runs -- e.g. to reset demo data -- never leaves requests without tables.
    if not _schema_ready or not os.path.exists(DB_PATH):
        init_db()
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        with _lock:
            yield conn
            conn.commit()
    finally:
        conn.close()


def row_to_dict(row) -> Optional[dict]:
    return dict(row) if row is not None else None
