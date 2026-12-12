"""Fernet encryption service for zero-trust credential storage with salt versioning and backward compatibility."""

import base64
import os
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from app.config import get_settings

LEGACY_SALT = b"geminigpt-fixed-salt-v1"
LEGACY_ITERATIONS = 100_000
DEV_FALLBACK_KEY = "geminigpt-dev-insecure-master-key"


def _get_master_key(master_key: str = "") -> str:
    if master_key:
        return master_key
    settings = get_settings()
    if settings.fernet_key:
        return settings.fernet_key
    if settings.is_production:
        raise ValueError("FERNET_KEY configuration is required in production environment.")
    return DEV_FALLBACK_KEY


def encrypt_api_key(plaintext_key: str, master_key: str = "") -> str:
    mk = _get_master_key(master_key)
    salt = os.urandom(16)
    iterations = 600_000  # OWASP recommended PBKDF2-HMAC-SHA256 iterations
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=iterations,
    )
    key = base64.urlsafe_b64encode(kdf.derive(mk.encode("utf-8")))
    f = Fernet(key)
    ct = f.encrypt(plaintext_key.encode("utf-8"))

    b64_salt = base64.urlsafe_b64encode(salt).decode("utf-8")
    b64_ct = base64.urlsafe_b64encode(ct).decode("utf-8")
    return f"v2:{b64_salt}:{b64_ct}"


def decrypt_api_key(ciphertext: str, master_key: str = "") -> str:
    mk = _get_master_key(master_key)

    # Try v2 format first
    if ciphertext.startswith("v2:"):
        try:
            parts = ciphertext.split(":")
            if len(parts) == 3:
                salt = base64.urlsafe_b64decode(parts[1].encode("utf-8"))
                ct = base64.urlsafe_b64decode(parts[2].encode("utf-8"))
                kdf = PBKDF2HMAC(
                    algorithm=hashes.SHA256(),
                    length=32,
                    salt=salt,
                    iterations=600_000,
                )
                key = base64.urlsafe_b64encode(kdf.derive(mk.encode("utf-8")))
                f = Fernet(key)
                return f.decrypt(ct).decode("utf-8")
        except Exception:
            pass

    # Legacy fallback for existing records (v1 / fixed salt / 100k iterations)
    legacy_keys_to_try = [mk]
    if mk != DEV_FALLBACK_KEY:
        legacy_keys_to_try.append(DEV_FALLBACK_KEY)

    for k in legacy_keys_to_try:
        try:
            kdf = PBKDF2HMAC(
                algorithm=hashes.SHA256(),
                length=32,
                salt=LEGACY_SALT,
                iterations=LEGACY_ITERATIONS,
            )
            key = base64.urlsafe_b64encode(kdf.derive(k.encode("utf-8")))
            f = Fernet(key)
            return f.decrypt(ciphertext.encode("utf-8")).decode("utf-8")
        except Exception:
            continue

    raise ValueError("Unable to decrypt ciphertext with available keys or legacy parameters.")
