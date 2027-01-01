/**
 * JJK5e — choosing a place on the map (3.55): teleports, the way out of a shadow, short moves that cost no movement. jjk5e.js calls
 * connectPlaces once.
 *
 * On an item, flags.jjk5e:
 *   goes  { [activityId]: { feet, who?: "self" | "target", inside?: "area" | "domain", of?: [activityIds], needs?: effect name, level? } }
 *         after that use its user chooses where to appear, within so many feet (a number or a formula; @scaling is what was paid) or inside
 *         the area of one of those activities or its own domain
 *   circles { prepare, use, per: "vow" | "painting" }   places prepared beforehand: `prepare` marks one, `use` takes its creature there; one for each
 *           binding vow, or as many as the paintings of Esoteric Art
 *   endsOnMove { [activityId]: effect name }   that effect of the user ends once it has moved there
 * pick() draws the reach on the canvas and waits for a click; Escape or the right button cancel. Without a canvas it asks for a direction.
 */
import { spaceTaken } from "./jjk5e-feat-wiring.mjs";
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { centredShape, inFeet } from "./jjk5e-base.mjs";

const PLACE_COMPASS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], w: [-1, 0], e: [1, 0], sw: [-1, 1], s: [0, 1], se: [1, 1] };
/** Is a point inside an area of the scene (a Foundry 14 region or a measured template)? Holes count as outside. `square`: pixels of one square. Pure. */
export function insideArea(area, point, pxPerFoot = 1, square = Number(area?.parent?.grid?.size) || 5 * pxPerFoot) {
  const turn = (x, y, deg) => { const a = (-(Number(deg) || 0) * Math.PI) / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
  const inside = (shape) => {
    const s = centredShape(shape, square);
    // As far as its radius from the edge of whoever it starts from.
    if (s.type === "emanation") return s.radius > 0 && Math.hypot(Math.max(0, Math.abs(point.x - s.x) - s.spanX / 2), Math.max(0, Math.abs(point.y - s.y) - s.spanY / 2)) <= s.radius + 1e-6;
    const type = s.type ?? s.t, x = point.x - Number(s.x), y = point.y - Number(s.y), px = (feet) => (Number(feet) || 0) * pxPerFoot, template = !s.type;
    if (type === "circle" || type === "ellipse") {
      const rx = template ? px(s.distance) : Number(s.radiusX ?? s.radius), ry = template ? rx : Number(s.radiusY ?? s.radius), [a, b] = turn(x, y, s.rotation);
      return rx > 0 && ry > 0 && (a / rx) ** 2 + (b / ry) ** 2 <= 1 + 1e-9;
    }
    if (type === "rectangle" || type === "rect") {
      if (template) { const a = (Number(s.direction) || 0) * Math.PI / 180, w = px(s.distance) * Math.cos(a), h = px(s.distance) * Math.sin(a); return x >= Math.min(0, w) && x <= Math.max(0, w) && y >= Math.min(0, h) && y <= Math.max(0, h); }
      const [a, b] = turn(x, y, s.rotation);
      return a >= 0 && a <= Number(s.width) && b >= 0 && b <= Number(s.height);
    }
    if (type === "line" || type === "ray") {
      const [a, b] = turn(x, y, s.rotation ?? s.direction), length = template ? px(s.distance) : Number(s.length), width = template ? px(s.width) : Number(s.width);
      return a >= 0 && a <= length && Math.abs(b) <= width / 2;
    }
    if (type === "cone") {
      const far = template ? px(s.distance) : Number(s.radius ?? s.length), [a, b] = turn(x, y, s.rotation ?? s.direction), half = (Number(s.angle) || 53.13) / 2;
      return Math.hypot(a, b) <= far && Math.abs((Math.atan2(b, a) * 180) / Math.PI) <= half + 1e-9;
    }
    if (type === "polygon") {
      const p = s.points ?? [];
      let odd = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > point.y) !== (p[j + 1] > point.y) && point.x < ((p[j] - p[i]) * (point.y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
      return odd;
    }
    return false;
  };
  const shapes = [...(area?.shapes ?? [area])].filter(Boolean);
  return shapes.some((s) => !s.hole && inside(s)) && !shapes.some((s) => s.hole && inside(s));
}

export function connectPlaces(d) {
  const { MODULE_ID: ID, t, esc, onHook, reportError, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, tokenCenter, squareFeet, ftToPx, actorToken, jjkRollData, getDomain, levelOf } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return null; };
  const sizeOf = (token) => { const size = Number(token.parent?.grid?.size) || 100; return { w: (Number(token.width) || 1) * size, h: (Number(token.height) || 1) * size }; };
  const feetTo = (token, centre) => { const c = tokenCenter(token), path = canvas?.grid?.measurePath?.([c, centre])?.distance; return Number.isFinite(path) ? inFeet(path, token.parent) : (Math.max(Math.abs(centre.x - c.x), Math.abs(centre.y - c.y)) / ftToPx(token.parent, 1)); };
  /** Where a token goes when its centre is asked to be at a point: { x, y, centre }. */
  function landing(token, point) {
    const { w, h } = sizeOf(token), raw = { x: point.x - w / 2, y: point.y - h / 2 }, size = Number(token.parent?.grid?.size) || 100;
    const to = token.getSnappedPosition?.(raw) ?? (Number(token.parent?.grid?.type ?? 1) === 1 ? { x: Math.round(raw.x / size) * size, y: Math.round(raw.y / size) * size } : raw);
    return { x: to.x, y: to.y, centre: { x: to.x + w / 2, y: to.y + h / 2 } };
  }
  /** Why a token cannot go to a place, or null. */
  function problem(token, to, { feet = Infinity, test = null, taken = false } = {}) {
    const scene = token.parent, { w, h } = sizeOf(token), map = scene.dimensions?.sceneRect ?? { x: 0, y: 0, width: Number(scene.dimensions?.width ?? scene.width) || Infinity, height: Number(scene.dimensions?.height ?? scene.height) || Infinity };
    if (to.x < map.x - 1 || to.y < map.y - 1 || to.x + w > map.x + map.width + 1 || to.y + h > map.y + map.height + 1) return "Place.Outside";
    if (feetTo(token, to.centre) > feet + 0.01) return "Place.TooFar";
    if (test && !test(to.centre)) return "Place.NotThere";
    return !taken && spaceTaken(scene, token, to.centre, tokenCenter, squareFeet(scene)) ? "Place.Taken" : null;
  }

  /* ---- the choice ---- */
  let open = null;
  const board = () => (canvas?.ready && typeof canvas.canvasCoordinatesFromClient === "function" ? globalThis.document?.getElementById?.("board") : null);
  function onCanvas(token, options, label) {
    open?.(null);
    return new Promise((resolve) => {
      const el = board(), page = el.ownerDocument, layer = canvas.controls ?? canvas.interface, graphics = globalThis.PIXI?.Graphics ? layer.addChild(new PIXI.Graphics()) : null;
      let last = null;
      const at = (event) => { const p = canvas.canvasCoordinatesFromClient({ x: event.clientX, y: event.clientY }); return landing(token, p); };
      // The drawing only helps: without it the click still chooses.
      const draw = () => { try { paint(); } catch { /* another version of PIXI */ } };
      const paint = () => {
        if (!graphics) return;
        const c = tokenCenter(token), { w, h } = sizeOf(token), why = last && problem(token, last, options);
        graphics.clear();
        if (Number.isFinite(options.feet)) graphics.lineStyle(3, 0xb8912f, 0.9).drawCircle(c.x, c.y, ftToPx(token.parent, options.feet) + w / 2);
        if (last) graphics.lineStyle(4, why ? 0x9b2d2d : 0x4f8f5b, 1).beginFill(why ? 0x9b2d2d : 0x4f8f5b, 0.25).drawRect(last.x, last.y, w, h).endFill();
      };
      const done = (value) => {
        open = null;
        page.removeEventListener("pointermove", move, true); page.removeEventListener("pointerdown", down, true); page.removeEventListener("keydown", key, true);
        graphics?.destroy();
        note?.remove?.();
        resolve(value);
      };
      const move = (event) => { if (event.target !== el) return; last = at(event); draw(); };
      const down = (event) => {
        // The wheel button still moves the map, and the windows still work.
        if (event.button === 1 || event.target !== el) return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.button !== 0) return done(null);
        const to = at(event), why = problem(token, to, options);
        if (why) return refuse(why, { feet: options.feet });
        done(to);
      };
      const key = (event) => { if (event.key !== "Escape") return; event.preventDefault(); event.stopImmediatePropagation(); done(null); };
      const note = ui.notifications.info(label, { permanent: true });
      // Before the canvas reads them: a click here chooses a place, it does not select or drag a token.
      page.addEventListener("pointermove", move, true); page.addEventListener("pointerdown", down, true); page.addEventListener("keydown", key, true);
      open = done;
      draw();
    });
  }
  async function byCompass(token, options, title) {
    const foot = squareFeet(token.parent), size = Number(token.parent?.grid?.size) || 100, most = Math.min(Number.isFinite(options.feet) ? options.feet : 300, 300), steps = Array.from({ length: Math.max(1, Math.floor(most / foot)) }, (_, i) => (i + 1) * foot).reverse();
    const answer = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog", "jjk-compass"], window: { resizable: true, title }, rejectClose: false,
      content: `<p>${esc(options.label)}</p><label>${t("Limit.Feet")} <select name="feet">${steps.map((n) => `<option value="${n}">${n}</option>`).join("")}</select></label>`,
      buttons: Object.keys(PLACE_COMPASS).map((dir) => ({ action: dir, label: t(`Limit.Compass.${dir}`), icon: `fas fa-arrow-up jjk-dir-${dir}`, callback: (_event, button) => ({ dir, feet: Number(button.form?.querySelector?.('[name="feet"]')?.value) || steps[0] }) })) });
    const [dx, dy] = PLACE_COMPASS[answer?.dir ?? answer] ?? [];
    if (dx === undefined) return null;
    const by = ((Number(answer.feet) || foot) / foot) * size, c = tokenCenter(token), to = landing(token, { x: c.x + dx * by, y: c.y + dy * by }), why = problem(token, to, options);
    return why ? refuse(why, { feet: options.feet }) : to;
  }
  const HANDS = { pick: null };
  /** A free place for a token: { x, y, centre }, or null when nobody chose one. `test(centre)` adds a condition; `taken`: it may be the place of somebody. */
  async function pick(token, { feet = Infinity, test = null, title = "", label = null, taken = false } = {}) {
    const doc = docOf(token);
    if (!doc?.parent) return null;
    const options = { feet, test, taken, label: label ?? t(Number.isFinite(feet) ? "Place.Choose" : "Place.ChooseInside", { name: doc.name, feet }) };
    if (HANDS.pick) return HANDS.pick(doc, options);
    return board() && canvas.scene?.id === doc.parent.id ? onCanvas(doc, options, options.label) : byCompass(doc, options, title);
  }

  /* ---- goes: a use that takes somebody to a place ---- */
  const areasOf = (scene, uuids) => [...(scene?.regions ?? []), ...(scene?.templates ?? [])].filter((a) => uuids.has(a.flags?.dnd5e?.activity) || uuids.has(a.flags?.dnd5e?.origin));
  const ruleOf = (activity) => (activity?.id ? flags(activity.item).goes?.[activity.id] ?? null : null);
  function testOf(actor, item, rule, scene) {
    if (rule.inside === "domain") { const state = getDomain(actor); return (c) => !!state?.open && state.sceneId === scene.id && Math.hypot(c.x - state.x, c.y - state.y) <= ftToPx(scene, state.radius) + 1; }
    if (rule.inside !== "area") return null;
    const uuids = new Set((rule.of ?? []).map((id) => [...(actor.items ?? [])].map((i) => i.system?.activities?.get?.(id)?.uuid).find(Boolean)).filter(Boolean)), list = areasOf(scene, uuids);
    // No area on the map: nothing to check, and nowhere to choose.
    if (!list.length) return null;
    return (c) => list.some((a) => insideArea(a.toObject?.() ?? a, c, ftToPx(scene, 1), Number(scene.grid?.size) || 100));
  }
  const reach = (rule, actor, usage) => { if (rule.feet === undefined) return Infinity; try { return Math.floor(Number(new Roll(String(rule.feet), { ...(actor.getRollData?.() ?? {}), jjk: jjkRollData(actor), scaling: 1 + (Number(usage?.scaling) || 0) }).evaluateSync({ strict: false }).total)); } catch { return 0; } };
  const whoGoes = (rule, actor) => docOf(rule.who === "target" ? [...(game.user?.targets ?? [])].find((tk) => tk.actor?.uuid !== actor.uuid) ?? actorToken(actor) : actorToken(actor));
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = ruleOf(activity), actor = actorOf(activity);
    if (!rule) return;
    if (rule.needs && ![...(actor?.effects ?? [])].some((e) => liveWard(e) && e.name === rule.needs)) { refuse("Place.Needs", { name: rule.needs }); return false; }
    const token = whoGoes(rule, actor), test = token && testOf(actor, activity.item, rule, token.parent);
    if (rule.inside && test && !test(tokenCenter(token))) { refuse("Place.NotInside"); return false; }
  }, { priority: -72, label: "places" });
  GM_EXTRA.placeToken = async ({ actorUuid, activityUuid, tokenUuid, x, y, feet }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), token = await fromUuid(tokenUuid).catch(() => null), rule = ruleOf(activity);
    if (actor?.uuid !== actorUuid || !rule || token?.documentName !== "Token" || ![x, y].every(Number.isFinite)) return false;
    const to = { ...landing(token, { x: x + sizeOf(token).w / 2, y: y + sizeOf(token).h / 2 }) };
    // Only as far as that use allows, whoever asks.
    if (problem(token, to, { feet: Math.min(Number.isFinite(feet) ? feet : Infinity, 10000), test: testOf(actor, activity.item, rule, token.parent) })) return false;
    await token.update({ x: to.x, y: to.y }, { animate: false, teleport: true });
    return true;
  };
  TECH_ACTIONS.add("placeToken");
  async function go(activity, usage) {
    const rule = ruleOf(activity), actor = actorOf(activity);
    if (!rule || !actor?.isOwner || (rule.level && levelOf(actor) < rule.level)) return false;
    const token = whoGoes(rule, actor), scene = token?.parent;
    if (!scene) return false;
    const test = testOf(actor, activity.item, rule, scene);
    if (rule.inside && !test) return false;
    const feet = reach(rule, actor, usage), to = await pick(token, { feet, test, title: activity.item.name });
    if (!to) return false;
    const done = token.isOwner ? !!await token.update({ x: to.x, y: to.y }, { animate: false, teleport: true }) : await viaTech("placeToken", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: token.uuid, x: to.x, y: to.y, feet });
    const ends = done && flags(activity.item).endsOnMove?.[activity.id];
    if (ends) await actor.deleteEmbeddedDocuments("ActiveEffect", [...actor.effects].filter((e) => e.name === ends).map((e) => e.id));
    return done;
  }
  onHook("dnd5e.postUseActivity", async (activity, usage) => { if (ruleOf(activity)) await go(activity, usage); });
  /** Moves tokens that their user does not own (a willing ally), no farther than what was paid. */
  GM_EXTRA.travelTokens = async ({ actorUuid, activityUuid, sceneId, moves, feet }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), scene = game.scenes?.get?.(sceneId), list = [...(moves ?? [])].map((m) => ({ ...m, token: scene?.tokens?.get?.(m._id) }));
    if (actorOf(activity)?.uuid !== actorUuid || flags(activity?.item).technique !== "Limitless" || !list.length || list.length > 2 || !(feet > 0) || list.some((m) => !m.token || ![m.x, m.y].every(Number.isFinite))) return false;
    const first = list[0], to = { x: first.x + sizeOf(first.token).w / 2, y: first.y + sizeOf(first.token).h / 2 };
    if (feetTo(first.token, to) > feet + 0.01) return false;
    await scene.updateEmbeddedDocuments("Token", list.map(({ _id, x, y }) => ({ _id, x, y })), { animate: false, teleport: true });
    return true;
  };
  TECH_ACTIONS.add("travelTokens");

  /* ---- prepared circles ---- */
  const circlesOf = (actor) => [...(actor?.getFlag?.(ID, "circles") ?? [])];
  /** V.6, Cursed Painting: the CE modifier in paintings, twice from 11th level; Diptych: the proficiency bonus more. */
  const mostOf = (actor, rule) => (rule.per === "painting" ? Math.max(0, d.ceMod(actor)) * (levelOf(actor) >= 11 ? 2 : 1) + (Number(actor.system?.attributes?.prof) || 0) : d.vows(actor));
  const circleRule = (activity) => (activity?.id ? flags(activity.item).circles ?? null : null);
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rule = circleRule(activity), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    if (activity.id === rule.prepare) { if (mostOf(actor, rule) < 1) { refuse("Place.NoVow"); return false; } if (!actorToken(actor)) { refuse("Shadow.NoPlace"); return false; } return; }
    if (activity.id !== rule.use || usage?.jjkCircle !== undefined) return;
    const list = circlesOf(actor);
    // Without a circle on record the GM resolves it, as before.
    if (!list.length) return;
    const { workflow: _old, ...rest } = usage ?? {};
    Promise.resolve(list.length === 1 ? 0 : askInk({ title: activity.item.name, action: t("Place.Travel"), icon: "fas fa-circle-dot", cancel: t("Common.Cancel"),
      content: inkGroup(t("Place.Which"), list.map((c, i) => inkCard({ type: "radio", name: "circle", value: i, label: c.name, note: game.scenes?.get?.(c.scene)?.name ?? "", checked: !i })).join("")), read: (form) => Number([...form.querySelectorAll('input[name="circle"]')].find((x) => x.checked)?.value) }))
      .then((i) => (list[i] ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkCircle: i, jjkTravel237: { manual: true } }, { configure: false }, {}) : null)).catch((err) => reportError("circles", err));
    return false;
  }, { priority: -93, label: "prepared circles" });
  GM_EXTRA.circleTravel = async ({ actorUuid, activityUuid, tokenUuid, index }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), rule = circleRule(activity), token = await fromUuid(tokenUuid).catch(() => null), circle = circlesOf(actor)[index], scene = game.scenes?.get?.(circle?.scene);
    if (actor?.uuid !== actorUuid || activity.id !== rule?.use || token?.documentName !== "Token" || !scene) return false;
    const to = landing(token, { x: circle.x, y: circle.y });
    if (scene.id === token.parent.id) { await token.update({ x: to.x, y: to.y }, { animate: false, teleport: true }); return true; }
    // Another map: the token appears there and leaves this one.
    const { _id, ...data } = token.toObject();
    const [made] = await scene.createEmbeddedDocuments("Token", [{ ...data, x: to.x, y: to.y }]);
    if (made) await token.delete();
    return !!made;
  };
  TECH_ACTIONS.add("circleTravel");
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const rule = circleRule(activity), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    if (activity.id === rule.use && usage?.jjkCircle !== undefined) {
      const token = docOf([...(game.user?.targets ?? [])][0] ?? actorToken(actor));
      if (!token || !await viaTech("circleTravel", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: token.uuid, index: usage.jjkCircle })) refuse("Place.NotThere");
    }
    if (activity.id !== rule.prepare) return;
    const token = docOf(actorToken(actor)), at = tokenCenter(token), most = Math.max(1, mostOf(actor, rule)), list = circlesOf(actor), next = { scene: token.parent.id, x: at.x, y: at.y, name: t(rule.per === "painting" ? "Place.Painting" : "Place.Circle", { n: (list.at(-1)?.n ?? 0) + 1 }), n: (list.at(-1)?.n ?? 0) + 1 };
    // «You can only have one circle per binding vow»: the oldest one goes.
    await actor.setFlag(ID, "circles", [...list, next].slice(-most));
    await d.chat(actor, `<p>${t(rule.per === "painting" ? "Place.PreparedPainting" : "Place.Prepared", { name: esc(next.name), scene: esc(token.parent.name), n: Math.min(list.length + 1, most), max: most })}</p>`);
  });

  return { pick, landing, problem, feetTo, areasOf, go, energy: (actor) => d.energy(actor), hands: HANDS, ready: () => !!board() || !!HANDS.pick };
}
