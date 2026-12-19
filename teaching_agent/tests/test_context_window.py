"""Provider-free tests. Counts here exercise removed guards, not product policy."""

import asyncio
import json
import unittest
from types import SimpleNamespace

from backend.agent_loop import AgentError, run
from backend.deepseek_text import DeepSeekText
from teaching_agent.context import (
    OPENING_TARGET,
    Course,
    History,
    estimate,
    portion,
    snapshot,
)
from teaching_agent.core import Agent, Turn
from teaching_agent.memory import Compactor
from teaching_agent.models import Models, StreamError, decode_stream
from teaching_agent.server import DIST
from teaching_agent.tools import Classroom
from teaching_agent.window import TurnWindow


def call(n, name, **args):
    return {
        "role": "assistant",
        "tool_calls": [
            {
                "id": str(n),
                "type": "function",
                "function": {"name": name, "arguments": json.dumps(args)},
            }
        ],
    }


def course():
    book = json.loads((DIST / "library" / "catalog.json").read_bytes())["courses"][0]
    chapter = book["chapters"][0]
    return Course.open(
        DIST,
        {
            "course": book["id"],
            "chapter": chapter["id"],
            "revision": chapter["revision"],
        },
    )


def frame(message):
    body = message["content"]
    return json.loads(body[body.index("{") :])


class Published(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.c = course()

    def setUp(self):
        self.h = History()
        self.agent = Agent(self.c, self.h, None, None)
        self.tools = self.agent.tools
        self.scene = self.tools.begin(
            {
                "page": "k07.practice",
                "visited": ["k07.practice", "bad", "k01.definition"],
            }
        )

    def opening(self):
        return self.agent.window(Turn("id", "这道题应该看哪里？", {}), self.scene)

    def test_opening_and_progress(self):
        w = self.opening()
        self.assertLess(
            estimate(w.messages) + estimate(self.tools.schema()), OPENING_TARGET
        )
        index = frame(w.prefix[-1])
        self.assertEqual([p[1] for p in index["pages"]], self.c.order)
        self.assertEqual(len(index["pages"]), 116)
        self.assertTrue(all(p[-1] for p in index["pages"]))
        context = frame(w.current[0])
        self.assertEqual(context["current"]["course"]["chapterNumber"], 1)
        self.assertEqual(context["unitMaterial"]["section"], "1.1.4")
        self.assertEqual(context["current"]["course"]["visitedPages"], [1, 40])
        self.assertEqual(
            {p["number"] for p in context["nearby"]}, {1, 34, 35, 36, 37, 38, 39, 41}
        )
        self.assertTrue(all(p.get("anchors") for p in context["nearby"]))
        self.scene = self.tools.begin({"page": "k19.definition"})
        self.assertEqual(w.prefix, self.opening().prefix)

    async def test_multiread_and_unknown(self):
        result = await self.tools.observe(
            "read", pages=[51, "53", "k20.practice.transfer", 53]
        )
        self.assertEqual(result["sources"], [51, 53, 116])
        self.assertIn("9,602,895.73", result["pages"][1]["text"])
        self.assertEqual(
            (await self.tools.observe("read", unit="k07"))["sources"],
            list(range(34, 42)),
        )
        bad = await self.tools.observe("read", pages=["bad", 35, 9999])
        self.assertEqual(bad["missing"], ["bad", 9999])
        self.assertEqual(bad["sources"], [35])
        self.assertEqual(self.tools.current(), self.scene)

    async def test_search_and_followup_isolation(self):
        result = await self.tools.observe("search", query=["迁都法规", "最新报价"])
        self.assertEqual(result["sources"], [66, 114])
        self.assertIn("1,250", result["pages"][1]["text"])
        self.assertEqual(result["pages"][1]["neighbors"], [113, 115])
        self.h.add(
            Turn(
                "r",
                "查原文",
                {"edition": self.c.edition, "consulted": result["sources"]},
                "查到了。",
            ),
            "done",
        )
        facts = frame(self.opening().current[0])
        self.assertTrue({66, 114} <= {p["number"] for p in facts["nearby"]})
        self.assertEqual(facts["current"]["course"]["visitedPages"], [1, 40])
        self.h.add(
            Turn(
                "s",
                "换一课",
                {"edition": ("other", "lesson", "1"), "consulted": [99999]},
            ),
            "done",
        )
        self.assertNotIn("consulted", frame(self.opening().current[0]))
        no_course = Classroom(None, self.h, None)
        self.assertNotIn(
            "query",
            no_course.functions["observe"][1]["function"]["parameters"]["properties"],
        )
        self.assertNotIn("navigate", no_course.functions)

    async def test_unfamiliar_content(self):
        c = Course(
            "星表",
            [
                {
                    "node": "u",
                    "id": "a",
                    "title": "银河",
                    "text": "观察日食的预报",
                    "stage": "text",
                    "anchors": [{"text": "星图符号"}],
                },
                {
                    "node": "v",
                    "id": "b",
                    "title": "潮汐",
                    "term": "CoAsT",
                    "text": "近海观测",
                    "stage": "other",
                },
            ],
            [],
        )
        t = Classroom(c, History(), None)
        self.assertEqual(
            (await t.observe("search", query=["星图符号", "ｃｏａｓｔ"]))["sources"],
            [1, 2],
        )
        fuzzy = await t.observe("search", query="日食时间")
        self.assertEqual(fuzzy["pages"][0]["matches"], [])
        self.assertEqual(fuzzy["pages"][0]["relatedOnly"], ["日食时间"])
        self.assertEqual((await t.observe("search", query="双曲线"))["count"], 0)
        self.assertEqual((await t.observe("read", unit="v"))["sources"], [2])
        self.assertEqual(c.numbers["a"], 1)

    def test_large_course_has_a_map_and_complete_cursors(self):
        records = [
            {
                "node": "u" + str(i // 20),
                "id": "p" + str(i),
                "title": "任意课页" + str(i),
                "stage": "text",
                "text": "这是原文的第" + str(i) + "页。",
            }
            for i in range(3000)
        ]
        c = Course("新课", records, [])
        outline = c.outline(43000, "p2106")
        self.assertTrue(outline["partial"])
        self.assertIn("p2106", [r[1] for r in outline["pages"]])
        self.assertEqual(outline["units"][-1][-1], 3000)
        result = []
        offset = 0
        while offset is not None:
            batch = c.directory(offset)
            result.extend(r[1] for r in batch["pages"])
            offset = batch["nextOffset"]
        self.assertEqual(result, c.order)
        self.assertEqual(portion([1, 2], 0, str, 1)["nextOffset"], 1)

    def test_long_conversation_packs_by_tokens_and_keeps_original(self):
        for i in range(13):
            self.h.add(Turn(str(i), "是哪一段？" + str(i), {}, "星" * 25000), "done")
        w = self.opening()
        self.assertGreater(estimate(w.messages), 200000)
        self.assertEqual(len([m for m in w.previous if m["role"] == "user"]), 13)
        for i in range(13, 33):
            self.h.add(Turn(str(i), "何时？", {}, "海" * 25000), "done")
        w = self.opening()
        self.assertLess(
            estimate(w.messages) + estimate(self.tools.schema()),
            DeepSeekText.max_input_tokens,
        )
        self.assertGreater(estimate(w.messages), 450000)
        self.assertIn("omittedTurns", w.previous[0]["content"])
        offset = 0
        restored = ""
        while offset is not None:
            chunk = self.h.original("0", offset)
            restored += chunk["answer"]
            offset = chunk["nextOffset"]
        self.assertEqual(restored, "星" * 25000)
        self.assertEqual(Models(None).output_limit, 384000)

    def test_no_orphaned_tool_results(self):
        w = TurnWindow(
            "prompt", None, snapshot(None, {}, self.h), "当前问题", self.h, []
        )
        w.available = 1800
        history = w.messages
        for i in range(45):
            batch = call(i, "observe", view="current")
            history = w.pack(
                history
                + [
                    batch,
                    {"role": "tool", "tool_call_id": str(i), "content": "星" * 450},
                ]
            )
        self.assertGreater(w.evicted, 0)
        ids = [m["tool_calls"][0]["id"] for m in history if m["role"] == "assistant"]
        self.assertEqual(
            ids, [m["tool_call_id"] for m in history if m["role"] == "tool"]
        )
        self.assertEqual(ids[-1], "44")
        self.assertEqual(
            [m["content"] for m in history if m["role"] == "user"], ["当前问题"]
        )


class SessionMemory(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.h = History()
        for i in range(24):
            self.h.add(Turn(str(i), "原问题" + str(i), {}, "例" * 22000), "done")
        self.used = sum(cost for cost, _ in self.h.transcript)

    async def test_threshold_no_wait_and_recovery(self):
        started = asyncio.Event()
        finish = asyncio.Event()

        async def summarize(guide, source):
            rows = json.loads(source)["records"]
            self.assertEqual(rows[0]["turn"], 1)
            self.assertLess(rows[-1]["turn"], 24)
            started.set()
            await finish.wait()
            return '{"notes":[{"turns":[1],"note":"学生的第一问。"}]}'

        job = Compactor(self.h, SimpleNamespace(summarize=summarize))
        job.prepare(399999 - self.used)
        self.assertIsNone(job.pending)
        job.prepare(400000 - self.used)
        await asyncio.wait_for(started.wait(), 2)
        first = job.pending
        before = self.h.messages(500000)
        self.assertEqual(len([m for m in before if m["role"] == "user"]), 24)
        self.h.add(Turn("late", "新追问", {}, "刚刚的原话"), "done")
        job.prepare(50000)
        self.assertIs(first, job.pending)
        self.assertEqual(self.h.messages(500000)[-1]["content"], "刚刚的原话")
        finish.set()
        await first
        after = self.h.messages(500000)
        self.assertIn("学生的第一问", after[0]["content"])
        self.assertGreater(estimate(before) - estimate(after), 95000)
        self.assertEqual(after[-1]["content"], "刚刚的原话")
        original = await Classroom(None, self.h, None).observe("answer", turn=1)
        self.assertEqual(original["question"], "原问题0")
        self.assertEqual(original["nextOffset"], 12000)
        self.assertEqual(len(self.h.rows), 25)

    async def test_stale_tool_frames_fold_without_losing_receipts(self):
        w = TurnWindow("prompt", None, {}, "问题", History(), [])
        w.watermark = 1600
        messages = w.messages
        for i in range(3):
            receipt = {
                "ok": True,
                "affected": [str(i)],
                "current": {"board": {"contentRev": i, "visible": ["影" * 1700]}},
            }
            messages = w.pack(
                messages
                + [
                    call(i, "observe", view="current"),
                    {
                        "role": "tool",
                        "tool_call_id": str(i),
                        "content": json.dumps(receipt, ensure_ascii=False),
                    },
                ]
            )
        results = [json.loads(m["content"]) for m in messages if m["role"] == "tool"]
        self.assertEqual([r["affected"] for r in results], [["0"], ["1"], ["2"]])
        self.assertEqual([r["earlierView"]["boardRev"] for r in results[:-1]], [0, 1])
        self.assertIn("current", results[-1])

    async def test_summary_error_and_disconnect(self):
        async def fail(*args):
            return '{"notes":[{"turns":[700],"note":"错误来源"}]}'

        compactor = Compactor(self.h, SimpleNamespace(summarize=fail))
        with self.assertLogs("teaching_agent.memory", level="WARNING"):
            compactor.prepare(50000)
            await compactor.pending
        self.assertIsNone(self.h.recap)
        self.assertEqual(len(self.h.rows), 24)

        async def slow(*args):
            await asyncio.Event().wait()

        later = Compactor(self.h, SimpleNamespace(summarize=slow))
        later.prepare(50000)
        await asyncio.sleep(0)
        await later.close()
        self.assertTrue(later.pending.cancelled())
        self.assertIsNone(self.h.recap)


class Loop(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.executions = []

        async def execute(name, values):
            self.executions.append(values)
            return {"ok": True}

        self.registry = SimpleNamespace(
            call=execute, schema=lambda: [{"function": {"name": "observe"}}]
        )

    async def test_over_200_model_steps_and_13_parallel_tool_requests(self):
        n = 0

        async def complete(messages, tools):
            nonlocal n
            n += 1
            if n == 206:
                return {"content": "结束"}
            if n == 1:
                return {
                    "tool_calls": [
                        call("t" + str(i), "observe", view="current")["tool_calls"][0]
                        for i in range(13)
                    ]
                }
            return call(n, "observe", view="current")

        w = TurnWindow("prompt", None, {}, "问题", History(), [])
        result = await run(
            SimpleNamespace(complete=complete),
            self.registry,
            w.messages,
            open_ended=True,
            pack=w.pack,
        )
        self.assertEqual(result, "结束")
        self.assertEqual(n, 206)
        self.assertEqual(len(self.executions), 217)

    async def test_call_id_integrity(self):
        same = call(1, "observe", view="current")
        replies = iter([same, same, call(1, "observe", view="history")])

        async def complete(messages, tools):
            return next(replies)

        with self.assertRaisesRegex(AgentError, "conflicting_call"):
            await run(
                SimpleNamespace(complete=complete), self.registry, [], open_ended=True
            )
        self.assertEqual(self.executions, [{"view": "current"}])

    async def test_stream_reports_distinct_end_reasons(self):
        for end, reason in [
            (None, "incomplete_stream"),
            ("length", "output_length"),
            ("content_filter", "content_filter"),
            ("tool_calls", "incomplete_call"),
        ]:

            async def source(finish=end):
                yield (
                    b"data: "
                    + json.dumps({"choices": [{"finish_reason": finish}]}).encode()
                )

            with self.assertRaisesRegex(StreamError, reason):
                await decode_stream(source(), None, None)
