"""Check V.6, Creeps and Curses V.3.1 and Reversals locally, in this order.

Pass three JSON exports with a paragraphs array (namedStyleType and text).
Also accepts JSONL batches of [style, text] pairs. Never writes manual text.
"""
import collections
import html
import json
from pathlib import Path
import re
import sys


def load_manual(path):
    raw = Path(path).read_text(encoding="utf-8")
    if raw.lstrip().startswith("{"):
        return [(p.get("namedStyleType"), p["text"]) for p in json.loads(raw)["paragraphs"]]
    return [p for line in raw.split("\n") if line for p in json.loads(line)]


def pack(name):
    return json.loads(Path(f"data/jjk5e-{name}.json").read_text(encoding="utf-8"))["documents"]


def key(text):
    return re.sub("[^a-z0-9]", "", text.lower())


def grams(text):
    words = re.findall("[a-z0-9]+", text.lower())
    return set(zip(*(words[i:] for i in range(6))))


def check_text(manuals):
    techniques = pack("techniques")
    roots = {key(f["techniqueRoot"]): f["techniqueRoot"]
             for x in techniques if "techniqueRoot" in (f := x["flags"]["jjk5e"])}
    index = collections.defaultdict(list)
    sections = {}
    for book, pages in enumerate(manuals):
        for pos, (style, text) in enumerate(pages):
            for gram in grams(text):
                index[gram].append((book, pos))
            if ((book == 0 and 1025 <= pos < 3261 and style == "HEADING_3")
                    or (book == 1 and pos in (289, 338)) or (book == 2 and style == "HEADING_3")):
                name = key(text.split("Reversal")[0])
                name = {"strawdoll": "strawdolltechnique", "andlight": "darkandlight"}.get(name, name)
                if name in roots:
                    sections[book, roots[name]] = pos
    missing = set(roots.values()) - {name for book, name in sections if book != 2}
    if missing:
        raise ValueError(f"Check headings or manual edition: {sorted(missing)}")
    print("Technique headings", len(roots))
    for label, items in [("techniques", techniques), ("class-features", pack("class-features"))]:
        matches = collections.Counter()
        pending = []
        for x in items:
            flags = x["flags"]["jjk5e"]
            if "techniqueRoot" in flags:
                continue
            tech = flags.get("technique")
            book = 1 if (1, tech) in sections else 2 if flags.get("reversal") else 0
            start, end = 0, len(manuals[book])
            if label == "techniques":
                start = sections[book, tech]
                end = min([n for (i, _), n in sections.items() if i == book and n > start]
                          + [[3261, 388, end][book]])
            raw = re.sub("^.*?</em></p>", "", x["system"]["description"]["value"])
            words = grams(html.unescape(re.sub("<[^>]+>", " ", raw)))
            hits = collections.Counter(j for g in words for i, j in index[g] if i == book and start <= j < end)
            if max(hits.values(), default=0) >= 3:
                matches[book] += 1
            else:
                pending.append(x["name"])
        print(label, "matched by book", dict(sorted(matches.items())), "unmatched", pending)
        if label == "techniques" and pending:
            raise ValueError("Check unmatched techniques")


def check_classes(pages):
    tables = {"Juggernaut": (165, 5), "Scout": (317, 6), "Strategist": (487, 4),
              "Shikigami User": (603, 5), "Support Specialist": (758, 4), "Warrior": (884, 5),
              "Heavenly Restriction": (3261, 5), "Prideful": (3451, 0), "Vengeful": (3466, 0)}
    features = {x["_id"] for x in pack("class-features")}
    checked = collections.Counter()
    for x in pack("classes"):
        name = x["name"]
        start, width = tables.pop(name)
        if key(pages[start][1]) != key(name):
            raise ValueError(f"Table moved: {name}")
        advances = x["system"]["advancement"].values()
        grants = [a for a in advances if a["type"] == "ItemGrant"]
        for grant in grants:
            for entry in grant["configuration"]["items"]:
                prefix, uid = entry["uuid"].rsplit(".", 1)
                if prefix != "Compendium.jjk5e.jjk5e-class-features.Item" or uid not in features:
                    raise ValueError(f"Invalid grant in {name}: {uid}")
                checked["grants"] += 1
        if not width:
            if sorted(a["level"] for a in grants) != [3, 9, 13, 17]:
                raise ValueError(name)
            checked["subclasses"] += 1
            continue
        for level in range(1, 21):
            # Blank feature cells can be absent, so locate each row by level and proficiency.
            pos = next(i for i in range(start + 1, start + 165)
                       if pages[i][1].strip() == str(level) and pages[i+1][1].strip().startswith("+"))
            row = [text.strip() for _, text in pages[pos:pos+width]]
            if row[-1] == str(level + 1) and pages[pos+width][1].strip().startswith("+"):
                row = row[:2] + [""] + row[2:-1]
            checked["levels"] += 1
            for advance in advances:
                if advance["type"] != "ScaleValue":
                    continue
                config = advance["configuration"]
                field = config["identifier"]
                if field not in ("die", "speed-bonus", "unarmored-movement", "cursed-energy"):
                    continue
                scale = config["scale"]
                value = scale[str(max(int(k) for k in scale if int(k) <= level))]
                reference = row[3 if field == "speed-bonus" else -2 if field == "die" else -1]
                if int(re.search(r"\d+", reference)[0]) != int(value.get("value") or value["faces"]):
                    raise ValueError(f"{name}, level {level}, {field}")
                checked[field] += 1
    if tables:
        raise ValueError(f"Missing classes: {list(tables)}")
    print("Progression", dict(checked))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("Pass V6.json Creeps.json Reversals.json")
    manuals = [load_manual(path) for path in sys.argv[1:]]
    check_text(manuals)
    check_classes(manuals[0])
