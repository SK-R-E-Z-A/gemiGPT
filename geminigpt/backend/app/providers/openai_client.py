"""OpenAI provider client wrapper for chat completions."""

import httpx
from typing import List, Dict, Any, AsyncIterator


async def call_openai(
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: int = 1500,
) -> Dict[str, Any]:
    """Sends asynchronous request to OpenAI Chat Completions API."""
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(url, json=payload, headers=headers)
        if response.status_code != 200:
            return {
                "success": False,
                "error": f"OpenAI error {response.status_code}: {response.text}",
                "content": "",
                "prompt_tokens": 0,
                "completion_tokens": 0,
            }
        data = response.json()
        choices = data.get("choices") or []
        choice = choices[0] if choices else {}
        content = choice.get("message", {}).get("content", "")
        usage = data.get("usage", {})
        return {
            "success": True,
            "error": None,
            "content": content,
            "prompt_tokens": usage.get("prompt_tokens", 0),
            "completion_tokens": usage.get("completion_tokens", 0),
        }


async def stream_openai(
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: int = 1500,
) -> AsyncIterator[str]:
    """Stream OpenAI chat completion tokens as text chunks."""
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": True,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        async with client.stream("POST", url, json=payload, headers=headers) as response:
            if response.status_code != 200:
                body = await response.aread()
                yield f"Error: OpenAI {response.status_code}: {body.decode()}"
                return
            async for line in response.aiter_lines():
                if line.startswith("data: "):
                    data_str = line[6:]
                    if data_str.strip() == "[DONE]":
                        break
                    try:
                        import json
                        data = json.loads(data_str)
                        choice = data.get("choices", [{}])[0]
                        delta = choice.get("delta", {})
                        content = delta.get("content", "")
                        if content:
                            yield content
                    except Exception:
                        continue
