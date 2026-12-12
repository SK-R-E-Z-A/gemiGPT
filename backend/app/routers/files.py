"""File attachment routes — upload and list documents for a conversation."""

import os
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db.models import Conversation, User
from app.services.files import (
    save_attachment,
    list_attachments,
    get_attachment_path,
    UPLOAD_DIR,
)
from app.services.security import get_current_user

router = APIRouter(prefix="/files", tags=["files"])


@router.post("/upload/{conversation_id}")
async def upload_file(
    conversation_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Upload a file attachment to a conversation."""
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    file_bytes = await file.read()
    attachment = save_attachment(
        db,
        conversation_id=conversation_id,
        filename=file.filename or "upload",
        content_type=file.content_type or "application/octet-stream",
        file_bytes=file_bytes,
    )
    return {
        "id": attachment.id,
        "filename": attachment.filename,
        "content_type": attachment.content_type,
        "size_bytes": attachment.size_bytes,
        "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
    }


@router.get("/{conversation_id}")
def list_conversation_files(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all attachments for a conversation."""
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    attachments = list_attachments(db, conversation_id)
    return [
        {
            "id": a.id,
            "filename": a.filename,
            "content_type": a.content_type,
            "size_bytes": a.size_bytes,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in attachments
    ]


@router.get("/download/{attachment_id}")
def download_file(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Download a stored attachment."""
    # Verify ownership
    attachment = db.query(Conversation).join(Conversation.attachments).filter(
        Conversation.user_id == current_user.id,
        Conversation.attachments.any(id=attachment_id)
    ).first()
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found or access denied")

    result = get_attachment_path(db, attachment_id)
    if not result:
        raise HTTPException(status_code=404, detail="Attachment not found")
    file_path, filename, content_type = result
    return FileResponse(
        path=file_path,
        filename=filename,
        media_type=content_type,
    )