/** Timed inspiration effects. The duration on the actor is authoritative, even if an expiry module hasn't removed it. */
export function liveMindset(actor, key, time, live) {
  const fx=actor?.effects?.find?.(e=>e.flags?.jjk5e?.kind===key+"Mindset" && live(e));
  if (!fx) return null;
  const until=fx.flags.jjk5e.mindset?.until;
  return Number.isFinite(until) && time>=until ? null : fx;
}

export function professionalChanges() {
  return [
    {key:"system.attributes.ac.bonus",mode:2,value:"2"},
    {key:"system.abilities.dex.save.roll.mode",mode:2,value:"1"},
    ...["walk","fly","climb","swim","burrow"].map(key=>({key:"system.attributes.movement.speeds."+key,mode:1,value:"2"}))
  ];
}

export function justAdvantage(attacker, targets, tokens, active) {
  const ids = [...(targets?.documents ?? targets ?? [])].map(t=>(t.actor ?? t.document?.actor)?.uuid);
  if (!attacker?.uuid || !ids.length || ids.some(id=>!id)) return false;
  const marked = actor => {
    const villains=active(actor,"just")?.flags.jjk5e.mindset?.targets;
    return Array.isArray(villains) && ids.every(id=>villains.includes(id));
  };
  if (marked(attacker)) return true;
  const all=Array.from(tokens ?? []);
  const side=all.find(t=>t.actor?.uuid===attacker.uuid)?.disposition;
  return !!side && all.some(t=>t.actor && t.disposition===side && marked(t.actor));
}

export function addRushBonus(config, value, damage=false) {
  if (!Number.isSafeInteger(value) || value<=0 || !config?.rolls?.length) return;
  const field=damage?"jjkRushDamage":"jjkRushAttack";
  if (config[field]) return;
  const roll=damage ? config.rolls.find(r=>!["healing","temphp"].includes(r.options?.type)) : config.rolls[0];
  if (!roll) return;
  config[field]=true;
  (roll.parts??=[]).push(String(value));
}

// The same exact shortfall is used by Reserved and Careful. The original d20 remains visible in chat.
export function ensureCheckSucceeds(roll,config,label,terms) {
  const dc=Number(roll.options?.target ?? config?.target);
  if (!Number.isFinite(dc) || !Number.isFinite(roll.total) || roll.total>=dc ||
    !terms?.OperatorTerm || !terms?.NumericTerm || typeof roll._evaluateTotal!=="function") return false;
  roll.terms.push(new terms.OperatorTerm({operator:"+"}),new terms.NumericTerm({number:dc-roll.total,options:{flavor:label}}));
  roll._total=roll._evaluateTotal();
  return true;
}

export function useTen(roll) {
  const die=roll?.d20;
  const results=die?.results?.filter(r=>r.active!==false&&!r.discarded&&!r.rerolled);
  if (die?.faces!==20 || results?.length!==1 || typeof roll._evaluateTotal!=="function") return false;
  const result=results[0];
  if (result.result===10) return false;
  result.active=false;
  result.discarded=true;
  die.results.push({active:true,result:10});
  roll._total=roll._evaluateTotal();
  return true;
}

export function rushDamageTargets(entries) {
  const ids=new Set();
  for (const row of entries ?? []) {
    const id=row.actorUuid ?? row.targetUuid;
    if (id && (Number(row.oldHP)>Number(row.newHP) || Number(row.oldTempHP)>Number(row.newTempHP))) ids.add(id);
  }
  return ids;
}
