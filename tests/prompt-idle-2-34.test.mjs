// 2.34: cases I1–I4 of the Idle Transfiguration brief (target, duplicates, reasons, usable sheet).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "../scripts/jjk5e-transfiguration.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const TRANSFIG = techs.find((d) => d._id === "D6lKzdMZxIzyGlg6");

async function setup(settings = { transfigOffer: false }) {
  const env = createEnv({ settings });
  await env.boot();
  env.game.user.isGM = true;
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 11 }, abilities: { wis: { value: 16 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration", soulDamage: ["PDD97g8ETyVvBxYc"] } } }] });
  return { env, J: env.jjk, caster };
}
// 2.34.2: the manual path needs an Idle kill mark (set as the automatic detection would).
const killed = async (actor, caster) => { await actor.setFlag("jjk5e", "idleKill", { caster: caster.uuid, eventId: `msg:${actor.id}` }); return actor; };
const victim = (env, hp = 0, extra = {}) => env.addActor({ type: "npc", name: "Thug", system: { details: { type: { value: "humanoid" } },
  abilities: { str: { value: 12 }, dex: { value: 14 }, con: { value: 13 }, int: { value: 12 }, wis: { value: 10 }, cha: { value: 8 } },
  attributes: { hp: { value: hp, max: 40 } } }, ...extra });

test("I1: only the action modality lowers the maximum HP; the +1d6 touch does not", () => {
  assert.deepEqual(TRANSFIG.flags.jjk5e.soulDamage, ["PDD97g8ETyVvBxYc"]);
  const act = TRANSFIG.system.activities.PDD97g8ETyVvBxYc;
  assert.equal(act.damage.onSave, "half");
  assert.equal(TRANSFIG.flags.jjk5e.ceCosts.PDD97g8ETyVvBxYc, 1);
  assert.equal(act.save.dc.calculation, "spellcasting", "8 + prof + CE modifier");
  assert.deepEqual(TRANSFIG.flags.jjk5e.dmgScale.PDD97g8ETyVvBxYc.map(([l]) => l), [1, 3, 6, 11, 18]);
});

test("I1: soul damage of the action lowers max HP 40 → 20 on 20 damage; the touch leaves it", async () => {
  const { env, J, caster } = await setup();
  const item = caster.items.find((i) => i.name === "Transfiguration");
  const target = victim(env, 30);
  const hit = (actId) => ({ originatingMessage: { id: `m-${actId}`, rolls: [{ options: { type: "necrotic" } }],
    getAssociatedActivity: () => ({ id: actId, item, actor: caster }) } });
  const opts = hit("PDD97g8ETyVvBxYc");
  const upd = { "system.attributes.hp.value": 10 };
  env.Hooks.call("dnd5e.preApplyDamage", target, 20, upd, opts);
  await target.update(upd);
  env.Hooks.call("dnd5e.applyDamage", target, 20, opts);
  await env.settle();
  const soul = [...target.effects].find((e) => e.flags?.jjk5e?.kind === "soul");
  assert.equal(soul?.flags.jjk5e.soulDamage, 20);
  assert.equal(soul.flags.jjk5e.lasting, false, "ends on a long rest");
  const other = victim(env, 30);
  const touch = hit("lfxJYOOPOUDoNbaD");
  const u2 = { "system.attributes.hp.value": 25 };
  env.Hooks.call("dnd5e.preApplyDamage", other, 5, u2, touch);
  await other.update(u2);
  env.Hooks.call("dnd5e.applyDamage", other, 5, touch);
  await env.settle();
  assert.equal([...other.effects].some((e) => e.flags?.jjk5e?.kind === "soul"), false);
});

test("I2: the caster's own token never counts as the target of the manual path", async () => {
  const { env, J, caster } = await setup();
  const npc = victim(env, 0);
  const targets = new Set([{ actor: caster }, { actor: npc }]);
  assert.deepEqual([...J.transfigManualTargets(caster, targets).map((a) => a.name)], ["Thug"]);
  assert.equal(J.transfigManualTargets(caster, new Set([{ actor: caster }])).length, 0, "only self → ask for a target");
});

test("I2: 32 → 33/33, one copy for repeated reports, the twin unlinked token untouched", async () => {
  const { env, J, caster } = await setup();
  for (let i = 0; i < 32; i++) env.addActor({ type: "npc", name: `Old${i}`, flags: { jjk5e: { transfigured: { caster: caster.uuid } } } });
  assert.equal(J.transfigCapOf(caster), 33);
  const npc = await killed(victim(env, 0), caster);
  const twin = victim(env, 8);
  const r1 = await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: npc.uuid });
  const r2 = await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: npc.uuid });
  assert.equal(r1.ok, true);
  assert.equal(r1.reason, "created");
  assert.equal(r2.ok, true, "a repeated report finds the copy");
  assert.equal(r2.reason, "exists");
  assert.equal(J.transfigReserveOf(caster).length, 33);
  assert.equal(twin.getFlag("jjk5e", "transfiguredInto"), undefined);
  const r3 = await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: (await killed(victim(env, 0), caster)).uuid });
  assert.deepEqual([r3.ok, r3.reason, r3.cap], [false, "full", 33]);
});

test("I2: a creation cut after the actor was made is completed by the retry, not duplicated", async () => {
  const { env, J, caster } = await setup();
  const npc = victim(env, 0);
  // Copy made, target flag never written (the GM reloaded in between).
  env.addActor({ type: "npc", name: "Transfigured: Thug", flags: { jjk5e: { transfigured: { caster: caster.uuid, target: npc.uuid, eventId: "msg:old" } } } });
  const r = await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: npc.uuid });
  assert.deepEqual([r.ok, r.reason], [true, "exists"]);
  assert.ok(npc.getFlag("jjk5e", "transfiguredInto"), "flag completed");
  assert.equal(J.transfigReserveOf(caster).length, 1);
});

test("I3: construct, standing creature, no technique and permission give distinct reasons", async () => {
  const { env, J, caster } = await setup();
  const golem = env.addActor({ type: "npc", name: "Golem", system: { details: { type: { value: "construct" } }, attributes: { hp: { value: 0, max: 30 } } } });
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: golem.uuid })).reason, "construct");
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: victim(env, 5).uuid })).reason, "notDown");
  const stranger = env.addActor({ type: "character", name: "Nobara" });
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: stranger.uuid, targetUuid: victim(env, 0).uuid })).reason, "noTechnique");
  const msg = { action: "transfigureTarget", payload: { actorUuid: caster.uuid, targetUuid: victim(env, 0).uuid } };
  caster.testUserPermission = () => false;
  const res = await J.handleTechQuery(msg, { user: { id: "p", active: true } });
  assert.equal(res.reason, "permission");
  // Every reason has a message, in both languages.
  for (const lang of ["en", "es"]) {
    const L = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E.Transfig;
    for (const k of ["permission", "noTechnique", "busy", "offered", "notDown", "notNpc", "already", "self", "none"]) assert.ok(L.Why[k], `${lang} Why.${k}`);
    assert.doesNotMatch(L.NoneMade, /DJ|GM/);
  }
});

test("I3: a foreign necrotic source and a creature already at 0 queue nothing", async () => {
  const { J, caster } = await setup();
  const shrine = { flags: { jjk5e: { technique: "Shrine" } } };
  const target = { uuid: "Actor.t", type: "npc", system: { attributes: { hp: { value: 6 } }, details: { type: { value: "beast" } } }, flags: {} };
  const o1 = { originatingMessage: { id: "a", rolls: [{ options: { type: "necrotic" } }], getAssociatedActivity: () => ({ item: shrine, actor: caster }) } };
  J.captureTransfiguration(target, 6, { "system.attributes.hp.value": 0 }, o1);
  assert.equal(J.pendingTransfig.get(o1), undefined);
  const item = caster.items.find((i) => i.name === "Transfiguration");
  const down = { ...target, system: { ...target.system, attributes: { hp: { value: 0 } } } };
  const o2 = { originatingMessage: { id: "b", rolls: [{ options: { type: "necrotic" } }], getAssociatedActivity: () => ({ item, actor: caster }) } };
  J.captureTransfiguration(down, 3, { "system.attributes.hp.value": 0 }, o2);
  assert.equal(J.pendingTransfig.get(o2), undefined);
});

test("I4: 18 spare points split +10/+4/+4 give 22/18/17, mental 4/4/4 and AC 14", async () => {
  const src = { name: "Thug", type: "npc", system: { abilities: { str: { value: 12 }, dex: { value: 14 }, con: { value: 13 },
    int: { value: 12 }, wis: { value: 10 }, cha: { value: 8 } }, attributes: { hp: { value: 0, max: 40 } }, details: { type: { value: "humanoid" } } } };
  const d = T.transfiguredActorData(src, { caster: "Actor.c", eventId: "e", target: "Actor.v" });
  const tr = d.flags.jjk5e.transfigured;
  assert.equal(tr.spare, 18);
  assert.deepEqual(tr.base, { str: 12, con: 13, dex: 14 });
  assert.equal(tr.target, "Actor.v");
  assert.deepEqual([d.system.abilities.int.value, d.system.abilities.wis.value, d.system.abilities.cha.value], [4, 4, 4]);
  const r = T.transfigRedistribute(tr.base, tr.spare, { str: 10, dex: 4, con: 4 });
  assert.deepEqual(r.scores, { str: 22, dex: 18, con: 17 });
  assert.equal(r.ac, 14);
  assert.equal(T.transfigRedistribute(tr.base, 18, { str: 10, dex: 4, con: 3 }), null, "must add up");
  assert.equal(T.transfigRedistribute(tr.base, 18, { str: 20, dex: -2, con: 0 }), null, "no negatives");
  assert.equal(d.items.find((i) => i.flags?.jjk5e?.transfiguredStrike).system.damage.base.denomination, 6);
});

test("I4: the owner splits the points from the reserve; AC follows Dex", async () => {
  const { env, J, caster } = await setup();
  const npc = await killed(victim(env, 0), caster);
  await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: npc.uuid });
  const copy = [...env.game.actors].find((a) => a.flags?.jjk5e?.transfigured?.target === npc.uuid);
  env.prompts.push({ str: 10, dex: 4, con: 4 });
  assert.equal(await J.transfigSplitDialog(copy), true);
  assert.deepEqual([copy.system.abilities.str.value, copy.system.abilities.dex.value, copy.system.abilities.con.value], [22, 18, 17]);
  assert.equal(copy.system.attributes.ac.flat, 14);
  assert.equal(J.transfigReserveOf(caster)[0].spare, 18);
});

test("reserve and panel agree: a creature filed under the caster's world id still counts", async () => {
  const { env, J, caster } = await setup();
  env.addActor({ type: "npc", name: "A", flags: { jjk5e: { transfigured: { caster: `Actor.${caster.id}` } } } });
  env.addActor({ type: "npc", name: "B", flags: { jjk5e: { transfigured: { caster: caster.uuid } } } });
  assert.equal(J.transfigReserveOf(caster).length, 2);
});

test("storage activity targets nobody, so Midi-QOL does not target the caster", () => {
  const st = TRANSFIG.system.activities.TransfigStore001;
  assert.equal(st.target.affects.type, "");
  assert.notEqual(st.range.units, "self");
  assert.equal(TRANSFIG.system.range.units, "touch", "the spells list shows Touch, not Self");
});

test("M1: fusing 3 of 5 leaves 2 and adds 1d8 (5d8); fusing 1 is refused before paying", async () => {
  const { env, J, caster } = await setup();
  for (let i = 0; i < 5; i++) env.addActor({ type: "npc", name: `S${i}`, flags: { jjk5e: { transfigured: { caster: caster.uuid } } } });
  let uses = 0;
  const act = { id: "Qa1Z5K8PGagni1yp", actor: caster, item: { actor: caster, flags: {} }, use: async () => { uses++; } };
  env.prompts.push(1);
  assert.equal(J.soulFusionReady(caster, act), false);
  await env.settle();
  assert.equal(uses, 0, "1 creature refused");
  env.prompts.push(3);
  assert.equal(J.soulFusionReady(caster, act), false);
  await env.settle();
  assert.equal(uses, 1);
  assert.equal(J.soulFusionReady(caster, act), true, "the chosen plan lets the use through");
  assert.equal(await J.spendSoulFusion(caster, act), 3);
  assert.equal(J.transfigReserveOf(caster).length, 2);
  // 2.34.2: 5d8 to split: 3 on the first attack (chosen), the 2 left on the second.
  await caster.setFlag("jjk5e", "soulFusionDamage", { ...caster.getFlag("jjk5e", "soulFusionDamage"), next: 3 });
  const first = { subject: act, rolls: [{ parts: ["4d8"] }] };
  env.Hooks.call("dnd5e.preRollDamageV2", first);
  await env.settle();
  assert.deepEqual([...first.rolls[0].parts], ["3d8"]);
  const second = { subject: act, rolls: [{ parts: ["4d8"] }] };
  env.Hooks.call("dnd5e.preRollDamageV2", second);
  await env.settle();
  assert.deepEqual([...second.rolls[0].parts], ["2d8"]);
  assert.equal(caster.getFlag("jjk5e", "soulFusionDamage"), undefined, "pool spent");
});

test("optional 0 HP rule accepts PCs and NPCs without copying private notes or requiring a kill card", async () => {
  const {env, J, caster} = await setup({transfigAtZero:true,transfigOffer:false});
  for (const type of ["character","npc"]) {
    const target = victim(env,0,{type});
    target.system.details.biography = {value:"private"};
    const r = await J.GM_EXTRA.transfigureTarget({actorUuid:caster.uuid,targetUuid:target.uuid,recovery:true});
    assert.equal(r.ok,true,r.reason);
    const copy = env.game.actors.find(a=>a.flags.jjk5e?.transfigured?.target === target.uuid);
    assert.equal(copy.type,"npc");
    assert.equal(copy.system.details.biography,undefined);
    assert.equal(target.system.attributes.hp.value,0);
    assert.equal(copy.system.attributes.hp.value,40);
  }
  assert.equal((await J.GM_EXTRA.transfigureTarget({actorUuid:caster.uuid,targetUuid:victim(env,1).uuid})).ok,false);
});

test("Reserve prefers explicit targets, deduplicates linked tokens and accepts one controlled victim at 0 HP", async () => {
  const {env, J, caster} = await setup({transfigAtZero:true});
  const pc=victim(env,0,{type:"character"}), npc=victim(env,0), alive=victim(env,4);
  const tokens = (...actors) => actors.map(actor=>({actor}));
  const choose = (marked,selected) => [...J.transfigManualTargets(caster,marked,selected)];
  assert.deepEqual(choose(tokens(caster),tokens(caster,pc)),[pc]);
  assert.deepEqual(choose(tokens(npc,npc),tokens(pc)),[npc]);
  assert.deepEqual(choose(tokens(alive),tokens(pc)),[alive]);
  assert.deepEqual(choose([],tokens(pc,pc)),[pc]);
  assert.deepEqual(choose([],tokens(caster,pc,pc)),[pc]);
  assert.deepEqual(choose([],tokens(pc,pc,npc)),[]);
  assert.deepEqual(choose(tokens(alive),tokens(pc,pc)),[alive]);
  for (const value of [null, "", false, undefined]) {
    const unknown={uuid:pc.uuid,system:{attributes:{hp:{value}}}};
    assert.deepEqual(choose([],tokens(unknown)),[]);
  }
  assert.deepEqual(choose([],tokens(pc,npc)),[]);
  assert.deepEqual(choose([],tokens(alive)),[]);
  assert.deepEqual(choose([],tokens(caster)),[]);
});

test("The reserve exposes its world rule only to the GM and preserves it across player actions",async()=>{
  const {env,J,caster}=await setup({transfigAtZero:false});
  const app=await J.openTransfigReserve(caster);
  const mode=app.constructor.DEFAULT_OPTIONS.actions.zeroRule.bind(app);
  assert.match(await app._renderHTML(),/data-action="zeroRule" data-enable="true"/);
  await mode(null,{dataset:{enable:"true"}});
  assert.equal(env.game.settings.get("jjk5e","transfigAtZero"),true);
  assert.match(await app._renderHTML(),/data-action="zeroRule" data-enable="false"/);
  env.game.user.isGM=false;
  assert.doesNotMatch(await app._renderHTML(),/data-action="zeroRule"/);
  await mode(null,{dataset:{enable:"false"}});
  assert.equal(env.game.settings.get("jjk5e","transfigAtZero"),true);
  env.game.user.isGM=true;
  await mode(null,{dataset:{enable:"false"}});
  assert.equal(env.game.settings.get("jjk5e","transfigAtZero"),false);
  assert.deepEqual(env.errors,[]);
});
