"""User memory service — long-term memory fragments extracted from conversations."""

from typing import Optional

from app.db.models import User, UserMemory
from app.db.session import SessionLocal


def add_memory(db, user_id: int, content: str, category: str = "general") -> UserMemory:
    """Add or update a user memory fragment."""
    memory = UserMemory(
        user_id=user_id,
        content=content,
        category=category,
    )
    db.add(memory)
    db.commit()
    db.refresh(memory)
    return memory


def get_memories(db, user_id: int, category: Optional[str] = None) -> list[UserMemory]:
    """Retrieve memory fragments for a user, optionally filtered by category."""
    query = db.query(UserMemory).filter(UserMemory.user_id == user_id)
    if category:
        query = query.filter(UserMemory.category == category)
    return query.order_by(UserMemory.updated_at.desc()).all()


def format_memories_for_prompt(memories: list[UserMemory]) -> str:
    """Format memory fragments into a system-injection string."""
    if not memories:
        return ""
    lines = ["## User Memory (long-term context):"]
    for m in memories:
        lines.append(f"- [{m.category}] {m.content}")
    lines.append("")
    return "\n".join(lines)