"""In-memory, course-local search for concepts chosen by the model.

Index published material once. Only explicit search tool arguments reach this
index. No classification of speech, questions or desired actions occurs here.
"""

from collections import Counter, defaultdict
from math import log1p
from unicodedata import category, normalize


def words(value):
    normalized = " ".join(normalize("NFKC", value).casefold().split())
    return "".join(c for c in normalized if c.isalnum() or category(c) == "Sm")


def grams(value):
    # Character bigrams match CJK without a dictionary and cover mixed symbols.
    return Counter(value[i : i + 2] for i in range(len(value) - 1))


class PageSearch:
    def __init__(self, pages):
        self.postings = defaultdict(dict)
        self.lengths = {}
        self.fields = {}
        for key, p in pages.items():
            values = [
                p["title"],
                p.get("term", ""),
                p.get("text", ""),
                p.get("summary", ""),
                p.get("formula"),
            ]
            values.extend(a.get("text", "") for a in p.get("anchors", []))
            values.extend(p.get("labels", []))
            fields = tuple(
                dict.fromkeys(
                    words(s) for s in values if isinstance(s, str) and s.strip()
                )
            )
            self.fields[key] = fields
            freq = Counter()
            for field in fields:
                freq.update(grams(field))
            self.lengths[key] = sum(freq.values())
            for term, tf in freq.items():
                self.postings[term][key] = tf
        self.avg = max(1, sum(self.lengths.values()) / max(1, len(pages)))

    def rank(self, phrase):
        query = words(phrase)
        if not query:
            return [], False
        scores = Counter()
        if len(query) > 1:
            for term in grams(query):
                posting = self.postings.get(term, {})
                idf = log1p(
                    (len(self.fields) - len(posting) + 0.5) / (len(posting) + 0.5)
                )
                for key, tf in posting.items():
                    # BM25 with its standard saturation and length normalization.
                    norm = 1.2 * (0.25 + 0.75 * self.lengths[key] / self.avg)
                    scores[key] += idf * tf * 2.2 / (tf + norm)
        else:
            scores.update(
                k
                for k, fields in self.fields.items()
                if any(query in field for field in fields)
            )

        def order(key):
            fields = self.fields[key]
            return (query in fields, any(query in f for f in fields), scores[key])

        ranked = sorted(scores, key=order, reverse=True)
        literal = [
            key for key in ranked if any(query in field for field in self.fields[key])
        ]
        return literal or ranked, bool(literal)

    def retrieve(self, queries):
        # Interleave results so a common term cannot crowd out a second topic.
        ranked, exact = zip(*(self.rank(q) for q in queries))
        result = {}
        for position in range(max(map(len, ranked), default=0)):
            for i, group in enumerate(ranked):
                if position < len(group):
                    result.setdefault(group[position], []).append(i)
        leads = list(dict.fromkeys(group[0] for group in ranked if group))
        return result, leads, exact
