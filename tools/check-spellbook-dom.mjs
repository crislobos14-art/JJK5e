/** Optional DOM regression. Run with jsdom 26 installed in the development checkout only. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createEnv } from "../tests/harness/foundry-mock.mjs";
import { enhanceNativeSpellbook, enhanceActorWorkspace } from "../scripts/sealed-ink-workspace.mjs";

const data = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url))).documents;
const dom = new JSDOM('<form><section class="tab" data-tab="spells"><section class="top"></section><div class="items-list"></div></section></form>');
const env = createEnv();
await env.boot();
const { window } = dom;
Object.assign(globalThis, { document: window.document, MutationObserver: window.MutationObserver, game: env.game });
game.i18n.lang = "es";
const root = document.querySelector("form");
const spells = root.querySelector(".tab");
const native = spells.querySelector(".items-list");
const actor = env.addActor({ type:"character", system:{details:{level:11}},
  items: [
  { type:"class", name:"Strategist", system:{identifier:"strategist",levels:2} },
  { type:"feat", name:"Technique Creativity" },
  { type:"feat", name:"Cursed Energy", flags:{jjk5e:{cePool:true}}, system:{uses:{max:"10",spent:9}} },
  ...data.filter(i => i.type === "spell" && ["Divine Flame Open", "Forbidden Zone", "Boogie", "Divine Dogs", "Trial", "Power of Words",
    "Cursed Corpse Creation", "Resonance", "Transfiguration", "Vengeful Spirit Manifestation"].includes(i.name))] });
for (const item of actor.items) for (const [id, act] of Object.entries(item.system.activities ?? {})) {
  Object.assign(act,{ id, actor, item, use() {} });
}
const api = game.modules.get("jjk5e").api;
const meta = api.combatInteractionActivity;
let evaluations = 0;
api.combatInteractionActivity = (...args) => { evaluations++; return meta(...args); };
const app = { actor };
const render = () => enhanceNativeSpellbook(app,root);
const open = async () => { spells.classList.add("active"); await new Promise(resolve => setTimeout(resolve,0)); };
const visible = () => Array.from(root.querySelectorAll(".jjk-technique-shortcut:not([hidden])"));
const book = () => root.querySelector(".jjk-native-spellbook");
const filter = (selector, value, type) => {
  const field = book().querySelector(selector);
  field.value = value;
  field.dispatchEvent(new window.Event(type,{ bubbles:true }));
};

for (let i=0;i<100;i++) render();
assert.equal(evaluations,0);
assert.equal(book(),null);
await open();
const count = evaluations;
assert.ok(count > 30);
assert.equal(visible().length,count);
assert.ok(book().querySelector('[data-section="reaction"]'));
assert.ok(book().querySelector('[data-section="special"]'));
assert.ok(book().querySelector('[data-section="summon"]'));
const original = book();
const toggle=original.querySelector(".jjk-book-head button");
toggle.click();
assert.equal(toggle.getAttribute("aria-expanded"),"true");
const clear=original.querySelector(".jjk-clear-filters");
assert.equal(clear.hidden,true);
let sheetChanges=0;
root.addEventListener("change",()=>sheetChanges++);
filter("select","somatic","change");
filter("input","no_such_jjk_spell","input");
assert.equal(visible().length,0);
assert.equal(clear.hidden,false);
clear.click();
assert.equal(visible().length,count);
assert.equal(sheetChanges,0);
assert.equal(clear.hidden,true);
assert.equal(document.activeElement,original.querySelector(".jjk-spell-filters input"));
book().querySelector(".jjk-spell-filters button").click();
assert.equal(book().dataset.large,"true");
filter("select","somatic","change");
assert.equal(visible().length,4);
filter("input","forbidden","input");
assert.equal(visible().length,1);
assert.ok(visible()[0].textContent.includes("V · Verbal"));
filter("input","","input");
filter("select","material","change");
// 3.61: the workshop of Cursed Corpse Creation is one more row that needs materials.
assert.equal(visible().length,6);
filter("input","nucleo","input");
assert.equal(visible().length,2);
filter("select","","change");
filter("input","Divine Dogs","input");
assert.ok(visible().some(row => row.textContent.includes("2 × Divine Dogs")));
assert.equal(evaluations,count);
assert.equal(book(),original);
render();
assert.equal(book(),original);
spells.classList.remove("active");
const before = evaluations;
actor.items.find(i => i.name === "Divine Dogs").name = "Perros divinos";
for (let i=0;i<100;i++) render();
assert.equal(evaluations,before);
await open();
assert.equal(evaluations,before+count);
assert.notEqual(book(),original);
assert.equal(book().dataset.large,"true");
assert.equal(book().querySelector("input").value,"Divine Dogs");
assert.equal(root.querySelectorAll(".jjk-native-spellbook").length,1);
assert.equal(spells.querySelector(".items-list"),native);
// Exercise actual DOM dispatch with a controlled gate, independent of CE settings.
filter("input","","input");
let inspected = 0, used = 0;
for (const item of actor.items) {
  item.sheet = { render(){ inspected++; } };
  for (const activity of Object.values(item.system.activities)) activity.use = () => { used++; };
}
api.combatInteractionActivity = (...args) => ({ ...meta(...args), allowed:true });
render();
const buttons = () => Array.from(book().querySelectorAll(".jjk-technique-shortcut button"));
assert.ok(buttons().every(b => b.type === "button"));
const inspect = buttons().find(b => b.textContent === "Consultar");
const use = buttons().find(b => b.textContent === "Usar");
assert.ok(inspect && use);
inspect.click();
use.click();
use.click();
await new Promise(resolve => setTimeout(resolve,0));
assert.equal(inspected,1);
assert.equal(used,1,"double click starts just one native use");
api.combatInteractionActivity = (...args) => ({ ...meta(...args), allowed:false });
use.click();
await new Promise(resolve => setTimeout(resolve,0));
assert.equal(used,1,"a stale button rechecks the live gate");
render();
assert.ok(buttons().some(b => b.disabled && b.textContent === "No disponible"));
api.combatInteractionActivity = meta;
const template = document.createElement("template");
for (const item of data) {
  const html = item.system?.description?.value ?? "";
  if (!/<table\b/i.test(html)) continue;
  template.innerHTML = html;
  for (const table of template.content.querySelectorAll("table")) {
    const widths = Array.from(table.rows, row => Array.from(row.cells).reduce((n,c) => n+c.colSpan,0));
    assert.ok(widths[0] && widths.every(n => n === widths[0]),item.name);
  }
}
// The standard use stays affordable at one CE. Only the modified 30-foot cast is disabled.
await actor.setFlag("jjk5e","creativity",["distant","subtle"]);
render();
filter("input","Transfigure (1 CE)","input");
const cast = visible().find(row=>row.textContent.includes("Distante"));
assert.ok(cast);
assert.ok(cast.textContent.includes("30 ft · 2 EM"));
assert.equal(cast.querySelector(".jjk-modified-cast").disabled,true);
assert.ok(Array.from(cast.querySelectorAll("button")).some(b => b.textContent === "Usar" && !b.disabled));
assert.match(book().textContent,/Creatividad técnica · 2\/2/);
// Render the real translations and pass the chosen pair to exactly one native activity.
const labels = JSON.parse(readFileSync(new URL("../lang/es.json", import.meta.url)));
game.i18n.localize = key => key.split(".").reduce((o,k) => o?.[k],labels) ?? key;
await actor.setFlag("jjk5e","creativity",["transmuted"]);
const flame = actor.items.find(i => i.name === "Divine Flame Open");
const [id, activity] = Object.entries(flame.system.activities)[0];
const casts = [];
Object.assign(activity,{id,actor,item:flame,use(config){ casts.push(config.jjk5eModification); }});
render();
filter("input","Transmutada","input");
const change = () => visible().find(row=>row.textContent.includes("Divine Flame Open"));
assert.ok(change().querySelector(".jjk-modified-cast").disabled);
actor.items.find(i=>i.flags?.jjk5e?.cePool).system.uses.spent = 0;
render();
const pair = change().querySelector(".jjk-element-choice");
assert.equal(pair.options.length,5);
pair.value = "transmuted:fire:cold";
assert.equal(pair.selectedOptions[0].textContent,"Fuego → Frío");
change().querySelector(".jjk-modified-cast").click();
await new Promise(resolve => setTimeout(resolve,0));
assert.deepEqual(casts,["transmuted:fire:cold"]);
// Sealed Ink 2.0: order, view, availability, favourites and recently used.
game.i18n.localize = key => key.split(".").reduce((o,k) => o?.[k],labels) ?? key;
filter("input","","input");
api.combatInteractionActivity = (...args) => {
  const m = meta(...args);
  return m && args[1]?.item?.name === "Divine Flame Open" ? { ...m, allowed:false, reason:"energy" } : { ...m, allowed:true, reason:null };
};
render();
const sortField = book().querySelector(".jjk-si-sort");
assert.ok(sortField, "order selector");
assert.deepEqual(Array.from(sortField.options, o => o.value), ["level","name","cost","action","custom"]);
const groupNames = section => Array.from(book().querySelectorAll(`[data-section="${section}"] .jjk-technique-shortcut strong`), n => n.textContent);
sortField.value = "name";
sortField.dispatchEvent(new window.Event("change",{ bubbles:true }));
const byName = groupNames("slots");
assert.deepEqual(byName, [...byName].sort((a,b) => a.localeCompare(b)), "alphabetical order");
assert.equal(game.settings.get("jjk5e","sheetSpellSort"), "name", "order is a client preference");
assert.equal(sheetChanges, 0, "the order selector never reaches the sheet form");
const blocked = () => visible().filter(row => row.dataset.available === "false");
assert.ok(blocked().length > 0, "blocked abilities stay listed with their reason");
const reasonBadge = blocked()[0].querySelector(".jjk-si-availability");
assert.equal(reasonBadge.dataset.reason, "energy");
assert.ok(reasonBadge.querySelector("i") && reasonBadge.textContent.includes("EM insuficiente"), "icon and words, not colour alone");
const onlyAvailable = book().querySelector(".jjk-si-only-available input");
onlyAvailable.checked = true;
onlyAvailable.dispatchEvent(new window.Event("change",{ bubbles:true }));
assert.equal(blocked().length, 0, "only available hides blocked rows");
assert.equal(book().querySelector(".jjk-clear-filters").hidden, false);
book().querySelector(".jjk-clear-filters").click();
assert.equal(onlyAvailable.checked, false);
assert.ok(blocked().length > 0);
const cardsButton = book().querySelector('.jjk-si-views [data-view="cards"]');
cardsButton.click();
await new Promise(resolve => setTimeout(resolve,0));
assert.equal(book().dataset.view, "cards");
assert.equal(cardsButton.getAttribute("aria-pressed"), "true");
assert.equal(game.settings.get("jjk5e","sheetSpellView"), "cards");
game.settings.register("jjk5e","sealedFavorites",{ default:[] });
const firstRow = visible().find(row => row.dataset.available === "true" && row.querySelector(".jjk-si-use:not(:disabled)"));
const star = firstRow.querySelector(".jjk-si-star");
assert.equal(star.getAttribute("aria-pressed"), "false");
star.click();
await new Promise(resolve => setTimeout(resolve,0));
assert.equal(star.getAttribute("aria-pressed"), "true");
assert.equal(game.settings.get("jjk5e","sealedFavorites").length, 1);
// Read-only preview: opens without running or spending anything, closes again.
const before2 = { used:0 };
for (const item of actor.items) for (const activity of Object.values(item.system.activities ?? {})) activity.use = () => { before2.used++; };
const toggleRow = visible().find(row => row.querySelector(".jjk-si-preview-toggle"));
const previewButton = toggleRow.querySelector(".jjk-si-preview-toggle");
const ceBefore = JSON.stringify(actor.items.find(i => i.flags?.jjk5e?.cePool).system.uses);
previewButton.click();
assert.equal(previewButton.getAttribute("aria-expanded"), "true");
assert.ok(toggleRow.querySelector(".jjk-si-preview dt"), "preview lines");
assert.match(toggleRow.querySelector(".jjk-si-preview").textContent, /Solo lectura/);
assert.equal(before2.used, 0, "preview never runs the activity");
assert.equal(JSON.stringify(actor.items.find(i => i.flags?.jjk5e?.cePool).system.uses), ceBefore, "preview never spends CE");
previewButton.click();
assert.equal(toggleRow.querySelector(".jjk-si-preview"), null);
// A use that ran is remembered; the next render lists it under Recently used.
let ran = 0;
for (const item of actor.items) for (const activity of Object.values(item.system.activities ?? {})) activity.use = () => { ran++; return { message:true }; };
firstRow.querySelector(".jjk-si-use").click();
await new Promise(resolve => setTimeout(resolve,10));
assert.equal(ran, 1);
assert.equal(Object.values(game.settings.get("jjk5e","sealedRecent") ?? {})[0]?.length, 1);
render();
assert.ok(book().querySelector('[data-section="recent"] .jjk-technique-shortcut'), "recently used group");
api.combatInteractionActivity = meta;
app.actor = { ...actor, isOwner:false };
render();
assert.equal(book(),null);
assert.equal(spells.querySelector(".items-list"),native);
assert.deepEqual(env.errors,[]);
console.log({ sealedInk2:"order, view, availability, favourites, recent", activities:count, hiddenUpdates:200, hiddenEvaluations:0, filterEvaluations:0, panelsAfterRefresh:1 });
// Use a separate app so the native spellbook permission test above remains isolated.
const host=document.createElement("div");
host.innerHTML='<div class="tab" data-tab="jjk"><div class="jjk-tab-host"></div></div>';
document.body.append(host);
class Sealed { static jjkSealedInk=true; }
const sheet=new Sealed();
sheet.actor=actor;
assert.ok(enhanceActorWorkspace(sheet,host,true));
const search=host.querySelector('input[type="search"]');
const entries=()=>[...host.querySelectorAll(".jjk-workspace-entry")].filter(e=>e.querySelector(".jjk-workspace-actions"));
const initialRows=entries();
assert.ok(initialRows.length>1);
const applyQuery=q=>{search.value=q;search.dispatchEvent(new window.Event("input"));};
applyQuery("no such JJK activity 999");
assert.equal(entries().length,0);
applyQuery("");
assert.ok(initialRows.every((node,i)=>entries()[i]===node));
const first=initialRows[0].querySelector("strong").textContent;
applyQuery(first);
assert.equal(entries()[0],initialRows[0]);
assert.equal(entries()[0].querySelectorAll(".jjk-workspace-actions button")[1].disabled,true);
applyQuery("");
assert.equal(entries().length,initialRows.length);
console.log({workspaceRowsReused:initialRows.length});
// Search must never execute an activity, spend CE or close the sheet on the first Escape.
const beforeSearch=ran;
applyQuery("no such JJK activity 999");
const resetFilters=[...host.querySelectorAll(".jjk-workspace-tools button")].find(b=>b.textContent==="Limpiar filtros");
assert.ok(resetFilters);
resetFilters.click();
assert.equal(search.value,"");
assert.equal(entries().length,initialRows.length);
search.blur();
host.querySelector('.jjk-workspace-tabs [data-section="search"]').click();
const findInput=host.querySelector('input[aria-label="Buscar en esta ficha"]');
assert.ok(findInput);
const countFound=()=>host.querySelectorAll(".jjk-workspace-entry").length;
const beforeFilter=countFound();
assert.ok(beforeFilter>0);
findInput.focus();
findInput.value="no such JJK item 999";
findInput.dispatchEvent(new window.Event("input"));
assert.equal(countFound(),0);
assert.ok(host.querySelector('[role="status"]').textContent.includes("0 /"));
const escapeSearch=new window.KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true});
findInput.dispatchEvent(escapeSearch);
assert.equal(escapeSearch.defaultPrevented,true);
assert.equal(findInput.value,"");
assert.equal(countFound(),beforeFilter);
assert.equal(document.activeElement,findInput);
assert.equal(ran,beforeSearch);
console.log({sheetSearch:beforeFilter,escapeClears:true});
window.close();
