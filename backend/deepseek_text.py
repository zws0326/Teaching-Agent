"""DeepSeek chat transport. Conversation and tool policy live in the caller."""

import math
import re

_LATIN = re.compile(r"[a-zA-Z ]+")
_CJK = re.compile(r"[\u3400-\u9fff\u3000-\u303f\uff01-\uff60]+")


class DeepSeekText:
    model = "deepseek-flash"

    context_window = 1_000_000
    max_input_tokens = 500_000
    max_output_tokens = 384_000

    @staticmethod
    def count_tokens(text: str) -> int:
        """Estimated input for history packing only. Billing uses reported usage."""
        latin = sum(len(s) for s in _LATIN.findall(text))
        cjk = sum(len(s) for s in _CJK.findall(text))
        # Leave additional headroom for punctuation, formulas and rare terms.
        other = len(text) - latin - cjk
        return math.ceil(latin * 0.35 + cjk * 0.7 + other)
