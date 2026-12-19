"""The shared validators used for chart labels.
The credential-request check is from Freefall (MIT, see frontend/public/licenses/Freefall-MIT.txt).
"""

import re
import uuid

SHAPES = {"chart": 32}
_ASKS_SECRET = re.compile(
    r"\b(?:enter|type|give|send|share|tell|provide|paste|input|write|re-?enter|confirm|submit|say|read out|"
    r"what(?:'s| is))\b[^.\n]{0,30}?\b(?:password|passcode|passphrase|pin|"
    r"(?:verification|security|one[- ]time|2fa|login|sms|authentication) code)s?\b",
    re.IGNORECASE,
)


def asks_for_secret(text: str) -> bool:
    return bool(_ASKS_SECRET.search(text))


SPECIAL = re.compile(
    r"[\x00-\x1f\x7f-\x9f<>{}\u202a-\u202e\u2066-\u2069]|(?:https?|javascript|data|file|vbscript):|(?:on\w+\s*=)|(?:!\[)|(?:\]\()",
    re.I,
)


def plain(value, limit):
    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value) > limit
        or SPECIAL.search(value)
        or re.search(r"sk-[\w.-]{12,}", value)
    ):
        raise ValueError("invalid_display_text")
    return value.strip()


def fresh(prefix):
    return prefix + uuid.uuid4().hex[:16]


FORBID = re.compile(
    r"(?:提供|发送|说出|输入|粘贴|告诉|读出|交出|确认|填写|请写|写上|上传).{0,12}"
    r"(?:验证码|口令|密码|安全码|私钥|密钥|信用卡号|身份证号)|(?:api.?key|password|密钥|令牌)\s*[=:：]",
    re.I,
)


def safe(value, cap):
    text = plain(value, cap)
    if (
        asks_for_secret(text)
        or FORBID.search(text)
        or re.search(r"\b(?:1\d{10}|\d{15,19})\b", text)
    ):
        raise ValueError("unsafe_overlay")
    return text


def item(kind, text, *, zone="auto", color="ink", **extra):
    return {
        "id": fresh("n"),
        "kind": kind,
        "text": safe(text, SHAPES[kind]),
        "zone": zone,
        "color": color,
        **extra,
    }
