/**
 * JJK5e — creatures that a technique holds in the air (3.49): Antigravity, Zero Gravity and Levitation System move the token to
 * its height, and bring it down, with the fall when the technique has one. jjk5e.js calls connectGravity once.
 *
 * On an effect, flags.jjk5e.lift = { rows: [[level, feet]], fall?: [[level, dice]], base?: "caster" }: the height by the
 * technique level of its origin, the damage of the way down, and whether the height counts from the floor of the caster.
 * `lifted` { from, to, dice, token } is what the module wrote when the effect appeared.
 */
import { feetPerUnit } from "./jjk5e-base.mjs";

/** The last row that a level reaches. Pure. */
export const rowAt = (rows, level) => (rows ?? []).filter(([n]) => level >= n).at(-1)?.[1] ?? null;

export function connectGravity(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, onHook, isActiveGM, actorToken, originActor, levelOf, liveWard } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const tokenOf = (effect) => { const actor = effect.parent; return actor?.documentName === "Actor" ? docOf(actor.token ?? actorToken(actor)) ?? null : null; };
  const others = (actor, effect) => [...(actor?.effects ?? [])].filter((e) => e.id !== effect.id && flags(e).lifted && liveWard(e));
  onHook("createActiveEffect", async (effect) => {
    const rule = flags(effect).lift, token = rule && isActiveGM() && setting("forcedMovement") ? tokenOf(effect) : null, caster = token && originActor(effect);
    if (!caster || flags(effect).lifted) return;
    const level = levelOf(caster) || 1, feet = Number(rowAt(rule.rows, level)) || 0, from = Number(token.elevation) || 0, floor = rule.base === "caster" ? Number(docOf(actorToken(caster))?.elevation) || 0 : from;
    // A second field finds the creature already up: it keeps the floor it left.
    const before = others(effect.parent, effect).map((e) => flags(e).lifted)[0], to = Math.max(from, floor + Math.round(feet / feetPerUnit(token.parent) * 1000) / 1000);
    await effect.setFlag(ID, "lifted", { from: before?.from ?? from, to, dice: rowAt(rule.fall, level), token: token.uuid });
    if (to !== from) await token.update({ elevation: to }, { jjkPush: true, animate: true });
  });
  onHook("deleteActiveEffect", async (effect, options) => {
    const was = flags(effect).lifted, target = effect.parent;
    if (!was || !isActiveGM() || target?.documentName !== "Actor" || others(target, effect).length) return;
    const token = docOf(await fromUuid(was.token).catch(() => null)), now = Number(token?.elevation) || 0;
    if (!token || now <= was.from) return;
    await token.update({ elevation: was.from }, { jjkPush: true, animate: true });
    // Taken back as if it had never been used: nobody falls.
    if (!was.dice || options?.jjkRewind) return;
    // «Fall damage from this technique ignores any type of fall damage reduction or immunity»
    const roll = await new Roll(was.dice).evaluate();
    await target.applyDamage?.([{ value: roll.total, type: "bludgeoning" }], { ignore: true, jjkFall: true });
    await chat(target, `<p>${t("Gravity.Falls", { name: esc(token.name), feet: now - was.from, n: roll.total })}</p>`, { rolls: [roll] });
  });
}
