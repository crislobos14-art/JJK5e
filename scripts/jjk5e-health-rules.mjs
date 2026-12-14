/** Health track helpers (pure; moved out of jjk5e.js). */

/** True when this applyDamage call heals or grants temporary hit points. */
/** Prefer the prepared dnd5e cap, including zero. Older actors carry tempmax separately. */
export function healthMax262(hp) {
  const prepared=hp?.effectiveMax;
  if (prepared!=null && prepared!=="" && Number.isFinite(Number(prepared))) return Math.max(0,Number(prepared));
  return Math.max(0,(Number(hp?.max)||0)+(Number(hp?.tempmax)||0));
}

export function healthChange253(actor,updates) {
  const before=actor?.system?.attributes?.hp??{};
  const read=k=>{
    const value=Math.max(0,Number(before[k])||0);
    const key="system.attributes.hp."+k;
    const raw=Object.hasOwn(updates??{},key)?updates[key]:updates?.system?.attributes?.hp?.[k];
    const next=raw===undefined || !Number.isFinite(Number(raw))?value:Math.max(0,Number(raw));
    return next-value;
  };
  const hp=read("value"),temp=read("temp");
  return {hp,temp,loss:{hp:Math.max(0,-hp),temp:Math.max(0,-temp)}};
}

export function writeHealth253(updates,field,value) {
  const key="system.attributes.hp."+field;
  const nested=updates.system?.attributes?.hp;
  if (value===undefined) {
    delete updates[key];
    if(nested) delete nested[field];
  } else {
    if (!nested || Object.hasOwn(updates,key)) updates[key]=value;
    if (nested) nested[field]=value;
  }
}
