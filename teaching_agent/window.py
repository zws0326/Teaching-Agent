"""Assemble the initial lesson and retain complete tool exchanges as it evolves."""

import json
from collections import deque

from backend.deepseek_text import DeepSeekText

from .context import OPENING_TARGET, compact, estimate
from .memory import WATERMARK


def system(content):
    return {"role": "system", "content": content}


def size(messages):
    return sum(estimate(m) + 1 for m in messages)


def opening(prompt, course, scene, question, history, tools):
    prefix = [system(prompt)]
    request = {"role": "user", "content": question}
    facts = {"current": scene}
    heading = "发问时的课堂现场。nearby 是相关课页资料，不代表正在显示。"
    selected = scene.get("board", {}).get("selected")
    if selected:
        heading = (
            "学生本次明确点选了一个部件，见本条末尾的 studentSelection。"
            "用选中项的唯一 id 理解指代，同名部件是不同对象，范围以学生本次要求为准。"
            + heading
        )
    if course:
        here = scene.get("page", {}).get("id")
        prior = history.rows[-1]["at"] if history.rows else {}
        if prior.get("edition") == course.edition and prior.get("consulted"):
            facts["consulted"] = prior["consulted"]
        available = (
            OPENING_TARGET
            - estimate(tools)
            - size(prefix + [request, system(heading + compact(facts))])
        )
        index = course.outline(available, here)
        prefix.append(system("课程索引，按 columns 顺序逐页列出。" + compact(index)))
        unit = scene.get("page", {}).get("node")
        material = course.material.get(unit)
        if material and estimate(material) + estimate(index) < available:
            facts["unitMaterial"] = material
        available = (
            OPENING_TARGET
            - estimate(tools)
            - size(prefix + [request, system(heading + compact(facts))])
        )
        facts["nearby"] = course.nearby(
            here, scene["course"]["visitedPages"], available, facts.get("consulted", ())
        )
    if selected:
        facts["studentSelection"] = selected
    return prefix, [system(heading + compact(facts)), request]


class TurnWindow:
    """Evict by token cost, never by number of actions.

    History remains addressable in the classroom. An assistant tool request
    and ALL of its results stay together or leave together. The latest tool
    result and the student's original question always stay in the request.
    """

    def __init__(self, prompt, course, scene, question, history, tools):
        self.prefix, self.current = opening(
            prompt, course, scene, question, history, tools
        )
        self.history = history
        self.fixed_cost = estimate(tools) + size(self.prefix + self.current)
        self.without_question = self.fixed_cost - size(self.current[-1:])
        self.available = DeepSeekText.max_input_tokens - self.fixed_cost
        self.watermark = (
            int(DeepSeekText.max_input_tokens * WATERMARK) - self.fixed_cost
        )
        self.recap = history.recap
        self.previous, self.previous_cost = history.pack(self.available)
        self.exchanges = deque()
        self.tool_cost = 0
        self.evicted = 0
        self.reduced_through = 0
        self.messages = [*self.prefix, *self.previous, *self.current]
        self.sent = len(self.messages)

    def pack(self, messages):
        batch = messages[self.sent :]
        cost = size(batch)
        self.exchanges.append((cost, batch))
        self.tool_cost += cost
        changed = self.history.recap is not self.recap
        if self.previous_cost + self.tool_cost >= self.watermark:
            changed = self._fold_screens() or changed
        if not changed and self.previous_cost + self.tool_cost <= self.available:
            self.sent = len(messages)
            return messages
        # Trim older exchanges without ever leaving a tool result orphaned.
        while len(self.exchanges) > 1 and self.tool_cost > self.available:
            dropped, _ = self.exchanges.popleft()
            self.tool_cost -= dropped
            self.evicted += 1
        note = []
        if self.evicted:
            note = [
                system(
                    "本轮较早的工具往返已移出窗口，数量为 "
                    + str(self.evicted)
                    + "。需要时重新观察现场，已执行的操作不必重做。"
                )
            ]
        self.previous, self.previous_cost = self.history.pack(
            self.available - self.tool_cost - size(note)
        )
        self.recap = self.history.recap
        self.previous_cost += size(note)
        result = [*self.prefix, *self.previous, *self.current, *note]
        for _, group in self.exchanges:
            result.extend(group)
        self.sent = len(result)
        return result

    def _fold_screens(self):
        """Keep the latest classroom view, not a full copy per old receipt."""
        changed = False
        seen = False
        prior = self.reduced_through
        for index in range(len(self.exchanges) - 1, -1, -1):
            ordinal = self.evicted + index + 1
            if ordinal <= prior:
                break
            cost, group = self.exchanges[index]
            updated = None
            for pos, msg in enumerate(group):
                if msg["role"] != "tool":
                    continue
                receipt = json.loads(msg["content"])
                if not isinstance(receipt, dict) or not isinstance(
                    receipt.get("current"), dict
                ):
                    continue
                if not seen:
                    self.reduced_through = ordinal - 1
                    seen = True
                    break
                old = receipt.pop("current")
                receipt["earlierView"] = {
                    "page": old.get("page", {}).get("number"),
                    "boardRev": old.get("board", {}).get("contentRev"),
                }
                if updated is None:
                    updated = list(group)
                updated[pos] = {**msg, "content": compact(receipt)}
            if updated is not None and (new_cost := size(updated)) < cost:
                self.exchanges[index] = (new_cost, updated)
                self.tool_cost += new_cost - cost
                changed = True
        return changed
