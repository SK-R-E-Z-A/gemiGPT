"""Google Gemini provider client wrapper for chat completions."""

import httpx
from typing import List, Dict, Any, AsyncIterator


async def call_gemini(
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: int = 1500,
) -> Dict[str, Any]:
    """Sends asynchronous request to Google Gemini generateContent API.

    Gemini's chat endpoint expects alternating `contents` entries where
    `role` is "user" or "model". System prompt is folded into `systemInstruction`.
    """
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    system_parts = [m["content"] for m in messages if m.get("role") == "system"]
    turns = [m for m in messages if m.get("role") in ("user", "assistant")]

    payload: Dict[str, Any] = {
        "contents": [
            {
                "role": "model" if m.get("role") == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in turns
        ],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        },
    }
    if system_parts:
        payload["systemInstruction"] = {"parts": [{"text": "\n".join(system_parts)}]}

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(url, json=payload)
        if response.status_code != 200:
            return {
                "success": False,
                "error": f"Gemini error {response.status_code}: {response.text}",
                "content": "",
                "prompt_tokens": 0,
                "completion_tokens": 0,
            }
        data = response.json()
        candidates = data.get("candidates", [])
        if not candidates:
            return {
                "success": False,
                "error": "Gemini returned no candidates",
                "content": "",
                "prompt_tokens": 0,
                "completion_tokens": 0,
            }
        candidate = candidates[0]
        content = "".join(part.get("text", "") for part in candidate.get("content", {}).get("parts", []))
        usage = data.get("usageMetadata", {})
        return {
            "success": True,
            "error": None,
            "content": content,
            "prompt_tokens": usage.get("promptTokenCount", 0),
            "completion_tokens": usage.get("candidatesTokenCount", 0),
        }


async def stream_gemini(
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: int = 1500,
) -> AsyncIterator[str]:
    """Stream Gemini generateContent tokens as text chunks."""
    # alt=sse is required, otherwise the endpoint returns a JSON array, not `data:` SSE lines.
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse&key={api_key}"

    system_parts = [m["content"] for m in messages if m.get("role") == "system"]
    turns = [m for m in messages if m.get("role") in ("user", "assistant")]

    payload: Dict[str, Any] = {
        "contents": [
            {
                "role": "model" if m.get("role") == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in turns
        ],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        },
    }
    if system_parts:
        payload["systemInstruction"] = {"parts": [{"text": "\n".join(system_parts)}]}

    async with httpx.AsyncClient(timeout=60.0) as client:
        async with client.stream("POST", url, json=payload) as response:
            if response.status_code != 200:
                body = await response.aread()
                yield f"Error: Gemini {response.status_code}: {body.decode()}"
                return
            async for line in response.aiter_lines():
                if not line:
                    continue
                # Gemini SSE lines are like "data: {...}"
                if line.startswith("data: "):
                    data_str = line[6:]
                    try:
                        import json
                        data = json.loads(data_str)
                        candidates = data.get("candidates", [])
                        for cand in candidates:
                            parts = cand.get("content", {}).get("parts", [])
                            for part in parts:
                                text = part.get("text", "")
                                if text:
                                    yield text
                    except Exception:
                        continue
