"""Test suite for Phase 2: Parallel dispatch, answer synthesis, and chat endpoint."""

import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient

from app.main import app
from app.db.models import User, ProviderCredential, Conversation, ModelCall
from app.config import get_settings
from app.services.crypto import encrypt_api_key
from app.services.synthesizer import ProviderResponse, synthesize
from app.services.dispatcher import dispatch_parallel
from app.services.security import get_current_user

_test_user = None
app.dependency_overrides[get_current_user] = lambda: _test_user


def test_synthesizer_single_success():
    resp = [
        ProviderResponse(
            provider="openai",
            model="gpt-4o",
            content="Hello from OpenAI",
            prompt_tokens=10,
            completion_tokens=5,
            success=True,
        )
    ]
    result = synthesize(resp)
    assert result["degraded"] is True
    assert result["unified"] == "Hello from OpenAI"


def test_synthesizer_dual_success():
    resp = [
        ProviderResponse(
            provider="openai",
            model="gpt-4o",
            content="Python is a dynamically typed programming language known for readability.",
            prompt_tokens=12,
            completion_tokens=15,
            success=True,
        ),
        ProviderResponse(
            provider="gemini",
            model="gemini-1.5-pro",
            content="Python is an interpreted, high-level general-purpose programming language.",
            prompt_tokens=10,
            completion_tokens=14,
            success=True,
        ),
    ]
    result = synthesize(resp)
    assert result["degraded"] is False
    assert "Perspective from openai (gpt-4o)" in result["unified"]
    assert "Perspective from gemini (gemini-1.5-pro)" in result["unified"]
    assert len(result["per_provider"]) == 2


@pytest.mark.anyio
@patch("app.services.dispatcher.call_gemini", new_callable=AsyncMock)
@patch("app.services.dispatcher.call_openai", new_callable=AsyncMock)
async def test_dispatch_parallel_mocked(mock_call_openai, mock_call_gemini):
    mock_call_openai.return_value = {
        "content": "OpenAI answer",
        "prompt_tokens": 5,
        "completion_tokens": 5,
        "success": True,
    }
    mock_call_gemini.return_value = {
        "content": "Gemini answer",
        "prompt_tokens": 6,
        "completion_tokens": 6,
        "success": True,
    }

    credentials = {"openai": "fake-openai-key", "gemini": "fake-gemini-key"}
    messages = [{"role": "user", "content": "What is AI?"}]

    result = await dispatch_parallel(credentials, messages)
    assert result["degraded"] is False
    assert "OpenAI answer" in result["unified"]
    assert "Gemini answer" in result["unified"]


def test_chat_endpoint_integration(client: TestClient, db_session):
    user = User(email="test@geminigpt.local", display_name="Test User", password_hash="test_password_hash")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    master = get_settings().fernet_key
    enc_key = encrypt_api_key("sk-test-123", master)
    cred = ProviderCredential(
        user_id=user.id, provider="openai", encrypted_key=enc_key, label="My OpenAI"
    )
    db_session.add(cred)
    conv = Conversation(user_id=user.id, title="Test Chat")
    db_session.add(conv)
    db_session.commit()
    db_session.refresh(conv)
    user_id, conv_id = user.id, conv.id

    global _test_user
    _test_user = user

    with patch("app.services.dispatcher._dispatch_one", new_callable=AsyncMock) as mock_dispatch:
        mock_dispatch.return_value = ProviderResponse(
            provider="openai",
            model="gpt-4o",
            content="Mocked response",
            prompt_tokens=10,
            completion_tokens=5,
            success=True,
        )

        response = client.post(
            "/api/v1/chat",
            json={
                "user_id": user_id,
                "conversation_id": conv_id,
                "messages": [{"role": "user", "content": "Hi"}],
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["degraded"] is True
        assert data["unified"] == "Mocked response"
