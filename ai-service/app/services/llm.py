"""Single entry point for all Groq LLM calls.

Keeps the API key on the Python service, enforces input/output limits,
handles timeouts, and validates JSON responses.
"""
import json
import logging
import re

import requests

from app.core.config import GROQ_API_KEY, GROQ_MODEL

logger = logging.getLogger(__name__)

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
MAX_INPUT_CHARS = 48_000  # ~12k tokens; keep well under model context limits
SECTION_CHARS = 16_000
DEFAULT_TIMEOUT = (5, 60)  # (connect, read) seconds


class LLMError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def truncate_text(text: str, limit: int = MAX_INPUT_CHARS) -> str:
    """Trim oversized source text safely so prompts stay within token limits."""
    if len(text) <= limit:
        return text
    return text[:limit].rstrip() + "\n\n[Source text truncated to stay within model limits]"


def split_sections(text: str, size: int = SECTION_CHARS) -> list[str]:
    """Split long text on paragraph/word boundaries for map-reduce summarization."""
    if len(text) <= size:
        return [text]

    sections = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            split_at = text.rfind("\n\n", start + size // 2, end)
            if split_at == -1:
                split_at = text.rfind(" ", start + size // 2, end)
            if split_at != -1:
                end = split_at
        sections.append(text[start:end].strip())
        start = end
    return [s for s in sections if s]


def _parse_json(raw: str) -> dict:
    """Parse model output as JSON, tolerating accidental markdown fences."""
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except (ValueError, TypeError):
        raise LLMError(502, "AI model returned invalid JSON")
    if not isinstance(parsed, dict):
        raise LLMError(502, "AI model returned an unexpected JSON shape")
    return parsed


def call_groq(
    system_prompt: str,
    user_prompt: str,
    *,
    json_mode: bool = False,
    max_tokens: int = 2048,
    temperature: float = 0.2,
) -> str | dict:
    """Send a chat completion request to Groq and return text or parsed JSON."""
    if not GROQ_API_KEY:
        raise LLMError(503, "Groq API key is not configured on the AI service")

    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_completion_tokens": max_tokens,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    try:
        response = requests.post(
            GROQ_API_URL,
            json=payload,
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            timeout=DEFAULT_TIMEOUT,
        )
    except requests.Timeout:
        raise LLMError(504, "Groq request timed out")
    except requests.RequestException as exc:
        logger.error("Groq network error: %s", type(exc).__name__)
        raise LLMError(502, "Unable to reach Groq API")

    if response.status_code == 429:
        raise LLMError(429, "Groq rate limit reached. Please try again shortly.")
    if response.status_code == 401:
        raise LLMError(502, "Groq authentication failed. Check GROQ_API_KEY.")
    if response.status_code >= 400:
        # Log safe details server-side; never echo the key or full request.
        logger.error("Groq returned HTTP %s: %s", response.status_code, response.text[:300])
        raise LLMError(502, f"Groq API error (HTTP {response.status_code})")

    try:
        data = response.json()
        content = data["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError):
        logger.error("Unexpected Groq response shape")
        raise LLMError(502, "Groq returned an unexpected response")

    if not content or not content.strip():
        raise LLMError(502, "Groq returned an empty response")

    return _parse_json(content) if json_mode else content.strip()


def call_groq_json(system_prompt: str, user_prompt: str, *, max_tokens: int = 2048) -> dict:
    return call_groq(
        system_prompt,
        user_prompt,
        json_mode=True,
        max_tokens=max_tokens,
    )
