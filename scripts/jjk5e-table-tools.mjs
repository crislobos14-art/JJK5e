/**
 * JJK5e — tools for one character and for the table: archetypes, review, undo, group rest, the GM table, references. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkTableTools at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID, characterLevel, techniqueLevel, ceSaveDCOf, liveWard } from "./jjk5e-base.mjs";
import { ARCHETYPES, archetype, archetypeAbilityUpdate, levelsToAdd, ABILITY_ORDER, reviewCharacter, canUndo, sorcererExtras, multiattackResult, searchReference, referenceExcerpt } from "./jjk5e-character-tools.mjs";
import { readLedger, ledgerTotal } from "./jjk5e-breakthrough-engine.mjs";
import { groupRestOptions } from "./jjk5e-compat.mjs";
import { activeEntries } from "./jjk5e-summon-engine.mjs";
import { healthMax262 } from "./jjk5e-health-rules.mjs";
import { workHistory } from "./jjk5e-technique-numbers.mjs";
import { rctPoolOf } from "./jjk5e-rct-lookup.mjs";
import { GRADES } from "./jjk5e-generators.mjs";
import { addWithAdvancement, hasType } from "./jjk5e-creator.mjs";
import { esFive, sixSelectV6 } from "./jjk5e-rulings.mjs";
import { getDomain, refinementOf } from "./jjk5e-domain-field.mjs";
import { outdatedItems, automationUndo, undoAutomation, updateAutomation } from "./jjk5e-updates.mjs";
import { openBreakthroughs } from "./jjk5e-managers.mjs";
import { getVows, gradeLabel, getCareer, factionLabel, reputationGroups, resolveMission, generateMission, openVowManager, openVows, openCareer } from "./jjk5e-vow-desk.mjs";
import { openDomainHUD } from "./jjk5e-domain-desk.mjs";

let DAY_SECONDS, SUMMONS, actionGate, activityEnergyProfile, actorFlagArray, addBreakthrough, applyScaling, canonicalTechnique, ceAuthorityEnabled, ceHistory, cePending, chat, confirmDialog, createSorcerer, doSpendCE, domainOpen, esc, findPool, isActiveGM, isHeavenlyOnly, jjkPack, maximumActivityCost, multiattackChoices, openGMGrant, openRefinementLog, openReversals, openSummons, partialClaw237, poolMax, poolValue, promptField, promptNumber, queueCE, rctReadout, rctSourceLabel, renderSoon, reportError, requireActor, setNpcMultiattack, showIntegrationDiagnostics, spendCE, syncTechnique, t, techniqueIndex, trainRefinement, ui, undoMenu, unlockRCT;
export function linkTableTools(d) { ({ DAY_SECONDS, SUMMONS, actionGate, activityEnergyProfile, actorFlagArray, addBreakthrough, applyScaling, canonicalTechnique, ceAuthorityEnabled, ceHistory, cePending, chat, confirmDialog, createSorcerer, doSpendCE, domainOpen, esc, findPool, isActiveGM, isHeavenlyOnly, jjkPack, maximumActivityCost, multiattackChoices, openGMGrant, openRefinementLog, openReversals, openSummons, partialClaw237, poolMax, poolValue, promptField, promptNumber, queueCE, rctReadout, rctSourceLabel, renderSoon, reportError, requireActor, setNpcMultiattack, showIntegrationDiagnostics, spendCE, syncTechnique, t, techniqueIndex, trainRefinement, ui, undoMenu, unlockRCT } = d); }

const archetypeLabel = (a) => t(`Tools.Archetype.${a.id}`);

/** Apply an archetype to a character with no class yet: standard-array abilities, CE ability, then its class. */
export async function applyArchetype(actor, id = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner || actor.type !== "character") return false;
  if (hasType(actor, "class")) { ui.notifications.warn(t("Tools.ArchetypeHasClass")); return false; }
  id ??= await promptField(t("Tools.ArchetypeTitle"), `<p>${t("Tools.ArchetypeHint")}</p><select name="a" style="width:100%">${
    ARCHETYPES.map((a) => `<option value="${a.id}">${esc(archetypeLabel(a))} — ${esc(a.className)}</option>`).join("")}</select>`, "a");
  const a = archetype(id);
  if (!a || !actor.isOwner || hasType(actor, "class")) return false;
  await actor.update({ ...archetypeAbilityUpdate(a), [`flags.${MODULE_ID}.pointBuyDone`]: true,
    ...(a.ceAbility ? { "system.attributes.spellcasting": a.ceAbility, [`flags.${MODULE_ID}.ceAbility`]: a.ceAbility } : {}) });
  const pack = jjkPack("jjk5e-classes");
  const doc = pack ? (await pack.getDocuments()).find((d) => d.type === "class" && d.name === a.className) : null;
  if (!doc) { ui.notifications.warn(t("Tools.ArchetypeNoClass", { name: a.className })); return true; }
  return addWithAdvancement(actor, doc);
}

/** Raise the first class to a target level in one dnd5e level change (its manager walks every level). */
export async function levelToTarget(actor, target = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  const classes = actor.items.filter((i) => i.type === "class");
  if (!classes.length) { ui.notifications.warn(t("LevelUp.NoClass")); return false; }
  let cls = classes[0];
  if (classes.length > 1) {
    const id = await promptField(t("Tools.LevelTo"), `<p>${t("LevelUp.Which")}</p><select name="cls" style="width:100%">${
      classes.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.system.levels})</option>`).join("")}</select>`, "cls");
    cls = actor.items.get(id);
    if (!cls) return false;
  }
  target ??= await promptNumber(t("Tools.LevelTo"), t("Tools.LevelToHint", { level: characterLevel(actor) }), Math.min(20, characterLevel(actor) + 1));
  const delta = levelsToAdd(characterLevel(actor), target);
  if (!delta) return false;
  const AM = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
  if (!AM || game.settings.get("dnd5e", "disableAdvancements")) { ui.notifications.warn(t("LevelUp.NeedAdvancements")); return false; }
  const manager = AM.forLevelChange(actor, cls.id, delta);
  if (manager.steps.length) return manager.render({ force: true });
  await cls.update({ "system.levels": cls.system.levels + delta });
  await syncTechnique(actor);
  await applyScaling(actor);
  return true;
}

/** Plain snapshot of an actor for reviewCharacter. */
export function reviewSnapshot(actor) {
  const pool = findPool(actor);
  const tech = canonicalTechnique(actor.getFlag(MODULE_ID, "technique"));
  return {
    type: actor.type, technique: tech || null,
    heavenly: isHeavenlyOnly(actor) || actor.items.some((i) => i.type === "class" && i.system?.identifier === "heavenly-restriction"),
    classes: actor.items.filter((i) => i.type === "class").map((c) => ({ name: c.name, levels: Number(c.system.levels) || 0 })),
    ceAbility: actor.getFlag(MODULE_ID, "ceAbility") ?? null, hasPool: !!pool, poolMax: pool ? poolMax(pool) : 0,
    abilities: Object.fromEntries(ABILITY_ORDER.map((k) => [k, Number(actor.system.abilities?.[k]?.value) || 10])),
    hpMax: Number(actor.system.attributes?.hp?.max) || 0,
    level: techniqueLevel(actor) || characterLevel(actor),
    items: actor.items.map((i) => ({ name: i.name, type: i.type,
      level: Number(i.flags?.jjk5e?.reversal ? i.flags.jjk5e.reversalLevel ?? i.flags.jjk5e.level : i.flags?.jjk5e?.level) || 0,
      technique: i.flags?.jjk5e?.technique ? canonicalTechnique(i.flags.jjk5e.technique) : null,
      foreignOk: !!(i.flags?.jjk5e?.reversal || i.flags?.jjk5e?.custom || i.flags?.jjk5e?.borrowed),
      duplicateOk: !!i.flags?.jjk5e?.cePool || (i.type === "feat" && !i.flags?.jjk5e?.technique) }))
  };
}
export function reviewHTML(actor, problems) {
  if (!problems.length) return `<p><i class="fas fa-circle-check"></i> ${t("Tools.ReviewOk", { name: esc(actor.name) })}</p>`;
  return `<p>${t("Tools.ReviewFound", { name: esc(actor.name), n: problems.length })}</p><ul class="jjk-review">${problems.map((p) =>
    `<li class="${p.severity}"><i class="fas fa-${p.severity === "error" ? "circle-xmark" : "triangle-exclamation"}"></i> ${t(`Tools.Issue.${p.id}`,
      Object.fromEntries(Object.entries(p.data).map(([k, v]) => [k, esc(String(v))])))}</li>`).join("")}</ul>`;
}
export async function reviewActor(actor) {
  actor = requireActor(actor);
  if (!actor) return null;
  const problems = reviewCharacter(reviewSnapshot(actor));
  await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Tools.Review") }, content: reviewHTML(actor, problems), ok: { label: t("Common.OK") } });
  return problems;
}

/** Undo of the last cursed energy change (doSpendCE records it) and of the last breakthrough event (GM). */
const CE_UNDO = new Map();
export function ceUndoRecord(before, after, label) {
  return { id: foundry.utils.randomID(), before, after, label: String(label ?? "").slice(0, 160), at: Date.now() };
}
/** recordCEUndo(actor, record) or recordCEUndo(actor, before, after, label). */
export function recordCEUndo(actor, record, after, label) {
  if (record !== null && typeof record !== "object") record = ceUndoRecord(record, after, label);
  if (!actor?.uuid || !record?.id) return null;
  CE_UNDO.delete(actor.uuid);
  CE_UNDO.set(actor.uuid, record);
  if (CE_UNDO.size>512) CE_UNDO.delete(CE_UNDO.keys().next().value);
  return record.id;
}
/** Latest undoable change: this client's record, else the one saved on the pool (after a reload or from another owner). */
export function latestCEUndo(actor, pool = findPool(actor)) {
  const local = CE_UNDO.get(actor?.uuid), stored = pool?.getFlag?.(MODULE_ID, "ceUndo");
  if (stored?.id && (!local || Number(stored.at) > Number(local.at))) return stored;
  return local ?? null;
}
/** What the history panel offers: the label and amount of the change an undo would revert, or null. */
export function undoCandidate275(actor, pool = findPool(actor)) {
  if (!actor?.isOwner || !pool || cePending(pool) || (ceAuthorityEnabled() && !isActiveGM())) return null;
  const record = latestCEUndo(actor, pool);
  return record?.id && canUndo(record,poolValue(pool)) ? record : null;
}
export function ceUndoAvailable(actor) {
  const record = undoCandidate275(requireActor(actor));
  if (!record) return null;
  return { id: record.id, label: record.label, amount: Math.round((record.before - record.after) * 1000) / 1000 };
}
export async function undoLastCE(actor, id = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  if (ceAuthorityEnabled() && !game.user.isGM) { ui.notifications.warn(t("Notify.GMOnly")); return false; }
  const pool = findPool(actor);
  const record = latestCEUndo(actor, pool);
  // A chat card undoes only its own change, and only while it is still the latest one.
  if (!pool || (id && record?.id !== id) || !canUndo(record, poolValue(pool))) { ui.notifications.warn(t("Tools.UndoNone")); return false; }
  return queueCE(actor, async () => {
    const current=findPool(actor);
    if (!actor.isOwner || !current || current.uuid!==pool.uuid || latestCEUndo(actor,current)?.id!==record.id ||
        cePending(current) || !canUndo(record,poolValue(current)) || (ceAuthorityEnabled() && !isActiveGM())) {
      ui.notifications.warn(t("Tools.UndoNone"));
      return false;
    }
    const ok=await doSpendCE(actor,poolValue(current)-record.before,t("Tools.UndoLabel",{label:record.label}),{exact:true});
    if (ok && CE_UNDO.get(actor.uuid)?.id===record.id) CE_UNDO.delete(actor.uuid);
    if (ok) Hooks.callAll("jjk5e.ceUndone",actor,record.id,undefined,Math.round((record.before-record.after)*1000)/1000);
    return ok;
  });
}
export function lastBT274(actor) {
  const events = readLedger(actor.flags?.[MODULE_ID]).events ?? [];
  const undone = new Set(events.filter((e) => String(e.id).startsWith("undo:")).map((e) => String(e.id).slice(5)));
  const ev = [...events].reverse().find((e) => e.delta && !String(e.id).startsWith("undo:") && !undone.has(String(e.id)));
  return ev;
}
export async function undoLastBreakthrough(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  if (!game.user.isGM) { ui.notifications.warn(t("Notify.GMOnly")); return false; }
  const ev=lastBT274(actor);
  if (!ev) { ui.notifications.warn(t("Tools.UndoNone")); return false; }
  return addBreakthrough(actor, -ev.delta, t("Tools.UndoLabel", { label: ev.reason ?? ev.kind }), { kind: "correction", eventId: `undo:${ev.id}`, undoTarget:ev.id });
}

/** Player characters of the world: each user's assigned character, plus characters a player owns. */
function partyActors() {
  const out = new Set(game.users.filter((u) => !u.isGM && u.character).map((u) => u.character));
  for (const a of game.actors ?? []) if (a.type === "character" && a.hasPlayerOwner) out.add(a);
  return [...out];
}
/** GM: short or long rest for the whole party with dnd5e's own rest (the module's rest hooks run as usual). */
export async function groupRest(kind = null) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const party = partyActors();
  if (!party.length) return ui.notifications.warn(t("Tools.NoParty"));
  kind ??= await promptField(t("Tools.GroupRest"), `<p>${t("Tools.GroupRestHint", { names: party.map((a) => esc(a.name)).join(", ") })}</p>
    <select name="k" style="width:100%"><option value="short">${t("Tools.ShortRest")}</option><option value="long">${t("Tools.LongRest")}</option></select>`, "k");
  if (!["short", "long"].includes(kind)) return false;
  let done = 0;
  for (const [i, a] of party.entries()) {
    try {
      // Only the first rest advances the clock (Calendaria and dnd5e would otherwise add the rest time once per character).
      const opts = groupRestOptions(i, kind);
      const ok = kind === "long" ? await a.longRest?.(opts) : await a.shortRest?.(opts);
      if (ok !== false) done++;
    } catch (err) { reportError(`group rest ${a.name}`, err); }
  }
  ui.notifications.info(t("Tools.GroupRestDone", { n: done }));
  return done;
}

/** GM table panel: HP, CE and breakthroughs of the combatants (or the party), editable in place. */
export const GM_TABLE = { app: null };
function gmTableActors() {
  const fromCombat = [...(game.combat?.combatants ?? [])].map((c) => c.actor).filter(Boolean);
  return fromCombat.length ? [...new Map(fromCombat.map(a=>[a.uuid??a,a])).values()] : partyActors();
}
function practiceDice251(part,actor,level) {
  if (!part?.custom?.enabled) return part?.number && part?.denomination?part.number+"d"+part.denomination:"·";
  const f=String(part.custom.formula??"").replace(/\s/g,"");
  if (/^\d+d\d+$/.test(f)) return f;
  const prof=2+Math.floor((level-1)/4);
  if (f==="(@prof)d6") return prof+"d6";
  const mods=["wis","cha"].map(k=>actor.system?.abilities?.[k]?.mod).filter(Number.isFinite);
  if (!mods.length) return "·";
  const mod=Math.max(...mods);
  if (f==="(max(@abilities.wis.mod,@abilities.cha.mod)+@prof)d8" && prof+mod>0) return (prof+mod)+"d8";
  if (f==="(2*max(@abilities.wis.mod,@abilities.cha.mod)+@prof)d10" && prof+2*mod>0) return (prof+2*mod)+"d10";
  return "·";
}
function simulate250({dice,uses,ce,cost,dc,bonus,save,half,full},random=Math.random) {
  const match=/^(?:(\d+) × )?(\d+)d(\d+)$/.exec(dice);
  if (!match || ![uses,ce,cost,dc,bonus].every(Number.isFinite) || !Number.isInteger(uses) ||
      uses<1 || uses>20 || cost<0 || ce<0) return null;
  const count=Number(match[1]??1)*Number(match[2]),faces=Number(match[3]);
  if (count<1 || count>500 || faces<2 || faces>1000) return null;
  const rows=[];
  const die=n=>1+Math.floor(random()*n);
  for(let i=1;i<=uses && ce>=cost;i++) {
    const total=save?die(20)+bonus:null;
    const damage=Array.from({length:count},()=>die(faces)).reduce((n,v)=>n+v,0);
    ce-=cost;
    rows.push([i,ce,total,damage,save && !full && total>=dc?(half?Math.floor(damage/2):0):damage]);
  }
  return rows;
}
async function practice250(actor,actions) {
  if (!game.user.isGM) return;
  const es=esFive(),tr=(a,b)=>es?a:b;
  const levels=[1,3,6,11,18,20];
  const options=actions.flatMap((a,i)=>a.dice.flatMap((d,k)=>/^(?:\d+ × )?\d+d\d+$/.test(d)?
    [[i+"-"+k,a.label+" · "+tr("Nivel","Level")+" "+levels[k]+" · "+d]]:[]));
  if (!options.length) return ui.notifications.info(tr("Sin dados básicos en la ficha.","No base dice on this actor."));
  const pool=findPool(actor);
  const title=tr("Simulador de combate","Combat simulator");
  const content="<p>"+tr("Práctica sin gasto real. Se supone impacto. Solo cambian los dados con el nivel. Coste inicial de la ficha actual, sin críticos, reacciones ni condiciones. Para salvaciones se usa la CD indicada.","Practice only. Assumes a hit. Only dice change by level. Current base cost, no criticals, reactions or conditions. Saves use the entered DC.")+"</p>"+
    sixSelectV6("skill",options)+
    [["uses",tr("Usos","Uses"),3],["ce","CE",pool?poolValue(pool):0],["dc",tr("CD","DC"),ceSaveDCOf(actor)],["bonus",tr("Bono de salvación","Save bonus"),0]]
      .map(([k,label,v])=>'<label>'+label+' <input type="number" step="any" name="'+k+'" value="'+Number(v)+'"></label>').join("");
  const pick=await foundry.applications.api.DialogV2.prompt({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title },rejectClose:false,content,
    ok:{callback:(_e,b)=>{
      const [skill,tier]=b.form.elements.skill.value.split("-").map(Number);
      return {skill,tier,...Object.fromEntries(["uses","ce","dc","bonus"].map(k=>[k,b.form.elements[k].valueAsNumber]))};
    }}
  });
  if (!pick || !game.user.isGM) return;
  const a=actions[pick.skill],dice=a?.dice[pick.tier];
  if (!a) return;
  const rows=simulate250({...pick,dice,cost:a.cost,save:a.save,half:a.half,full:a.full});
  if (!rows) return ui.notifications.warn(tr("Revisa el nivel, los dados y los usos (1–20).","Check level, dice and uses (1–20)."));
  if (!rows.length) return ui.notifications.info(tr("EM insuficiente para ese coste.","Not enough CE for this cost."));
  return foundry.applications.api.DialogV2.wait({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title },rejectClose:false,
    content:"<p>"+esc(a.label)+" · "+dice+" · "+rows.length+"/"+pick.uses+"</p>"+
      reviewTable250(["#","CE",tr("Salvación","Save"),tr("Dados","Dice"),tr("Daño","Damage")],rows),
    buttons:[{action:"done",label:tr("Cerrar","Close"),default:true}]
  });
}
function characterReview250(actor) {
  const notes=[], seen=new Map(), actions=[];
  const es=esFive();
  for(const e of actor.effects??[]) {
    if (!e.flags?.jjk5e && !e.origin) continue;
    if (e.duration?.expired || e.duration?.remaining!=null && e.duration.remaining<=0)
      notes.push((es?"Efecto vencido":"Expired effect")+" · "+e.name);
    if (!liveWard(e)) continue;
    const key=JSON.stringify([e.origin,e.name,e.flags?.jjk5e?.kind]);
    if (seen.has(key)) notes.push((es?"Posible duplicado":"Possible duplicate")+" · "+e.name);
    seen.set(key,true);
  }
  for(const item of actor.items??[]) {
    const f=item.flags?.jjk5e;
    if (!f?.technique && !f?.reversal) continue;
    const collection=item.system?.activities;
    const entries=collection?.contents??Object.values(collection??{});
    const ids=new Set(entries.map(a=>a.id??a._id));
    for(const field of ["ceCosts","ceSteps","dmgScale","activityLevel","activityMinLevel","activityFeature","trackerUse","dcSteps"]) {
      for(const id of Object.keys(f[field]??{})) if (!ids.has(id)) notes.push(item.name+" · "+field+" · "+id);
    }
    for(const raw of entries) {
      const id=raw.id??raw._id;
      const a=raw.item && raw.id?raw:{...raw,id,actor,item};
      const label=item.name+" · "+(a.name??id);
      for(const ref of a.effects??[]) {
        const eid=ref._id??ref.id??ref.effect?.id;
        if (eid && !item.effects?.get?.(eid) && !item.effects?.some?.(e=>(e.id??e._id)===eid)) notes.push(label+" · "+eid);
      }
      if (a.type==="save" && !(a.save?.ability?.length || a.save?.ability?.size)) notes.push(label+" · "+(es?"Falta salvación":"Missing save"));
      try {
        const cost=activityEnergyProfile(actor,a,{}).cost;
        if (!Number.isFinite(cost) || cost<0) throw Error("CE");
        const max=maximumActivityCost(actor,a);
        const tiers=f.dmgScale?.[id];
        const level=Math.max(Number(f.activityLevel?.[id]??0),Number(f.activityMinLevel?.[id]??0),Number(f.level??0));
        const part=a.damage?.parts?.[0];
        const dice=[1,3,6,11,18,20].map(n=>{
          if(n<level) return "—";
          if (partialClaw237(a)) return (1+Number(n>=6)+Number(n>=11))+" × 1d12";
          const tier=tiers?.filter?.(r=>r[0]<=n)?.at(-1)?.[1];
          return tier??practiceDice251(part,actor,n);
        });
        actions.push({label,cost,maximum:max?.cost,dice,ready:!!actionGate(actor,a),save:a.type==="save",half:a.damage?.onSave==="half",full:a.damage?.onSave==="full"});
      } catch { notes.push(label+" · "+(es?"Revisar configuración":"Check configuration")); }
    }
  }
  const flags=actor.flags?.jjk5e??{};
  const bt=ledgerTotal(readLedger(flags));
  if (flags.breakthroughs!=null && Number(flags.breakthroughs)!==bt) notes.push("Breakthroughs · "+flags.breakthroughs+" ≠ "+bt);
  const state=getDomain(actor);
  if (!!state?.open!==domainOpen(actor)) notes.push(es?"Dominio y efecto no coinciden":"Domain and effect disagree");
  return {notes,actions,bt};
}
function reviewTable250(heads,rows) {
  const cells=(fields,tag)=>fields.map(value=>"<"+tag+">"+esc(String(value??"—"))+"</"+tag+">").join("");
  return '<div class="jjk-table-wrap jjk-review-table" tabindex="0"><table><thead><tr>'+cells(heads,"th")+"</tr></thead><tbody>"+
    rows.map(row=>"<tr>"+cells(row,"td")+"</tr>").join("")+"</tbody></table></div>";
}
async function openReview250(actor) {
  if(!game.user.isGM || !actor) return;
  const es=esFive(), tr=(a,b)=>es?a:b;
  const {notes,actions,bt}=characterReview250(actor);
  const history=ceHistory(actor);
  let outdated=[];
  try { outdated=await outdatedItems(actor); }
  catch { notes.push(tr("No se pudo consultar el compendio","Compendium unavailable")); }
  for(const row of outdated) notes.push(tr("Actualizar","Outdated")+" · "+row.item.name);
  const summons=activeEntries(SUMMONS.readRegistry(actor));
  let missing=[];
  try { missing=SUMMONS.diagnose().filter(p=>p.actor?.uuid===actor.uuid); }
  catch { notes.push(tr("No se pudieron revisar las invocaciones","Summon review unavailable")); }
  for(const m of missing) notes.push(m.kind+" · "+(m.entry?.name??m.token?.name??"?"));
  const deps=["midi-qol","dae"].map(id=>id+" · "+(game.modules.get(id)?.active?game.modules.get(id).version??"✓":"—"));
  const title=tr("Control de ficha","Actor review");
  const option=(key,name)=>'<option value="'+key+'">'+esc(name)+'</option>';
  const content='<div class="jjk-panel" style="max-height:60vh;overflow:auto"><p><strong>'+esc(actor.name)+'</strong> · '+esc(deps.join(" / "))+'</p>'+
    '<p>Breakthroughs · '+bt+' | '+tr("Invocaciones","Summons")+' · '+summons.length+' | '+tr("Actividades","Activities")+' · '+actions.length+'</p>'+
    (notes.length?'<ul>'+notes.map(n=>'<li>'+esc(n)+'</li>').join("")+'</ul>':'<p>'+tr("Sin alertas en los controles de ficha.","No actor warnings.")+'</p>')+
    '<details open><summary>'+tr("Historial de EM · últimos 30","CE history · latest 30")+'</summary>'+
    reviewTable250([tr("Hora","Time"),tr("Uso","Use"),"±",tr("Saldo","Balance"),tr("Estado","State")],
      history.map(h=>[h.time?new Date(h.time).toLocaleString():"—",h.label,h.amount==null?null:-h.amount,h.balance,h.state]))+'</details>'+
    '<details><summary>'+tr("Simulación por nivel","Level preview")+'</summary><p>'+
    tr("EM y turno según la ficha actual. Máx. muestra el coste nominal al máximo. Los dados por nivel excluyen modificadores y efectos especiales. El punto indica que no hay dados básicos.","CE and turn use the current actor. Max shows nominal maximum cost. Level dice exclude modifiers and special effects. A dot means no base dice.")+'</p>'+
    reviewTable250([tr("Actividad","Activity"),"CE","Max",tr("Turno","Turn"),1,3,6,11,18,20],actions.map(a=>[a.label,a.cost,a.maximum,a.ready?"✓":"—",...a.dice]))+'</details></div>'+
    '<label>'+tr("Herramienta","Tool")+'<select name="tool">'+option("close",tr("Cerrar","Close"))+
    option("practice",tr("Simulador de combate","Combat simulator"))+option("undo",t("Tools.Undo"))+option("bt","Breakthroughs")+
    (game.modules.get(MODULE_ID)?.api?.selfTest?option("test",t("Tools.SelfTest")):"")+option("summons",t("Summon.Manager"))+
    option("reversal","Reversals")+(outdated.length?option("refresh",tr("Revisar actualizaciones","Review updates")):"")+
    (automationUndo.has(actor.uuid)?option("rollback",tr("Deshacer actualización","Undo update")):"")+
    (isActiveGM()?option("diag",tr("Diagnóstico de integraciones y EM","Integration and CE diagnostics")):"")+'</select></label>';
  const tool=await foundry.applications.api.DialogV2.prompt({
    classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title },position:{width:780},
    content,rejectClose:false,ok:{callback:(_e,b)=>b.form.elements.tool.value}
  });
  if (!game.user.isGM || !tool || tool==="close") return;
  const current=await fromUuid(actor.uuid).catch(()=>null);
  if (!current) return;
  if (tool==="refresh" && (await outdatedItems(current)).length) return updateAutomation(current);
  if (tool==="rollback") return undoAutomation(current);
  if (tool==="practice") return practice250(current,actions);
  if (tool==="test") return game.modules.get(MODULE_ID)?.api?.selfTest?.();
  if (tool==="undo") return undoMenu(current);
  if (tool==="bt") return openBreakthroughs(current);
  if (tool==="summons") return openSummons(current);
  if (tool==="reversal") return openReversals(current);
  if (tool==="diag" && isActiveGM()) return showIntegrationDiagnostics();
}
function gmTableHTML() {
  const rows = gmTableActors().map((a) => {
    const hp = a.system?.attributes?.hp ?? {}, pool = findPool(a);
    const statuses = [...(a.statuses ?? [])].map(id=>{ const label=CONFIG.statusEffects?.find?.(e=>e.id===id)?.name; return label?game.i18n.localize(label):id; });
    const bt = ledgerTotal(readLedger(a.flags?.[MODULE_ID]));
    const b = (act, icon, label) => `<button type="button" data-action="${act}" data-uuid="${esc(a.uuid)}" aria-label="${esc(label)}" title="${esc(label)}"><i class="${icon}"></i></button>`;
    return `<tr><th scope="row">${esc(a.name)}</th>
      <td>${b("hpDown", "fas fa-minus", t("Tools.HPDown"))} <span>${Number(hp.value) || 0} / ${healthMax262(hp)}</span> ${b("hpUp", "fas fa-plus", t("Tools.HPUp"))}</td>
      <td>${pool ? `${b("ceDown", "fas fa-minus", t("CE.SpendOne"))} <span>${poolValue(pool)} / ${poolMax(pool)}</span> ${b("ceUp", "fas fa-plus", t("CE.RegainOne"))}` : "—"}</td>
      <td>${bt}</td><td class="jjk-combat-status">${statuses.map(id=>`<span>${esc(String(id))}</span>`).join(" ") || "—"}</td><td>${b("open", "fas fa-id-card", t("Tools.OpenSheet"))} ${b("review250","fas fa-stethoscope",esFive()?"Control de ficha":"Actor review")}</td></tr>`;
  }).join("");
  return `<section class="jjk-panel jjk-gm-table"><table aria-label="${esc(t("Tools.GMTable"))}"><thead><tr><th>${t("Tools.Name")}</th><th>${t("Tools.HP")}</th><th>${t("CE.Short")}</th>
    <th title="${esc(t("Breakthrough.Name"))}">BT</th><th>${t("Tools.Conditions")}</th><th>${dashText274("Acciones","Actions")}</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6">${t("Tools.NoParty")}</td></tr>`}</tbody></table></section>`;
}

export const dashText274 = (es,en) => esFive() ? es : en;
function dashTabs274() {
  const tr=dashText274;
  return {
    roster:tr("Personajes","Characters"), combat:tr("Combate","Combat"),
    effects:tr("Recursos y efectos","Resources & effects"), vows:tr("Votos","Vows"),
    domains:tr("Dominios","Domains"), summons:tr("Invocaciones","Summons"),
    career:tr("Grados y reputación","Grades & reputation"), training:tr("EXP y entrenamiento","XP & training"),
    missions:tr("Misiones","Missions"), history:tr("Historial y deshacer","History & undo")
  };
}
function dashActors274() {
  if (!game.user.isGM) return [];
  const actors = new Map();
  const add = a => { if (a?.uuid && ["character","npc"].includes(a.type)) actors.set(a.uuid,a); };
  for (const a of game.actors ?? []) add(a);
  for (const c of game.combat?.combatants ?? []) add(c.actor);
  for (const token of globalThis.canvas?.scene?.tokens ?? []) if (!token.actorLink) add(token.actor);
  return [...actors.values()].sort((a,b)=>Number(b.type==="character")-Number(a.type==="character") ||
    String(a.name).localeCompare(String(b.name)) || a.uuid.localeCompare(b.uuid));
}

export const dashSession274 = new Map();
export function dashRecord274(actor, text, userId) {
  if (!game.user?.isGM || !actor?.uuid || !text) return;
  const rows=dashSession274.get(actor.uuid) ?? [];
  rows.unshift({time:Date.now(),text:[game.users?.get?.(userId)?.name,text].filter(Boolean).join(" · ")});
  dashSession274.delete(actor.uuid);
  dashSession274.set(actor.uuid,rows.slice(0,30));
  if (dashSession274.size>500) dashSession274.delete(dashSession274.keys().next().value);
}
function dashHistory274(a,c) {
  const rows=[...(dashSession274.get(a.uuid)??[]),...(Array.isArray(c.history)?c.history:[])];
  for (const event of readLedger(a.flags?.[MODULE_ID]).events??[]) {
    if(event.at) rows.push({time:event.at,text:["BT",event.delta,event.reason??event.kind].join(" · ")});
  }
  for (const h of ceHistory(a)) rows.push({time:h.time,text:[h.label,h.amount!=null?-h.amount+" "+t("CE.Short"):null,h.state].filter(Boolean).join(" · ")});
  for (const h of workHistory(a)) rows.push({time:h.time,text:[h.why,h.delta].join(" · ")});
  return rows.filter(h=>h?.text).sort((x,y)=>(Number(y.time)||0)-(Number(x.time)||0)).slice(0,30);
}
function dashButton274(action,label,uuid="",key="") {
  return '<button type="button" data-action="'+action+'" data-uuid="'+esc(uuid)+'" data-key="'+esc(String(key))+'">'+esc(label)+'</button>';
}
function dashCard274(a,tab) {
  const tr=dashText274, roster=tab==="roster", vitals=roster || tab==="effects";
  const c=roster || ["career","missions","history"].includes(tab) ? getCareer(a) : null;
  const hp=a.system?.attributes?.hp??{}, xp=a.system?.details?.xp;
  const pool=vitals || tab==="training" || tab==="history" ? findPool(a) : null;
  const effects=vitals ? [...(a.appliedEffects??a.effects??[])].filter(liveWard) : [];
  const state=tab==="domains" ? getDomain(a) : null, open=(roster || tab==="domains") && domainOpen(a);
  const vows=roster || tab==="vows" ? getVows(a) : [];
  const summons=roster || tab==="summons" ? activeEntries(SUMMONS.readRegistry(a)) : [];
  const missions=Array.isArray(c?.missions)?c.missions.filter(Boolean):[];
  const btn=(action,label,key)=>dashButton274(action,label,a.uuid,key);
  const list=lines=>lines.length?'<ul>'+lines.map(s=>'<li>'+esc(String(s))+'</li>').join("")+'</ul>':"";
  const grade=c ? (c.semi?"Semi · ":"")+gradeLabel(c.grade) : "";
  const stat=(label,value)=>'<span><small>'+esc(label)+'</small> '+esc(String(value??"—"))+'</span>';
  const stats=vitals && '<div class="jjk-dash-stats">'+stat(t("Tools.HP"),[hp.value??0,healthMax262(hp)].join(" / ")+(hp.temp?" +"+hp.temp:""))+
    stat(t("CE.Short"),pool?poolValue(pool)+" / "+poolMax(pool):null)+stat("BT",ledgerTotal(readLedger(a.flags?.jjk5e)))+'</div>';
  let body="", actions=btn("open",tr("Ficha","Sheet"));
  switch(tab) {
    case "roster":
      body=stats+list([grade+" · "+(a.getFlag(MODULE_ID,"technique")||tr("Sin técnica","No technique")),
        [effects.length+" "+tr("efectos","effects"),vows.filter(v=>v.active&&!v.broken).length+" "+tr("votos","vows"),
         summons.length+" "+tr("invocaciones","summons"),missions.filter(m=>m.status==="active").length+" "+tr("misiones","missions"),
         open?tr("Dominio activo","Active domain"):""].filter(Boolean).join(" · ")]);
      actions+=btn("review250",tr("Diagnóstico","Review"))+btn("dashGrant",tr("Conceder","Grant"));
      break;
    case "effects": {
      const rct=rctPoolOf(a)?.system?.uses;
      const resources=Object.values(a.system?.resources??{}).filter(r=>r?.label).map(r=>r.label+" · "+r.value+" / "+r.max);
      if (rct) resources.push(rctSourceLabel(a)+" · "+rctReadout(a,rctPoolOf(a)));
      body=stats+list(resources)+list([...new Set([...effects.map(e=>e.name),...(a.statuses??[])])]);
      actions+=btn("hpDown","−1 "+t("Tools.HP"))+btn("hpUp","+1 "+t("Tools.HP"));
      if(pool) actions+=btn("ceDown","−1 "+t("CE.Short"))+btn("ceUp","+1 "+t("CE.Short"));
      break;
    }
    case "vows":
      body=list(vows.map(v=>v.name+" · "+(v.broken?tr("Roto","Broken"):v.active?tr("Activo","Active"):v.unapproved?tr("Pendiente","Pending"):tr("Inactivo","Inactive"))));
      actions+=btn("dashVows",tr("Administrar votos","Manage vows")); break;
    case "domains": {
      if (!open && !state?.open) return "";
      const item=a.items.find(i=>i.uuid===state?.domainItemUuid);
      body=list([item?.name||tr("Dominio","Domain"),game.scenes?.get?.(state?.sceneId)?.name,
        open!==!!state?.open?tr("Revisar estado y efecto","Check state and effect"):null,
        state?.radius?state.radius+" ft":null,state?.noBarrier?tr("Sin barrera","Open barrier"):null,
        tr("Refinamiento","Refinement")+" · "+refinementOf(a)].filter(Boolean));
      actions+=btn("dashDomain",tr("Control de dominio","Domain controls")); break;
    }
    case "summons":
      if (!summons.length) return "";
      body=list(summons.map(e=>[e.name||e.id,game.scenes?.get?.(e.sceneId)?.name,e.rules?.upkeep?e.rules.upkeep+" "+t("CE.Short"):""].filter(Boolean).join(" · ")));
      actions+=btn("dashSummons",t("Summon.Manager"));break;
    case "career":
      body=stat(tr("Grado","Grade"),grade)+list(reputationGroups().map(g=>factionLabel(g)+" · "+(c.rep[g.id]??0)));
      actions+=btn("dashCareer",tr("Administrar carrera","Manage career"));break;
    case "training": {
      const logs=actorFlagArray(a,"refinementLog").filter(e=>e?.reason==="Training").slice(-4).reverse();
      body=stat("EXP",xp?[xp.value,xp.max].filter(v=>v!=null).join(" / "):null)+" · "+stat(tr("Refinamiento","Refinement"),refinementOf(a))+
        list(logs.map(e=>tr("Día ","Day ")+Math.floor(Number(e.at)/DAY_SECONDS)+" · +"+e.n+" → "+e.total));
      if(a.type==="character" && xp) actions+=btn("dashXP",tr("Ajustar EXP","Adjust XP"));
      if(pool) actions+=btn("dashTrain",tr("Entrenar","Train"));
      actions+=btn("dashLog",tr("Registro","Log"));break;
    }
    case "missions":
      body=missions.map(m=>'<div class="jjk-dash-mission"><strong>'+esc(String(m.title??"—"))+'</strong> · '+
        esc(t("Mission.Status."+m.status))+(m.trial?" · "+esc(t("Mission.Trial")):"")+
        (m.status==="active" && m.id?'<footer>'+btn("dashPass",t("Mission.Pass"),m.id)+btn("dashFail",t("Mission.Fail"),m.id)+'</footer>':"")+'</div>').join("");
      if (!body) return "";
      actions+=btn("dashCareer",tr("Carrera","Career"));break;
    case "history": {
      const rows=dashHistory274(a,c);
      const ce=undoCandidate275(a,pool);
      const bt=lastBT274(a);
      if(ce) actions+=btn("dashUndoCE",tr("Deshacer EM","Undo CE")+" · "+ce.after+" → "+ce.before,ce.id);
      if(bt) actions+=btn("dashUndoBT",tr("Deshacer BT","Undo BT")+" · "+(bt.reason??bt.kind??bt.delta),bt.id);
      if(dashBatchKey274(a)) actions+=btn("dashUndoItems",tr("Revertir actualización","Undo update"),dashBatchKey274(a));
      body=list(rows.map(h=>(h.time?new Date(h.time).toLocaleString()+" · ":"")+h.text));
      break;
    }
  }
  const meta=a.type==="character"?tr("Nivel ","Level ")+characterLevel(a):tr("PNJ","NPC")+" · CR "+(a.system?.details?.cr??"—");
  return '<article class="jjk-dash-card"><header><strong>'+esc(a.name)+'</strong><small>'+esc(meta)+(a.isToken?" · Token":"")+'</small></header>'+
    body+'<footer>'+actions+'</footer></article>';
}

function dashboardHTML274(app) {
  if(!game.user.isGM) return "";
  const tr=dashText274, tabs=dashTabs274(), tab=Object.hasOwn(tabs,app.section)?app.section:"roster";
  const nav=Object.entries(tabs).map(([id,label])=>'<button type="button" data-action="dashTab" data-key="'+id+'" aria-pressed="'+(tab===id)+'">'+esc(label)+'</button>').join("");
  const start='<section class="jjk-dashboard"><nav aria-label="'+esc(t("Tools.GMTable"))+'">'+nav+'</nav>';
  if(tab==="combat") return start+'<div class="jjk-dash-scroll">'+gmTableHTML()+'</div></section>';
  const fold=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const query=fold(app.query).trim();
  const rows=dashActors274().filter(a=>(!app.pcOnly||a.type==="character") &&
    (!query || fold([a.name,a.getFlag(MODULE_ID,"technique")].join(" ")).includes(query))).filter(a=>{
      if(tab==="domains") return domainOpen(a)||a.getFlag(MODULE_ID,"domainState")?.open;
      if(tab==="summons") return activeEntries(SUMMONS.readRegistry(a)).length;
      if(tab==="missions") return a.getFlag(MODULE_ID,"career")?.missions?.some?.(Boolean);
      return true;
    });
  const pages=Math.max(1,Math.ceil(rows.length/24));
  app.page=Math.max(0,Math.min(pages-1,app.page||0));
  const extra=tab==="missions"?dashButton274("dashMission",tr("Nueva misión","New mission")):
    tab==="vows"?dashButton274("dashQueue",tr("Revisar votos","Review vows")):"";
  const search=tr("Buscar personaje o técnica","Find character or technique");
  const controls='<div class="jjk-dash-tools"><input type="search" data-dash-search aria-label="'+search+'" placeholder="'+search+'" value="'+esc(app.query??"")+'">'+
    '<button type="button" data-action="dashScope" aria-pressed="'+!!app.pcOnly+'">'+tr("Solo PJ","PCs only")+'</button>'+extra+
    '<span role="status">'+rows.length+' · '+(app.page+1)+' / '+pages+'</span>'+
    (app.page?dashButton274("dashPrev",tr("Anterior","Previous")):"")+
    (app.page+1<pages?dashButton274("dashNext",tr("Siguiente","Next")):"")+dashButton274("dashRefresh",tr("Actualizar","Refresh"))+'</div>';
  const cards=rows.slice(app.page*24,app.page*24+24).map(a=>{
    try { return dashCard274(a,tab); }
    catch(error) {
      reportError("GM dashboard",error);
      return '<article class="jjk-dash-card">'+esc(a.name)+' · '+tr("Revisar datos","Check data")+dashButton274("open",tr("Ficha","Sheet"),a.uuid)+'</article>';
    }
  }).join("");
  const hint=tab==="history"?'<small>'+tr("Últimos 30 cambios por personaje. La reserva guarda el último cambio de EM. Los eventos de sesión y la reversión de objetos son locales.","Last 30 changes per actor. The pool stores the latest CE change. Session events and item undo are local.")+'</small>':"";
  return start+controls+hint+'<div class="jjk-dash-scroll"><div class="jjk-dash-grid">'+(cards||'<p>'+tr("Sin resultados para esta vista.","No results in this view.")+'</p>')+'</div></div></section>';
}
const dashBatchKeys274=new WeakMap();
function dashBatchKey274(a) {
  const batch=automationUndo.get(a.uuid);
  if(!batch?.length) return "";
  if(!dashBatchKeys274.has(batch)) dashBatchKeys274.set(batch,foundry.utils.randomID());
  return dashBatchKeys274.get(batch);
}
const dashBusy274=new Set();
async function dashXP274(actor) {
  const before=actor.system.details.xp?.value;
  if (!game.user.isGM || actor.type!=="character" || !Number.isSafeInteger(before)) return;
  const raw=await promptField("EXP","<p>"+esc(actor.name)+" · "+before+'</p><label>'+dashText274("Cambio de EXP (+/−)","XP change (+/−)")+
    '<input type="number" name="delta" min="'+(-before)+'" step="1" required></label>',"delta",true);
  const delta=Number(raw);
  if (!delta) return;
  if (await fromUuid(actor.uuid)!==actor || !game.user.isGM || !actor.isOwner || !Number.isSafeInteger(delta) ||
      !Number.isSafeInteger(before+delta) || before+delta<0 || actor.system.details.xp?.value!==before)
    return ui.notifications.warn(dashText274("Revisa la EXP y vuelve a intentarlo.","Check XP and try again."));
  await actor.update({"system.details.xp.value":before+delta});
}
function dashAct274(fn) {
  return async function(_event,el) {
    if (!game.user.isGM) return;
    const {uuid,key}=el.dataset;
    if(!uuid || dashBusy274.has(uuid)) return;
    dashBusy274.add(uuid);
    try {
      const actor=await fromUuid(uuid);
      if (!game.user.isGM || !actor?.isOwner || actor.documentName!=="Actor") return;
      await fn(actor,key);
    } catch(error) {
      reportError("GM dashboard action",error);
      ui.notifications.warn(dashText274("No se pudo completar la acción.","Unable to complete action."));
    } finally { dashBusy274.delete(uuid); renderSoon(this); }
  };
}
async function dashConfirm274(a,action,key) {
  const tr=dashText274;
  const m=["pass","fail"].includes(action) && getCareer(a).missions?.find?.(x=>x?.id===key && x.status==="active");
  const ce=action==="ce" && undoCandidate275(a),bt=action==="bt" && lastBT274(a);
  const label=action==="ce" && ce?.id===key?tr("Deshacer EM","Undo CE")+" · "+ce.label+" · "+ce.after+" → "+ce.before:
    action==="bt" && bt?.id===key?tr("Deshacer BT","Undo BT")+" · "+(bt.reason??bt.delta):
    m && ["pass","fail"].includes(action)?t(action==="pass"?"Mission.Pass":"Mission.Fail")+" · "+m.title:null;
  if(!game.user.isGM || !label || !await confirmDialog(t("Tools.GMTable"),"<p>"+esc(a.name)+" · "+esc(label)+"</p>"))return;
  if(await fromUuid(a.uuid)!==a || !game.user.isGM || !a.isOwner) return;
  if(action==="ce")return undoLastCE(a,key);
  if(action==="bt")return lastBT274(a)?.id===key && undoLastBreakthrough(a);
  return resolveMission(a,key,action);
}
function dashNavigate274(action) {
  return function(_ev,el) {
    if(!game.user.isGM) return;
    if(action==="next") this.page++;
    else if(action==="prev") this.page--;
    else if(action==="scope"){this.pcOnly=!this.pcOnly;this.page=0;}
    else if(action==="tab"){this.section=el.dataset.key;this.page=0;}
    this.resetScroll=action!=="refresh";
    return this.render();
  };
}
function dashGlobal274(fn) {
  return async function() {
    if(!game.user.isGM || this.globalBusy) return;
    this.globalBusy=true;
    try { await fn(); } finally {this.globalBusy=false;renderSoon(this);}
  };
}

function makeGMTableClass() {
  const act=dashAct274;
  return class JJKGMTable extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-gm-table", classes: ["jjk5e-ui", "jjk5e-gm-table-app"],
      window: { title: "JJK 5e", icon: "fas fa-table-list", resizable: true }, position: { width: 930, height: 680 },
      actions: {
        dashTab:dashNavigate274("tab"),dashScope:dashNavigate274("scope"),dashNext:dashNavigate274("next"),
        dashPrev:dashNavigate274("prev"),dashRefresh:dashNavigate274("refresh"),
        dashMission:dashGlobal274(generateMission),dashQueue:dashGlobal274(openVowManager),
        dashGrant:act(openGMGrant),dashCareer:act(openCareer),dashVows:act(openVows),dashDomain:act(openDomainHUD),
        dashSummons:act(openSummons),dashTrain:act(trainRefinement),dashLog:act(openRefinementLog),dashXP:act(dashXP274),
        dashUndoCE:act((a,k)=>dashConfirm274(a,"ce",k)),dashUndoBT:act((a,k)=>dashConfirm274(a,"bt",k)),
        dashUndoItems:act((a,k)=>k && dashBatchKey274(a)===k && undoAutomation(a)),dashPass:act((a,k)=>dashConfirm274(a,"pass",k)),dashFail:act((a,k)=>dashConfirm274(a,"fail",k)),
        hpDown: act((a) => a.update({ "system.attributes.hp.value": Math.max(0, (Number(a.system.attributes.hp.value) || 0) - 1) })),
        hpUp: act((a) => a.update({ "system.attributes.hp.value": Math.min(healthMax262(a.system.attributes.hp), (Number(a.system.attributes.hp.value) || 0) + 1) })),
        ceDown: act((a) => spendCE(a, 1, t("CE.Spent"))), ceUp: act((a) => spendCE(a, -1, t("CE.Regained"))),
        review250: act(openReview250),
        open: act((a) => a.sheet?.render({ force: true }))
      } };
    get title() { return t("Tools.GMTable"); }
    section="roster";
    page=0;
    query="";
    async _renderHTML() { return dashboardHTML274(this); }
    _replaceHTML(result,content) {
      const scroll=content.querySelector(".jjk-dash-scroll")?.scrollTop??0;
      const old=content.querySelector("[data-dash-search]");
      const typing=old && document.activeElement===old;
      const focused=content.contains(document.activeElement)?document.activeElement?.dataset:null;
      const caret=old?.selectionStart;
      content.innerHTML=result;
      const input=content.querySelector("[data-dash-search]");
      input?.addEventListener("input",()=>{
        this.query=input.value;
        this.page=0; this.resetScroll=true;
        renderSoon(this);
      });
      if(typing && input){input.focus({preventScroll:true});input.setSelectionRange(caret,caret);}
      else if(focused?.action) [...content.querySelectorAll("button")].find(b=>b.dataset.action===focused.action &&
        b.dataset.key===focused.key && b.dataset.uuid===focused.uuid)?.focus({preventScroll:true});
      const pane=content.querySelector(".jjk-dash-scroll");
      if(pane && !this.resetScroll) pane.scrollTop=scroll;
      this.resetScroll=false;
    }
  };
}
export async function openGMTable() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  GM_TABLE.app ??= new (makeGMTableClass())();
  return GM_TABLE.app.render({ force: true });
}

/** Sorcerer NPC with its technique (features up to its CR-level), multiattack, breakthroughs and RCT by grade. */
export async function createSorcererBuild() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const data = await techniqueIndex();
  const names = [...new Set((data ?? []).map(({ entry }) => entry.flags?.jjk5e?.technique).filter(Boolean).map(canonicalTechnique))].sort();
  const input = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Tools.SorcererBuild") },
    content: `<label>${t("Mission.Grade")}<select name="grade">${GRADES.map((g) => `<option value="${g}">${esc(gradeLabel(g))}</option>`).join("")}</select></label>
      <label>${t("Technique.Title")}<select name="technique"><option value="">${t("Tools.RandomTechnique")}</option><option value="-">${t("Tools.NoTechnique")}</option>
      ${names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select></label>`,
    ok: { label: t("Mission.Roll"), callback: (e, b) => ({ grade: b.form.elements.grade.value, technique: b.form.elements.technique.value }) } });
  if (!input) return null;
  return buildSorcerer(input.grade, input.technique === "" ? names[Math.floor(Math.random() * names.length)] ?? null : input.technique === "-" ? null : input.technique, data);
}
async function buildSorcerer(grade, technique, index = null) {
  const actor = await createSorcerer(grade);
  if (!actor) return null;
  const cr = Number(actor.system?.details?.cr) || 1;
  const extra = sorcererExtras(grade, cr);
  // The generator's text multiattack is replaced by the structured one.
  const textMulti = actor.items.filter((i) => /^(Multiattack|Ataque múltiple)$/i.test(i.name) && !i.flags?.jjk5e?.multiattack);
  if (textMulti.length) await actor.deleteEmbeddedDocuments("Item", textMulti.map((i) => i.id));
  if (extra.attacks > 1) {
    const weapon = multiattackChoices(actor)[0];
    await setNpcMultiattack(actor, { count: extra.attacks, itemId: weapon?.id ?? "" });
  }
  if (technique) {
    index ??= await techniqueIndex();
    const wanted = (index ?? []).filter(({ entry }) => canonicalTechnique(entry.flags?.jjk5e?.technique) === technique
      && (Number(entry.flags?.jjk5e?.reversal ? entry.flags.jjk5e.reversalLevel ?? entry.flags.jjk5e.level : entry.flags?.jjk5e?.level) || 1) <= extra.techniqueLevel);
    const docs = [];
    for (const { entry, pack } of wanted) { const d = await pack.getDocument(entry._id).catch(() => null); if (d) docs.push(d.toObject()); }
    if (docs.length) await actor.createEmbeddedDocuments("Item", docs);
    await actor.setFlag(MODULE_ID, "technique", technique);
  }
  if (extra.breakthroughs) await addBreakthrough(actor, extra.breakthroughs, t("Tools.SorcererBuild"));
  if (extra.rct) await unlockRCT(actor, t("Tools.SorcererBuild"));
  return actor;
}

/** Roll a multiattack: every attack against the first target's AC (if any), damage for each hit, one summary card. */
export async function rollMultiattack(actor, feature) {
  const m = feature?.flags?.jjk5e?.multiattack;
  if (!actor?.isOwner || !m) return null;
  let item = m.itemId ? actor.items.get(m.itemId) : null;
  if (!item) {
    const choices = multiattackChoices(actor).filter((i) => attackActivity(i));
    if (!choices.length) { ui.notifications.warn(t("Tools.MultiNoAttack")); return null; }
    const id = choices.length === 1 ? choices[0].id : await promptField(t("NpcQuick.Multi"), `<select name="i" style="width:100%">${
      choices.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join("")}</select>`, "i");
    item = actor.items.get(id);
  }
  const act = attackActivity(item);
  if (!act) { ui.notifications.warn(t("Tools.MultiNoAttack")); return null; }
  const target = [...(game.user?.targets ?? [])][0];
  const ac = Number(target?.actor?.system?.attributes?.ac?.value);
  const rolls = [];
  for (let i = 0; i < m.count; i++) {
    const atk = await act.rollAttack?.({}, { configure: false }, { create: false });
    const r = Array.isArray(atk) ? atk[0] : atk;
    if (!r) break;
    const natural = r.dice?.[0]?.results?.find((x) => x.active !== false)?.result;
    const crit = natural === 20 || r.isCritical === true;
    let damage = 0;
    if (crit || !Number.isFinite(ac) || Number(r.total) >= ac) {
      if (natural !== 1) {
        const dmg = await act.rollDamage?.({ isCritical: crit }, { configure: false }, { create: false });
        damage = (Array.isArray(dmg) ? dmg : [dmg]).reduce((s, d) => s + (Number(d?.total) || 0), 0);
      }
    }
    rolls.push({ total: Number(r.total) || 0, natural, damage });
  }
  const res = multiattackResult(rolls, Number.isFinite(ac) ? ac : NaN);
  if (!res.known) res.rows.forEach((row, i) => { row.hit = row.natural !== 1; row.damage = row.hit ? rolls[i].damage : 0; });
  const total = res.rows.reduce((s, r) => s + r.damage, 0);
  const lines = res.rows.map((r, i) => `<li>${i + 1}. ${r.total}${r.crit ? " ★" : ""} — ${r.hit ? `${r.damage}` : t("Tools.Miss")}</li>`).join("");
  await chat(actor, `<p><strong>${esc(feature.name)}</strong> — ${esc(item.name)} ×${m.count}${target ? ` → ${esc(target.name)} (${t("Tools.AC")} ${ac})` : ""}</p>
    <ul class="jjk-multi">${lines}</ul><p>${res.known ? t("Tools.MultiHits", { hits: res.rows.filter((r) => r.hit).length, n: m.count, damage: total })
      : t("Tools.MultiNoTarget", { damage: total })}</p>`);
  return { ...res, damage: total };
}
function attackActivity(item) {
  const acts = item?.system?.activities;
  return [...(acts?.values?.() ?? Object.values(acts ?? {}))].find((a) => a?.type === "attack") ?? null;
}

/** Rules reference: search the rules compendium in the world's language and open the page. */
async function referencePages() {
  const pack = jjkPack("jjk5e-rules") ?? game.packs.get(`${MODULE_ID}.jjk5e-rules`);
  if (!pack) return [];
  const lang = game.i18n?.lang?.startsWith("es") ? "es" : "en";
  const out = [];
  for (const j of await pack.getDocuments()) {
    const jl = j.flags?.jjk5e?.lang;
    if (jl && jl !== lang) continue;
    for (const p of j.pages ?? []) out.push({ name: p.name, text: p.text?.content ?? "", journal: j.name, uuid: p.uuid, page: p });
  }
  return out;
}
export async function openReference(query = null) {
  const pages = await referencePages();
  if (!pages.length) return ui.notifications.warn(t("Tools.ReferenceNone"));
  query ??= await promptField(t("Tools.Reference"), `<p>${t("Tools.ReferenceHint")}</p><input type="search" name="q" style="width:100%" autofocus>`, "q");
  if (!query) return null;
  const hits = searchReference(pages, query).slice(0, 12);
  if (!hits.length) { ui.notifications.info(t("Tools.ReferenceEmpty", { q: query })); return []; }
  const pick = hits.length === 1 ? "0" : await promptField(t("Tools.Reference"), `<p>${t("Tools.ReferenceFound", { n: hits.length, q: esc(query) })}</p>
    <select name="p" size="${Math.min(12, hits.length)}" style="width:100%">${hits.map((h, i) =>
      `<option value="${i}" title="${esc(referenceExcerpt(h.text, query))}">${esc(h.name)} — ${esc(h.journal)}</option>`).join("")}</select>`, "p");
  const hit = hits[Number(pick)];
  if (hit) hit.page?.parent?.sheet?.render({ force: true, pageId: hit.page.id });
  return hits;
}
