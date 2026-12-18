"""Provider-independent LLM abstraction supporting Gemini, OpenAI, and OpenAI-compatible APIs."""
from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from typing import Any, AsyncIterator, Dict, List, Optional

import httpx

from app.core.config import get_settings
from app.core.logging import logger


@dataclass
class LLMResponse:
    ok: bool
    content: str
    provider: str
    model: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    error: str = ""
    configured: bool = True


class LLMService:
    def __init__(self) -> None:
        self.settings = get_settings()

    def status(self) -> Dict[str, Any]:
        provider = self.settings.LLM_PROVIDER
        has_gemini = bool(self.settings.GEMINI_API_KEY.strip())
        has_openai = bool(self.settings.OPENAI_API_KEY.strip())
        configured = (
            (provider == "gemini" and has_gemini)
            or (provider == "openai" and has_openai)
            or (provider == "openai_compatible" and bool(self.settings.LLM_BASE_URL.strip()))
        )
        return {
            "provider": provider,
            "model": self.settings.LLM_MODEL,
            "configured": configured,
            "has_gemini_key": has_gemini,
            "has_openai_key": has_openai,
            "embedding_provider": self.settings.EMBEDDING_PROVIDER,
            "embedding_model": self.settings.EMBEDDING_MODEL,
            "message": (
                f"Active LLM provider: {provider} ({self.settings.LLM_MODEL})"
                if configured
                else "No external LLM API key configured. Deterministic, ML, NLP, and grounded extractive modes are active. Set LLM_PROVIDER and GEMINI_API_KEY or OPENAI_API_KEY to enable generative synthesis."
            ),
        }

    def is_configured(self) -> bool:
        return bool(self.status()["configured"])

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
        json_mode: bool = False,
    ) -> LLMResponse:
        st = self.status()
        if not st["configured"]:
            return LLMResponse(
                ok=False,
                content="",
                provider=st["provider"],
                model=st["model"],
                configured=False,
                error="LLM provider is not configured (missing API key or LLM_PROVIDER=none).",
            )

        last_error = ""
        for attempt in range(self.settings.LLM_MAX_RETRIES + 1):
            try:
                if st["provider"] == "gemini":
                    return await self._call_gemini(system_prompt, user_prompt, temperature, json_mode)
                return await self._call_openai_compatible(system_prompt, user_prompt, temperature, json_mode)
            except (httpx.TimeoutException, httpx.HTTPStatusError, httpx.RequestError) as exc:
                last_error = str(exc)
                logger.warning("LLM call attempt %s failed: %s", attempt + 1, last_error)
                if attempt < self.settings.LLM_MAX_RETRIES:
                    await asyncio.sleep(1.2 * (attempt + 1))
            except Exception as exc:
                last_error = str(exc)
                break

        return LLMResponse(
            ok=False,
            content="",
            provider=st["provider"],
            model=st["model"],
            configured=True,
            error=f"LLM provider error: {last_error}",
        )

    async def _call_gemini(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> LLMResponse:
        model = self.settings.LLM_MODEL or "gemini-2.5-flash"
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": temperature},
        }
        if json_mode:
            payload["generationConfig"]["responseMimeType"] = "application/json"

        async with httpx.AsyncClient(timeout=self.settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, params={"key": self.settings.GEMINI_API_KEY}, json=payload)
            resp.raise_for_status()
            data = resp.json()

        candidates = data.get("candidates") or []
        text = ""
        if candidates:
            parts = candidates[0].get("content", {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts)
        usage = data.get("usageMetadata") or {}
        return LLMResponse(
            ok=bool(text),
            content=text,
            provider="gemini",
            model=model,
            prompt_tokens=int(usage.get("promptTokenCount", 0)),
            completion_tokens=int(usage.get("candidatesTokenCount", 0)),
            total_tokens=int(usage.get("totalTokenCount", 0)),
            error="" if text else "Empty response from Gemini API.",
        )

    async def _call_openai_compatible(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> LLMResponse:
        base = (self.settings.LLM_BASE_URL or "https://api.openai.com/v1").rstrip("/")
        url = f"{base}/chat/completions"
        model = self.settings.LLM_MODEL or "gpt-4o-mini"
        headers = {"Authorization": f"Bearer {self.settings.OPENAI_API_KEY}"}
        payload: Dict[str, Any] = {
            "model": model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        async with httpx.AsyncClient(timeout=self.settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        choices = data.get("choices") or []
        text = choices[0]["message"]["content"] if choices else ""
        usage = data.get("usage") or {}
        return LLMResponse(
            ok=bool(text),
            content=text,
            provider=self.settings.LLM_PROVIDER,
            model=model,
            prompt_tokens=int(usage.get("prompt_tokens", 0)),
            completion_tokens=int(usage.get("completion_tokens", 0)),
            total_tokens=int(usage.get("total_tokens", 0)),
            error="" if text else "Empty response from OpenAI-compatible API.",
        )

    async def stream_text_sse(self, text: str, meta: Optional[Dict[str, Any]] = None) -> AsyncIterator[str]:
        """Stream structured SSE events for UI progress & token delivery."""
        yield f"data: {json.dumps({'event': 'meta', **(meta or {})})}\n\n"
        words = text.split(" ")
        chunk_size = 6
        for i in range(0, len(words), chunk_size):
            piece = " ".join(words[i : i + chunk_size]) + (" " if i + chunk_size < len(words) else "")
            yield f"data: {json.dumps({'event': 'delta', 'text': piece})}\n\n"
            await asyncio.sleep(0.02)
        yield f"data: {json.dumps({'event': 'done'})}\n\n"


llm_service = LLMService()
