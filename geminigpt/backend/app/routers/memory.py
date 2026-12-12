"""User memory routes — store and retrieve long-term memory fragments."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db.models import User, UserMemory
from app.services.memory import add_memory, get_memories, format_memories_for_prompt
from app.services.security import get_current_user

router = APIRouter(prefix="/memory", tags=["memory"])


@router.post("")
def add_user_memory(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add a memory fragment for the authenticated user.

    Body: {"content": "...", "category": "general"}
    """
    content = payload.get("content")
    category = payload.get("category", "general")
    if not content:
        raise HTTPException(status_code=400, detail="content is required")
    memory = add_memory(db, current_user.id, content, category)
    return {
        "id": memory.id,
        "content": memory.content,
        "category": memory.category,
        "created_at": memory.created_at.isoformat() if memory.created_at else None,
    }


@router.get("")
def list_user_memories(
    category: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List memory fragments for the authenticated user."""
    memories = get_memories(db, current_user.id, category)
    return [
        {
            "id": m.id,
            "content": m.content,
            "category": m.category,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in memories
    ]


@router.get("/context")
def memory_context(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return formatted memory context for injection into system prompts."""
    memories = get_memories(db, current_user.id)
    return {"context": format_memories_for_prompt(memories)}