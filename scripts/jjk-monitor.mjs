import { healthMax262 } from "./jjk5e-health-rules.mjs";

const gm = () => !!globalThis.game?.user?.isGM;
const api = () => game.modules.get("jjk5e")?.api;
const tr = (es,en) => game.i18n.lang.startsWith("es") ? es : en;
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const names = list => [...(list ?? [])].map(e=>e.name).filter(Boolean);
const metric = n => Number.isFinite(n) ? n : "—";

export function participants(world) {
  if (!world.user?.isGM) return [];
  const combat = [...(world.combat?.combatants ?? [])].map(c=>c.actor).filter(a=>a?.uuid);
  const roster = combat.length ? combat : [...(world.actors ?? [])].filter(a=>a.type==="character" && a.hasPlayerOwner);
  return [...new Map(roster.map(a=>[a.uuid,a])).values()];
}

export function combatSnapshot(world,engine) {
  return participants(world).map(actor=>{
    const base={uuid:actor.uuid,name:actor.name,current:world.combat?.combatant?.actor?.uuid===actor.uuid};
    try {
      const state=engine.combatInteractionState(actor);
      if (!state) return {...base,issue:true,failed:true};
      const hp=actor.system?.attributes?.hp ?? {};
      const effects=[...(actor.appliedEffects ?? actor.effects ?? [])].filter(e=>!e.disabled && !e.isSuppressed && !e.duration?.expired);
      const concentration=names(actor.concentration?.items);
      const pending=!!state.ce?.pending;
      return {...base,hp:hp.value,max:healthMax262(hp),temp:hp.temp,ce:state.ce,pending,
        spent:state.active?[state.action,state.bonus,state.reaction]:[],
        concentration,concentrating:!!(concentration.length || actor.concentration?.effects?.size || actor.statuses?.has("concentrating")),
        effects:names(effects),issue:pending || hp.value===0};
    } catch { return {...base,issue:true,failed:true}; }
  });
}

export function watchCombat(hooks,refresh,close) {
  let timer=null,closed=false;
  const schedule=()=>{
    if (closed) return;
    if (!gm()) { close(); return; }
    if (timer!==null) return;
    timer=setTimeout(()=>{ timer=null; if (!closed) { if (gm()) refresh(); else close(); } },100);
  };
  const events=["updateUser","createCombat","deleteCombat","updateCombat","createCombatant","updateCombatant","deleteCombatant",
    "createActor","updateActor","deleteActor","createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect","jjk5e.turnActivity"];
  const ids=events.map(event=>[event,hooks.on(event,schedule)]);
  return ()=>{
    closed=true;
    if (timer!==null) clearTimeout(timer);
    for (const [event,id] of ids) hooks.off(event,id);
  };
}

function rowHTML(r) {
  const button=(action,label)=>`<button type="button" data-action="${action}" data-uuid="${esc(r.uuid)}" aria-label="${esc(label+" · "+r.name)}">${label}</button>`;
  const head=`<header><strong>${r.current?"▶ ":""}${esc(r.name)}</strong>${button("sheet",tr("Ficha","Sheet"))}</header>`;
  if (r.failed) return `<article>${head}<p>${tr("No se pudo leer la ficha.","Could not read actor.")}</p></article>`;
  const labels=[tr("Acción","Action"),tr("Adicional","Bonus"),tr("Reacción","Reaction")];
  const spent=r.spent.map((v,i)=>labels[i]+" "+(v===true?tr("usada","used"):v===false?tr("libre","free"):"—"));
  return `<article class="${r.issue?"jjk-watch-alert":""}">${head}
    <b>${tr("PG","HP")} ${metric(r.hp)}/${metric(r.max)}${r.temp>0?" +"+metric(r.temp)+" temp.":""} · ${tr("EM","CE")} ${r.ce?metric(r.ce.value)+"/"+metric(r.ce.max):"—"}</b>
    ${r.pending?"<strong>"+tr("EM pendiente de resolución","CE pending resolution")+"</strong>":""}
    ${spent.length?"<div>"+spent.join(" · ")+"</div>":""}
    <div>${tr("Concentración","Concentration")} · ${esc(r.concentration.join(", ") || (r.concentrating?tr("Sí","Yes"):"—"))}</div>
    <div>${tr("Efectos","Effects")} · ${esc(r.effects.join(", ") || "—")}</div>
    ${button("history",tr("Historial de EM","CE history"))}</article>`;
}

async function history(actor) {
  const rows=api().ceHistory(actor);
  const states={reserved:"Reservada",review:"En revisión",committed:"Confirmada",cancelled:"Cancelada",refunded:"Devuelta"};
  const content=rows.map(r=>`<li>${esc(r.time?new Date(r.time).toLocaleString():"—")} · ${esc(r.label)} · ${metric(r.amount)} ${tr("EM","CE")} · ${esc(tr(states[r.state]??r.state,r.state))}</li>`).join("");
  return foundry.applications.api.DialogV2.wait({classes:["jjk5e-ui","jjk5e-dialog"],window:{title:actor.name,resizable:true},
    content:"<ol>"+(content||"<li>"+tr("Sin movimientos","No entries")+"</li>")+"</ol>",
    buttons:[{action:"close",label:tr("Cerrar","Close")}],rejectClose:false});
}

let monitor;
export function openMonitor() {
  if (!gm()) return;
  if (monitor?.rendered) { monitor.bringToFront(); return monitor.render(); }
  const act=fn=>function(_event,button) {
    if (!gm()) return;
    const actor=participants(game).find(a=>a.uuid===button.dataset.uuid);
    if (actor) return fn(actor);
  };
  class Monitor extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS={id:"jjk5e-watch",classes:["jjk5e-ui","jjk5e-dialog"],
      window:{resizable:true,title:tr("Supervisión del combate","Combat monitor")},position:{width:740,height:560},
      actions:{sheet:act(a=>a.sheet?.render({force:true})),history:act(history),
        dashboard: function (){if(gm())return api().openGMDashboard();},
        issues: function (){if(gm()){this.onlyIssues=!this.onlyIssues;this.render();}},
        refresh: function (){if(gm())this.render();}}};
    async _renderHTML() {
      if (!gm()) return "";
      const rows=combatSnapshot(game,api()), issues=rows.filter(r=>r.issue);
      const shown=this.onlyIssues?issues:rows;
      const errors=api().maintenance?.errors?.()??[];
      return `<section class="jjk-watch"><nav>
        <button type="button" data-action="issues" aria-pressed="${!!this.onlyIssues}">${tr("Solo incidencias","Issues only")} (${issues.length}/${rows.length})</button>
        <button type="button" data-action="dashboard">${tr("Tablero del DJ","GM dashboard")}</button>
        <button type="button" data-action="refresh">${tr("Actualizar","Refresh")}</button></nav>
        <small>${tr("Incidencias · 0 PG, EM pendiente o ficha ilegible. El guion indica un dato no disponible.","Issues · 0 HP, pending CE or unreadable actor. A dash means unavailable.")}</small>
        <details><summary>${tr("Errores de sesión","Session errors")} (${errors.length})</summary>
        ${errors.map(e=>"<p>"+esc(e.action)+" ×"+metric(e.count)+" · "+esc(e.message)+"</p>").join("")}</details>
        <div class="jjk-watch-grid">${shown.map(rowHTML).join("")||tr("Sin resultados","No matches")}</div></section>`;
    }
    _replaceHTML(html,content) {
      const old=content.querySelector(".jjk-watch"), focused=content.contains(document.activeElement)?document.activeElement.dataset:null;
      const top=old?.scrollTop??0, expanded=old?.querySelector("details")?.open;
      content.innerHTML=gm()?html:"";
      const root=content.querySelector(".jjk-watch");
      if (!root) return;
      root.querySelector("details").open=!!expanded;
      root.scrollTop=top;
      if(focused?.action) [...root.querySelectorAll("button")].find(b=>b.dataset.action===focused.action&&b.dataset.uuid===focused.uuid)?.focus({preventScroll:true});
      this.stop??=watchCombat(Hooks,()=>this.render(),()=>this.close());
    }
    _onClose(options) {
      this.stop?.(); this.stop=null;
      if (monitor===this) monitor=null;
      return super._onClose(options);
    }
  }
  monitor=new Monitor();
  return monitor.render({force:true});
}

/** Actualización asistida. El motor del módulo conserva la vista previa y el deshacer. */
export function upgradeActors(world) {
  if (!world.user?.isGM) return [];
  const unique=new Map();
  function add(a) {
    if (a?.uuid && ["character","npc"].includes(a.type)) unique.set(a.uuid,a);
  }
  for (const actor of world.actors ?? []) add(actor);
  for (const scene of world.scenes ?? []) for (const token of scene.tokens ?? []) if (!token.actorLink) add(token.actor);
  return [...unique.values()];
}

const locked=(world,engine,actor)=>!world.user?.isGM || !actor.isOwner ||
  (world.users?.activeGM && world.users.activeGM.id!==world.user.id) ||
  !!world.combat?.started || !!engine.cePending(engine.findPool(actor)) || actor.flags?.jjk5e?.shortRestExchange?.state==="review";

export async function inspectActor(world,engine,actor) {
  if (!world.user?.isGM) return null;
  try {
    const changes=await engine.outdatedItems(actor);
    if (!world.user.isGM) return null;
    const old=[...actor.items].filter(item=>[item._stats?.compendiumSource,item.flags?.core?.sourceId]
      .some(id=>typeof id==="string" && id.startsWith("Compendium.world.jjk5e-")));
    const signature=JSON.stringify(changes.map(({item,src})=>[item.id,src.pack,src.id,item.flags?.jjk5e?.rev,item._stats?.modifiedTime]));
    return {uuid:actor.uuid,name:actor.name,items:changes.map(c=>c.item.name),legacy:names(old),
      blocked:!!locked(world,engine,actor),signature};
  } catch {
    return world.user.isGM?{uuid:actor.uuid,name:actor.name,failed:true,blocked:true}:null;
  }
}

export async function scanUpgrades(world,engine,alive=()=>true) {
  const rows=[];
  for (const actor of upgradeActors(world)) {
    if (!world.user.isGM || !alive()) return [];
    const row=await inspectActor(world,engine,actor);
    if (row) rows.push(row);
    if (rows.length%20===0) await new Promise(resolve=>setTimeout(resolve,0));
  }
  return world.user.isGM && alive()?rows:[];
}

const updating=new Set();
export async function reviewUpgrade(world,engine,preview) {
  if (!world.user?.isGM || !preview?.items?.length || preview.blocked || updating.has(preview.uuid)) return false;
  updating.add(preview.uuid);
  try {
    const actor=upgradeActors(world).find(a=>a.uuid===preview.uuid);
    if (!actor || locked(world,engine,actor)) return false;
    const current=await inspectActor(world,engine,actor);
    if (!current || current.blocked || current.signature!==preview.signature ||
      !world.user.isGM || !upgradeActors(world).includes(actor)) return false;
    return await engine.updateAutomation(actor,{prompt:true,allowUndo:false});
  } finally { updating.delete(preview.uuid); }
}

function upgradeHTML(rows) {
  const attention=rows.filter(r=>r.failed || r.items.length || r.legacy.length);
  const count=rows.reduce((sum,r)=>sum+(r.items?.length??0),0);
  return `<section class="jjk-watch"><nav><strong>${tr("Fichas revisadas","Actors checked")} · ${rows.length}</strong>
    <button type="button" data-action="scan">${tr("Volver a revisar","Scan again")}</button>
    <button type="button" data-action="dashboard">${tr("Tablero del DJ · historial y deshacer","GM dashboard · history & undo")}</button></nav>
    <p>${tr("Automatizaciones pendientes","Pending automation updates")} · ${count}</p>
    <p>${tr("El análisis es de solo lectura. Crea una copia de seguridad del mundo antes de actualizar. El DJ activo puede revisar cada cambio fuera del combate y sin operaciones de EM pendientes. Los orígenes locales se muestran para inspección y no se sustituyen en bloque.","The scan is read-only. Back up your world before updating. The active GM can review each change outside combat with no pending CE operations. Local sources are listed for inspection and are not replaced in bulk.")}</p>
    <div class="jjk-watch-grid">${attention.map(r=>`<article>
      <header><strong>${esc(r.name)}</strong><button type="button" data-action="sheet" data-uuid="${esc(r.uuid)}">${tr("Ficha","Sheet")}</button></header>
      ${r.failed?tr("No se pudo revisar esta ficha.","Could not scan this actor."):`
        ${r.legacy.length?`<details><summary>${tr("Origen local","Local source")} · ${r.legacy.length}</summary>${esc(r.legacy.join(", "))}</details>`:""}
        ${r.items.length?`<p>${esc(r.items.join(", "))}</p>
          <button type="button" data-action="review" data-uuid="${esc(r.uuid)}" ${r.blocked?"disabled":""}>${r.blocked?tr("Actualización bloqueada","Update unavailable"):tr("Revisar cambios","Review changes")}</button>`:""}`}
    </article>`).join("")||tr("Sin cambios detectados por el actualizador.","No changes detected by the updater.")}</div></section>`;
}

let inspector;
export function openUpgrades() {
  if (!gm()) return;
  if (inspector) { inspector.bringToFront?.(); return; }
  class Inspector extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS={id:"jjk5e-upgrades",classes:["jjk5e-ui","jjk5e-dialog"],
      window:{resizable:true,title:tr("Revisión de fichas · 3.0","Actor review · 3.0")},position:{width:720,height:540},
      actions:{
        scan: function (){if(gm()&&!this.busy)this.render();},
        dashboard: function (){if(gm())return api().openGMDashboard();},
        sheet: function (_ev,el){if(gm())return upgradeActors(game).find(a=>a.uuid===el.dataset.uuid)?.sheet?.render({force:true});},
        review: async function (_ev,el) {
          if (!gm() || this.busy || el.disabled) return;
          this.busy=true;
          el.disabled=true;
          try {
            const result=await reviewUpgrade(game,api(),this.rows.find(r=>r.uuid===el.dataset.uuid));
            if (result===false && gm()) ui.notifications.warn(tr("La ficha o las condiciones cambiaron. Revisa el informe.","Actor or conditions changed. Review the report."));
          } catch { ui.notifications.error(tr("No se completó la actualización. Revisa la ficha.","Update incomplete. Review the actor.")); }
          finally { this.busy=false; if (gm() && inspector===this) this.render(); }
        }
      }};
    async _renderHTML() {
      if (!gm()) return "";
      this.rows=await scanUpgrades(game,api(),()=>inspector===this);
      return gm()?upgradeHTML(this.rows):"";
    }
    _replaceHTML(html,content) {
      const top=content.querySelector(".jjk-watch")?.scrollTop??0;
      content.innerHTML=gm()?html:"";
      const root=content.querySelector(".jjk-watch");
      if(root) root.scrollTop=top;
      this.permissionHook??=Hooks.on("updateUser",()=>{if(!gm())this.close();});
    }
    _onClose(options) {
      if (this.permissionHook!=null) Hooks.off("updateUser",this.permissionHook);
      if(inspector===this)inspector=null;
      this.rows=[];
      return super._onClose(options);
    }
  }
  inspector=new Inspector();
  return inspector.render({force:true});
}
