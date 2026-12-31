#!/usr/bin/env python3
"""Creatures written from the stat blocks that the manuals print as pictures.

A text export of the documents does not contain them, so they were read one by one from the pages:
  - Creeps and Curses V.3.1, chapter 2: the 22 cursed spirits and the cursed corpse -> compendium jjk5e-bestiary.
  - JJK 5e V.6: Ryu, Ember Insects, Polymorphic Soul Isomer and Yamata no Orochi (domain) -> compendium jjk5e-shikigami.
Every number below is the printed one. What a stat block leaves open is said in the text of the trait.

  python3 tools/bestiary.py          write src/packs and data
  python3 tools/bestiary.py --check  fail if they differ from this file
"""
import hashlib, json, os, re, sys

ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
CYC, V6 = "Creeps and Curses V.3.1", "JJK 5e V.6"
SIZES = {"tiny": .5, "sm": 1, "med": 1, "lg": 2, "huge": 3, "grg": 4}
PHYSICAL = ["bludgeoning", "piercing", "slashing"]


def sid(*parts):
    h = hashlib.sha256("|".join(parts).encode()).digest()
    return "".join(ALPHA[b % 62] for b in h[:16])


def slug(name): return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def part(formula, *types):
    """"2d6+4" as dnd5e damage. Anything that is not a plain die goes in as a formula."""
    p = {"number": None, "denomination": None, "bonus": "", "types": list(types),
         "custom": {"enabled": False, "formula": ""}, "scaling": {"mode": "", "number": None, "formula": ""}}
    m = re.fullmatch(r"(\d+)d(4|6|8|10|12|20)(?:\+(\d+))?", formula)
    if m: p.update(number=int(m[1]), denomination=int(m[2]), bonus=m[3] or "")
    else: p["custom"] = {"enabled": True, "formula": formula}
    return p


def scaled(formula, *types):
    """The same dice again for each further cursed energy."""
    p = part(formula, *types)
    p["scaling"] = {"mode": "whole", "number": p["number"], "formula": ""}
    return p


class Beast:
    def __init__(self, name, *, cr, size, ac, hp, formula, abilities, speed, senses=None, saves=(), skills=None, grade=None,
                 kind=None, alignment="Neutral Evil", dv=(), dr=(), di=(), ci=(), ce=0, nonmagical=False, legendary=0,
                 creature="undead", subtype="Cursed Spirit", swarm="", custom="", source=CYC, bio="", art=None, flags=None):
        self.name, self.id, self.source = name, sid("bestiary", name), source
        self.img = f"modules/jjk5e/icons/tokens/{art or slug(name)}.svg"
        keys = ("str", "dex", "con", "int", "wis", "cha")
        w = SIZES[size]
        self.doc = {"_id": self.id, "name": name, "type": "npc", "img": self.img, "system": {
            "abilities": {k: {"value": v, "proficient": int(k in saves)} for k, v in zip(keys, abilities)},
            "attributes": {"ac": {"calc": "flat", "flat": ac}, "hp": {"value": hp, "max": hp, "formula": formula},
                           "movement": {**{k: v for k, v in speed.items() if k != "hover"}, "units": "ft", "hover": bool(speed.get("hover"))},
                           "senses": {"ranges": senses or {}, "units": "ft", "special": ""}},
            "details": {"cr": cr, "alignment": alignment, "type": {"value": creature, "subtype": subtype, "swarm": swarm, "custom": custom},
                        "biography": {"value": f"<p><em>{name}</em> — {bio}</p>"}},
            "traits": {"size": size, "di": {"value": list(di) + (PHYSICAL if nonmagical else []), "bypasses": ["mgc"] if nonmagical else [], "custom": ""},
                       "dr": {"value": list(dr), "bypasses": [], "custom": ""}, "dv": {"value": list(dv), "bypasses": [], "custom": ""},
                       "ci": {"value": list(ci), "custom": ""}, "languages": {"value": [], "custom": ""}},
            "skills": {k: {"value": v} for k, v in (skills or {}).items()},
            "resources": {"legact": {"max": legendary, "spent": 0}, "legres": {"max": 0, "spent": 0}},
            "source": {"book": source, "page": "", "custom": "", "license": "CC BY-NC-SA 4.0", "rules": "2014"}},
            "items": [], "effects": [],
            "prototypeToken": {"name": name, "actorLink": False, "disposition": -1 if source == CYC else 1, "width": w, "height": w,
                               "texture": {"src": self.img}, "displayName": 20, "displayBars": 20,
                               "bar1": {"attribute": "attributes.hp"}, "sight": {"enabled": True}},
            "flags": {"jjk5e": {**({"curse": {"grade": grade, "kind": kind, "cr": cr}} if kind else {}), **(flags or {})}}, "folder": None}
        if ce:
            it = self.trait("Cursed Energy (NPC)", f"{name} has {ce} cursed energy.")
            it["img"], it["flags"]["jjk5e"]["cePool"] = "modules/jjk5e/icons/ce.svg", True
            it["system"]["uses"] = {"max": str(ce), "recovery": [{"period": "lr", "type": "recoverAll"}], "spent": 0}

    # ---- traits and actions
    def trait(self, name, text, recharge=None):
        it = {"_id": sid(self.id, name), "name": name, "type": "feat", "img": self.img, "system": {
            "description": {"value": f"<p>{text}</p>", "chat": ""}, "source": {"custom": self.source}, "activities": {},
            "type": {"value": "monster", "subtype": ""}, "requirements": "", "properties": [],
            "uses": {"max": "1" if recharge else "", "spent": 0,
                     "recovery": [{"period": "recharge", "formula": str(recharge), "type": "recoverAll"}] if recharge else []}},
            "effects": [], "flags": {"jjk5e": {}}}
        self.doc["items"].append(it)
        return it

    def resists_magic(self, it):
        """Advantage on saves against techniques and other magic: Midi's flag for spells and magic items, and the module's rule for
        the techniques that are features, which Midi does not count as magic."""
        self.effect(it, it["name"], changes=[("flags.midi-qol.magicResistance.all", 0, "1")])
        it["effects"][0]["transfer"] = True
        it["flags"]["jjk5e"]["saveEdges"] = [{"mode": "advantage", "technique": True, "spells": True}]
        return it

    def activity(self, it, kind, name, when, *, target=None, reach=None, ce=0, step=0, most=0, legendary=1):
        """`ce` is the price; `step` the price of each further cursed energy, up to `most` in all."""
        aid = sid(it["_id"], "act", name)
        a = {"_id": aid, "type": kind, "name": name, "sort": 0,
             "activation": {"type": when, "value": legendary if when == "legendary" else 1 if when in ("action", "bonus", "reaction") else None,
                            "condition": "", "override": False},
             "consumption": {"targets": [], "scaling": {"allowed": bool(step), "max": str(most) if step else ""}, "spellSlot": False},
             "duration": {"units": "inst", "concentration": False, "override": False},
             "range": {"value": str(reach), "units": "ft", "override": True} if reach else {"units": "self", "override": True},
             "target": target or ({"affects": {"type": "creature", "count": "1", "choice": True}, "override": True, "prompt": True} if reach
                                  else {"affects": {"type": "self"}, "override": True, "prompt": False}), "effects": []}
        if it["system"]["uses"]["max"]: a["consumption"]["targets"] = [{"type": "itemUses", "target": "", "value": "1", "scaling": {}}]
        fl = it["flags"]["jjk5e"]
        if ce: fl.setdefault("ceCosts", {})[aid] = ce
        if step: fl.setdefault("ceSteps", {})[aid] = step
        it["system"]["activities"][aid] = a
        return a

    def attack(self, name, text, ability, hit, *damage, reach=5, ranged=None, spell=False, flat=None, then=None):
        """`hit` is the printed attack bonus; `ability` the one that gives it with the creature's proficiency (`flat`: neither)."""
        it = self.trait(name, text)
        it["type"] = "weapon"
        zero = part("0"); zero["custom"] = {"enabled": False, "formula": ""}
        it["system"].update({"type": {"value": "natural", "baseItem": ""}, "ability": ability, "proficient": 1, "equipped": True,
            "damage": {"base": {**zero, "types": []}}, "magicalBonus": None, "quantity": 1, "weight": {"value": 0, "units": "lb"},
            "price": {"value": 0, "denomination": "gp"},
            "range": {"reach": None if ranged and not reach else reach, "value": ranged[0] if ranged else None, "long": ranged[1] if ranged and len(ranged) > 1 else None, "units": "ft"}})
        it["system"].pop("requirements")
        a = self.activity(it, "attack", name, "action", target={"override": False, "prompt": True, "affects": {"count": "1", "type": "creature"}})
        a["range"] = {"override": False}
        a["attack"] = {"ability": ability, "bonus": "" if flat is None else str(flat), "critical": {"threshold": None}, "flat": flat is not None,
                       "type": {"value": "ranged" if ranged and not reach else "melee", "classification": "spell" if spell else "weapon"}}
        a["damage"] = {"critical": {"bonus": ""}, "includeBase": False, "parts": list(damage)}
        a["otherActivityId"] = "none"
        it["flags"]["jjk5e"]["printedHit"] = hit
        if then: a["otherActivityId"] = then(it)["_id"]
        return it

    def save(self, it, name, abilities, dc, when="special", *, parts=(), half=False, area=None, reach=None, effects=(), **more):
        target = {"override": True, "prompt": True, "template": {"type": area[0], "size": str(area[1]), "units": "ft", "count": "1", "contiguous": False,
                  **({"width": str(area[2])} if len(area) > 2 else {})}, "affects": {"type": "creature", "choice": False}} if area else None
        a = self.activity(it, "save", name, when, target=target, reach=reach, **more)
        a["save"] = {"ability": abilities.split("/"), "dc": {"calculation": "", "formula": str(dc)}}
        a["damage"] = {"onSave": "half" if half else "none", "parts": list(parts)}
        a["effects"] = [{"_id": self.effect(it, **e), "onSave": False} for e in effects]
        return a

    def damage(self, it, name, *parts, when="special", reach=5, **more):
        a = self.activity(it, "damage", name, when, reach=reach, **more)
        a["damage"] = {"critical": {"allow": False}, "parts": list(parts)}
        return a

    def use(self, it, name, when, effects=(), **more):
        a = self.activity(it, "utility", name, when, **more)
        a["effects"] = [{"_id": self.effect(it, **e)} for e in effects]
        return a

    def effect(self, it, name, statuses=(), changes=(), rounds=None, seconds=None, special=(), **flags):
        # When it ends, for scripts/jjk5e-turns.mjs: «the end of its turn» is this one when the creature is acting.
        ends = next((end for turn, end in (("turnEnd", "bearerTurn"), ("turnStart", "bearerStart"), ("turnStartSource", "casterStart")) if turn in special), None)
        if ends: flags = {**flags, "until": ends}
        eid = sid(it["_id"], "fx", name)
        if any(e["_id"] == eid for e in it["effects"]): return eid
        it["effects"].append({"_id": eid, "name": name, "img": self.img, "type": "base", "transfer": False, "disabled": False,
            "statuses": list(statuses), "description": "", "changes": [{"key": k, "mode": m, "value": str(v), "priority": 20} for k, m, v in changes],
            "duration": {**({"rounds": rounds} if rounds else {}), **({"seconds": seconds} if seconds else {})},
            "flags": {"jjk5e": flags, **({"dae": {"specialDuration": list(special)}} if special else {})}})
        return eid

    # ---- what several stat blocks share
    def multiattack(self, text, short):
        self.use(self.trait("Multiattack", text), f"Multiattack ({short})", "action")

    def affinity(self, most, each=5, when="bonus", name="Cursed Energy Affinity"):
        """`most` None: the stat block sets no maximum, so the pool is the only limit."""
        limit = f"up to {most} cursed energy" if most and most > 1 else "1 cursed energy" if most else "cursed energy"
        how = {"bonus": " as a bonus action", "reaction": " as a reaction", "action": " as an action", "special": " as a free action once per turn"}[when]
        it = self.trait(name, f"{self.name} can spend {limit} to regain {each} hit points per cursed energy spent{how}.")
        a = self.activity(it, "heal", f"Regain {each} hit points per CE" + ("" if most == 1 else f" (1 to {most} CE)" if most else ""), when,
                          ce=1, step=0 if most == 1 else 1, most=most or "@item.uses.max")
        if not most: a["consumption"]["scaling"]["max"] = str(self.pool())
        a["healing"] = {**part(f"{each} * @scaling" if most != 1 else str(each), "healing")}

    def pool(self): return next(i["system"]["uses"]["max"] for i in self.doc["items"] if i["flags"]["jjk5e"].get("cePool"))

    def spirit(self, incorporeal):
        """V.3.1, Features and Scaling: every curse is invisible to those without cursed energy; grade 3 and below are Incorporeal."""
        if incorporeal: self.damage(self.trait("Incorporeal", "It moves through creatures and objects without cursed energy as if they were difficult terrain. "
            "It takes 1d10 force damage if it ends its turn inside an object."), "Ended its turn inside an object: 1d10 force", part("1d10", "force"),
            reach=None)
        self.trait("Invisibility", "It is made of cursed energy: creatures without cursed energy cannot see it. A creature in a life or death situation, "
                   "at less than half its hit points, may gain the ability to see curses for a while or for good (GM).")

    def done(self):
        for i, it in enumerate(self.doc["items"]): it["sort"] = (i + 1) * 100
        return self.doc


def over(turn, **kw): return ("flags.midi-qol.OverTime", 0, f"turn={turn}, " + ", ".join(f"{k}={v}" for k, v in kw.items()))


LOW = dict(dv=["radiant"])


def curses():
    out = []
    def beast(*a, incorporeal=False, **kw):
        b = Beast(*a, **kw); b.low = incorporeal; out.append(b); return b

    # ------------------------------------------------------------------ ungraded
    b = beast("Fly Head", cr=0, size="tiny", ac=12, hp=3, formula="1d4 + 1", abilities=(2, 14, 12, 2, 8, 5), speed={"walk": 10, "fly": 30},
              senses={"darkvision": 30}, skills={"prc": 1}, grade="4", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, ungraded. Risk: low to none.", **LOW)
    b.trait("Minor Menace", "It does not provoke opportunity attacks when it moves out of a creature’s reach.")
    b.trait("Weak Presence", "A simple box or container wrapped with magically charged talismans holds it. It fails Strength checks to escape automatically.")
    b.trait("Swarm Instinct", "With at least 3 Fly Heads within 10 feet of each other, creatures within 10 feet of one of them have disadvantage on checks to "
            "maintain concentration and on Wisdom (Perception) checks to hear.")
    b.attack("Nip", "One target: 1 piercing damage.", "dex", 4, part("1", "piercing"))

    b = beast("Bag Eye Curse", cr=0, size="tiny", ac=11, hp=5, formula="2d4", abilities=(5, 13, 11, 2, 11, 5), speed={"walk": 25},
              senses={"darkvision": 60}, skills={"ste": 1}, grade="4", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, ungraded. Risk: low to none.", **LOW)
    it = b.trait("Curse of Restlessness", "When it curses a non-sorcerer, the target makes a DC 10 Constitution save or gains no benefit from a long rest. A creature "
                 "gains 1 level of exhaustion at most this way, and only one creature can be cursed at a time. While it curses a creature, the curse gains "
                 "3 temporary hit points each day (6 at most).")
    b.save(it, "Curse a non-sorcerer: CON save or no benefit from the long rest", "con", 10, reach=5,
           effects=[dict(name="Curse of Restlessness: the next long rest gives nothing")])
    a = b.activity(it, "heal", "A day cursing a creature: 3 temporary hit points", "special"); a["healing"] = part("3", "temphp")
    b.attack("Cut", "One target: 1 slashing damage.", "dex", 3, part("1", "slashing"))

    b = beast("Viral Flu", cr=0, size="tiny", ac=11, hp=5, formula="2d4", abilities=(4, 12, 11, 3, 12, 4), speed={"walk": 0, "fly": 20, "hover": True},
              senses={"darkvision": 30}, grade="4", kind="disease", incorporeal=True, bio="Disease Cursed Spirit, ungraded. Risk: low to none.", **LOW)
    b.attack("Cold Infection", "Reach 5 ft or range 15/25 ft. 1 poison damage, and the target makes a DC 9 Constitution save or is poisoned until the end of its turn.",
             "dex", 3, part("1", "poison"), ranged=(15, 25),
             then=lambda i: b.save(i, "CON save or poisoned", "con", 9, reach=25, effects=[dict(name="Poisoned (Cold Infection)", statuses=["poisoned"], rounds=1, special=["turnEnd"])]))
    b.save(b.trait("Sudden Sneeze", "Reaction. A creature within 20 ft that is making an attack roll makes a DC 12 Constitution save. On a failure it sneezes and "
                   "has disadvantage on that attack."), "CON save or disadvantage on this attack", "con", 12, "reaction", reach=20,
           effects=[dict(name="Sneezing: disadvantage on the attack", changes=[("flags.midi-qol.disadvantage.attack.all", 0, 1)], rounds=1, special=["1Attack"])])

    # ------------------------------------------------------------------ fourth grade
    b = beast("Fly Head Swarm", cr=.25, size="sm", ac=12, hp=18, formula="4d6 + 4", abilities=(5, 14, 12, 2, 8, 5), speed={"walk": 10, "fly": 40},
              senses={"darkvision": 30}, skills={"prc": 1}, dr=PHYSICAL, ci=["charmed", "grappled", "paralyzed", "petrified", "prone", "restrained"],
              swarm="tiny", grade="4", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.trait("Swarm", "It can occupy another creature’s space and vice versa, and move through any opening large enough for a Tiny creature. It cannot regain hit points "
            "or gain temporary hit points.")
    b.save(b.trait("Overwhelming Buzz", "A creature that starts its turn within 5 feet makes a DC 10 Wisdom save or has disadvantage on its next attack roll before the end of its turn."),
           "Starts its turn within 5 ft: WIS save", "wis", 10, reach=5,
           effects=[dict(name="Overwhelming Buzz: disadvantage on the next attack", changes=[("flags.midi-qol.disadvantage.attack.all", 0, 1)], rounds=1, special=["1Attack", "turnEnd"])])
    b.attack("Swarm Bite", "Reach 0 ft. 2d4 piercing damage.", "dex", 4, part("2d4", "piercing"), reach=0)
    b.attack("Swarm Bite (half its hit points or fewer)", "Reach 0 ft. 1d4 piercing damage.", "dex", 4, part("1d4", "piercing"), reach=0)

    b = beast("Look Behind", cr=.25, size="lg", ac=13, hp=19, formula="3d10 + 3", abilities=(14, 16, 12, 3, 13, 6), speed={"walk": 40}, senses={"darkvision": 60},
              skills={"acr": 2, "ste": 2}, ce=4, grade="4", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.use(b.trait("Peripheral Vision", "The creature it targets sees it only from the corner of the eye: it always appears behind, and that creature cannot target it with "
                  "attacks or techniques. Everyone else sees it normally. One creature at a time."), "Choose the creature that cannot target it", "special", reach=120,
          effects=[dict(name="Peripheral Vision: cannot target Look Behind")])
    b.attack("Hooked Claw", "Reach 10 ft. 1d8 + 3 slashing damage.", "dex", 5, part("1d8+3", "slashing"), reach=10)
    b.use(b.trait("Disappear", "Reaction. It spends 1 cursed energy, turns invisible, moves up to its speed and hides. A DC 17 Wisdom (Perception) check notices its traces. "
                  "It stays invisible for up to 1 minute even if it attacks, until it takes damage."), "Disappear (1 CE)", "reaction", ce=1,
          effects=[dict(name="Disappear", statuses=["invisible"], rounds=10, seconds=60, special=["isDamaged"])])

    b = beast("Cruller", cr=.25, size="sm", ac=15, hp=13, formula="3d6 + 3", abilities=(10, 14, 12, 2, 10, 5), speed={"walk": 25, "climb": 25},
              senses={"darkvision": 60}, skills={"ste": 1}, ce=3, grade="4", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.trait("Spider Climb", "It climbs difficult surfaces, ceilings included, without an ability check.")
    b.attack("Bite", "1d6 + 2 piercing damage. If it hits a creature it drops onto from at least 10 feet above, use Drop Ambusher.", "dex", 4, part("1d6+2", "piercing"))
    b.save(b.trait("Drop Ambusher", "If it hits a creature it drops onto from at least 10 feet above, the attack deals 2d6 more bludgeoning damage and the target makes a "
                   "DC 11 Strength save or falls prone. The save does not reduce the damage."), "Dropped from 10 ft or more: 2d6, STR save or prone", "str", 11,
           parts=[part("2d6", "bludgeoning")], reach=5, effects=[dict(name="Prone (Drop Ambusher)", statuses=["prone"])])["damage"]["onSave"] = "full"
    b.affinity(1, when="action")

    b = beast("Mannequin", cr=.5, size="med", ac=17, hp=32, formula="5d8 + 10", abilities=(14, 14, 15, 4, 10, 4), speed={"walk": 25}, senses={"darkvision": 60},
              skills={"acr": 1, "ath": 1, "dec": 2, "ste": 1}, di=["poison"], ci=["frightened", "petrified", "poisoned"], ce=3, creature="construct",
              subtype="Cursed Corpse", bio="Cursed Corpse, Grade 4. Risk: low. It is not a cursed spirit.", **LOW)
    b.corpse = True
    b.trait("False Appearance", "While motionless, it cannot be told from an ordinary mannequin.")
    b.attack("Slam", "1d8 + 2 bludgeoning damage.", "str", 4, part("1d8+2", "bludgeoning"))
    it = b.trait("Cursed Reinforcement", "Reaction. It spends 1 cursed energy to reduce the damage it takes by 1d10 + 2. Against a critical hit it can spend 2 instead: the "
                 "critical becomes a normal hit and the total is then reduced by 1d10 + 2. This does not work against black flashes.")
    a = b.use(it, "Reduce the damage by 1d10 + 2 (1 CE)", "reaction", ce=1); a["roll"] = {"formula": "1d10 + 2", "name": "Damage reduction", "prompt": False, "visible": False}
    a = b.use(it, "Critical hit: normal hit and 1d10 + 2 less (2 CE)", "reaction", ce=2); a["roll"] = {"formula": "1d10 + 2", "name": "Damage reduction", "prompt": False, "visible": False}

    b = beast("Forgotten Patient", cr=.125, size="med", ac=10, hp=22, formula="4d8 + 4", abilities=(10, 10, 12, 6, 12, 8), speed={"walk": 20, "fly": 20, "hover": True},
              senses={"darkvision": 60}, ce=2, grade="4", kind="vengeful", incorporeal=True, bio="Vengeful Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.attack("Weak Grasp", "Reach 15 ft. 1d6 necrotic damage.", "str", 2, part("1d6", "necrotic"), reach=15)
    b.use(b.trait("Lingering Drain", "On a hit it can spend 1 cursed energy: the target has a −1 to attack rolls and skill checks for 1 hour."),
          "On a hit: −1 to attacks and skill checks for 1 hour (1 CE)", "special", reach=15, ce=1,
          effects=[dict(name="Lingering Drain", seconds=3600, changes=[(f"system.bonuses.{k}.attack", 2, "-1") for k in ("mwak", "rwak", "msak", "rsak")] + [("system.bonuses.abilities.skill", 2, "-1")])])

    b = beast("Strangler", cr=.5, size="med", ac=14, hp=26, formula="4d8 + 8", abilities=(17, 6, 14, 2, 12, 5), speed={"walk": 0}, senses={"darkvision": 60}, saves=["str"],
              skills={"ath": 1, "slt": 1}, ci=["grappled", "prone"], ce=2, grade="4", kind="vengeful", incorporeal=True, bio="Vengeful Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.trait("Bound to Container", "It occupies a container and cannot physically leave it.")
    b.attack("Snaring Grasp", "Reach 20 ft. 2d4 + 3 bludgeoning damage and the target is grappled. It makes a DC 13 Strength save or is pulled 10 ft closer. It repeats the save "
             "at the beginning of its turn: free on a success, 10 ft closer on a failure.", "str", 5, part("2d4+3", "bludgeoning"), reach=20,
             then=lambda i: b.save(i, "Grappled; STR save or pulled 10 ft closer", "str", 13, reach=20,
                                   effects=[dict(name="Grappled (Snaring Grasp)", statuses=["grappled"], changes=[over("start", saveAbility="str", saveDC=13, label="Snaring Grasp")])]))
    it = b.trait("With Me", "A creature pulled into the container is grappled and restrained and takes 1d4 necrotic damage at the beginning of its turns. As an action it makes a "
                 "DC 13 Strength save to escape. When a creature succeeds, the Strangler can spend 1 cursed energy to raise that DC by 3, which may turn the save into a failure.")
    b.use(it, "Pulled into the container: grappled and restrained", "special", reach=5, effects=[dict(name="Inside the container (With Me)", statuses=["grappled", "restrained"],
          changes=[over("start", damageRoll="1d4", damageType="necrotic", label="With Me")])])
    b.save(it, "Escape attempt: STR save", "str", 13, reach=5)
    b.use(it, "The save succeeded: DC 16 instead of 13 (1 CE)", "special", ce=1)

    b = beast("Sleepless Mote", cr=.125, size="sm", ac=16, hp=11, formula="2d6 + 4", abilities=(8, 10, 14, 1, 11, 4), speed={"walk": 0, "fly": 25, "hover": True},
              senses={"darkvision": 60}, saves=["str"], skills={"med": 1, "prc": 1}, ci=["prone"], ce=2, alignment="Chaotic Evil", grade="4", kind="disease", incorporeal=True,
              bio="Disease Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.save(b.trait("Death Burst", "When it dies it explodes. Each creature within 15 ft makes a DC 12 Constitution save: 1d6 necrotic damage and no benefit from a long rest for "
                   "24 hours, or half as much damage on a success."), "It dies: CON save, 1d6 necrotic", "con", 12, parts=[part("1d6", "necrotic")], half=True, area=("radius", 15),
           effects=[dict(name="Insomnia: no benefit from a long rest", seconds=86400)])
    it = b.attack("Exhaust", "Range 30 ft. 1d4 + 2 necrotic damage. On a hit it can spend up to 2 cursed energy for 1d4 more necrotic damage each.", "con", 4,
                  part("1d4+2", "necrotic"), reach=None, ranged=(30,), spell=True)
    b.damage(it, "On a hit: 1d4 necrotic per CE (1 to 2 CE)", scaled("1d4", "necrotic"), reach=30, ce=1, step=1, most=2)

    b = beast("Coughing Wreck", cr=.25, size="med", ac=17, hp=26, formula="4d8 + 8", abilities=(10, 13, 15, 2, 15, 4), speed={"walk": 20}, senses={"darkvision": 60}, saves=["con"],
              skills={"ath": 1, "ins": 1, "med": 1, "prc": 1}, ci=["prone"], ce=2, alignment="Chaotic Evil", grade="4", kind="disease", incorporeal=True,
              bio="Disease Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.damage(b.trait("Infectious Aura", "A creature that starts its turn within 5 ft takes 1d4 poison damage."), "Starts its turn within 5 ft: 1d4 poison", part("1d4", "poison"))
    b.attack("Coughing Wreck", "Range 50 ft. 1d8 + 2 poison damage and the target makes a DC 12 Constitution save. On a failure its movement is halved and it has disadvantage on "
             "the next attack roll it makes before the end of its turn.", "con", 4, part("1d8+2", "poison"), reach=None, ranged=(50,), spell=True,
             then=lambda i: b.save(i, "CON save or coughing fit", "con", 12, reach=50, effects=[dict(name="Coughing fit", rounds=1, special=["turnEnd"],
                 changes=[("system.attributes.movement.all", 1, "0.5"), ("flags.midi-qol.disadvantage.attack.all", 0, 1)])]))
    b.affinity(1)

    b = beast("Swelling Fever", cr=.5, size="med", ac=16, hp=26, formula="4d8 + 8", abilities=(15, 10, 15, 4, 14, 6), speed={"walk": 30}, senses={"darkvision": 60}, saves=["con"],
              skills={"ath": 1, "ins": 1, "med": 1, "prc": 1}, ci=["prone"], ce=4, alignment="Chaotic Evil", grade="4", kind="disease", incorporeal=True,
              bio="Disease Cursed Spirit, Grade 4. Risk: low.", **LOW)
    b.attack("Slam", "1d4 + 2 bludgeoning damage and 1d4 poison damage.", "str", 4, part("1d4+2", "bludgeoning"), part("1d4", "poison"))
    it = b.trait("Hellish Fever Rashes", "It spends 2 cursed energy. Each creature within 20 ft makes a DC 12 Constitution save, or DC 15 if it took poison damage from the Fever on "
                 "the Fever’s last turn or is grappled by it. On a failure it has painful rashes for 1 minute: 1d4 fire damage at the beginning of its turns and disadvantage on "
                 "Concentration checks. It repeats the save at the end of its turns. A creature immune to the poisoned condition is immune to this.")
    rash = lambda dc: [dict(name=f"Hellish Fever Rashes (DC {dc})", rounds=10, seconds=60, changes=[over("start", damageRoll="1d4", damageType="fire", label="Hellish Fever Rashes"),
             over("end", saveAbility="con", saveDC=dc, label="Hellish Fever Rashes"), ("flags.midi-qol.disadvantage.concentration", 0, 1)])]
    b.save(it, "Rashes within 20 ft (2 CE): DC 12", "con", 12, "action", area=("radius", 20), ce=2, effects=rash(12))
    b.save(it, "Poisoned by it last turn or grappled by it: DC 15", "con", 15, reach=20, effects=rash(15))
    b.affinity(2)

    # ------------------------------------------------------------------ third grade
    b = beast("Inventory Curse", cr=.125, size="tiny", ac=10, hp=10, formula="4d4", abilities=(4, 10, 11, 4, 8, 6), speed={"walk": 10}, ce=2, alignment="Lawful Evil",
              grade="3", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 3. Risk: low to none.", **LOW)
    b.trait("Storage", "It holds up to 1000 pounds and 128 cubic feet, and weighs 30 pounds whatever is inside. Taking an item out is an object interaction. It can also store "
            "Medium or smaller creatures, who must hold their breath or suffocate.")
    b.use(b.trait("Clinging Body", "While attached to another creature it has +5 AC and cannot be targeted by saving throws."), "Cling to a creature: +5 AC", "special",
          effects=[dict(name="Clinging Body: +5 AC", changes=[("system.attributes.ac.bonus", 2, "+5")])])
    b.attack("Wet Slap", "1d4 bludgeoning damage.", "dex", 2, part("1d4", "bludgeoning"))
    b.use(b.trait("Shrink", "It compresses itself until it fits in a hand, and has advantage on Dexterity (Stealth) checks while compressed."), "Shrink", "action",
          effects=[dict(name="Shrunk", changes=[("flags.midi-qol.advantage.skill.ste", 0, 1)])])
    b.save(b.trait("Regurgitate", "It spends 1 cursed energy to spit an item at a creature within 10 feet. DC 10 Dexterity save: 2d4 bludgeoning damage, or half as much. The "
                   "manual prints the two results the other way round (full damage on a success); the module gives the full damage to the failure."),
           "Regurgitate (1 CE): DEX save", "dex", 10, "action", parts=[part("2d4", "bludgeoning")], half=True, reach=10, ce=1)

    b = beast("Quadruped Curse", cr=2, size="med", ac=14, hp=45, formula="7d8 + 14", abilities=(16, 13, 14, 7, 14, 5), speed={"walk": 40}, senses={"darkvision": 30},
              skills={"ath": 1, "prc": 1}, ce=5, alignment="Chaotic Evil", grade="3", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 3. Risk: low to medium.", **LOW)
    b.multiattack("It makes one claw attack and one tail attack.", "claw and tail")
    b.attack("Claw", "1d6 + 3 slashing damage.", "str", 5, part("1d6+3", "slashing"))
    b.attack("Tail", "Reach 10 ft. 1d4 + 3 piercing damage and 2d4 necrotic damage.", "str", 5, part("1d4+3", "piercing"), part("2d4", "necrotic"), reach=10)
    b.affinity(1)

    b = beast("Roppongi Curse", cr=1, size="med", ac=12, hp=33, formula="6d8 + 6", abilities=(13, 14, 12, 15, 14, 9), speed={"walk": 30}, senses={"darkvision": 30},
              skills={"prc": 1}, ce=5, grade="3", kind="imaginary", incorporeal=True, bio="Imaginary Cursed Spirit, Grade 3. Risk: low.", **LOW)
    b.trait("Surprisingly Intelligent", "It has advantage on Intelligence (Investigation) and Wisdom (Insight) checks.")
    b.attack("Nail", "1d4 + 2 piercing damage.", "dex", 4, part("1d4+2", "piercing"))
    b.use(b.trait("Cunning Action", "It can spend 1 cursed energy to Dash, Disengage or Hide as a bonus action."), "Dash, Disengage or Hide (1 CE)", "bonus", ce=1)

    # ------------------------------------------------------------------ second grade
    b = beast("Kuchisake Onna", cr=6, size="med", ac=14, hp=120, formula="16d8 + 48", abilities=(16, 19, 17, 14, 19, 14), speed={"walk": 40}, senses={"darkvision": 60},
              saves=["dex", "wis"], skills={"acr": 1, "dec": 1, "prc": 1, "ste": 1}, ce=30, alignment="Lawful Evil", grade="2", kind="vengeful",
              bio="Vengeful Cursed Spirit, Grade 2. Risk: mid to high.")
    b.use(b.trait("Frightening Curse", "On a critical hit the target is frightened of her until the beginning of her next turn. She has advantage on attacks against frightened creatures."),
          "Critical hit: frightened", "special", reach=5, effects=[dict(name="Frightened (Kuchisake Onna)", statuses=["frightened"], rounds=1, special=["turnStartSource"])])
    b.multiattack("She makes three scissors attacks.", "three scissors")
    b.attack("Scissors", "2d6 + 4 slashing damage and 1d6 necrotic damage.", "dex", 7, part("2d6+4", "slashing"), part("1d6", "necrotic"))
    b.use(b.trait("Am I Pretty (Recharge 6)", "She spends 5 cursed energy and creates a 15-ft invisible, intangible barrier around herself, like a Simple Domain without hit points. "
                  "Nobody inside can act offensively, move or leave. On her turn she asks one creature her question. If the answer says or implies that she is not pretty, she uses "
                  "Cursed Shears on it at once and attacks. If it says she is, she smiles, offers to cut its mouth and attacks. Either way the barrier and the Non-Violence end.",
                  recharge=6), "Am I Pretty (5 CE): 15 ft, Non-Violence", "action", ce=5,
          target={"override": True, "prompt": True, "template": {"type": "radius", "size": "15", "units": "ft", "count": "1", "contiguous": False}, "affects": {"type": "creature", "choice": False}},
          effects=[dict(name="Non-Violence (Am I Pretty)", changes=[("system.attributes.movement.all", 0, "0")])])
    b.affinity(3, when="action")
    b.use(b.trait("Parry", "Reaction. She adds +4 to her AC against one attack, which may miss because of it."), "Parry: +4 AC against this attack", "reaction",
          effects=[dict(name="Parry: +4 AC", changes=[("system.attributes.ac.bonus", 2, "+4")], rounds=1, special=["isAttacked"])])
    b.save(b.trait("Cursed Shears (Domain Only)", "Reaction, against a creature that answers in any way that she is not pretty. DC 15 Dexterity save: 6d6 slashing damage, or half as "
                   "much on a success. A creature reduced to 0 hit points by it is cut in two and dies."), "Cursed Shears: DEX save, 6d6 slashing", "dex", 15, "reaction",
           parts=[part("6d6", "slashing")], half=True, reach=15)

    b = beast("Ko-Guy", cr=7, size="lg", ac=17, hp=153, formula="18d10 + 54", abilities=(18, 17, 16, 9, 15, 8), speed={"walk": 40, "fly": 20}, senses={"darkvision": 30},
              skills={"ath": 1, "prc": 1}, ce=16, alignment="Chaotic Evil", grade="2", kind="imaginary", bio="Imaginary Cursed Spirit, Grade 2. Risk: mid to high.")
    b.trait("Grasshopper Curse", "It jumps 30 ft, standing or running, and takes no fall damage from 30 ft or less.")
    b.multiattack("It makes two punch or bite attacks in any order.", "two punches or bites")
    b.attack("Punch", "3d6 + 4 bludgeoning damage.", "str", 7, part("3d6+4", "bludgeoning"))
    b.attack("Bite", "2d6 + 4 piercing damage. The target makes a DC 15 Strength save or, as Ko-Guy chooses, falls prone or is pushed 5 ft.", "str", 7, part("2d6+4", "piercing"),
             then=lambda i: b.save(i, "STR save or prone (or pushed 5 ft)", "str", 15, reach=5, effects=[dict(name="Prone (Bite)", statuses=["prone"])]))
    b.save(b.trait("Black Mucus", "It spends 1 cursed energy to spit at a creature within 15 ft. DC 14 Dexterity save or 6d6 necrotic damage."), "Black Mucus (1 CE): DEX save", "dex", 14,
           "action", parts=[part("6d6", "necrotic")], reach=15, ce=1)
    it = b.attack("Abdomen Strike", "Reach 10 ft. 4d6 + 4 piercing damage and 2d6 necrotic damage. It can spend 2 cursed energy to have advantage on this attack.", "str", 7,
                  part("4d6+4", "piercing"), part("2d6", "necrotic"), reach=10)
    b.use(it, "Before the attack: advantage (2 CE)", "special", ce=2, effects=[dict(name="Abdomen Strike: advantage", changes=[("flags.midi-qol.advantage.attack.mwak", 0, 1)], rounds=1, special=["1Attack"])])
    b.use(b.trait("Flurry Attack", "It can spend 1 cursed energy to make two punch attacks as a bonus action."), "Two punches (1 CE)", "bonus", ce=1)
    b.affinity(3)

    b = beast("Hell Hound", cr=6, size="lg", ac=15, hp=126, formula="12d10 + 60", abilities=(21, 16, 20, 8, 18, 9), speed={"walk": 50, "climb": 50}, senses={"darkvision": 120},
              saves=["str", "dex"], skills={"ath": 1, "itm": 1, "prc": 1, "ste": 1}, ce=21, alignment="Chaotic Evil", grade="2", kind="imaginary",
              bio="Imaginary Cursed Spirit, Grade 2. Risk: mid.")
    b.trait("Keen Hearing and Smell", "It has advantage on Wisdom (Perception) checks that rely on hearing or smell.")
    b.trait("Cursed Energy Scent", "It has advantage on Wisdom (Perception) checks to detect cursed energy within 1 mile.")
    b.multiattack("It makes one bite attack and one claw attack.", "bite and claw")
    b.attack("Bite", "1d8 + 5 piercing damage and 1d8 necrotic damage. A creature makes a DC 16 Strength save or falls prone.", "str", 8, part("1d8+5", "piercing"), part("1d8", "necrotic"),
             then=lambda i: b.save(i, "STR save or prone", "str", 16, reach=5, effects=[dict(name="Prone (Bite)", statuses=["prone"])]))
    it = b.attack("Claw", "2d4 + 5 slashing damage and 1d8 necrotic damage. On a hit it can spend up to 4 cursed energy: the target is pushed 5 ft for each one, and takes 1d6 "
                  "bludgeoning damage if it hits a creature or a solid object.", "str", 8, part("2d4+5", "slashing"), part("1d8", "necrotic"))
    b.damage(it, "On a hit: push 5 ft per CE (1 to 4 CE), 1d6 if it hits something", part("1d6", "bludgeoning"), ce=1, step=1, most=4)
    b.affinity(4)

    # ------------------------------------------------------------------ first grade
    b = beast("Kaoru Zenin", cr=12, size="lg", ac=19, hp=207, formula="18d10 + 108", abilities=(18, 24, 23, 14, 19, 25), speed={"walk": 60, "fly": 30, "hover": True},
              senses={"blindsight": 60, "darkvision": 120, "truesight": 10}, saves=["dex", "con", "wis", "cha"], skills={"acr": 1, "ath": 1, "prc": 2, "ste": 1},
              dr=["acid", "cold", "fire"], ci=["blinded"], nonmagical=True, ce=42, legendary=3, grade="1", kind="vengeful",
              bio="Vengeful Cursed Spirit, Grade 1. Innate Technique: Cursed Transmutation. Risk: high to extreme.")
    b.damage(b.trait("Cursed Strike", "On a hit with a weapon attack, he can spend up to 7 cursed energy to deal 1d6 more necrotic damage for each one."),
             "On a weapon hit: 1d6 necrotic per CE (1 to 7 CE)", scaled("1d6", "necrotic"), reach=3000, ce=1, step=1, most=7)
    b.save(b.trait("Cursed Transmutation (Innate Technique)", "On a hit with a weapon attack, he can spend 2 cursed energy. DC 19 Dexterity save: 4d6 fire damage, or half as much."),
           "On a weapon hit (2 CE): DEX save, 4d6 fire", "dex", 19, parts=[part("4d6", "fire")], half=True, reach=3000, ce=2)
    b.multiattack("He makes two finger gun attacks.", "two finger guns")
    b.attack("Finger Gun", "Range 600/1200 ft. 4d6 + 7 piercing damage.", "dex", 11, part("4d6+7", "piercing"), reach=None, ranged=(600, 1200))
    b.attack("Snipe", "Range 3000 ft. 4d6 + 7 piercing damage.", "dex", 11, part("4d6+7", "piercing"), reach=None, ranged=(3000,))
    b.attack("Strike", "1d10 + 4 bludgeoning damage.", "str", 8, part("1d10+4", "bludgeoning"))
    it = b.trait("Transmute Explosion", "He spends 3 cursed energy to transmute the air: “a 10 ft radius cube” within 60 ft. DC 19 Constitution save: 10d6 fire damage, or half as much. "
                 "The manual mixes radius and cube; the module draws a 10-ft radius.")
    b.save(it, "Transmute Explosion (3 CE): CON save, 10d6 fire", "con", 19, "action", parts=[part("10d6", "fire")], half=True, area=("sphere", 10), ce=3)["range"] = {"value": "60", "units": "ft", "override": True}
    it = b.trait("Transmute Properties", "He spends 6 cursed energy to change the shape or the properties of an object he touches, to move himself, create cover or block an area. "
                 "Transmuted objects have AC 13 and 10 hit points (wood +1/+10, earth +2/+20, stone +3/+30, metal +4/+40), fail saves and are immune to psychic and poison damage. "
                 "Or he makes the ground slippery in a 30-ft radius: every other creature makes a DC 19 Dexterity save or falls prone.")
    b.use(it, "Transmute an object he touches (6 CE)", "action", ce=6)
    b.save(it, "Slippery ground, 30 ft (6 CE): DEX save or prone", "dex", 19, "action", area=("radius", 30), ce=6, effects=[dict(name="Prone (slippery ground)", statuses=["prone"])])
    b.use(b.trait("Rifling", "Bonus action. He spends 2 cursed energy to have advantage on the next ranged attack he makes before the end of his turn."), "Rifling (2 CE)", "bonus", ce=2,
          effects=[dict(name="Rifling: advantage on the next ranged attack", changes=[("flags.midi-qol.advantage.attack.rwak", 0, 1)], rounds=1, special=["1Attack:rwak", "turnEnd"])])
    b.affinity(7, when="special", name="Cursed Energy Affinity (once per turn)")
    b.affinity(7, when="reaction", name="Cursed Energy Affinity (reaction)")
    it = b.trait("Transmute Self", "Reaction. He spends up to 7 cursed energy and chooses one: Harden (2): +4 AC until the start of his turn. Shell (up to 7): 5 temporary hit points for "
                 "each one. Slick (2): +20 ft of walking speed and no opportunity attacks until the start of his next turn.")
    b.use(it, "Harden (2 CE): +4 AC", "reaction", ce=2, effects=[dict(name="Harden: +4 AC", changes=[("system.attributes.ac.bonus", 2, "+4")], rounds=1, special=["turnStart"])])
    a = b.activity(it, "heal", "Shell (1 to 7 CE): 5 temporary hit points per CE", "reaction", ce=1, step=1, most=7); a["healing"] = part("5 * @scaling", "temphp")
    b.use(it, "Slick (2 CE): +20 ft, no opportunity attacks", "reaction", ce=2, effects=[dict(name="Slick: +20 ft", changes=[("system.attributes.movement.walk", 2, "20")], rounds=1, special=["turnStart"])])
    b.use(b.trait("Legendary: Stealth", "He moves up to half his speed and Hides."), "Stealth (1 legendary action)", "legendary")
    b.use(b.trait("Legendary: Finger Gun", "He makes one finger gun attack."), "Finger Gun (1 legendary action)", "legendary")
    b.use(b.trait("Legendary: Transmute Explosion", "He spends 3 cursed energy to use Transmute Explosion. Pay it with that trait."), "Transmute Explosion (1 legendary action)", "legendary")

    b = beast("Rainbow Dragon", cr=17, size="grg", ac=24, hp=328, formula="16d20 + 160", abilities=(27, 16, 30, 8, 12, 18), speed={"walk": 80, "fly": 120, "hover": True},
              senses={"blindsight": 60, "darkvision": 120}, saves=["str", "dex", "con", "wis"], skills={"ath": 1, "prc": 1, "ste": 1}, nonmagical=True, ce=80, legendary=3,
              grade="1", kind="imaginary", bio="Imaginary Cursed Spirit, Grade 1. Risk: extreme.")
    b.resists_magic(b.trait("Curse Resistance", "It has advantage on saving throws against cursed techniques and other magical effects."))
    it = b.trait("Impenetrable Hide", "It reduces all damage by 20 and is immune to damage from a Cursed Tool of Grade 2 or lower. The module takes the 20 off, with or without Midi-QOL; "
                 "the grade of the tool is for the GM.")
    b.effect(it, "Impenetrable Hide: 20 less damage", changes=[("flags.midi-qol.DR.all", 2, "20")]); it["effects"][0]["transfer"] = True
    b.multiattack("It uses its Frightful Presence and makes two bite attacks.", "Frightful Presence and two bites")
    b.attack("Bite", "Reach 10 ft. 2d10 + 8 piercing damage and 2d10 necrotic damage.", "str", 14, part("2d10+8", "piercing"), part("2d10", "necrotic"), reach=10)
    b.save(b.trait("Frightful Presence", "Each creature of its choice within 120 feet that is aware of it makes a DC 18 Wisdom save or is frightened for 1 minute. It repeats the save at "
                   "the end of its turns. Whoever succeeds, or whose effect ends, is immune for 24 hours."), "Frightful Presence: WIS save", "wis", 18, "action", area=("radius", 120),
           effects=[dict(name="Frightened (Frightful Presence)", statuses=["frightened"], rounds=10, seconds=60, changes=[over("end", saveAbility="wis", saveDC=18, label="Frightful Presence")])])
    it = b.attack("Constrict", "Reach 10 ft. 3d10 + 8 bludgeoning damage and 3d10 necrotic damage. A Huge or smaller creature is grappled and restrained: it takes 2d10 necrotic damage at "
                  "the beginning of its turns, and the dragon can only make Constrict attacks against it. The manual gives no DC to escape.", "str", 14, part("3d10+8", "bludgeoning"),
                  part("3d10", "necrotic"), reach=10)
    b.use(it, "On a hit, Huge or smaller: grappled and restrained", "special", reach=10, effects=[dict(name="Constricted (Rainbow Dragon)", statuses=["grappled", "restrained"],
          changes=[over("start", damageRoll="2d10", damageType="necrotic", label="Constrict")])])
    b.save(b.trait("Cursed Breath (Recharge 5–6)", "It spends up to 10 cursed energy. Creatures in a 120-ft line make a DC 18 Constitution save or take 2d10 necrotic damage for each one. "
                   "The manual gives no width: the module draws 5 ft.", recharge=5), "Cursed Breath (1 to 10 CE)", "con", 18, "action", parts=[scaled("2d10", "necrotic")],
           area=("line", 120, 5), ce=1, step=1, most=10)
    a = b.use(b.trait("Curse Enhanced Body", "Reaction. When it makes a Strength, Dexterity, Constitution, Intelligence or Wisdom save, it can spend up to 4 cursed energy and add as much to "
                      "the save."), "Add to the save (1 to 4 CE)", "reaction", ce=1, step=1, most=4)
    a["roll"] = {"formula": "@scaling", "name": "Bonus to the save", "prompt": False, "visible": False}
    b.affinity(None, when="special", name="Cursed Energy Affinity (once per turn)")
    b.affinity(None, when="reaction", name="Cursed Energy Affinity (reaction)")
    b.use(b.trait("Legendary: Bite", "It makes a bite attack."), "Bite (1 legendary action)", "legendary")
    b.use(b.trait("Legendary: Fly", "It moves up to its fly speed."), "Fly (1 legendary action)", "legendary")
    a = b.activity(b.trait("Legendary: Hide Reinforcement", "It spends up to 5 cursed energy to gain 10 temporary hit points for each one."), "heal",
                   "Hide Reinforcement (1 to 5 CE): 10 temporary hit points per CE", "legendary", ce=1, step=1, most=5); a["healing"] = part("10 * @scaling", "temphp")

    # ------------------------------------------------------------------ special grade
    b = beast("Finger Bearer", cr=18, size="lg", ac=18, hp=253, formula="22d10 + 132", abilities=(25, 22, 23, 15, 18, 14), speed={"walk": 50, "fly": 15}, senses={"darkvision": 120},
              saves=["str", "dex", "wis"], skills={"ath": 1, "itm": 1, "inv": 1, "prc": 1, "ste": 1}, ce=100, alignment="Chaotic Evil", grade="special", kind="imaginary",
              bio="Imaginary Cursed Spirit, Special Grade. Risk: extreme+.")
    b.trait("Siege Monster", "It deals double damage to objects and structures.")
    it = b.attack("Unarmed Strike", "1d10 + 7 bludgeoning damage and 1d12 necrotic damage. It can spend up to 4 cursed energy for 1d12 more necrotic damage each. If it spends any, the "
                  "creature makes a DC 21 Strength save or is knocked back 30 ft for each one and falls prone. A creature that hits a solid object takes the remaining distance as fall "
                  "damage, and so does the object; if that destroys it, the creature goes on through.", "str", 13, part("1d10+7", "bludgeoning"), part("1d12", "necrotic"))
    b.damage(it, "On a hit: 1d12 necrotic per CE (1 to 4 CE)", scaled("1d12", "necrotic"), ce=1, step=1, most=4)
    b.save(it, "It spent cursed energy: STR save or knocked back and prone", "str", 21, reach=5, effects=[dict(name="Prone (Finger Bearer)", statuses=["prone"])])
    b.attack("Cursed Arrow", "Range 60/120 ft. 8d12 necrotic damage.", "wis", 10, part("8d12", "necrotic"), reach=None, ranged=(60, 120), spell=True)
    it = b.trait("Incomplete Domain", "Action, 10 cursed energy. It expands an Incomplete Domain, 100 ft around itself, that does not follow it: refinement 0, no barrier and no "
                 "guaranteed hit. It has advantage on Cursed Energy attack rolls, and creatures inside have disadvantage on saves against it.")
    a = b.use(it, "Expand an Incomplete Domain (10 CE)", "action", ce=10); a["duration"] = {"value": "1", "units": "minute", "concentration": False, "override": True}
    it["flags"]["jjk5e"].update(domainActivity=a["_id"], incompleteDomain=True)
    b.affinity(4, each=10, name="Cursed Energy Affinity (bonus action)")
    b.affinity(4, each=10, when="reaction", name="Cursed Energy Affinity (reaction)")

    b = beast("Smallpox Deity", cr=21, size="med", ac=15, hp=170, formula="20d8 + 80", abilities=(14, 15, 18, 11, 17, 18), speed={"walk": 15, "fly": 40, "hover": True}, saves=["con"],
              di=["poison"], ci=["poisoned", "prone"], ce=105, alignment="Chaotic Evil", legendary=3, grade="special", kind="disease",
              bio="Disease Cursed Spirit, Special Grade. Risk: extreme+.")
    b.trait("Born from Plague", "It has advantage on attack rolls against poisoned creatures. Creatures that are poisoned, sick or diseased have disadvantage on saves against it.")
    b.trait("Technique Burnout", "When its Domain Expansion ends it cannot use its technique and gains 2 levels of exhaustion for 1 minute, or until it lands a black flash. Meanwhile it "
            "cannot use Infection, and Festering Disease does not force the Constitution save.")
    b.multiattack("It makes two festering disease attacks.", "two festering diseases")
    festering = dict(name="Festering Disease", statuses=["poisoned"], rounds=10, seconds=60, changes=[over("start", damageRoll="1d8", damageType="poison", label="Festering Disease")], noHealing=True)
    b.attack("Festering Disease", "2d4 + 2 bludgeoning damage and 4d8 poison damage. DC 19 Constitution save or poisoned for 1 minute: 1d8 poison damage at the beginning of its turns "
             "and it cannot regain hit points.", "str", 9, part("2d4+2", "bludgeoning"), part("4d8", "poison"),
             then=lambda i: b.save(i, "CON save or poisoned, without healing", "con", 19, reach=5, effects=[festering]))
    it = b.trait("Domain Expansion: New World Cemetery", "Full turn action, 20 cursed energy. It expands its domain in a 175-foot circle around itself and traps the creatures of its choice "
                 "in a dreary graveyard. Inside, its cursed energy attacks hit and creatures fail saves against its abilities automatically. At initiative 20 it traps one creature it sees "
                 "in a coffin (AC 15, 30 hit points, full cover inside). As an action it crushes a creature in the coffin with a giant stone (AC 20, 50 hit points): 10d12 bludgeoning "
                 "damage, prone and restrained. As an action it makes a creature restrained by the stone contract smallpox: 20d12 poison damage, and it dies if that takes it to 0 hit points.")
    a = b.use(it, "Expand Domain (20 CE)", "special", ce=20, target={"override": True, "prompt": False, "affects": {"type": "self"}})
    a["activation"]["condition"] = "Full turn: Action + Bonus Action + Movement"
    c = b.use(it, "Initiative 20: trap a creature in the coffin", "special", reach=175, effects=[dict(name="In the coffin (New World Cemetery)", statuses=["restrained", "coverTotal"])])
    b.damage(it, "Crush the coffin with the stone: 10d12", part("10d12", "bludgeoning"), when="action", reach=175)["effects"] = [{"_id": b.effect(it, "Under the stone (New World Cemetery)", ["prone", "restrained"])}]
    b.damage(it, "Contract smallpox: 20d12 poison, dies at 0 HP", part("20d12", "poison"), when="action", reach=175)
    it["flags"]["jjk5e"].update(domain=True, domainActivity=a["_id"])
    b.affinity(None)
    b.save(b.trait("Legendary: Infection", "A creature it sees makes a DC 19 Constitution save: 10d8 poison damage and poisoned for 1 minute, or half as much damage and not poisoned. It repeats "
                   "the save at the end of its turns."), "Infection (1 legendary action): CON save, 10d8 poison", "con", 19, "legendary", parts=[part("10d8", "poison")], half=True, reach=120,
           effects=[dict(name="Poisoned (Infection)", statuses=["poisoned"], rounds=10, seconds=60, changes=[over("end", saveAbility="con", saveDC=19, label="Infection")])])
    b.use(b.trait("Legendary: Festering Disease", "It makes a Festering Disease attack."), "Festering Disease (1 legendary action)", "legendary")
    b.use(b.trait("Legendary: Domain Expansion (Costs 3 Actions)", "It spends 20 cursed energy and expands its domain. Pay it with the domain."), "Domain Expansion (3 legendary actions)",
          "legendary", legendary=3)

    for x in out:
        if not getattr(x, "corpse", False): x.spirit(x.low)
    return [x.done() for x in out]


def summons():
    """V.6. They use the proficiency bonus of whoever summons them, so the printed totals are the ones of a +5 for Ryu."""
    out, own = [], {"summonerCEMod": 0, "summonerLevel": 1, "summonActor": True}
    dc = "8 + @prof + @flags.jjk5e.summonerCEMod"
    def beast(*a, **kw):
        b = Beast(*a, source=V6, alignment="Unaligned", creature=kw.pop("creature", "monstrosity"), subtype="", custom=kw.pop("custom", "Shikigami"), flags=dict(own), **kw)
        out.append(b); return b

    b = beast("Ryu", cr=14, size="huge", ac=18, hp=120, formula="", abilities=(23, 12, 21, 18, 15, 17), speed={"walk": 40, "climb": 40, "fly": 80},
              senses={"blindsight": 60, "darkvision": 120}, saves=["dex", "con", "wis", "cha"], skills={"dec": 1, "prc": 2, "ste": 1}, dr=["necrotic"], nonmagical=True,
              bio="Auspicious Beast Summon. Hit points 120 + 5 × your proficiency bonus, and it uses your proficiency bonus. It lasts up to 10 minutes; command it as a bonus action.")
    b.trait("Auspicious Bond", "You can spend cursed energy to use features such as Cursed Strike, Cursed Reinforcement and Cursesight through its actions and attacks. Pay them on your own sheet.")
    b.multiattack("It makes three attacks: one with its bite and two with its claws.", "bite and two claws")
    b.attack("Bite", "Reach 10 ft. 2d10 + 6 piercing damage.", "str", 11, part("2d10+6", "piercing"), reach=10)
    b.attack("Claw", "2d6 + 6 slashing damage.", "str", 11, part("2d6+6", "slashing"))
    b.attack("Tail", "Reach 15 ft. 2d8 + 6 bludgeoning damage.", "str", 11, part("2d8+6", "bludgeoning"), reach=15)
    it = b.trait("Blast Breath (Recharge 6)", "60-ft cone. Dexterity save: your CE modifier in d10 of necrotic damage and pushed back 20 feet, or half as much damage and not moved. You can spend "
                 "cursed energy up to your CE modifier for one more die each: pay it on your own sheet and roll the extra dice. The manual gives no DC: the module uses your cursed energy save DC.",
                 recharge=6)
    b.save(it, "Blast Breath: DEX save", "dex", dc, "action", parts=[part("(max(1, @flags.jjk5e.summonerCEMod))d10", "necrotic")], half=True, area=("cone", 60))
    a = b.damage(it, "Extra dice: 1d10 per CE you spend", scaled("1d10", "necrotic"), reach=60)
    a["consumption"]["scaling"] = {"allowed": True, "max": "max(1, @flags.jjk5e.summonerCEMod)"}; a["consumption"]["targets"] = []

    b = beast("Ember Insects", cr=1, size="med", ac=11, hp=20, formula="", abilities=(3, 13, 10, 1, 7, 1), speed={"walk": 20, "burrow": 5, "climb": 20, "fly": 40}, senses={"blindsight": 10},
              dr=PHYSICAL, ci=["charmed", "frightened", "grappled", "paralyzed", "petrified", "prone", "restrained", "stunned"], custom="Shikigami (swarm)",
              bio="Disaster Flames. Armor Class 11 + your proficiency bonus; hit points 20 + 2 × your proficiency bonus. It acts right after your turn.")
    b.trait("Swarm", "It can occupy another creature’s space and vice versa, and move through any opening large enough for a Tiny insect. It cannot regain hit points or gain temporary hit points.")
    b.trait("Loud Scream", "Its buzzing is heard within 100 ft. It has disadvantage on Stealth checks, and creatures within 5 ft have disadvantage on Concentration checks.")
    it = b.attack("Explosive Charge", "+2 + your proficiency bonus to hit, reach 0 ft, one target in its space. 4d4 + your proficiency bonus piercing damage. Hit or miss, it explodes and dies.",
                  "dex", 4, part("4d4 + @prof", "piercing"), reach=0, flat="2 + @prof")
    b.save(it, "Hit or miss, it explodes and dies: DEX save", "dex", dc, area=("radius", 10), half=True,
           parts=[part("(10 + 5 * floor(min(@flags.jjk5e.summonerLevel, 11) / 11) + 5 * floor(min(@flags.jjk5e.summonerLevel, 18) / 18))d4", "fire")])
    it["system"]["description"]["value"] += ("<p>Creatures within 10 ft make a Dexterity save: 10d4 fire damage, or half as much. 5d4 more at 11th level and again at 18th. "
                                             "The manual gives no DC: the module uses your cursed energy save DC.</p>")

    b = beast("Polymorphic Soul Isomer", cr=0, size="med", ac=15, hp=100, formula="", abilities=(18, 18, 18, 4, 4, 4), speed={"walk": 60}, di=["necrotic"], ci=["charmed", "frightened"],
              creature="undead", custom="", bio="Idle Transfiguration, Soul Multiplicity. It lasts 1 minute. The manual gives no challenge rating (N/A).")
    b.doc["flags"]["jjk5e"]["soulIsomer"] = True
    b.trait("Soul Incompatibility", "For every 2 additional souls used to create it: +2 to Strength, Dexterity and Constitution, one more damage die on a hit and 20 fewer hit points at most. "
            "Each transfigured creature is one soul.")
    b.multiattack("It makes two slam attacks.", "two slams")
    b.attack("Slam", "1d12 + its Strength modifier + the souls used bludgeoning damage, with one more die for every 2 additional souls.", "str", 6,
             part("(1 + floor(max(0, @flags.jjk5e.souls - 2) / 2))d12 + @abilities.str.mod + @flags.jjk5e.souls", "bludgeoning"))
    b.doc["flags"]["jjk5e"]["souls"] = 2

    b = beast("Yamata no Orochi", cr=23, size="huge", ac=20, hp=465, formula="30d12 + 270", abilities=(34, 20, 28, 6, 18, 8), speed={"walk": 0, "swim": 40},
              senses={"blindsight": 10, "darkvision": 120}, saves=["str", "con", "wis"], skills={"ath": 1, "prc": 1}, dr=["acid", "cold", "fire", "lightning"], di=["poison"],
              ci=["frightened", "paralyzed", "poisoned"], art="yamata-no-orochi-domain",
              bio="Eight Heads, Domain Expansion: Ama ga Fuchi. A false incarnation that exists only inside the domain. It takes no actions and has no turn in initiative.")
    b.resists_magic(b.trait("Magic Resistance", "It has advantage on saving throws against spells and other magical effects."))
    b.trait("Multiple Heads", "It has advantage on Wisdom (Perception) checks and makes an ability check 8 times, taking the best result.")
    a = b.activity(b.trait("Eight Lives", "When it drops to 0 hit points or is killed outright, you can spend one of your lives to bring it back with half its hit points, without injuries or "
                   "harmful conditions. It loses a head, which takes one attack off the domain’s sure hit, and becomes immune to one damage type or condition that was used to kill it "
                   "until the domain ends."), "heal", "Revive with half its hit points", "special")
    a["healing"] = part("floor(@attributes.hp.max / 2)", "healing")
    b.attack("Poisonous Fang", "Reach 20 ft. 4d6 + 12 piercing damage and 6d6 poison damage.", "str", 19, part("4d6+12", "piercing"), part("6d6", "poison"), reach=20)
    return [x.done() for x in out]


def source_doc(doc):
    d = json.loads(json.dumps(doc))
    d["_key"] = f"!actors!{d['_id']}"
    for it in d["items"]:
        it["_key"] = f"!actors.items!{d['_id']}.{it['_id']}"
        for e in it["effects"]: e["_key"] = f"!actors.items.effects!{d['_id']}.{it['_id']}.{e['_id']}"
    return d


FOLDERS = [("Ungraded", "CR 0", ["Fly Head", "Bag Eye Curse", "Viral Flu"]),
           ("Fourth Grade", "CR 1/8 – 1/2", ["Fly Head Swarm", "Look Behind", "Cruller", "Mannequin", "Forgotten Patient", "Strangler", "Sleepless Mote", "Coughing Wreck", "Swelling Fever"]),
           ("Third Grade", "CR 1 – 3", ["Inventory Curse", "Quadruped Curse", "Roppongi Curse"]), ("Second Grade", "CR 4 – 7", ["Kuchisake Onna", "Ko-Guy", "Hell Hound"]),
           ("First Grade", "CR 8 – 16", ["Kaoru Zenin", "Rainbow Dragon"]), ("Special Grade", "CR 17+", ["Finger Bearer", "Smallpox Deity"])]


def files():
    """Every file this script owns: path -> text."""
    out, beasts = {}, curses()
    folders = [{"_id": sid("bestiary-folder", n), "name": n, "type": "Actor", "folder": None, "sorting": "m", "sort": (i + 1) * 100, "color": "#8b1e2d", "description": d}
               for i, (n, d, _) in enumerate(FOLDERS)]
    where = {name: folders[i]["_id"] for i, (_, _, names) in enumerate(FOLDERS) for name in names}
    for i, d in enumerate(beasts): d["folder"], d["sort"] = where[d["name"]], (i + 1) * 100
    dump = lambda d: json.dumps(d, ensure_ascii=False, indent=1) + "\n"
    for f in folders: out[f"src/packs/jjk5e-bestiary/_folder_{slug(f['name'])}_{f['_id']}.json"] = dump({**f, "_key": f"!folders!{f['_id']}"})
    for d in beasts: out[f"src/packs/jjk5e-bestiary/{slug(d['name'])}_{d['_id']}.json"] = dump(source_doc(d))
    out["data/jjk5e-bestiary.json"] = json.dumps({"name": "jjk5e-bestiary", "label": "JJK 5e: Bestiary (Creeps and Curses)", "type": "Actor", "folders": folders, "documents": beasts}, ensure_ascii=False)
    agg = json.load(open("data/jjk5e-shikigami.json", encoding="utf-8")); mine = summons(); ids = {d["_id"] for d in mine}
    agg["documents"] = [d for d in agg["documents"] if d["_id"] not in ids] + mine
    out["data/jjk5e-shikigami.json"] = json.dumps(agg, ensure_ascii=False, separators=(",", ":"))
    for d in mine: out[f"src/packs/jjk5e-shikigami/{slug(d['name'])}_{d['_id']}.json"] = dump(source_doc(d))
    return out


if __name__ == "__main__":
    bad = []
    for path, text in files().items():
        if "--check" in sys.argv:
            if not os.path.exists(path) or open(path, encoding="utf-8").read() != text: bad.append(path)
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True); open(path, "w", encoding="utf-8").write(text)
    if bad: print("out of date (run python3 tools/bestiary.py):\n  " + "\n  ".join(bad)); sys.exit(1)
    print("bestiary", "checked" if "--check" in sys.argv else "written")
