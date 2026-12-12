"""Credential management routes — save and list user API keys (encrypted at rest)."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db.models import ProviderCredential, User
from app.services.crypto import encrypt_api_key
from app.services.security import get_current_user

router = APIRouter(prefix="/credentials", tags=["credentials"])


@router.post("", status_code=status.HTTP_200_OK)
def save_credentials(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Encrypt and store provider API keys for the authenticated user.

    Body: {"credentials": [{"provider": "openai", "api_key": "sk-..."}, ...]}
    """
    creds = payload.get("credentials", [])
    if not isinstance(creds, list) or not creds:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="credentials list is required",
        )

    for item in creds:
        provider = item.get("provider")
        api_key = item.get("api_key")
        label = item.get("label")

        if not provider or not api_key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="each credential needs provider and api_key",
            )

        # Upsert: update existing or insert new
        existing = (
            db.query(ProviderCredential)
            .filter(
                ProviderCredential.user_id == current_user.id,
                ProviderCredential.provider == provider,
            )
            .first()
        )
        if existing:
            existing.encrypted_key = encrypt_api_key(api_key)
            existing.label = label or existing.label
            existing.enabled = True
        else:
            db.add(
                ProviderCredential(
                    user_id=current_user.id,
                    provider=provider,
                    encrypted_key=encrypt_api_key(api_key),
                    label=label,
                )
            )

    db.commit()
    return {"status": "saved", "count": len(creds)}


@router.get("")
def list_credentials(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List credential metadata (never the plaintext keys) for the user."""
    rows = (
        db.query(ProviderCredential)
        .filter(ProviderCredential.user_id == current_user.id)
        .all()
    )
    return [
        {
            "id": r.id,
            "provider": r.provider,
            "label": r.label,
            "enabled": r.enabled,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.delete("/{provider}")
def delete_credential(
    provider: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a stored credential for the user."""
    row = (
        db.query(ProviderCredential)
        .filter(
            ProviderCredential.user_id == current_user.id,
            ProviderCredential.provider == provider,
        )
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Credential for {provider} not found",
        )
    db.delete(row)
    db.commit()
    return {"status": "deleted", "provider": provider}