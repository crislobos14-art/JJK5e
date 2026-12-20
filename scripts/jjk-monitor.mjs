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
  return foundry.applications.api.DialogV2.wait({window:{title:actor.name,resizable:true},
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
        dashboard(){if(gm())return api().openGMDashboard();},
        issues(){if(gm()){this.onlyIssues=!this.onlyIssues;this.render();}},
        refresh(){if(gm())this.render();}}};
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
