"""Parallel dispatch architecture — fan out to multiple providers simultaneously with retry."""

import asyncio
import random
from typing import List, Dict, Any

from app.providers.openai_client import call_openai
from app.providers.gemini_client import call_gemini
from app.services.synthesizer import ProviderResponse, synthesize

DEFAULT_MODELS = {
    "openai": "gpt-4o",
    "gemini": "gemini-1.5-pro",
}

MAX_RETRIES = 2
BASE_BACKOFF = 1.0  # seconds


async def _dispatch_one(
    provider: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float,
    max_tokens: int,
) -> ProviderResponse:
    if provider == "openai":
        func = call_openai
    elif provider == "gemini":
        func = call_gemini
    else:
        return ProviderResponse(
            provider=provider,
            model=model,
            content="",
            success=False,
            error=f"Unknown provider: {provider}",
        )

    last_error = None
    for attempt in range(MAX_RETRIES + 1):
        try:
            result = await func(api_key, model, messages, temperature, max_tokens)
            if result.get("success"):
                return ProviderResponse(
                    provider=provider,
                    model=model,
                    content=result.get("content", ""),
                    prompt_tokens=result.get("prompt_tokens", 0),
                    completion_tokens=result.get("completion_tokens", 0),
                    success=True,
                    error=None,
                )
            last_error = result.get("error", f"{provider} returned unsuccessful response")
        except Exception as exc:  # noqa: BLE001
            last_error = str(exc)

        if attempt < MAX_RETRIES:
            # Exponential backoff with jitter: base * 2^attempt + random jitter
            delay = BASE_BACKOFF * (2 ** attempt) + random.uniform(0, 0.5)
            await asyncio.sleep(delay)

    return ProviderResponse(
        provider=provider,
        model=model,
        content="",
        success=False,
        error=last_error or f"{provider} failed after {MAX_RETRIES + 1} attempts",
    )


async def dispatch_parallel(
    credentials: Dict[str, str],
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: int = 1500,
    models: Dict[str, str] | None = None,
) -> Dict[str, Any]:
    """Fires all configured providers concurrently and fuses their answers.

    `credentials` maps provider name -> decrypted API key. Only providers that
    have a key are dispatched; missing ones are skipped, not errored.
    Each provider is wrapped with retry/backoff, so a single transient failure
    never stalls the other.
    """
    model_map = {**DEFAULT_MODELS, **(models or {})}
    tasks = []
    for provider, api_key in credentials.items():
        tasks.append(
            _dispatch_one(
                provider,
                api_key,
                model_map.get(provider, provider),
                messages,
                temperature,
                max_tokens,
            )
        )

    responses = list(await asyncio.gather(*tasks, return_exceptions=False)) if tasks else []
    return synthesize(responses)