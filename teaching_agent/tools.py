"""Every registered classroom capability is exposed to the model."""

from uuid import uuid4

from jsonschema import Draft202012Validator

from backend.charts import feedback

from . import figures
from .composition import spatial_steps
from .context import portion, snapshot
from .drawing import DrawingSkill
from .figures import COLORS, choice

ID = {"type": "string", "minLength": 1, "maxLength": 128}
PAGE = {"anyOf": [ID, {"type": "integer", "minimum": 1}]}
NOTE = {
    "text": {"type": "string", "maxLength": 2000},
    "side": choice("left", "center", "right"),
    "place": choice(
        "here", "top", "middle", "bottom", "above", "below", "beside", "end"
    ),
    "anchor": {
        **ID,
        "description": "相对位置的参照：已有笔记 id，或本批次前面某项的 key（默认是其完整文字，重名时需指定 key）。",
    },
    "color": {**choice(*COLORS), "description": "字色，默认蓝色。"},
    "markColor": {**choice(*COLORS), "description": "圈线颜色，默认橙色，与字色独立。"},
    "mark": choice("none", "underline", "circle"),
}
OBJECT = {
    "type": "object",
    "properties": {**NOTE, "key": ID},
    "required": ["text"],
    "additionalProperties": False,
}


class Classroom:
    def __init__(self, course, history, screen):
        self.course = course
        self.history = history
        self.screen = screen
        self.functions = {}
        self.state = {}
        self.at_question = {}
        self.drawing = DrawingSkill(
            getattr(course, "drawing_skill", None),
            getattr(screen, "drawing_skill", None) if course else None,
        )
        views = ["current", "history", "answer", "note", "drawing"]
        params = {
            "id": ID,
            "turn": {"type": "integer", "minimum": 1},
            "offset": {"type": "integer", "minimum": 0},
        }
        description = "current 重读当前视野。history 按时间分页查发言。answer 用 id 或历史轮次编号 turn 取学生和老师原话。note 用 id 取板上笔记全文。offset 从 0 起。"
        description += "drawing 读取绘图指南，id 可选填 drawingExamples 的编号查看该图的可编辑结构与画法。直接起稿只需调用 diagram。"
        if course:
            views.extend(["directory", "read", "search"])
            params["page"] = PAGE
            params["unit"] = ID
            phrase = {"type": "string", "minLength": 1}
            params["query"] = {
                "anyOf": [
                    phrase,
                    {
                        "type": "array",
                        "items": phrase,
                        "minItems": 1,
                        "uniqueItems": True,
                    },
                ]
            }
            params["pages"] = {
                "type": "array",
                "items": PAGE,
                "minItems": 1,
                "uniqueItems": True,
            }
            description += "已提供课页索引。read 按 page 页码或 ID、pages 数组或 unit 知识点编号取完整课页和图中标注。search 用 query 一个短语或多个检索词的数组，返回课件原文和页码，优先短语命中，没有完整命中时按字词相关度检索。directory 查目录。均不翻页。若有 nextOffset，沿用原参数并设置 offset 继续。"
            self.register(
                self.navigate,
                "翻到课页 ID、页码，或 next、previous。origin 返回本轮发问时的页面，back 返回最近访问的另一页。返回新页现场。",
                ["target"],
                target=PAGE,
            )
            self.register(
                self.annotate,
                "在左侧当前课页标注，page 填页码或课页 ID。按学生指定的标记形状操作。circle 画手绘圈，underline 画下划线，highlight 涂半透明底色，point 画短箭头，目标用 anchor 或 quote。connect 跨板连线，务必在同一次调用写明两端：右板起点用 source 或 part，左页终点用 anchor、quote 或标记 id。clear 只清本页标记，传 id 只清一条。",
                ["page", "action"],
                page=PAGE,
                action=choice(
                    "circle", "underline", "highlight", "point", "connect", "clear"
                ),
                anchor={
                    **ID,
                    "description": "左页终点。取 page.anchors 的 id 或 lesson.tables 的单元格 anchor。",
                },
                quote={
                    "type": "string",
                    "minLength": 1,
                    "description": "左页终点的连续原文。可配合 anchor 缩小范围，重复时 occurrence 从 1 数。",
                },
                occurrence={"type": "integer", "minimum": 1},
                source={
                    **ID,
                    "description": "右板起点，笔记或图 id。还要提供左页终点。",
                },
                part={
                    **ID,
                    "description": "右图内部的起点部件 id，唯一时可以省略 source。",
                },
                id={
                    **ID,
                    "description": "左页已有标记的 lesson.marks[].id，作为连线终点或单条清除目标。",
                },
                color=choice(*COLORS),
            )
            self.register(
                self.demonstrate,
                "播放左页已有演示。page 填当前页码或 ID。省略 step 按顺序播放 lesson.steps 全程，指定 step 可只演示其中一步（从 1 数或用步骤 id）。reset=true 只复原演示。回执报告实际播放到的步骤。",
                ["page"],
                page=PAGE,
                step=PAGE,
                reset={"type": "boolean"},
            )
        self.register(
            self.observe, description, ["view"], view=choice(*views), **params
        )
        self.register(
            self.board,
            "操作右侧白板。write 手写 text，多个独立对象一次传 items，每项各有 text 和位置。pin 以历史回答 id 原样固定。其余操作用板上 id：edit 传修改后的全文或只改颜色、圈线；有 fragment 时仅替换这段唯一原文，text 为空字符串则擦去该段。move 移动；show 滚到某条；remove 删除 id 或 ids；clear 清整板，保留对话。side 和 place 组合定位，默认当前视野。相对位置 above/below/beside 配合 anchor 对象 ID，用 side 指明相对左右。保留没有要求更改的部分。看回执确认。",
            ["action"],
            action=choice("write", "edit", "pin", "move", "show", "remove", "clear"),
            id=ID,
            ids={"type": "array", "items": ID, "minItems": 1, "uniqueItems": True},
            items={
                "type": "array",
                "minItems": 1,
                "items": OBJECT,
                "description": "多项一次写完。按数组顺序自动逐项换行，无须为普通竖排指定位置、编号或参照。",
            },
            fragment={"type": "string", "minLength": 1},
            **NOTE,
        )
        self.register(self.plot, figures.PLOT_HELP, ["target"], **figures.PLOT)
        self.register(
            self.diagram,
            figures.DIAGRAM_HELP,
            ["target"],
            example={
                **choice(*self.drawing.examples),
                "description": "按 current.drawingExamples 选参考图编号。新图只传 target=new 与 example 即可成图，也可同时附局部修改。",
            },
            **figures.DIAGRAM,
        )

    def register(self, method, description, required, **properties):
        params = {
            "type": "object",
            "properties": properties,
            "required": required,
            "additionalProperties": False,
        }
        spec = {
            "type": "function",
            "function": {
                "name": method.__name__,
                "description": description,
                "parameters": params,
            },
        }
        self.functions[method.__name__] = (method, spec, Draft202012Validator(params))

    def schema(self):
        return [spec for _, spec, _ in self.functions.values()]

    def current(self):
        return {
            **snapshot(self.course, self.state, self.history),
            "drawingExamples": self.drawing.index(),
        }

    def begin(self, state):
        self.state = state
        self.accept_view()
        self.at_question = self.current()
        return self.at_question

    def accept_view(self):
        # Only a view the model has seen, or its own confirmed navigation,
        # can supply the revision for the next page action in this batch.
        self.page_revision = self.state.get("pageRev")

    async def call(self, name, args):
        if name not in self.functions:
            return {"ok": False, "reason": "unknown_tool"}
        method, _, validator = self.functions[name]
        error = next(validator.iter_errors(args), None)
        if error:
            return {
                "ok": False,
                "reason": "invalid_parameters",
                "field": list(error.path),
                "constraint": error.validator,
            }
        event = {
            "turn": self.screen.agent.current.id,
            "key": uuid4().hex,
            "verb": args.get("action", name),
        }
        if name == "annotate" and args.get("action") == "clear":
            event["verb"] = "clearMarks"
        if name == "observe" and args.get("view") == "drawing":
            event["verb"] = "drawing"
        if name == "navigate":
            page = self.destination(args["target"])
            if page:
                event["page"] = self.course.order.index(page) + 1
        await self.screen.send("activity", **event)
        try:
            result = await method(**args)
        except TimeoutError:
            result = {
                "ok": False,
                "reason": "display_unconfirmed",
                "detail": "先核实当前现场，避免重复操作。",
            }
        await self.screen.send("activity", **event, ok=result["ok"])
        self.screen.record(name, result)
        return result

    async def refresh(self, action, **params):
        expected_page = self.state.get("page")
        stamp = self.state.get("board", {}).get("contentRev")
        result = await self.screen.request(action, params, self.page_revision, stamp)
        self.state = result["state"]
        if (
            action == "navigate"
            and result["ok"]
            and self.state.get("page") == params["page"]
        ):
            self.accept_view()
        response = {
            "ok": result["ok"],
            "result": result.get("status"),
            "action": action,
            "affected": result.get("affected", []),
            "current": self.current(),
        }
        if result.get("detail"):
            response["detail"] = result["detail"]
        if (
            self.course
            and expected_page
            and self.state.get("pageRev") != self.page_revision
        ):
            response["studentChangedPage"] = True
        return response

    def check_page(self, page):
        dest = self.course.resolve(page)
        if dest and dest == self.state.get("page"):
            return None
        return {
            "ok": False,
            "reason": "page_not_current",
            "requested": page,
            "current": self.current(),
        }

    async def annotate(self, page, action, **spec):
        if problem := self.check_page(page):
            return problem
        if action == "connect" and spec.get("id"):
            marks = self.state.get("lesson", {}).get("marks", [])
            target = next((m for m in marks if m["id"] == spec["id"]), None)
            if not target:
                return {"ok": False, "reason": "unknown_mark", "marks": marks}
            spec.pop("id")
            for key in ("quote", "anchor", "occurrence"):
                if key in target:
                    spec[key] = target[key]
        if action != "clear" and not (spec.get("anchor") or spec.get("quote")):
            return {
                "ok": False,
                "reason": "missing_anchor_or_quote",
                "marks": self.state.get("lesson", {}).get("marks", []),
                "detail": "请明确给出左页终点。连向已有标记可使用其 id。",
            }
        if action == "connect" and not (spec.get("source") or spec.get("part")):
            return {"ok": False, "reason": "missing_source", "current": self.current()}
        return await self.refresh(
            "annotate", page=self.state["page"], kind=action, **spec
        )

    async def demonstrate(self, page, step=None, reset=False):
        if problem := self.check_page(page):
            return problem
        here = self.state["page"]
        if reset:
            return await self.refresh("demonstrate", page=here, reset=True)
        steps = self.state.get("lesson", {}).get("steps", [])
        if not steps:
            return {
                "ok": False,
                "reason": "no_demonstration",
                "current": self.current(),
            }
        selected = list(enumerate(steps))
        if step is not None:
            selected = [(i, s) for i, s in selected if s["id"] == step]
            if not selected and str(step).isdecimal() and 1 <= int(step) <= len(steps):
                selected = [(int(step) - 1, steps[int(step) - 1])]
        if not selected:
            return {"ok": False, "reason": "unknown_step", "steps": steps}
        played = []
        for pos, item in selected:
            result = await self.refresh(
                "demonstrate", page=here, step=item["id"], position=pos
            )
            if not result["ok"]:
                break
            played.append(item["id"])
        result["played"] = played
        return result

    async def observe(
        self,
        view,
        id=None,
        page=None,
        pages=None,
        unit=None,
        query=None,
        offset=0,
        turn=None,
    ):
        if view == "drawing":
            return self.drawing.read(id)
        if view == "current":
            result = await self.refresh("observe")
            before = self.at_question.get("board", {})
            after = result["current"]["board"]
            if before.get("viewRev") != after.get("viewRev"):
                result["whenStudentAsked"] = {
                    k: before[k] for k in ("scroll", "height", "visible") if k in before
                }
                result["timing"] = (
                    "current 是此刻的画面，可能已因回复框展开而变化。学生提问时看到的内容见 whenStudentAsked。"
                )
            return result
        if view == "history":
            return {"ok": True, **self.history.excerpts(offset)}
        if view == "answer":
            return self.history.original(id, offset, turn)
        if view == "note":
            note = next((n for n in self.history.pins if n["id"] == id), None)
            if not note:
                return {"ok": False, "reason": "unknown_note"}
            if "figure" in note:
                return {"ok": True, "id": id, "figure": figures.public(note["figure"])}
            if "text" not in note:
                return self.history.original(id, offset)
            return {"ok": True, "note": note}
        if view == "directory":
            return {"ok": True, **self.course.directory(offset)}
        if view == "search":
            if not query:
                return {"ok": False, "reason": "missing_query"}
            hits, leads = self.course.lookup(
                query if isinstance(query, list) else [query], offset
            )
            return {
                "ok": True,
                **hits,
                "sources": [self.course.numbers[k] for k in leads],
            }
        refs = list(pages or [])
        if page is not None:
            refs.append(page)
        if unit is not None:
            if unit not in self.course.units:
                return {
                    "ok": False,
                    "reason": "unknown_unit",
                    "detail": "请查索引中的 unit 编号。",
                }
            refs.extend(self.course.units[unit])
        if not refs:
            return {
                "ok": False,
                "reason": "missing_page",
                "detail": "提供 page、pages 或 unit。",
            }
        found = {}
        missing = []
        for ref in refs:
            key = self.course.resolve(ref)
            if key:
                found[key] = None
            else:
                missing.append(ref)
        if page is not None and not missing and pages is None and unit is None:
            data = self.course.numbered(next(iter(found)))
            return {
                "ok": True,
                "page": data,
                "number": data["number"],
                "sources": [data["number"]],
            }
        batch = portion(list(found), offset, self.course.numbered)
        result = {
            "ok": not missing,
            **batch,
            "sources": [p["number"] for p in batch["pages"]],
        }
        if unit in self.course.material:
            result["unitMaterial"] = self.course.material[unit]
        if missing:
            result.update(
                reason="unknown_page",
                missing=missing,
                coursePages=len(self.course.order),
                currentId=self.state.get("page"),
                detail="请用索引中的页码或 id。知识点编号用 unit 参数。",
            )
        return result

    async def board(self, action, id=None, ids=None, items=None, **fields):
        if action == "write":
            entries = items or [fields]
            if any(not item.get("text", "").strip() for item in entries):
                return {"ok": False, "reason": "missing_text"}
            # Resolve batch-local references before a single render. The names
            # come from the tool payload, never from the student's request.
            refs = {n["id"]: n["id"] for n in self.history.pins}
            notes = []
            for item in entries:
                note = {**item, "id": "w" + uuid4().hex[:10]}
                if anchor := note.get("anchor"):
                    if not refs.get(anchor):
                        return {
                            "ok": False,
                            "reason": "unknown_or_ambiguous_anchor",
                            "anchor": anchor,
                            "detail": "本批次尚未写入。顺序排列直接传 items 即可；需要相对定位时使用已存在的 id 或先声明唯一的 key。",
                        }
                    note["anchor"] = refs[anchor]
                key = note.pop("key", note["text"])
                refs[key] = note["id"] if key not in refs else None
                notes.append(note)
            return await self.refresh("write", items=notes)
        if action == "clear":
            return await self.refresh("clear")
        if action == "remove" and ids:
            return await self.refresh("remove", ids=ids)
        if not id:
            return {"ok": False, "reason": "missing_id"}
        if action == "pin" and id not in self.history.by_id:
            return {"ok": False, "reason": "unknown_answer"}
        return await self.refresh(action, id=id, **fields)

    async def plot(self, **fields):
        return await self.draw("plot", **fields)

    async def diagram(self, **fields):
        return await self.draw("diagram", **fields)

    async def draw(
        self, family, target, place=None, anchor=None, example=None, **patch
    ):
        pins = self.history.pins
        old = None
        if target != "new":
            old = next((p.get("figure") for p in pins if p["id"] == target), None)
            if not old:
                return {
                    "ok": False,
                    "reason": "unknown_figure",
                    "current": self.current(),
                }
        try:
            if example and not old:
                candidate = self.drawing.start(example, patch)
            else:
                candidate = figures.edit(family, old, patch)
        except figures.FigureError as exc:
            return {"ok": False, "reason": str(exc), "current": self.current()}
        except (ValueError, ArithmeticError, SyntaxError, KeyError, TypeError) as exc:
            return {
                "ok": False,
                "reason": "invalid_chart",
                "detail": feedback(exc),
            }
        if old and candidate == figures.public(old):
            return {
                "ok": True,
                "result": "unchanged",
                "id": target,
                "current": self.current(),
            }
        if not old:
            duplicate = next(
                (
                    p
                    for p in pins
                    if p.get("figure") and figures.public(p["figure"]) == candidate
                ),
                None,
            )
            if duplicate:
                return {
                    "ok": False,
                    "reason": "identical_figure_exists",
                    "id": duplicate["id"],
                    "current": self.current(),
                }
        ident = target if old else "g" + uuid4().hex[:9]
        candidate["revision"] = uuid4().hex[:12]
        result = await self.refresh(
            family,
            id=ident,
            figure=candidate,
            prior=old and old["revision"],
            place=place,
            anchor=anchor,
        )
        result["id"] = ident
        if example and not old:
            result["drawingReference"] = {
                "chapter": self.drawing.material.get(example, ""),
                "example": self.drawing.examples[example].get("guide", ""),
                "scope": "起始图例的授课参考，若已修改，以实际画面为准。",
            }
        if result["ok"]:
            before = {
                p["id"]: p for p in figures.parts(figures.public(old) if old else {})
            }
            after = {p["id"]: p for p in figures.parts(figures.public(candidate))}
            result["changes"] = {
                "added": [k for k in after if k not in before],
                "modified": [k for k in after if k in before and before[k] != after[k]],
                "removed": [p for k, p in before.items() if k not in after],
            }
            if steps := spatial_steps(candidate):
                result["spatialSteps"] = steps
            if old and old.get("sizes") != candidate.get("sizes"):
                previous, now = old.get("sizes", {}), candidate.get("sizes", {})
                result["sizeChanges"] = {
                    k: {"before": previous.get(k), "after": now.get(k)}
                    for k in dict.fromkeys([*previous, *now])
                    if previous.get(k) != now.get(k)
                }
            observed = next(
                (p for p in result["current"]["board"]["visible"] if p["id"] == ident),
                None,
            )
            result["outsideView"] = [
                k
                for k in after
                if not observed or k not in observed.get("rendered", [])
            ]
        return result

    def destination(self, target):
        pages = self.course.order
        current = self.state.get("page")
        if target == "origin":
            return self.at_question.get("page", {}).get("id")
        if target == "back":
            return next(
                (
                    p
                    for p in reversed(self.state.get("visited", []))
                    if p != current and p in self.course.pages
                ),
                None,
            )
        if target in ("next", "previous") and current in pages:
            pos = pages.index(current) + (1 if target == "next" else -1)
            return pages[pos] if 0 <= pos < len(pages) else None
        return self.course.resolve(target)

    async def navigate(self, target):
        dest = self.destination(target)
        if not dest:
            return {
                "ok": False,
                "reason": "unknown_page",
                "count": len(self.course.order),
            }
        return await self.refresh("navigate", page=dest)
