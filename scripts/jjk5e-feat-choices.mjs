/**
 * JJK5e — feats that ask their owner to choose from a table of the manual (3.56): the two Heavenly Pacts with limits, the
 * Evolutionary Constraints of a Cursed Womb and the languages of Linguist. The choice is kept on the feat and becomes one effect
 * of that feat, so it changes when it is chosen again and leaves with the feat. Nothing is written on the numbers of the sheet.
 *
 * On a feat: choices { table: "limitedCE" | "limitedBody" | "womb" | "languages", activity }   the activity opens the window again.
 *            tells { [activityId]: "cipher" | "sun" | "tools" | "station" }                    the activity says a number of the sheet
 *            sure { surprise: true, unseen: true }                                             Alert
 *            asks { [activityId]: { skill, ... } }                                             see contest in jjk5e-contests.mjs
 * What was chosen: chosen { limits, points, … }; blocks "basic" | "all" | "affinity": what its owner can no longer use.
 */
import { askInk, inkCard, inkGroup, inkPick, inkStepper, inkTable } from "./jjk5e-ink-forms.mjs";

const ABILITY_IDS = ["str", "dex", "con", "int", "wis", "cha"], BODY_IDS = ["str", "dex", "con"];
const FX_ADD = 2, FX_OVER = 5, FX_UP = 4;
const fxChange = (key, mode, value) => ({ key, mode, value: String(value), priority: 20 });

/** «CE Limitation / Physical Increase» of Creeps and Curses. */
export const CE_LIMITS = [
  { id: "mod", asi: 2 }, { id: "slow", asi: 2, hp: 1 }, { id: "basic", asi: 4 }, { id: "sight", asi: 4 }, { id: "none", asi: 14, hp: 2 }
];
/** What the chosen limits give. «If you choose the inability to utilize CE in any way, you are ineligible for the first 3». Pure. */
export function limitedCE(limits) {
  const all = limits.includes("none"), used = CE_LIMITS.filter((l) => limits.includes(l.id) && (!all || !["mod", "slow", "basic"].includes(l.id)));
  return { ids: used.map((l) => l.id), asi: used.reduce((n, l) => n + l.asi, 0), hp: used.reduce((n, l) => n + (l.hp ?? 0), 0), all };
}
/** «Physical Limitation / CE Increase». `lost`: { str, dex, con }. Pure. */
export function limitedBody({ con = false, lost = {}, limbs = 0, still = false, frail = false }, conMod) {
  const down = BODY_IDS.reduce((n, a) => n + (Number(lost[a]) || 0), 0), rows = (con ? 1 : 0) + (down ? 1 : 0) + limbs + (still ? 1 : 0) + (frail ? 1 : 0);
  return { ce: (con ? Math.max(0, conMod) : 0) + Math.floor(down / 2) + 5 * limbs + (still ? 8 : 0) + (frail ? 12 : 0), rows, down };
}
/** The Evolutionary Constraints: from which level each one becomes a strength, and how many steps it has. */
export const WOMB = { shell: 8, body: 8, affinity: 11, asi: null, ce: 11, slow: 8, sedentary: 11, small: 11 };
/** Changes of one row of the table. `n`: how many steps (1 to 3 for the hit points, 1 or 2 times 5 ft for the speed). Pure. */
export function wombChanges(id, reborn, { n = 1, level = 1, walk = 30 } = {}) {
  if (id === "shell") return [fxChange("system.attributes.ac.calc", FX_OVER, "custom"), fxChange("system.attributes.ac.formula", FX_OVER, !reborn ? "10 + max(0, @abilities.con.mod)" : level >= 15 ? "10 + @prof + 2 * @abilities.con.mod" : "10 + @prof + @abilities.con.mod")].map((c) => ({ ...c, priority: 60 }));
  if (id === "body") return [fxChange("system.attributes.hp.bonuses.level", FX_ADD, reborn ? n : -n)];
  if (id === "slow") return [fxChange("system.attributes.movement.walk", FX_ADD, (reborn ? 5 : -5) * n)];
  if (id === "sedentary") return reborn ? [walk > 40 ? fxChange("system.attributes.movement.walk", FX_ADD, 10) : fxChange("system.attributes.movement.walk", FX_UP, 40), fxChange("system.attributes.movement.swim", FX_UP, 20), fxChange("system.attributes.movement.fly", FX_UP, 20), fxChange("system.attributes.movement.hover", FX_OVER, "true")] : [fxChange("system.attributes.movement.walk", FX_OVER, 20)];
  if (id === "small") return [fxChange("system.traits.size", FX_OVER, reborn ? "lg" : "sm"), fxChange("system.abilities.str.check.roll.mode", FX_ADD, reborn ? 1 : -1), fxChange("system.abilities.str.save.roll.mode", FX_ADD, reborn ? 1 : -1)];
  return [];
}
/** What a Tool Maker of that level can make: grade, hours of work. V.6. Pure. */
export const toolGrades = (level) => [[1, "4", 72], [5, "3", 216], [9, "2", 648], [13, "1", 1944]].filter(([from]) => level >= from).map(([, grade, hours]) => ({ grade, hours, days: Math.ceil(hours / 8) }));
/** How long ago the object of Retrograde Station can have been destroyed. V.6. Pure. */
export const stationReach = (level) => (level >= 20 ? "any" : level >= 18 ? "year" : level >= 11 ? "month" : level >= 8 ? "week" : level >= 6 ? "day" : "hour");

export function connectFeatChoices(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, fxData, baseName, characterLevel, activityCost, rescale } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => async (...args) => { try { return await fn(...args); } catch (err) { reportError(label, err); } };
  const marked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value), num = (form, name) => Number(form.querySelector(`[name="${name}"]`)?.value) || 0;
  const step = (name, label, value, max, more = {}) => inkStepper({ name, label, value, max, less: t("Ink.Less", { name: label }), more: t("Ink.More", { name: label }), ...more });
  const abilityName = (a) => { const x = CONFIG.DND5E?.abilities?.[a]?.label; return x ? game.i18n.localize(x) : a.toUpperCase(); };
  const ownFx = (item) => [...item.effects].filter((e) => flags(e).choice);
  const MOD = "max(@abilities.wis.mod, @abilities.cha.mod)";

  /* ---- the windows ---- */
  const TABLES = {
    limitedCE: {
      ask(actor, item, had) {
        const cap = characterLevel(actor) >= 6 ? 26 : 24, before = had.points ?? {};
        const base = (a) => (Number(actor.system.abilities?.[a]?.value) || 10) - (Number(before[a]) || 0);
        const read = (form) => ({ limits: marked(form, "limit"), points: Object.fromEntries(ABILITY_IDS.map((a) => [a, num(form, `asi-${a}`)]).filter(([, n]) => n)), less: num(form, "less") });
        return askInk({ title: item.name, width: 560, action: t("FeatPick.Take"), cancel: t("Common.Cancel"), read,
          content: inkGroup(t("FeatPick.Limits"), CE_LIMITS.map((l) => inkCard({ name: "limit", value: l.id, label: t(`FeatPick.CE.${l.id}`), note: l.hp ? t("FeatPick.HpLevel", { n: l.hp }) : "", figure: `+${l.asi}`, checked: (had.limits ?? []).includes(l.id) })).join(""), { wide: true })
            + inkGroup(t("FeatPick.SlowTitle"), step("less", t("FeatPick.SlowLess"), had.less ?? 0, 200), { wide: true, when: "limit=slow" })
            + inkGroup(t("FeatPick.Points", { cap }), ABILITY_IDS.map((a) => step(`asi-${a}`, abilityName(a), before[a] ?? 0, 14, { base: base(a) })).join(""), { wide: true }),
          check: (form) => {
            const now = read(form), out = limitedCE(now.limits), sum = Object.values(now.points).reduce((n, x) => n + x, 0), over = ABILITY_IDS.find((a) => (now.points[a] ?? 0) && base(a) + now.points[a] > cap);
            for (const box of form.querySelectorAll('input[name="limit"]')) if (["mod", "slow", "basic"].includes(box.value)) { box.disabled = out.all; if (out.all) box.checked = false; }
            return { blocked: !out.ids.length || sum !== out.asi || !!over, text: over ? t("FeatPick.Over", { ability: abilityName(over), cap }) : t("FeatPick.Shared", { n: sum, max: out.asi }) };
          } });
      },
      build(actor, chosen) {
        const out = limitedCE(chosen.limits ?? []), changes = Object.entries(chosen.points ?? {}).flatMap(([a, n]) => [fxChange(`system.abilities.${a}.value`, FX_ADD, n), fxChange(`system.abilities.${a}.max`, FX_UP, characterLevel(actor) >= 6 ? 26 : 24)]);
        if (out.hp) changes.push(fxChange("system.attributes.hp.bonuses.level", FX_ADD, out.hp));
        const ce = [out.ids.includes("mod") ? `-(${MOD})` : "", out.ids.includes("slow") && chosen.less ? `-${chosen.less}` : ""].filter(Boolean);
        return { changes, ceMax: ce.length ? `0 ${ce.map((x) => `- ${x.slice(1)}`).join(" ")}` : 0, blocks: out.all ? "all" : out.ids.includes("basic") ? "basic" : null, says: out.ids.map((id) => t(`FeatPick.CE.${id}`)) };
      }
    },
    limitedBody: {
      ask(actor, item, had) {
        const lost = had.lost ?? {}, base = (a) => (Number(actor.system.abilities?.[a]?.value) || 10) + (Number(lost[a]) || 0), conMod = Number(actor.system.abilities?.con?.mod) || 0;
        const read = (form) => { const on = marked(form, "limit"); return { con: on.includes("con"), still: on.includes("still"), frail: on.includes("frail"), limbs: num(form, "limbs"), lost: Object.fromEntries(BODY_IDS.map((a) => [a, num(form, `lost-${a}`)]).filter(([, n]) => n)) }; };
        return askInk({ title: item.name, width: 560, action: t("FeatPick.Take"), cancel: t("Common.Cancel"), read,
          content: inkGroup(t("FeatPick.Limits"), [["con", `+${Math.max(0, conMod)}`], ["still", "+8"], ["frail", "+12"]].map(([id, figure]) => inkCard({ name: "limit", value: id, label: t(`FeatPick.Body.${id}`), figure, checked: !!had[id] })).join("") + step("limbs", t("FeatPick.Body.limbs"), had.limbs ?? 0, 4), { wide: true })
            + inkGroup(t("FeatPick.Lost"), BODY_IDS.map((a) => step(`lost-${a}`, abilityName(a), lost[a] ?? 0, Math.min(6, Math.max(0, base(a) - 4)))).join(""), { wide: true }),
          check: (form) => { const out = limitedBody(read(form), conMod); return { blocked: !out.rows, text: out.rows ? t("FeatPick.BodyGives", out) : t("FeatPick.One") }; } });
      },
      build(actor, chosen) {
        const con = Number(actor.system.abilities?.con?.mod) || 0, out = limitedBody(chosen, con), changes = Object.entries(chosen.lost ?? {}).map(([a, n]) => fxChange(`system.abilities.${a}.value`, FX_ADD, -n));
        if (chosen.con) changes.push(fxChange("system.attributes.hp.bonuses.level", FX_ADD, "- max(0, @abilities.con.mod)"));
        if (chosen.still) changes.push(fxChange("system.attributes.movement.walk", FX_OVER, 0));
        if (chosen.frail) for (const type of Object.keys(CONFIG.DND5E?.damageTypes ?? {})) if (type !== "psychic") changes.push(fxChange("system.traits.dv.value", FX_ADD, type));
        for (const key of ["spell.dc", "msak.attack", "rsak.attack"]) changes.push(fxChange(`system.bonuses.${key}`, FX_ADD, `+${out.rows}`));
        const flat = out.ce - (chosen.con ? Math.max(0, con) : 0);
        return { changes, ceMax: [flat || "", chosen.con ? "max(0, @abilities.con.mod)" : ""].filter(Boolean).join(" + ") || 0, blocks: null, says: [t("FeatPick.BodyGives", out)] };
      }
    },
    womb: {
      ask(actor, item, had) {
        const level = characterLevel(actor), states = [["0", t("FeatPick.No")], ["1", t("FeatPick.Constraint")], ["2", t("FeatPick.Reborn")]], rows = had.rows ?? {};
        const read = (form) => ({ rows: Object.fromEntries(Object.keys(WOMB).map((id) => [id, Number(marked(form, id)[0]) || 0]).filter(([, n]) => n)), hp: Math.max(1, num(form, "hp")), feet: Math.max(1, num(form, "feet")) });
        return askInk({ title: item.name, width: 640, action: t("FeatPick.Take"), cancel: t("Common.Cancel"), read,
          content: inkGroup(t("FeatPick.WombTitle"), inkTable(t("FeatPick.Constraint"), states, Object.keys(WOMB).map((id) => ({ key: id, label: t(`FeatPick.Womb.${id}`), note: t(`FeatPick.WombNote.${id}`), state: rows[id] ?? 0 }))), { wide: true })
            + inkGroup(t("FeatPick.WombSteps"), step("hp", t("FeatPick.WombHp"), had.hp ?? 1, 3, { min: 1 }) + step("feet", t("FeatPick.WombFeet"), had.feet ?? 1, 2, { min: 1 }), { wide: true }),
          // «A DM can change the level prerequisite»: only the GM can go under it.
          check: (form) => { const now = read(form).rows, early = Object.entries(now).find(([id, n]) => n === 2 && WOMB[id] && level < WOMB[id]); return { blocked: !!early && !game.user.isGM, text: early ? t(game.user.isGM ? "FeatPick.EarlyGM" : "FeatPick.Early", { name: t(`FeatPick.Womb.${early[0]}`), n: WOMB[early[0]] }) : t("FeatPick.WombCount", { n: Object.keys(now).length }) }; } });
      },
      build(actor, chosen, item) {
        const rows = chosen.rows ?? {}, level = characterLevel(actor), had = flags(item).chosen?.walk, walk = had ?? (Number(actor.system.attributes?.movement?.walk) || 30);
        const changes = Object.entries(rows).flatMap(([id, n]) => wombChanges(id, n === 2, { n: id === "body" ? chosen.hp : id === "slow" ? chosen.feet : 1, level, walk }));
        return { changes, ceMax: rows.ce === 1 ? `0 - ${MOD}` : rows.ce === 2 ? MOD : 0, blocks: rows.affinity === 1 ? "affinity" : null, keep: { walk }, gives: rows.affinity === 2 ? "Increased Affinity" : null,
          says: Object.entries(rows).map(([id, n]) => `${t(`FeatPick.Womb.${id}`)}: ${t(n === 2 ? "FeatPick.Reborn" : "FeatPick.Constraint")}`) };
      }
    },
    languages: {
      ask(actor, item, had) {
        const rows = [], walk = (list) => { for (const [key, x] of Object.entries(list ?? {})) { if (x?.children) walk(x.children); if (x?.selectable !== false) rows.push([key, game.i18n.localize(typeof x === "string" ? x : x?.label ?? key)]); } };
        walk(CONFIG.DND5E?.languages);
        const mine = new Set([...(actor.system.traits?.languages?.value ?? [])].filter((x) => !(had.languages ?? []).includes(x))), open = rows.filter(([key]) => !mine.has(key)).sort((a, b) => a[1].localeCompare(b[1])), picks = (form) => [0, 1, 2].map((i) => form.querySelector(`[name="lang-${i}"]`)?.value).filter(Boolean);
        return askInk({ title: item.name, width: 460, action: t("FeatPick.Learn"), icon: "fas fa-language", cancel: t("Common.Cancel"), content: inkGroup(t("FeatPick.Languages"), [0, 1, 2].map((i) => inkPick(`lang-${i}`, t("FeatPick.Language", { n: i + 1 }), [["", "—"], ...open], had.languages?.[i] ?? "")).join(""), { wide: true }),
          check: (form) => { const list = picks(form); return { blocked: new Set(list).size !== 3, text: t("FeatPick.LanguagesLeft", { n: new Set(list).size }) }; }, read: (form) => ({ languages: picks(form) }) });
      },
      build: (_actor, chosen) => ({ changes: chosen.languages.map((key) => fxChange("system.traits.languages.value", FX_ADD, key)), ceMax: 0, blocks: null, says: null })
    }
  };

  /** Writes the choice on the feat: one effect, the change of the CE maximum and what its owner can no longer use. */
  async function settle(actor, item, chosen) {
    const table = TABLES[flags(item).choices.table], out = table.build(actor, chosen, item), old = ownFx(item);
    const data = fxData({ name: item.name, img: item.img, transfer: true, disabled: false, changes: out.changes, flags: { [ID]: { choice: true, technique: null } } });
    await item.update({ [`flags.${ID}.chosen`]: { ...chosen, ...(out.keep ?? {}) }, [`flags.${ID}.ceMaxBonus`]: out.ceMax, [`flags.${ID}.blocks`]: out.blocks });
    if (old.length) await item.deleteEmbeddedDocuments("ActiveEffect", old.map((e) => e.id));
    if (out.changes.length) await item.createEmbeddedDocuments("ActiveEffect", [data]);
    if (out.gives) await d.gives?.(actor, item, out.gives);
    await rescale(actor);
    if (out.says?.length) await chat(actor, `<p><strong>${esc(item.name)}</strong></p><ul>${out.says.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
    return out;
  }
  const OPEN = new Set();
  async function choose(actor, item) {
    const rule = flags(item).choices;
    if (!TABLES[rule?.table] || !item.isOwner || OPEN.has(item.uuid)) return null;
    OPEN.add(item.uuid);
    try { const chosen = await TABLES[rule.table].ask(actor, item, flags(item).chosen ?? {}); return chosen ? await settle(actor, item, chosen) : null; } finally { OPEN.delete(item.uuid); }
  }
  Hooks.on("createItem", quiet("feat choices", (item, options, userId) => { const actor = item?.actor; if (userId === game.user?.id && actor?.type === "character" && flags(item).choices && !flags(item).chosen && !options?.jjk5eSync) return choose(actor, item); }));
  // «At 15th level, this becomes…», «24 (26 at 6th level)»: the effect is built again when the level changes.
  const again = quiet("feat choices", async (actor) => { for (const item of [...actor.items]) if (flags(item).choices && flags(item).chosen && ["womb", "limitedCE", "limitedBody"].includes(flags(item).choices.table)) { const out = TABLES[flags(item).choices.table].build(actor, flags(item).chosen, item), e = ownFx(item)[0], want = JSON.stringify(out.changes.map((c) => [c.key, c.value])), now = JSON.stringify(d.changesOf(e).map((c) => [c.key, String(c.value)])); if (e && want !== now) await settle(actor, item, flags(item).chosen); } });
  Hooks.on("updateItem", (item, changes, _options, userId) => { if (userId === game.user?.id && item?.type === "class" && item.actor?.isOwner && changes?.system?.levels !== undefined) return again(item.actor); });

  /* ---- what its owner can no longer use ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), item = activity?.item, by = [...(actor?.items ?? [])].find((i) => flags(i).blocks);
    if (!by || !item || item.id === by.id) return;
    const what = flags(by).blocks, name = baseName(item);
    const stops = what === "basic" ? ["Cursed Strike", "Cursesight"].includes(name) : what === "affinity" ? name === "Cursed Energy Affinity" : what === "all" && activityCost(activity, actor) > 0;
    if (!stops) return;
    ui.notifications.warn(t("FeatPick.Blocked", { name: item.name, by: by.name }));
    return false;
  }, { priority: 94, label: "feat limits" });

  /* ---- numbers that a feat gives and nobody has to look up ---- */
  const TELLS = {
    cipher: (actor) => t("FeatTell.Cipher", { dc: (Number(actor.system.abilities?.int?.value) || 10) + (Number(actor.system.attributes?.prof) || 0) }),
    tools: (actor) => `${t("FeatTell.Tools")}</p><ul>${toolGrades(characterLevel(actor)).map((g) => `<li>${t("FeatTell.Tool", { grade: esc(d.gradeLabel(g.grade)), hours: g.hours, days: g.days })}</li>`).join("")}</ul><p>${t("FeatTell.ToolWait")}`,
    station: (actor) => t(`FeatTell.Station.${stationReach(characterLevel(actor))}`),
    sun() {
      const calendar = game.time?.calendar, now = game.time?.components, hours = Number(calendar?.days?.hoursPerDay) || 24, hour = now ? now.hour + (now.minute ?? 0) / (Number(calendar?.days?.minutesPerHour) || 60) : null;
      const at = (key) => { try { const x = Number(typeof calendar?.[key] === "function" ? calendar[key](now) : NaN); return Number.isFinite(x) ? x : null; } catch { return null; } }, rise = at("sunrise"), set = at("sunset");
      if (hour === null || rise === null || set === null) return t("FeatTell.NoSun");
      const left = (x) => Math.round(((x - hour + hours) % hours) * 10) / 10;
      return t("FeatTell.Sun", { rise: left(rise), set: left(set) });
    }
  };
  onHook("dnd5e.postUseActivity", quiet("feat choices", async (activity) => {
    const actor = actorOf(activity), item = actor?.items?.get?.(activity?.item?.id) ?? activity?.item, f = flags(item), id = activity?.id;
    if (!id || !actor?.isOwner) return;
    if (f.choices?.activity === id) return choose(actor, item);
    if (f.tells?.[id]) return chat(actor, `<p><strong>${esc(item.name)}</strong>: ${TELLS[f.tells[id]]?.(actor) ?? ""}</p>`);
  }), { priority: 91, label: "feat choices" });

  /* ---- Alert: «You can't be surprised while you are conscious» ---- */
  const alert = (actor, key) => [...(actor?.items ?? [])].some((i) => flags(i).sure?.[key]);
  Hooks.on("preCreateActiveEffect", (effect) => {
    const actor = effect?.parent?.documentName === "Actor" ? effect.parent : null;
    if (!actor || ![...(effect.statuses ?? [])].includes("surprised") || !alert(actor, "surprise") || actor.statuses?.has?.("unconscious")) return;
    ui.notifications.info(t("FeatPick.NoSurprise", { name: actor.name }));
    return false;
  });
  return { choose, settle, unseen: (actor) => alert(actor, "unseen"), tables: TABLES };
}
