import { previewStats, areaLabel, adjacentStep, guideName } from "./jjk-technique-preview.mjs";
import { activityNameEs } from "./jjk-technique-names-es.mjs";
import { automationNote } from "./jjk5e-technique-notes.mjs";
export { previewStats };
// Client-only technique navigation. Native activities remain responsible for targeting, payment and rolls.
const es = () => game.i18n?.lang?.startsWith("es");
const L = (en, spanish) => es() ? spanish : en;
const api = () => game.modules.get("jjk5e")?.api ?? {};
const memory = new Map(), pending = new Set(), visits = new WeakMap();
// Shared by guide and table. Release on rejection and cancellation as well as success.
export async function useFromTable(actor, activity) {
  if (!actor?.isOwner || typeof activity?.use !== "function") return false;
  const lock = keyFor(actor)+":"+activity.id;
  if (pending.has(lock)) return false;
  pending.add(lock);
  try { await activity.use({}); return true; }
  finally { pending.delete(lock); }
}
const keyFor = actor => ["jjk5e.guide", game.world?.id, game.user?.id, actor.uuid ?? actor.id].join(":");
function prefs(actor) {
  const key = keyFor(actor);
  if (!memory.has(key)) {
    let saved;
    try { saved = JSON.parse(globalThis.localStorage?.getItem(key) ?? "{}"); } catch { /* private browsing */ }
    const data = { density: "normal", confirm: 0, shortcuts: true, tab: "all", spanish: es(), ...saved };
    for (const k of ["stars", "history"]) if (!Array.isArray(data[k])) data[k] = [];
    if (memory.size >= 128) memory.delete(memory.keys().next().value);
    memory.set(key, data);
  }
  return memory.get(key);
}
function save(actor) {
  try { globalThis.localStorage?.setItem(keyFor(actor), JSON.stringify(prefs(actor))); } catch { /* session only */ }
}
export function rememberUse(activity) {
  const actor = activity?.actor ?? activity?.item?.actor;
  if (!actor?.isOwner || !activity?.item?.flags?.jjk5e?.technique || !activity.id) return;
  const data = prefs(actor);
  data.history = [activity.id, ...data.history.filter(id => id !== activity.id)].slice(0, 5);
  save(actor);
}
export function categories(act) {
  const f = act.item?.flags?.jjk5e ?? {};
  const tabs = ["all"];
  if (f.reversal) tabs.push("reverse");
  if (f.domain || f.domainActivity) tabs.push("domain");
  if (["attack","damage","save"].includes(act.type)) tabs.push("combat");
  if (act.activation?.type?.startsWith("reaction") || act.type === "heal") tabs.push("defense");
  if (tabs.length === 1 || ["summon","utility","enchant"].includes(act.type)) tabs.push("tech");
  return tabs;
}
export function moveFavorite(list, id, before) {
  if (id === before || !list.includes(before)) return list;
  const next = list.filter(x => x !== id);
  next.splice(next.indexOf(before), 0, id);
  return next;
}
export function automationDetail(flags = {}) {
  const labels = {
    automated: ["Automated","Automática"], partial: ["Partial","Parcial"],
    assisted: ["Assisted","Asistida"], manual: ["Manual","Manual"]
  };
  const label = labels[flags.automation] ?? ["Review with GM","Revisar con el DJ"];
  const note = flags.automationNotes ? automationNote(flags.automationNotes) : "";
  return [L(...label),note].filter(Boolean).join(" · ");
}
const reasons = {
  incapacitated:["Incapacitated","Incapacitado"], amplification:["Dismiss Domain Amplification","Desactiva la amplificación de dominio"],
  turnLimit:["Already used this turn","Ya se usó este turno"],
  followUp:["Requires an active prior effect or concentration","Requiere mantener el efecto previo o la concentración"],
  rct:["Check healing target and pool","Revisa el objetivo y la reserva de curación"],
  actionUsed:["Action unavailable this turn","Acción no disponible este turno"], reactionUsed:["Reaction spent","Reacción gastada"],
  domain:["Requires an open domain","Requiere dominio activo"], level:["Level too low","Nivel insuficiente"],
  energy:["Check energy and scaling","Revisa la EM y el escalado"], effect:["Check active effects","Revisa los efectos activos"],
  requirement:["Missing feature","Falta un rasgo"], uses:["No uses left","Sin usos"], summon:["Check summon requirements","Revisa la invocación"],
  burnout:["Technique burnout","Técnica agotada"], pending:["Pending CE payment","Pago de EM pendiente"], invalid:["Invalid scaling","Escalado no válido"],
  vow:["Binding vow","Voto vinculante"], restriction:["Energy restriction","Restricción de energía"], gm:["GM required","Requiere DJ"],
  inspiration:["Requires inspiration","Requiere inspiración"], fusion:["Not enough creatures","Faltan criaturas"],
  pachinko:["Check the active event","Revisa el evento activo"], goldenWeek:["Time stopped","Tiempo detenido"], detector:["Detector full","Detector lleno"]
};
export function explain(q, state) {
  if (q.warning) return q.warning;
  if (q.allowed !== false) return "";
  if (q.reason === "energy" && state?.ce && q.cost > state.ce.value)
    return L("Need ", "Necesitas ") + q.cost + L(" CE, have ", " EM, tienes ") + state.ce.value;
  return L(...(reasons[q.reason] ?? ["Unavailable", "No disponible"]));
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function button(text, title, fn) {
  const b = el("button", "jjk-ttg-btn", text);
  b.type = "button";
  b.title = title;
  b.setAttribute("aria-label", title);
  b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); fn(e); });
  return b;
}
function dropdown(label, choices, value, change) {
  const field = el("select", "jjk-ttg-select");
  field.setAttribute("aria-label", label);
  field.title = label;
  for (const [id, text] of choices) {
    const option = el("option", "", text);
    option.value = id;
    field.append(option);
  }
  field.value = value;
  field.addEventListener("change", () => change(field.value));
  return field;
}
function description(html) {
  const tpl = el("template");
  tpl.innerHTML = String(html ?? "").replace(/<\/(p|li|tr|h\d)>/gi, " ");
  return tpl.content.textContent.trim();
}
export function combatStrip(actor) {
  const state = api().combatInteractionState?.(actor);
  const bar = el("div", "jjk-ttg-strip");
  const add = (value, cls) => bar.append(el("span", cls, value));
  if (state?.ce) add(L("CE ", "EM ") + state.ce.value + "/" + state.ce.max, "energy");
  if (state?.active) {
    if (!state.ownTurn) add(L("Off turn","Fuera de turno"), "muted");
    for (const [key,label] of [["action", L("Action","Acción")],["bonus",L("Bonus","Adicional")],["reaction",L("Reaction","Reacción")]]) {
      if (!state.ownTurn && key !== "reaction") continue;
      add((state[key] == null ? "· " : state[key] ? "× " : "✓ ") + label, state[key] ? "spent" : key);
    }
    if (state.attacks) add(L("Attacks ","Ataques ") + state.attacks.available + "/" + state.attacks.max, "attack");
  }
  if (actor?.statuses?.has?.("concentrating") || actor?.concentration?.items?.size) add(L("Concentration","Concentración"),"active");
  if (api().techniqueBurnout?.(actor)) add(L("Burnout","Agotamiento"),"spent");
  if (state?.ce?.pending) add(L("Pending payment","Pago pendiente"),"active");
  return bar;
}
export function restoreGuide(app, content) {
  const old = visits.get(app);
  if (old && old.host === content) {
    old.host.removeEventListener?.("keydown", old.keys);
    old.scroll = content.scrollTop;
    old.focus = content.ownerDocument?.activeElement === old.input;
    old.cursor = old.input.selectionStart;
    // A folded guide can stay closed for the rest of the session. Keep only plain data.
    visits.set(app, { steps:old.steps, expanded:old.expanded, collapsed:old.collapsed,
      focus:old.focus, cursor:old.cursor, scroll:old.scroll });
  }
}
export function bindGuide({app, root, bar, entries, input, apply, actor, host}) {
  if (!actor?.isOwner || !entries.length) return;
  const data = prefs(actor), prev = visits.get(app);
  const activities = new Map();
  for (const i of actor.items ?? []) {
    if (!i.flags?.jjk5e?.technique) continue;
    for (const a of i.system?.activities?.values?.() ?? []) activities.set(a.id, a);
  }
  const deck = el("div","jjk-ttg");
  const nav = el("nav","jjk-ttg-nav");
  nav.setAttribute("aria-label", L("Technique views","Vistas de técnica"));
  const controls = el("div","jjk-ttg-controls");
  const settings = el("div","jjk-ttg-prefs");
  settings.hidden = true;
  const strip = combatStrip(actor);
  const context={localize:true,...(api().techniquePreviewContext?.(actor)??{data:actor.system})};
  const state = api().combatInteractionState?.(actor);
  const tabs = new Map();
  const session = { host, input, steps: prev?.steps ?? {}, expanded: prev?.expanded ?? new Set(), collapsed: prev?.collapsed ?? new Set() };
  visits.set(app, session);
  bar.before(deck);
  // Include passive features and manual tasks even when the item has no native activity button.
  const scope = new Set(entries.map(e=>activities.get(e.el.querySelector(".jjk-tt-guide-use")?.dataset.arg)?.item?.flags?.jjk5e?.technique).filter(Boolean));
  const review = el("details","jjk-ttg-note");
  const notes = [];
  for (const item of actor.items ?? []) {
    const f=item.flags?.jjk5e;
    if (!scope.has(f?.technique) || item.isHidden || f.automation==="automated") continue;
    const name=f.originalName??item.name;
    const special={
      "Skill Theft":L("Manual · Choose the inherited features with the GM.","Manual · Elige los rasgos heredados con el DJ."),
      "Insect Storage":L("Partial · Use the storage panel and check item size.","Parcial · Usa el panel de almacenamiento y comprueba el tamaño del objeto."),
      "Electric Energy":L("Partial · Trigger after melee damage. The turn limit is tracked.","Parcial · Activa tras infligir daño cuerpo a cuerpo. Se controla el uso por turno."),
      "Lightning Body":L("Partial · Check the CE modifier in initiative.","Parcial · Comprueba el modificador de EM en iniciativa."),
      "Divine Dogs":L("Partial · Summon from the activity and issue commands separately.","Parcial · Invoca desde la actividad y da las órdenes por separado.")
    }[name];
    notes.push(el("p","jjk-ttg-note",item.name+" · "+(special||automationDetail(f))));
  }
  if (notes.length) review.append(el("summary","",L("Table rulings and assistance","Decisiones de mesa y automatización")+" ("+notes.length+")"),...notes);
  deck.append(strip, nav, controls, settings, ...(notes.length?[review]:[]), bar, root);
  const labels = { all:L("Guide","Guía"), stars:L("★ Favorites","★ Favoritos"), combat:L("Combat","Combate"),
    defense:L("Defense","Defensa"), tech:L("Technique","Técnica"), reverse:L("Reversal","Inversión"),
    domain:L("Domain","Dominio"), history:L("Recent","Recientes") };
  const available = new Set(["all","stars","history"]);
  const unique = new Set();
  for (const entry of entries) {
    entry.btn = entry.el.querySelector(".jjk-tt-guide-use");
    const id = entry.id = entry.btn.dataset.arg;
    const act = entry.act = actor.items?.get?.(entry.btn.dataset.itemId)?.system?.activities?.get?.(id) ?? activities.get(id);
    if (!act || unique.has(id)) { entry.skip = true; continue; }
    unique.add(id);
    entry.tabs = categories(act);
    entry.tabs.forEach(tab => available.add(tab));

  }
  if (!available.has(data.tab)) data.tab = "all";
  function refresh() {
    const order = data.tab === "stars" ? data.stars : data.tab === "history" ? data.history : null;
    const rank = id => order?.includes(id) ? order.indexOf(id) : 9999;
    for (const [id, b] of tabs) b.setAttribute("aria-pressed", String(data.tab === id));
    root.classList.toggle("jjk-ttg-sorted",!!order);
    for (const entry of entries) {
      entry.excluded = entry.skip || (order ? !order.includes(entry.id) : !entry.tabs.includes(data.tab));
      if (entry.skip) continue;
      const starred = data.stars.includes(entry.id);
      entry.star.textContent = starred ? "★" : "☆";
      entry.star.setAttribute("aria-pressed",String(starred));
      entry.el.style.order = order ? String(rank(entry.id)) : "";
      entry.el.draggable = data.tab === "stars";
      entry.source.hidden = !order;
      entry.more.hidden = data.density === "full" ? session.collapsed.has(entry.id) : !session.expanded.has(entry.id);
      entry.info.setAttribute("aria-expanded", String(!entry.more.hidden));
      entry.preview.hidden=!entry.more.hidden || !session.steps[entry.id] || !entry.preview.textContent;
    }
    deck.dataset.density = data.density;
    apply();
    empty.hidden = !order || entries.some(e => !e.excluded);
    empty.textContent = data.tab === "stars" ? L("Use ☆ to save an activity. Drag favorites to reorder.","Marca ☆ para guardar una habilidad. Arrastra los favoritos para ordenarlos.") : L("Your last five activities appear here.","Aquí aparecerán tus últimas cinco habilidades.");
    save(actor);
  }
  const empty = el("p","jjk-ttg-note");
  root.before(empty);
  function switchTo(tab) {
    data.tab = tab;
    bar.querySelector("button").click();
    tabs.get(tab)?.focus({preventScroll:true});
    refresh();
  }
  for (const [id,label] of Object.entries(labels)) {
    if (!available.has(id)) continue;
    const b = button(label,label,()=>switchTo(id));
    tabs.set(id,b);
    nav.append(b);
  }
  controls.append(dropdown(L("Density","Densidad"),[["compact",L("Compact","Compacta")],["normal","Normal"],["full",L("Expanded","Ampliada")]],data.density,v=>{ data.density=v; refresh(); }));
  const pin = button(L("Pin","Fijar"),L("Keep controls visible","Mantener controles visibles"),()=>{
    data.pin=!data.pin;
    applyPin();
    save(actor);
  });
  const header = el("div","jjk-ttg-head");
  empty.before(header);
  header.append(strip,nav,controls,settings,bar);
  function applyPin() {
    header.classList.toggle("pinned",!!data.pin);
    pin.setAttribute("aria-pressed",String(!!data.pin));
  }
  applyPin();
  const options = button(L("Options","Opciones"),L("Guide settings","Ajustes de guía"),()=>{
    settings.hidden=!settings.hidden;
    options.setAttribute("aria-expanded",String(!settings.hidden));
  });
  controls.append(pin,options);
  function checkbox(label,key,fn) {
    const wrap=el("label"), check=el("input");
    check.type="checkbox";
    check.checked=!!data[key];
    check.onchange=()=>{data[key]=check.checked; save(actor); fn?.();};
    wrap.append(check,label);
    settings.append(wrap);
  }
  checkbox(L("Shortcuts","Atajos"),"shortcuts");
  checkbox(L("Spanish text","Texto en español"),"spanish",translate);
  const confirmLabel = el("label","",L("Confirm from ","Confirmar desde "));
  const threshold = el("input");
  threshold.type="number";
  threshold.min="0";
  threshold.value=data.confirm;
  threshold.onchange=()=>{ data.confirm=Math.max(0,Math.floor(Number(threshold.value)||0)); threshold.value=data.confirm; save(actor); };
  confirmLabel.append(threshold,L(" CE (0 = off)"," EM (0 = desactivado)"));
  settings.append(confirmLabel,el("p","jjk-ttg-note",L("Ctrl+F searches • Ctrl+click saves • Shift+click configures • Right click opens details • Esc clears","Ctrl+F busca • Ctrl+clic guarda • Mayús+clic configura • Clic derecho abre detalles • Esc limpia")));
  if (api().configureMaximumOutput) settings.append(button(L("Maximum Output","Potencia máxima"),L("Configure Maximum Output","Configurar potencia máxima"),()=>api().configureMaximumOutput(actor)));
  for (const entry of entries) {
    if (entry.skip) continue;
    const {act,btn,id}=entry;
    const title=btn.firstElementChild;
    // The panel may already show the Spanish name; data-en keeps the English one for the language switch.
    entry.original=areaLabel(act,title.dataset?.en ?? title.textContent,context);
    title.textContent=guideName(entry.original,!!btn.dataset.ce);
    entry.label=entry.group.querySelector("strong");
    entry.itemName=entry.label.textContent;
    entry.source=el("strong","jjk-ttg-source",entry.itemName);
    entry.el.prepend(entry.source);
    const useLabel=L("Use","Usar");

    btn.title=useLabel;
    const row=el("div","jjk-ttg-row");
    btn.before(row);
    const more=entry.more=el("div","jjk-ttg-detail");
    const summary=el("div","jjk-ttg-note");
    const scaledPreview=entry.preview=el("div","jjk-ttg-note");
    scaledPreview.hidden=true;
    const warning=el("div","jjk-ttg-warning");
    const desc=entry.desc=el("p","jjk-ttg-note");
    entry.description=description(act.description?.value || act.item.system?.description?.value || automationNote(act.item.flags.jjk5e.automationNotes));
    desc.textContent=entry.description;
    const favorite=()=>{
      data.stars=data.stars.includes(id) ? data.stars.filter(v=>v!==id) : [...data.stars,id];
      refresh();
    };
    const toggle=()=>{
      const changed=data.density==="full" ? session.collapsed : session.expanded;
      if (changed.has(id)) changed.delete(id);
      else changed.add(id);
      refresh();
    };
    entry.star=button("☆",L("Favorite","Favorito")+" · "+entry.original,favorite);
    entry.info=button("ⓘ",L("Details","Detalles")+" · "+entry.original,toggle);
    row.append(btn,entry.info,entry.star);
    row.after(scaledPreview,warning,more);
    more.append(summary,desc,el("p","jjk-ttg-note",automationDetail(act.item.flags.jjk5e)));
    const flags=act.item.flags.jjk5e;
    const variable=Number(flags.ceSteps?.[id])>0 && act.consumption?.scaling?.allowed!==false;
    const step=()=>session.steps[id]??0;
    const limit=()=>api().techniqueLimit?.(actor,act);
    const cap=variable ? limit() : null;
    if (cap!=null && step()>cap) session.steps[id]=cap;
    const level=el("span");
    const minus=button("−",L("Decrease","Disminuir"),()=>{session.steps[id]=adjacentStep(id,step(),-1,cap); paint(); refresh();});
    const plus=button("+",L("Increase","Aumentar"),()=>{session.steps[id]=adjacentStep(id,step(),1,cap); paint(); refresh();});
    if (variable) {
      const scale=el("div","jjk-ttg-scale");
      scale.append(minus,level,plus);
      warning.before(scale);
    }
    function query(a, owner) {
      const maximum=variable ? api().techniqueLimit?.(owner,a) : null;
      if (maximum!=null && step()>maximum) return {allowed:false,reason:"invalid",warning:L("Scaling limit ","Límite de escalado ")+maximum};
      const q=api().combatInteractionActivity?.(owner,a,null,undefined,step()) ?? {};
      return {...q, warning:q.warning || api().trackers?.blockReason?.(owner,a) || api().techniqueWarning?.(owner,a)};
    }
    function paint() {
      const q=query(act,actor);

      minus.disabled=!step();
      plus.disabled=adjacentStep(id,step(),1,cap)===step();
      level.textContent="+"+step()+(cap!=null?" / "+cap:"");
      const cost=previewCost(q.cost,state?.ce?.value);
      const detail=btn.lastElementChild;
      if (cost) detail.textContent=[btn.dataset.activation==="special"?"":btn.dataset.when,cost].filter(Boolean).join(" · ");
      summary.textContent=previewStats(act,step(),q.range,context);
      if (variable && cap===0 && flags.stepsRequire?.[id]) plus.title=L("Requires ","Requiere ")+flags.stepsRequire[id];
      scaledPreview.textContent=summary.textContent;

      const blocked=explain(q,state);
      warning.textContent=blocked || q.advice || "";
      warning.hidden=!warning.textContent;
      row.dataset.status=!blocked ? step() ? "scaled" : "ready" : "blocked";
      const hint = [useLabel+" "+title.textContent,detail.textContent,warning.textContent].filter(Boolean).join(" · ");
      btn.setAttribute("aria-label",hint);
      btn.title=hint;
      row.classList.toggle("jjk-short-ce",q.reason==="energy" || (state?.ce && q.cost>state.ce.value) || false);
    }
    try { paint(); } catch (err) {
      console.warn("jjk5e | preview",id,err);
      minus.disabled=plus.disabled=true;
      warning.textContent=L("Use the native dialog","Usa el diálogo nativo");
      entry.info.disabled=true;
      continue;
    }
    const current=()=>{
      const owner=app.liveActor ?? app.actor;
      const item=owner?.items?.get?.(act.item.id) ?? Array.from(owner?.items??[]).find(i=>i.id===act.item.id);
      return owner?.isOwner ? item?.system?.activities?.get(id) : null;
    };
    async function use(configure) {
      const lock=keyFor(actor)+":"+id;
      if (pending.has(lock)) return;
      pending.add(lock);
      btn.setAttribute("aria-busy","true");
      try {
        const a=current();
        if (!a) return ui.notifications.warn(L("Activity no longer available","La habilidad ya no está disponible"));
        const q=query(a,a.item.actor);
        const reason=explain(q,api().combatInteractionState?.(a.item.actor));
        if (reason && (!configure || q.reason==="invalid")) return ui.notifications.warn(reason);
        if (data.confirm>0 && q.cost>=data.confirm && !globalThis.confirm(title.textContent+" · "+q.cost+L(" CE. Continue?"," EM. ¿Continuar?"))) return;
        if (current()!==a) return ui.notifications.warn(L("Reopen the guide","Vuelve a abrir la guía"));
        await a.use(step()?{scaling:step()}:{},configure?{configure:true}:{});
      } catch (err) {
        console.error("jjk5e | guide",err);
        ui.notifications.error(L("Could not use activity","No se pudo usar la habilidad"));
      } finally {
        setTimeout(()=>{pending.delete(lock); btn.removeAttribute("aria-busy");},400);
      }
    }
    btn.removeAttribute("data-action");
    btn.onclick=e=>{
      e.preventDefault(); e.stopPropagation();
      if (data.shortcuts && (e.ctrlKey || e.metaKey)) favorite();
      else if (e.detail<2) void use(data.shortcuts && e.shiftKey);
    };
    btn.oncontextmenu=e=>{
      e.preventDefault(); e.stopPropagation();
      session.expanded.add(id);
      session.collapsed.delete(id);
      refresh();
      more.querySelector("button")?.focus();
    };
    more.append(button(L("Configure and use","Configurar y usar"),L("Open the native dialog","Abrir el diálogo nativo"),()=>use(true)));
    if (api().techniqueMaximum) {
      const output=el("div","jjk-ttg-note");
      output.hidden=true;
      more.append(button(L("Preview maximum","Ver potencia máxima"),L("Maximum Output","Potencia máxima"),()=>{
        output.hidden=!output.hidden;
        if (output.hidden) return;
        const options=api().techniqueMaximum(actor,act);
        output.replaceChildren();
        if (!options.length) output.textContent=L("No eligible maximum for this activity.","Esta actividad no tiene una opción de potencia máxima disponible.");
        for (const o of options) output.append(el("div","",[o.result,previewCost(o.cost,api().combatInteractionState(actor)?.ce?.value)].join(" · ")));
        if (options.length) output.append(button(L("Configure","Configurar"),L("Maximum Output","Potencia máxima"),()=>api().configureMaximumOutput(actor)));
      }),output);
    }
    more.append(button(L("Item","Ficha"),L("Open source","Abrir origen"),()=>act.item.sheet.render(true)));
    entry.el.ondragstart=e=>{
      e.stopPropagation();
      e.dataTransfer.setData("application/x-jjk-guide",id);
      if (act.uuid) e.dataTransfer.setData("text/plain",JSON.stringify({type:"Activity",uuid:act.uuid}));
    };
    btn.draggable=!!act.uuid;
    entry.el.ondragover=e=>{ if (data.tab==="stars" && e.dataTransfer.types.includes("application/x-jjk-guide")) e.preventDefault(); };
    entry.el.ondrop=e=>{
      const from=e.dataTransfer.getData("application/x-jjk-guide");
      if (data.tab!=="stars" || !data.stars.includes(from)) return;
      e.preventDefault(); e.stopPropagation();
      data.stars=moveFavorite(data.stars,from,id);
      refresh();
    };
  }
  async function translate() {
    const dict=data.spanish ? await spanishText() : null;
    if (visits.get(app)!==session) return;
    for (const e of entries) {
      if (e.skip) continue;
      const item=e.act.item;
      const source=item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
      const d=data.spanish && (dict?.byId?.[source.split(".").pop()] ?? dict?.byActivity?.get(e.id));
      e.source.textContent=e.label.textContent=d?.name || e.itemName;
      const spanishName=data.spanish ? (d?.activities?.[e.id] || activityNameEs(e.act?.name)) : "";
      e.btn.firstElementChild.textContent=guideName(areaLabel(e.act,spanishName && spanishName!==e.act?.name ? spanishName : e.original,context),!!e.btn.dataset.ce);
      e.btn.setAttribute("aria-label",L("Use ","Usar ")+e.btn.textContent);
      e.desc.textContent=d?.description ? description(d.description) : e.description;
      e.baseText??=e.text;
      e.text=[e.baseText,e.label.textContent,e.btn.textContent].join(" ");
    }
    apply();
  }
  if (prev?.keys) prev.host.removeEventListener?.("keydown",prev.keys);
  session.keys=e=>{
    if (!data.shortcuts || !deck.getClientRects().length) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==="f") {
      e.stopPropagation(); e.preventDefault(); input.focus(); input.select();
    } else if (e.key==="Escape" && (input.value || bar.querySelector("select").value || !settings.hidden)) {
      e.preventDefault(); e.stopPropagation(); settings.hidden=true; options.setAttribute("aria-expanded","false"); bar.querySelector("button").click();
    }
  };
  host.addEventListener("keydown",session.keys);
  refresh();
  if (data.spanish) void translate();
  const target=entries.find(e=>!e.skip && e.id===app.guideTarget);
  if (target) {
    app.guideTarget=null;
    session.expanded.add(target.id);
    session.collapsed.delete(target.id);
    switchTo("all");
    globalThis.requestAnimationFrame?.(()=>{
      if (visits.get(app)!==session) return;
      target.btn.scrollIntoView({block:"center"});
      target.info.focus({preventScroll:true});
    });
  } else if (prev?.scroll!=null) {
    host.scrollTop=prev.scroll;
    if (prev.focus) {input.focus({preventScroll:true}); input.setSelectionRange(prev.cursor,prev.cursor);}
  }
}
// Local guide summaries only. Keep compendium documents and automation identifiers untouched.
export const guideSpanish = {
  XX6Rnw19OtQjYBnb: {name:"Constructos de luz",description:"Con una mano libre, usa tu acción adicional para formar una barra de luz durante un minuto. Puedes atacar con ella o lanzarla.",activities:{
    S6EdYAtrPkgs1rHd:"Formar barra de luz (1 min)",LWbfaI1BvAmLEHo5:"Golpear o lanzar (20/60 pies)",LightBeamAct0001:"Rayo de luz · nivel 6, con ventaja (60 pies)",LightCantrip0001:"Luz (truco) · 20 pies de luz brillante y 20 de tenue, 1 hora"}},
  HTujAuWtwUzZQr2G: {name:"Técnicas de luz",description:"Elige la forma del ataque antes de gastar EM. Lluvia de luz exige una salvación de Destreza. Revisa el área y los objetivos en la ficha.",activities:{
    DoKKYxnV31QiXUSk:"Lluvia de luz · radio de 10 pies",OtKbgunrTjifi2uE:"Lluvia de luz · cono de 15 pies",dVjIsbJKfQ0R0yOC:"Oscuridad del alba · 30 pies"}},
  wgDtozCWclpmllfO: {name:"Hipervelocidad",description:"Obtienes resistencia al daño radiante. Al atacar con el constructo puedes gastar 1 EM para lanzarlo con ventaja. El rayo también aparece en Constructos de luz.",activities:{
    IF6ShpMab1LGYOdF:"Rayo de luz · ataque a distancia con ventaja"}},
  CaaEcBGImDyI8hBg: {name:"Máxima · Velocidad de la luz",description:"Te desplazas en una línea de 120 pies de largo y 5 de ancho. Las criaturas en la trayectoria hacen una salvación de Constitución.",activities:{
    tW4lM8f36bJueMrg:"Desplazamiento a velocidad de la luz",BGCv2fqxUr3ijgOo:"Por cada obstáculo atravesado · CON contra tu CD"}},
  YkSDOUb7CYJvTBFE: {name:"Expansión de dominio · Trascendencia inversa",description:"La expansión ocupa el turno completo. Al finalizar el dominio sufres agotamiento de técnica.",activities:{
    uGMRYbw6JHekj9j3:"Teletransporte · 4d12 a una criatura en un extremo",DczLnYNBf6SfDsgC:"Expandir dominio","4wGVlzePJGLw8ttL":"Iniciativa 20 · 6d12 de daño radiante a todos",fOoK7bag54lCrpur:"Velocidad doble y movimiento sin reacciones"}},
  RyTWIhz0ek8SiIp7: {name:"████ y oscuridad",description:"La inversión requiere RCT. Puedes lanzar Oscuridad como acción.",activities:{"8LJXdv7in6ukvTx8":"Oscuridad"}},
  HXiFoYwsPXElvgDk: {name:"Constructos oscuros",description:"Como acción adicional, forma una barra de oscuridad en una mano libre. Dura un minuto e inflige daño necrótico.",activities:{
    "7B4chJWglItc6EQW":"Formar barra de oscuridad (1 min)","2gksxrFeEWdqmcnT":"Golpear o lanzar (20/60 pies)"}},
  FbtpCHsWVTKGQ9Rk: {name:"Vórtice oscuro",description:"Mantén la concentración hasta un minuto. Las criaturas a 60 pies o menos hacen una salvación de Fuerza.",activities:{
    z0ZuXBlsQJj8QDH1:"Crear vórtice",HYyYEzjQxtbFtOSu:"Mantener y repetir salvación",DarkVortexAbsorb:"Absorber · reducir el daño según la tirada"}}
};
let translations;
async function spanishText() {
  return translations ??= (async()=>{
    let byId=guideSpanish;
    try {
      const path="modules/jjk5e/data/i18n/es.json";
      const res=await fetch(globalThis.foundry?.utils?.getRoute?.(path)??path);
      if (res.ok) byId={...guideSpanish,...(await res.json())["jjk5e-techniques"]};
    } catch { /* offline summaries */ }
    const byActivity=new Map();
    for (const item of Object.values(byId)) for (const id of Object.keys(item.activities??{})) byActivity.set(id,item);
    return {byId,byActivity};
  })();
}
export function previewCost(cost,balance) {
  if (!Number.isFinite(cost)) return "";
  return cost+L(" CE"," EM")+(Number.isFinite(balance) ? " → "+(balance-cost) : "");
}

// Share preferences with the guide. Jump to the real button, never create a second use path.
export function bindChoiceTools(app, wrapper, item, reset) {
  const actor = item.actor, doc = wrapper.ownerDocument;
  const bar = doc.createElement("div");
  bar.className = "jjk-choice-tools";
  const data = prefs(actor);
  const rows = [...wrapper.querySelectorAll("button[data-activity-id]")].map(button => {
    const id = button.dataset.activityId, activity = item.system.activities.get(id);
    return { button, id, activity, label: button.textContent.trim().replace(/\s+/g, " ") || activity?.name || item.name };
  });
  const search = doc.createElement("input");
  search.type = "search";
  search.placeholder = L("Find action…","Buscar acción…");
  search.setAttribute("aria-label", search.placeholder);
  const list = doc.createElement("select");
  list.setAttribute("aria-label", L("Go to action","Ir a la acción"));
  const feedback = doc.createElement("output");
  feedback.setAttribute("aria-live","polite");
  const add = (label, handler) => {
    const b = doc.createElement("button");
    b.type = "button"; b.textContent = label;
    b.onclick = event => { event.stopPropagation(); handler(); };
    bar.append(b);
    return b;
  };
  const normalize = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  let selected;
  function populate() {
    const filter = normalize(search.value.trim());
    const terms = filter.split(/\s+/);
    const matches = rows.filter(r => {
      const text = normalize([r.label,r.activity?.name,item.name,item.flags?.jjk5e?.technique].join(" "));
      return terms.every(term => text.includes(term));
    });
    list.replaceChildren();
    const option = (parent, label, value) => {
      const o = doc.createElement("option"); o.value = value; o.textContent = label; parent.append(o);
    };
    option(list, matches.length ? L("Go to action","Ir a la acción") : L("No results","Sin resultados"), "");
    for (const [label, ids] of [[L("Favorites","Favoritos"),data.stars],[L("Recent","Recientes"),data.history],[L("All","Todas"),matches.map(r=>r.id)]]) {
      const group = doc.createElement("optgroup"); group.label = label;
      for (const id of ids) {
        const row = matches.find(r => r.id === id);
        if (row) option(group, row.label, id);
      }
      if (group.children.length) list.append(group);
    }
    return matches;
  }
  function preview(row) {
    selected = row;
    star.textContent = data.stars.includes(row.id) ? "★" : "☆";
    star.setAttribute("aria-pressed", String(data.stars.includes(row.id)));
    const a = row.activity, mod = api();
    let note = "";
    try {
      const q = mod.combatInteractionActivity?.(actor, a);
      const why = mod.trackers?.blockReason?.(actor,a) || mod.techniqueWarning?.(actor,a) ||
        (q && explain(q, q.reason === "energy" ? mod.combatInteractionState?.(actor) : null));
      const unit = q?.energy === "reverseCE" ? L(" reverse CE"," EM inversa") : L(" CE"," EM");
      const balance = mod.combatInteractionState?.(actor)?.ce?.value;
      const cost = q?.cost == null ? "" : q.variable ? L("From ","Desde ")+q.cost+unit :
        q.energy==="reverseCE" ? q.cost+unit : previewCost(q.cost,balance);
      note = [cost, why || (row.button.disabled ? row.button.title || L("Unavailable","No disponible") : q?.advice)].filter(Boolean).join(" · ");
    } catch { /* An incomplete preview must not interrupt a native use. */ }
    const copy = item.flags?.jjk5e?.copied;
    const copyLeft = copy ? L("Copy uses","Usos de copia") + " " + copy.uses + "/" + copy.max : "";
    const claws = a?.id==="Mxbd9ukf5kpkbMqD" && mod.techniqueClaws?.(actor);
    const remaining = claws ? L("Claws left ","Garras restantes ")+Math.max(0,claws.max-claws.used)+"/"+claws.max : "";
    const flags=item.flags?.jjk5e ?? {};
    const mode=automationDetail({...flags,automationNotes:null});
    feedback.title=automationDetail(flags);
    feedback.textContent = [row.label, note, copyLeft, remaining,mode].filter(Boolean).join(" · ");
  }
  function jump(row) {
    if (!row) return;
    for (let e=row.button.parentElement; e && e!==wrapper; e=e.parentElement) if (e.tagName==="DETAILS") e.open=true;
    row.button.focus({preventScroll:true});
    row.button.scrollIntoView({block:"nearest"});
    preview(row);
    list.value="";
  }
  if (rows.length) bar.append(search,list);
  const star = add("☆", () => {
    if (!selected) return;
    const id = selected.id;
    data.stars = data.stars.includes(id) ? data.stars.filter(k=>k!==id) : [...data.stars,id];
    save(actor); populate(); preview(selected);
  });
  star.setAttribute("aria-label",L("Toggle favorite","Cambiar favorito"));
  if (!rows.length) star.remove();
  if (!item.flags?.jjk5e?.copied) add(L("Guide","Guía"), () => api().trackers?.openWindow?.(actor,"guide"));
  add(L("Reset size","Restaurar tamaño"),reset);
  const history = doc.createElement("details");
  const summary = doc.createElement("summary");
  summary.textContent=L("CE history","Historial de EM");
  history.append(summary);
  history.ontoggle = () => {
    if (!history.open) return;
    history.replaceChildren(summary);
    const records = actor.isOwner ? api().ceHistory?.(actor)?.slice(0,10) ?? [] : [];
    for (const entry of records) {
      const line = doc.createElement("div");
      const amount = Number(entry.amount);
      const state = ({review:L("Review","Revisar"),reserved:L("Reserved","Reserva"),refunded:L("Refunded","Reembolso"),committed:L("Paid","Pagado")})[entry.state];
      const amountText = Number.isFinite(amount) ? (entry.state==="refunded" || amount<0 ? "+" : amount>0 ? "−" : "")+Math.abs(amount)+L(" CE"," EM") : "";
      line.textContent = [entry.label,amountText,state].filter(Boolean).join(" · ");
      history.append(line);
    }
    if (!records.length) history.append(L("No entries","Sin movimientos"));
  };
  bar.append(history,feedback);
  search.oninput = populate;
  search.onkeydown = e => {
    if (e.key==="Enter") { e.preventDefault(); e.stopPropagation(); jump(populate()[0]); }
  };
  list.onchange = () => jump(rows.find(r=>r.id===list.value));
  for (const r of rows) {
    r.button.addEventListener("focus",()=>preview(r));
    r.button.addEventListener("mouseenter",()=>preview(r));
  }
  populate();
  if (rows.length) preview(rows.find(r=>!r.button.disabled) ?? rows[0]);
  wrapper.prepend(bar);
}

/** dnd5e's window to choose an activity shows the English names of the compendium: in Spanish, show ours. */
export function translateActivityChoices(app, element) {
  if (!es() || !app?.item?.flags?.jjk5e) return 0;
  let changed = 0;
  for (const button of element?.querySelectorAll?.('button[data-action="choose"][data-activity-id]') ?? []) {
    const label = button.querySelector(".name"), name = label?.textContent?.trim(), spanish = activityNameEs(name);
    if (!label || spanish === name) continue;
    label.textContent = spanish;
    changed++;
  }
  return changed;
}
globalThis.Hooks?.on?.("renderActivityChoiceDialog", translateActivityChoices);
