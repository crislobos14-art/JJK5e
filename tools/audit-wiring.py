#!/usr/bin/env python3
"""3.7: conexiones rotas en técnicas, dotes, rasgos y RCT.

Busca lo que se ve automatizado pero falla o no hace nada en Foundry:
  missing-effect      una actividad aplica un efecto que el objeto no tiene
  orphan-effect       un efecto que no se transfiere y que ninguna actividad aplica ni el código nombra
  empty-damage        actividad de daño o curación sin fórmula
  empty-save          salvación sin característica o sin CD
  unknown-scale       fórmula con @scale.X.Y que ninguna clase ni subclase define
  unknown-jjk         fórmula con @jjk.X que el módulo no proporciona
  no-recovery         usos limitados «por descanso/día» que nunca se recuperan
  bad-consumption     consume usos que el objeto o la actividad no tiene

  python3 tools/audit-wiring.py          # informe
  python3 tools/audit-wiring.py --check  # sale con 1 si hay problemas no declarados
Un problema se declara aceptado con flags.jjk5e.wiringOk = ["código", ...] y una nota en automationNotes.
"""
import glob, json, os, re, sys

PACKS = ["jjk5e-techniques", "jjk5e-feats", "jjk5e-class-features", "jjk5e-races", "jjk5e-backgrounds", "jjk5e-equipment"]
JJK_KEYS = {"ability", "cemod", "cescore", "cedc", "ceattack", "ce", "cemax", "resolveDice", "rctper", "bare", "attacks"}
REST = re.compile(r"\b(long rest|short rest|per day|each day|once per (long|short) rest|regain all expended|until you finish)\b", re.I)


def scale_ids():
    found = set()
    for pack in ("jjk5e-classes", "jjk5e-class-features"):
        try:
            docs = json.load(open(f"data/{pack}.json", encoding="utf-8"))["documents"]
        except FileNotFoundError:
            continue
        for d in docs:
            ident = d["system"].get("identifier") or ""
            adv = d["system"].get("advancement") or []
            adv = adv.values() if isinstance(adv, dict) else adv
            for a in adv:
                if a.get("type") == "ScaleValue":
                    found.add(f"{ident}.{a['configuration'].get('identifier')}")
    # dnd5e y otros sistemas pueden añadir escalas propias de subclases de otros paquetes
    return found


def formulas(obj):
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, str) and "@" in v:
                out.append(v)
            else:
                out += formulas(v)
    elif isinstance(obj, list):
        for v in obj:
            out += formulas(v)
    return out


def part_ok(p):
    custom = (p.get("custom") or {})
    return bool((custom.get("enabled") and (custom.get("formula") or "").strip()) or p.get("denomination") or p.get("number") or (p.get("bonus") or "").strip())


def audit():
    code = "".join(open(f, encoding="utf-8").read() for f in glob.glob("scripts/*.js") + glob.glob("scripts/*.mjs"))
    scales = scale_ids()
    rows = []
    for pack in PACKS:
        try:
            docs = json.load(open(f"data/{pack}.json", encoding="utf-8"))["documents"]
        except FileNotFoundError:
            continue
        for d in docs:
            f, s = d["flags"].get("jjk5e", {}), d["system"]
            name = f.get("originalName") or d["name"]
            accepted = set(f.get("wiringOk") or [])
            acts = (s.get("activities") or {})
            effects = {e["_id"]: e for e in d.get("effects", [])}
            applied = {ref.get("_id") for a in acts.values() for ref in (a.get("effects") or [])}
            # Efectos que el módulo aplica por id desde flags.jjk5e (selfEffects y similares).
            applied |= {v for v in re.findall(r"[A-Za-z0-9]{16}", json.dumps(f)) if v in effects}
            problems = []
            for a in acts.values():
                for ref in a.get("effects") or []:
                    if ref.get("_id") not in effects:
                        problems.append(("missing-effect", a.get("name") or a.get("type")))
                t = a.get("type")
                if t == "damage" and not any(part_ok(p) for p in (a.get("damage") or {}).get("parts") or []):
                    problems.append(("empty-damage", a.get("name") or t))
                if t == "heal" and not part_ok(a.get("healing") or {}):
                    problems.append(("empty-damage", a.get("name") or t))
                if t == "save":
                    save = a.get("save") or {}
                    abil = save.get("ability")
                    dc = save.get("dc") or {}
                    if not abil or (not dc.get("calculation") and not (dc.get("formula") or "").strip()):
                        problems.append(("empty-save", a.get("name") or t))
                for c in (a.get("consumption") or {}).get("targets") or []:
                    if c.get("type") == "itemUses" and not c.get("target") and not (s.get("uses") or {}).get("max"):
                        problems.append(("bad-consumption", a.get("name") or t))
                    if c.get("type") == "activityUses" and not (a.get("uses") or {}).get("max"):
                        problems.append(("bad-consumption", a.get("name") or t))
            for eid, e in effects.items():
                if e.get("transfer") is False and eid not in applied and eid not in code:
                    named = re.search(r"[\"'`]" + re.escape(e.get("name") or "") + r"[\"'`]", code)
                    keys = list(((e.get("flags") or {}).get("jjk5e") or {}).keys())
                    flagged = any(k != "technique" and re.search(r"[.?]" + re.escape(k) + r"\b|[\"']" + re.escape(k) + r"[\"']", code) for k in keys)
                    if not named and not flagged:
                        problems.append(("orphan-effect", e.get("name")))
            for formula in formulas({"system": s, "effects": d.get("effects", [])}):
                for m in re.finditer(r"@scale\.([\w-]+)\.([\w-]+)", formula):
                    if f"{m.group(1)}.{m.group(2)}" not in scales:
                        problems.append(("unknown-scale", m.group(0)))
                for m in re.finditer(r"@jjk\.(\w+)", formula):
                    if m.group(1) not in JJK_KEYS:
                        problems.append(("unknown-jjk", m.group(0)))
            uses = s.get("uses") or {}
            desc = s.get("description", {}).get("value", "") or ""
            if (uses.get("max") or "").strip() and not uses.get("recovery") and REST.search(desc):
                problems.append(("no-recovery", str(uses.get("max"))))
            seen = set()
            for code_, detail in problems:
                if code_ in accepted or (code_, detail) in seen:
                    continue
                seen.add((code_, detail))
                rows.append({"pack": pack, "name": name, "id": d["_id"], "problem": code_, "detail": detail})
    return rows


def main(check):
    rows = audit()
    for r in rows:
        print(f"✗ {r['pack']} · {r['name']} · {r['problem']} · {r['detail']}")
    counts = {}
    for r in rows:
        counts[r["problem"]] = counts.get(r["problem"], 0) + 1
    print(f"{len(rows)} problem(s): {counts}")
    if check and rows:
        sys.exit(1)


if __name__ == "__main__":
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    main("--check" in sys.argv)
