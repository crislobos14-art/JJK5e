import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";

import { enhanceCharacterCreation } from "../scripts/sealed-ink-creator.mjs";
import { enhanceCombatInteraction } from "../scripts/sealed-ink-combat.mjs";
import { enhanceActorWorkspace, enhanceNativeSpellbook } from "../scripts/sealed-ink-workspace.mjs";
import { renderStatusStrip } from "../scripts/sealed-ink-status.mjs";
// The registration harness evaluates the presentation source in a classic VM.
// Inject the actual imported functions rather than removing their integration.
const source = readFileSync(new URL("../scripts/sealed-ink.mjs", import.meta.url), "utf8")
  .replace(/^import .* from "\.\/sealed-ink-(?:creator|combat|workspace|status)\.mjs";\r?\n/gm, "")
  // Named exports (kept for unit tests) are plain declarations in a classic script.
  .replace(/^export (function|const) /gm, "$1 ");
const main = readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));

function fixture(system = "dnd5e") {
  class CharacterActorSheet {}
  class NPCActorSheet {}
  const hooks = new Map();
  const settings = new Map();
  const registered = [];
  const game = {
    system: { id: system }, i18n: { lang: "es" },
    dnd5e: { applications: { actor: { CharacterActorSheet, NPCActorSheet } } },
    settings: { register: (scope, key, options) => settings.set(key, options) }
  };
  runInNewContext(source, {
    enhanceCharacterCreation, enhanceCombatInteraction, enhanceActorWorkspace, enhanceNativeSpellbook, renderStatusStrip, Hooks: { once: (name, fn) => hooks.set(name, fn) }, game,
    foundry: { applications: { apps: { DocumentSheetConfig: {
      registerSheet: (doc, scope, cls, opts) => registered.push({ scope, cls, opts })
    } } } },
    CONFIG: { Actor: { documentClass: class Actor {} } }, console
  });
  hooks.get("init")();
  return { settings, registered, CharacterActorSheet, NPCActorSheet };
}

test("manifest loads the optional presentation assets", () => {
  assert.ok(manifest.esmodules.includes("scripts/sealed-ink.mjs"));
  assert.ok(manifest.styles.includes("styles/sealed-ink.css"));
});

test("Sealed Ink is default visually, with native sheet registration optional", () => {
  const f = fixture();
  assert.equal(f.settings.get("sheetDesign").default, "sealed");
  assert.equal(f.settings.get("sheetDesign").scope, "client");
  assert.ok(Object.hasOwn(f.settings.get("sheetDesign").choices, "sealed"));
  assert.ok(f.registered[0].cls.prototype instanceof f.CharacterActorSheet);
  assert.ok(f.registered[1].cls.prototype instanceof f.NPCActorSheet);
  assert.ok(f.registered.every(x => x.opts.makeDefault === false));
  assert.equal(Object.keys(f.settings.get("sheetMotion").choices).length, 4);
});

test("unrelated systems are not modified", () => {
  const f = fixture("other");
  assert.equal(f.settings.size, 0);
  assert.equal(f.registered.length, 0);
});

test("the three formerly enabled optional rules require explicit selection", () => {
  const rules = readFileSync(new URL("../scripts/jjk5e-roll-rules.mjs", import.meta.url), "utf8");
  for (const key of ["findCurse", "cursedUponDeath", "objectSoul"]) {
    assert.ok(rules.includes('["' + key + '", false]'));
  }
});

test("negative emotion is not self-awarded by a player or granted after cancel", async () => {
  const body = main.match(/async function negativeEmotion\(actor\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(body);
  let spent = 0, confirmed = false, gm = false;
  const actor = { name: "Test", isOwner: true, system: { attributes: { prof: 4 } } };
  const fn = runInNewContext(body + "\nnegativeEmotion;", {
    requireActor: a => a, game: { i18n: { lang: "es" }, user: { get isGM() { return gm; } } },
    ui: { notifications: { warn() {} } }, findPool: () => ({}),
    poolValue: () => 1, poolMax: () => 10, confirmDialog: async () => confirmed,
    esc: s => s, t: s => s, spendCE: async (a, n) => { spent += n; return true; },
    viaGM: async (action) => { requested.push(action); return false; }
  });
  const requested = [];
  await fn(actor);
  assert.equal(spent, 0);
  assert.deepEqual([...requested], ["negEmotion"], "a player asks the GM instead of awarding it");
  gm = true;
  await fn(actor);
  assert.equal(spent, 0);
  confirmed = true;
  await fn(actor);
  assert.equal(spent, -4);
});

test("universal surfaces use only known D&D5e classes and per-client overrides", () => {
  class CharacterActorSheet {}
  class NPCActorSheet {}
  class AdvancementManager {}
  class AbilityScoreImprovementFlow {}
  class ItemChoiceFlow {}
  class ShortRestDialog {}
  class AttackRollConfigurationDialog {}
  class ItemSheet5e {}
  class AttackSheet {}
  class ActiveEffectSheet5e {}
  class CompendiumBrowser {}
  class ThirdParty {}
  const hooks = new Map(), settings = new Map(), values = new Map(), registered = [];
  const game = {
    system: { id: "dnd5e" }, i18n: { lang: "es" },
    dnd5e: { applications: {
      actor: { CharacterActorSheet, NPCActorSheet, ShortRestDialog },
      advancement: { AdvancementManager, AbilityScoreImprovementFlow, ItemChoiceFlow },
      dice: { AttackRollConfigurationDialog }, item: { ItemSheet5e },
      activity: { AttackSheet }, activeEffect: { ActiveEffectSheet5e }, CompendiumBrowser
    }},
    settings: { register: (ns,k,o) => settings.set(k,o), get: (ns,k) => values.get(k) ?? settings.get(k)?.default }
  };
  const exposed = runInNewContext(source + "\n({categoryOf, selectedDesign, categories,moduleDocument,isJJKChat});", {
    enhanceCharacterCreation, enhanceCombatInteraction, enhanceActorWorkspace, enhanceNativeSpellbook, Hooks: { once: (n,fn) => hooks.set(n,fn) }, game,
    foundry: { applications: { apps: { DocumentSheetConfig: {
      registerSheet: (doc,scope,cls,opts) => registered.push(opts)
    }}}},
    CONFIG: { Actor: { documentClass: class Actor {} } }, console
  });
  hooks.get("init")();
  assert.equal(exposed.selectedDesign("character"), "sealed");
  assert.equal(Object.keys(exposed.categories).length, 8);
  for (const key of Object.keys(exposed.categories)) {
    assert.equal(settings.get("sheetDesign_" + key).default, "inherit");
    assert.equal(settings.get("sheetDesign_" + key).scope, "client");
  }
  assert.ok(registered.every(x => !x.makeDefault));
  values.set("sheetDesign", "sealed");
  assert.equal(exposed.selectedDesign("npc"), "sealed");
  values.set("sheetDesign_npc", "default");
  assert.equal(exposed.selectedDesign("npc"), "default");
  const root = { matches: () => false };
  for (const [app, expected] of [
    [new AdvancementManager, "progression"], [new AbilityScoreImprovementFlow, "progression"],
    [new ItemChoiceFlow, "progression"], [new ShortRestDialog, "combat"],
    [new AttackRollConfigurationDialog, "combat"], [new ItemSheet5e, "editors"],
    [new AttackSheet, "editors"], [new ActiveEffectSheet5e, "editors"],
    [new CompendiumBrowser, "compendium"], [new ThirdParty, null]
  ]) assert.equal(exposed.categoryOf(app, root, null), expected);
  assert.equal(exposed.categoryOf(new ThirdParty, { matches: () => true }, null), "module");
  assert.equal(exposed.categoryOf(new ThirdParty, { matches: () => true }, { type: "npc" }), "module");
  assert.equal(exposed.categoryOf({ object: { documentName: "Macro", pack: "jjk5e.jjk5e-macros" } }, root, null), "compendium");
  assert.equal(exposed.categoryOf({document:{documentName:"JournalEntry",pack:"world.jjk5e-rules"}},root,null),"compendium");
  assert.equal(exposed.categoryOf({document:{documentName:"JournalEntry",pack:"world.other"}},root,null),null);
  assert.equal(exposed.isJJKChat({flags:{jjk5e:{sealedInkChat:true}}},root),true);
  assert.equal(exposed.isJJKChat({flags:{other:{sealedInkChat:true}}},root),false);
});

test("feat browser delegates to existing advancement and guards repeat submissions", () => {
  assert.ok(source.includes("take.click()"));
  assert.ok(main.includes("if (!uuid || busy || !box.isConnected) return;"));
  assert.ok(main.includes("!featFitsTechnique(adv.actor, item) || missingPrereqs(adv.actor, item).length"));
  assert.ok(main.includes('if (!box.closest(".jjk-sealed-surface")) take(ev)'));
  assert.ok(!/\b(?:actor|adv)\.(?:update|apply|reverse|createEmbeddedDocuments)\(/.test(source));
});

test("summon links redraw only for sheets the change can affect", () => {
  const src = readFileSync(new URL("../scripts/sealed-ink.mjs", import.meta.url), "utf8");
  const body = src.match(/function linksAffectedBy\(actor, doc\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(body);
  const fn = runInNewContext(body + "\nlinksAffectedBy;", {});
  const sword = { uuid: "Actor.A.Item.S" };
  const yuji = { uuid: "Actor.A", items: [sword] };
  assert.equal(fn(yuji, { documentName: "Actor", uuid: "Actor.A" }), true);
  assert.equal(fn(yuji, { documentName: "Actor", uuid: "Actor.Z", token: null, getActiveTokens: () => [] }), false, "unrelated actor HP change");
  assert.equal(fn(yuji, { documentName: "Token", actor: { uuid: "Actor.Q" }, flags: { jjk5e: { summonedBy: "Actor.A" } } }), true);
  assert.equal(fn(yuji, { documentName: "Token", actor: { uuid: "Actor.Q", flags: { dnd5e: { summon: { origin: "Actor.A.Item.S" } } } }, flags: {} }), true);
  assert.equal(fn(yuji, { documentName: "Item", parent: { uuid: "Actor.B" } }), false);
  assert.equal(fn(yuji, undefined), true, "canvas change redraws");
});

test("late native registration resolves only D&D5e entries and is idempotent",()=>{
 class NativeCharacter{} class NativeNPC{} class OtherSheet{}
 const hooks=new Map(),registered=[],config={Actor:{documentClass:class Actor{},sheetClasses:{character:{},npc:{}}}};
 const game={system:{id:"dnd5e"},i18n:{lang:"en"},settings:{register(){}}};
 runInNewContext(source,{enhanceCharacterCreation,enhanceCombatInteraction,enhanceActorWorkspace,enhanceNativeSpellbook,Hooks:{once:(key,fn)=>hooks.set(key,fn)},game,
  foundry:{applications:{apps:{DocumentSheetConfig:{registerSheet:(doc,id,cls,opts)=>registered.push({cls,opts})}}}},CONFIG:config,console});
 hooks.get("init")();assert.equal(registered.length,0);
 config.Actor.sheetClasses.character={"other.OtherSheet":{cls:OtherSheet,default:true},"dnd5e.NativeCharacter":{cls:NativeCharacter}};
 hooks.get("setup")();assert.equal(registered.length,1);assert.ok(registered[0].cls.prototype instanceof NativeCharacter);
 config.Actor.sheetClasses.npc={"dnd5e.NativeNPC":{cls:NativeNPC}};
 hooks.get("setup")();hooks.get("setup")();assert.equal(registered.length,2);assert.ok(registered[1].cls.prototype instanceof NativeNPC);
});

test("Sealed Ink windows switch to the dark theme and restore the original one", () => {
  const src = readFileSync(new URL("../scripts/sealed-ink.mjs", import.meta.url), "utf8");
  const body = src.match(/function inkTheme\(root, on\) \{[\s\S]*?\n\}/)?.[0];
  const inkTheme = runInNewContext(body + "\ninkTheme;", {});
  const classes = new Set(["application", "themed", "theme-light"]);
  const root = { dataset: {}, classList: { contains: c => classes.has(c), add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)) } };
  inkTheme(root, true);
  assert.ok(classes.has("theme-dark") && !classes.has("theme-light"));
  inkTheme(root, false);
  assert.ok(classes.has("theme-light") && !classes.has("theme-dark"));
});

test("storage items are found by name when they are world or translated copies", () => {
  const src = readFileSync(new URL("../scripts/sealed-ink.mjs", import.meta.url), "utf8");
  const ids = src.match(/const RESOURCE_ITEMS = [\s\S]*?\]\);/)[0];
  const body = src.match(/const RESOURCE_NAMES[\s\S]*?\nfunction resourceItems\(actor\) \{[\s\S]*?\n\}/)[0];
  const fn = runInNewContext(`const ID="jjk5e";${ids}${body}\nresourceItems;`, { game: { modules: { get: () => ({ api: { baseName: i => i.flags?.jjk5e?.originalName ?? i.name } }) } } });
  const items = [{ name: "Cursed Inventory (3 PP)", uuid: "Actor.A.Item.1" }, { name: "Batería maldita", flags: { jjk5e: { originalName: "Cursed Battery" } }, uuid: "Actor.A.Item.2" }, { name: "Sword", uuid: "Actor.A.Item.3" }];
  assert.equal(fn({ items }).length, 2);
});

test("2.95 | Sealed Ink omite cambios de carpeta y libera observadores al desconectar la ficha", () => {
  const calls = [];
  const app = {};
  const live = new Map([[app, {isConnected: false}]]);
  const extract = name => source.match(new RegExp("function " + name + "\\([\\s\\S]*?\\n}"))[0];
  const scope = { live, linkChanges: new Set(), sheetQueued: false, combatPending: false,
    queueMicrotask: fn => fn(), stopWatch: () => calls.push("watch"),
    stopParticles: () => calls.push("particles"), releaseSpellTab: () => calls.push("tab") };
  const update = runInNewContext(["refreshActorSheet", "refreshLinks", "refreshCombat", "scheduleSheets", "close"]
    .map(extract).join("\n") + "\nrefreshActorSheet", scope);
  update({}, {folder:"F", sort:1});
  assert.equal(live.size, 1);
  update({}, {folder:"F", system:{attributes:{hp:{value:5}}}});
  assert.equal(live.size, 0);
  assert.deepEqual(calls, ["watch", "tab", "particles"]);
});
