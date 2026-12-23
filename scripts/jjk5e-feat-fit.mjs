/**
 * JJK5e — which feats and reversals fit a character, and what they still ask for.
 * Moved out of jjk5e.js in 3.28 without changes.
 */
import { FEAT_NAMES, MODULE_ID, baseName, ceAbility } from "./jjk5e-base.mjs";
import { attackAbilityExtras, countsAsUnarmed } from "./jjk5e-character-tools.mjs";
import { TECHNIQUE_SLOTS } from "./jjk5e-rules.mjs";

export function featNamesOf(actor) {
  const items = actor.items;
  const key = items?.size ?? 0;
  const hit = FEAT_NAMES.get(actor);
  if (hit && hit.items === items && hit.key === key) return hit.names;
  const names = items.filter((i) => i.type === "feat").map((i) => baseName(i));
  FEAT_NAMES.set(actor, { items, key, names });
  return names;
}

export function featureAttackExtras(activity) {
  const item = activity?.item, actor = activity?.actor ?? item?.actor;
  if (!actor?.items || item?.type !== "weapon" || (activity.attack?.type?.value !== "melee" && !/unarmed/i.test(item.name))) return [];
  const sys = item.system ?? {};
  const properties = [...(sys.properties ?? [])];
  // Fist weapons count as unarmed strikes and as weapons (V.6), so they keep both sets of options.
  const unarmed = countsAsUnarmed({ classification: activity.attack?.type?.classification, baseItem: sys.type?.baseItem, name: item.name, properties });
  const fist = properties.includes("fist");
  const features = featNamesOf(actor);
  return attackAbilityExtras({ unarmed, features, classes: Object.keys(actor.classes ?? {}),
    weapon: unarmed && !fist ? null : { type: sys.type?.value, baseItem: sys.type?.baseItem, properties },
    proficient: Number(sys.prof?.multiplier ?? sys.proficient ?? 0) > 0, ceAbility: actor.type === "character" ? ceAbility(actor) : null });
}

export function readBuilderForm(form) {
  const out = { features: [] };
  for (const el of form?.elements ?? []) {
    if (!el.name) continue;
    const value = el.type === "checkbox" ? el.checked : el.value;
    const m = /^f(\d+)\.(\w+)$/.exec(el.name);
    if (m) (out.features[Number(m[1])] ??= {})[m[2]] = value;
    else out[el.name] = value;
  }
  for (const f of out.features) if (f) f.slot = Number(f.level);
  if (out.earlyDomain) {
    const d = out.features.find((f) => f?.type === "domain" && Number(f.level) === 18);
    if (d) d.level = 3;
  }
  out.features = out.features.filter((f) => f?.name?.trim());
  return out;
}

export function builderDraft(input, fxNames = []) {
  const spec = typeof input === "string" ? JSON.parse(input) : input;
  if (!spec || !Array.isArray(spec.features) || !spec.features.length || spec.features.length > TECHNIQUE_SLOTS.length ||
      typeof spec.name !== "string" || !spec.name.trim() || (spec.schema != null && spec.schema !== 1))
    throw Error("Invalid technique / Técnica inválida");
  const out = {schema:1,name:spec.name.trim(),earlyDomain:spec.earlyDomain===true,fxAs:"",features:[]};
  if (spec.fxAs && !fxNames.includes(spec.fxAs)) throw Error("FX: " + String(spec.fxAs));
  out.fxAs = spec.fxAs || "";
  const seen = new Set(), slots = new Set();
  for (const source of spec.features) {
    const row = {activation:"action",damageType:"force",save:"con",range:30,area:0,ce:source?.type==="domain"?20:1,...source};
    const level = Number(row.level);
    const slot = row?.slot ?? (row?.type==="domain" && out.earlyDomain && level===3 ? 18 : level);
    if (!TECHNIQUE_SLOTS.some(s=>s.level===slot) || slots.has(slot) ||
        level !== (slot===18 && out.earlyDomain && row.type==="domain" ? 3 : slot)) throw Error("Level / Nivel");
    slots.add(slot);
    const f = {slot,level};
    for (const key of ["name","description","type","activation","dice","damageType","scaleMax","save"]) {
      if (typeof (row[key]??"")!=="string") throw Error(key);
      f[key]=(row[key]??"").trim();
    }
    if (!f.name || seen.has(f.name.toLowerCase())) throw Error("Name / Nombre: "+f.name);
    seen.add(f.name.toLowerCase());
    for (const [key,options] of Object.entries({
      type:["attack","save","damage","heal","utility","passive","domain"],
      activation:["action","bonus","reaction","special"],
      damageType:"acid bludgeoning cold fire force lightning necrotic piercing poison psychic radiant slashing thunder".split(" "),
      save:["str","dex","con","int","wis","cha"],scaleMax:["","ce","ce2","prof"]
    })) if (!options.includes(f[key])) throw Error(f.name+" · "+key);
    for (const key of ["ce","range","area"]) {
      if (!/^\d+$/.test(String(row[key])) || !Number.isSafeInteger(Number(row[key]))) throw Error(f.name+" · "+key);
      f[key]=Number(row[key]);
    }
    if (f.dice && !/^(?:[1-9]\d*)?d(?:4|6|8|10|12|20|100)$/i.test(f.dice)) throw Error(f.name+" · 2d8");
    f.perCE=row.perCE===true;
    out.features.push(f);
  }
  return out;
}

export function featLabel301(doc) {
  const origins = doc.flags?.jjk5e?.forTechniques;
  return origins?.length ? doc.name + " · " + origins.join(" / ") : doc.name;
}

export function supplementFeatCategory(doc) {
  if (doc.system?.type?.subtype === "jjkRCT") return "ASI.RCTGroup";
  if (/^creeps\s+(?:and|&)\s+curses\b/i.test(doc.system?.source?.book ?? "")) return "ASI.CyCGroup";
  return null;
}

export const REVERSAL_FEAT = "Cursed Technique Reversal";

export const REVERSAL_FEAT_ID = "jKbTlrSmPH5djCQ4";

export const REVERSAL_QUERY = `${MODULE_ID}.syncReversals`;

export const reversalQueues = new Map();

export const reversalFeatGrants = new Set();

export const choiceDocCache = new Map();
