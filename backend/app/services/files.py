"""File attachment service — secure local storage for uploaded documents."""

import os
import shutil
from typing import Optional

from app.db.models import Conversation, FileAttachment
from app.db.session import SessionLocal


UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "uploads")
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


def ensure_upload_dir():
    os.makedirs(UPLOAD_DIR, exist_ok=True)


def save_attachment(
    db,
    conversation_id: int,
    filename: str,
    content_type: str,
    file_bytes: bytes,
) -> FileAttachment:
    """Save an uploaded file to disk and record metadata in the DB."""
    ensure_upload_dir()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise ValueError(f"File exceeds {MAX_FILE_SIZE // (1024 * 1024)} MB limit")

    # Sanitize filename
    safe_name = "".join(c for c in filename if c.isalnum() or c in "._-") or "upload"
    file_path = os.path.join(UPLOAD_DIR, safe_name)

    # Avoid collisions by appending a counter if needed
    counter = 1
    base, ext = os.path.splitext(safe_name)
    while os.path.exists(file_path):
        file_path = os.path.join(UPLOAD_DIR, f"{base}_{counter}{ext}")
        counter += 1

    with open(file_path, "wb") as f:
        f.write(file_bytes)

    attachment = FileAttachment(
        conversation_id=conversation_id,
        filename=filename,
        content_type=content_type,
        file_path=file_path,
        size_bytes=len(file_bytes),
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)
    return attachment


def list_attachments(db, conversation_id: int) -> list[FileAttachment]:
    """List all attachments for a conversation."""
    return (
        db.query(FileAttachment)
        .filter(FileAttachment.conversation_id == conversation_id)
        .order_by(FileAttachment.created_at.desc())
        .all()
    )


def get_attachment_path(db, attachment_id: int) -> Optional[tuple[str, str, str]]:
    """Return (file_path, filename, content_type) for an attachment, or None."""
    att = db.query(FileAttachment).filter(FileAttachment.id == attachment_id).first()
    if not att or not os.path.exists(att.file_path):
        return None
    return att.file_path, att.filename, att.content_type