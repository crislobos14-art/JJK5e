/**
 * JJK5e — a domain on the map: zone, wards, barrier, weak points, clashes. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkDomainField at the end of its own file and hands over what these functions share with the rest.
 */
import { feetPerUnit, bodies, isCopy, isProp, MODULE_ID, clamp, ceMod, hasFeatureNamed, liveWard, baseName, characterLevel, findItemByName } from "./jjk5e-base.mjs";
import { simpleDomainAsk, simpleDomainAfter } from "./jjk5e-barrier-engine.mjs";
import { regionShape, clippedDomainPolygon, sceneRectOf, clashPeers256, domainFits, CLASH_ZONE_COLOR } from "./jjk5e-areas.mjs";
import { reinforcementCap } from "./jjk5e-technique-passives.mjs";
import { reducedDamageDice, clashRoundsFromRefinement, multiDomainClash } from "./jjk5e-rules.mjs";
import { setBarrierMode, toggleDomainAmplification, refreshDomainApps, DOMAIN_APPS } from "./jjk5e-domain-desk.mjs";
import { runTrial } from "./jjk5e-shadows-trials.mjs";
import { processClashDecision } from "./jjk5e-clash-offer.mjs";
import { domainAttackImbued } from "./jjk5e-creator.mjs";
import { qol } from "./jjk5e-updates.mjs";
import { animateDomainClash } from "./jjk5e-animations.mjs";
import { insideArea } from "./jjk5e-places.mjs";

let GM_EXTRA, ICONS, actorOutput, chat, closeDomainOf, compressDomain, confirmDialog, docClass, domainOpen, domainSceneFX, esc, fxData, inBurnout, isActiveGM, openDomainsOn, outputDistance, outputRounds, queueDomainWork, renderSoon, reportError, requireActor, safeDelete, setKindEffect, setting, spendCE, t, ui, uiStats281;
export function linkDomainField(d) { ({ GM_EXTRA, ICONS, actorOutput, chat, closeDomainOf, compressDomain, confirmDialog, docClass, domainOpen, domainSceneFX, esc, fxData, inBurnout, isActiveGM, openDomainsOn, outputDistance, outputRounds, queueDomainWork, renderSoon, reportError, requireActor, safeDelete, setKindEffect, setting, spendCE, t, ui, uiStats281 } = d); }

export const DOMAIN_QUERY = `${MODULE_ID}.domainAuthority`;

export function canDirectDomain(user, actor) {
  return !!user?.active && !!actor && (user.isGM || actor.testUserPermission?.(user, "OWNER") === true);
}
export async function requestDomainAuthority(operation, payload) {
  if (isActiveGM()) return handleDomainAuthority({ operation, payload }, { user: game.user });
  const gm = game.users.activeGM;
  if (!gm?.query) { ui.notifications.warn(t("Notify.NoGM")); return false; }
  try { return await gm.query(DOMAIN_QUERY, { operation, payload }, { timeout: 120000 }); }
  catch (err) { reportError("domain authority", err); return false; }
}
export async function domainActor(uuid) {
  if (typeof uuid !== "string" || uuid.length > 256) return null;
  const doc = await fromUuid(uuid).catch(() => null);
  return doc?.documentName === "Actor" ? doc : null;
}
/** Query context.user is supplied by Foundry; never accept a sender ID from the payload. */
export async function handleDomainAuthority(msg, { user } = {}) {
  if (!isActiveGM() || !user?.active || !msg?.payload || !["claim", "finish", "decline", "mode", "close", "lethal", "attack", "weakSpot", "weakHole", "outsideBlast", "compress", "amplification", "trial"].includes(msg.operation)) return false;
  const { operation, payload: data } = msg;
  const actor = await domainActor(data.actorUuid);
  if (!actor) return false;
  const cross = ["attack", "weakSpot", "weakHole"].includes(operation);
  const source = cross ? await domainActor(data.seekerUuid) : actor;
  if (!canDirectDomain(user, source) || (operation === "outsideBlast" && !user.isGM)) return false;
  if (cross && !user.isGM) {
    if (!setting("playerGMRequests")) return false;
    const detail = operation === "attack" ? `+ ${esc(String(data.bonus))} / ${esc(String(data.formula))} / ${esc(String(data.range))} ft` : esc(String(data.total));
    if (!(await confirmDialog(t("GMRequest.Title"), `<p>${esc(user.name)}: ${esc(source.name)} → ${esc(actor.name)} (${esc(operation)})</p><p>${detail}</p>`))) return false;
  }
  return queueDomainWork(async () => {
    if (!canDirectDomain(user, source)) return false;
    if (["claim", "finish", "decline"].includes(operation)) return processClashDecision(operation, actor, data, user);
    if (operation === "amplification") return toggleDomainAmplification(actor);
    if (operation === "trial") {
      const defendant = data.defendantUuid ? await domainActor(data.defendantUuid) : null;
      return runTrial(actor, defendant, { evidenceOnly: !!data.evidenceOnly });
    }
    const state = getDomain(actor);
    if (operation === "close") return closeDomainOf(actor, "", data.openingId ?? null);
    if (!state?.open || !data.openingId || state.openingId !== data.openingId) return false;
    if (operation === "mode") return setBarrierMode(actor, data.mode);
    if (operation === "lethal" && typeof data.lethal === "boolean") {
      await actor.setFlag(MODULE_ID, "domainLethal", data.lethal);
      return setDomain(actor, { ...state, lethal: data.lethal });
    }
    if (operation === "attack") return attackBarrier(actor, source, data);
    if (operation === "weakHole") return formWeakHole(actor, source, data);
    if (operation === "outsideBlast") return outsideBlast(actor, data);
    if (operation === "compress") return compressDomain(actor);
    if (operation === "weakSpot" && Number.isFinite(data.total) && data.total >= 30) {
      const scene = game.scenes.get(state.sceneId);
      if (!scene || ![...(scene.tokens ?? [])].some((tk) => tk.actor?.uuid === source.uuid)) return false;
      state.weakSpot = [...new Set([...(state.weakSpot ?? []), source.uuid])];
      return setDomain(actor, state);
    }
    return false;
  });
}
export const getDomain = (actor) => foundry.utils.deepClone(actor?.getFlag?.(MODULE_ID, "domainState") ?? null);
export const refinementOf = (actor) => clamp(Number(actor?.getFlag?.(MODULE_ID, "refinement")) || 1, 1, 1000);

/**
 * 2.34.2: feet in one unit of the scene's grid (dnd5e's own factors: 1 m = 10/3 ft, so 5 ft = 1.5 m). JJK distances
 * stay in feet as in the manual and are converted once here; a 1.5 m grid no longer reads 175 ft as 175 m.
 */
/** Feet covered by one grid square of the scene (5 at 5 ft, 10 at 10 ft, 5 at 1.5 m). */
export const squareFeet = (scene) => (Number(scene?.grid?.distance) || 5) * feetPerUnit(scene);
/** Feet into the scene's own units (for templates and labels). */
export const feetToUnits = (scene, ft) => ft / feetPerUnit(scene);
export const ftToPx = (scene, ft) => (ft * (Number(scene?.grid?.size) || 100)) / squareFeet(scene);
/** Feet into scene units, rounded (used by the opening preview). */
export const sceneDistance = (scene, feet) => Number(feetToUnits(scene, feet).toFixed(6));

export function tokenCenter(token) {
  const doc = token?.document ?? token;
  const scene = doc?.parent ?? canvas?.scene;
  const size = scene?.grid?.size ?? 100;
  if (token?.center) return { x: token.center.x, y: token.center.y };
  return { x: (doc?.x ?? 0) + ((doc?.width ?? 1) * size) / 2, y: (doc?.y ?? 0) + ((doc?.height ?? 1) * size) / 2 };
}

export function insideDomain(state, token) {
  if (!state?.sceneId || ![state.x, state.y, state.radius].every(Number.isFinite) || state.radius <= 0) return false;
  const doc = token?.document ?? token;
  const sceneId = doc?.parent?.id ?? token?.scene?.id;
  if (sceneId !== state.sceneId) return false;
  const tokenLevel = typeof doc?.level === "string" ? doc.level : doc?.level?.id;
  if (state.levelId && tokenLevel !== state.levelId) return false;
  const scene = game.scenes?.get?.(state.sceneId);
  if (!scene) return false;
  if (![token?.center?.x, token?.center?.y].every(Number.isFinite)
      && ![doc?.x, doc?.y].every(Number.isFinite)) return false;
  const c = tokenCenter(token);
  return [c.x, c.y].every(Number.isFinite)
    && Math.hypot(c.x - state.x, c.y - state.y) <= ftToPx(scene, state.radius) + 1;
}

const SIMPLE_DOMAIN_QUEUES=new Map();
function simpleDomainHP(actor){return Math.max(0,(Number(actor?.system?.attributes?.prof)||0)*2*ceMod(actor)+(hasFeatureNamed(actor,"True New Shadow Style")?2*ceMod(actor):0));}
// Local to a single synchronous render or targeting pass. Never reuse after document changes.
export function wardSources279(scene) {
  const simple=[], wicker=[];
  for (const source of scene?.tokens??[]) {
    const effects=source.actor?.effects;
    if (!effects) continue;
    let hasSimple=false,hasWicker=false;
    for (const effect of effects) {
      const f=effect?.flags?.jjk5e;
      if (!hasSimple && f?.kind==="simpleDomainBarrier" && liveWard(effect)) {
        simple.push(source);
        hasSimple=true;
      }
      if (!hasWicker && f?.kind==="hollowWickerProtection" && f.originTokenUuid===source.uuid && liveWard(effect)) {
        wicker.push(source);
        hasWicker=true;
      }
      if (hasSimple && hasWicker) break;
    }
  }
  return {scene,simple,wicker};
}
export function simpleDomainAt(target,sources,ownerOnly=false){
  const doc=target?.document??target,scene=doc?.parent;
  if(!scene?.id||!doc?.uuid) return null;
  const candidates=[];
  for(const source of sources?.scene===scene?sources.simple:(scene.tokens??[])){
    if(ownerOnly && source.uuid!==doc.uuid) continue;
    const effect=source.actor?.effects?.find(e=>liveWard(e)&&e.flags?.jjk5e?.kind==="simpleDomainBarrier" &&
      e.flags.jjk5e.originTokenUuid===source.uuid);
    const f=effect?.flags?.jjk5e;
    if(!f||f.originTokenUuid!==source.uuid||!(f.hp>0)||tokenLevelId(source)!==tokenLevelId(doc)) continue;
    const origin=tokenCenter(source),point=tokenCenter(doc);
    if(origin.x!==f.x||origin.y!==f.y||tokenLevelId(source)!==(f.levelId??null)||Number(source.elevation??0)!==Number(f.elevation??0)) continue;
    const distance=Math.hypot(origin.x-point.x,origin.y-point.y);
    if(distance<=ftToPx(scene,f.radius??10)+1) candidates.push({effect,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance||String(a.effect.uuid).localeCompare(String(b.effect.uuid)));
  return candidates[0]?.effect??null;
}
/**
 * V.6 Simple Domain against direct attacks on the caster and area damage (native or Midi damage application):
 * the barrier takes the damage instead, once per effect (the largest share when several protected creatures are hit),
 * and only what exceeds its hit points reaches the creature. Domain profiles already do this themselves
 * (jjk5eSimpleDone). Returns false to replace the original damage application.
 */
const SIMPLE_SHARED=new Map();
export const SIMPLE_QUERY=`${MODULE_ID}.simpleDomain`;
function simpleOrigin(options){
  const origin=options?.originatingMessage;
  const activity=origin?.getAssociatedActivity?.();
  const item=activity?.item??origin?.getAssociatedItem?.();
  if(!origin?.id||!activity||!item||activity.type==="heal")return null;
  if(!(item.flags?.jjk5e?.technique||item.type==="spell"||activity.type==="attack"))return null;
  // V.6: an area can affect the circle. Direct hits only damage the caster's own barrier.
  return {origin,activity,item,ownerOnly:!activity.target?.template?.type};
}
function damageToken278(actor,options) {
  const hint=options?.tokenUuid ?? options?.token?.document?.uuid ?? options?.token?.uuid ?? options?.targetUuid;
  const docs=[...(actor?.getActiveTokens?.()??[])].map(t=>t.document??t);
  if (typeof hint==="string" && hint.includes(".Token.")) return docs.find(d=>d.uuid===hint)??null;
  if (options?.tokenId) return docs.find(d=>d.id===options.tokenId)??null;
  if (docs.length===1) return docs[0];
  const targeted=docs.filter(d=>[...(game.user?.targets??[])].some(t=>(t.document??t).uuid===d.uuid));
  return targeted.length===1 ? targeted[0] : null;
}
// The first damage share can exhaust the barrier before the same area reaches the next token.
function priorAreaBarrier(doc,src) {
  if (src.ownerOnly) return null;
  for (const token of doc.parent?.tokens??[]) for (const effect of token.actor?.effects??[]) {
    const f=effect.flags?.jjk5e;
    if (f?.kind!=="simpleDomainBarrier" || f.hp!==0 || f.originTokenUuid!==token.uuid) continue;
    const prefix=src.origin.id+":"+effect.uuid+":";
    if (f.events?.some(e=>e.id?.startsWith(prefix)&&e.hp===0) &&
        (isActiveGM() ? SIMPLE_SHARED.get(src.origin.id+":"+effect.uuid)?.members?.includes(doc.uuid) :
          tokenLevelId(doc)===tokenLevelId(token) && Math.hypot(tokenCenter(doc).x-f.x,tokenCenter(doc).y-f.y)<=ftToPx(doc.parent,f.radius??10)+1))
      return {uuid:effect.uuid,broken:true};
  }
  return null;
}
export function simpleDomainIntercept(actor,amount,options){
  if(!(amount>0)||!options||options.jjk5eSimpleDone||options.midiUndo)return true;
  const src=simpleOrigin(options);
  if(!src)return true;
  const doc=damageToken278(actor,options);
  const simple=doc && (priorAreaBarrier(doc,src)??simpleDomainAt(doc,null,src.ownerOnly));
  if(!simple)return true;
  // Minor Cursed Technique: only «cursed techniques or spells».
  if(simple.flags?.jjk5e?.techniquesOnly&&!(src.item.flags?.jjk5e?.technique||src.item.type==="spell"))return true;
  // The GM decides how much the barrier takes (one shared record per card and barrier, whoever applies the damage).
  // Without a GM the damage goes through unchanged.
  if(!isActiveGM()&&typeof game.users?.activeGM?.query!=="function")return true;
  const payload={effectUuid:simple.uuid,messageId:src.origin.id,targetUuid:doc.uuid,amount:Math.floor(amount)};
  (async()=>{
    const res=isActiveGM()?await handleSimpleQuery(payload,{user:game.user})
      :await Promise.resolve(game.users.activeGM.query(SIMPLE_QUERY,payload,{timeout:30000})).catch(()=>null);
    const overflow=res&&Number.isFinite(Number(res.overflow))?Math.max(0,Number(res.overflow)):amount;
    if(res?.took>0)await chat(actor,`<p><i class="fas fa-shield-halved"></i> ${t("Domain.SimpleAbsorbed",{name:esc(actor.name),dmg:res.took,left:overflow})}</p>`);
    // amount already carries dnd5e's multiplier and damage modifications: apply the rest as plain damage.
    if(overflow>0)await actor.applyDamage(overflow,{multiplier:1,ignore:true,isDelta:options.isDelta,originatingMessage:options.originatingMessage,jjk5eSimpleDone:true});
  })().catch(err=>reportError("simple domain",err));
  return false;
}
/**
 * GM: validate one damage share against a Simple Domain. Checks the card and its targeting mode,
 * that the user wrote it or owns the target, that the target really stands in that Simple Domain and that the amount
 * is not above twice the card's damage; then shares the absorption per card and barrier (simpleDomainAsk/After). A
 * target asked about twice gets its first answer back.
 */
export async function handleSimpleQuery(msg,{user}={}){
  if(!isActiveGM()||!msg||typeof msg.effectUuid!=="string"||typeof msg.targetUuid!=="string"||typeof msg.messageId!=="string")return null;
  const amount=Math.floor(Number(msg.amount));
  // The barrier is the one the target really stands in (never a document the request merely names).
  const target=await fromUuid(msg.targetUuid).catch(()=>null);
  const message=game.messages?.get?.(msg.messageId);
  // A barrier this card already broke no longer shows up around the target: its record for the card still counts.
  const known=SIMPLE_SHARED.get(`${msg.messageId}:${msg.effectUuid}`);
  const source=simpleOrigin({originatingMessage:message});
  if(!source)return null;
  const previous=known && Date.now()-known.at<=600000 &&
    (known.targets.has(target?.uuid) || (!source.ownerOnly && known.members?.includes(target?.uuid)));
  const active=target?simpleDomainAt(target,null,source.ownerOnly):null;
  const effect=previous && active?.uuid!==msg.effectUuid ? {uuid:msg.effectUuid,broken:true} : active;
  if (known?.members && !source.ownerOnly && !known.members.includes(target?.uuid)) return null;
  if(!effect||!target||!message||!user||!(amount>0)||amount>100000)return null;
  const author=message.author?.id??message.user?.id??message.user;
  if(!user.isGM&&author!==user.id&&!target.actor?.testUserPermission?.(user,"OWNER"))return null;
  if(effect.uuid!==msg.effectUuid)return null;
  const rolled=(message.rolls??[]).reduce((n,r)=>n+(Number(r.total)||0),0);
  if(rolled>0&&amount>2*rolled)return null;
  const key=`${message.id}:${effect.uuid}`;
  // Serialized per card and barrier: two clients applying the same card at once share one record.
  const prev=SIMPLE_KEY_QUEUE.get(key)??Promise.resolve();
  const run=prev.catch(()=>{}).then(()=>simpleShare(key,effect,target,amount,!source.ownerOnly));
  SIMPLE_KEY_QUEUE.set(key,run);
  try{return await run;}finally{if(SIMPLE_KEY_QUEUE.get(key)===run)SIMPLE_KEY_QUEUE.delete(key);}
}
const SIMPLE_KEY_QUEUE=new Map();
async function simpleShare(key,effect,target,amount,area=false){
  const entry=SIMPLE_SHARED.get(key)??{shared:null,targets:new Map(),at:Date.now()};
  if(entry.targets.has(target.uuid))return entry.targets.get(target.uuid);
  const ask=simpleDomainAsk(entry.shared,amount);
  let took=0;
  if(ask>0&&!effect.broken){
    if(area && !entry.members) {
      const scene=target.parent, sources=wardSources279(scene);
      entry.members=[...(scene?.tokens??[])].filter(t=>t.actor&&simpleDomainAt(t,sources)?.uuid===effect.uuid).map(t=>t.uuid);
    }
    const r=await absorbSimpleDomain(effect,ask,`${key}:${amount}`);
    took=r?r.absorbed:0;
  }
  const step=simpleDomainAfter(entry.shared,amount,took);
  entry.shared=step.shared;
  const out={took,overflow:step.overflow};
  entry.targets.set(target.uuid,out);
  SIMPLE_SHARED.set(key,entry);
  for(const [k,v] of SIMPLE_SHARED) if(Date.now()-v.at>10*60*1000) SIMPLE_SHARED.delete(k);
  return out;
}
export async function absorbSimpleDomain(effect,damage,eventId){
  if(!isActiveGM()||effect?.flags?.jjk5e?.kind!=="simpleDomainBarrier"||
      !Number.isFinite(damage)||damage<0||typeof eventId!=="string"||eventId.length>200) return null;
  const key=effect.uuid,previous=SIMPLE_DOMAIN_QUEUES.get(key)??Promise.resolve();
  const next=previous.catch(()=>{}).then(async()=>{
    if(!isActiveGM()) return null;
    const current=effect.parent?.effects?.get?.(effect.id);
    if(!current||current.uuid!==key)return null;
    const f=current.flags.jjk5e,history=Array.isArray(f.events)?f.events:[];
    const old=history.find(x=>x.id===eventId);
    if(old) return old.damage===damage?old:null;
    if(!liveWard(current)||!Number.isFinite(f.hp)||f.hp<0) return null;
    const absorbed=Math.min(f.hp,damage),result={id:eventId,damage,absorbed,overflow:damage-absorbed,hp:f.hp-absorbed};
    await current.update({"flags.jjk5e.hp":result.hp,"flags.jjk5e.events":[...history.slice(-99),result],disabled:result.hp===0});
    return result;
  });
  SIMPLE_DOMAIN_QUEUES.set(key,next);
  try{return await next;}finally{if(SIMPLE_DOMAIN_QUEUES.get(key)===next)SIMPLE_DOMAIN_QUEUES.delete(key);}
}
export async function endMovedSimpleDomain(token,changes){
  if(!isActiveGM()||!["x","y","elevation","level"].some(k=>Object.hasOwn(changes??{},k))) return;
  const actor=token.actor;
  const effect=actor?.effects?.find(e=>e.flags?.jjk5e?.kind==="simpleDomainBarrier"&&e.flags.jjk5e.originTokenUuid===token.uuid);
  if(!effect) return;
  const f=effect.flags.jjk5e,c=tokenCenter(token);
  if(c.x!==f.x||c.y!==f.y||tokenLevelId(token)!==(f.levelId??null)||Number(token.elevation??0)!==Number(f.elevation??0)) {
    // Perfect Shadow Style: «You can freely move and maintain Simple Domain».
    if([...(actor.items??[])].some(i=>i.flags?.jjk5e?.movingDomain===true)) await effect.update({"flags.jjk5e.x":c.x,"flags.jjk5e.y":c.y,"flags.jjk5e.levelId":tokenLevelId(token),"flags.jjk5e.elevation":Number(token.elevation??0)});
    else await safeDelete(effect);
  }
}
export async function claimFallingBlossomOffense(actor){
  if(!isActiveGM())return false;
  return queueDomainWork(async()=>{
    const e=actor?.effects?.find(x=>x.flags?.jjk5e?.kind==="fallingBlossomOffense"&&liveWard(x));
    if(!e)return false;
    await safeDelete(e);
    return !actor.effects.get(e.id);
  });
}
export function tokenLevelId(token) {
  const doc = token?.document ?? token;
  return typeof doc?.level === "string" ? doc.level : doc?.level?.id ?? null;
}
/** Star Guardian: is that token inside an anti-domain, or is it one of the stars that make it? */
export function antiDomainAt(target) {
  const doc = target?.document ?? target, scene = doc?.parent;
  if (!scene?.id || !doc?.uuid) return false;
  const standing = (uuid) => { let actor = null; try { actor = uuid ? fromUuidSync(uuid) : null; } catch { return false; } return [...(actor?.effects ?? [])].some((e) => e.flags?.jjk5e?.antiDomain && liveWard(e)); };
  const areas = [...(scene.regions ?? []), ...(scene.templates ?? [])].filter((a) => a.flags?.jjk5e?.antiDomain && standing(a.flags.jjk5e.antiDomain.by));
  if (!areas.length) return false;
  const star = doc.flags?.jjk5e?.summon?.summonerUuid;
  if (star && areas.some((a) => a.flags.jjk5e.antiDomain.by === star) && [...(doc.actor?.effects ?? [])].some((e) => /^Orbiting/.test(e.name) && liveWard(e))) return true;
  return areas.some((a) => insideArea(a, tokenCenter(doc), ftToPx(scene, 1)));
}
export function domainWard(target,sources) {
  const doc = target?.document ?? target;
  const actor = target?.actor ?? doc?.actor;
  if (!actor) return null;
  if (actor.flags?.jjk5e?.sureHitImmune) return "Celestial Body";
  if (actor.effects?.some((e) => e.flags?.jjk5e?.freedom && liveWard(e))) return "Freedom";
  if (actor.effects?.some((e) => liveWard(e) && e.flags?.jjk5e?.kind === "fallingBlossomDefense")) return "Falling Blossom Emotion";
  if (actor.effects?.some((e) => liveWard(e) && e.flags?.jjk5e?.kind === "domainAmplification")) return "Domain Amplification";
  const scene = doc?.parent;
  if (!scene?.id || !doc?.uuid) return null;
  if (antiDomainAt(doc)) return "Star Guardian";
  for (const source of sources?.scene===scene ? sources.wicker : (scene.tokens ?? [])) {
    const ward = source.actor?.effects?.find((e) => liveWard(e) && e.flags?.jjk5e?.kind === "hollowWickerProtection" &&
      e.flags.jjk5e.originTokenUuid === source.uuid && e.flags.jjk5e.chosenTokens?.includes(doc.uuid));
    const meta = ward?.flags?.jjk5e;
    if (!meta || meta.originTokenUuid !== source.uuid || !meta.chosenTokens?.includes(doc.uuid)) continue;
    if (tokenLevelId(source) !== tokenLevelId(doc)) continue;
    const center = tokenCenter(source), point = tokenCenter(doc);
    if (Math.hypot(center.x - point.x, center.y - point.y) <= ftToPx(scene, meta.radius ?? 15) + 1) return "Hollow Wicker Basket";
  }
  return null;
}
export async function activateDomainProtection(actor, item, activity) {
  if (!actor?.isOwner || !item || !activity) return;
  // The simpler versions of Creeps and Curses use the same wards: «Simple Domain (Minor Cursed Technique)».
  const name = baseName(item).replace(/ \((?:Minor|Major) Cursed Technique\)$/, "");
  const cost = Number(item.flags?.jjk5e?.ceCosts?.[activity.id]);
  const rounds = outputRounds(actor, 10);
  const duration = { rounds, seconds: 6 * rounds };
  if (name === "Falling Blossom Emotion" && cost === 5) {
    return setKindEffect(actor, "fallingBlossomDefense", { name, img: `${ICONS}/domain.svg`, duration,
      description: `<p>${t("Domain.Ward.FallingBlossom")}</p>` });
  }
  if(name==="Falling Blossom Emotion"&&cost===4){
    return setKindEffect(actor,"fallingBlossomOffense",{name:"Falling Blossom Emotion (Offense)",img:`${ICONS}/domain.svg`,
      duration,description:`<p>${t("Domain.Ward.FallingBlossomOffense")}</p>`});
  }
  // New Shadow Style (V.6, 1st level) uses the same barrier for free, as a bonus action and up to 15 ft.
  const shadowStyle=activity.id==="7e9fHJhPwYm4YhHv"&&item.flags?.jjk5e?.technique==="New Shadow Style";
  const simple=shadowStyle||(name==="Simple Domain"&&item.flags?.jjk5e?.simpleDomainBarrier===true&&cost===4);
  if (!simple&&(name !== "Hollow Wicker Basket" || cost !== 4)) return;
  const selected = [...(canvas?.tokens?.controlled ?? [])].filter((tk) => tk.actor?.uuid === actor.uuid);
  const tokens = bodies(actor);
  const source = selected.length === 1 ? selected[0] : tokens.length === 1 ? tokens[0] : null;
  const origin = source?.document ?? source;
  const scene = origin?.parent;
  if (!origin?.uuid || !scene?.id) return;
  if(simple){
    const hp=simpleDomainHP(actor),center=tokenCenter(origin);
    if(!(hp>0))return false;
    const radius=outputDistance(actor,shadowStyle?15:10);
    return setKindEffect(actor,"simpleDomainBarrier",{name:`Simple Domain (${radius} ft)`,img:`${ICONS}/domain.svg`,
      disabled:false,duration,
      description:`<p>${t("Domain.Ward.SimpleDomain",{hp})}</p>`,
      flags:{jjk5e:{hp,max:hp,events:[],radius,...(item.flags?.jjk5e?.techniquesOnly?{techniquesOnly:true}:{}),originTokenUuid:origin.uuid,x:center.x,y:center.y,levelId:tokenLevelId(origin),elevation:Number(origin.elevation??0)}}});
  }
  const radius = outputDistance(actor, 15);
  const chosen = [origin, ...[...(game.user?.targets ?? [])].map((tk) => tk.document ?? tk)]
    .filter((tk) => tk?.parent?.id === scene.id && tokenLevelId(tk) === tokenLevelId(origin))
    .filter((tk) => { const a = tokenCenter(origin), b = tokenCenter(tk); return Math.hypot(a.x-b.x,a.y-b.y) <= ftToPx(scene,radius)+1; })
    .map((tk) => tk.uuid).filter(Boolean);
  return setKindEffect(actor, "hollowWickerProtection", { name, img: `${ICONS}/domain.svg`, duration,
    description: `<p>${t("Domain.Ward.HollowWicker")}</p>`,
    flags: { jjk5e: { originTokenUuid: origin.uuid, radius, chosenTokens: [...new Set(chosen)] } } });
}
export function moveForcedSaves256(workflow,eligible) {
  workflow.saves??=new Set();
  workflow.failedSaves??=new Set();
  const saved=workflow.saves,failed=workflow.failedSaves;
  const key=t=>t?.document?.uuid??t?.uuid??t;
  const known=new Set([...(failed.documents??failed)].map(key));
  for (const target of [...(saved.documents??saved)]) {
    if (!eligible(target)) continue;
    if (!known.has(key(target))) { failed.add(target); known.add(key(target)); }
    saved.delete(target);
  }
}
function domainGuaranteedTarget(workflow, target) {
  return !!workflow?.actor && setting("domainSureHit") && domainOpen(workflow.actor)
    && (workflow.item?.flags?.jjk5e?.technique || domainAttackImbued(workflow.actor,workflow.activity)) && !sureHitBlocked(workflow.actor)
    && !barrierMarkerMeta(target) && insideDomain(getDomain(workflow.actor), target);
}
export function excludeDomainWardedTargets(workflow) {
  if (!workflow?.targets) return [];
  // Do not strip allied targets from explicitly healing, summoning, teleport or utility activities.
  const type=workflow.activity?.type;
  if(type && !["attack","save","damage"].includes(type)) return [];
  const protectedTargets = [...(workflow.targets.documents??workflow.targets)].filter((tk) => domainGuaranteedTarget(workflow, tk) && domainWard(tk));
  if (!protectedTargets.length) return [];
  const ids = new Set(protectedTargets.map((tk) => (tk?.document ?? tk)?.uuid).filter(Boolean));
  const exclude = (tk) => protectedTargets.includes(tk) || ids.has((tk?.document ?? tk)?.uuid);
  for (const key of ["targets", "hitTargets", "hitTargetsEC", "saves", "failedSaves", "applicationTargets", "effectTargets"]) {
    if (typeof workflow[key]?.has === "function" && typeof workflow[key]?.delete==="function") {
      // Midi TokenDocumentSets can include off-canvas documents invisible to their iterator.
      for(const tk of [...(workflow[key].documents??workflow[key])]) if(exclude(tk)) workflow[key].delete(tk);
    }
  }
  return protectedTargets;
}
/** No sure hit during an unresolved clash, or against targets outside the domain. */
export function sureHitBlocked(actor) {
  const state = getDomain(actor);
  if (!state) return false;
  if (state.clash && !state.clash.resolved) return true;
  let root = actor;
  if (state.reactionRootUuid) { try { root = fromUuidSync(state.reactionRootUuid); } catch { root = null; } }
  const window = root?.getFlag?.(MODULE_ID, "domainReactionWindow");
  if (window?.status === "open" && (state.reactionRootUuid ? window.openingId === state.reactionRootOpening : window.openingId === state.openingId)) return true;
  return state.lethal === false || !!state.noSureHit;
}

/** Region visibility for domain and clash zones (pure). Unknown values fall back to "layer". */
export function zoneVisibility(choice = setting("domainZoneVisibility")) {
  const V = globalThis.CONST?.REGION_VISIBILITY ?? { LAYER: 0, GAMEMASTER: 1, ALWAYS: 2 };
  return choice === "always" ? V.ALWAYS ?? 2 : choice === "gm" ? V.GAMEMASTER ?? 1 : V.LAYER ?? 0;
}
export async function restyleDomainZones() {
  const visibility = zoneVisibility();
  for (const scene of game.scenes ?? []) {
    const ids = [...(scene.regions ?? [])].filter((r) => (r.flags?.jjk5e?.domain || r.flags?.jjk5e?.clashZone) && r.visibility !== visibility).map((r) => ({ _id: r.id, visibility }));
    if (ids.length) await scene.updateEmbeddedDocuments("Region", ids);
  }
}
export function domainZoneShape(scene, type, x, y, r) {
  return type === "polygon" ? clippedDomainPolygon(scene, x, y, r) : regionShape(type, x, y, r);
}
/** A template cannot be clipped: shrink its drawn radius (feet) until the circle fits the map. */
export function fittedTemplateDistance(scene, x, y, radius) {
  const rect = sceneRectOf(scene);
  if (!rect) return sceneDistance(scene, radius);
  const room = Math.min(x - rect.x, y - rect.y, rect.x + rect.width - x, rect.y + rect.height - y);
  const grid = scene?.grid ?? {};
  // Template distances are in scene units: the domain's feet are converted, then capped to the room left on the map.
  const units = (room / (Number(grid.size) || 100)) * (Number(grid.distance) || 5);
  return Math.max(Math.min(feetToUnits(scene, radius), Math.floor(units * 100) / 100), Number(grid.distance) || 5);
}

// Reconnect only to a document owned by this exact opening, even if its saved ID was reused.
export function zoneFor278(scene,uuid,opening,ref) {
  const match=d=>d?.flags?.jjk5e?.domain===uuid && d.flags.jjk5e.openingId===opening;
  for (const [kind,docs] of [["Region",scene.regions],["MeasuredTemplate",scene.templates]]) {
    const doc=(ref?.kind===kind && docs?.get?.(ref.id)) || null;
    const live=match(doc)?doc:[...(docs??[])].find(match);
    if (live) return {kind,id:live.id,...(kind==="Region"?{shape:live.shapes?.[0]?.type??ref?.shape??"circle"}:{})};
  }
  return null;
}
export function sceneCasters278(scene) {
  const unique=new Map();
  for (const actor of [...(game.actors??[]),...[...(scene.tokens??[])].map(t=>t.actor)]) {
    const state=actor?.flags?.jjk5e?.domainState ?? actor?.getFlag?.(MODULE_ID,"domainState");
    if (actor?.uuid && state?.open && state.sceneId===scene.id) unique.set(actor.uuid,actor);
  }
  return [...unique.values()];
}
function currentOpening278(actor,state) {
  return !!state?.openingId && state.open && actor.effects?.some(e=>e.uuid===state.openingId && liveWard(e) &&
    (e.flags?.jjk5e?.kind==="domain" || e.flags?.jjk5e?.domainOpen));
}
export async function restoreScene278(scene) {
  if (!isActiveGM() || !scene?.id || game.scenes.get(scene.id)!==scene) return 0;
  let repaired=0;
  for (const actor of sceneCasters278(scene)) {
    const s=getDomain(actor);
    if (!isActiveGM() || !currentOpening278(actor,s) || ![s.x,s.y,s.radius].every(Number.isFinite) || s.radius<=0) continue;
    try {
      if (setting("domainZones")) {
        const zone=zoneFor278(scene,actor.uuid,s.openingId,s.zone);
        if (!zone || zone.id!==s.zone?.id || zone.kind!==s.zone?.kind) {
          await GM_EXTRA.domainZone({sceneId:scene.id,actorUuid:actor.uuid,openingId:s.openingId,
            color:"#a77fe0",name:t("Domain.Zone")+" · "+actor.name});
          const live=getDomain(actor);
          if (live?.openingId===s.openingId && zoneFor278(scene,actor.uuid,s.openingId,live.zone)) repaired++;
        }
      }
      const now=getDomain(actor);
      if (currentOpening278(actor,now) && now.openingId===s.openingId && setting("autoBarrierMarker") &&
          !now.noBarrier && now.hp>0 && ![...scene.tokens].some(tk=>{
            const f=barrierMarkerMeta(tk);return f?.actorUuid===actor.uuid && f.openingId===now.openingId;
          }) && await ensureBarrierMarker(actor)) repaired++;
      refreshDomainApps(actor);
    } catch(err) { reportError("domain recovery",err); }
  }
  if (isActiveGM()) {
    await syncClashZones(scene);
    if (setting("domainZones") && openDomainsOn(scene).some(a=>currentOpening278(a,getDomain(a)))) await domainSceneFX(scene,true);
  }
  return repaired;
}
const recovering278 = new WeakMap();
export function recoverScene278(scene) {
  if (!isActiveGM() || !scene?.id) return Promise.resolve(0);
  if (recovering278.has(scene)) return recovering278.get(scene);
  const work=queueDomainWork(()=>restoreScene278(scene)).finally(()=>recovering278.delete(scene));
  recovering278.set(scene,work);
  return work;
}
// preUpdateToken runs only on the initiating client. Cache the previous location on each GM client.
const movement278 = new WeakMap();
function rememberPosition278(token) {
  if (token?.parent) movement278.set(token,{parent:token.parent,x:token.x,y:token.y,width:token.width,height:token.height,level:tokenLevelId(token)});
}
function afterDomainMove278(token,changes) {
  if (!token?.parent || !["x","y","width","height","level","elevation","hidden"].some(k=>k in (changes??{}))) return;
  const before=movement278.get(token);
  rememberPosition278(token);
  if (barrierMarkerMeta(token) || isProp(token) || isCopy(token)) return;
  const track=before && game.user?.isGM && setting("domainCrossings");
  for (const app of DOMAIN_APPS.values()) {
    if (app.rendered && app.actor?.flags?.jjk5e?.domainState?.sceneId===token.parent.id) renderSoon(app);
  }
  if (!track) return;
  for (const actor of sceneCasters278(token.parent)) {
    const s=getDomain(actor),inside=insideDomain(s,token);
    if (insideDomain(s,before)!==inside && currentOpening278(actor,s))
      ui.notifications.info(esc(token.name??token.actor?.name??"Token")+" "+(inside?qol("entered the domain of","entró al dominio de"):qol("left the domain of","salió del dominio de"))+" "+esc(actor.name));
  }
}
export function installDomainObservers278() {
  const remember=sc=>{ if(game.user?.isGM) for (const token of sc?.tokens??[]) rememberPosition278(token); };
  for (const sc of game.scenes??[]) remember(sc);
  Hooks.on("createToken",rememberPosition278);
  Hooks.on("updateToken",afterDomainMove278);
  for (const hook of ["createToken","deleteToken","createActiveEffect","deleteActiveEffect","updateActiveEffect"]) {
    Hooks.on(hook,doc=>{
      const sceneId = hook.endsWith("Token") ? doc?.parent?.id : null;
      for (const app of DOMAIN_APPS.values()) {
        const tracked = app.actor?.flags?.jjk5e?.domainState?.sceneId;
        if (sceneId && tracked && tracked !== sceneId) { uiStats281.skippedScenes++; continue; }
        renderSoon(app);
      }
    });
  }
  Hooks.on("canvasReady",canvas=>{
    const scene=canvas?.scene;
    remember(scene);
    if (scene) recoverScene278(scene).catch(err=>reportError("domain canvas",err));
  });
  Hooks.on("userConnected",user=>{
    if (!user?.isGM || !isActiveGM()) return;
    for (const scene of game.scenes??[]) if (sceneCasters278(scene).length)
      recoverScene278(scene).catch(err=>reportError("domain reconnect",err));
  });
}

function clashGroups(scene) {
  const open = sceneCasters278(scene).map((a) => [a, getDomain(a)])
    .filter(([, s]) => s?.open && s.sceneId === scene.id && s.clash && !s.clash.resolved && Number.isFinite(s.x) && Number.isFinite(s.y));
  const byUuid = new Map(open.map(([a, s]) => [a.uuid, s]));
  const peers=clashPeers256(byUuid);
  const seen = new Set(), groups = [];
  for (const [actor] of open) {
    if (seen.has(actor.uuid)) continue;
    const group = [], stack = [actor.uuid];
    while (stack.length) {
      const uuid = stack.pop();
      if (seen.has(uuid) || !byUuid.has(uuid)) continue;
      seen.add(uuid); group.push(uuid);
      for (const peer of peers.get(uuid)) if (!seen.has(peer)) stack.push(peer);
    }
    if (group.length > 1) groups.push(group.sort());
  }
  return groups.map((uuids) => {
    const states = uuids.map((u) => byUuid.get(u));
    return { key: uuids.join("|"), x: states.reduce((n, st) => n + st.x, 0) / states.length,
      y: states.reduce((n, st) => n + st.y, 0) / states.length, radius: 87.5 * uuids.length, levelId: states[0].levelId ?? null };
  });
}
export async function syncClashZones(scene) {
  if (!isActiveGM() || !scene) return 0;
  const groups = setting("domainZones") ? clashGroups(scene) : [];
  const existing = [...(scene.regions ?? [])].filter((r) => r.flags?.jjk5e?.clashZone);
  let removed = 0;
  const keep=new Map();
  for (const region of existing) {
    const key=region.flags.jjk5e.clashZone;
    if (!groups.some(g=>g.key===key) || keep.has(key)) {
      await safeDelete(region);
      removed++;
    } else keep.set(key,region);
  }
  const v14 = (Number(game.release?.generation) || 0) >= 14;
  for (const g of groups) {
    const prior=keep.get(g.key);
    const r = ftToPx(scene, g.radius);
    const shape = domainFits(scene, g.x, g.y, r) ? (v14 ? "circle" : "ellipse") : "polygon";
    const data = { name: t("Domain.ClashZone"), color: CLASH_ZONE_COLOR, shapes: [domainZoneShape(scene, shape, g.x, g.y, r)],
      visibility: zoneVisibility(), flags: { jjk5e: { clashZone: g.key } } };
    if (v14) data.levels = g.levelId ? [g.levelId] : [];
    const geometry=JSON.stringify([data.shapes,g.levelId??null]);
    data.flags.jjk5e.clashGeometry=geometry;
    if (prior) {
      if (prior.flags.jjk5e.clashGeometry!==geometry && prior.update) {
        await prior.update({shapes:data.shapes,...(v14?{levels:data.levels}:{}),"flags.jjk5e.clashGeometry":geometry});
      }
      continue;
    }
    try { await scene.createEmbeddedDocuments("Region", [data]); } catch (err) { console.error(`${MODULE_ID} | clash region failed`, err); }
  }
  return removed;
}

export async function setDomain(actor, state) {
  if (!isActiveGM() || !actor) return false;
  const previous = getDomain(actor);
  if (state === null) await actor.unsetFlag(MODULE_ID, "domainState");
  else await actor.setFlag(MODULE_ID, "domainState", state);
  if (state?.openingId && previous?.openingId === state.openingId && previous.radius !== state.radius) {
    const scene = game.scenes?.get(state.sceneId);
    if (state.radius < previous.radius) {
      for (const uuid of previous.blastTargets ?? []) {
        const token = await fromUuid(uuid).catch(() => null);
        const effects = token?.actor?.effects?.filter(effect => effect.flags?.jjk5e?.kind === "domainWallPin" &&
          effect.flags.jjk5e.openingId === state.openingId) ?? [];
        for (const effect of effects) await safeDelete(effect);
      }
    }
    const moves = [...(scene?.tokens ?? [])].filter(token => {
      const marker = barrierMarkerMeta(token);
      return marker?.actorUuid === actor.uuid && marker.openingId === state.openingId;
    }).map(token => ({ _id: token.id, ...barrierMarkerPosition(scene, state) }));
    if (moves.length) await scene.updateEmbeddedDocuments("Token", moves).catch(err => reportError("barrier marker resize", err));
  }
  refreshDomainApps(actor);
  return true;
}

export async function damageBarrier(actor, amount, side = "outside", type = "") {
  if (!isActiveGM() || !["inside", "outside"].includes(side)) return null;
  const state = getDomain(actor);
  if (!state?.open || state.noBarrier || !Number.isFinite(Number(amount)) || Number(amount) < 0) return null;
  let dmg = Number(amount);
  const balanced = state.balanced;
  const flipped = state.flipped;
  if (!balanced) {
    const vulnSide = flipped ? "inside" : "outside";
    if (side === vulnSide && type !== "psychic") dmg *= 2;
    else if (side !== vulnSide) dmg = Math.floor(dmg / 2);
  }
  state.hp = Math.max(0, state.hp - dmg);
  state.damageTaken = (state.damageTaken ?? 0) + dmg;
  await setDomain(actor, state);
  for(const proxy of game.actors??[]){
    const f=proxy.flags?.jjk5e?.barrierMarker;
    if(f?.actorUuid===actor.uuid&&f.openingId===state.openingId)
      await proxy.update({"system.attributes.hp.value":state.hp},{jjk5eBarrier:true}).catch(err => reportError("barrier marker HP",err));
  }
  await chat(actor, `<p><i class="fas fa-shield-halved"></i> ${t("Domain.BarrierHit", { dmg, side: t(`Domain.Side.${side}`), hp: state.hp, max: state.max })}</p>`)
    .catch(err => reportError("barrier damage chat",err));
  if (state.hp <= 0) await closeDomainOf(actor, t("Domain.Shattered", { name: esc(actor.name) }), state.openingId);
  return state.hp;
}

/** Barrier attacks use a GM-reviewed dice formula and measured distance to the circle. */
function barrierAttackGeometry(state, token) {
  if (!state?.open || state.noBarrier || ![state.x, state.y, state.radius].every(Number.isFinite) || state.radius <= 0) return null;
  const doc = token?.document ?? token;
  const scene = game.scenes.get(state.sceneId);
  if (!scene || doc?.parent?.id !== scene.id || ![doc.x, doc.y].every(Number.isFinite)) return null;
  const level = typeof doc.level === "string" ? doc.level : doc.level?.id;
  if (state.levelId && level !== state.levelId) return null;
  const center = tokenCenter(doc);
  const units = squareFeet(scene), pixels = Number(scene.grid?.size ?? 100);
  if (!(units > 0 && pixels > 0)) return null;
  const distance = Math.hypot(center.x - state.x, center.y - state.y) / ftToPx(scene, 1);
  return { side: distance <= state.radius ? "inside" : "outside", distance: Math.abs(distance - state.radius) };
}
async function attackBarrier(actor, seeker, data) {
  if (!isActiveGM() || !seeker) return false;
  const state = getDomain(actor);
  if (!state?.open || state.openingId !== data.openingId || state.noBarrier) return false;
  if (typeof data.tokenUuid !== "string" || data.tokenUuid.length > 256) return false;
  const token = await fromUuid(data.tokenUuid).catch(() => null);
  if (token?.actor?.uuid !== seeker.uuid) return false;
  const geo = barrierAttackGeometry(state, token);
  // Weak Points: from inside, the barrier can only be damaged once this attacker has found its weak spot.
  if (geo?.side === "inside" && !(state.weakSpot ?? []).includes(seeker.uuid)) {
    await chat(seeker, `<p><i class="fas fa-crosshairs"></i> ${t("Domain.NeedWeakSpot", { name: esc(seeker.name) })}</p>`);
    return false;
  }
  const bonus = Number(data.bonus), range = Number(data.range);
  const formula = String(data.formula ?? "").trim();
  if (!geo || !Number.isFinite(range) || range < 0 || range > 2000 || geo.distance > range ||
      !Number.isInteger(bonus) || Math.abs(bonus) > 100 ||
      !/^\d{1,2}d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d{1,3})?$/.test(formula) ||
      !["", "psychic"].includes(data.type ?? "")) return false;
  if (typeof data.requestId !== "string" || data.requestId.length > 80) return false;
  if ((state.barrierRequests ?? []).includes(data.requestId)) return false;
  state.barrierRequests = [...(state.barrierRequests ?? []).slice(-99), data.requestId];
  await setDomain(actor, state);
  // Compression (900): attacks against the compressed barrier from outside have disadvantage.
  const disadvantage = !!state.compressed && geo.side === "outside";
  const attack = await new Roll(`${disadvantage ? "2d20kl1" : "1d20"} + (${bonus})`).evaluate();
  const natural = attack.dice?.[0]?.results?.find((d) => d.active !== false)?.result ?? attack.dice?.[0]?.total;
  const hit = natural === 20 || (natural !== 1 && attack.total >= state.ac);
  await attack.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t(hit ? "Domain.BarrierAttackHit" : "Domain.BarrierAttackMiss") });
  if (!hit) return { hit: false };
  if (data.nonmagical === true && (Number(state.refinement) || 0) >= 800) {
    await chat(actor, `<p><i class="fas fa-shield-halved"></i> ${t("Domain.DurableImmune", { name: esc(actor.name) })}</p>`);
    return { hit: true, hp: state.hp };
  }
  const damage = await new Roll(formula).evaluate();
  await damage.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t("Domain.HitBarrier") });
  if (getDomain(actor)?.openingId !== data.openingId) return false;
  const hp = await damageBarrier(actor, Math.max(0, damage.total), geo.side, data.type);
  return { hit: true, hp };
}
/**
 * A barrier marker's HP mirrors the domain barrier. HP changed on the marker by anything but the module (a damage card
 * applied to the marker, a sheet edit) is not written to the marker: damage goes to the domain barrier as an outside
 * hit, which then writes the marker; healing is refused (only the domain's own rules restore its barrier).
 */
export function guardBarrierMarker(actor, changes, options) {
  const meta = actor?.flags?.jjk5e?.barrierMarker;
  if (!meta || options?.jjk5eBarrier) return;
  const path="system.attributes.hp.value";
  const next = Object.hasOwn(changes??{},path) ? changes[path] : foundry.utils.getProperty(changes ?? {},path);
  if (next === undefined) return;
  if (next===null || next==="" || !Number.isFinite(Number(next))) return false;
  const before = Number(actor.system?.attributes?.hp?.value) || 0;
  const dmg = Math.max(0, Math.floor(before - (Number(next) || 0)));
  if (dmg > 0 && isActiveGM()) {
    queueDomainWork(async () => {
      const owner=await domainActor(meta.actorUuid);
      if (getDomain(owner)?.openingId !== meta.openingId) return null;
      return damageBarrier(owner, dmg, "outside");
    }).catch((err) => reportError("barrier marker damage", err));
  }
  return false;
}
export function barrierMarkerMeta(token){
  const doc=token?.document??token;
  const f=doc?.flags?.jjk5e?.barrierMarker;
  return f?.actorUuid&&f?.openingId?f:null;
}
function barrierMarkerPosition(scene, state) {
  const size = Number(scene.grid?.size) || 100;
  const radius = ftToPx(scene, state.radius);
  let x = state.x + radius - size / 2, y = state.y - size / 2;
  const rect = sceneRectOf(scene);
  if (rect) {
    if (x + size > rect.x + rect.width && state.x - radius - size / 2 >= rect.x) x = state.x - radius - size / 2;
    x = clamp(x, rect.x, Math.max(rect.x, rect.x + rect.width - size));
    y = clamp(y, rect.y, Math.max(rect.y, rect.y + rect.height - size));
  }
  return { x, y };
}
export async function createBarrierMarker(actor){
  return queueDomainWork(() => ensureBarrierMarker(actor));
}
export async function ensureBarrierMarker(actor){
    if (!isActiveGM()) return false;
    const state=getDomain(actor),scene=game.scenes.get(state?.sceneId);
    if(!state?.open||state.noBarrier||!scene||!Number.isFinite(state.x)||!Number.isFinite(state.y)||!Number.isFinite(state.radius)) return false;
    const meta={actorUuid:actor.uuid,openingId:state.openingId};
    const existing=[...scene.tokens].find(t=>{const f=barrierMarkerMeta(t);return f?.actorUuid===meta.actorUuid&&f.openingId===meta.openingId;});
    if(existing) return existing;
    const ActorClass=docClass("Actor");
    if(typeof ActorClass?.create!=="function"||typeof scene.createEmbeddedDocuments!=="function") return false;
    const previous=game.actors?.find?.(a=>{
      const f=a.flags?.jjk5e?.barrierMarker;
      return f?.actorUuid===actor.uuid && f.openingId===state.openingId && a.type==="npc";
    });
    const proxy=previous??await ActorClass.create({name:t("Domain.MarkerName",{name:actor.name}),type:"npc",img:`${ICONS}/domain.svg`,
      system:{attributes:{hp:{value:state.hp,max:state.max},ac:{calc:"flat",flat:state.ac}},
        // Durable Barrier (800+): immune to non-magical damage (dnd5e: physical types bypassed by magic).
        ...((Number(state.refinement)||0)>=800?{traits:{di:{value:["bludgeoning","piercing","slashing"],bypasses:["mgc"]}}}:{})},
      flags:{jjk5e:{barrierMarker:meta}},ownership:{default:0}});
    if(!proxy) return false;
    try{
      const {x,y}=barrierMarkerPosition(scene,state);
      const data={name:proxy.name,actorId:proxy.id,actorLink:true,x,y,width:1,height:1,
        texture:{src:`${ICONS}/domain.svg`},flags:{jjk5e:{barrierMarker:meta}}};
      if(state.levelId) data.level=state.levelId;
      const live=getDomain(actor);
      if (!isActiveGM() || !live?.open || live.openingId!==state.openingId || live.noBarrier || live.sceneId!==scene.id) { if (!previous) await safeDelete(proxy); return false; }
      const [marker]=await scene.createEmbeddedDocuments("Token",[data]);
      if(!marker) throw Error("No barrier marker created");
      return marker;
    }catch(err){
      if (!previous) await safeDelete(proxy);
      reportError("barrier marker",err);return false;
    }
}
export async function attackSelectedBarrier(){
  const targets=[...(game.user?.targets??[])];
  if(targets.length!==1) return false;
  const meta=barrierMarkerMeta(targets[0]);
  if(!meta) return false;
  const actor=await domainActor(meta.actorUuid),state=getDomain(actor);
  if(!state?.open||state.openingId!==meta.openingId||state.noBarrier) return false;
  return promptBarrierAttack(actor);
}
export async function promptBarrierAttack(actor) {
  const tk = canvas?.tokens?.controlled?.[0];
  const seeker = tk?.actor;
  if (!seeker?.isOwner || !tk?.document?.uuid) return ui.notifications.warn(t("Domain.SelectAttacker"));
  const state = getDomain(actor);
  if (!state?.open || state.noBarrier) return;
  const result = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.AttackBarrier") }, rejectClose: false,
    content: `<p>${t("Domain.BarrierAttackHint")}</p><label>${t("Domain.AttackBonus")}<input name="bonus" type="number" value="0"></label>
      <label>${t("Domain.AttackRange")}<input name="range" type="number" min="0" value="5"></label>
      <label>${t("Domain.DamageFormula")}<input name="formula" value="1d8"></label>
      <label><input type="checkbox" name="psychic">${t("Domain.Psychic")}</label>
      <label><input type="checkbox" name="nonmagical">${t("Domain.NonMagical")}</label>`,
    ok: { callback: (e,b) => ({ bonus: b.form.elements.bonus.valueAsNumber, range: b.form.elements.range.valueAsNumber,
      formula: b.form.elements.formula.value, type: b.form.elements.psychic.checked ? "psychic" : "", nonmagical: !!b.form.elements.nonmagical?.checked }) } });
  if (!result) return;
  const done = await requestDomainAuthority("attack", { ...result, actorUuid: actor.uuid, seekerUuid: seeker.uuid,
    tokenUuid: tk.document.uuid, openingId: state.openingId, requestId: foundry.utils.randomID() });
  if (!done) ui.notifications.warn(t("Domain.AttackRejected"));
  return done;
}
/** DC used against a domain: the caster's spell (CE) save DC, else 8 + proficiency + CE modifier. */
export function domainSaveDC(actor) {
  return Number(actor?.system?.attributes?.spell?.dc) || 8 + (Number(actor?.system?.attributes?.prof) || 2) + ceMod(actor);
}

export function darkCubeReinforcementCap(actor) {
  return actor ? reinforcementCap(ceMod(actor), characterLevel(actor), !!findItemByName(actor, "Black Box Reinforcement")) : 0;
}
/**
 * V.6 Forming a Weak Spot: once the barrier has lost at least 1/3 of its maximum HP, a creature outside can take an
 * action and make a STR, CHA or WIS save (against the caster's CE DC) to open a 10 × 10 ft hole while concentrating.
 */
export async function promptWeakHole() {
  const targets = [...(game.user?.targets ?? [])];
  const meta = targets.length === 1 ? barrierMarkerMeta(targets[0]) : null;
  const tk = canvas?.tokens?.controlled?.[0];
  if (!meta || !tk?.actor?.isOwner) return ui.notifications.warn(t("Domain.WeakHoleSelect"));
  const caster = await domainActor(meta.actorUuid), state = getDomain(caster);
  if (!state?.open || state.noBarrier || state.openingId !== meta.openingId) return;
  if ((Number(state.max) - Number(state.hp)) < Math.ceil(Number(state.max) / 3)) return ui.notifications.warn(t("Domain.WeakHoleTooSoon"));
  const ability = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.WeakHole") }, rejectClose: false,
    content: `<p>${t("Domain.WeakHoleHint", { dc: domainSaveDC(caster) })}</p>`,
    buttons: ["str", "cha", "wis"].map((a) => ({ action: a, label: CONFIG.DND5E?.abilities?.[a]?.label ?? a.toUpperCase() })) });
  if (!["str", "cha", "wis"].includes(ability)) return;
  return requestDomainAuthority("weakHole", { actorUuid: caster.uuid, seekerUuid: tk.actor.uuid, tokenUuid: tk.document.uuid, openingId: state.openingId, ability });
}
async function formWeakHole(caster, seeker, data) {
  const state = getDomain(caster);
  if (!state?.open || state.noBarrier || state.openingId !== data.openingId || !["str", "cha", "wis"].includes(data.ability)) return false;
  if ((Number(state.max) - Number(state.hp)) < Math.ceil(Number(state.max) / 3)) return false;
  const token = await fromUuid(data.tokenUuid).catch(() => null);
  if (token?.actor?.uuid !== seeker.uuid || barrierAttackGeometry(state, token)?.side !== "outside") return false;
  const save = Number(seeker.system?.abilities?.[data.ability]?.save?.value ?? seeker.system?.abilities?.[data.ability]?.save ?? seeker.system?.abilities?.[data.ability]?.mod) || 0;
  const dc = domainSaveDC(caster);
  const roll = await new Roll(`1d20 + ${save}`).evaluate();
  const ok = roll.total >= dc;
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t("Domain.WeakHoleRoll", { dc }) });
  if (ok) {
    await setDomain(caster, { ...getDomain(caster), weakHole: [...new Set([...(state.weakHole ?? []), seeker.uuid])] });
    // The hole stays open while the seeker concentrates: dropping this effect (or concentration) closes it.
    await seeker.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Domain.WeakHoleEffect", { domain: caster.name }), img: "modules/jjk5e/icons/states/escape.svg",
      statuses: ["concentrating"], flags: { jjk5e: { kind: "domainWeakHole", casterUuid: caster.uuid, openingId: state.openingId } } })]);
  }
  await chat(seeker, `<p><i class="fas fa-door-open"></i> ${t(ok ? "Domain.WeakHoleOpen" : "Domain.WeakHoleFail", { name: esc(seeker.name), domain: esc(caster.name) })}</p>`);
  return ok;
}
/**
 * V.6 expansion blast: creatures caught by the expansion but not chosen take Xd6 bludgeoning (X = CE modifier)
 * and are pushed to the edge of the barrier. The GM targets them and presses the card button.
 */
export const canResolveOutsideBlast = state => !!(state?.open && !state.noBarrier && !state.incomplete && !state.barrierless &&
  state.sceneId && Number.isFinite(state.x) && Number.isFinite(state.y) && !state.blastDone &&
  (state.openingRadius == null || state.radius === state.openingRadius));

function outsideBlastTarget(caster, state, token) {
  return !!(token?.actor && token.actor.uuid !== caster.uuid && !barrierMarkerMeta(token) && !isProp(token) && !isCopy(token) &&
    !state.blastTargets?.includes(token.uuid) && insideDomain(state, token));
}

export async function promptOutsideBlast(caster, openingId) {
  const state = getDomain(caster);
  if (!game.user.isGM || !canResolveOutsideBlast(state) || state.openingId !== openingId) return false;
  const tokens = [...(game.user?.targets ?? [])].map(tk => tk.document ?? tk)
    .filter(token => outsideBlastTarget(caster, state, token)).slice(0, 50);
  if (!tokens.length) { ui.notifications.warn(t("Domain.OutsideSelect")); return false; }
  const content = `<p>${t("Domain.OutsideGMHint")}</p>${tokens.map((token, i) => `<fieldset>
    <legend>${esc(token.name ?? token.actor.name)}</legend>
    <label>${t("Domain.OutsideObjects")} <input type="number" name="objects${i}" value="0" min="0" max="99" step="1"></label>
    <label class="jjk-check"><input type="checkbox" name="wall${i}"> ${t("Domain.OutsideWall")}</label>
    </fieldset>`).join("")}`;
  const entries = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("Domain.OutsideTitle") }, content, rejectClose: false,
    ok: { callback: (_event, button) => tokens.map((token, i) => ({ uuid: token.uuid,
      objects: button.form.elements[`objects${i}`].valueAsNumber, wall: button.form.elements[`wall${i}`].checked })) }
  });
  if (!entries) return false;
  return requestDomainAuthority("outsideBlast", { actorUuid: caster.uuid, openingId, entries });
}

function outsideBlastDestination(scene, state, token) {
  const center = tokenCenter(token);
  const dx = center.x - state.x, dy = center.y - state.y;
  const distance = Math.hypot(dx, dy);
  // No unique push direction at the center. Scene boundaries and walls require a GM decision.
  if (distance <= 0.5 || typeof token.object?.checkCollision !== "function") return null;
  const size = scene.grid?.size ?? 100;
  const width = (Number(token.width) || 1) * size, height = (Number(token.height) || 1) * size;
  const edge = ftToPx(scene, state.radius) + Math.hypot(width, height) / 2 + 1;
  const destination = { x: state.x + dx * edge / distance, y: state.y + dy * edge / distance };
  const x = Math.round(destination.x - width / 2), y = Math.round(destination.y - height / 2);
  const r = scene.dimensions?.sceneRect;
  if (!r || x < r.x || y < r.y || x + width > r.x + r.width || y + height > r.y + r.height ||
      token.object.checkCollision({ x: x + width / 2, y: y + height / 2 }, { origin: center, type: "move", mode: "any" })) return null;
  return { x, y };
}

async function outsideBlast(caster, data) {
  const state = getDomain(caster);
  if (!isActiveGM() || !canResolveOutsideBlast(state) || state.openingId !== data.openingId ||
      !Array.isArray(data.entries) || data.entries.length > 50) return false;
  const scene = game.scenes.get(state.sceneId);
  if (!scene) return false;
  const targets = new Map();
  for (const entry of data.entries) {
    const { uuid, objects, wall } = entry ?? {};
    if (typeof uuid !== "string" || !Number.isSafeInteger(objects) || objects < 0 || objects > 99 || typeof wall !== "boolean") return false;
    const doc = await fromUuid(uuid).catch(() => null);
    if (outsideBlastTarget(caster, state, doc) && typeof doc.actor.applyDamage === "function" && !targets.has(doc.actor.uuid))
      targets.set(doc.actor.uuid, { doc, objects, wall });
  }
  if (!targets.size) return false;
  const n = Math.max(0, state.openingModifier ?? ceMod(caster));
  const base = n ? await new Roll(reducedDamageDice(`${n}d6`, actorOutput(caster).tiers)).evaluate() : null;
  if (base) await base.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: caster }), flavor: t("Domain.OutsideBase") });
  for (const { doc, objects, wall } of targets.values()) {
    const latest = getDomain(caster);
    if (!canResolveOutsideBlast(latest) || latest.openingId !== state.openingId) return false;
    if (!outsideBlastTarget(caster, latest, doc)) continue;
    const roll = objects ? await new Roll(`${objects}d4`).evaluate() : null;
    const name = esc(doc.name ?? doc.actor.name);
    if (roll) await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: caster }), flavor: t("Domain.OutsideCollision", { name }) });
    const destination = wall ? null : outsideBlastDestination(scene, state, doc);
    // Record before the non-transactional native HP write so retrying cannot deal damage twice.
    if (!(await setDomain(caster, { ...latest, blastTargets: [...(latest.blastTargets ?? []), doc.uuid] }))) return false;
    try {
      const damage = (base?.total ?? 0) + (roll?.total ?? 0);
      if (damage > 0) await doc.actor.applyDamage([{ value: damage, type: "bludgeoning" }]);
      if (destination) await doc.update(destination);
      if (wall) await doc.actor.createEmbeddedDocuments("ActiveEffect", [{
        name: t("Domain.OutsideBreath"), img: `${ICONS}/domain.svg`,
        description: `<p>${t("Domain.OutsideBreathHint")}</p>`,
        flags: { jjk5e: { kind: "domainWallPin", openingId: state.openingId } }
      }]);
      if (!destination) await chat(caster, `<p>${t("Domain.OutsidePlace", { name })}</p>`);
    } catch (err) {
      reportError("domain expansion target", err);
      ui.notifications.error(t("Domain.OutsideReview", { name: doc.name ?? doc.actor.name }));
    }
  }
  const latest = getDomain(caster);
  if (latest?.openingId !== state.openingId) return false;
  await setDomain(caster, { ...latest, blastDone: true });
  return true;
}

/** Total Mastery (1000): inside your domain, action techniques become bonus actions and bonus actions become free.
 *  Applied when the domain opens and restored when it closes; originals are kept on each item. */
export async function setMasteryActivations(actor, on) {
  if (!actor?.isOwner) return 0;
  let n = 0;
  for (const item of actor.items) {
    if (!item.flags?.jjk5e?.technique || item.flags.jjk5e.domainActivity) continue;
    const acts = item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {});
    const saved = item.flags.jjk5e.masteryOriginal ?? {};
    const update = {};
    for (const act of acts) {
      if (!act?.id) continue;
      if (on) {
        const type = act.activation?.type;
        if (!["action", "bonus"].includes(type) || saved[act.id]) continue;
        saved[act.id] = { type, condition: act.activation?.condition ?? "" };
        update[`system.activities.${act.id}.activation.type`] = type === "action" ? "bonus" : "special";
        if (type === "bonus") update[`system.activities.${act.id}.activation.condition`] = t("Domain.MasteryFree");
      } else if (saved[act.id]) {
        update[`system.activities.${act.id}.activation.type`] = saved[act.id].type;
        update[`system.activities.${act.id}.activation.condition`] = saved[act.id].condition;
      }
    }
    if (!Object.keys(update).length) continue;
    update[`flags.${MODULE_ID}.masteryOriginal`] = on ? saved : null;
    await item.update(update);
    n++;
  }
  return n;
}

/** Full turn below 200, an action from 200, a bonus action at 1000 (V.6 Quicker Expansion / Total Mastery). */
export function domainActivationFor(ref) {
  return ref >= 1000 ? { type: "bonus", value: 1, condition: "" }
    : ref >= 200 ? { type: "action", value: 1, condition: "" }
      : { type: "special", value: null, condition: "Full turn: Action + Bonus Action + Movement" };
}
export async function syncDomainActivation(actor) {
  if (!actor?.isOwner) return 0;
  const want = domainActivationFor(refinementOf(actor));
  let changed = 0;
  for (const item of actor.items) {
    const id = item.flags?.jjk5e?.domainActivity;
    if (!id || item.flags?.jjk5e?.incompleteDomain) continue;
    const act = item.system?.activities?.get?.(id) ?? item.system?.activities?.[id];
    if (!act || (act.activation?.type === want.type && (act.activation?.condition ?? "") === want.condition)) continue;
    await item.update({ [`system.activities.${id}.activation`]: { ...(act.activation ?? {}), ...want, override: true } });
    changed++;
  }
  return changed;
}

export async function findWeakSpot(domainActor, seeker) {
  seeker = seeker ?? canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!seeker) return ui.notifications.warn(t("Notify.NoActor"));
  const res = await seeker.rollSkill?.({ skill: "prc" }, {}, {}) ?? null;
  const roll = Array.isArray(res) ? res[0] : res;
  const total = Number(roll?.total);
  if (!Number.isFinite(total)) return null;
  const ok = total >= 30;
  if (ok) await requestDomainAuthority("weakSpot", { actorUuid: domainActor.uuid, seekerUuid: seeker.uuid,
    openingId: getDomain(domainActor)?.openingId, total });
  await chat(seeker, `<p><i class="fas fa-crosshairs"></i> ${t(ok ? "Domain.WeakFound" : "Domain.WeakMissed", { name: esc(seeker.name), total })}</p>`);
  return ok;
}

export function clashRounds(diff) { return clashRoundsFromRefinement(diff); }

function clashParticipant(actor, state, status = t(`Domain.Role.${state.clash.role}`)) {
  return `<li data-role="${state.clash.role}"><strong>${esc(actor.name)}</strong>
    <span class="jjk-domain-clash-score" title="${esc(t("Domain.Refinement"))}">${esc(String(state.refinement))}</span>
    <small>${esc(status)}</small></li>`;
}

function clashReady265(state) {
  return !!state?.open && !!state.sceneId && state.radius>0 &&
    [state.x,state.y,state.radius].every(Number.isFinite) && state.refinement!=null &&
    String(state.refinement).trim()!=="" && Number.isFinite(Number(state.refinement)) && Number(state.refinement)>=0;
}

export async function resolveOpeningV6(actor) {
  const mine = getDomain(actor);
  if (!isActiveGM() || !clashReady265(mine)) return;
  const scene = game.scenes?.get?.(mine.sceneId);
  if (!scene) return;
  const others = [...(game.actors?.contents ?? []), ...[...(scene.tokens ?? [])].map((tk) => tk.actor)];
  const candidates = [...new Map(others.filter((a) => a?.uuid && a.uuid !== actor.uuid && getDomain(a)?.open)
    .map((a) => [a.uuid, a])).values()].filter((a) => {
    const state = getDomain(a);
    if (!clashReady265(state) || state.sceneId !== mine.sceneId || (state.levelId ?? null) !== (mine.levelId ?? null)) return false;
    return Math.hypot(state.x - mine.x, state.y - mine.y) <= ftToPx(game.scenes.get(mine.sceneId), state.radius + mine.radius);
  });
  const ids = candidates.map((a) => a.uuid).sort();
  const current = [mine.clash?.with ?? []].flat().sort();
  if (mine.clash && !mine.clash.resolved && ids.length === current.length && ids.every((id, i) => id === current[i])
      && candidates.every((a) => { const st = getDomain(a); return st.clash && !st.clash.resolved && [st.clash.with].flat().includes(actor.uuid); })) return;
  if (candidates.length > 1) {
    const actors = [actor, ...candidates];
    const results = multiDomainClash(actors.map((a) => ({ id: a.uuid, refinement: getDomain(a).refinement })));
    const clashId = foundry.utils.randomID();
    for (const a of actors) {
      const state = getDomain(a);
      const result = results.find((r) => r.id === a.uuid);
      state.clash = {
        id: clashId, with: result.opponents, role: result.role, rounds: result.rounds,
        resolved: false, thirdChecked: false, multi: true, clock: Number(game.time?.worldTime) || 0
      };
      await setDomain(a, state);
    }
    const lines = actors.map((a) => {
      const state = getDomain(a), result = results.find((r) => r.id === a.uuid);
      const outcome = result.role === "loser" ? t("Domain.MultiRounds", { n: result.rounds }) : t(`Domain.Role.${result.role}`);
      return clashParticipant(a, state, outcome);
    }).join("");
    await docClass("ChatMessage").create({ content: `<div class="jjk5e-card jjk-domain-clash"><h3><i class="fas fa-yin-yang" aria-hidden="true"></i> ${t("Domain.MultiClash")}</h3><ul class="jjk-domain-clash-casters" aria-label="${esc(t("Domain.Refinement"))}">${lines}</ul><p class="hint">${t("Domain.MultiClashHint")}</p></div>` })
      .catch((err) => reportError("domain clash chat", err));
    await syncClashZones(scene).catch((err) => reportError("clash zone", err));
  animateDomainClash(scene, actors);
    for (const a of actors) {
      const result = results.find((r) => r.id === a.uuid);
      if (result.role === "loser" && result.rounds === 0) await closeDomainOf(a, t("Domain.ClashLost", { name: esc(a.name) }));
    }
    return;
  }
  const rival = candidates[0];
  if (!rival) return;
  const rs = getDomain(rival);
  const diff = mine.refinement - rs.refinement;
  // Anti-Domain Clash (non-lethal domains): the domain with more refinement destroys the other at once.
  const antiClash = mine.lethal === false || rs.lethal === false;
  const rounds = antiClash && diff !== 0 ? 0 : clashRounds(Math.abs(diff));
  const [win, lose] = diff >= 0 ? [actor, rival] : [rival, actor];
  const equal = diff === 0;
  const tag = (role, w) => ({ with: w.uuid, role, rounds: equal ? null : rounds, resolved: false, thirdChecked: false, clock: Number(game.time?.worldTime) || 0 });
  mine.clash = tag(equal ? "equal" : (win === actor ? "winner" : "loser"), rival);
  rs.clash = tag(equal ? "equal" : (win === rival ? "winner" : "loser"), actor);
  await setDomain(actor, mine);
  await setDomain(rival, rs);
  const text = equal ? t("Domain.ClashEqual")
    : t(rounds === 0 ? "Domain.ClashResultNow" : "Domain.ClashResult", { win: esc(win.name), lose: esc(lose.name), rounds, diff: Math.abs(diff) });
  await docClass("ChatMessage").create({ content: `<div class="jjk5e-card jjk-domain-clash">
    <h3><i class="fas fa-yin-yang" aria-hidden="true"></i> ${t("Domain.Clash")}</h3>
    <ul class="jjk-domain-clash-casters" aria-label="${esc(t("Domain.Refinement"))}">${clashParticipant(actor, mine)}${clashParticipant(rival, rs)}</ul>
    <p>${text}</p><p class="hint">${t("Domain.ClashNoSureHit")}</p></div>` })
    .catch((err) => reportError("domain clash chat", err));
  await syncClashZones(scene).catch((err) => reportError("clash zone", err));
  animateDomainClash(scene, [actor, rival]);
  if (!equal && rounds === 0) await closeDomainOf(lose, t("Domain.ClashLost", { name: esc(lose.name) }));
}

/** «The loser's domain area will shrink by 15 ft per round passed», and with its last round it breaks. `same`: nobody moved the clash in between. */
async function loseGround(a, s, elapsed, same) {
  s.clash.rounds = Math.max(0, (s.clash.rounds ?? 0) - elapsed);
  s.clash.clock = Number(game.time?.worldTime) || 0;
  s.radius = Math.max(15, s.radius - 15 * elapsed);
  await setDomain(a, s);
  if (s.zone) await GM_EXTRA.domainZoneResize({ sceneId: s.sceneId, zone: s.zone, x: s.x, y: s.y, radius: s.radius,
    actorUuid: a.uuid, openingId: s.openingId }).catch((err) => reportError("domain zone resize", err));
  const fresh=getDomain(a);
  if (!isActiveGM() || !fresh?.open || fresh.openingId!==s.openingId || fresh.clash?.resolved || fresh.clash?.role!=="loser" || !same(fresh.clash)) return;
  if (fresh.clash.rounds <= 0) await closeDomainOf(a, t("Domain.ClashLost", { name: esc(a.name) }));
  else await chat(a, `<p><i class="fas fa-compress"></i> ${t("Domain.ClashShrink", { name: esc(a.name), r: s.radius, rounds: s.clash.rounds })}</p>`)
    .catch((err) => reportError("domain shrink chat", err));
}
/** GM: outside a combat nobody turns the rounds, so the clock of the world does: 6 seconds are one. */
export async function tickClashesByClock(scenes = game.scenes ?? []) {
  if (!isActiveGM()) return;
  const now = Number(game.time?.worldTime) || 0, fighting = (a) => [...(game.combats ?? [])].some((c) => c.started && [...(c.combatants ?? [])].some((x) => x.actor?.uuid === a.uuid));
  for (const scene of scenes) for (const a of sceneCasters278(scene)) {
    const s = getDomain(a);
    if (!s?.open || s.sceneId !== scene.id || s.clash?.role !== "loser" || s.clash.resolved || fighting(a)) continue;
    const clock = Number(s.clash.clock), elapsed = Number.isFinite(clock) ? Math.floor((now - clock) / 6) : 0;
    // A clock that went back, or a clash of before 3.68, starts counting from here.
    if (elapsed < 0 || !Number.isFinite(clock)) { s.clash.clock = now; await setDomain(a, s); }
    else if (elapsed) await loseGround(a, s, elapsed, (x) => x.clock === now);
  }
}

/** GM: each new round, losing domains shrink 15 ft and lose a round; at 0 they break.
 * Scope ticks to the combat that changed, and persist the last processed round. */
const CLASH_TICK_QUEUES = new Map();
export async function tickClashes(combat = game.combat) {
  if (!isActiveGM() || !combat?.id) return;
  const sceneId = combat.scene?.id ?? (typeof combat.scene === "string" ? combat.scene : combat.sceneId);
  const round = Number(combat.round);
  // A combat that is not linked to a scene ticks the clashes of its combatants wherever they are.
  if (!Number.isInteger(round) || round < 1) return;
  const key = combat.id;
  const participants = [...new Map([...(combat.combatants ?? [])].map((c) => c.actor)
    .filter((a) => a?.uuid).map((a) => [a.uuid, a])).values()].map(actor=>{
      const state=getDomain(actor);
      return {actor,opening:state?.openingId,clashId:state?.clash?.id,wasOpen:!!state?.open};
    });
  const previous = CLASH_TICK_QUEUES.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    if (!isActiveGM()) return;
    for (const {actor:a,opening,clashId,wasOpen} of participants) {
      const s = getDomain(a);
      if (!wasOpen || !s?.open || s.openingId!==opening || s.clash?.id!==clashId ||
          (sceneId && s.sceneId !== sceneId) || s.clash?.role !== "loser" || s.clash.resolved) continue;
      const last = s.clash.lastTick;
      // Another live combat on the scene does not tick this clash; once that combat is gone, a new one restarts the count.
      const sameCombat = last?.combatId === key;
      if (last && !sameCombat && game.combats?.get?.(last.combatId)) continue;
      if (sameCombat && round <= last.round) continue;
      s.clash.lastTick = { combatId: key, round };
      const elapsed = sameCombat && Number.isInteger(last.round) ? round - last.round : 1;
      await loseGround(a, s, elapsed, (now) => now.lastTick?.combatId === key && now.lastTick.round === round);
    }
  });
  CLASH_TICK_QUEUES.set(key, next);
  try { await next; }
  finally { if (CLASH_TICK_QUEUES.get(key) === next) CLASH_TICK_QUEUES.delete(key); }
}

/** Barrierless Domain: 1/3 of max HP in one instance → CON save DC 15 + half the damage or the domain is destroyed. */
export async function barrierlessHit(actor, dmg) {
  const s = getDomain(actor);
  if (!s?.open || !s.barrierless) return;
  const max = Number(actor.system?.attributes?.hp?.max) || 0;
  if (!max || dmg * 3 < max) return;
  const dc = 15 + Math.floor(dmg / 2);
  let roll;
  if (typeof actor.rollSavingThrow === "function") {
    const result = await actor.rollSavingThrow({ ability: "con", target: dc }, { configure: false });
    roll = Array.isArray(result) ? result[0] : result;
  } else {
    const con = actor.system.abilities?.con ?? {};
    const bonus = Number(con.save?.value ?? con.save ?? con.mod) || 0;
    roll = await new Roll(`1d20 + ${bonus}`).evaluate();
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Domain.BarrierlessSave", { dc }) });
  }
  if (Number.isFinite(roll?.total) && roll.total < dc)
    await closeDomainOf(actor, t("Domain.Shattered", { name: esc(actor.name) }), s.openingId);
}

/**
 * Burnout Recovery (V.6 Rules of Thumb): with Reverse Cursed Technique and 750+ refinement, spend 4 CE (reaction)
 * and make a CON save (DC 5, +5 per success, reset on a long rest). Success ends burnout; failure deals 8d6 psychic
 * and the sorcerer cannot take actions or bonus actions until the start of their next turn.
 */
/** Successes that still raise the DC: +5 each, −5 for every full minute (world time) since the last one. */
function burnoutRecoveryWins(actor) {
  const raw = actor?.getFlag?.(MODULE_ID, "burnoutRecoveries");
  if (!raw) return 0;
  if (typeof raw !== "object") return Math.max(0, Number(raw) || 0); // older numeric flag
  const minutes = Math.floor(Math.max(0, (Number(game.time?.worldTime) || 0) - (Number(raw.time) || 0)) / 60);
  return Math.max(0, (Number(raw.wins) || 0) - minutes);
}

export function canRecoverBurnout(actor) {
  return !!actor && inBurnout(actor) && refinementOf(actor) >= 750
    && actor.items.some((i) => /^Reverse Cursed Technique/i.test(baseName(i)));
}

export async function burnoutRecovery(actor) {
  actor = requireActor(actor);
  if (!canRecoverBurnout(actor)) return ui.notifications.warn(t("Burnout.RecoveryUnavailable"));
  if (!(await spendCE(actor, 4, t("Burnout.Recovery")))) return false;
  const wins = burnoutRecoveryWins(actor);
  const dc = 5 + 5 * wins;
  const con = actor.system.abilities?.con ?? {};
  const bonus = Number(con.save?.value ?? con.save ?? con.mod) || 0;
  const roll = await new Roll(`1d20 + ${bonus}`).evaluate();
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Burnout.RecoverySave", { dc }) });
  if (roll.total >= dc) {
    await actor.setFlag(MODULE_ID, "burnoutRecoveries", { wins: wins + 1, time: Number(game.time?.worldTime) || 0 });
    const ids = actor.effects.filter((e) => e.flags?.jjk5e?.kind === "burnout" || e.flags?.jjk5e?.burnout).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    await chat(actor, `<p><i class="fas fa-brain"></i> ${t("Burnout.RecoverySuccess", { name: esc(actor.name) })}</p>`);
    return true;
  }
  const dmg = await new Roll("8d6").evaluate();
  await dmg.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Burnout.RecoveryFail") });
  if (typeof actor.applyDamage === "function") await actor.applyDamage([{ value: dmg.total, type: "psychic" }]);
  await setKindEffect(actor, "brainstrain", {
    name: t("Burnout.RecoveryFailEffect"), img: `${ICONS}/burnout.svg`, statuses: ["incapacitated"],
    duration: { rounds: 1 }, description: `<p>${t("Burnout.RecoveryFail")}</p>`, flags: { dae: { specialDuration: ["turnStart"] }, [MODULE_ID]: { until: "bearerStart" } }
  });
  return false;
}

/** Equal clash: at 1/3 HP the caster rolls a flat DC 15 or the domain breaks. */
export async function checkEqualClash(actor) {
  if (!isActiveGM()) return;
  const s = getDomain(actor);
  if (s?.clash?.role !== "equal" || s.clash.resolved || s.clash.thirdChecked) return;
  const hp = actor.system?.attributes?.hp;
  if (!hp || Number(hp.value) > Math.floor(Number(hp.max) / 3)) return;
  s.clash.thirdChecked = true;
  await setDomain(actor, s);
  const roll = await new Roll("1d20").evaluate();
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Domain.EqualCheck") });
  if (roll.total < 15) await closeDomainOf(actor, t("Domain.ClashLost", { name: esc(actor.name) }));
}
