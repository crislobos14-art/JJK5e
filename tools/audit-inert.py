#!/usr/bin/env python3
"""3.6: detecta rasgos, dotes y rasgos de raza o trasfondo que no hacen nada en Foundry.

Un objeto es «inerte» si no tiene ningún cambio en sus efectos, ninguna actividad útil, ningún avance, ninguna
clave de flags.jjk5e que lea el código y ningún código que lo nombre o use su id. Una actividad útil tira, aplica
efectos, consume recursos o gasta la acción adicional o la reacción (Midi-QOL la marca como usada).

Un objeto inerte debe declararlo: flags.jjk5e.automation "manual" o "partial" con automationNotes, o ser un
encabezado de reglas (flags.jjk5e.ruleHeader) con nota. Uno inerte marcado "automated" es siempre un error.

  python3 tools/audit-inert.py          # lista los inertes y su estado
  python3 tools/audit-inert.py --check  # sale con 1 si alguno no lo declara
"""
import glob, json, os, re, sys

PACKS = ["jjk5e-class-features", "jjk5e-feats", "jjk5e-races", "jjk5e-backgrounds", "jjk5e-techniques"]
GENERIC = {"rev", "source", "automation", "automationNotes", "prereq", "originalName", "category", "technique", "level",
           "bodyCost", "bodyCategory", "page", "ceCosts", "featType", "tags", "sourcePage", "repeatable", "priceUSD",
           "manualNotes", "kind", "ruleHeader"}
ROLLING = {"attack", "damage", "heal", "save", "check", "summon", "transform", "enchant", "forward", "cast"}


def useful(activity, costs=None):
    if activity.get("_id") in (costs or {}) or ((activity.get("target") or {}).get("template") or {}).get("type"):
        return True
    if activity.get("type") in ROLLING or activity.get("effects") or activity.get("roll", {}).get("formula"):
        return True
    if (activity.get("consumption") or {}).get("targets"):
        return True
    return (activity.get("activation") or {}).get("type") in ("bonus", "reaction")


def audit():
    code = "".join(open(f, encoding="utf-8").read() for f in glob.glob("scripts/*.js") + glob.glob("scripts/*.mjs"))
    referenced = lambda key: re.search(r"[.?]" + re.escape(key) + r"\b|[\"']" + re.escape(key) + r"[\"']", code)
    rows = []
    for pack in PACKS:
        for d in json.load(open(f"data/{pack}.json", encoding="utf-8"))["documents"]:
            if d.get("type") not in ("feat", "spell"):
                continue
            f, s = d["flags"].get("jjk5e", {}), d["system"]
            name = f.get("originalName") or d["name"]
            changes = sum(len(e.get("changes", [])) for e in d.get("effects", []))
            acts = list((s.get("activities") or {}).values())
            adv = s.get("advancement") or []
            adv = list(adv.values()) if isinstance(adv, dict) else adv
            keys = [k for k in f if k not in GENERIC]
            for e in d.get("effects", []):
                keys += [k for k in (e.get("flags") or {}).get("jjk5e", {}) if k not in GENERIC]
            named = re.search(r"[\"'`]" + re.escape(name) + r"[\"'`]", code) or d["_id"] in code \
                or re.search(r"/\^" + re.escape(name).replace("\\ ", " ") + r"\$/", code)
            by = f.get("automatedBy")
            if by and os.path.exists(by) and (name in open(by, encoding="utf-8").read() or (f.get("technique") or "\0") in open(by, encoding="utf-8").read()):
                named = True
            inert = not changes and not any(useful(a, f.get("ceCosts")) for a in acts) and not adv and not named \
                and not any(referenced(k) for k in keys)
            if not inert:
                continue
            auto, note = f.get("automation"), (f.get("automationNotes") or "").strip()
            if auto == "automated" and not f.get("ruleHeader"):
                problem = "marked automated but does nothing"
            elif f.get("ruleHeader") and note:
                problem = None
            elif auto in ("manual", "partial") and note:
                problem = None
            else:
                problem = "does nothing and does not say it is manual"
            rows.append({"pack": pack, "name": name, "id": d["_id"], "automation": auto, "problem": problem})
    return rows


def main(check):
    rows = audit()
    bad = [r for r in rows if r["problem"]]
    for r in rows:
        print(f"{'✗' if r['problem'] else '·'} {r['pack']} · {r['name']} [{r['automation']}]" + (f" — {r['problem']}" if r["problem"] else ""))
    print(f"{len(rows)} inert item(s), {len(bad)} without a declaration")
    if check and bad:
        sys.exit(1)


if __name__ == "__main__":
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    main("--check" in sys.argv)
