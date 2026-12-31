/**
 * JJK5e — rules that used to be left to the GM: mindsets, creativity, movement, mass strikes. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkRulings at the end of its own file and hands over what these functions share with the rest.
 */
import { inFeet, MODULE_ID, liveWard, hasFeatureNamed, baseName, characterLevel, ceMod } from "./jjk5e-base.mjs";
import { pendingInterjections, isWordV6, v6Scaling, resonanceThresholdsV6, shadowWeaponAttacks, offBeatChangesV6, activeEffectNamed, itemSeized277, metalDiceV6 } from "./jjk5e-technique-numbers.mjs";
import { poolHealActivity } from "./jjk5e-rct-lookup.mjs";
import { PACHINKO_BET } from "./jjk5e-technique-passives.mjs";
import { liveMindset, professionalChanges, rushDamageTargets, justAdvantage, ensureCheckSucceeds, useTen } from "./jjk5e-mindsets.mjs";
import { writeHealth253 } from "./jjk5e-health-rules.mjs";
import { extendedDuration, creativityState, transmutationOptions, CREATIVITY_OPTIONS } from "./jjk5e-creativity.mjs";
import { ownDomainSource } from "./jjk5e-domain-desk.mjs";
import { originActor, facelessActivity } from "./jjk5e-corruption.mjs";
import { getDomain } from "./jjk5e-domain-field.mjs";
import { nextDie } from "./jjk5e-minions.mjs";
import { hasManifestedSpirit } from "./jjk5e-spirits.mjs";

let actionTurn, activityNameEs, actorToken, chat, clawCount237, clawLimit237, combatInteractionActivity, configureCreativity, creativityPlanFor, domainOpen, esc, extraOutputSteps, findPool, fxChanges, hasKind, inspiration, isActiveGM, isQuickRecovery, jjkRollData, kindEffect, managedCE, midiActive, midiCEGuard, optOn, originScaling, ownTurn, pachinkoAllowed, partialClaw237, placesEngine, poolMax, poolValue, reactionTurnKey, reportError, safeDelete, setKindEffect, spendCE, t, tokenWithinFeet, ui, updateOutputActivity, viaTech;
export function linkRulings(d) { ({ actionTurn, activityNameEs, actorToken, chat, clawCount237, clawLimit237, combatInteractionActivity, configureCreativity, creativityPlanFor, domainOpen, esc, extraOutputSteps, findPool, fxChanges, hasKind, inspiration, isActiveGM, isQuickRecovery, jjkRollData, kindEffect, managedCE, midiActive, midiCEGuard, optOn, originScaling, ownTurn, pachinkoAllowed, partialClaw237, placesEngine, poolMax, poolValue, reactionTurnKey, reportError, safeDelete, setKindEffect, spendCE, t, tokenWithinFeet, ui, updateOutputActivity, viaTech } = d); }

// V.6 · Cursed Speech, Prayer Song, Ratio, Star Rage and Straw Doll.
/** Marcado and Blood Burst, once per turn: the turn is kept on the actor, so the undo of the use and a reload of the page find it. */
export const spendTurnV6 = (actor, key) => { const turn = reactionTurnKey(); return turn && actor?.isOwner ? actor.setFlag(MODULE_ID, key, turn).catch((err) => reportError("once per turn", err)) : null; };
const turnSpentV6 = (actor, key) => !!reactionTurnKey() && actor?.getFlag?.(MODULE_ID, key) === reactionTurnKey();
export const lastAttackV6 = new WeakMap();
export const ratioV6 = new WeakMap();
export const esFive = () => game.i18n?.lang?.startsWith("es");
export function markedV6(actor) {
  return turnSpentV6(actor, "marcadoTurn");
}
export function beatV6(actor) {
  if (!actor?.items?.some?.(i=>i.flags?.jjk5e?.technique==="Prayer Song")) return 0;
  if (ownDomainSource(actor,"Domain Expansion: Dance Dance Revolution")) return 10;
  const beat = actor.getFlag?.(MODULE_ID,"techTrackers")?.beat;
  if (!beat?.active || !actor.effects?.some(e=>e.flags?.jjk5e?.beatEffect && liveWard(e))) return 0;
  return Math.min(hasFeatureNamed(actor,"Crescendo")?10:5, Number(beat.value)||0);
}
export function dancingV6(actor) { return beatV6(actor)>0; }
async function interjectV6(actor) {
  if (pendingInterjections.has(actor)) return;
  pendingInterjections.add(actor);
  try { return await chooseInterjectionV6(actor); }
  finally { pendingInterjections.delete(actor); }
}
async function chooseInterjectionV6(actor) {
  const item = actor.items.find(i=>i.flags?.jjk5e?.technique==="Cursed Speech" && baseName(i)==="Power of Words");
  const acts = item?.system?.activities;
  const words = (acts?.contents ?? Object.values(acts ?? {})).filter(isWordV6);
  if (!words.length) return ui.notifications.warn(t("Notify.InterjectionNoWords"));
  // Quick Tongue: one more word until the long rest.
  const chosen = [actor.getFlag(MODULE_ID,"interjectionWord") ?? []].flat();
  const locked = chosen.length >= (hasFeatureNamed(actor,"Quick Tongue") ? 2 : 1);
  const options = words.filter(a=>!locked || chosen.includes(a.id));
  if (!options.length) return ui.notifications.warn(t("Notify.InterjectionLocked"));
  const result = await foundry.applications.api.DialogV2.prompt({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: "Interjection" },rejectClose:false,
    content:sixSelectV6("word",options.map(a=>[a.id,activityLabel(a)]),esFive()?"Palabra":"Word")+
      sixSelectV6("mode",[["bonus",esFive()?"Acción adicional":"Bonus action"],["reaction",esFive()?"Reacción":"Reaction"]],esFive()?"Cuándo":"When")+'<p>'+
      (esFive()?"La palabra elegida se conserva hasta el descanso largo.":"Choose one word until the next long rest.")+'</p>',
    ok:{callback:(_e,b)=>({word:b.form.elements.word.value,mode:b.form.elements.mode.value})}
  });
  const word = options.find(a=>a.id===result?.word);
  if (!word || !["bonus","reaction"].includes(result.mode) || !actor.isOwner) return;
  if (!chosen.includes(word.id)) await actor.setFlag(MODULE_ID,"interjectionWord",chosen.length ? [...chosen,word.id] : word.id);
  if ([actor.getFlag(MODULE_ID,"interjectionWord")].flat().includes(word.id)) return word.use({jjkInterjection:result.mode},{configure:true},{});
}

export function prepareFiveV6(act,usage) {
  const actor=act?.actor ?? act?.item?.actor;
  if (!actor) return true;
  if (limitedBeatV6(actor,act.activation?.type)) {
    ui.notifications.warn(t("Notify.CrescendoTiming"));
    return false;
  }
  if (!act.item?.flags?.jjk5e?.technique) return true;
  if (act.id==="5Ame8xIferM4mbzE" && actor.isOwner) {
    interjectV6(actor).catch(err=>reportError("Interjection",err));
    return false;
  }
  if (act.id==="6vfB7yNFal6DmnTZ" && markedV6(actor)) {
    ui.notifications.warn(esFive()?"Marcado ya se usó este turno.":"Marcado was used this turn.");
    return false;
  }
  if (!nailGateV6(actor,act)) {
    ui.notifications.warn(esFive()?"Inicia Nail Projectile o compra dos clavos adicionales.":"Start Nail Projectile or pay for two more nails.");
    return false;
  }
  if (act.id==="1wNx9Qj41WZSGVIR") {
    const target=[...(game.user?.targets??[])][0]?.actor;
    const hp=Number(target?.system?.attributes?.hp?.max);
    ui.notifications.info(t("Notify.ResonanceThresholds", { thresholds: resonanceThresholdsV6(hp) }));
  }
  const ownLimit=v6Scaling(actor,act), limit=ownLimit===null ? null : ownLimit+extraOutputSteps(actor,act);
  const edits={};
  if (limit!==null) {
    edits["consumption.scaling.max"]=String(limit+1);
    edits["consumption.scaling.allowed"]=limit>0;
  }
  if (isWordV6(act) && act.id==="2k2T3rPBNDGM0Tcw") {
    edits["target.affects.count"]=String(Math.max(1,game.user?.targets?.size||0));
  }
  if (usage?.jjkInterjection && isWordV6(act)) {
    if (!hasFeatureNamed(actor,"Interjection") || ![actor.getFlag(MODULE_ID,"interjectionWord")].flat().includes(act.id) ||
        !["bonus","reaction"].includes(usage.jjkInterjection) || !act.updateSource) return false;
    edits["activation.type"]=usage.jjkInterjection;
    edits["activation.override"]=true;
    edits["activation.condition"]="";
  }
  if (act.updateSource && Object.keys(edits).length && actor.items?.get?.(act.item.id)?.system?.activities?.get?.(act.id)!==act)
    updateOutputActivity(actor,act,edits);
  return true;
}

function attackDiceV6(actor,collapse) {
  const last=lastAttackV6.get(actor);
  const attack=last && last.turn===reactionTurnKey() && last.act.item?.actor?.uuid===actor.uuid &&
    !last.act.item.isHidden && (!last.act.item.id || actor.items.get(last.act.item.id) || !last.act.item.documentName) ? last.act : null;
  const list=shadowWeaponAttacks(actor,"damage");
  const src=attack || (collapse && list.find(a=>a.item?.system?.equipped)) || (list.length===1?list[0]:null);
  const roll=src?.getDamageConfig?.({isCritical:false})?.rolls?.[0];
  const part=src?.item?.system?.damage?.base;
  const formula=roll?.parts?.join(" + ") || (part?.denomination ? String(part.number||1)+"d"+part.denomination : "");
  const match=/\b(\d*)d(\d+)\b/i.exec(formula);
  if (!match) return null;
  const resolved=Roll.replaceFormulaData?.(formula,roll?.data ?? src.item.getRollData?.() ?? {},{missing:"0"}) ?? formula;
  return {formula:resolved,faces:match[2],type:roll?.options?.type ?? [...(part?.types??[])][0]};
}
export function damageFiveV6(config,actor) {
  const act=config.subject, first=config.rolls?.[0];
  if (!actor || !act || !first?.parts || first.options?.jjkFive) return;
  if (act.id==="G3dpZLmajvGLLBkj" || act.id==="6vfB7yNFal6DmnTZ") {
    const collapse=act.id==="G3dpZLmajvGLLBkj";
    const dice=attackDiceV6(actor,collapse);
    const roll=collapse?config.rolls[1]:first;
    if (!dice || !roll) {
      ui.notifications.warn(esFive()?"Verifica el dado del ataque original.":"Check the original attack die.");
      return;
    }
    if (collapse) {
      const bonus=ownDomainSource(actor,"Domain Expansion: Golden Ratio")?5:hasFeatureNamed(actor,"Improved Ratio")?4:3;
      const critical=optOn("crunchyCrits")?"2 * ("+dice.formula+")":
        dice.formula.replace(/\b(\d*)d(\d+)\b/gi,(_die,n,faces)=>String(2*Number(n||1))+"d"+faces);
      roll.parts=[critical+" + "+bonus+"d"+dice.faces];
    } else roll.parts=["2d"+dice.faces];
    if (dice.type) roll.options={...roll.options,type:dice.type,types:[dice.type]};
    first.options={...first.options,jjkFive:true};
    return;
  }
  if (act.type!=="attack" || !actor.items?.some?.(i=>i.flags?.jjk5e?.technique==="Ratio")) return;
  const ratio=ratioV6.get(actor);
  const golden=!!ownDomainSource(actor,"Domain Expansion: Golden Ratio");
  if (golden || (ratio && ratio.turn===reactionTurnKey() && ratio.act.id===act.id && ratio.act.item.id===act.item?.id)) {
    config.isCritical=true;
    for (const roll of config.rolls) roll.options={...roll.options,isCritical:true};
  }
  if (config.isCritical || config.midiOptions?.isCritical || first.options?.isCritical) {
    const melee=act.attack?.type?.classification==="weapon" && act.attack?.type?.value==="melee";
    const count=golden?5:["Critical Focus","Ratio","Collapse","Improved Ratio"].filter(name=>actor.items?.some?.(i=>i.flags?.jjk5e?.technique==="Ratio" && baseName(i)===name)).length;
    const extra=count-(melee?Math.min(count,Number(actor.flags?.dnd5e?.meleeCriticalDamageDice)||0):0);
    if (extra>0) {
      first.options??={};
      first.options.critical={...first.options.critical,bonusDice:(Number(first.options.critical?.bonusDice)||0)+extra};
    }
  }
  first.options={...first.options,jjkFive:true};
}

export function virtualMassV6(actor) {
  const effect=actor?.effects?.find?.(e=>e.flags?.jjk5e?.virtualMass===1 && liveWard(e));
  if (!effect) return 0;
  return Number(effect.flags.jjk5e.massV6) || originScaling(effect);
}
export function massStrikeV6(config,actor) {
  const mass=virtualMassV6(actor), act=config.subject, roll=config.rolls?.[0];
  if (!mass || act?.type!=="attack" || !roll?.parts?.length || roll.options?.massV6 || act.attack?.type?.value==="ranged") return;
  const weapon=act.item;
  const unarmed=act.attack?.type?.classification==="unarmed" || /^(unarmed strike|golpe sin armas)$/i.test(baseName(weapon));
  if (!unarmed && !(characterLevel(actor)>=11 && act.attack?.type?.classification==="weapon")) return;
  if (unarmed && mass>=2) {
    const tiers=["1","1d4","1d6","1d8","1d10","1d12","2d8"];
    roll.parts[0]=String(roll.parts[0]).replace(/^(?:1?d(?:12|10|8|6|4)|1)\b/i,die=>{
      const index=tiers.indexOf(die.toLowerCase().replace(/^d/,"1d"));
      return index<0?die:tiers[Math.min(6,index+Math.floor(mass/2))];
    });
  }
  roll.parts.push(String(mass));
  roll.options={...roll.options,massV6:true};
}
export function offBeatV6(actor) {
  const effect=actor?.effects?.find?.(e=>e.flags?.jjk5e?.offBeatV6 && liveWard(e));
  const source=effect && originActor(effect);
  return source ? beatV6(source) : 0;
}
export function limitedBeatV6(actor,kind) {
  const state=actionTurn(actor);
  if (!state || offBeatV6(actor)<10) return false;
  if (kind==="movement") return state.action || state.bonus;
  if (kind==="bonus") return state.moved || state.action;
  if (kind==="action") return state.moved || state.bonus;
  return false;
}
export async function refreshBeatTargetsV6(actor) {
  if (!isActiveGM() || !actor?.uuid || !actor.items?.some?.(i=>i.flags?.jjk5e?.technique==="Prayer Song")) return;
  const st=actor.getFlag(MODULE_ID,"techTrackers")?.beat;
  const n=ownDomainSource(actor,"Domain Expansion: Dance Dance Revolution")?10:st?.active ? Number(st.value)||0 : 0;
  const targets=new Set([...(game.actors??[]),...(canvas?.scene?.tokens??[])].map(t=>t.actor??t));
  for (const target of targets) for (const effect of target.effects??[]) {
    if (!effect.flags?.jjk5e?.offBeatV6 || originActor(effect)?.uuid!==actor.uuid) continue;
    if (n<2) await safeDelete(effect);
    else await effect.update(fxChanges(offBeatChangesV6(n,actor.system.attributes.prof,hasFeatureNamed(actor,"Crescendo"))));
  }
}

const nailUsesV6=new WeakMap();
export function nailGateV6(actor,act) {
  if (!["ztxMqkugIBCokWI3","bO7lAnBN7GBLgfJJ"].includes(act?.id) || !game.combat?.started) return true;
  const state=nailUsesV6.get(actor);
  return !!state && ownTurn(actor) && state.turn===reactionTurnKey() && state.item===act.item.id &&
    (act.id==="ztxMqkugIBCokWI3"?state.left>0:!state.expanded);
}
export function nailRecordV6(actor,act) {
  if (!game.combat?.started || !actor || !act || act.item?.flags?.jjk5e?.technique!=="Straw Doll Technique") return;
  if (act.id==="fQhKGcKWsr5KPuJW")
    nailUsesV6.set(actor,{turn:reactionTurnKey(),item:act.item.id,left:1,expanded:false});
  const state=nailUsesV6.get(actor);
  if (!state || !nailGateV6(actor,act)) return;
  if (act.id==="ztxMqkugIBCokWI3") state.left--;
  if (act.id==="bO7lAnBN7GBLgfJJ") { state.left+=2; state.expanded=true; }
}
const appliedResonanceV6=new WeakSet();
export async function resonanceLossV6(target,amount,options) {
  if (!(amount>0) || !target?.isOwner || !options || options.midiUndo || appliedResonanceV6.has(options)) return;
  const act=(options.originatingMessage??options.origin)?.getAssociatedActivity?.();
  if (!["VT8exZluyW5keKBS","Qa1h3NI1hPMathw8","j8a87WmNTdryOL0v"].includes(act?.id) ||
      !(act.actor??act.item?.actor) || characterLevel(act.actor??act.item?.actor)<18) return;
  appliedResonanceV6.add(options);
  const previous=Number(kindEffect(target,"resonanceLoss")?.flags?.jjk5e?.loss)||0;
  const loss=previous+Number(amount);
  await setKindEffect(target,"resonanceLoss",{name:"Resonance (−"+loss+" HP)",img:act.item.img,
    flags:{jjk5e:{loss}},changes:[{key:"system.attributes.hp.tempmax",mode:2,value:String(-loss),priority:20}]});
}

const impactWorkflowsV6=new WeakSet();
export async function offerMassImpactV6(w) {
  const act=w?.activity,actor=w?.actor??act?.item?.actor;
  if (!actor?.isOwner || !w.isCritical || impactWorkflowsV6.has(w) || !midiCEGuard(w) ||
      act?.type!=="attack" || act.attack?.type?.value==="ranged" || w.hitTargets?.size!==1) return;
  const mass=virtualMassV6(actor);
  if (!mass || !(act.attack?.type?.classification==="unarmed" ||
      /^(unarmed strike|golpe sin armas)$/i.test(baseName(act.item)) ||
      (characterLevel(actor)>=11 && act.attack?.type?.classification==="weapon"))) return;
  const token=[...w.hitTargets][0];
  const uuid=(token.document??token).uuid;
  const amount=Math.max(0,Math.floor((Number(w.damageTotal)||0)/2));
  const type= w.damageRolls?.[0]?.options?.type ?? "none";
  if (!uuid || !token.actor) return;
  impactWorkflowsV6.add(w);
  const hint=esFive()?"DJ · Para la onda selecciona un objetivo a 5 pies del impacto.":"GM · Target one creature within 5 ft of the impact for the shockwave.";
  const button=mass>=2 && amount?'<button type="button" data-mass-wave>CON · '+amount+'</button>':"";
  await chat(actor,'<strong>Mass Impact · '+esc(token.actor.name)+'</strong><p>CON · '+jjkRollData(actor).cedc+'</p>'+
    (button?'<p>'+hint+'</p>'+button:""),{flags:{jjk5e:{waveV6:{uuid,caster:actor.uuid,amount,type,dc:jjkRollData(actor).cedc}}}});
}

// V.6 · Adjudicate choices before starting the native workflow. Never edit a shared item.
const BLOOD_FORMS_V6=["pyzvctFBrnf7glUx","F4wHJtXWhPY2U4aV","LQwCsS5mLRIqnXs9","fGNq4PZAPtSUfT4N","PmibjlGyLJHcNUUJ","mTfa2oqNcRd1A2Rq","r1ByqvEfwSQ6F5Cy"];
const PUNCH_V6=new Set(["uenzuFk571nNCSdD","dQsFfS6W23fbzcW6","ypqx5PwpYrPd3e2Z"]);
const GAVEL_V6={opYdHRz0jtOq1m0z:"1d6",ucdauH38da5JjYYJ:"2d8",WIxxgdPXb65MOYzR:"1d12"};
const SIX_PENDING=new WeakSet();
const GAVEL_SWINGS_V6=new WeakMap();
// 3.68: the gavel is a weapon of the inventory, and with Tool Versatility any melee weapon. Its dice go up one tier: d8<d10<d12<2d8.
const isGavelV6=item=>item?.flags?.jjk5e?.conjuredAs==="Judge’s Gavel" && !!item.system?.damage?.base?.denomination;
const heldGavelV6=actor=>[...(actor?.items??[])].find(isGavelV6);
function gavelDiceV6(item,enlarged) {
  const base=item.system.damage.base, own=[...(item.system.activities?.values?.()??[])].map(a=>GAVEL_V6[a.id]).find(Boolean), up=nextDie(base);
  return enlarged ? own ?? `${up.number}d${up.denomination}` : `${base.number||1}d${base.denomination}`;
}
export function bloodLimitV6(actor) {
  const l=characterLevel(actor);
  return 3+2*Number(l>=6)+2*Number(l>=11);
}
export function bloodKnownV6(actor) {
  return [...new Set((actor.getFlag?.(MODULE_ID,"bloodKnownV6")??[]).filter(id=>BLOOD_FORMS_V6.includes(id)))].slice(0,bloodLimitV6(actor));
}
export function bloodPlayerV6(actor,act) {
  return actor?.type==="character" && !game.user.isGM && act?.item?.flags?.jjk5e?.technique==="Blood Manipulation" &&
    !act.item.flags.jjk5e.gmGranted && !act.item.flags.jjk5e.copied && BLOOD_FORMS_V6.includes(act.id);
}
const postedUses237=new Set();
export function firstUse237(actor,act,message) {
  if (!message?.uuid || !actor?.uuid || (!act?.item?.flags?.jjk5e?.technique && !poolHealActivity(act) && !managedCE(act)) || !act.id) return true;
  const key=JSON.stringify([actor.uuid,act.item.uuid??act.item.id,act.id,message.uuid]);
  if (postedUses237.has(key)) return false;
  postedUses237.add(key);
  if (postedUses237.size>1024) postedUses237.delete(postedUses237.values().next().value);
  return true;
}
export function infinity237(actor) {
  const data=actor?.getFlag?.(MODULE_ID,"infinitySix237"),c=game.combat;
  return !!(data && c?.started && data.id===c.id && (data.round===c.round && c.turn>=data.turn ||
    data.round+1===c.round && c.turn<data.turn) && activeEffectNamed(actor,"Infinity"));
}
export function eventReady237(actor,event) {
  const c=game.combat;
  if (!event?.rounds || !domainOpen(actor) || getDomain(actor)?.openingId!==event.opening) return true;
  if (event.combat && c?.started && event.combat===c.id) {
    const diff=c.round-event.round;
    return diff>event.rounds || (diff===event.rounds && c.turn>=event.turn);
  }
  return (game.time?.worldTime??0)>=event.time+6*event.rounds;
}
export function sixGateV6(actor,act,usage) {
  if (itemSeized277(actor,act?.item)) return false;
  if (act?.id==="QAL2FXDt3LBc2P1d" && usage?.jjkSix?.weapon && actor?.items?.get?.(usage.jjkSix.weapon)?.type!=="weapon") return false;
  if (actor && partialClaw237(act) && (hasManifestedSpirit(actor) || clawCount237(actor)>=clawLimit237(actor))) return false;
  if (actor && act?.id==="YgXQZUcwA6N7kZuc" && actor.effects?.some?.(e=>e.flags?.jjk5e?.voidStepsInvisible && liveWard(e))) return false;
  if (actor && !pachinkoAllowed(actor,act)) return false;
  if (actor && !travelRangeV6(actor,act,usage)) return false;
  if (!actor || !act?.item?.flags?.jjk5e?.technique) return true;
  if (act.id==="PmibjlGyLJHcNUUJ" && turnSpentV6(actor,"bloodBurstTurn")) return false;
  if (bloodPlayerV6(actor,act) && bloodLimitV6(actor)<7 && !bloodKnownV6(actor).includes(act.id)) return false;
  if (act.item.flags.jjk5e.stepsRequire?.[act.id]==="Convergence") {
    const steps=Number(usage?.scaling??0),limit=v6Scaling(actor,act);
    if (limit===null) return steps===0;
    if (!Number.isSafeInteger(steps) || steps<0 || steps>limit) return false;
  }
  if (act.id==="QAL2FXDt3LBc2P1d" && (!Number.isInteger(Number(usage?.scaling??0)) || Number(usage?.scaling??0)<0 || Number(usage?.scaling??0)>3)) return false;
  return true;
}
export function sixSelectV6(name,entries,title="") {
  const select='<select name="'+name+'">'+entries.map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join("")+'</select>';
  return title ? '<label class="jjk-pick"><span>'+esc(title)+'</span>'+select+'</label>' : select;
}
/** The name of an activity as the reader's language writes it. */
export const activityLabel = (activity) => (esFive() ? activityNameEs(activity?.name) : activity?.name) || activity?.name || "";
function punchChoiceV6(pick) {
  return ["str","dex","con"].includes(pick?.ability) && ["bludgeoning","piercing","slashing","psychic"].includes(pick?.type);
}
async function sixDialogV6(actor,original,usage,mode) {
  if (SIX_PENDING.has(actor)) return;
  SIX_PENDING.add(actor);
  let next=null;
  try {
    const item=original.item;
    const prior=bloodKnownV6(actor), limit=bloodLimitV6(actor);
    let content="";
    if (mode==="blood") {
      content="<p>"+(esFive()?"Elige tus técnicas de sangre":"Select blood techniques")+" ("+limit+")</p>"+
        BLOOD_FORMS_V6.map(id=>'<label><input name="blood" type="checkbox" value="'+id+'" '+
          (prior.includes(id)?"checked disabled":"")+"> "+esc(item.system.activities.get(id)?.name??id)+"</label><br>").join("");
    } else if (mode==="punch") {
      content=sixSelectV6("ability",["str","dex","con"].map(k=>[k,game.i18n.localize(CONFIG.DND5E?.abilities?.[k]?.label??k)]),esFive()?"Característica":"Ability")+
        sixSelectV6("type",[["bludgeoning","Bludgeoning","Contundente"],["piercing","Piercing","Perforante"],["slashing","Slashing","Cortante"],["psychic","Psychic","Psíquico"]].map(([k,en,es])=>[k,esFive()?es:en]),esFive()?"Tipo de daño":"Damage type");
    } else if (mode==="slam") {
      content=sixSelectV6("gavel",Object.entries(GAVEL_V6).map(([key,die],i)=>[key,(esFive()?["Martillo ligero","Mazo","Martillo de asta"]:["Light hammer","Maul","Pole hammer"])[i]+" · "+die]),esFive()?"Forma del mazo":"Gavel form");
    } else if (mode==="metal") {
      const weapons=actor.items.filter(i=>i.type==="weapon" && !i.isHidden &&
        (i.system?.activities?.contents??Object.values(i.system?.activities??{})).some(a=>a.type==="attack"&&a.attack?.type?.value==="melee"));
      if (!weapons.length) return ui.notifications.warn(esFive()?"Añade primero el arma creada a la ficha.":"Add the constructed melee weapon first.");
      content=sixSelectV6("weapon",weapons.map(i=>[i.id,i.name]),esFive()?"Arma":"Weapon");
    } else if (mode==="throw") {
      content=sixSelectV6("timing",[["action",esFive()?"Acción":"Action"],["bonus",esFive()?"Acción adicional":"Bonus action"]],esFive()?"Cuándo":"When");
    } else content=sixSelectV6("luck",[["event","On a Roll · "+(esFive()?"Evento":"Event")],["multiplier","On a Roll · "+(esFive()?"Multiplicador":"Multiplier")]],esFive()?"Qué mejora":"What it improves");
    const choice=await foundry.applications.api.DialogV2.prompt({
      classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: item.name },
      content,rejectClose:false,ok:{callback:(_e,b)=>{
        const form=b.form;
        return {blood:[...form.querySelectorAll('input[name="blood"]:checked')].map(c=>c.value),
          timing:form.elements.timing?.value,gavel:form.elements.gavel?.value,ability:form.elements.ability?.value,type:form.elements.type?.value,weapon:form.elements.weapon?.value,luck:form.elements.luck?.value};
      }}
    });
    if (!choice || !actor.isOwner || !actor.items.get(item.id)) return;
    if (mode==="blood") {
      const picked=BLOOD_FORMS_V6.filter(id=>choice.blood.includes(id));
      if (picked.length!==limit || !prior.every(id=>picked.includes(id))) return ui.notifications.warn((esFive()?"Elige exactamente ":"Select exactly ")+limit);
      await actor.setFlag(MODULE_ID,"bloodKnownV6",picked);
      if (!picked.includes(original.id)) return;
    }
    if (mode==="luck") await actor.setFlag(MODULE_ID,"pachinkoChoice",choice.luck);
    next={...usage,jjkSix:choice};
  } finally { SIX_PENDING.delete(actor); }
  if (next) return original.use(next,{configure:true},{});
}
export function prepareSixV6(act,usage) {
  const actor=act?.actor??act?.item?.actor;
  if (!actor || !act?.item) return true;
  const f=act.item.flags?.jjk5e;
  const original=actor.items?.get?.(act.item.id)?.system?.activities?.get?.(act.id);
  const choice=usage?.jjkSix;
  const type=act.attack?.type?.value;
  const changes={};
  // Transfigure is a save against "a creature within your reach": Long Arms lengthens it like any melee attack.
  if (((act.type==="attack" && type==="melee") || act.id==="PDD97g8ETyVvBxYc") && act.updateSource && original!==act && actor.items) {
    const metal=liquidStepsV6(actor,act.item);
    const extra=metal*10+(activeEffectNamed(actor,"Long Arms")?10:0);
    if (extra && (!act.range?.units || act.range.units==="ft" || act.range.units==="touch")) {
      const reach=Number(act.range?.value)||Number(act.item.system?.range?.reach)||5;
      changes["range.value"]=String(reach+extra);
      changes["range.units"]="ft";
      changes["range.override"]=true;
    }
  }
  if (f?.technique) {
    if (!pachinkoAllowed(actor,act)) {
      ui.notifications.warn(esFive()?"Pachinko · Apuesta una vez por evento y usa el multiplicador al final. El Jackpot se resuelve automáticamente.":"Pachinko · Bet once per event and use the multiplier at the end. Jackpot resolves automatically.");
      return false;
    }
    if (act.id==="YcdY6qSwX3tuOvYg" && !activeEffectNamed(actor,"Enlarged Gavel")) {
      ui.notifications.warn(t("Notify.GavelEnlarged"));
      return false;
    }
    if (f.technique==="Limitless" && ["JwvU7XUNyvApOkhe","QdXYPPF95EqhZQSF"].includes(act.id) && actor.isOwner && original?.use && !usage?.jjkTravel237 && globalThis.canvas?.scene?.grid?.type===1) {
      prepareTravel237(actor,original,usage).catch(err=>reportError("Teleportation",err));
      return false;
    }
    const faster=f.technique==="Explosive Flesh" && ["lEBikCWWNICLhYT8","NU0xajTEMJzTa0in","c0cqZN6p0L2MLGKd"].includes(act.id) && hasFeatureNamed(actor,"Faster Throws");
    const hand=act.id==="YcdY6qSwX3tuOvYg" ? heldGavelV6(actor) : null;
    const mode=faster?"throw":act.id==="YcdY6qSwX3tuOvYg"?(hand?null:"slam"):bloodPlayerV6(actor,act) && bloodLimitV6(actor)<7 && bloodKnownV6(actor).length<bloodLimitV6(actor)?"blood":
      PUNCH_V6.has(act.id)?"punch":act.id==="QAL2FXDt3LBc2P1d"?"metal":
      act.id===PACHINKO_BET && actor.getFlag?.(MODULE_ID,"pachinkoOnARoll")?"luck":null;
    if (mode && !choice && original?.use && actor.isOwner) {
      sixDialogV6(actor,original,usage,mode).catch(err=>reportError("V.6",err));
      return false;
    }
    if (choice?.timing && !faster) return false;
    if (faster && choice) {
      if (!["action","bonus"].includes(choice.timing) || original===act || !act.updateSource) return false;
      Object.assign(changes,{"activation.override":true,"activation.type":choice.timing,"activation.condition":""});
    }
    if (hand) {
      const dice=gavelDiceV6(hand,true), [count,faces]=dice.split("d").map(Number);
      changes["damage.parts"]=(act.damage?.parts??[]).map(p=>({...(p.toObject?.()??p),number:2*count,denomination:faces}));
      GAVEL_SWINGS_V6.set(act,dice);
    }
    if (mode==="slam" && choice) {
      if (!Object.hasOwn(GAVEL_V6,choice.gavel)) return false;
      const [count,faces]=GAVEL_V6[choice.gavel].split("d").map(Number);
      changes["damage.parts"]=(act.damage?.parts??[]).map(p=>({...(p.toObject?.()??p),number:2*count,denomination:faces}));
      GAVEL_SWINGS_V6.set(act,choice.gavel);
    }
    if (mode==="punch" && choice) {
      if (!punchChoiceV6(choice)) return false;
      changes["save.ability"]=[choice.ability];
      changes["damage.parts"]=(act.damage?.parts??[]).map(p=>({...(p.toObject?.()??p),types:[choice.type]}));
    }
    if (mode==="metal" && choice && actor.items.get(choice.weapon)?.type!=="weapon") return false;
    if (!sixGateV6(actor,act,usage)) {
      ui.notifications.warn(esFive()?"Técnica no disponible. Revisa las opciones elegidas, el turno y el coste.":"Unavailable. Check selection, turn and scaling.");
      return false;
    }
    const freeGavel=["JlbrFRiWuFCCoI5D","7dh0pRNk1WUwM33y"].includes(act.id) && hasFeatureNamed(actor,"Gavel Improvements");
    const freeBody=f.technique==="Idle Transfiguration" && baseName(act.item)==="Alteration" &&
      Object.hasOwn(f.ceCosts??{},act.id) && hasFeatureNamed(actor,"Soul Multiplicity") && ownTurn(actor) && !actionTurn(actor)?.free;
    if (freeGavel || freeBody) Object.assign(changes,{"activation.type":"special","activation.condition":"Free action","activation.override":true});
  }
  if (original!==act && act.updateSource && Object.keys(changes).length) updateOutputActivity(actor,act,changes);
  return true;
}
function travelRangeV6(actor,act,usage) {
  const travel=act?.item?.flags?.jjk5e?.technique==="Limitless" && ["JwvU7XUNyvApOkhe","QdXYPPF95EqhZQSF","At7bjdMzlox5qjrP"].includes(act.id);
  if (!travel && !facelessActivity(act,"aura")) return true;
  const targets=[...(game.user?.targets??[])];
  if (travel) {
    const steps=Number(usage?.scaling??0);
    if (!Number.isSafeInteger(steps) || steps<0 || (act.id==="At7bjdMzlox5qjrP" && steps!==0)) return false;
    if (targets.length>(act.id==="QdXYPPF95EqhZQSF"?2:1)) return false;
  }
  const source=actor.token?.object ?? actorToken(actor);
  if (!source?.center || !source.document?.parent?.id) return true;
  return targets.every(t=>t===source || !t.center || !t.document?.parent?.id || tokenWithinFeet(source,t,travel?5:60));
}
function travelOffsetV6(scene,docs,x,y,feet,px=false) {
  // `px`: a place chosen on the map, on any grid; otherwise whole squares.
  const size=px?1:scene.grid?.size, bounds=scene.dimensions?.sceneRect;
  if (!size || !bounds || !docs.length || docs.some(d=>!d?.id) || new Set(docs.map(d=>d.id)).size!==docs.length || !(feet>0) || !(px?Number.isFinite:Number.isSafeInteger)(x) || !(px?Number.isFinite:Number.isSafeInteger)(y) || !(x||y)) return null;
  const holds=(px,py)=>typeof bounds.contains==="function"?bounds.contains(px,py):px>=bounds.x&&px<bounds.x+bounds.width&&py>=bounds.y&&py<bounds.y+bounds.height;
  const distance=globalThis.canvas?.grid?.measurePath?.([{x:docs[0].x,y:docs[0].y},{x:docs[0].x+x*size,y:docs[0].y+y*size}])?.distance;
  if (!(distance>0 && inFeet(distance,scene)<=feet+0.00001)) return null;
  const moves=docs.map(d=>({_id:d.id,x:d.x+x*size,y:d.y+y*size}));
  // On the map the GM moves whoever is not yours: a willing ally.
  return moves.every((m,i)=>(px || docs[i].isOwner) && docs[i].parent===scene && holds(m.x,m.y) &&
    holds(m.x+docs[i].width*scene.grid.size-0.01,m.y+docs[i].height*scene.grid.size-0.01))?moves:null;
}
function travelDocs237(actor,act) {
  const source=actor.token?.object ?? actorToken(actor);
  const targets=[...(game.user?.targets??[])];
  const pair=act.id==="QdXYPPF95EqhZQSF";
  const docs=[...new Set((targets.length<(pair?2:1)?[source,...targets]:targets).map(t=>t?.document))];
  return docs.length===(pair?2:1)?docs:[];
}
export function validTravel237(actor,act,usage,checkBudget=true) {
  const plan=usage?.jjkTravel237;
  if (!plan || plan.manual) return true;
  if (!Array.isArray(plan.start) || !plan.start.length || !plan.scene) return false;
  const docs=travelDocs237(actor,act),scene=globalThis.canvas?.scene;
  return !!scene && scene.id===plan.scene && docs.length===plan.start.length && docs.every((d,i)=>d?.id && d.id===plan.start[i]?.id &&
    (plan.start[i].z===undefined || d.elevation===plan.start[i].z) &&
    d?.x===plan.start[i].x && d?.y===plan.start[i].y) && !!travelOffsetV6(scene,docs,plan.dx,plan.dy,
      checkBudget?10*(1+Number(usage.scaling??0)):Infinity,plan.px);
}
async function prepareTravel237(actor,act,usage) {
  if (SIX_PENDING.has(actor)) return;
  SIX_PENDING.add(actor);
  try {
  const docs=travelDocs237(actor,act);
  const scene=globalThis.canvas?.scene;
  const manual=()=>act.use({...usage,jjkTravel237:{manual:true}},{configure:true},{});
  const places=placesEngine();
  if ((scene?.grid?.type!==1 && !places?.ready()) || !docs.length || docs.some(d=>(!d?.isOwner && !places?.ready()) || d.parent!==scene)) return manual();
  const start=docs.map(d=>({id:d.id,x:d.x,y:d.y,z:d.elevation}));
  if (places?.ready()) {
    // As far as the energy left pays for: 10 feet for each step.
    const step=act.id==="QdXYPPF95EqhZQSF"?2:1, feet=10*Math.max(1,Math.floor(places.energy(actor)/step));
    const to=await places.pick(docs[0],{feet,title:act.item.name,label:t("Place.Teleport",{name:docs.map(d=>d.name).join(", "),feet})});
    if (!to) return;
    const next={...usage,jjkTravel237:{scene:scene.id,start,dx:to.x-start[0].x,dy:to.y-start[0].y,px:true}};
    if (!validTravel237(actor,act,next,false)) return ui.notifications.warn(t("Place.Taken"));
    next.scaling=Math.max(0,Math.ceil(places.feetTo(docs[0],to.centre)/10-0.000001)-1);
    return await act.use(next,{configure:false},{});
  }
  const pick=await foundry.applications.api.DialogV2.prompt({
    classes:["jjk5e-ui","jjk5e-dialog"],window: { resizable: true, title:"Teleportation" },rejectClose:false,
    content:"<p>"+docs.map(d=>esc(d.name)).join(", ")+"</p><p>"+(esFive()?"Con consentimiento y destino libre, indica casillas. Derecha y abajo son positivas. Usa 0,0 para movimiento manual. Cerrar cancela sin gasto.":"Confirm consent and a clear destination. Enter squares, positive right/down. Use 0,0 for manual movement. Close to cancel without spending CE.")+'</p><label>X <input type="number" name="dx" value="0"></label><label>Y <input type="number" name="dy" value="0"></label>',
    ok:{callback:(_e,b)=>[b.form.elements.dx.valueAsNumber,b.form.elements.dy.valueAsNumber]}
  });
  if (!pick) return;
  if (pick[0]===0 && pick[1]===0) return await manual();
  const next={...usage,jjkTravel237:{scene:scene.id,start,dx:pick[0],dy:pick[1]}};
  if (!validTravel237(actor,act,next,false)) return ui.notifications.warn(esFive()?"Destino inválido.":"Invalid destination.");
  const distance=canvas.grid.measurePath([{x:start[0].x,y:start[0].y},{x:start[0].x+pick[0]*scene.grid.size,y:start[0].y+pick[1]*scene.grid.size}]).distance;
  next.scaling=Math.max(0,Math.ceil(inFeet(distance,scene)/10-0.000001)-1);
  return await act.use(next,{configure:true},{});
  } finally { SIX_PENDING.delete(actor); }
}
async function moveLimitlessV6(actor,act,usage) {
  const plan=usage?.jjkTravel237;
  if (!plan || plan.manual) return;
  if (!validTravel237(actor,act,usage)) return ui.notifications.warn(esFive()?"Las fichas cambiaron. Resuelve el movimiento con el DJ.":"Tokens changed. Resolve movement with the GM.");
  const scene=canvas.scene;
  const moves=travelOffsetV6(scene,travelDocs237(actor,act),plan.dx,plan.dy,10*(1+Number(usage.scaling??0)),plan.px);
  if (plan.px && moves.some(m=>!scene.tokens.get(m._id)?.isOwner)) return void await viaTech("travelTokens",{actorUuid:actor.uuid,activityUuid:act.uuid,sceneId:scene.id,moves,feet:10*(1+Number(usage.scaling??0))});
  await scene.updateEmbeddedDocuments("Token",moves,{animate:false,teleport:true});
}
const clawWrites277=new WeakMap(), clawUses277=new WeakSet();
async function commitClaw277(actor,usage) {
  const key=reactionTurnKey();
  if (!key || clawUses277.has(usage)) return;
  if (usage && typeof usage==="object") clawUses277.add(usage);
  const work=Promise.resolve(clawWrites277.get(actor)).catch(()=>{}).then(async()=>{
    if (reactionTurnKey()!==key || hasManifestedSpirit(actor)) return;
    const count=clawCount237(actor)+1;
    if (count>clawLimit237(actor)) return;
    await actor.setFlag(MODULE_ID,"partialClaws237",{key,count});
    ui.notifications.info(t("Notify.PartialManifestation", { count, max: clawLimit237(actor) }));
  });
  clawWrites277.set(actor,work);
  try { await work; }
  finally { if (clawWrites277.get(actor)===work) clawWrites277.delete(actor); }
}
export async function commitSixV6(actor,act,usage) {
  if (partialClaw237(act)) await commitClaw277(actor,usage);
  if (act.id==="ZJCylOjU0rD0bJAx" && act.item?.flags?.jjk5e?.technique==="Limitless" && game.combat?.started) {
    const {id,round,turn}=game.combat;
    await actor.setFlag(MODULE_ID,"infinitySix237",{id,round,turn});
  }
  if (act.item?.flags?.jjk5e?.technique==="Limitless" && ["JwvU7XUNyvApOkhe","QdXYPPF95EqhZQSF"].includes(act.id))
    return moveLimitlessV6(actor,act,usage);
  if (act.id==="sqZU5kXKLOuvCqF4" || act.id==="WSkfhE5kG2RIjgJf") {
    const level=characterLevel(actor);
    const tier=Number(level>=6)+Number(level>=11)+Number(level>=18);
    const props=act.id==="sqZU5kXKLOuvCqF4";
    const text=props?"Props · "+Math.max(0,ceMod(actor))+" × "+(5+tier*5)+" ft × "+(5+tier*5)+" ft × "+(5+tier*5)+" ft · 1 min":
      "Blasting Off · "+[60,90,120,200][tier]+" ft";
    await chat(actor,"<p>"+esc(text)+"</p>");
  }
  if (act.id==="PmibjlGyLJHcNUUJ") spendTurnV6(actor,"bloodBurstTurn");
  if (act.id==="QAL2FXDt3LBc2P1d" && usage?.jjkSix?.weapon) {
    if (actor.items?.get?.(usage.jjkSix.weapon)?.type!=="weapon" || !Number.isInteger(Number(usage.scaling??0)) || Number(usage.scaling??0)<0 || Number(usage.scaling??0)>3) return;
    await actor.setFlag(MODULE_ID,"liquidV6",{weapon:usage.jjkSix.weapon,steps:1+Number(usage.scaling??0),
      until:Number(game.time?.worldTime??0)+60});
  }
}
function liquidStepsV6(actor,item) {
  const state=actor?.getFlag?.(MODULE_ID,"liquidV6");
  if (!state || !item?.id || item.id!==state.weapon || !(state.until>Number(game.time?.worldTime??0))) return 0;
  const steps=Number(state.steps);
  return Number.isSafeInteger(steps) && Number.isFinite(Number(state.until)) ? Math.max(0,Math.min(4,steps)) : 0;
}
export function damageSixV6(config,actor) {
  const act=config?.subject,roll=config?.rolls?.[0];
  if (!actor || !act?.item || !roll?.parts?.length || roll.options?.jjkSix) return;
  const active=name=>activeEffectNamed(actor,name);
  const gavel=GAVEL_V6[act.id] ?? (act.type==="attack" && isGavelV6(act.item) ? gavelDiceV6(act.item,true) : null);
  // Weight of Judgment: «deal double the weapon's damage die», one die more of the gavel in hand.
  const weigh=act.id==="9hyTC5wKxPZS7EVt" && heldGavelV6(actor);
  if (weigh) roll.parts[0]=String(roll.parts[0]).replace(/\b\d*d\d+\b/i,gavelDiceV6(weigh,active("Enlarged Gavel")));
  const slam=act.id==="YcdY6qSwX3tuOvYg";
  if ((gavel||slam) && active("Enlarged Gavel")) {
    const last=lastAttackV6.get(actor);
    const swing=GAVEL_SWINGS_V6.get(act), dice=gavel||GAVEL_V6[swing]||swing||(!act.damage?.parts?.length && GAVEL_V6[last?.act?.id]);
    if (dice) roll.parts[0]=String(roll.parts[0]).replace(/\b\d*d\d+\b/i,slam?dice.replace(/^\d+/,n=>String(Number(n)*2)):dice);
  }
  if (act.type!=="attack" || act.attack?.type?.value==="ranged") return;
  const metal=liquidStepsV6(actor,act.item);
  if (metal) roll.parts[0]=metalDiceV6(roll.parts[0],metal);
  const unarmed=act.attack?.type?.classification==="unarmed" || /^(unarmed strike|golpe sin armas)$/i.test(baseName(act.item));
  if (unarmed) {
    roll.options??={};
    if (active("Spike Hands") || active("Sword Arms")) {
      const type=active("Spike Hands")?"piercing":"slashing";
      Object.assign(roll.options,{type,types:[type]});
      if (type==="piercing") roll.parts.push(String(actor.system.attributes.prof));
    }
    if (active("Size Change: enlarge")) roll.parts.push("1d4");
    if (active("Insectoid Armor")) {
      const faces=/\b\d*d(\d+)\b/i.exec(roll.parts[0])?.[1];
      if (faces) roll.parts.push("2d"+faces);
      roll.options.critical={...roll.options.critical,bonusDice:(Number(roll.options.critical?.bonusDice)||0)+1};
    }
  }
  if (unarmed || metal || gavel) roll.options={...roll.options,jjkSix:true};
}

export const timedMindset = (actor,key) => liveMindset(actor,key,game.time?.worldTime??0,liveWard);

const inspirationKinds = { "Balanced":"balanced", "Honor":"honor", "Professional":"professional", "Rush":"rush", "Reserved":"reserved",
  "Earnest":"earnest", "Free":"free", "Just":"just" };
export function mindsetUnavailable(actor,item) {
  const name=baseName(item);
  if (Object.hasOwn(inspirationKinds,name)) return !!timedMindset(actor,inspirationKinds[name]) ||
    (name==="Professional" && inspiration.fatigued(actor));
  if (name==="Vengeful") return !!actor.getFlag(MODULE_ID,"vengefulNext");
  if (name==="Honored One") return !!actor.getFlag(MODULE_ID,"maximizeNextDamage");
  if (name==="Exceptional") return !!timedMindset(actor,"exceptional") || (!game.user.isGM && !game.users?.activeGM);
  if (name==="Defiant") return actor.system.attributes?.hp?.value!==0;
  return false;
}
async function startMindset(actor,item,key) {
  if (timedMindset(actor,key) || (key==="professional" && inspiration.fatigued(actor))) return false;
  const now=game.time?.worldTime??0;
  const mindset={until:now+60};
  if (key==="just") {
    const targets=[...new Set(Array.from(game.user.targets??[],t=>t.actor?.uuid).filter(Boolean))];
    if (!targets.length || targets.length>5 || targets.includes(actor.uuid)) {
      ui.notifications.warn(esFive()?"Marca de uno a cinco adversarios con T.":"Target one to five opponents.");
      return false;
    }
    mindset.targets=targets;
    mindset.activation=foundry.utils.randomID();
  }
  if (key==="rush") mindset.stacks=0;
  const changes=key==="professional" ? professionalChanges() : [];
  const applied=await setKindEffect(actor,key+"Mindset",{name:item.name,img:item.img,origin:item.uuid,
    duration:{seconds:60,startTime:now},disabled:false,changes,flags:{jjk5e:{mindset}}});
  if (!applied) return false;
  if (key==="professional") ui.notifications.info(t("Table.Professional"));
  if (key==="honor") ui.notifications.info(t("Table.Honor"));
  return true;
}

async function applyGroupMindset(actor,item,targets=[]) {
  if (!game.user.isGM && !game.users?.activeGM?.query) { ui.notifications.warn(t("Notify.NoGM")); return false; }
  const ok=await viaTech("mindsetGroup",{actorUuid:actor.uuid,itemId:item.id,sceneId:canvas?.scene?.id,targets});
  if (!ok) ui.notifications.warn(esFive()?"Revisa los objetivos y el token del lanzador. Conservas la inspiración.":"Check the targets and caster token. Inspiration was kept.");
  return !!ok;
}

const rushUpdates = new WeakMap(), rushSeen = new WeakMap();
export async function incrementRush(actor,event,amount=1) {
  if (!actor?.isOwner || !event || typeof event!=="object" || !timedMindset(actor,"rush") || amount<1) return;
  let seen=rushSeen.get(event);
  if (!seen) rushSeen.set(event,seen=new Set());
  if (seen.has(actor.uuid)) return;
  seen.add(actor.uuid);
  const next=(rushUpdates.get(actor)??Promise.resolve()).catch(()=>null).then(async()=>{
    const fx=timedMindset(actor,"rush");
    if (!fx) return;
    const stacks=(Number(fx.flags.jjk5e.mindset.stacks)||0)+amount;
    await fx.update({"flags.jjk5e.mindset.stacks":stacks,name:"Rush · +"+stacks});
  });
  rushUpdates.set(actor,next);
  try { await next; } finally { if (rushUpdates.get(actor)===next) rushUpdates.delete(actor); }
}
export async function resolveRushWorkflow(workflow) {
  if (!midiActive() || workflow?.aborted || !workflow?.actor) return;
  const actor=workflow.actor;
  const hits=new Set([...(workflow.hitTargets?.documents ?? workflow.hitTargets ?? [])].map(t=>t.actor?.uuid??t.document?.actor?.uuid).filter(id=>id&&id!==actor.uuid));
  if (workflow.attackRoll && hits.size) await incrementRush(actor,workflow,hits.size);
  for (const id of rushDamageTargets(workflow.damageList)) {
    const doc=await fromUuid(id).catch(()=>null), target=doc?.actor??doc;
    if (target && target.uuid!==actor.uuid) await incrementRush(target,workflow);
  }
}
export function mindsetAttack(actor,config,targets) {
  if (!actor) return;
  if (justAdvantage(actor,targets,canvas?.scene?.tokens,timedMindset)) {
    config.advantage=true;
    for (const roll of config.rolls??[]) (roll.options??={}).advantage=true;
  }
}
export function protectJust(actor,changes,options) {
  const hp=changes?.["system.attributes.hp.value"] ?? changes?.system?.attributes?.hp?.value;
  if (hp==null || hp==="" || !Number.isFinite(Number(hp)) || hp>0 || !(actor.system?.attributes?.hp?.value>0) || options?.midiUndo) return;
  const mark=timedMindset(actor,"just")?.flags.jjk5e.mindset.activation;
  if (!mark || actor.getFlag(MODULE_ID,"justUsed")===mark) return;
  writeHealth253(changes,"value",1);
  foundry.utils.setProperty(changes,"flags.jjk5e.justUsed",mark);
}
function naturalMindsetCheck(config) {
  const names=(config?.hookNames??[]).map(name=>name.toLowerCase());
  return {attack:names.includes("attack"),check:names.includes("abilitycheck"),save:names.includes("savingthrow"),
    concentration:config?.isConcentration||names.includes("concentration")};
}
export async function resolveMindsetRoll(rolls,config) {
  if (!rolls?.length || config?.evaluate===false) return;
  const {attack,check,save,concentration}=naturalMindsetCheck(config);
  if (!attack && !check && !save && !concentration) return;
  const actor=config.subject?.actor??config.subject?.item?.actor??config.subject;
  if (!actor?.isOwner) return;
  if (concentration && timedMindset(actor,"reserved")) {
    for (const roll of rolls) ensureCheckSucceeds(roll,config,"Reserved",foundry.dice?.terms);
    return;
  }
  if (!timedMindset(actor,"earnest")) return;
  for (const roll of rolls) {
    if (!roll.d20 || roll.d20.total===10) continue;
    const apply=await foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:"Earnest"},rejectClose:false,
      content:esFive()?"¿Sustituir el d20 por un 10 y mantener los modificadores?":"Treat the d20 as 10 and keep all modifiers?"});
    if (apply && timedMindset(actor,"earnest")) useTen(roll);
  }
}

// Resolve resource changes once per use. Choices and non-owned targets stay with the table.
export const MINDSET_BUSY = new Set();
export async function useMindset(actor, item) {
  if (!actor?.isOwner || !actor.system.attributes?.inspiration || MINDSET_BUSY.has(actor.uuid)) return false;
  MINDSET_BUSY.add(actor.uuid);
  try {
    const hp = actor.system.attributes.hp ?? {};
    const max = Number(hp.effectiveMax ?? hp.max);
    const patch = { "system.attributes.inspiration": false };
    const name = baseName(item);
    if (Object.hasOwn(inspirationKinds,name)) {
      if (!await startMindset(actor,item,inspirationKinds[name])) return false;
    } else if (name==="Exceptional") {
      const targets=Array.from(game.user.targets??[],x=>x.actor?.uuid);
      if (targets.length!==1 || !targets[0] || targets[0]===actor.uuid || timedMindset(actor,"exceptional")) {
        ui.notifications.warn(t("Table.Exceptional"));
        return false;
      }
      return await applyGroupMindset(actor,item,targets);
    } else if (name==="Disgraced One") {
      return await applyGroupMindset(actor,item);
    } else if (name === "Vengeful") {
      if (actor.getFlag(MODULE_ID,"vengefulNext")) return false;
      patch["flags.jjk5e.vengefulNext"] = true;
      ui.notifications.info(vengefulLabel());
    } else if (name === "Honored One") {
      if (actor.getFlag(MODULE_ID, "maximizeNextDamage")) return false;
      patch["flags.jjk5e.maximizeNextDamage"] = true;
    } else if (name === "Limit Breaker") {
      const pool = findPool(actor);
      const n = Math.floor(poolMax(pool) / 2);
      if (!n || poolValue(pool) >= poolMax(pool) || !await spendCE(actor, -n, name)) return false;
    } else if (name === "Defiant") {
      if (!(max > 0) || hp.value !== 0) { ui.notifications.warn(t("Table.Defiant")); return false; }
      patch["system.attributes.hp.value"] = Math.ceil(max / 6);
      ui.notifications.info(t("Table.Action"));
    } else if (name === "Reliable") {
      const amount = 2 * characterLevel(actor) + Number(actor.system.attributes.prof || 0);
      if (!(amount > 0)) return false;
      const allies = [...new Set([...(game.user.targets ?? [])].map(x => x.actor).filter(a => a && a.uuid !== actor.uuid))];
      if (allies.length > 2) { ui.notifications.warn(t("Table.Allies")); return false; }
      if (allies.some(a=>!a.isOwner)) return await applyGroupMindset(actor,item,allies.map(a=>a.uuid));
      for (const ally of allies) if ((ally.system.attributes.hp.temp ?? 0) < amount)
        await ally.update({ "system.attributes.hp.temp": amount });
      patch["system.attributes.hp.temp"] = Math.max(amount, hp.temp ?? 0);
    } else if (name === "Cog" && max > 0) {
      patch["system.attributes.hp.value"] = Math.min(max, hp.value + Math.floor(max / 4));
      const conditions = new Set((globalThis.CONFIG?.statusEffects ?? []).map(s => s.id));
      const ids = actor.effects.filter(e => !e.isSuppressed && !e.disabled && !e.transfer &&
        [...(e.statuses ?? [])].some(s => s !== "dead" && conditions.has(s))).map(e => e.id);
      if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    } else {
      const confirmed=await foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:item.name},rejectClose:false,
        content:"<p>"+t("Table.Manual")+"</p><p>"+(esFive()?"¿Gastar inspiración para resolverlo en mesa?":"Spend inspiration to resolve at the table?")+"</p>"});
      if (!confirmed) return false;
    }
    await actor.update(patch);
    return true;
  } finally { MINDSET_BUSY.delete(actor.uuid); }
}

// Balanced applies at roll preparation, after the module has assembled its sources of advantage.
export function applyBalanced(config, actor, targets) {
  if (!config) return;
  const protectedRoll = !!timedMindset(actor,"balanced");
  const selected = targets ? Array.from(targets) : [];
  const protectedTarget = selected.length > 0 && selected.every(t => timedMindset(t.actor ?? t.document?.actor, "balanced"));
  if (!protectedRoll && !protectedTarget) return;
  for (const options of [config, ...(config.rolls ?? []).map(r => r.options).filter(Boolean)]) {
    if (protectedRoll) options.disadvantage = false;
    if (protectedTarget) options.advantage = false;
  }
}

// Table rule. Wait for an actual attack roll, including a miss, before clearing inspiration's benefit.
export function vengefulLabel() {
  return esFive() ? "Vengeful · Ventaja en el próximo ataque" : "Vengeful · Advantage on the next attack";
}
const vengefulSpent = new WeakSet();
export function prepareVengeful(config,actor) {
  if (!actor?.isOwner || !actor.getFlag?.(MODULE_ID,"vengefulNext") || vengefulSpent.has(actor)) return;
  config.jjkVengeful = true;
  config.advantage = true;
  for (const roll of config.rolls ?? []) (roll.options ??= {}).advantage = true;
}
export async function consumeVengeful(actor) {
  if (!actor?.isOwner || !actor.getFlag?.(MODULE_ID,"vengefulNext") || vengefulSpent.has(actor)) return;
  vengefulSpent.add(actor);
  try { await actor.unsetFlag(MODULE_ID,"vengefulNext"); }
  finally { vengefulSpent.delete(actor); }
}

// Idle Transfiguration. A single persistent effect keeps rest choices together and avoids stacking on reapplication.
const ALLY_FORMS = {
  smell:["Heightened Smell","Olfato agudizado"], hearing:["Heightened Hearing","Oído agudizado"],
  sight:["Heightened Sight","Vista agudizada"], darkvision:["Darkvision","Visión en la oscuridad"],
  skin:["Hardened Skin","Piel endurecida"], gills:["Gills · underwater breathing","Branquias · respiración acuática"]
};
const ALLY_SKIN = ["bludgeoning","piercing","slashing"];
export const allyLabel = key => ALLY_FORMS[key]?.[esFive()?1:0] ?? "";

const allyLimit = actor => Math.max(0,Number(actor.system?.attributes?.prof)||0);

export function allyChanges(target, picks, skin) {
  const changes = [];
  if (picks.includes("darkvision")) {
    const senses = target.system.attributes.senses;
    const existing = kindEffect(target,"allyAlteration");
    const hasVision = existing?.flags?.jjk5e?.ally?.picks?.includes("darkvision");
    const previous = hasVision ? existing.flags.jjk5e.ally.visionBase : Number(senses?.ranges?.darkvision ?? senses?.darkvision ?? 0);
    changes.push({key:"system.attributes.senses.ranges.darkvision",mode:2,value:previous>0?"30":"60"});
  }
  if (picks.includes("skin")) changes.push({key:"system.traits.dr.value",mode:2,value:skin});
  if (picks.includes("gills")) {
    changes.push({key:"system.attributes.movement.speeds.swim",mode:5,value:"@attributes.movement.speeds.walk"});
    changes.push({key:"flags.jjk5e.waterBreathing",mode:5,value:"1"});
  }
  return changes;
}
export function validAllyForm(actor, picks, skin) {
  return Array.isArray(picks) && picks.length > 0 && picks.length <= allyLimit(actor) &&
    new Set(picks).size === picks.length && picks.every(k => typeof k==="string" && Object.hasOwn(ALLY_FORMS,k)) &&
    (!picks.includes("skin") || ALLY_SKIN.includes(skin));
}
export async function confirmAllyForm(target, caster, picks, skin) {
  const labels = picks.map(allyLabel).join(", ") + (picks.includes("skin") ? " ("+skin+")" : "");
  return foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:esFive()?"Aceptar alteraciones":"Accept alterations"},
    content:"<p>"+esc(caster.name)+" → "+esc(target.name)+"</p><p>"+esc(labels)+"</p>",rejectClose:false});
}

export async function chooseAllyForm(actor,key) {
  const targets=[...new Set(Array.from(game.user.targets??[],t=>t.actor).filter(a=>a && a.uuid!==actor.uuid))];
  if (targets.length!==1) return ui.notifications.warn(esFive()?"Marca un único aliado dispuesto con T.":"Target one willing ally.");
  const target=targets[0], old=kindEffect(target,"allyAlteration")?.flags?.jjk5e?.ally;
  const choices=Object.keys(ALLY_FORMS).map(k=>`<label><input type="checkbox" name="part" value="${k}" ${key===k||old?.picks?.includes(k)?"checked":""}> ${allyLabel(k)}</label>`).join("");
  const types=ALLY_SKIN.map((k,i)=>`<option value="${k}" ${k===old?.skin?"selected":""}>${esFive()?["Contundente","Perforante","Cortante"][i]:k}</option>`).join("");
  const hint=esFive()?"Descanso corto o largo · Máximo de alteraciones":"Short or long rest · Maximum alterations";
  const result=await foundry.applications.api.DialogV2.prompt({classes:["jjk5e-ui","jjk5e-dialog"],rejectClose:false,window:{resizable:true,title:"Ally Alteration · "+target.name},
    content:`<p>${hint} ${allyLimit(actor)}</p><div class="jjk-creativity-options">${choices}</div><label>${allyLabel("skin")}<select name="skin">${types}</select></label>`,
    ok:{label:esFive()?"Aplicar durante el descanso":"Apply during rest",callback:(_e,b)=>({
      picks:Array.from(b.form.querySelectorAll('[name="part"]:checked'),el=>el.value),skin:b.form.elements.skin.value})}});
  if (!result) return false;
  if (!validAllyForm(actor,result.picks,result.skin)) return ui.notifications.warn(esFive()?"Revisa el límite de competencia.":"Check the proficiency limit.");
  const ok=await viaTech("allyAlter",{actorUuid:actor.uuid,targetUuid:target.uuid,...result});
  if (ok) ui.notifications.info(target.name+" · "+result.picks.map(allyLabel).join(", "));
  else ui.notifications.warn(esFive()?"Alteración no aplicada.":"Alteration was not applied.");
  return ok;
}
export async function sensoryCheck(actor,config) {
  if (config?.skill!=="prc" || config.advantage || !actor.isOwner || !hasKind(actor,"allyAlteration")) return config;
  const senses=kindEffect(actor,"allyAlteration").flags.jjk5e.ally.picks.filter(k=>["sight","hearing","smell"].includes(k));
  if (!senses.length) return config;
  const ok=await foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:esFive()?"Percepción con ventaja":"Perception with advantage"},
    content:"<p>"+(esFive()?"¿Interviene alguno de estos sentidos? ":"Does this check use one of these senses? ")+senses.map(allyLabel).join(", ")+"</p>",rejectClose:false});
  return ok ? {...config,advantage:true} : config;
}

// The feat activities are dispatchers. Only the chosen spell reaches the normal use and CE pipeline.
export function hasSignature(actor) {
  return actor?.items?.some?.(i=>i.type==="class" && i.system?.identifier==="strategist" && Number(i.system.levels)>=20)
    && actor.items.some(i=>i.type==="feat" && baseName(i)==="Signature Move");
}
export function eligibleSignature(act) {
  const item=act?.item, flags=item?.flags?.jjk5e;
  return !!act?.id && managedCE(act) && Number(flags?.ceCosts?.[act.id])>0 && !flags.domainActivity && !flags.reversal &&
    !/^(?:Domain Expansion|Maximum\b|Reverse Cursed Technique)/i.test(baseName(item)) &&
    !/^Maximum\b/i.test(act.name) && !isQuickRecovery(act);
}
export async function chooseSignatureMove(actor) {
  if (!actor?.isOwner || !hasSignature(actor)) return false;
  const options=[];
  for (const item of actor.items) {
    const acts=item.system.activities;
    for (const act of acts?.values?.() ?? Object.values(acts??{})) {
      if (eligibleSignature(act)) options.push(act);
    }
  }
  const picked=actor.getFlag(MODULE_ID,"signatureMove");
  const current=options.find(a=>a.item.id===picked?.itemId && a.id===picked.activityId);
  const label=a=>a.item.name+" · "+a.name;
  if (current && !game.user.isGM) {
    ui.notifications.info(t("Notify.SignatureMoveChosen", { name: label(current) }));
    return false;
  }
  if (!options.length) { ui.notifications.warn(t("Creativity.Unavailable")); return false; }
  const answer=await foundry.applications.api.DialogV2.prompt({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:"Signature Move"},rejectClose:false,
    content:"<p>"+(esFive()?"Solo el uso mínimo es gratuito. El DJ puede cambiar la elección.":"Only minimum input is free. The GM can change the selection.")+
      '</p><select name="technique">'+options.map((a,i)=>`<option value="${i}" ${a===current?"selected":""}>${esc(label(a))}</option>`).join("")+'</select>',
    ok:{label:esFive()?"Elegir":"Choose",callback:(_e,b)=>Number(b.form.elements.technique.value)}
  });
  const act=Number.isInteger(answer) && options[answer];
  if (!act || !hasSignature(actor) || !eligibleSignature(act) || !actor.isOwner) return false;
  await actor.setFlag(MODULE_ID,"signatureMove",{itemId:act.item.id,activityId:act.id});
  return true;
}
// Keyed by the temporary item of the cast: changing its source makes dnd5e build new activity objects on it.
export const creativeUsage = new WeakMap();
export const creativePlanOf = activity => activity?.item ? creativeUsage.get(activity.item) : undefined;

/** Duration of an effect the module creates itself, doubled when the cast is Extended. */
export function castDuration(activity,duration) {
  const out={...duration};
  for (const [path,value] of Object.entries(extendedDuration(out,creativePlanOf(activity)))) out[path.split(".")[1]]=value;
  return out;
}
export function creativePriceLabel(key) {
  const ce=esFive()?" EM":" CE";
  if (key==="twinned") return esFive()?"Coste de la técnica (mín. 1 EM)":"Technique cost (min. 1 CE)";
  return ({heightened:3,seeking:2,quickened:2}[key]??1)+ce;
}
const CREATIVE_TARGETED = new Set(["twinned","careful","heightened"]);
function creativeTargetLimit(actor,key) {
  return key==="twinned" ? 2 : key==="careful" ? Math.max(1,ceMod(actor)) : 1;
}
/** Creatures a modification applies to: the ones chosen in its dialog, or else the user's targets. */
export function selectedCreativeTargets(actor,key,chosen=null) {
  const ids=[...new Set(Array.isArray(chosen) ? chosen.filter(id=>typeof id==="string") :
    Array.from(game.user.targets??[],target=>(target.actor??target.document?.actor)?.uuid).filter(Boolean))];
  const limit=creativeTargetLimit(actor,key);
  if (key==="twinned") return ids.length===limit ? ids : null;
  // V.6 lets Careful protect any creature forced to save, the caster included.
  return ids.length && ids.length<=limit && (key==="careful" || !ids.includes(actor.uuid)) ? ids : null;
}
/**
 * Ask who the modification affects when the user's targets do not say it. Returns the extra usage data, or null if closed.
 * Careful without an area always asks: there the user's targets are the creatures attacked, not the ones protected.
 */
export async function chooseCreativeTargets(actor,activity,key) {
  if (!CREATIVE_TARGETED.has(key)) return {};
  const area=!!((activity.target?.override===false ? activity.item.system.target : activity.target) ?? activity.item.system.target)?.template?.type;
  if (selectedCreativeTargets(actor,key) && (key!=="careful" || area)) return {};
  const own=new Set(actor.getActiveTokens?.()??[]);
  const marked=new Set(Array.from(game.user.targets??[],tk=>tk.id ?? tk.document?.id));
  const usable=tk=>tk?.actor && !tk.document?.hidden && tk.visible!==false && (key==="careful" || (!own.has(tk) && tk.actor.uuid!==actor.uuid));
  const placed=(canvas?.tokens?.placeables??[]).filter(usable);
  const limited=key!=="twinned" && !area && placed.filter(tk=>marked.has(tk.id));
  const tokens=limited?.length ? limited : placed;
  // Without a scene there is nothing to list: preUseActivity asks to mark the targets.
  if (tokens.length<(key==="twinned"?2:1)) return {};
  const limit=creativeTargetLimit(actor,key);
  const hint=key==="twinned" ? (esFive()?"Elige las dos criaturas.":"Choose both creatures.") :
    key==="careful" ? (esFive()?"Superan la salvación. Máximo: ":"They succeed on the save. Maximum: ")+limit :
    (esFive()?"Elige quién tiene desventaja en su primera salvación.":"Choose who has disadvantage on its first save.");
  const type=limit===1?"radio":"checkbox";
  const picked=await foundry.applications.api.DialogV2.prompt({
    classes:["jjk5e-ui","jjk5e-dialog"],window:{resizable:true,title:t("Creativity."+key)},rejectClose:false,
    content:"<p>"+hint+'</p><div class="jjk-creativity-options">'+tokens.map(tk=>
      `<label><input type="${type}" name="creature" value="${esc(tk.id)}" ${marked.has(tk.id)&&(limit>1||marked.size===1)?"checked":""}> ${esc(tk.name ?? tk.document?.name ?? "")}</label>`).join("")+"</div>",
    ok:{label:t("Common.OK"),callback:(_e,b)=>Array.from(b.form.querySelectorAll('[name="creature"]:checked'),el=>el.value)}
  });
  if (!Array.isArray(picked)) return null;
  const chosen=tokens.filter(tk=>picked.includes(tk.id));
  const uuids=[...new Set(chosen.map(tk=>tk.actor.uuid))];
  if (!selectedCreativeTargets(actor,key,uuids)) {
    ui.notifications.warn(hint);
    return null;
  }
  if (key==="twinned" && typeof canvas?.tokens?.setTargets==="function") canvas.tokens.setTargets(chosen.map(tk=>tk.id));
  return {jjk5eCreativeTargets:uuids};
}
function creativeChoices(actor,key) {
  const options=[];
  const state=creativityState(actor);
  if (!state?.active.includes(key)) return options;
  for (const item of actor.items) {
    if (item.isHidden || !item.flags?.jjk5e?.technique) continue;
    const acts=item.system.activities;
    for (const act of acts?.values?.() ?? Object.values(acts??{})) {
      if (!act?.use || !act.id) continue;
      const variants=key==="transmuted"?transmutationOptions(act):[{key}];
      for (const variant of variants) {
        const plan=creativityPlanFor(actor,act,variant.key,state);
        if (!plan) continue;
        const meta=combatInteractionActivity(actor,act,variant.key,state);
        // Reactions and on-hit casts are not in the quick buttons, but the player can start them here.
        if (!meta?.allowed || meta.domain) continue;
        const change=plan.key==="distant" ? " · "+plan.value+" "+plan.units : variant.from ? " · "+[variant.from,variant.to].map(k=>t("Creativity.Elements."+k)).join(" → ") : "";
        options.push({act,key:variant.key,label:item.name+" · "+act.name+change+" · "+meta.cost+(meta.variable?"+":"")+(esFive()?" EM":" CE")});
      }
    }
  }
  return options;
}
export async function launchCreativity(actor,key) {
  if (!actor?.isOwner || !CREATIVITY_OPTIONS.includes(key)) return false;
  if (!creativityState(actor)?.active.includes(key)) {
    if (!await configureCreativity(actor) || !creativityState(actor)?.active.includes(key)) return false;
  }
  if (["empowered","seeking"].includes(key)) {
    const field="creative"+key, enabled=!actor.getFlag(MODULE_ID,field);
    await actor.setFlag(MODULE_ID,field,enabled);
    ui.notifications.info(t("Creativity."+key)+" · "+(enabled ?
      (esFive()?"Se ofrecerá en la próxima tirada compatible":"Prompt on the next eligible roll") : (esFive()?"Desactivada":"Disabled")));
    return true;
  }
  const opts=creativeChoices(actor,key);
  if (!opts.length) { ui.notifications.warn(t("Creativity.Unavailable")); return false; }
  const prompt=await foundry.applications.api.DialogV2.prompt({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:t("Creativity."+key)},rejectClose:false,
    content:'<select name="technique">'+opts.map((o,i)=>`<option value="${i}">${esc(o.label)}</option>`).join("")+'</select>',
    ok:{label:esFive()?"Usar técnica":"Cast technique",callback:(_e,b)=>Number(b.form.elements.technique.value)}
  });
  const selected=Number.isInteger(prompt) && opts[prompt];
  if (!selected || !actor.isOwner) return false;
  const item=actor.items.get(selected.act.item.id);
  const act=item?.system.activities?.get?.(selected.act.id) ?? item?.system.activities?.[selected.act.id];
  if (!act || !creativityPlanFor(actor,act,selected.key) || !combatInteractionActivity(actor,act,selected.key)?.allowed) return false;
  const targets=await chooseCreativeTargets(actor,act,key);
  if (!targets) return false;
  return act.use({jjk5eModification:selected.key,...targets},{configure:true},{});
}
