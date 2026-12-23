import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { invokeSealedActivity, isNativeActivityAvailable } from "../scripts/sealed-ink-combat.mjs";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../scripts/sealed-ink-events.mjs", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
function fixture(storage = new Map(), persisted = false) {
  const hooks = new Map(), settings = new Map();
  const game = { world: { id: "test-world" }, user: { id: "test-user", isGM: false }, system: { id: "dnd5e" }, i18n: { lang: "es" },
    modules: new Map(),
    settings: { register: (id,k,o) => settings.set(k,o), get: (id,k) => persisted && ["sealedEventCenter", "sealedPersistNotices"].includes(k) ? true : settings.get(k)?.default } };
  const exposed = runInNewContext(source.replace(/^import [^\r\n]*\r?\n/gm, "") + "\n({delta,visible,useHUDActivity,drawHUD,drawLibrary,history,unread,saveHistory,loadHistory});", { document: { createElement:tag=>({tag,style:{},children:[],classList:{add(){}},
    append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},
    setAttribute(){},addEventListener(name,fn){this[name]=fn;},querySelector(){return null;}
  }) }, Hooks: { once: (k,f) => hooks.set(k,f) }, game, invokeSealedActivity, isNativeActivityAvailable,
    // 3.39: the live sections and the preview have their own tests (emulator-3-39).
    liveSections: () => ({ tag: "div", children: [] }), previewBox: () => ({ tag: "details", children: [] }), canvas: null, fromUuidSync: () => ({ isOwner: false }), window: { localStorage: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key)
  } } });
  hooks.get("init")();
  return { ...exposed, game, settings };
}
const state = {hp:20,hpMax:20,ce:12,ceMax:20,zone:0,burnout:false,domain:false,output:0};
const plain = x => JSON.parse(JSON.stringify(x));
test("event center is loaded and opt-in", () => {
  const f=fixture();
  assert.ok(manifest.esmodules.includes("scripts/sealed-ink-events.mjs"));
  assert.equal(f.settings.get("sealedEventCenter").default,false);
  assert.equal(f.settings.get("sealedCombatHUD").default,false);
  assert.ok([...f.settings.values()].every(x=>x.scope==="client"));
});
test("confirmed transitions generate no repeated alerts or reservation failures", () => {
  const {delta}=fixture();
  for(const [before,after,expected] of [
    [null,state,[]],[state,{...state},[]],
    [state,{...state,hp:0},[["hp0","critical"]]],
    [{...state,hp:0},{...state,hp:0},[]],
    [state,{...state,ce:5},[["lowCE","energy"]]],
    [{...state,ce:5},{...state,ce:2},[]],
    [{...state,ce:5.1},{...state,ce:5},[["lowCE","energy"]]],
    [state,{...state,zone:2},[["zone","paper"]]],
    [state,{...state,burnout:true},[["burnout","critical"]]],
    [{...state,domain:true},state,[["domainEnd","energy"]]],
    [state,{...state,pending:true},[]]
  ]) assert.deepEqual(plain(delta(before,after)),expected);
});
test("ownership and hidden tokens are checked", () => {
  const {visible,game}=fixture();
  assert.equal(visible({isOwner:true}),true);
  assert.equal(visible({isOwner:false}),false);
  assert.equal(visible({isOwner:true},{hidden:true}),false);
  game.user.isGM=true;
  assert.equal(visible({isOwner:false},{hidden:true}),true);
});
test("no new actor writes or custom attack resolution in event module", () => {
  assert.ok(!/\.(?:update|setFlag|createEmbeddedDocuments|deleteEmbeddedDocuments)\(/.test(source));
});

test("HUD delegates to the current native activity and rejects a stale actor or linked summon", async () => {
  const { game, useHUDActivity } = fixture();
  const calls = [];
  const activity = { use: (...args) => calls.push(args) };
  const activities = new Map([["attack", activity]]);
  const actor = { uuid: "Actor.a", isOwner: true, items: new Map([["weapon", { system: { activities } }]]) };
  game.user.character = actor;
  const event = { currentTarget: { disabled: false } };
  await useHUDActivity(actor, "weapon", "attack", event);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].event, event);
  assert.equal(calls[0][1].configure, true);
  assert.equal(event.currentTarget.disabled, false);

  actor.flags = { dnd5e: { summon: { origin: "Item.summon" } } };
  await useHUDActivity(actor, "weapon", "attack", event);
  actor.flags = {};
  game.user.character = null;
  await useHUDActivity(actor, "weapon", "attack", event);
  game.user.character = actor;
  activities.delete("attack");
  await useHUDActivity(actor, "weapon", "attack", event);
  assert.equal(calls.length, 1);
});

test("HUD re-resolves a replaced actor and checks its current activity gate", async () => {
  const { game, useHUDActivity } = fixture();
  const used = [];
  const makeActor = (label) => ({
    uuid: "Actor.shared", isOwner: true,
    items: new Map([["item", { system: { activities: new Map([["use", {
      use: () => used.push(label)
    }]]) } }]])
  });
  const stale = makeActor("old"), current = makeActor("live");
  game.user.character = current;
  let allowed = false;
  game.modules.set("jjk5e", { api: { combatInteractionActivity: actor => ({ allowed: actor === current && allowed }) } });
  const event = { currentTarget: { disabled: false } };
  await useHUDActivity(stale, "item", "use", event);
  assert.deepEqual(used, []);
  allowed = true;
  await useHUDActivity(stale, "item", "use", event);
  assert.deepEqual(used, ["live"]);
  current.items.delete("item");
  await useHUDActivity(stale, "item", "use", event);
  assert.deepEqual(used, ["live"]);
  assert.equal(event.currentTarget.disabled, false);
});

test("notice history survives a reload only when enabled and omits actors no longer visible", () => {
  const storage = new Map();
  const previous = fixture(storage, true);
  previous.history.push(
    { id: 2, key: "turn", tone: "info", time: 200, data: {}, actor: { uuid: "Actor.a", isOwner: true } },
    { id: 1, key: "turn", tone: "info", time: 100, data: {} }
  );
  previous.unread.add(1);
  previous.saveHistory();

  const current = fixture(storage, true);
  current.loadHistory();
  assert.deepEqual(plain(current.history.map(n => n.id)), [1]);
  assert.equal(current.unread.has(1), true);
  const off = fixture(storage);
  off.loadHistory();
  assert.equal(off.history.length, 0);
  off.saveHistory();
  assert.equal(storage.size, 0);
});

test("HUD paginates, hides private items, routes reactions and domains, and rechecks visibility",async()=>{
 const {game,drawHUD}=fixture();
 const calls=[];
 const items=Array.from({length:43},(_,i)=>({id:String(i),name:"Item"+i,isHidden:i===42,
  sheet:{render:()=>calls.push("sheet")},system:{activities:new Map([["a",{id:"a",name:"Act",use:()=>calls.push("use")} ]])}}));
 items.get=id=>items.find(i=>i.id===id);
 game.user.character={uuid:"Actor.test",name:"Test",isOwner:true,items,system:{},getFlag:()=>null};
 game.modules.set("jjk5e",{api:{openDomainHUD:()=>calls.push("domain"),combatInteractionActivity:(actor,a)=>({
   allowed:true,direct:a!==items[0].system.activities.get("a")&&a!==items[1].system.activities.get("a"),
   domain:a===items[1].system.activities.get("a"),kind:"action"})}});
 const body={children:[],append(...nodes){this.children.push(...nodes);}};
 drawHUD(body);
 const rows=body.children.at(-1);
 assert.equal(rows.children.length,41);
 const more=rows.children.at(-1);
 assert.match(more.textContent,/Mostrar más/);
 await more.click({currentTarget:more});
 assert.equal(rows.children.length,42);
 for(const n of [0,1,41,2]){
  if(n===2)items[n].isHidden=true;
  const b=rows.children[n].children.find(x=>x.tag==="button"&&x.textContent.includes("Item"));
  await b.click({currentTarget:b});
 }
 assert.deepEqual(calls,["sheet","domain","use"]);
});

test("Reference honors input typed during indexing and opens result 41 only with permission",async()=>{
 const {game,drawLibrary}=fixture();
 let permitted=true,opened=null;
 game.packs=[{collection:"jjk5e.jjk5e-techniques",title:"CT",testUserPermission:()=>permitted,
   getIndex:async()=>Array.from({length:41},(_,i)=>({_id:i,name:"Técnica "+i})),
   getDocument:async id=>({testUserPermission:()=>permitted,sheet:{render:()=>{opened=id;}}})}];
 const body={isConnected:true,children:[],append(...nodes){this.children.push(...nodes);}};
 const pending=drawLibrary(body);
 const [input,rows]=body.children;
 input.value="tecnica";
 await pending;
 assert.equal(rows.children.length,42);
 assert.match(rows.children.at(-1).textContent,/Mostrar más/);
 await rows.children.at(-1).click({});
 const last=rows.children.at(-1);
 await last.click({});
 assert.equal(opened,40);
 permitted=false;opened=null;await last.click({});assert.equal(opened,null);
 input.input();assert.match(rows.children.at(-1).textContent,/Mostrar más/);
});
