"""Context management service — token tracking, compaction thresholds, summarization."""

from typing import Optional

from app.db.models import Conversation
from app.db.session import SessionLocal


# Default context window limits per provider (tokens). These are conservative
# estimates; real limits vary by model version.
CONTEXT_LIMITS = {
    "gpt-4o": 128_000,
    "gemini-1.5-pro": 1_000_000,
    "default": 128_000,
}

COMPACTION_THRESHOLD = 0.80  # compact at 80% of context limit


def estimate_tokens(text: str) -> int:
    """Rough token estimate: ~4 characters per token."""
    return max(1, len(text) // 4)


def get_context_limit(model: str) -> int:
    return CONTEXT_LIMITS.get(model, CONTEXT_LIMITS["default"])


def should_compact(conversation: Conversation, model: str = "default") -> bool:
    """Return True if the conversation's token count exceeds the compaction threshold."""
    limit = get_context_limit(model)
    if limit <= 0:
        return False
    return (conversation.token_count or 0) / limit >= COMPACTION_THRESHOLD


def compact_conversation(
    conversation: Conversation,
    summary: str,
    new_token_count: int,
    db,
) -> Conversation:
    """Apply a compaction summary and reset the token counter.

    The caller is responsible for generating the summary (e.g. via an LLM call).
    This service just persists it.
    """
    conversation.context_summary = summary
    conversation.token_count = new_token_count
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation