/**
 * JJK5e — connects pushes, pulls, rerolls and difficult terrain to Foundry (3.29). jjk5e.js calls connectTableRules once and
 * hands over its helpers; the rules themselves are pure functions in jjk5e-table-rules.mjs.
 */
import { centredShape, usageSteps, originCardId } from "./jjk5e-base.mjs";
import { forcedFeet, forcedPath, forcedOrder, sameHeight, bodyPoints, impactFormula, rerollFormula, reversionBonus, rerollable, rerollOutcome, rerollLow } from "./jjk5e-table-rules.mjs";

export function connectTableRules(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, onHook, reportError, isActiveGM, midiActive, viaTech, GM_EXTRA, TECH_ACTIONS, characterLevel, baseName, liveWard, tokenDistance, tokenCenter, actorToken, squareFeet, docClass, settle } = d;
  const docOf = (token) => token?.document ?? token;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const flagsOf = (activity) => activity?.item?.flags?.[ID] ?? {};
  const specOf = (activity) => flagsOf(activity).forcedMove?.[activity?.id];
  const originalOf = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id)?.system?.activities?.get?.(activity.id) ?? activity;

  /* ---- pushes and pulls: the user's client reads who failed, the active GM moves the tokens ---- */
  const STEPS = new Map(), CHOICE = new Map(), MOVED = new Set();
  const once = (key) => { if (MOVED.has(key)) return false; MOVED.add(key); if (MOVED.size > 500) MOVED.delete(MOVED.values().next().value); return true; };
  const areaCenter = (activity) => {
    const area = [...(canvas?.scene?.regions ?? []), ...(canvas?.scene?.templates ?? [])].filter((a) => a.flags?.dnd5e?.activity === activity.uuid || a.flags?.dnd5e?.origin === activity.uuid).at(-1);
    const shape = centredShape(area?.shapes?.[0] ?? area, Number(area?.parent?.grid?.size) || 100);
    return Number.isFinite(shape?.x) && Number.isFinite(shape?.y) ? { x: shape.x, y: shape.y } : null;
  };
  const impactContent = (rows) => rows.map((r) => `<p>${r.moved ? t(r.pull ? "Board.Pulled" : "Board.Pushed", { name: esc(r.name), n: r.moved }) : t("Board.NotMoved", { name: esc(r.name) })}${r.hit ? ` ${t("Board.Crash", { n: r.left })}` : ""}</p>${
    r.hit && (r.formula || r.prone) ? `<button type="button" data-jjk5e-crash="${esc(r.uuid)}"><i class="fas fa-explosion"></i> ${t("Board.CrashApply", { what: esc([r.formula, r.prone ? t("Board.Prone") : ""].filter(Boolean).join(" + ")) })}</button>` : ""}`).join("");

  /** A push that only an effect of its user gives; a use that spends the effect says so on the actor. */
  const needed = (actor, spec) => [...(actor?.effects ?? [])].some((e) => liveWard(e) && e.flags?.[ID]?.[spec.needs]) || Date.now() - (Number(actor?.flags?.[ID]?.pushes?.[spec.needs]) || 0) < 60000;
  GM_EXTRA.forcedMove = async ({ actorUuid, activityUuid, results = [], steps = 1, pull = null, center = null, centerSize = 0, key = null }) => {
    if (!isActiveGM() || !setting("forcedMovement")) return false;
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), spec = specOf(activity);
    if (!spec || actor?.uuid !== actorUuid || (spec.needs && !needed(actor, spec)) || (key && !once(key))) return false;
    const source = docOf(actorToken(actor)), scene = source?.parent;
    if (!scene) return false;
    const size = Number(scene.grid?.size) || 100, foot = Number(squareFeet(scene)) || 5, level = characterLevel(actor), gridless = Number(scene.grid?.type) === 0;
    // Repelling Forces: everybody goes away from the one among them with the most cursed energy, who stays.
    const strongest = spec.origin === "strongest" ? (await Promise.all(results.slice(0, 50).map((x) => fromUuid(x.uuid).catch(() => null)))).map(docOf).filter((tk) => tk?.actor).sort((a, b) => d.energyOf(b.actor) - d.energyOf(a.actor))[0] ?? null : null;
    const towards = spec.choose ? pull === true : !!spec.pull, area = spec.origin === "template" ? center : strongest ? tokenCenter(strongest) : null;
    if (["template", "strongest"].includes(spec.origin) && !area) return false;
    const at = area ?? tokenCenter(source), rows = [], updates = [], seen = new Set();
    const rect = scene.dimensions?.sceneRect, unit = (c) => ({ x: c.x / size, y: c.y / size });
    const type = Number(scene.grid?.type) || 0, hex = type >= 2, deck = Number(scene.grid?.distance) || 5;
    // Hexagons have no eight directions: the creature goes straight and lands on the nearest hexagon.
    const snapTo = (w, h) => (c) => { const p = scene.grid?.getSnappedPoint?.({ x: c.x * size, y: c.y * size }, { mode: globalThis.CONST?.GRID_SNAPPING_MODES?.CENTER ?? 1, resolution: 1 }); return p && w <= 1 && h <= 1 ? { x: p.x / size, y: p.y / size } : c; };
    const body = (o) => ({ bottom: Number(o.elevation) || 0, height: deck * Math.max(1, Number(o.depth) || Math.max(Number(o.width) || 1, Number(o.height) || 1)) });
    const moving = [];
    for (const { uuid, failed } of results.slice(0, 50)) {
      const found = docOf(await fromUuid(uuid).catch(() => null));
      // Multilevel Tokens draws copies of a token on other floors and only lets the original move.
      const token = scene.tokens.get(found?.flags?.["multilevel-tokens"]?.stoken) ?? found;
      if (!token || token.parent !== scene || token.id === (strongest ?? source).id || seen.has(token.id)) continue;
      seen.add(token.id);
      const c = tokenCenter(token);
      moving.push({ token, failed, distance: Math.hypot(c.x - at.x, c.y - at.y) });
    }
    const placed = new Map();
    for (const { token, failed } of forcedOrder(moving, towards)) {
      const w = Number(token.width) || 1, h = Number(token.height) || 1, from = tokenCenter(token);
      const feet = forcedFeet(spec, { failed: failed !== false, steps: Math.min(30, Math.max(1, Number(steps) || 1)), level, distance: tokenDistance(source.object ?? source, token.object ?? token) });
      if (!(feet > 0)) continue;
      const mine = body(token), others = [...scene.tokens].filter((o) => o.id !== token.id && !o.hidden && sameHeight(mine, body(o)));
      const path = forcedPath({ from: unit(from), origin: unit(at), squares: feet / foot, size: Math.max(w, h), bodies: !!spec.bodies, originSize: area ? Number(centerSize) || 0 : Number(source.width) || 1, pull: towards, gridless: gridless || hex, ...(hex ? { snap: snapTo(w, h) } : {}),
        blocked: (a, b) => {
          const to = { x: b.x * size, y: b.y * size };
          if (rect && (to.x - w * size / 2 < rect.x - 1 || to.y - h * size / 2 < rect.y - 1 || to.x + w * size / 2 > rect.x + rect.width + 1 || to.y + h * size / 2 > rect.y + rect.height + 1)) return true;
          return bodyPoints(w, h).some(([x, y]) => !!token.object?.checkCollision?.({ x: to.x + x * size, y: to.y + y * size }, { origin: { x: (a.x + x) * size, y: (a.y + y) * size }, type: "move", mode: "any" }));
        },
        occupied: (c) => others.some((o) => { const m = placed.get(o.id) ?? tokenCenter(o); return Math.abs(m.x / size - c.x) < (w + (Number(o.width) || 1)) / 2 - 0.01 && Math.abs(m.y / size - c.y) < (h + (Number(o.height) || 1)) / 2 - 0.01; }) });
      if (path.moved) { updates.push({ _id: token.id, x: Math.round(path.x * size - w * size / 2), y: Math.round(path.y * size - h * size / 2) }); placed.set(token.id, { x: path.x * size, y: path.y * size }); }
      const left = Math.round(path.left * foot);
      rows.push({ uuid: token.uuid, name: token.name, moved: Math.round(path.moved * foot), left, hit: path.hit, pull: towards, formula: path.hit ? impactFormula(spec, left, level) : "", prone: path.hit && !!spec.prone });
    }
    if (updates.length) await scene.updateEmbeddedDocuments("Token", updates, { jjk5eForcedMove: true });
    if (rows.length) await chat(actor, `<p><strong>${esc(activity.item.name)}</strong></p>${impactContent(rows)}`, { flags: { [ID]: { crash: Object.fromEntries(rows.filter((r) => r.hit).map((r) => [r.uuid.replaceAll(".", "_"), { formula: r.formula, prone: r.prone }])) } } });
    return rows.length > 0;
  };
  TECH_ACTIONS.add("forcedMove");

  Hooks.on("renderChatMessageHTML", (message, html) => {
    const crash = message.flags?.[ID]?.crash;
    if (crash) for (const button of html?.querySelectorAll?.("[data-jjk5e-crash]") ?? []) {
      const key = button.dataset.jjk5eCrash.replaceAll(".", "_"), row = crash[key];
      button.hidden = !game.user.isGM;
      button.disabled = !row || !!row.done;
      button.addEventListener("click", async (event) => {
        event.preventDefault();
        if (!game.user.isGM || button.disabled) return;
        button.disabled = true;
        try {
          const target = (await fromUuid(button.dataset.jjk5eCrash).catch(() => null))?.actor;
          if (!target) return;
          await message.setFlag(ID, `crash.${key}.done`, true);
          if (row.formula) {
            const roll = await new Roll(row.formula).evaluate();
            await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: target }), flavor: t("Board.CrashRoll", { name: target.name }) });
            await target.applyDamage([{ value: roll.total, type: "bludgeoning" }]);
          }
          if (row.prone) await target.toggleStatusEffect?.("prone", { active: true });
        } catch (err) { reportError("crash", err); }
      });
    }
  });

  onHook("dnd5e.preUseActivity", (activity, usage, _dialog, message) => {
    const spec = specOf(activity), actor = actorOf(activity);
    if (!spec?.choose || usage?.jjkPush || !actor?.isOwner || !setting("forcedMovement")) return;
    (async () => {
      const pull = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, rejectClose: false, content: `<p>${t("Board.Direction")}</p>`,
        buttons: [{ action: "push", label: t("Board.Push"), icon: "fas fa-arrow-up-right-from-square", default: true }, { action: "pull", label: t("Board.Pull"), icon: "fas fa-arrows-to-dot" }] });
      if (pull === "push" || pull === "pull") await originalOf(activity).use({ ...usage, jjkPush: pull }, { configure: false }, message ?? {});
    })().catch((err) => reportError("push", err));
    return false;
  });
  onHook("dnd5e.postUseActivity", (activity, usage) => {
    const item = activity?.item;
    if (!item || !flagsOf(activity).forcedMove) return;
    STEPS.set(`${item.uuid}|${activity.id}`, 1 + (Number(usage?.scaling) || 0));
    if (usage?.jjkPush) CHOICE.set(activity.uuid, usage.jjkPush === "pull");
    // With no save and no attack, whoever is targeted moves.
    const targets = specOf(activity)?.onUse && actorOf(activity)?.isOwner && setting("forcedMovement") ? [...(game.user?.targets ?? [])].map((tk) => ({ uuid: docOf(tk).uuid, failed: true })) : [];
    if (targets.length) Promise.resolve(request(activity, targets, null)).catch((err) => reportError("push", err));
  });
  const request = (activity, results, key, steps = null) => {
    const spec = specOf(activity), item = activity.item, last = STEPS.get(`${item.uuid}|${spec.stepsFrom ?? activity.id}`);
    return viaTech("forcedMove", { actorUuid: actorOf(activity).uuid, activityUuid: originalOf(activity).uuid, results, key, steps: spec.stepsFrom ? last ?? 1 : steps ?? last ?? 1,
      pull: CHOICE.get(activity.uuid) ?? null, center: spec.origin === "template" ? areaCenter(activity) : null });
  };
  Hooks.on("midi-qol.postCheckSaves", (workflow) => {
    const activity = workflow?.activity, spec = specOf(activity);
    if (!spec || spec.onHit || spec.onUse || spec.onTurn || !actorOf(activity)?.isOwner || !setting("forcedMovement")) return;
    const uuids = (set) => [...(set?.documents ?? set ?? [])].map((tk) => docOf(tk)?.uuid).filter(Boolean), failed = uuids(workflow.failedSaves);
    const results = [...failed.map((uuid) => ({ uuid, failed: true })), ...uuids(workflow.saves).filter((uuid) => !failed.includes(uuid)).map((uuid) => ({ uuid, failed: false }))];
    if (results.length) Promise.resolve(request(activity, results, `midi:${workflow.id ?? workflow.uuid}:${workflow.itemCardUuid ?? ""}`)).catch((err) => reportError("push", err));
  });
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    const activity = workflow?.activity, spec = specOf(activity), hits = [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])].map((tk) => docOf(tk)?.uuid).filter(Boolean);
    if (!spec?.onHit || !hits.length || workflow.aborted || (spec.critical && !workflow.isCritical) || !actorOf(activity)?.isOwner || !setting("forcedMovement")) return;
    Promise.resolve(request(activity, hits.map((uuid) => ({ uuid, failed: true })), `hit:${workflow.id ?? workflow.uuid}:${workflow.itemCardUuid ?? ""}`)).catch((err) => reportError("push", err));
  });
  /** Without Midi each creature rolls its own save: the active GM reads the save messages one by one. */
  Hooks.on("createChatMessage", async (message) => {
    if (!isActiveGM() || midiActive() || message?.type !== "save" || !setting("forcedMovement")) return;
    const uuid = message.system?.activity?.uuid, roll = message.rolls?.[0], dc = Number(roll?.options?.target);
    if (!uuid || !Number.isFinite(dc)) return;
    try {
      const activity = await fromUuid(uuid), actor = docClass("ChatMessage").getSpeakerActor?.(message.speaker), token = docOf(actorToken(actor));
      if (!specOf(activity) || specOf(activity).onHit || specOf(activity).onTurn || !token) return;
      const scaling = usageSteps(message);
      await request(activity, [{ uuid: token.uuid, failed: roll.total < dc }], `msg:${originCardId(message) ?? message.id}|${token.uuid}`, scaling === null ? null : 1 + scaling);
    } catch (err) { reportError("push", err); }
  });

  /* ---- rerolls: each creature keeps its last rolls while someone in the world can repeat them ---- */
  const REROLL = { pZKg6UrTUuDaEMX6: "self", V1XYlDRPVyUKryna: "other", lzbo6ZrJFbpS0kof: "self", GyzMO0Gq5npdBKci: "any" }, ENHANCED = "lzbo6ZrJFbpS0kof", WITH_ADVANTAGE = "ueJph2JGyPKrbpjB";
  const canReroll = (actor) => !!actor?.items?.some?.((i) => (["Reversion", "Caesura", "Miraculous Outcome", "Ratio"].includes(baseName(i)) && i.flags?.[ID]?.technique) || i.flags?.[ID]?.omniscient || i.flags?.[ID]?.turnsMiss) || !!d.wantsRolls?.(actor);
  const sceneActors = () => new Set([...(canvas?.scene?.tokens ?? [])].map((tk) => tk.actor).filter(Boolean));
  const roundKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  function remember(actor, type, rolls, extra = {}) {
    const list = [rolls].flat().filter(Boolean);
    if (!actor?.isOwner || !list.length || ![...sceneActors()].some(canReroll)) return;
    const die = list[0].dice?.find?.((x) => x.faces === 20), natural = die?.total ?? null, options = list[0].options ?? {};
    actor.setFlag(ID, `lastRolls.${type}`, { type, formula: list.map((r) => r.formula), types: list.map((r) => r.options?.type ?? null), total: list.reduce((n, r) => n + (Number(r.total) || 0), 0), natural, at: d.atOf?.(list[0]) ?? Date.now(),
      ...(natural === null || type === "damage" ? {} : { d20s: [...(die.results ?? [])].map((r) => Number(r.result)), advantage: !!(options.advantage ?? (options.advantageMode > 0)), disadvantage: !!(options.disadvantage ?? (options.advantageMode < 0)) }), ...extra })
      .catch((err) => reportError("last roll", err));
  }
  const quiet = (fn) => (...args) => { try { fn(...args); } catch (err) { reportError("last roll", err); } };
  Hooks.on("dnd5e.rollAttackV2", quiet((rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity);
    const [roll] = [rolls].flat();
    if (actor) remember(actor, "attack", rolls, { item: activity.item?.name ?? "", activity: activity.id, uuid: activity.uuid, threshold: Number(roll?.options?.criticalSuccess) || 20, crit: !!roll?.isCritical, kind: activity.attack?.type?.value || "melee", weapon: activity.attack?.type?.classification !== "spell", targets: [...(game.user?.targets ?? [])].filter((tk) => tk.actor).map((tk) => ({ actor: tk.actor.uuid, name: tk.name, ac: Number(tk.actor.system?.attributes?.ac?.value) })) });
  }));
  Hooks.on("dnd5e.rollSavingThrow", quiet((rolls, data) => {
    const dc = Number([rolls].flat()[0]?.options?.target);
    if (data?.subject?.documentName === "Actor") remember(data.subject, "save", rolls, { item: String(data.ability ?? "").toUpperCase(), dc: Number.isFinite(dc) && dc > 0 ? dc : null });
  }));
  Hooks.on("dnd5e.rollDamageV2", quiet((rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity);
    if (actor && activity.type !== "heal") remember(actor, "damage", rolls, { item: activity.item?.name ?? "", activity: activity.id, uuid: activity.uuid, each: [rolls].flat().filter(Boolean).map((r) => ({ value: Number(r.total) || 0, type: r.options?.type ?? null })) });
  }));
  const live = (actor, flag) => [...(actor?.effects ?? [])].some((e) => liveWard(e) && e.flags?.[ID]?.[flag]);
  function candidates(actor, mode) {
    const actors = new Map([...sceneActors()].map((a) => [a.uuid, a])), mine = actorToken(actor), rolls = [];
    for (const a of actors.values()) for (const r of Object.values(a.flags?.[ID]?.lastRolls ?? {})) rolls.push({ ...r, actor: a.uuid, name: a.name });
    return rerollable(rolls, { mode, user: actor.uuid, now: Date.now(), fixed: (uuid) => live(actors.get(uuid), "certainDefeat"),
      near: (uuid) => { const other = actorToken(actors.get(uuid)); return !!mine && !!other && !docOf(other).hidden && (mode === "any" || tokenDistance(mine, other) <= 30); } });
  }
  async function reroll(activity, actor, mode) {
    const list = candidates(actor, mode).slice(0, 8), item = activity.item;
    if (!list.length) return chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Board.NoRoll")}</p>`);
    let roll = list[0];
    if (list.length > 1) {
      const pick = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: item.name }, position: { width: 420 }, rejectClose: false,
        content: `<div class="jjk-devour"><p>${t("Board.WhichRoll")}</p><div class="jjk-devour-list">${list.map((r, i) => `<label class="jjk-devour-row"><input type="radio" name="roll" value="${i}"${i ? "" : " checked"}><span class="jjk-devour-name">${esc(r.name)} · ${t(`Board.Kind.${r.type}`)}${r.item ? ` (${esc(r.item)})` : ""}</span><span class="jjk-devour-value">${r.total}</span></label>`).join("")}</div></div>`,
        ok: { label: t("Board.Reroll"), callback: (_event, button) => Number(button.form?.querySelector?.('input[name="roll"]:checked')?.value ?? 0) } });
      if (!Number.isInteger(pick)) return chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Board.NoRoll")}</p>`);
      roll = list[pick];
    }
    const advantage = mode !== "any" && !!actor.getFlag(ID, "reversionAdvantage");
    if (advantage) await actor.unsetFlag(ID, "reversionAdvantage");
    // Only the user's own second attempt gets the bonus: not an attacker made to roll again.
    const bonus = mode === "self" && roll.actor === actor.uuid ? reversionBonus(characterLevel(actor)) : 0;
    const made = [];
    for (const formula of [roll.formula].flat()) made.push(await new Roll(rerollFormula(formula, roll.type === "damage" ? {} : { advantage, bonus })).evaluate());
    const total = made.reduce((n, r) => n + (Number(r.total) || 0), 0), natural = made[0].dice?.find?.((x) => x.faces === 20)?.total ?? null;
    const lines = rerollOutcome(roll, total, natural).map((o) => t(`Board.Outcome.${roll.type}.${o.ok ? "yes" : "no"}`, { name: esc(o.name) }));
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Board.Rerolled", { name: esc(roll.name), kind: t(`Board.Kind.${roll.type}`), old: roll.total, total })}${bonus ? ` (+${bonus})` : ""}</p>`, { rolls: made });
    // Armor Class and DC stay with the GM, whose client takes back what the first result did (jjk5e-corrections.mjs).
    if (await settle(item, roll, { total, natural })) return;
    const whisper = [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id);
    if (whisper.length) await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${lines.join(" ") || t("Board.UseNew")}</p><p>${t("Board.Correct")}</p>`, { whisper });
  }
  const enhancedLeft = (actor) => { const used = actor.getFlag(ID, "enhancedReversion"); return (Number(actor.system?.attributes?.prof) || 2) - (used?.key === roundKey() ? Number(used.count) || 0 : 0); };
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id !== ENHANCED || enhancedLeft(actorOf(activity)) > 0) return;
    ui.notifications.warn(t("Board.EnhancedSpent"));
    return false;
  });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!actor?.isOwner || !flagsOf(activity).technique) return;
    if (activity.id === WITH_ADVANTAGE) return actor.setFlag(ID, "reversionAdvantage", true);
    if (activity.id === ENHANCED) {
      const used = actor.getFlag(ID, "enhancedReversion");
      await actor.setFlag(ID, "enhancedReversion", { key: roundKey(), count: 1 + (used?.key === roundKey() ? Number(used.count) || 0 : 0) });
    }
    if (REROLL[activity.id]) await reroll(activity, actor, REROLL[activity.id]);
  });

  /* ---- Certain Defeat and Certain Victory (Prograde) ---- */
  const d20Rolls = (config, actor) => {
    if (!actor) return;
    if (live(actor, "certainDefeat")) config.advantage = false;
    if (live(actor, "certainVictory")) {
      config.disadvantage = false;
      for (const roll of config.rolls ?? []) (roll.options ??= {}).elvenAccuracy = true;
    }
  };
  for (const name of ["Attack", "SavingThrow", "AbilityCheck", "Skill", "Tool"])
    Hooks.on(`dnd5e.preRoll${name}V2`, quiet((config) => { const subject = config?.subject; d20Rolls(config ?? {}, subject?.documentName === "Actor" ? subject : actorOf(subject)); }));

  /* ---- damage dice that repeat their low results: flags.jjk5e.rerollLow = { max, only } ---- */
  Hooks.on("dnd5e.preRollDamageV2", quiet((config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!actor || !Array.isArray(rolls) || activity.type === "heal") return;
    for (const { flags } of actor.items ?? []) {
      const rule = flags?.[ID]?.rerollLow;
      if (!rule) continue;
      const technique = activity.item?.flags?.[ID]?.technique;
      if (rule.only === "feature" ? !technique && activity.item?.type === "weapon" : rule.only === "claws" ? !(technique === "Dark Claw" && baseName(activity.item) === "Claw") : !technique) continue;
      for (const roll of rolls) if (rule.only !== "fire" || [roll.options?.type, ...(roll.options?.types ?? [])].includes("fire")) roll.parts = (roll.parts ?? []).map((p) => rerollLow(p, rule.max));
    }
  }));

  /* ---- the ground that a use makes difficult: flags.jjk5e.terrain = { [activityId]: { single?: true } }; `single`: the new one takes the place of the old one ---- */
  Hooks.on("createRegion", async (region) => {
    const uuid = region?.flags?.dnd5e?.activity ?? region?.flags?.dnd5e?.origin;
    if (!isActiveGM() || typeof uuid !== "string" || !uuid.includes(".Activity.")) return;
    try {
      const activity = await fromUuid(uuid).catch(() => null), rule = activity?.id && activity.item?.flags?.[ID]?.terrain?.[activity.id];
      if (!rule) return;
      if (rule.single) for (const old of [...(region.parent?.regions ?? [])].filter((r) => r.id !== region.id && (r.flags?.dnd5e?.activity ?? r.flags?.dnd5e?.origin) === uuid)) await old.delete();
      if (typeof region.createEmbeddedDocuments === "function" && CONFIG.RegionBehavior?.dataModels?.["dnd5e.difficultTerrain"]) await region.createEmbeddedDocuments("RegionBehavior", [{ type: "dnd5e.difficultTerrain", name: t("Board.Terrain"), system: { magical: true, types: [], ignoredDispositions: [] } }]);
    } catch (err) { reportError("terrain", err); }
  });
  /* ---- a domain whose ground is difficult: flags.jjk5e.domainTerrain = { allies: true } leaves the user's side out ---- */
  Hooks.on("createRegion", async (region) => {
    const owner = region?.flags?.[ID]?.domain;
    if (!owner || !isActiveGM() || typeof region.createEmbeddedDocuments !== "function" || !CONFIG.RegionBehavior?.dataModels?.["dnd5e.difficultTerrain"]) return;
    try {
      const actor = await fromUuid(owner), item = [...(actor?.items ?? [])].find((i) => i.uuid === actor.getFlag(ID, "domainState")?.domainItemUuid), rule = item?.flags?.[ID]?.domainTerrain;
      if (!rule) return;
      const side = Number(docOf(actorToken(actor))?.disposition);
      await region.createEmbeddedDocuments("RegionBehavior", [{ type: "dnd5e.difficultTerrain", name: t("Board.Terrain"), system: { magical: true, types: rule.type ? [rule.type] : [], ignoredDispositions: rule.allies && Number.isFinite(side) ? [side] : [] } }]);
    } catch (err) { reportError("domain terrain", err); }
  });
}
