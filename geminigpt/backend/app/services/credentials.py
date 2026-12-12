"""Credential access — the ONLY place plaintext keys ever surface.

Everything else in the codebase (API routes, dispatch, persistence) deals
with ciphertext. This service decrypts just-in-time for a single dispatch,
keeps the plaintext scoped to one function, and returns provider->key.
"""

from sqlalchemy.orm import Session

from app.db.models import ProviderCredential
from app.config import get_settings
from app.services.crypto import decrypt_api_key


def get_decrypted_credentials(db: Session, user_id: int) -> dict[str, str]:
    """Returns {provider: plaintext_key} for a user's enabled credentials.

    Plaintext keys are produced only here and only to feed a dispatch. They
    are never written back, logged, or sent to the client.
    """
    settings = get_settings()
    rows = (
        db.query(ProviderCredential)
        .filter(ProviderCredential.user_id == user_id, ProviderCredential.enabled.is_(True))
        .all()
    )
    return {
        row.provider: decrypt_api_key(row.encrypted_key, settings.fernet_key)
        for row in rows
    }
