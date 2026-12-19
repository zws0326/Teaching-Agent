"""Provider-independent tool loop. No product or transport imports."""

import asyncio
import json
from dataclasses import dataclass
from itertools import count


class AgentError(Exception):
    """The code, never provider data, may be used for diagnostics."""


@dataclass(frozen=True, slots=True)
class Decision:
    stop: bool = False
    feedback: str = ""
    answer_only: bool = False


def unique(pairs):
    obj = {}
    for k, v in pairs:
        if k in obj:
            raise ValueError("duplicate key")
        obj[k] = v
    return obj


def arguments(value, *, max_chars=8192):
    if isinstance(value, str) and (max_chars is None or len(value) <= max_chars):
        value = json.loads(value, object_pairs_hook=unique)
    if not isinstance(value, dict):
        raise ValueError("arguments")
    wire = json.dumps(
        value, allow_nan=False, separators=(",", ":"), sort_keys=True, ensure_ascii=False
    )
    if max_chars is not None and len(wire) > max_chars:
        raise ValueError("arguments")
    return value, wire


async def run(
    provider, registry, messages, *, active=lambda: True, limit=None, interim=None, checkpoint=None,
    open_ended=False, pack=None
):
    """Call complete(messages, tools) and dispatch data through registry.call.

    Legacy callers keep their original budgets. An open-ended exchange
    ends on a final answer, cancellation or failure. A packer may replace
    completed exchanges before the next inference. No implicit retries.
    """
    steps = None
    if not open_ended:
        ceiling = limit if limit is not None else getattr(provider, "max_steps", 4)
        steps = max(1, min(ceiling, 6)) if type(ceiling) is int else 4
    functions = registry.schema()
    allowed = {row["function"]["name"] for row in functions}
    history = list(messages)
    cache = {}
    total = 0
    for index in count() if steps is None else range(steps):
        remaining = None if steps is None else steps - index - 1
        if open_ended:
            await asyncio.sleep(0)
        if not active():
            raise AgentError("inactive")
        async with asyncio.timeout(getattr(provider, "request_timeout", None)):
            method = getattr(provider, "complete", None)
            answer = (
                await method(list(history), functions)
                if method
                else await provider.step(messages=list(history), tools=functions)
            )
        if not active():
            raise AgentError("inactive")
        if (
            not isinstance(answer, dict)
            or answer.get("role", "assistant") != "assistant"
            or answer.get("refusal")
        ):
            raise AgentError("invalid_reply")
        calls = answer.get("tool_calls") or []
        content = answer.get("content")
        if not calls:
            if content is not None and not isinstance(content, str):
                raise AgentError("invalid_reply")
            final = (content or "").strip()
            if checkpoint:
                check = await checkpoint(final, (), remaining)
                if (remaining is None or remaining) and check.feedback and not check.stop:
                    history.extend(
                        (
                            {"role": "assistant", "content": final},
                            {"role": "system", "content": check.feedback},
                        )
                    )
                    if check.answer_only:
                        functions, allowed = [], set()
                    continue
            return final
        if (
            not functions
            or not isinstance(calls, list)
            or not open_ended and (len(calls) > 8 or total + len(calls) > 12)
        ):
            raise AgentError("call_limit")
        total += len(calls)
        prepared = []
        for entry in calls:
            if not isinstance(entry, dict) or entry.get("type", "function") != "function":
                raise AgentError("invalid_call")
            key = entry.get("id")
            fn = entry.get("function")
            if not isinstance(key, str) or not 0 < len(key) <= 180 or not isinstance(fn, dict):
                raise AgentError("invalid_call")
            name = fn.get("name")
            if not isinstance(name, str) or len(name) > 80:
                raise AgentError("invalid_call")
            try:
                data, wire = arguments(fn.get("arguments"), max_chars=None if open_ended else 8192)
            except (ValueError, TypeError, OverflowError, RecursionError):
                data, wire = None, "{}"
            prepared.append((key, name, data, wire))
        ai = {
            "role": "assistant",
            "content": content if isinstance(content, str) else None,
            "tool_calls": [
                {"id": k, "type": "function", "function": {"name": n, "arguments": w}}
                for k, n, _, w in prepared
            ],
        }
        if isinstance(answer.get("reasoning_content"), str):
            ai["reasoning_content"] = answer["reasoning_content"]
        history.append(ai)
        if interim and isinstance(content, str) and content.strip():
            await interim(content)
        results = []
        for key, name, args, wire in prepared:
            if not active():
                raise AgentError("inactive")
            if key in cache:
                prior_name, prior_wire, result = cache[key]
                if (name, wire) != (prior_name, prior_wire):
                    raise AgentError("conflicting_call")
            else:
                if name not in allowed or args is None:
                    result = {"ok": False, "status": "invalid_request"}
                else:
                    result = await registry.call(name, args)
                cache[key] = (name, wire, result)
            results.append((name, args, result))
        if checkpoint:
            check = await checkpoint(content or "", results, remaining)
            if check.stop:
                return content.strip() if isinstance(content, str) else ""
            if check.answer_only:
                functions, allowed = [], set()
        for (key, *_), (_, _, result) in zip(prepared, results):
            history.append(
                {
                    "role": "tool",
                    "tool_call_id": key,
                    "content": json.dumps(
                        result, ensure_ascii=False, allow_nan=False, separators=(",", ":")
                    ),
                }
            )
        if checkpoint and check.feedback:
            history.append({"role": "system", "content": check.feedback})
        if pack is not None:
            history = pack(history)
    raise AgentError("step_limit")
