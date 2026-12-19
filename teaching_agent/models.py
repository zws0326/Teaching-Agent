"""Only provider protocol lives here. No course, voice heuristics or routing."""

import json

import aiohttp

from backend.deepseek_text import DeepSeekText
from .credentials import deepseek_key, saved_path


class StreamError(ValueError):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


async def decode_stream(stream, emit, usage):
    """SSE chunks can split call arguments, function names and ordinary prose."""
    calls = {}
    parts = []
    end = None
    async for raw in stream:
        if not raw.startswith(b"data:"):
            continue
        payload = raw[5:].strip()
        if payload == b"[DONE]":
            break
        try:
            event = json.loads(payload)
        except (json.JSONDecodeError, UnicodeError) as exc:
            raise StreamError("malformed_stream") from exc
        if not isinstance(event, dict) or event.get("error"):
            raise StreamError("provider_stream")
        if event.get("usage"):
            usage(event["usage"])
        if not event.get("choices"):
            continue
        choice = event["choices"][0]
        delta = choice.get("delta") or {}
        if chunk := delta.get("content"):
            parts.append(chunk)
            await emit(chunk)
        for fragment in delta.get("tool_calls") or []:
            slot = calls.setdefault(
                fragment["index"],
                {
                    "id": "",
                    "type": "function",
                    "function": {"name": "", "arguments": ""},
                },
            )
            slot["id"] += fragment.get("id") or ""
            for k in ("name", "arguments"):
                slot["function"][k] += (fragment.get("function") or {}).get(k) or ""
        if choice.get("finish_reason"):
            end = choice["finish_reason"]
    if end == "length":
        raise StreamError("output_length")
    if end == "content_filter":
        raise StreamError("content_filter")
    if end not in ("stop", "tool_calls"):
        raise StreamError("incomplete_stream")
    if bool(calls) != (end == "tool_calls"):
        raise StreamError("incomplete_call")
    return {
        "role": "assistant",
        "content": "".join(parts),
        "tool_calls": [calls[k] for k in sorted(calls)],
    }


class Chat:
    request_timeout = None

    def __init__(self, models, emit):
        self.models = models
        self.emit = emit
        self.started = False

    async def complete(self, messages, tools, *, json_object=False):
        self.models.refresh_key()
        key = self.models.key
        if not key:
            raise LookupError("deepseek_unconfigured")
        payload = {
            "model": DeepSeekText.model,
            "messages": messages,
            "stream": True,
            "thinking": {"type": "disabled"},
            "stream_options": {"include_usage": True},
            "max_tokens": self.models.output_limit,
        }
        if tools:
            payload["tools"] = tools
        if json_object:
            payload["response_format"] = {"type": "json_object"}
        prior = self.started

        async def segment(text):
            nonlocal prior
            await self.emit(("\n\n" if prior else "") + text)
            prior = False
            self.started = True

        async with self.models.http.post(
            "https://api.deepseek.com/chat/completions",
            headers={"Authorization": "Bearer " + key},
            json=payload,
            allow_redirects=False,
            timeout=aiohttp.ClientTimeout(total=None, sock_connect=8, sock_read=45),
        ) as res:
            res.raise_for_status()
            return await decode_stream(res.content, segment, self.models.count)


class Models:
    def __init__(self, http, output_limit=DeepSeekText.max_output_tokens):
        self.http = http
        self.key_revision = 0
        self._stamp = object()
        self.refresh_key()
        self.output_limit = output_limit
        self.usage = {"prompt_tokens": 0, "completion_tokens": 0}
        self.completed = 0

    def refresh_key(self):
        path = saved_path()
        try:
            stamp = path.stat().st_mtime_ns if path else None
        except OSError:
            stamp = None
        if stamp == self._stamp:
            return False
        self._stamp = stamp
        self.key = deepseek_key()
        self.key_revision += 1
        return True

    def count(self, usage):
        self.completed += 1
        for k in self.usage:
            self.usage[k] += usage.get(k, 0)

    def chat(self, emit):
        return Chat(self, emit)

    async def summarize(self, guide, material):
        # An independent stream has neither classroom tools nor a UI emitter.
        async def discard(_):
            pass

        result = await Chat(self, discard).complete(
            [
                {"role": "system", "content": guide},
                {"role": "user", "content": material},
            ],
            [],
            json_object=True,
        )
        if result.get("tool_calls"):
            raise StreamError("unexpected_summary_action")
        return result["content"]
