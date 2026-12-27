/** Sealed Ink actor workspace: read state, delegate mechanics, keep the native sheet intact. */
import { combatRows, useCombatActivity } from "./sealed-ink-combat.mjs";
import { groupFor, isTechniqueSpell, matchesParts, searchKey, techniqueShortcuts } from "./jjk-spellbook.mjs";
import { previewLines, reasonInfo, recentKeys, recordRecent, rowKey, sortRows } from "./sealed-ink-spellbook2.mjs";
import { readPref } from "./sealed-ink-prefs.mjs";
import { isCopy } from "./jjk5e-base.mjs";
export { techniqueShortcuts };
const ID="jjk5e";
const tr=(en,es)=>game.i18n.lang.startsWith("es")?es:en;
const docs=value=>Array.from(value??[]);
const flag=(a,k)=>a?.getFlag?.(ID,k)??a?.flags?.[ID]?.[k];
const finite=n=>typeof n==="number"&&Number.isFinite(n);
const api=()=>game.modules.get(ID)?.api;
const liveActor=app=>app.actor??app.document;
const states=new WeakMap();
const workspaceOwners=new WeakMap();
function el(tag,cls,label){const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=String(label);return n;}
function button(label,fn){
 const b=el("button","",label);b.type="button";
 let pending=false;
 b.addEventListener("click",async event=>{event.preventDefault();event.stopPropagation();if(b.disabled||pending)return;
 pending=true;b.setAttribute("aria-busy","true");
 try{await fn(event);}catch(err){console.warn(ID+" | actor workspace",err);ui.notifications.warn(tr("Action could not be opened. Check the native sheet.","No se pudo abrir la acción. Revisa la hoja nativa."));}
 finally{pending=false;b.setAttribute("aria-busy","false");}});
 return b;
}
export function workspaceModel(actor,engine){
 const at=actor?.system?.attributes??{}, hp=at.hp??{}, pool=engine?.findPool?.(actor);
 const value=pool?engine.poolValue(pool):null,max=pool?engine.poolMax(pool):null;
 const hpMax=finite(hp.max)?Math.max(0,hp.max+(finite(hp.tempmax)?hp.tempmax:0)):null;
 const effects=docs(actor?.effects).filter(e=>!e.disabled&&!e.isSuppressed&&e.duration?.expired!==true&&(e.duration?.remaining==null||e.duration.remaining>0));
 return {npc:actor?.type==="npc",hp:hp.value??null,hpMax,temp:hp.temp??0,ce:finite(value)?value:null,ceMax:finite(max)?max:null,
   pending:pool?!!engine.cePending?.(pool):false,ac:at.ac?.value??null,prof:at.prof??null,
   speed:at.movement?.speeds?.walk??at.movement?.walk??null,initiative:at.init?.total??at.init?.mod??null,
   level:actor?.system?.details?.level??null,cr:actor?.system?.details?.cr??null,
   breakthroughs:engine?.breakthroughs?.total?.(actor)??null,
   technique:flag(actor,"technique"),ceAbility:flag(actor,"ceAbility"),limbs:flag(actor,"limbs")??{},limbCauses:flag(actor,"limbCauses")??{},soul:flag(actor,"soulAwareness")??0,
   abilities:Object.entries(actor?.system?.abilities??{}).filter(([k])=>["str","dex","con","int","wis","cha"].includes(k)).map(([key,a])=>({key,score:a.value??null,mod:a.mod??null,save:a.save??null})),
   effects:effects.map(e=>({id:e.id,name:e.name})),
   items:docs(actor?.items).map(i=>({id:i.id,name:i.name,type:i.type,technique:!!i.flags?.jjk5e?.technique||!!i.flags?.jjk5e?.techniqueRoot,container:i.type==="container"}))};
}
export function orderActivities(rows,order=[]){
 const index=new Map(order.map((k,i)=>[k,i]));
 return [...rows].sort((a,b)=>(index.get(a.itemId+"/"+a.id)??Infinity)-(index.get(b.itemId+"/"+b.id)??Infinity));
}
export function moveActivity(order,key,delta,visible=order){
 const out=[...new Set(order)],keys=visible.filter(id=>out.includes(id));
 const index=keys.indexOf(key),neighbor=keys[index+delta];
 if(index<0||neighbor===undefined)return out;
 const from=out.indexOf(key),to=out.indexOf(neighbor);
 [out[from],out[to]]=[out[to],out[from]];return out;
}
export function linkedEntities(actor,tokens,user){
 if(!actor?.isOwner)return [];
 const ids=new Set(docs(actor.items).map(i=>i.uuid));
 const origin=t=>t.flags?.dnd5e?.summon?.origin??t.actor?.flags?.dnd5e?.summon?.origin;
 return docs(tokens).filter(t=>t.actor&&!isCopy(t)&&(t.flags?.jjk5e?.summonedBy===actor.uuid||ids.has(origin(t)))&&
  (user?.isGM||(!t.hidden&&t.actor.testUserPermission?.(user,"OBSERVER"))));
}
function stateKey(actor){return [ID,"workspace",game.world?.id,game.user?.id,actor.uuid].join(":");}
function getState(app,actor){
 let s=states.get(app);if(s&&s.uuid===actor.uuid)return s;
 s={uuid:actor.uuid,tab:null,order:[],query:"",kind:"all"};
 try{const data=JSON.parse(window.localStorage.getItem(stateKey(actor))??"{}");
 // Old workspace preferences did not store a view. Open those actors on the native sheet.
 if(data.view==="jjk"&&typeof data.tab==="string")s.tab=data.tab;
 if(Array.isArray(data.order))s.order=data.order.filter(k=>typeof k==="string").slice(0,1000);
 }catch{/* Storage is optional. */}
 states.set(app,s);return s;
}
function save(actor,s){try{window.localStorage.setItem(stateKey(actor),JSON.stringify({view:s.tab?"jjk":"native",tab:s.tab,order:s.order}));}catch{/* Session state survives. */}}
function ownerAction(app,uuid,fn){
 const a=liveActor(app);
 if(!a?.isOwner||a.uuid!==uuid)return false;
 return fn(a);
}
function openDocument(app,uuid,type,id){
 return ownerAction(app,uuid,a=>docs(type==="effect"?a.effects:a.items).find(i=>i.id===id && (type!=="item" || !i.isHidden))?.sheet?.render({force:true}));
}
function command(app,uuid,label,method,extra){
 if(typeof api()?.[method]!=="function")return null;
 return button(label,()=>ownerAction(app,uuid,a=>api()[method](a,...(extra??[]))));
}
/** Section commands share one wrapping toolbar instead of one full-width bar each. */
function addCommands(target,app,uuid,entries){
 const bar=el("div","jjk-workspace-commands");
 for(const [label,method,args] of entries){const b=command(app,uuid,label,method,args);if(b)bar.append(b);}
 if(bar.children.length)target.append(bar);
}
function drawEnergyControls(target,app,actor,model,engine){
 if(model.ce===null||typeof engine.promptCE!=="function")return;
 const row=el("div","jjk-workspace-entry jjk-workspace-energy");
 const status=el("span","",tr("Cursed Energy","Energía maldita")+" "+model.ce+" / "+model.ceMax);
 status.setAttribute("role","status");
 if(model.pending)status.append(el("small","",tr("CE transaction pending","Operación de EM pendiente")));
 row.append(status);
 for(const [mode,label] of [["spend",tr("Spend CE","Gastar EM")],["regain",tr("Regain CE","Recuperar EM")]]){
  const control=button(label,()=>ownerAction(app,actor.uuid,current=>{
   const pool=engine.findPool?.(current);
   if(pool&&!engine.cePending?.(pool))return engine.promptCE(mode,current);
  }));
  control.dataset.energyAction=mode;
  control.disabled=model.pending;
  row.append(control);
 }
 target.append(row);
}
/** dnd5e item type in the user's language; the raw type only when no translation exists. */
function typeLabel(type){
 const key=globalThis.CONFIG?.Item?.typeLabels?.[type]??"TYPES.Item."+type;
 return type&&game.i18n?.has?.(key)?game.i18n.localize(key):(type??"");
}
// Un índice por vista. La búsqueda no carga compendios ni ejecuta actividades.
export function sheetIndex(actor) {
 return docs(actor.items).filter(item=>!item.isHidden).map(item=>{
  const acts=item.system?.activities;
  const names=(typeof acts?.values==="function"?[...acts.values()]:Object.values(acts??{})).filter(a=>!a.isHidden).map(a=>a.name).filter(Boolean);
  const f=item.flags?.jjk5e;
  const words=[item.name,typeLabel(item.type),f?.originalName,f?.technique,f?.techniqueRoot,
   f?.reversal?"reversal inversión":"",...names].filter(Boolean);
  return {id:item.id,name:item.name,type:item.type,text:searchKey(words.join(" "))};
 });
}
export function matchingEntries(index,query){
 const words=searchKey(query).split(/\s+/).filter(Boolean);
 return index.filter(row=>words.every(word=>row.text.includes(word)));
}
function searchStatus(){
 const status=el("small","jjk-workspace-muted jjk-find-count");
 status.setAttribute("role","status");
 status.setAttribute("aria-atomic","true");
 return status;
}
function clearOnEscape(input,clear){
 input.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||event.isComposing||!input.value)return;
  event.preventDefault();
  event.stopPropagation();
  clear();
 });
}
function drawSheetSearch(target,app,actor,s,index){
 const tools=el("div","jjk-workspace-tools"), input=el("input",""), status=searchStatus();
 const results=el("div","jjk-workspace-list");
 input.type="search";
 input.placeholder=tr("Name, activity or technique","Nombre, actividad o técnica");
 input.setAttribute("aria-label",tr("Search this sheet","Buscar en esta ficha"));
 input.value=s.sheetQuery??"";
 const clear=()=>{s.sheetQuery=input.value="";paint();input.focus();};
 const reset=button(tr("Clear","Limpiar"),clear);
 function paint(){
  s.sheetQuery=input.value;
  const matches=matchingEntries(index,input.value);
  reset.disabled=!input.value;
  status.textContent=tr("Matches","Resultados")+" · "+matches.length+" / "+index.length;
  results.replaceChildren();
  drawItems(results,app,actor,matches);
 }
 clearOnEscape(input,clear);
 input.addEventListener("input",paint);
 tools.append(input,reset,status);
 target.append(tools,results);
 paint();
}
function drawItems(target,app,actor,items,addActions){
 if(!items.length)target.append(el("p","jjk-workspace-muted",tr("No entries.","Sin entradas.")));
 for(const item of items){
  const row=el("div","jjk-workspace-entry");
  const inspect=button(tr("Inspect","Consultar"),()=>openDocument(app,actor.uuid,"item",item.id));
  inspect.setAttribute("aria-label",inspect.textContent+" · "+item.name);
  row.append(el("span","",item.name),el("small","",typeLabel(item.type)),inspect);
  addActions?.(row, item);
  target.append(row);
 }
}

/** Summon activities of an item (Ten Shadows shikigami and other technique summons). */
function summonActivities(item) {
 const acts = item?.system?.activities;
 const list = acts ? (typeof acts.values === "function" ? [...acts.values()] : Object.entries(acts).map(([id, a]) => ({ id, ...a }))) : [];
 return list.filter(a => a?.type === "summon");
}
export function spellbookSections(actor, engine, techniqueSpells = null) {
 const rct = [], reversals = [], summons = [];
 let relevant = Boolean(flag(actor, "technique") || engine?.findPool?.(actor));
 for (const item of docs(actor?.items)) {
  if (item.isHidden) continue;
  const jjk = item.flags?.[ID];
  if (jjk?.technique || jjk?.techniqueRoot) relevant = true;
  if (techniqueSpells && isTechniqueSpell(item)) techniqueSpells.push(item);
  if (!techniqueSpells && jjk && summonActivities(item).length) summons.push(item);
  if (jjk?.reversal) reversals.push(item);
  else if (item.system?.type?.subtype === "jjkRCT" ||
           /^Reverse Cursed Technique(?: \(Healing Pool\)| Output)?$/i.test(jjk?.originalName ?? item.name)) rct.push(item);
 }
 const out = relevant || rct.length || reversals.length ? { rct, reversals } : null;
 // 2.34.2: slot abilities and summons get their own group (only when the actor has any).
 if (out && summons.length) out.summons = summons;
 return out;
}

/**
 * One line per summon activity: activation, range, CE cost and availability (pure on data, tested). Costs come from
 * the item's ceCosts; Ten Shadows availability from its roster (out of the simultaneous limit).
 */
export function summonRows(actor, roster = null) {
 const L = (en, es) => tr(en, es);
 return docs(actor?.items).filter(i => i.flags?.[ID]).flatMap(item => summonActivities(item).filter(a => !a.isHidden).map(a => {
  const cost = Number(item.flags?.[ID]?.ceCosts?.[a.id ?? a._id]);
  const act = a.activation?.type ?? "";
  const range = a.range?.units === "self" ? L("Self", "Uno mismo") : a.range?.value ? `${a.range.value} ${a.range.units ?? "ft"}` : "";
  const perDog = /Divine Dogs/i.test(item.flags?.[ID]?.originalName ?? item.name);
  const costText = Number.isFinite(cost) ? (cost === 0 ? L("free", "gratis") : perDog ? L(`${cost} CE (1 per dog)`, `${cost} EM (1 por perro)`) : L(`${cost} CE`, `${cost} EM`)) : "";
  const tracked = item.flags?.[ID]?.technique === "Ten Shadows" && roster && roster.limit != null;
  const full = tracked && roster.out >= roster.limit;
  return { itemId: item.id, activityId: a.id ?? a._id, name: a.name || item.name, item: item.name, activation: act, range, cost: costText,
   available: a.canUse !== false && !full, availability: tracked ? L(`Out ${roster.out}/${roster.limit}`, `Fuera ${roster.out}/${roster.limit}`) : "" };
 }));
}

function moveFeatureRows(features, destination, items, sectionSelector, label, configure) {
 const list = destination?.querySelector(".items-list");
 if (!features || !list) return;
 const ids = new Set(items.map(item => item.id));
 const rows = Array.from(features.querySelectorAll("li.item[data-item-id]"))
   .filter(row => ids.has(row.dataset.itemId));
 if (!rows.length) return;
 let section = list.querySelector(sectionSelector);
 let target = section?.querySelector("ol.item-list");
 if (!target) {
  section = el("div", "items-section card");
  configure(section);
  const header = el("div", "items-header header");
  header.append(el("h3", "item-name", label));
  target = el("ol", "item-list unlist");
  section.append(header, target);
  list.prepend(section);
 }
 const oldSections = new Set(rows.map(row => row.closest(".items-section")).filter(Boolean));
 for (const row of rows) target.append(row);
 for (const previous of oldSections) {
  if (!previous.querySelector("li.item[data-item-id]")) previous.hidden = true;
 }
}

export function organizeNativeItems(app, root) {
 const actor = liveActor(app);
 const features = root.querySelector('.tab[data-tab="features"]');
 const spells = root.querySelector('.tab[data-tab="spells"]');
 const inventory = root.querySelector('.tab[data-tab="inventory"]');
 const items = docs(actor?.items).filter(item => item.type === "feat");
 if (actor?.isOwner && game.user?.isGM && features && !features.querySelector(".jjk-gm-grant")) {
  const grant = command(app, actor.uuid, tr("Grant from compendium (GM)", "Conceder desde compendio (DJ)"), "openGMGrant");
  if (grant) {
   grant.classList.add("jjk-gm-grant");
   features.prepend(grant);
  }
 }
 moveFeatureRows(features, inventory, items.filter(item =>
  (item._stats?.compendiumSource ?? item.flags?.core?.sourceId)?.endsWith(".F4uIuhtPqAIOpQvx") ||
  (item.flags?.[ID] && (item.flags[ID].originalName ?? item.name) === "Cursed Strike")),
  '.items-section[data-group-type="weapon"]', game.i18n.localize("TYPES.Item.weaponPl"),
  section => { section.dataset.groupType = "weapon"; });
 moveFeatureRows(features, spells, items.filter(item => item.flags?.[ID]?.reversal),
  '.items-section[data-method="technique"]', game.i18n.localize("JJK5E.Spell.Method"),
  section => { section.dataset.method = "technique"; });
}

const bookState = new WeakMap();
function bookView(app,actor) {
 const saved=bookState.get(app);
 if(saved?.uuid===actor.uuid) return saved;
 const state={uuid:actor.uuid,query:"",part:"",expanded:{},visible:false};
 bookState.set(app,state);
 return state;
}
function mountBookHeader(panel,app,actor,count,hasBody) {
 const state=bookView(app,actor);
 const header=el("div","jjk-book-head");
 const label=tr("JJK · Techniques","JJK · Técnicas")+(count?" ("+count+")":"");
 const toggle=hasBody?button(label,()=>{
  state.visible=!state.visible;
  sync();
 }):el("strong","","JJK");
 function sync() {
  const visible=hasBody && state.visible;
  panel.dataset.folded=String(!visible);
  if(hasBody)toggle.setAttribute("aria-expanded",String(visible));
  if(!visible)panel.scrollTop=0;
 }
 header.append(toggle);
 const shortcuts=[
  ["RCT","openPanel",["body"]],
  ...(actor.type==="character"?[["Reversals","openReversals"],[tr("Breakthroughs","Avances"),"openBreakthroughs"]]:[])
 ];
 for(const [title,method,args] of shortcuts){
  const control=command(app,actor.uuid,title,method,args);
  if(!control)continue;
  control.title=method==="openPanel"?tr("RCT controls","Controles de RCT"):method==="openReversals"?tr("Reversal catalog","Catálogo de Reversals"):title;
  header.append(control);
 }
 sync();
 panel.append(header);
}
const pendingTab = new WeakMap();
const bookSignatures = new WeakMap();

// Foundry switches tabs by changing the active class, including keyboard and programmatic changes.
// Coalesce hidden-tab updates until the tab is visible. Never retain actor documents in a global cache.
function waitForSpellTab(app, root, spells) {
 const last = pendingTab.get(app);
 const defer = spells?.matches?.(".tab[data-tab='spells']") && !spells.classList.contains("active")
   && typeof MutationObserver === "function";
 if (defer && last?.spells === spells && last.root === root) return true;
 last?.observer.disconnect();
 pendingTab.delete(app);
 if (!defer) return false;
 const observer = new MutationObserver(() => {
  if (!spells.classList.contains("active")) return;
  observer.disconnect();
  pendingTab.delete(app);
  if (root.isConnected && root.contains(spells)) enhanceNativeSpellbook(app, root);
 });
 observer.observe(spells, { attributes: true, attributeFilter: ["class"] });
 pendingTab.set(app, { spells, root, observer });
 return true;
}

/** Sheet closed: drop a spell-tab observer still waiting for activation. */
export function releaseSpellTab(app) {
 pendingTab.get(app)?.observer.disconnect();
 pendingTab.delete(app);
}

/** Read-only preview of a use (Sealed Ink 2.0). Built when first opened, rebuilt on each opening (targets change). */
function previewToggle(actor, row, titleText) {
 const L = key => game.i18n.localize("JJK5E.SealedInk2.Preview." + key);
 const toggle = el("button", "jjk-si-preview-toggle", L("Toggle"));
 toggle.type = "button";
 toggle.setAttribute("aria-expanded", "false");
 toggle.setAttribute("aria-label", L("Toggle") + " · " + titleText);
 toggle.addEventListener("click", event => {
  event.preventDefault();
  event.stopPropagation();
  const line = toggle.closest(".jjk-technique-shortcut");
  const open = toggle.getAttribute("aria-expanded") !== "true";
  line?.querySelector(":scope > .jjk-si-preview")?.remove();
  toggle.setAttribute("aria-expanded", String(open));
  if (!open || !line) return;
  const box = el("dl", "jjk-si-preview");
  for (const [label, value] of previewLines(actor, row)) {
   const text = value.startsWith("Reason.") ? game.i18n.localize("JJK5E.SealedInk2." + value)
    : ["ScalingValue", "TargetsNone"].includes(value) ? L(value) : value;
   box.append(el("dt", "", L(label)), el("dd", "", text));
  }
  box.append(el("dd", "jjk-si-preview-hint", L("Hint")));
  line.append(box);
 });
 return toggle;
}
function makeSpellRow(app, actor, row, { parts, labels, types }) {
 const line = el("div", "jjk-technique-shortcut");
 const description = el("div");
 const energy = row.energy === "reverseCE" ? tr("Reverse CE", "EM inversa") : tr("CE", "EM");
 const cost = row.cost == null ? "" : `${row.cost}${row.variable ? "+" : ""} ${energy}`;
 const level = row.level ? tr("Lv. ", "Nv. ") + row.level : "";
 const range = row.range || ({ self: tr("Self", "Personal"), touch: tr("Touch", "Toque") })[row.rangeUnit];
 const long = row.longRange ? tr("Long ", "Largo ") + row.longRange + " " + (row.rangeUnit ?? "") : "";
 const save = row.saves.length ? row.saves.map(k => game.i18n.lang.startsWith("es") ?
  ({ str:"FUE", dex:"DES", con:"CON", int:"INT", wis:"SAB", cha:"CAR" })[k] ?? k : k.toUpperCase()).join("/") : "";
 const dc = row.dc ? tr("DC ", "CD ") + row.dc : "";
 const unit = { round: tr("rd", "as."), turn: tr("turn", "turno"), minute: "min", hour: "h", day: tr("d", "día") }[row.duration];
 const duration = unit && row.durationValue ? row.durationValue + " " + unit : "";
 const meta = [level, labels[row.kind], types[row.type], save, dc, range, long, row.area, duration, cost].filter(Boolean).join(" · ");
 const titleText = row.name === row.itemName ? row.name : row.itemName + " · " + row.name;
 description.append(el("strong", "", titleText), el("small", "", meta));
 if (row.parts.length) {
  const badges = el("div", "jjk-spell-components");
  for (const key of row.parts) badges.append(el("span", "", parts[key]));
  description.append(badges);
 }
 const material = game.i18n.lang.startsWith("es") ?
  ({ "Cursed core":"Núcleo maldito", "Straw doll with a sample":"Muñeco de paja con muestra",
     "Held instrument with proficiency":"Instrumento en mano con el que tengas competencia",
     "Small sample from the deceased":"Muestra del difunto", "Clay ziggurat":"Zigurat de arcilla",
     "One nail":"Un clavo", "Hammer and nails":"Martillo y clavos" })[row.material] ?? row.material : row.material;
 if (material || row.consumed) description.append(el("small", "", [material,
  row.consumed && tr("Consumed", "Se consume")].filter(Boolean).join(" · ")));
 const creatures = row.profiles.map(p => p.count + " × " + p.name).join(" · ");
 if (creatures) description.append(el("small", "jjk-spell-profiles", creatures));
 line.dataset.key = rowKey(row);
 line.dataset.available = String(!!row.allowed || !row.direct);
 // Sealed Ink 2.0: the cost as its own pill (hidden by the "always show costs" preference until hover/focus).
 if (cost) {
  const pill = el("span", "jjk-si-cost", cost);
  pill.setAttribute("aria-label", game.i18n.localize("JJK5E.SealedInk2.Book.Cost") + ": " + cost);
  description.prepend(pill);
 }
 // Why it cannot be used: icon and words, never colour alone.
 const why = row.direct ? reasonInfo(row) : null;
 if (why) {
  const badge = el("span", "jjk-si-availability");
  badge.dataset.reason = why.key;
  const icon = el("i", why.icon);
  icon.setAttribute("aria-hidden", "true");
  badge.append(icon, el("span", "", why.label));
  badge.dataset.tooltip = why.detail;
  description.append(badge);
 }
 const favorite = favoriteKey(actor, row);
 const starred = favoriteKeys().includes(favorite);
 const star = button(starred ? "★" : "☆", () => ownerAction(app, actor.uuid, async () => {
  const keys = favoriteKeys();
  await game.settings.set(ID, "sealedFavorites", keys.includes(favorite) ? keys.filter(k => k !== favorite) : [...keys, favorite]);
  const now = favoriteKeys().includes(favorite);
  star.textContent = now ? "★" : "☆";
  star.setAttribute("aria-pressed", String(now));
  line.dataset.favorite = String(now);
 }));
 star.className = "jjk-si-star";
 star.setAttribute("aria-pressed", String(starred));
 star.setAttribute("aria-label", game.i18n.localize("JJK5E.SealedInk2.Book.Favorite") + " · " + titleText);
 line.dataset.favorite = String(starred);
 const inspect = button(tr("Inspect", "Consultar"), () => openDocument(app, actor.uuid, "item", row.itemId));
 inspect.setAttribute("aria-label", inspect.textContent + " · " + titleText);
 // Every control after the text sits in one group: it wraps as a unit under the text in narrow windows.
 const actions = el("span", "jjk-si-row-actions");
 line.append(star, description, actions);
 actions.append(inspect);
 if (row.direct) actions.append(previewToggle(actor, row, titleText));
 if (row.domain) {
  const hud = command(app, actor.uuid, tr("Domain HUD", "Panel de dominio"), "openDomainHUD");
  if (hud) actions.append(hud);
 } else if (row.direct) {
  const run = button(row.allowed ? tr("Use", "Usar") : tr("Unavailable", "No disponible"),
   event => ownerAction(app, actor.uuid, async current => {
    const used = await useCombatActivity(current, api(), row, { event });
    // Only a use that really ran counts as recent; a cancelled dialog records nothing.
    if (used) await recordRecent(current.uuid, row).catch(() => null);
    return used;
   }));
  run.disabled = !row.allowed;
  run.setAttribute("aria-label",run.textContent+" · "+row.itemName+" · "+row.name);run.classList.add("jjk-si-use");
  run.setAttribute("aria-label", run.textContent + " · " + titleText + (why ? " · " + why.label : ""));
  if (why) run.title = why.detail;
  actions.append(run);
  for (const plan of row.creative ?? []) {
   let element;
   if (plan.choices?.length) {
    element = el("select","jjk-element-choice");
    element.setAttribute("aria-label",tr("Change damage type", "Cambiar tipo de daño") + " · " + titleText);
    for (const {key, from, to} of plan.choices) {
     const pair = [from, to].map(type => game.i18n.localize("JJK5E.Creativity.Elements." + type));
     const option = el("option", "", pair.join(" → "));
     option.value = key;
     element.append(option);
    }
    element.disabled = !plan.allowed || !plan.affordable;
    actions.append(element);
   }
   const label = element ? tr("Transmuted","Transmutada") :
    plan.key === "careful" ? tr("Careful","Cuidadosa") :
    plan.key === "heightened" ? tr("Heightened","Intensificada") :
    plan.key === "twinned" ? tr("Twinned","Duplicada") :
    plan.key === "subtle" ? tr("Subtle", "Sutil") :
    plan.key === "quickened" ? tr("Quickened · Bonus action","Acelerada · Acción adicional") :
    plan.key === "extended" ? [tr("Extended","Prolongada"),plan.value,{minute:"min",hour:"h",round:tr("rd","as.")}[plan.units]].join(" ") :
    [tr("Distant","Distante"), plan.value, plan.units].join(" ");
   const modified = button(label + " · " + plan.total + (row.variable ? "+ " : " ") + energy,
    event => ownerAction(app, actor.uuid, current => useCombatActivity(current, api(), row, { event, modification:element?.value ?? plan.key })));
   modified.disabled = !plan.allowed || !plan.affordable;
   modified.classList.add("jjk-modified-cast");
   modified.setAttribute("aria-label", modified.textContent + " · " + titleText);
   modified.title = !plan.affordable ? tr("Not enough energy", "Energía insuficiente") :
    plan.key === "subtle" ? tr("Omit V and S for this cast", "Omitir V y S en este lanzamiento") :
    plan.key === "distant" ? tr("Extend range for this cast", "Ampliar el alcance de este lanzamiento") : label;
   actions.append(modified);
  }
 }
 return { line, parts: row.parts, text: searchKey([titleText, meta, creatures, material, ...(row.creative ?? []).map(p => game.i18n.localize("JJK5E.Creativity." + p.key))].join(" ")) };
}

function drawTechniqueShortcuts(panel, previous, app, actor, rows) {
 if (!rows.length) return;
 const parts = {
  vocal: tr("V · Verbal", "V · Verbal"), somatic: tr("S · Somatic", "S · Somático"),
  material: tr("M · Material", "M · Material"), concentration: tr("C · Concentration", "C · Concentración"),
  ritual: tr("R · Ritual", "R · Ritual"), none: tr("No V/S/M", "Sin V/S/M")
 };
 const labels = {
  action: tr("Action", "Acción"), bonus: tr("Bonus action", "Acción adicional"),
  free: tr("Free action", "Acción gratuita"), full: tr("Full turn", "Turno completo"),
  reaction: tr("Reaction", "Reacción"), other: tr("Special", "Especial")
 };
 const types = {
  attack: tr("Attack", "Ataque"), save: tr("Save", "Salvación"), heal: tr("Healing", "Curación"),
  damage: tr("Damage", "Daño"), check: tr("Check", "Prueba"), summon: tr("Summon", "Invocación")
 };
 const state = bookView(app,actor);
 const bar = el("div", "jjk-spell-filters");
 const query = el("input");
 query.type = "search";
 query.placeholder = tr("Find technique or summon", "Buscar técnica o invocación");
 query.value = state.query;
 query.setAttribute("aria-label", query.placeholder);
 const select = el("select");
 select.setAttribute("aria-label", tr("Component", "Componente"));
 for (const [key, title] of Object.entries({ "": tr("All components", "Todos los componentes"), ...parts,
     unspecified: tr("V/S/M unspecified", "V/S/M sin indicar") })) {
  const choice = el("option", "", title);
  choice.value = key;
  select.append(choice);
 }
 select.value = state.part;
 const result = el("small", "jjk-spell-count");
 result.setAttribute("role", "status");
 const resize = button("", () => {
  state.large = !state.large;
  updateSize();
 });
 function updateSize() {
  panel.dataset.large = String(!!state.large);
  resize.setAttribute("aria-expanded", panel.dataset.large);
  resize.textContent = state.large ? tr("Reduce", "Reducir") : tr("Expand", "Ampliar");
 }
 updateSize();
 const reset=button(tr("Clear filters","Limpiar filtros"),()=>{
  state.query=query.value="";
  state.part=select.value="";
  state.onlyAvailable=available.checked=false;
  filter();
  query.focus?.({preventScroll:true});
 });
 reset.className="jjk-clear-filters";
 // Sealed Ink 2.0: order, view and availability. Order and view are client preferences; the toggle is per window.
 state.sort ??= readPref("sheetSpellSort");
 state.view ??= readPref("sheetSpellView");
 state.onlyAvailable ??= false;
 const sort = el("select", "jjk-si-sort");
 sort.setAttribute("aria-label", game.i18n.localize("JJK5E.SealedInk2.Book.Sort"));
 for (const mode of ["level", "name", "cost", "action", "custom"]) {
  const choice = el("option", "", game.i18n.localize("JJK5E.SealedInk2.Choice." + mode));
  choice.value = mode;
  sort.append(choice);
 }
 sort.value = state.sort;
 const views = el("div", "jjk-si-views");
 views.setAttribute("role", "group");
 views.setAttribute("aria-label", game.i18n.localize("JJK5E.SealedInk2.Book.View"));
 const viewButtons = ["list", "cards"].map(mode => {
  const b = button(game.i18n.localize("JJK5E.SealedInk2.Book.View" + (mode === "list" ? "List" : "Cards")), () => {
   state.view = mode;
   game.settings.set(ID, "sheetSpellView", mode).catch(() => null);
   paintView();
  });
  b.dataset.view = mode;
  views.append(b);
  return b;
 });
 function paintView() {
  panel.dataset.view = state.view;
  for (const b of viewButtons) b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
 }
 paintView();
 const availableLabel = el("label", "jjk-si-only-available");
 const available = el("input");
 available.type = "checkbox";
 available.checked = !!state.onlyAvailable;
 availableLabel.append(available, el("span", "", game.i18n.localize("JJK5E.SealedInk2.Book.OnlyAvailable")));
 bar.append(query, select, result, resize, reset, sort, views, availableLabel);
 panel.append(bar);
 const grouped = new Map();
 const recent = recentKeys(actor.uuid);
 if (recent.length) {
  const byKey = new Map(rows.map(row => [rowKey(row), row]));
  const list = recent.map(key => byKey.get(key)).filter(Boolean);
  if (list.length) grouped.set("recent", list);
 }
 for (const row of rows) {
  const key = groupFor(row);
  if (!grouped.has(key)) grouped.set(key, []);
  grouped.get(key).push(row);
 }
 const groups = [];
 for (const [key, title] of [["recent", game.i18n.localize("JJK5E.SealedInk2.Book.Recent")],
                             ["summon", tr("Shikigami & summons", "Shikigamis e invocaciones")],
                             ["slots", tr("Abilities by level", "Habilidades por nivel")],
                             ["reaction", tr("Reactions", "Reacciones")],
                             ["special", tr("Triggers and special uses", "Disparadores y usos especiales")],
                             ["passives", tr("Passive features", "Pasivas")],
                             ["reversalSpells", tr("Reversal spells", "Hechizos de reversión")],
                             ["domains", tr("Domain expansions", "Expansiones de dominio")]]) {
  const subset = grouped.get(key);
  if (!subset) continue;
  const section = el("details", "jjk-technique-shortcuts");
  section.dataset.section = key;
  state.expanded[key] ??= previous?.querySelector(`[data-section="${key}"]`)?.open ?? (key === "summon");
  section.open = state.expanded[key];
  section.addEventListener("toggle", () => {
   if (section.isConnected && !state.part && !searchKey(state.query)) state.expanded[key] = section.open;
  });
  const heading = el("summary");
  section.append(heading);
  const entries = [];
  for (const row of subset) {
   const entry = makeSpellRow(app, actor, row, { parts, labels, types });
   entry.row = row;
   section.append(entry.line);
   entries.push(entry);
  }
  groups.push({ section, heading, entries, key, title });
  panel.append(section);
 }
 /** Reorder the rows of each group (not Recent, which stays newest first). Only on a change of order, not per keystroke. */
 function reorder() {
  const favorites = new Set(favoriteKeys().filter(k => k.includes(":" + actor.uuid + ":")).map(k => k.split(":").slice(-2).join("/")));
  for (const { section, entries, key } of groups) {
   if (key === "recent") continue;
   const byRow = new Map(entries.map(e => [e.row, e]));
   for (const row of sortRows(entries.map(e => e.row), state.sort, { favorites })) section.append(byRow.get(row).line);
  }
 }
 function filter() {
  const needle = searchKey(state.query);
  reset.hidden=!(state.part || state.query || state.onlyAvailable);
  const showBlocked = readPref("sheetShowBlocked") && !state.onlyAvailable;
  let total = 0;
  for (const { section, heading, entries, key, title } of groups) {
   let count = 0;
   for (const entry of entries) {
    const blocked = entry.line.dataset.available === "false";
    entry.line.hidden = !matchesParts(entry.parts, state.part) || !entry.text.includes(needle) || (blocked && !showBlocked);
    if (!entry.line.hidden) count++;
   }
   // Recent repeats rows from the other groups: it does not add to the total.
   if (key !== "recent") total += count;
   section.hidden = !count;
   heading.textContent = title + " (" + count + ")";
   section.open = state.part || needle ? count > 0 : state.expanded[key];
  }
  result.textContent = total ? total + " / " + rows.length : tr("No matches", "Sin coincidencias");
 }
 query.addEventListener("input", event => { event.stopPropagation(); state.query = query.value; filter(); });
 query.addEventListener("change", event => event.stopPropagation());
 select.addEventListener("change", event => { event.stopPropagation(); state.part = select.value; filter(); });
 sort.addEventListener("change", event => {
  event.stopPropagation();
  state.sort = sort.value;
  game.settings.set(ID, "sheetSpellSort", sort.value).catch(() => null);
  reorder();
  filter();
 });
 available.addEventListener("change", event => { event.stopPropagation(); state.onlyAvailable = available.checked; filter(); });
 reorder();
 filter();
}

export function enhanceNativeSpellbook(app, root) {
 const actor = liveActor(app);
 const spells = root.querySelector('.tab[data-tab="spells"]');
 if (waitForSpellTab(app, root, actor?.isOwner ? spells : null)) return;
 const techniqueSpells = [];
 const previous = spells?.querySelector(".jjk-native-spellbook");
 const sections = actor?.isOwner && spells && spellbookSections(actor, api(), techniqueSpells);
 if (!sections) {
  previous?.remove();
  return;
 }
 const innate = spells.querySelector('.items-section[data-method="technique"]');
 const visibleInnate = new Set(Array.from(innate?.querySelectorAll("li.item[data-item-id]") ?? [], row => row.dataset.itemId));
 const creativity = api()?.creativityState?.(actor) ?? null;
 const shortcuts = techniqueShortcuts(actor, api(), techniqueSpells, creativity);
 for (const row of shortcuts) if (row.reversal) visibleInnate.add(row.itemId);
 const entries = Object.entries(sections)
  .filter(([key]) => key !== "summons")
  .filter(([key, items]) => key === "rct" || actor.type === "character" || items.length)
  .map(([key, items]) => [key, key === "reversals" ? items.filter(item => !visibleInnate.has(item.id)) : items]);
 const activities = combatRows(actor, api(), new Set(entries.flatMap(([, items]) => items.map(item => item.id))))
  .filter(row => row.direct);
 const canSync = Boolean(flag(actor, "technique") || docs(actor.items).some(item => item.flags?.[ID]?.techniqueRoot));
 const storages = api()?.techniqueStorages?.(actor) ?? [];
 // Recently used is part of what the panel shows: a new use redraws it.
 const signature = JSON.stringify([actor.uuid, game.i18n.lang, canSync, creativity, shortcuts, activities, storages, recentKeys(actor.uuid), ...entries.map(([key, items]) =>
  [key, sections[key].length, items.map(item => [item.id, item.name])])]);
 if (bookSignatures.get(previous) === signature) return;
 const panel = el("section", "jjk-native-spellbook");
 bookSignatures.set(panel, signature);
 mountBookHeader(panel,app,actor,shortcuts.length,Boolean(canSync || creativity || shortcuts.length ||
   entries.some(([,items])=>items.length) || storages.length));
 if (canSync || creativity) {
  const tools = el("div", "jjk-workspace-tools");
  if (canSync) addCommands(tools, app, actor.uuid, [[tr("Sync technique", "Sincronizar técnica"), "syncTechniqueNow"]]);
  if (creativity) {
   const count = creativity.known.length + "/" + creativity.limit;
   addCommands(tools, app, actor.uuid, [[tr("Technique Creativity", "Creatividad técnica") + " · " + count, "configureCreativity"]]);
   for (const key of ["empowered","seeking"]) {
    if (!creativity.active?.includes(key)) continue;
    const active = creativity.armed?.includes(key) ?? false;
    const text = game.i18n.localize("JJK5E.Creativity."+key);
    const toggle = command(app,actor.uuid,(active?"✓ ":"")+text,"launchCreativity",[key]);
    if (!toggle) continue;
    toggle.setAttribute("aria-pressed",String(active));
    toggle.title = active ? tr("Cancel the prepared reroll","Cancelar la repetición preparada") :
     key === "empowered" ? tr("Prepare a damage reroll · 1 CE","Preparar repetición de daño · 1 EM") :
     tr("Prepare a missed attack reroll · 2 CE","Preparar repetición de ataque fallido · 2 EM");
    tools.append(toggle);
   }
   // The other options start a cast: every eligible technique, reversals, reactions and on-hit casts included.
   for (const key of creativity.active ?? []) {
    if (key === "empowered" || key === "seeking") continue;
    const launch = command(app,actor.uuid,game.i18n.localize("JJK5E.Creativity."+key),"launchCreativity",[key]);
    if (!launch) continue;
    launch.title = tr("Choose the technique to cast with this modification","Elegir la técnica que se lanza con esta modificación");
    tools.append(launch);
   }
   if (creativity.known.length > creativity.limit) tools.append(el("small","",tr("Review choices after level change","Revisa las opciones al cambiar de nivel")));
  }
  panel.append(tools);
 }
 drawTechniqueShortcuts(panel, previous, app, actor, shortcuts);
 const labels = { rct: tr("Reverse Cursed Technique (RCT)", "Energía inversa (RCT)"), reversals: "Reversals" };
 for (const [key, items] of entries) {
  if (!items.length) continue;
  const section = el("details", "jjk-workspace-list");
  section.dataset.section = key;
  section.open = previous?.querySelector(`[data-section="${key}"]`)?.open ?? false;
  section.append(el("summary", "", labels[key]));
  if (items.length) drawItems(section, app, actor, items, (line, item) => {
   for (const row of activities.filter(activity => activity.itemId === item.id)) {
    const run = button(row.name, event => ownerAction(app, actor.uuid, current => useCombatActivity(current, api(), row, { event })));
    run.disabled = !row.allowed;
    line.append(run);
   }
  });
  if (key==="rct") addCommands(section,app,actor.uuid,[[tr("RCT controls","Controles de RCT"),"openPanel",["body"]]]);
  panel.append(section);
 }
 // Storages kept by a technique (Transfigured Creatures, cursed spirits): in the spells tab, next to its spells.
 for (const store of storages) {
  const section = el("details", "jjk-workspace-list jjk-technique-storage");
  section.dataset.section = store.key;
  section.open = previous?.querySelector(`[data-section="${store.key}"]`)?.open ?? false;
  const title = store.key === "transfig" ? tr("Transfigured creatures", "Criaturas transfiguradas") : tr("Cursed spirits", "Espíritus malditos");
  section.append(el("summary", "", `${title} · ${store.count}${store.cap !== null ? ` / ${store.cap}` : ""}`));
  section.append(el("p", "jjk-workspace-muted", store.key === "transfig"
   ? tr("Extract, store or release them. A creature your Idle Transfiguration drops to 0 HP can be transfigured from the chat card.", "Sácalas, guárdalas o libéralas. Una criatura que tu Idle Transfiguration deja a 0 PG se puede transfigurar desde la tarjeta del chat.")
   : tr("Absorb, summon, unsummon or exorcise your cursed spirits.", "Absorbe, invoca, retira o exorciza tus espíritus malditos.")));
  addCommands(section, app, actor.uuid, [[tr("Open storage", "Abrir almacenamiento"), store.method]]);
  panel.append(section);
 }
 const focused = previous?.contains?.(document.activeElement) && document.activeElement;
 const filter = focused?.matches?.(".jjk-spell-filters input, .jjk-spell-filters select") ? focused : null;
 if (previous) {
  const offset = previous.scrollTop;
  previous.replaceWith(panel);
  panel.scrollTop = offset;
 } else spells.prepend(panel);
 if (filter) {
  const next = panel.querySelector(".jjk-spell-filters " + (filter.tagName === "SELECT" ? "select" : "input"));
  next?.focus({ preventScroll:true });
  if (filter.selectionStart != null) next?.setSelectionRange(filter.selectionStart, filter.selectionEnd);
 }
}

function favoriteKey(actor,row){
 return [game.world?.id ?? "world",game.user?.id ?? "user",actor.uuid,row.itemId,row.id].join(":");
}
function favoriteKeys(){return game.settings.get(ID,"sealedFavorites")??[];}
function visibleChatMessage(uuid){
 if(typeof uuid!=="string"||!/^ChatMessage\.[a-zA-Z0-9]+$/.test(uuid))return null;
 const message=game.messages?.get(uuid.slice("ChatMessage.".length));
 return message?.visible===true&&message.isContentVisible===true?message:null;
}
async function openEnergyCard(app,actorUuid,uuid){
 const message=ownerAction(app,actorUuid,()=>visibleChatMessage(uuid));
 if(!message)return ui.notifications.warn(tr("This chat card is no longer available.","Esta tarjeta de chat ya no está disponible."));
 await ui.chat?.activate?.();
 const card=ui.chat?.element?.querySelector?.('[data-message-id="'+message.id+'"]');
 if(card){card.scrollIntoView({block:"center"});return;}
 // Older messages may not be loaded in the chat view. Show the native rendering for reference.
 const preview=await message.renderHTML?.({canDelete:false});
 if(!preview||!ownerAction(app,actorUuid,()=>visibleChatMessage(uuid)))return;
 await foundry.applications.api.DialogV2.prompt({classes:["jjk5e-ui","jjk5e-dialog"],
  window:{title:tr("Chat card","Tarjeta de chat"),resizable:true},rejectClose:false,
  content:"<div inert>"+preview.outerHTML+"</div>",
  ok:{label:tr("Close","Cerrar")}
 });
}
function drawEnergyHistory(target,app,actor,s){
 const entries=api()?.ceHistory?.(actor)??[];
 const section=el("details","jjk-workspace-list");
 section.open=!!s.historyOpen;
 section.addEventListener("toggle",()=>{s.historyOpen=section.open;});
 section.append(el("summary","",tr("Cursed energy history","Historial de energía maldita")));
 const undo=api()?.ceUndoAvailable?.(actor);
 if(undo){
  const amount=Number(undo.amount)||0,sign=amount<0?"−":"+";
  const undoButton=button(tr("Undo: ","Deshacer: ")+(undo.label||tr("last change","último cambio"))+" ("+sign+Math.abs(amount)+" "+tr("CE","EM")+")",
   async()=>{
    undoButton.disabled=true;
    try {
     if(await ownerAction(app,actor.uuid,current=>api()?.undoLastCE?.(current,undo.id))) await app?.render?.();
    } finally { undoButton.disabled=false; }
   });
  undoButton.classList.add("jjk-undo-ce");
  section.append(undoButton);
 }
 if(!entries.length)section.append(el("p","jjk-workspace-muted",tr("No recorded changes.","Sin cambios registrados.")));
 const states={reserved:tr("Reserved","Reservada"),review:tr("Under review","En revisión"),refunded:tr("Refunded","Devuelta"),committed:tr("Spent","Gastada")};
 for(const entry of entries){
  const amount=Number(entry.amount)||0,sign=entry.state==="refunded"||amount<0?"+":"−";
  const row=el("div","jjk-workspace-entry");
  row.append(el("strong","",entry.label||tr("Cursed energy","Energía maldita")),
    el("small","",[sign+Math.abs(amount)+" "+tr("CE","EM"),states[entry.state],entry.balance==null?"":tr("Balance: ","Saldo: ")+entry.balance,
      entry.time?new Date(entry.time).toLocaleString(game.i18n.lang):""].filter(Boolean).join(" · ")));
  if(visibleChatMessage(entry.cardUuid))row.append(button(tr("Chat card","Tarjeta de chat"),
   ()=>openEnergyCard(app,actor.uuid,entry.cardUuid)));
  section.append(row);
 }
 target.append(section);
}
function drawActivities(target,app,actor,s,rows,onlyTechniques=false){
 const techniques=new Set(docs(actor.items).filter(i=>i.flags?.jjk5e?.technique||i.flags?.jjk5e?.techniqueRoot).map(i=>i.id));
 const key=r=>r.itemId+"/"+r.id;
 const kinds=[["all",tr("All","Todas")],["action",tr("Action","Acción")],["bonus",tr("Bonus","Adicional")],["reaction",tr("Reaction","Reacción")],["free",tr("Free","Libre")],["full",tr("Full turn","Turno completo")],["other",tr("Other","Otras")]];
 const controls=el("div","jjk-workspace-tools"),search=el("input",""),filter=el("select","");
 search.type="search";search.value=s.query;search.placeholder=tr("Search actions","Buscar acciones");search.setAttribute("aria-label",search.placeholder);
 filter.setAttribute("aria-label",tr("Action type","Tipo de acción"));for(const [k,n] of kinds){const o=el("option","",n);o.value=k;filter.append(o);}filter.value=s.kind;
 const list=el("div","jjk-workspace-list");
 const favorites=button(tr("Favorites only","Solo favoritos"),()=>{
  s.onlyFavorites=!s.onlyFavorites;favorites.setAttribute("aria-pressed",String(s.onlyFavorites));paint();
 });
 favorites.setAttribute("aria-pressed",String(!!s.onlyFavorites));const status=searchStatus();
 const reset=button(tr("Reset filters","Limpiar filtros"),()=>{
  s.query=search.value="";s.kind=filter.value="all";s.onlyFavorites=false;
  favorites.setAttribute("aria-pressed","false");paint();search.focus();
 });
 clearOnEscape(search,()=>{s.query=search.value="";paint();});
 controls.append(search,filter,favorites,reset,status);target.append(controls,list);
 // Rows belong only to this workspace snapshot. Keep the same controls while typing.
 const labels=new Map(rows.map(r=>[r,searchKey(r.name+" "+r.itemName)]));
 const controlsByRow=new Map();
 const empty=el("p","jjk-workspace-muted",tr("No matching activities.","Sin actividades coincidentes."));
 let sorted,allKeys,shownKeys,lastOrder;
 function paint(){
  const q=searchKey(s.query);
  const saved=new Set(favoriteKeys());
  if(lastOrder!==s.order || !sorted){
   lastOrder=s.order;
   sorted=orderActivities(rows,s.order);
   allKeys=sorted.map(key);
  }
  const shown=sorted.filter(r=>(!onlyTechniques||techniques.has(r.itemId))&&(!s.onlyFavorites||saved.has(favoriteKey(actor,r)))&&
    (s.kind==="all"||r.kind===s.kind)&&(!q||labels.get(r).includes(q)));
  reset.disabled=!(s.query||s.kind!=="all"||s.onlyFavorites);
  status.textContent=tr("Matches","Resultados")+" · "+shown.length;
  shownKeys=shown.map(key);
  const visible=[];
  for(const row of shown){
   const id=key(row),favorite=favoriteKey(actor,row),selected=saved.has(favorite);
   const cached=controlsByRow.get(row);
   if(cached){
    cached.up.disabled=shownKeys[0]===id;
    cached.down.disabled=shownKeys.at(-1)===id;
    if(cached.star.getAttribute("aria-pressed")!==String(selected)){
     cached.star.textContent=selected?"★":"☆";
     cached.star.setAttribute("aria-pressed",String(selected));
    }
    visible.push(cached.line);
    continue;
   }
   const line=el("div","jjk-workspace-entry"),info=el("div","jjk-workspace-action-label");
   info.append(el("strong","",row.name),el("small","",row.itemName+" · "+(kinds.find(x=>x[0]===row.kind)?.[1]??row.kind)+(row.cost==null?"":" · "+(row.energy === "reverseCE" ? tr("Reverse CE","EM inversa") : tr("CE","EM"))+" "+row.cost+(row.variable?"+":""))+(row.range?" · "+row.range:"")));line.append(info);
   const up=button("↑",()=>{s.order=moveActivity(allKeys,id,-1,shownKeys);save(actor,s);paint();}),down=button("↓",()=>{s.order=moveActivity(allKeys,id,1,shownKeys);save(actor,s);paint();});
   up.title=tr("Move up","Subir");up.setAttribute("aria-label",up.title+" "+row.name);down.title=tr("Move down","Bajar");down.setAttribute("aria-label",down.title+" "+row.name);
   up.disabled=shownKeys[0]===id;down.disabled=shownKeys.at(-1)===id;
   const star=button(selected?"★":"☆",()=>ownerAction(app,actor.uuid,async ()=>{
    const keys=favoriteKeys();
    await game.settings.set(ID,"sealedFavorites",keys.includes(favorite)?keys.filter(k=>k!==favorite):[...keys,favorite]);
    paint();
   }));
   star.setAttribute("aria-pressed",String(selected));star.setAttribute("aria-label",tr("Toggle favorite","Alternar favorito")+" "+row.name);
   // Fixed action columns: rows with and without Use keep their buttons in the same place.
   const actions=el("div","jjk-workspace-actions");
   const inspect=button(tr("Inspect","Consultar"),()=>openDocument(app,actor.uuid,"item",row.itemId));
   inspect.setAttribute("aria-label",inspect.textContent+" · "+row.itemName+" · "+row.name);
   actions.append(star,up,down,inspect);
   if(row.direct&&row.allowed){const run=button(tr("Use","Usar"),event=>ownerAction(app,actor.uuid,a=>useCombatActivity(a,api(),row,{event})));run.classList.add("jjk-si-use");actions.append(run);}
   line.append(actions);
   if(!row.allowed){
    const why=reasonInfo(row);
    const note=el("small","jjk-workspace-muted jjk-si-availability",why?.label??tr("Blocked by current turn or world rules","Bloqueada por el turno actual o las reglas del mundo"));
    if(why){note.dataset.reason=why.key;note.dataset.tooltip=why.detail;}
    info.append(note);
   }
   else if(!row.direct)info.append(el("small","jjk-workspace-muted jjk-workspace-route",tr("Uses native trigger or Domain HUD","Requiere flujo nativo o panel de dominio")));
   controlsByRow.set(row,{line,up,down,star});
   visible.push(line);
  }
  if(!visible.length) visible.push(empty);
  // Leave unchanged nodes connected, preserving focus and pending action guards.
  if(typeof list.insertBefore!=="function"){list.replaceChildren(...visible);return;}
  const keep=new Set(visible);
  for(const node of [...list.children]) if(!keep.has(node)) node.remove();
  visible.forEach((node,i)=>{if(list.children[i]!==node)list.insertBefore(node,list.children[i]??null);});
 }
 search.addEventListener("input",()=>{s.query=search.value;paint();});filter.addEventListener("change",()=>{s.kind=filter.value;paint();});paint();
 target.append(el("small","jjk-workspace-muted",tr("Reactions and special activities use the native sheet or JJK panel. Ordering is personal, not mechanical.","Las reacciones y actividades especiales usan la hoja nativa o el panel JJK. El orden es personal, no mecánico.")));
}
function drawSummons(target,app,actor,model,resources){
 const list=linkedEntities(actor,canvas?.scene?.tokens,game.user);
 for(const token of list){
  const row=el("div","jjk-workspace-entry");row.append(el("strong","",token.name),button(tr("Sheet","Ficha"),()=>ownerAction(app,actor.uuid,a=>{
    const current=linkedEntities(a,canvas?.scene?.tokens,game.user).find(t=>t.id===token.id);
    return current?.actor?.sheet?.render({force:true});
  })));
  if(token.actor.isOwner)row.append(button(tr("Select","Seleccionar"),()=>ownerAction(app,actor.uuid,a=>{
    const current=linkedEntities(a,canvas?.scene?.tokens,game.user).find(t=>t.id===token.id);
    if(current?.actor?.isOwner)current.object?.control({releaseOthers:true});
  })));
  target.append(row);
 }
 if(!list.length)target.append(el("p","jjk-workspace-muted",tr("No visible linked summons in this scene.","Sin invocaciones vinculadas visibles en esta escena.")));
 addCommands(target,app,actor.uuid,[[tr("Summon controls","Control de invocaciones"),"openPanel",["summon"]],[tr("Customize","Personalizar"),"customizeShikigami"]]);
 target.append(el("h4","",tr("Storage / containers","Almacenamiento / contenedores")));
 const storageIds=new Set(resources(actor).map(i=>i.id));
 drawItems(target,app,actor,model.items.filter(i=>i.container||storageIds.has(i.id)));
 target.append(el("small","jjk-workspace-muted",tr("Native containers and owned JJK storage resources. CE transfer requires an applicable rule or activity; no universal transfer is assumed.","Contenedores nativos y recursos JJK propios. La transferencia de EM requiere una regla o actividad aplicable; no se presupone transferencia universal.")));
 addCommands(target,app,actor.uuid,[[tr("CE controls","Controles de EM"),"openPanel",["combat"]]]);
}
export function enhanceActorWorkspace(app,root,active,resources=()=>[]){
 const actor=liveActor(app),old=root.querySelector(".jjk-actor-workspace");
 // Only the selectable Sealed Ink sheet classes get the workspace: default native sheets keep their own layout.
 if(!active||app?.constructor?.jjkSealedInk!==true||!actor?.isOwner||!["character","npc"].includes(actor.type)){old?.remove();return false;}
 // Issue #23: inside the sheet's own JJK tab when the Sealed Ink class provides it; the strip above the
 // native tab body is only a fallback for a sheet without that tab.
 const tabHost=root.querySelector('.tab[data-tab="jjk"] .jjk-tab-host');
 const host=tabHost??root.querySelector(".sheet-body .main-content > .tab-body");
 const inTab=!!tabHost;
 const engine=api();
 // A limited or unfamiliar sheet keeps its own layout and the existing fallback controls.
 if(!host||!engine){old?.remove();return false;}
 const s=getState(app,actor);
 const tabs=actor.type==="npc"?[["combat",tr("Actions","Acciones")],["traits",tr("Traits","Rasgos")],["effects",tr("Effects","Efectos")],["summon",tr("Link / storage","Vínculo / almacén")],["body",tr("Body","Cuerpo")],["inventory",tr("Inventory","Inventario")],["domain",tr("Domain","Dominio")]]:
    [["combat",tr("Combat","Combate")],["technique",tr("Technique","Técnica")],["progression",tr("Progression","Progresión")],["body",tr("Body & soul","Cuerpo y alma")],["inventory",tr("Inventory","Inventario")],["vows",tr("Vows","Votos")],["summon",tr("Summons","Invocaciones")],["domain",tr("Domain","Dominio")],["effects",tr("Effects","Efectos")]];
 tabs.push(["search",tr("Search","Buscar")]);
 if(!tabs.some(([id])=>id===s.tab))s.tab=null;
 // In the JJK tab there is no "native" view to show: the rail holds the native tabs. Show the first section.
 const shown=s.tab??(inTab?tabs[0][0]:null);
 const m=shown?workspaceModel(actor,engine):null;
 const links=shown==="summon"?linkedEntities(actor,canvas?.scene?.tokens,game.user).map(t=>[t.id,t.name,t.actor?.isOwner]):[];
 const list=shown==="combat"||shown==="technique"?combatRows(actor,engine):null;
 const output=shown==="combat"?engine.outputStatus?.(actor):null;
 const index=shown==="search"?sheetIndex(actor):null;
 const signature=JSON.stringify([actor.uuid,inTab,shown,m,list,index,shown==="combat"?engine.ceHistory?.(actor):null,output,links,game.user.isGM]);
 const sameApp=workspaceOwners.get(old)===app;
 if(sameApp&&old?.parentElement===host&&old.dataset.signature===signature)return true;
 const focused=document.activeElement;
 const sameWorkspace=old?.parentElement===host&&old.dataset.actorUuid===actor.uuid;
 const hasFocus=sameWorkspace&&old.contains(focused);
 // Don't replace a search field or select that is in use during a live actor update.
 if(sameApp&&hasFocus&&focused.matches("input,select")){
  if(!old.dataset.refreshPending){
   old.dataset.refreshPending="true";
   old.addEventListener("focusout",()=>{
    delete old.dataset.refreshPending;
    queueMicrotask(()=>enhanceActorWorkspace(app,root,active,resources));
   },{once:true});
  }
  return true;
 }
 const shell=el("section","jjk-actor-workspace");
 workspaceOwners.set(shell,app);
 shell.dataset.signature=signature;
 shell.dataset.actorUuid=actor.uuid;
 shell.dataset.mode=inTab?"tab":"strip";
 shell.dataset.entity=actor.type==="npc"?"npc":"character";
 const nav=el("nav","jjk-workspace-tabs");
 nav.setAttribute("aria-label",tr("JJK tools","Herramientas JJK"));
 const pick=id=>{
  const current=liveActor(app);
  if(!shell.isConnected||current?.uuid!==actor.uuid||!current.isOwner)return;
  if(id===null&&inTab){
   // Back to the native tab the player came from (or the sheet's first tab): the rail stays the only tab bar.
   const back=app._jjkLastNativeTab&&app._jjkLastNativeTab!=="jjk"?app._jjkLastNativeTab:null;
   const first=root.querySelector('nav.tabs [data-tab]:not([data-tab="jjk"])')?.dataset.tab;
   if(typeof app.changeTab==="function"&&(back??first))app.changeTab(back??first,"primary");
   root.querySelector('nav.tabs [data-tab="'+(back??first)+'"]')?.focus?.();
   return;
  }
  s.tab=id;
  save(current,s);
  enhanceActorWorkspace(app,root,true,resources);
  root.querySelector('.jjk-actor-workspace [data-section="'+(id??"native")+'"]')?.focus();
 };
 for(const [id,label] of [[null,inTab?tr("Back to sheet","Volver a la ficha"):tr("Native sheet","Ficha nativa")],...tabs]){
  const b=button(label,()=>pick(id));
  b.dataset.section=id??"native";
  b.setAttribute("aria-pressed",String(inTab?shown===id:s.tab===id));
  if(id===null&&inTab)b.classList.add("jjk-workspace-back");
  nav.append(b);
 }
 nav.addEventListener("keydown",event=>{
  const keys={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1};
  if(!(event.key in keys)&&event.key!=="Home"&&event.key!=="End")return;
  const buttons=[...nav.children],index=buttons.indexOf(event.target);
  if(index<0)return;
  const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+keys[event.key]+buttons.length)%buttons.length;
  event.preventDefault();
  event.stopPropagation();
  buttons[next].focus();
 });
 shell.append(nav);
 if(shown){
  shell.addEventListener("keydown",event=>{
   if(event.key!=="Escape"||event.defaultPrevented||event.target.matches("input,select,textarea"))return;
   event.preventDefault();
   event.stopPropagation();
   pick(null);
  });
  const content=el("div","jjk-workspace-content");content.setAttribute("aria-label",tabs.find(t=>t[0]===shown)?.[1]??"");
  if(shown==="combat"){
   drawEnergyControls(content,app,actor,m,engine);
   addCommands(content,app,actor.uuid,[[tr("Combat engine","Motor de combate"),"openPanel",["combat"]],
    ...(m.ce!==null?[[tr("Maximum Output","Máxima potencia"),"configureMaximumOutput"]]:[])]);
   if(output)content.append(el("p","jjk-workspace-muted",output));
   drawActivities(content,app,actor,s,list);
   if(m.ce!==null)drawEnergyHistory(content,app,actor,s);
  }
  else if(shown==="technique"){addCommands(content,app,actor.uuid,[[tr("Choose technique","Elegir técnica"),"chooseTechnique"],[tr("Sync technique","Sincronizar técnica"),"syncTechniqueNow"],["Reversals","openReversals"],...(game.user?.isGM ? [[tr("Grant from compendium (GM)","Conceder desde compendio (DJ)"),"openGMGrant"]] : [])]);drawActivities(content,app,actor,s,list,true);drawItems(content,app,actor,m.items.filter(i=>i.technique));}
  else if(shown==="search")drawSheetSearch(content,app,actor,s,index);
  else if(shown==="traits")drawItems(content,app,actor,m.items.filter(i=>i.type==="feat"||i.technique));
  else if(shown==="effects"){for(const e of m.effects){const row=el("div","jjk-workspace-entry");row.append(el("span","",e.name),button(tr("Inspect","Consultar"),()=>openDocument(app,actor.uuid,"effect",e.id)));content.append(row);}if(!m.effects.length)content.append(el("p","jjk-workspace-muted",tr("No active effects.","Sin efectos activos.")));}
  else if(shown==="progression"){
   const count=m.breakthroughs===null?"":` (${m.breakthroughs})`;
   addCommands(content,app,actor.uuid,[[tr("Creation","Creación"),"createCharacterWizard"],[tr("Level up","Subir nivel"),"levelUp"],
    [tr("Career","Carrera"),"openCareer"],[tr("Breakthroughs","Avances")+count,"openBreakthroughs"]]);
   if(game.user.isGM)addCommands(content,app,actor.uuid,[[tr("Record breakthroughs","Registrar avances"),"recordManualBreakthroughs"]]);
   drawItems(content,app,actor,m.items.filter(i=>["class","race","background","feat"].includes(i.type)));
  }
  else if(shown==="body"){content.append(el("p","",tr("Soul awareness: ","Percepción del alma: ")+m.soul));const injured=Object.entries(m.limbs).filter(([,status])=>status&&status!=="ok");
  for(const [limb,status] of injured)content.append(el("p","",game.i18n.localize("JJK5E.Limb."+limb)+" · "+game.i18n.localize("JJK5E.Limb."+status)+(m.limbCauses[limb]?.cause==="soul"?" · "+game.i18n.localize("JJK5E.Limb.Soul"):"")));
  if(!injured.length)content.append(el("p","jjk-workspace-muted",tr("No limb damage.","Sin daño en extremidades.")));addCommands(content,app,actor.uuid,[[tr("Body / RCT controls","Controles cuerpo / RCT"),"openPanel",["body"]]]);}
  else if(shown==="inventory")drawItems(content,app,actor,m.items.filter(i=>["weapon","equipment","consumable","tool","loot","container"].includes(i.type)));
  else if(shown==="vows")addCommands(content,app,actor.uuid,[[tr("Binding vows","Votos vinculantes"),"openVows"]]);
  else if(shown==="domain")addCommands(content,app,actor.uuid,[[tr("Domain HUD","Panel de dominio"),"openDomainHUD"],[tr("Combat engine","Motor de combate"),"openPanel",["combat"]]]);
  else if(shown==="summon")drawSummons(content,app,actor,m,resources);
  if(game.user.isGM&&shown==="combat")addCommands(content,app,actor.uuid,[[tr("GM controls","Controles GM"),"openPanel",["gm"]]]);
  shell.append(content);
 }
 if(old?.parentElement===host)old.replaceWith(shell);
 else {old?.remove();host.prepend(shell);}
 if(hasFocus){
  const section=focused.dataset.section??(s.tab??"native");
  const energy=focused.dataset.energyAction;
  const sameControl=energy?shell.querySelector('[data-energy-action="'+energy+'"]:not(:disabled)'):null;
  (sameControl??nav.querySelector('[data-section="'+section+'"]'))?.focus({preventScroll:true});
 }
 return true;
}
