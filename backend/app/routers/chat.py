"""Chat API — authenticated dual-model dispatch with full message persistence and streaming."""

import json
from datetime import datetime, timezone
from typing import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db.models import Conversation, FusedResponse, Message, ModelCall, User
from app.providers.gemini_client import stream_gemini
from app.providers.openai_client import stream_openai
from app.services.credentials import get_decrypted_credentials
from app.services.dispatcher import dispatch_parallel
from app.services.security import get_current_user

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatRequest(BaseModel):
    messages: list[dict] = Field(
        default=[], description="List of {role, content} entries."
    )
    conversation_id: int | None = None
    temperature: float = 0.7
    max_tokens: int = 1500

    # Backward-compat: allow a single prompt string
    prompt: str | None = None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


@router.post("")
async def chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    # 1. Build the message list from either `messages` or `prompt`.
    messages = list(payload.messages) if payload.messages else []
    if payload.prompt and not messages:
        messages = [{"role": "user", "content": payload.prompt}]

    if not messages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="messages or prompt is required",
        )

    # 2. Resolve or create the conversation.
    if payload.conversation_id is not None:
        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
    else:
        first_user = next(
            (m for m in messages if m.get("role") == "user"), None
        )
        title = (first_user.get("content", "New chat")[:60] if first_user else "New chat")
        conversation = Conversation(
            user_id=current_user.id,
            title=title,
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # 3. Persist the incoming user messages.
    for msg in messages:
        if msg.get("role") == "user":
            db.add(
                Message(
                    conversation_id=conversation.id,
                    role=msg["role"],
                    content=msg["content"],
                )
            )
    db.commit()

    # 4. Fetch full conversation history for context.
    history = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at)
        .all()
    )
    history_messages = [{"role": m.role, "content": m.content} for m in history]

    # 5. Get decrypted credentials and dispatch in parallel.
    credentials = get_decrypted_credentials(db, current_user.id)
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No API credentials configured. Add OpenAI or Gemini keys in Settings.",
        )

    result = await dispatch_parallel(
        credentials,
        history_messages,
        temperature=payload.temperature,
        max_tokens=payload.max_tokens,
    )

    # 6. Persist the assistant message + fused response.
    unified = result.get("unified", "")
    assistant_message = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=unified,
    )
    db.add(assistant_message)
    db.commit()
    db.refresh(assistant_message)

    fused = FusedResponse(
        message_id=assistant_message.id,
        unified_content=unified,
        provider_attribution=json.dumps(result.get("per_provider", [])),
        confidence_score=result.get("confidence_score", 0),
    )
    db.add(fused)

    # 7. Record per-provider dispatch results (audit + token accounting).
    for r in result.get("per_provider", []):
        db.add(
            ModelCall(
                conversation_id=conversation.id,
                provider=r["provider"],
                model=r["model"],
                prompt_tokens=r.get("prompt_tokens", 0),
                completion_tokens=r.get("completion_tokens", 0),
                succeeded=True,
            )
        )
    for f in result.get("failed_providers", []):
        db.add(
            ModelCall(
                conversation_id=conversation.id,
                provider=f["provider"],
                model="unknown",
                succeeded=False,
            )
        )

    # Update conversation timestamp.
    conversation.updated_at = _utcnow()
    db.commit()

    # Enrich result with conversation id for the frontend.
    result["conversation_id"] = conversation.id
    result["message_id"] = assistant_message.id
    return result


@router.get("/conversations")
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    """List the authenticated user's conversations, most recently updated first."""
    rows = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "title": c.title,
            "updated_at": c.updated_at.isoformat() if c.updated_at else "",
        }
        for c in rows
    ]


@router.get("/conversations/{conversation_id}/messages")
def list_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    """Return the messages of a conversation the user owns."""
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )
    history = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
        .all()
    )
    return [{"role": m.role, "content": m.content} for m in history]


class StreamChatRequest(BaseModel):
    messages: list[dict] = Field(default=[], description="List of {role, content} entries.")
    conversation_id: int | None = None
    temperature: float = 0.7
    max_tokens: int = 1500
    prompt: str | None = None


async def _sse_event(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


@router.post("/stream")
async def chat_stream(
    payload: StreamChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Server-sent events endpoint for streaming dual-model responses.

    Streams tokens from both providers concurrently as they arrive, tagged by
    provider. The client can render each provider's stream in real time.
    """
    messages = list(payload.messages) if payload.messages else []
    if payload.prompt and not messages:
        messages = [{"role": "user", "content": payload.prompt}]

    if not messages:
        async def empty():
            yield await _sse_event({"error": "messages or prompt is required"})
        return StreamingResponse(empty(), media_type="text/event-stream")

    if payload.conversation_id is not None:
        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )
        if not conversation:
            async def not_found():
                yield await _sse_event({"error": "Conversation not found"})
            return StreamingResponse(not_found(), media_type="text/event-stream")
    else:
        first_user = next((m for m in messages if m.get("role") == "user"), None)
        title = (first_user.get("content", "New chat")[:60] if first_user else "New chat")
        conversation = Conversation(user_id=current_user.id, title=title)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # Persist user messages
    for msg in messages:
        if msg.get("role") == "user":
            db.add(Message(
                conversation_id=conversation.id,
                role=msg["role"],
                content=msg["content"],
            ))
    db.commit()

    # Full history for context
    history = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at)
        .all()
    )
    history_messages = [{"role": m.role, "content": m.content} for m in history]

    credentials = get_decrypted_credentials(db, current_user.id)
    if not credentials:
        async def no_creds():
            yield await _sse_event({
                "error": "No API credentials configured. Add OpenAI or Gemini keys in Settings."
            })
        return StreamingResponse(no_creds(), media_type="text/event-stream")

    model_map = {"openai": "gpt-4o", "gemini": "gemini-1.5-pro"}

    async def event_generator() -> AsyncIterator[str]:
        openai_chunks: list[str] = []
        gemini_chunks: list[str] = []

        async def provider_stream(provider: str, api_key: str):
            model = model_map.get(provider, provider)
            if provider == "openai":
                async for chunk in stream_openai(api_key, model, history_messages,
                                                 payload.temperature, payload.max_tokens):
                    openai_chunks.append(chunk)
                    yield {"provider": "openai", "model": model, "token": chunk, "done": False}
                yield {"provider": "openai", "model": model, "done": True}
            elif provider == "gemini":
                async for chunk in stream_gemini(api_key, model, history_messages,
                                                  payload.temperature, payload.max_tokens):
                    gemini_chunks.append(chunk)
                    yield {"provider": "gemini", "model": model, "token": chunk, "done": False}
                yield {"provider": "gemini", "model": model, "done": True}

        # Run both provider streams concurrently, interleaving events
        async def collect(provider: str, api_key: str):
            try:
                async for ev in provider_stream(provider, api_key):
                    await events.put((provider, ev))
            except Exception as e:
                # A provider stream raised; record failure so the main loop keeps progressing.
                await events.put({"provider": provider, "error": str(e), "done": True})

        import asyncio as _asyncio
        events: _asyncio.Queue = _asyncio.Queue()

        tasks = []
        for provider, api_key in credentials.items():
            tasks.append(_asyncio.create_task(collect(provider, api_key)))

        completed = 0
        total = len(tasks)
        while completed < total:
            provider, ev = await events.get()
            yield await _sse_event(ev)
            if ev.get("done"):
                completed += 1
        # Signal end
        yield await _sse_event({"done": True, "conversation_id": conversation.id})

        # Persist results after streaming completes
        unified_openai = "".join(openai_chunks)
        unified_gemini = "".join(gemini_chunks)

        # Build fused response from whatever we collected
        from app.services.synthesizer import ProviderResponse, synthesize
        responses = []
        if unified_openai:
            responses.append(ProviderResponse(
                provider="openai", model="gpt-4o", content=unified_openai,
                prompt_tokens=0, completion_tokens=0, success=True
            ))
        else:
            responses.append(ProviderResponse(
                provider="openai", model="gpt-4o", content="",
                prompt_tokens=0, completion_tokens=0, success=False, error="streaming failed"
            ))
        if unified_gemini:
            responses.append(ProviderResponse(
                provider="gemini", model="gemini-1.5-pro", content=unified_gemini,
                prompt_tokens=0, completion_tokens=0, success=True
            ))
        else:
            responses.append(ProviderResponse(
                provider="gemini", model="gemini-1.5-pro", content="",
                prompt_tokens=0, completion_tokens=0, success=False, error="streaming failed"
            ))

        fused_result = synthesize(responses)
        unified = fused_result.get("unified", "")

        # Persist assistant message
        assistant_message = Message(
            conversation_id=conversation.id,
            role="assistant",
            content=unified,
        )
        db.add(assistant_message)
        db.commit()
        db.refresh(assistant_message)

        fused = FusedResponse(
            message_id=assistant_message.id,
            unified_content=unified,
            provider_attribution=json.dumps(fused_result.get("per_provider", [])),
            confidence_score=fused_result.get("confidence_score", 0),
        )
        db.add(fused)

        for r in fused_result.get("per_provider", []):
            db.add(ModelCall(
                conversation_id=conversation.id,
                provider=r["provider"],
                model=r["model"],
                prompt_tokens=r.get("prompt_tokens", 0),
                completion_tokens=r.get("completion_tokens", 0),
                succeeded=True,
            ))
        for f in fused_result.get("failed_providers", []):
            db.add(ModelCall(
                conversation_id=conversation.id,
                provider=f["provider"],
                model="unknown",
                succeeded=False,
            ))

        conversation.updated_at = _utcnow()
        db.commit()

    return StreamingResponse(event_generator(), media_type="text/event-stream")