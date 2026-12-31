/**
 * JJK5e — techniques that used to need a sheet edit: imbued tools, Seance, merged swarms, devoured abilities, ignition (3.28).
 * Moved out of jjk5e.js in 3.30; jjk5e.js calls connectSheetRules once, in the same place, with its helpers. Behaviour is the same.
 */
import { isCopy, MODULE_ID, ceMod, characterLevel, effChanges, hasFeatureNamed, liveWard } from "./jjk5e-base.mjs";
import { onHook } from "./jjk5e-hook-bus.mjs";
import { baseForm, collisionDice, connectedSwarms, devourRefusal, devourableAbilities, fateRounds, ignitedDice, ignitionRanOut, imbuedToolChanges, mergedSwarm } from "./jjk5e-technique-rules.mjs";

export function connectSheetRules(d) {
  const {
    ui, t, esc, isActiveGM, promptField, reportError, chat, fxData, setTechniqueDuration, updateOutputActivity, applyScaling, tokenDistance, originItem, originActor, pickWeapon, missingPrereqs
  } = d;

  /* ---- 3.28: techniques that asked to edit a sheet (scripts/jjk5e-technique-rules.mjs) ---- */
  const TOOL_IMBUE = "gC0eBQ0A4zsYoz5F", FATE_BIND = "y0xkFff9ta46MTeq", SEANCE_START = "yn7JrUsDc5H8JdGr", SEANCE_SAVE = "JitvMjiNFYyLPFjU",
    SWARM_MERGE = "lDwyWz0voH9ZBfYQ", DEVOUR = "nCXaUY7ZzL3xGLo4", DEVOUR_MORE = "RLvJZSjxqfsF9Swz", REGURGITATE = "Ve8rA5LYWi4pxv0v";
  const originalActivity = (activity) => (activity?.actor ?? activity?.item?.actor)?.items?.get?.(activity.item.id)?.system?.activities?.get?.(activity.id) ?? activity;
  const selectedActors = () => [...(game.user?.targets ?? [])].map((tk) => tk.actor).filter(Boolean);

  /** Guided Control: the bonuses belong to the tool that was imbued, not to every weapon. */
  async function imbueTool(actor, item, ce) {
    const tools = actor.items.filter((i) => (i.type === "weapon" && !i.flags?.[MODULE_ID]?.basicStrike && i.system?.type?.value !== "natural") ||
      (i.type === "equipment" && ["light", "medium", "heavy", "shield"].includes(i.system?.type?.value)));
    const tool = await pickWeapon(item.name, tools);
    if (!tool) return null;
    // A tool imbued again takes the new imbuement; its dice are read without the old one.
    const old = [...tool.effects].filter((e) => e.flags?.[MODULE_ID]?.imbuedTool).map((e) => e.id);
    if (old.length) await tool.deleteEmbeddedDocuments("ActiveEffect", old);
    const changes = imbuedToolChanges(tool.toObject(), { level: characterLevel(actor), ce, combat: hasFeatureNamed(actor, "Combat Tool Improvement") });
    const [effect] = await tool.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${t("Tech.ImbuedTool")} (${ce} CE)`, img: item.img, type: "enchantment", origin: item.uuid,
      transfer: false, duration: { seconds: 3600 * ce }, flags: { [MODULE_ID]: { imbuedTool: ce, technique: "Tool Manipulation" } }, changes: changes.map((c) => ({ ...c, priority: 20 })) })]);
    return effect ?? null;
  }

  /** Seance: the save against the dead uses the dead's own proficiency and Charisma. */
  async function askSeanceDC(actor, item) {
    const dead = selectedActors().find((a) => a !== actor), s = dead?.system;
    const known = s ? 8 + (Number(s.attributes?.prof) || 0) + (Number(s.abilities?.cha?.mod) || 0) : "";
    const dc = await promptField(item.name, `<p>${t(dead ? "Tech.SeanceKnown" : "Tech.SeanceAsk", { name: esc(dead?.name ?? "") })}</p><input type="number" name="dc" min="1" max="40" step="1" value="${known}">`, "dc", true);
    if (Number.isInteger(dc) && dc > 0) await actor.setFlag(MODULE_ID, "seanceDC", dc);
    // Maximum: Black Seance gives the dead's hit points.
    const hp = Math.floor(Number(s?.attributes?.hp?.max) || 0);
    if (hp > 0) await actor.setFlag(MODULE_ID, "seanceHP", hp);
    else if (actor.getFlag(MODULE_ID, "seanceHP")) await actor.unsetFlag(MODULE_ID, "seanceHP");
  }

  /** Almighty Swarm: one token keeps the joined swarm; the others stay hidden, so they still count towards the limit. */
  async function mergeSwarms(actor) {
    const mine = (canvas?.scene?.tokens ? [...canvas.scene.tokens] : []).filter((tk) => tk.flags?.[MODULE_ID]?.summon?.summonerUuid === actor.uuid &&
      tk.flags[MODULE_ID].summon.activityId === "gPedh4LMUYgWqxzh" && !tk.hidden && !tk.flags[MODULE_ID].mergedSwarm && Number(tk.actor?.system?.attributes?.hp?.value) > 0);
    const chosen = new Set([...(game.user?.targets ?? [])].map((tk) => tk.document?.id ?? tk.id));
    const group = connectedSwarms([...mine].sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id))), (a, b) => tokenDistance(a.object ?? a, b.object ?? b));
    const plan = mergedSwarm(group.map((tk) => ({ hp: tk.actor.system.attributes.hp.value, max: tk.actor.system.attributes.hp.max, size: tk.actor.system.traits?.size })));
    if (!plan) { ui.notifications.warn(t("Tech.SwarmNear")); return null; }
    const [first, ...others] = group, body = first.actor;
    const bites = body.items.filter((i) => i.type === "weapon" && Number(i.system?.damage?.base?.number) > 0)
      .map((i) => ({ _id: i.id, "system.damage.base.number": i.system.damage.base.number * plan.count }));
    await body.update({ "system.attributes.hp.max": plan.max, "system.attributes.hp.value": plan.hp, "system.traits.size": plan.size });
    if (bites.length) await body.updateEmbeddedDocuments("Item", bites);
    await first.update({ name: "Vermin Swarm", width: plan.width, height: plan.width, [`flags.${MODULE_ID}.mergedSwarm`]: { parts: others.map((tk) => tk.id) } });
    for (const tk of others) await tk.update({ hidden: true, [`flags.${MODULE_ID}.mergedSwarm`]: { into: first.id } });
    await chat(actor, `<p>${t("Tech.SwarmMerged", { n: plan.count, hp: plan.hp })}</p>`);
    return plan;
  }
  Hooks.on("deleteToken", (token) => {
    if (isCopy(token)) return;
    const parts = token.flags?.[MODULE_ID]?.mergedSwarm?.parts, scene = token.parent;
    const ids = isActiveGM() && Array.isArray(parts) ? parts.filter((id) => scene?.tokens?.get?.(id)) : [];
    if (ids.length) scene.deleteEmbeddedDocuments("Token", ids).catch((err) => reportError("vermin swarm", err));
  });

  /* Voracity: choose what to take from the corpse before paying. */
  const DEVOUR_PENDING = new Set();
  const devoured = (actor) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && e.flags?.[MODULE_ID]?.devoured).map((e) => ({ id: e.id, ...e.flags[MODULE_ID].devoured }));
  const DEVOUR_GROUPS = ["technique", "feature", "attack", "movement", "sense", "resistance", "immunity", "condition", "statistic"];
  function devourLabel(key, kind) {
    const D = CONFIG.DND5E ?? {};
    if (kind === "movement") return t(`Tech.Move.${key}`);
    if (kind === "statistic") return t("Tech.AC");
    const entry = { sense: D.senses, damage: D.damageTypes, condition: D.conditionTypes, ability: D.abilities }[kind]?.[key];
    return game.i18n.localize(String((typeof entry === "string" ? entry : entry?.label ?? entry?.name) ?? key));
  }
  function devourContent(options, { source, held, limit }) {
    const groups = DEVOUR_GROUPS.map((group) => [group, options.filter((o) => o.group === group)]).filter(([, list]) => list.length);
    const row = (o) => `<label class="jjk-devour-row"><input type="radio" name="ability" value="${esc(o.key)}"><span class="jjk-devour-name">${esc(o.name)}</span>${o.detail ? `<span class="jjk-devour-value">${esc(o.detail)}</span>` : ""}</label>`;
    return `<div class="jjk-devour"><p class="jjk-devour-head"><strong>${esc(source)}</strong><span>${t("Tech.DevourHeld", { n: held, max: limit })}</span></p>
      <div class="jjk-devour-list">${groups.map(([group, list]) => `<fieldset><legend>${t(`Tech.Group.${group}`)}</legend>${list.map(row).join("")}</fieldset>`).join("")}</div>
      <label class="jjk-devour-row jjk-devour-manual"><input type="radio" name="ability" value="manual"><span class="jjk-devour-name">${t("Tech.DevourManual")}</span></label></div>`;
  }
  async function chooseDevoured(actor, activity, usage, message) {
    const past = activity.id === REGURGITATE, item = activity.item;
    if (DEVOUR_PENDING.has(actor.uuid)) return null;
    DEVOUR_PENDING.add(actor.uuid);
    try {
      let options, source, sourceUuid = null, donor = null;
      if (past) {
        const memory = actor.getFlag(MODULE_ID, "devourMemory") ?? [], active = new Set(devoured(actor).map((d) => d.memory));
        options = memory.filter((m) => !active.has(m.memory)).map((m) => ({ ...m, key: m.memory, detail: m.from }));
        source = t("Tech.DevourPast");
        if (!options.length) { ui.notifications.warn(t("Tech.DevourNoPast")); return null; }
        if (characterLevel(actor) < 6 && active.size >= Math.max(1, ceMod(actor))) { ui.notifications.warn(t("Tech.DevourLimit.total")); return null; }
      } else {
        donor = selectedActors().filter((a) => a !== actor);
        if (donor.length !== 1 || Number(donor[0].system?.attributes?.hp?.value) > 0) { ui.notifications.warn(t("Tech.DevourTarget")); return null; }
        [donor] = donor;
        // Necrophage: «if the creature’s CR equals your level».
        const cr = Number(donor.system?.details?.cr);
        if (item.flags?.[MODULE_ID]?.devours === activity.id && !item.flags[MODULE_ID].devourMinor && Number.isFinite(cr) && cr !== characterLevel(actor)) { ui.notifications.warn(t("Tech.NecrophageCR", { cr, level: characterLevel(actor) })); return null; }
        sourceUuid = donor.uuid; source = donor.name;
        const taken = new Set(devoured(actor).filter((d) => d.source === sourceUuid).map((d) => d.key));
        const eats = hasFeatureNamed(actor, "Cannibalism") && (donor.system?.details?.type?.value ?? "humanoid") === "humanoid";
        options = devourableAbilities(donor, devourLabel, eats ? (x) => (Number(x.flags?.[MODULE_ID]?.level) || 1) <= characterLevel(actor) && !missingPrereqs(actor, x).length : null).filter((o) => !taken.has(o.key));
        const why = devourRefusal(devoured(actor).map((d) => ({ source: d.source })), sourceUuid, { cemod: ceMod(actor), level: characterLevel(actor), minor: item.flags?.[MODULE_ID]?.devourMinor ? Number(actor.system?.attributes?.prof) || 2 : 0 });
        if (why) { ui.notifications.warn(t(`Tech.DevourLimit.${why}`)); return null; }
      }
      const picked = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: item.name }, position: { width: 420 }, rejectClose: false,
        content: devourContent(options, { source, held: devoured(actor).length, limit: Math.max(1, ceMod(actor)) }),
        ok: { label: t(past ? "Tech.Regurgitate" : "Tech.Devour"), callback: (_event, button) => button.form?.querySelector?.('input[name="ability"]:checked')?.value ?? null } });
      if (!picked) return null;
      const option = options.find((o) => o.key === picked);
      if (picked !== "manual" && !option) return null;
      const choice = option ? { key: option.key, group: option.group, name: option.name, changes: option.changes ?? null, memory: option.memory ?? null,
        from: past ? option.from : source, source: past ? option.source : sourceUuid, base: past ? option.base ?? null : donor?.token?.baseActor?.uuid ?? null, data: past ? option.data ?? null : option.item ? (option.group === "technique" ? baseForm : (x) => x)(donor.items.get(option.item)?.toObject() ?? null) : null } : { manual: true, from: source, source: sourceUuid };
      // Gourmand: half the hit points of the creature it came from.
      choice.hp = past ? option?.hp ?? null : Number(donor?.system?.attributes?.hp?.max) || null;
      return await activity.use({ ...usage, jjkDevour: choice }, { configure: false }, message ?? {});
    } finally { DEVOUR_PENDING.delete(actor.uuid); }
  }
  async function applyDevoured(actor, activity, choice) {
    const item = activity.item, rounds = activity.id !== REGURGITATE && !item.flags?.[MODULE_ID]?.devourMinor && characterLevel(actor) >= 6 ? 14400 : 600;
    const memory = choice.memory ?? foundry.utils.randomID(), name = choice.manual ? t("Tech.DevourManualName") : choice.name;
    if (choice.data) {
      const data = foundry.utils.deepClone(choice.data);
      for (const key of ["_id", "folder", "sort", "ownership", "_stats"]) delete data[key];
      foundry.utils.setProperty(data, `flags.${MODULE_ID}.devouredCopy`, memory);
      await actor.createEmbeddedDocuments("Item", [data]);
    }
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${name} (${choice.from})`, img: item.img, origin: item.uuid, duration: { rounds }, changes: (choice.changes ?? []).map((c) => ({ ...c, priority: 20 })),
      flags: { [MODULE_ID]: { technique: "Voracity", devoured: { key: choice.key ?? "manual", source: choice.source, from: choice.from, memory } } } })]);
    if (choice.memory && choice.hp && hasFeatureNamed(actor, "Gourmand")) {
      const hp = actor.system.attributes.hp, temp = Math.min(Math.floor(choice.hp / 2), Math.floor((Number(hp.effectiveMax ?? hp.max) || 0) / 2));
      if (temp > (Number(hp.temp) || 0)) { await actor.update({ "system.attributes.hp.temp": temp }); await chat(actor, `<p>${t("Rule.Gourmand", { n: temp })}</p>`); }
    }
    if (choice.manual || choice.memory) return;
    const past = (actor.getFlag(MODULE_ID, "devourMemory") ?? []).filter((m) => !(m.source === choice.source && m.name === choice.name));
    await actor.setFlag(MODULE_ID, "devourMemory", [...past, { memory, group: choice.group, name: choice.name, from: choice.from, source: choice.source, changes: choice.changes, data: choice.data, hp: choice.hp ?? null, base: choice.base ?? null }].slice(-30));
  }
  onHook("deleteActiveEffect", async (effect, _options, userId) => {
    const memory = effect?.flags?.[MODULE_ID]?.devoured?.memory, actor = effect?.parent;
    if (!memory || userId !== game.user.id || actor?.documentName !== "Actor") return;
    const copies = actor.items.filter((i) => i.flags?.[MODULE_ID]?.devouredCopy === memory).map((i) => i.id);
    if (copies.length) await actor.deleteEmbeddedDocuments("Item", copies);
  });

  const FATE_EXTRA = new Map();
  onHook("dnd5e.preUseActivity", (activity, usage, _dialog, message) => {
    const actor = activity?.actor ?? activity?.item?.actor, technique = activity?.item?.flags?.[MODULE_ID]?.technique;
    const corpse = !!activity?.id && [activity.item?.flags?.[MODULE_ID]?.devours, activity.item?.flags?.[MODULE_ID]?.devourMinor].includes(activity.id);
    if (!actor || (!technique && !corpse)) return;
    if ((corpse || [DEVOUR, DEVOUR_MORE, REGURGITATE].includes(activity.id)) && !usage?.jjkDevour) {
      if (actor.isOwner) chooseDevoured(actor, originalActivity(activity), { ...usage }, message).catch((err) => reportError("voracity", err));
      return false;
    }
    if (activity.id === SEANCE_SAVE && Number(actor.getFlag(MODULE_ID, "seanceDC")) > 0 && activity.updateSource)
      updateOutputActivity(actor, activity, { "save.dc.calculation": "", "save.dc.formula": String(actor.getFlag(MODULE_ID, "seanceDC")) });
    if (activity.id === FATE_BIND) {
      const extra = Number(actor.getFlag(MODULE_ID, "fateExtra")) || 0, item = originalActivity(activity).item;
      FATE_EXTRA.set(item.uuid, extra);
      if (item.isOwner && (Number(item.getFlag(MODULE_ID, "fateExtra")) || 0) !== extra) item.setFlag(MODULE_ID, "fateExtra", extra).catch((err) => reportError("fate", err));
    }
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const item = activity?.item, actor = activity?.actor ?? item?.actor, steps = 1 + (Number(usage?.scaling) || 0);
    if (!(item?.flags?.[MODULE_ID]?.technique || item?.flags?.[MODULE_ID]?.devours) || !actor?.isOwner) return;
    if (activity.id === TOOL_IMBUE) await imbueTool(actor, item, steps);
    else if (activity.id === SEANCE_START && !usage?.jjkSeance) await askSeanceDC(actor, item);
    else if (activity.id === SWARM_MERGE) await mergeSwarms(actor);
    else if (usage?.jjkDevour) await applyDevoured(actor, activity, usage.jjkDevour);
    else if (item.flags[MODULE_ID].fateExtend === activity.id) await actor.setFlag(MODULE_ID, "fateExtra", steps);
    else if (activity.id === FATE_BIND && actor.getFlag(MODULE_ID, "fateExtra")) await actor.unsetFlag(MODULE_ID, "fateExtra");
  });
  Hooks.on("preCreateActiveEffect", (effect) => {
    const flags = effect.flags?.[MODULE_ID];
    if (effect.parent?.documentName !== "Actor" || !flags) return;
    if (flags.fate) {
      const item = originItem(effect), caster = item?.actor;
      const extra = Number(FATE_EXTRA.get(item?.uuid) ?? item?.getFlag?.(MODULE_ID, "fateExtra")) || 0;
      // Without extra cursed energy the base duration stands (one minute, one hour from level 11).
      if (extra > 0 && caster && hasFeatureNamed(caster, "Strong Destiny")) setTechniqueDuration(effect, 6 * fateRounds(characterLevel(caster), extra), "seconds");
    }
    if (flags.ignited) effect.updateSource({ [`flags.${MODULE_ID}.ignited`]: { time: Number(game.time?.worldTime) || 0, combat: game.combat?.started ? game.combat.id : null, round: game.combat?.round ?? 0 } });
  });
  /** Pain Killer stops the damage over time the creature already has. */
  onHook("createActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!effect?.flags?.[MODULE_ID]?.stopsDamageOverTime || !isActiveGM() || actor?.documentName !== "Actor") return;
    const ids = [...actor.effects].filter((e) => e.id !== effect.id && effChanges(e).some((c) => c.key === "flags.midi-qol.OverTime" && /damageRoll\s*=/.test(String(c.value)))).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent, flags = effect?.flags?.[MODULE_ID];
    if (!flags || !isActiveGM() || actor?.documentName !== "Actor") return;
    // Leg Aegis, Pain Killer: what is left of their temporary hit points ends with them.
    if (flags.endsTempHP && Number(actor.system?.attributes?.hp?.temp) > 0) await actor.update({ "system.attributes.hp.temp": 0 });
    const now = { time: Number(game.time?.worldTime) || 0, combat: game.combat?.id ?? null, round: game.combat?.round ?? 0 };
    if (!flags.ignited || !(effect.duration?.expired === true || ignitionRanOut(flags.ignited, now))) return;
    const caster = originActor(effect), loss = Math.max(0, caster ? ceMod(caster) : 0);
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: "Extinguished", img: effect.img, origin: effect.origin, duration: { rounds: 10 }, description: `<p>${t("Tech.IgnitionAfter")}</p>`,
      flags: { [MODULE_ID]: { technique: "Technique Extermination", noCE: true } } }),
    // «They cannot regain cursed energy until the end of their next turn.»
    fxData({ name: t("Finish.NoRegainName"), img: effect.img, origin: effect.origin, duration: { rounds: 1 }, flags: { dae: { specialDuration: ["turnEnd"] }, [MODULE_ID]: { technique: "Technique Extermination", noRegain: true, until: "bearerEnd" } } })]);
    if (loss) { await actor.setFlag(MODULE_ID, "ceMaxLoss", Math.max(loss, Number(actor.getFlag(MODULE_ID, "ceMaxLoss")) || 0)); await applyScaling(actor); }
  });
  onHook("dnd5e.restCompleted", async (actor, result) => {
    if (!actor?.isOwner || !result?.longRest) return;
    if (actor.getFlag(MODULE_ID, "seanceDC")) await actor.unsetFlag(MODULE_ID, "seanceDC");
    if (actor.getFlag(MODULE_ID, "seanceHP")) await actor.unsetFlag(MODULE_ID, "seanceHP");
    if (actor.getFlag(MODULE_ID, "ceMaxLoss")) { await actor.unsetFlag(MODULE_ID, "ceMaxLoss"); await applyScaling(actor); }
  });
  Hooks.on("dnd5e.preRollDamageV2", (config) => {
    const activity = config?.subject, item = activity?.item, actor = activity?.actor ?? item?.actor, rolls = config?.rolls;
    if (!actor || !Array.isArray(rolls) || !rolls.length || activity.type === "heal") return;
    try {
      const flags = item?.flags?.[MODULE_ID] ?? {}, ignited = flags.technique && [...actor.effects].find((e) => liveWard(e) && e.flags?.[MODULE_ID]?.ignited);
      if (ignited) {
        for (const roll of rolls) roll.parts = (roll.parts ?? []).map(ignitedDice);
        // Technique attacks already add the modifier through the effect's bonuses.
        const bonus = activity.type === "attack" && activity.attack?.type?.classification === "spell" ? 0 : ceMod(originActor(ignited) ?? actor);
        if (bonus > 0) (rolls[0].parts ??= []).push(String(bonus));
      }
      if (flags.sizeDie?.includes?.(activity.id)) {
        const [target] = selectedActors();
        if (target) rolls[0].parts = (rolls[0].parts ?? []).map((p) => collisionDice(p, target.system?.traits?.size));
      }
      // Ratio: dnd5e only adds its extra critical dice to melee weapon attacks.
      const extra = Number(actor.flags?.dnd5e?.meleeCriticalDamageDice) || 0;
      if (extra && activity.type === "attack" && hasFeatureNamed(actor, "Critical Focus") && !(activity.attack?.type?.value === "melee" && activity.attack?.type?.classification !== "spell"))
        (rolls[0].options ??= {}).critical = { ...(rolls[0].options.critical ?? {}), bonusDice: (Number(rolls[0].options.critical?.bonusDice) || 0) + extra };
    } catch (err) { reportError("technique damage", err); }
  });

  return { imbueTool, applyDevoured };
}
