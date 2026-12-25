/** Extra action from the 2014 version of Haste. Test the actual activity, not the label of a spell. */
const HASTE_ACTIONS = new Set(["dash","disengage","hide","use-an-object","use-object","correr","destrabarse","desengancharse","esconderse","usar-un-objeto"]);
export function hasteActivity(activity) {
  if (activity?.activation?.type!=="action" || (activity.activation.value??1)!==1 ||
    activity.item?.type==="spell" || activity.item?.flags?.jjk5e?.technique) return false;
  if (activity.type==="attack") return ["weapon","unarmed"].includes(activity.attack?.type?.classification);
  if (!["utility","check"].includes(activity.type)) return false;
  const id=activity.item?.system?.identifier || activity.item?.name || "";
  return HASTE_ACTIONS.has(id.trim().toLowerCase().replace(/\s+/g,"-"));
}

/** Display real HP shares, never a second copy of the pool. Keep both conscious whenever there are at least 2 HP. */
export function poolAfterChange(self, partner, delta) {
  if (![self.value, self.max, partner.value, partner.max, delta].every(Number.isSafeInteger) ||
    [self,partner].some(h=>h.max<1 || h.value<0 || h.value>h.max)) return null;
  const max=self.max+partner.max;
  const total=Math.max(0, Math.min(max,self.value+partner.value+delta));
  const floor=total>=2 ? 1 : 0;
  const minSelf=Math.max(floor,total-partner.max);
  const maxSelf=Math.min(self.max,total-floor);
  const value=Math.max(minSelf,Math.min(maxSelf,self.value+delta));
  return {value,other:total-value,total,max};
}

/** Which turn must finish before the caster can act again? Outside initiative this lasts one round. */
export function recoveryWindow(combat,actor,time) {
  const pos=combat?.started ? combat.turns?.findIndex(c=>c.actor?.uuid===actor.uuid) : -1;
  if (!(pos>=0)) return {until:time+6};
  return {combat:combat.id,round:combat.round+Number(combat.turn>=pos),position:pos};
}
/** Keys dnd5e's applyDamage puts in a preApplyDamage update. */
const HP_KEYS=new Set(["system.attributes.hp.value","system.attributes.hp.temp","system.attributes.hp.tempmax"]);

export function recovering(window,combat,actor,time) {
  if (!window) return false;
  if (!window.combat) return time<window.until;
  if (!combat?.started || combat.id!==window.combat) return false;
  // A combatant removed mid-round keeps the position recorded when the window opened.
  const found=combat.turns?.findIndex(c=>c.actor?.uuid===actor.uuid)??-1;
  const pos=found>=0?found:window.position;
  return pos>=0 && (combat.round<window.round || (combat.round===window.round && combat.turn<=pos));
}

/** Actor-local effects and their paired link. Only the authoritative GM writes across documents. */
export function createInspiration({
  timedMindset, setKindEffect, safeDelete, isActiveGM, reportError, healthMax262, tokenWithinFeet, deciders,
  techniqueIncapacitated, healthChange253, writeHealth253, t, esc
}) {
  const watched=new Set(), ending=new Set(), pairLocks=new Set();
  const time=()=>game.time?.worldTime??0;
  const data=effect=>effect?.flags?.jjk5e?.mindset;
  const kind=effect=>effect?.flags?.jjk5e?.kind;
  const authority=a=>isActiveGM() || (!game.users?.activeGM && a?.isOwner &&
    (!a.testUserPermission || deciders(a)[0]===game.user.id));
  const activePartner=actor=>{
    const link=data(timedMindset(actor,"exceptional"));
    if (!link?.partner || !link.activation) return null;
    const other=fromUuidSync(link.partner);
    if (!other || other.documentName!=="Actor" || other.uuid===actor.uuid) return null;
    const back=data(timedMindset(other,"exceptional"));
    return back?.partner===actor.uuid && back.activation===link.activation ? other : null;
  };
  function health(actor) {
    const hp=actor?.system?.attributes?.hp;
    return hp && {value:hp.value, max:healthMax262(hp),temp:hp.temp??0};
  }
  function pool(actor) {
    const partner=activePartner(actor);
    if (!partner) return null;
    const a=health(actor),b=health(partner);
    return a && b ? {value:a.value+b.value,max:a.max+b.max} : null;
  }
  const fatigued=actor=>actor?.effects?.some(e=>kind(e)==="professionalRest" && !e.disabled &&
    recovering(data(e),game.combat,actor,time()))??false;
  const timed=new Set(["professionalMindset","professionalRest","exceptionalMindset","honorMindset","balancedMindset",
    "rushMindset","justMindset","reservedMindset","earnestMindset","freeMindset"]);
  const relevant=e=>timed.has(kind(e));
  function watch(e) {
    if (relevant(e) && e.parent?.documentName==="Actor") watched.add(e);
  }
  function loadEffects() {
    watched.clear();
    for (const actor of game.actors??[]) for (const e of actor.effects??[]) watch(e);
    for (const token of globalThis.canvas?.scene?.tokens??[]) {
      if (!token.actorLink) for (const e of token.actor?.effects??[]) watch(e);
    }
    return sweep();
  }
  async function finish(e, options) {
    watched.delete(e);
    const actor=e.parent;
    if (!actor || !relevant(e) || !authority(actor) || ending.has(e.uuid)) return;
    ending.add(e.uuid);
    try {
      const info=data(e);
      if (kind(e)==="professionalMindset" && !options?.jjkRewind && !fatigued(actor) && !(info?.until<=time()-6 && !game.combat?.started)) {
        const window=recoveryWindow(game.combat,actor,time());
        if (!window.combat && info?.until<time()) window.until=info.until+6;
        await setKindEffect(actor,"professionalRest",{name:t("Table.Lethargy"),img:e.img,origin:e.origin,
          disabled:false,flags:{jjk5e:{mindset:window}}});
      }
      if (kind(e)==="exceptionalMindset" && info?.partner && info.activation && isActiveGM()) {
        const other=fromUuidSync(info.partner);
        const peer=other?.effects?.find(f=>kind(f)==="exceptionalMindset" && data(f)?.activation===info.activation &&
          data(f)?.partner===actor.uuid);
        if (peer && !ending.has(peer.uuid)) await safeDelete(peer);
      }
    } finally { ending.delete(e.uuid); }
  }
  async function sweep() {
    for (const e of [...watched]) {
      const actor=e.parent;
      if (!actor?.effects?.has(e.id)) { watched.delete(e); continue; }
      if (!authority(actor)) continue;
      const expired=kind(e)==="professionalRest" ? !recovering(data(e),game.combat,actor,time()) :
        e.disabled || e.duration?.expired || data(e)?.until<=time();
      if (expired) await safeDelete(e);
    }
  }
  function allies(source,target) {
    return !!source?.disposition && source.disposition===target?.disposition && source.actor?.uuid!==target?.actor?.uuid &&
      ["character","npc"].includes(target?.actor?.type);
  }
  async function link(source,target,item) {
    if (!isActiveGM() || !allies(source,target)) return false;
    const actors=[source.actor,target.actor];
    if (actors.some(a=>pairLocks.has(a.uuid) || timedMindset(a,"exceptional") || !health(a)?.max)) return false;
    const activation=foundry.utils.randomID(), now=time();
    const created=[];
    for (const a of actors) pairLocks.add(a.uuid);
    let ok=false;
    try {
      for (const [index,a] of actors.entries()) {
        const e=await setKindEffect(a,"exceptionalMindset",{name:item.name,img:item.img,origin:item.uuid,
          duration:{seconds:3600,startTime:now},disabled:false,
          flags:{jjk5e:{mindset:{activation,partner:actors[1-index].uuid,until:now+3600}}}});
        if (!e) return false;
        created.push(e);
      }
      if (!activePartner(source.actor) || !source.actor.system.attributes.inspiration) return false;
      await source.actor.update({"system.attributes.inspiration":false});
      ok=!source.actor.system.attributes.inspiration;
      return ok;
    } finally {
      try { if (!ok) for (const e of created) if (e.parent.effects.has(e.id)) await safeDelete(e); }
      finally { for (const a of actors) pairLocks.delete(a.uuid); }
    }
  }
  // Honor is decided by the first active owner. A remote answer is only yes/no and is never a HP patch.
  const OFFER="jjk5e.honorChoice", ROUTE="jjk5e.mindsetDamage";
  const resolving=new Map(), seen=new WeakSet();
  const candidates=(actor,scene)=>{
    if (!scene || !watched.size) return [];
    let honor=false;
    for (const e of watched) if (kind(e)==="honorMindset") { honor=true; break; }
    if (!honor) return [];
    const tokens=Array.from(scene.tokens??[]);
    const victims=tokens.filter(t=>!t.hidden && t.actor?.uuid===actor.uuid);
    // A linked actor with multiple tokens is not enough to infer which of them was hit.
    if (victims.length!==1) return [];
    const victim=victims[0], found=new Map();
    for (const token of tokens) {
      const guard=token.actor;
      if (token.hidden || !guard || !allies(token,victim) || !timedMindset(guard,"honor") ||
        techniqueIncapacitated(guard) || !(health(guard)?.value>0) || !tokenWithinFeet(token,victim,10)) continue;
      found.set(guard.uuid,guard);
    }
    return [...found.values()];
  };
  async function ask({guardId,victimId,sceneId,amount,expires},{user}={}) {
    if (!user?.isGM || !user.active || !Number.isSafeInteger(amount) || amount<=0 ||
      !Number.isSafeInteger(expires) || expires<=Date.now() || expires>Date.now()+31000) return false;
    const victim=fromUuidSync(victimId);
    if (!victim || victim.documentName!=="Actor") return false;
    const guard=candidates(victim,game.scenes.get(sceneId)).find(g=>g.uuid===guardId);
    if (!guard || deciders(guard)[0]!==game.user.id) return false;
    let timer;
    try {
      const yes=await foundry.applications.api.DialogV2.confirm({
        classes:["jjk5e-ui","jjk5e-dialog"], window:{title:"Honor",resizable:true},rejectClose:false,defaultYes:false,
        content:"<p>"+t("Table.Interpose",{actor:esc(guard.name),ally:esc(victim.name),amount,half:Math.floor(amount/2)})+"</p>",
        render:(_event,dialog)=>{ clearTimeout(timer); timer=setTimeout(()=>dialog.close(),Math.max(0,expires-Date.now())); }
      });
      return yes===true && Date.now()<expires;
    } finally { clearTimeout(timer); }
  }
  async function volunteer(actor,scene,amount,expires) {
    for (const guard of candidates(actor,scene)) {
      const owner=game.users.get(deciders(guard)[0]);
      const timeout=Math.min(30000,expires-Date.now());
      if (timeout<=0 || !owner?.active) break;
      const msg={guardId:guard.uuid,victimId:actor.uuid,sceneId:scene.id,amount,expires:Date.now()+timeout};
      try {
        const accepted=owner.id===game.user.id ? await ask(msg,{user:game.user}) : await owner.query?.(OFFER,msg,{timeout});
        if (accepted===true && Date.now()<msg.expires && owner.active && deciders(guard)[0]===owner.id &&
          candidates(actor,scene).some(g=>g.uuid===guard.uuid)) return guard;
      } catch (error) { reportError("Honor",error); }
    }
    return null;
  }

  // The damage hook sees final damage before dnd5e clips HP at zero. Temporary HP stay personal.
  function allocation(actor,amount) {
    const hp=health(actor);
    if (!hp) return null;
    const temp=Math.min(Math.max(0,amount),hp.temp);
    const delta=temp-amount;
    const normal={value:Math.max(0,Math.min(hp.max,hp.value+delta)),temp:hp.temp-temp};
    const partner=delta && activePartner(actor);
    if (!partner) return {hp,normal};
    const other=health(partner);
    const split=other && poolAfterChange(hp,other,delta);
    if (!split || split.other===other.value) return {hp,normal};
    return {hp,normal,partner,other,split};
  }
  const same=(actor,before)=>{
    const after=health(actor);
    return after && ["value","temp","max"].every(k=>before[k]===after[k]);
  };
  // Queue changes for a link, including alternating hits. Never serialize unrelated combats on a prompt.
  function enqueue(key,fn) {
    const previous=resolving.get(key)??Promise.resolve();
    const next=previous.catch(()=>{}).then(fn);
    resolving.set(key,next);
    return next.finally(()=>{ if (resolving.get(key)===next) resolving.delete(key); });
  }
  const queueKey=actor=>data(timedMindset(actor,"exceptional"))?.activation??actor.uuid;
  async function write(actor,amount,options,native,shared) {
    const plan=allocation(actor,amount);
    if (!plan) return false;
    const {hp,normal,partner,other,split}=plan;
    const updates={};
    const paired=shared && !!partner;
    const value=paired ? split.value : normal.value;
    writeHealth253(updates,"value",value);
    if (normal.temp!==hp.temp) writeHealth253(updates,"temp",normal.temp);
    if (native && Hooks.call("modifyTokenAttribute",{attribute:"attributes.hp",value:amount,isDelta:false,isBar:true},updates)===false) return false;
    const context=native ? {dnd5e:options.origin?.getFlag?.("dnd5e","context")} : {...options};
    context.jjk5eMindset=true;
    if (paired) {
      if (!same(partner,other) || activePartner(actor)?.uuid!==partner.uuid) return false;
      await partner.update({"system.attributes.hp.value":split.other},{jjk5eMindset:true});
      if (health(partner).value!==split.other) throw Error("Shared HP update refused");
    }
    try {
      if (!same(actor,hp)) throw Error("HP changed while applying inspiration");
      if (hp.value!==value || hp.temp!==normal.temp) {
        await actor.update(updates,context);
        if (health(actor).value!==value || health(actor).temp!==normal.temp) throw Error("HP update refused");
      }
    } catch (error) {
      if (paired && health(partner).value===split.other) {
        await partner.update({"system.attributes.hp.value":other.value},{jjk5eMindset:true});
      }
      throw error;
    }
    if (native) Hooks.callAll("dnd5e.applyDamage",actor,amount,options);
    return true;
  }
  async function resolve(actor,amount,scene,options,native,expires,user=null) {
    const guard=amount>0 && isActiveGM() && candidates(actor,scene).length ? await volunteer(actor,scene,amount,expires) : null;
    if (Date.now()>=expires && user) return false;
    if (guard) {
      const half=Math.floor(amount/2);
      if (!half) return true;
      // Do not reapply the original hit's rider effects to another character.
      return enqueue(queueKey(guard),()=>write(guard,half,{jjk5eHonor:true},true,true));
    }
    return enqueue(queueKey(actor),async()=>{
      const plan=allocation(actor,amount);
      if (!plan) return false;
      if (user) {
        if (!plan.partner || !user.active || !actor.testUserPermission?.(user,"OWNER")) return false;
        // A player must not be able to write another actor's HP by sending a fabricated damage amount.
        if (!plan.partner.testUserPermission?.(user,"OWNER")) {
          const yes=await foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{title:"Exceptional",resizable:true},rejectClose:false,defaultYes:false,
            content:"<p>"+t("Table.PoolRequest",{actor:esc(actor.name),ally:esc(plan.partner.name),amount,
              before:plan.other.value,after:plan.split.other})+"</p>"});
          if (yes!==true || Date.now()>=expires || !same(actor,plan.hp) || !same(plan.partner,plan.other) ||
            activePartner(actor)?.uuid!==plan.partner.uuid) return false;
        }
        if (Date.now()>=expires) return false;
      }
      return write(actor,amount,options,native,isActiveGM() || !!plan.partner?.isOwner);
    });
  }
  async function request(msg,{user}={}) {
    if (!isActiveGM() || !user?.active || !Number.isSafeInteger(msg?.amount) || !msg.amount ||
      !Number.isSafeInteger(msg.expires) || msg.expires<=Date.now() || msg.expires>Date.now()+46000 ||
      (user.viewedScene && msg.sceneId!==user.viewedScene)) return false;
    const actor=fromUuidSync(msg.actor);
    if (actor?.documentName!=="Actor" || !actor.testUserPermission?.(user,"OWNER")) return false;
    const scene=game.scenes.get(msg.sceneId);
    if (!scene || !scene.tokens.some(t=>!t.hidden && t.actor?.uuid===actor.uuid)) return false;
    return resolve(actor,msg.amount,scene,{},true,msg.expires,user);
  }
  function intercept(actor,amount,updates,options={},native=true) {
    if (!actor?.isOwner || !Number.isSafeInteger(amount) || !amount || !updates ||
      options.midiUndo || options.jjk5eMindset || options.jjk5eHonor) return;
    if (seen.has(updates)) return false;
    const scene=globalThis.canvas?.scene;
    const offer=amount>0 && candidates(actor,scene).length>0;
    if (!offer && !timedMindset(actor,"exceptional")) return;
    const plan=allocation(actor,amount);
    if (!plan) return;
    const {hp,normal}=plan;
    // write() rebuilds only hit points; leave any update that also carries other fields to dnd5e.
    if (native && Object.keys(updates).some(k=>!HP_KEYS.has(k))) return;
    const delta=healthChange253(actor,updates);
    // Respect prior damage prevention, altered maxima and temporary-HP grants.
    const tempMax=updates["system.attributes.hp.tempmax"]??updates.system?.attributes?.hp?.tempmax;
    if (hp.value+delta.hp!==normal.value || hp.temp+delta.temp!==normal.temp ||
      (tempMax!=null && tempMax!==(actor.system.attributes.hp.tempmax??0))) return;
    if (!plan.partner && !offer && !resolving.has(queueKey(actor))) return;
    const gm=game.users?.activeGM;
    if (!isActiveGM() && !gm?.query && !plan.partner?.isOwner) {
      ui.notifications.warn(t("Table.HealthManual"));
      return;
    }
    seen.add(updates);
    const expires=Date.now()+45000;
    const apply=async()=>{
      if (!isActiveGM() && gm?.query) {
        const msg={actor:actor.uuid,amount,sceneId:scene?.id,expires};
        const ok=await gm.query(ROUTE,msg,{timeout:50000});
        if (ok===true) return;
        return enqueue(queueKey(actor),()=>write(actor,amount,options,native,false));
      }
      await resolve(actor,amount,scene,options,native,expires);
    };
    apply().catch(error=>{
      reportError("Inspiration HP",error);
      ui.notifications.warn(t("Table.HealthManual"));
    });
    return false;
  }
  function midiUpdate(actor,changes,options) {
    if (!options?.midi || options.midiUndo || options.jjk5eMindset || !changes?.system?.attributes?.hp) return;
    // Do not swallow updates that also edit unrelated fields. Only observe actual Midi damage, never a preview card.
    const hp=changes.system.attributes.hp;
    if (Object.keys(changes).some(k=>!["_id","system"].includes(k)) || Object.keys(changes.system).some(k=>k!=="attributes") ||
      Object.keys(changes.system.attributes).some(k=>k!=="hp") || Object.keys(hp).some(k=>!["value","temp"].includes(k))) return;
    const delta=healthChange253(actor,changes);
    if (delta.temp>0) return;
    return intercept(actor,-delta.hp-delta.temp,changes,options,false);
  }
  function install() {
    Hooks.on("init",()=>{
      CONFIG.queries[OFFER]=ask;
      CONFIG.queries[ROUTE]=request;
    });
    Hooks.on("ready",()=>{
      Hooks.on("dnd5e.preApplyDamage",intercept);
      Hooks.on("preUpdateActor",midiUpdate);
    });
    const run=fn=>(...args)=>fn(...args).catch(error=>reportError("inspiration",error));
    Hooks.on("createActiveEffect",watch);
    Hooks.on("updateActiveEffect",e=>{ watch(e); if (relevant(e) && e.disabled) return run(sweep)(); });
    Hooks.on("deleteActiveEffect",run(finish));
    Hooks.on("ready",run(loadEffects));
    Hooks.on("canvasReady",run(loadEffects));
    Hooks.on("updateWorldTime",run(sweep));
    Hooks.on("updateCombat",(_combat,delta)=>{ if ("round" in delta || "turn" in delta) return run(sweep)(); });
    Hooks.on("deleteCombat",run(sweep));
  }
  return {install,link,pool,fatigued,activePartner};
}
