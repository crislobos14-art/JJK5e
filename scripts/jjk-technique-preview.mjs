// Deterministic, read-only previews. Never evaluate JS or roll dice during a render.
const functions = new Map(Object.entries({ min:Math.min, max:Math.max, ceil:Math.ceil, floor:Math.floor, round:Math.round, abs:Math.abs }));
function scalar(raw) {
  const tokens=raw.match(/[a-z]+|\d+(?:\.\d+)?|[^\s]/gi) ?? [];
  if (tokens.length>180) return null;
  let pos=0;
  function atom() {
    const token=tokens[pos++];
    if (token==="-" || token==="+") return (token==="-"?-1:1)*atom();
    if (/^\d/.test(token)) return Number(token);
    const fn=functions.get(token);
    if (fn && tokens[pos++]==="(") {
      const args=[sum()];
      while (tokens[pos]===",") { pos++; args.push(sum()); }
      if (tokens[pos++]===")") return fn(...args);
    } else if (token==="(") {
      const value=sum();
      if (tokens[pos++]===")") return value;
    }
    return NaN;
  }
  function product() {
    let n=atom();
    while (tokens[pos]==="*" || tokens[pos]==="/") n=tokens[pos++]==="*"?n*atom():n/atom();
    return n;
  }
  function sum() {
    let n=product();
    while (tokens[pos]==="+" || tokens[pos]==="-") n=tokens[pos++]==="+"?n+product():n-product();
    return n;
  }
  const n=sum();
  return pos===tokens.length && Number.isFinite(n) ? n : null;
}
export function previewFormula(value,steps,data={}) {
  if (value==null || value==="") return "";
  const raw=String(value);
  if (raw.length>1024) return raw;
  const text=raw.replace(/@([\w.]+)/g,(token,path)=>{
    if (path==="scaling.increase") return String(steps);
    if (path==="scaling" || path==="scaling.value") return String(steps+1);
    const n=path.split(".").reduce((o,k)=>o && Object.hasOwn(o,k)?o[k]:undefined,data);
    return Number.isFinite(n)?String(n):token;
  });
  const dice=text.match(/^(.+?)d(\d+)(.*)$/i);
  if (!dice) return String(scalar(text)??text);
  const n=scalar(dice[1]);
  if (n==null || n<0 || !Number.isInteger(n)) return text;
  const tail=dice[3].trim();
  const bonus=scalar(tail);
  return n+"d"+dice[2]+(!tail || bonus===0?"":bonus==null?" "+tail:bonus>0?" + "+bonus:" - "+Math.abs(bonus));
}
function combine(base,extra,times) {
  if (!times || !extra || extra==="0") return base;
  if (!base) base="0";
  if (Number.isFinite(+base) && Number.isFinite(+extra)) return String(+base+times*Number(extra));
  const dice=base.match(/^(\d+)d(\d+)(.*)$/), more=extra.match(/^(\d+)d(\d+)$/);
  if (dice && more && dice[2]===more[2]) return (+dice[1]+times*Number(more[1]))+"d"+dice[2]+dice[3];
  return base+" + "+(times===1?extra:times+" × ("+extra+")");
}
function partText(p,steps,calc,tier,laser) {
  const scale=p.scaling??{};
  const extra=scale.mode && scale.mode!=="whole" ? 0 : steps;
  const bonus=calc(p.bonus);
  if (p.custom?.enabled) return combine(calc(p.custom.formula),calc(scale.formula),extra);
  const faces=tier?.[2]??p.denomination;
  const count=Number(tier?.[1]??p.number);
  let base=faces && Number.isFinite(count) ? (count+extra*(laser??Number(scale.number??0)))+"d"+faces : "";
  if (bonus && bonus!=="0") base=base?base+(Number(bonus)<0?" - "+Math.abs(Number(bonus)):" + "+bonus):bonus;
  return combine(base,calc(scale.formula),extra);
}
// Quantities follow selected steps, before CE discounts. A manual choice stays explicit.
const units={
  oZYzniqWJTsImkZe:["clones","clones"], "7fVfPBag8w7h4hda":["objects","objetos"],
  "3Z7NwylVtsjnbOEp":["volcanoes","volcanes"], fF1W1iUfbBN0i5bR:["insects","insectos"],
  "7d2VFbEUkGc1ICIn":["fangs","colmillos"], U2P7BTV8Ey6KHkeh:["wolves","lobos"],
  "8vWFnEg9QnfiwtPh":["extra turns","turnos extra"], GXrlPFNMcRUpwl4V:["extra fists","puños extra"],
  cVKrpaZ3MezN66DU:["rounds","asaltos"], JhTld6NhLQKLlaBT:["stars","estrellas"],
  gC0eBQ0A4zsYoz5F:["hours","horas"], xX0DRqjTwBBubzWs:["doves","palomas"],
  "2q42DDn3IAl5Gug3":["5 ft cubes","cubos de 5 pies"],h3d4d8d2PL0h3abv:["convergence","convergencia"]
};
function special(id,n,L,level) {
  if (units[id]) return n+" "+L(...units[id]);
  const sizes=L(["Tiny","Small","Medium","Large","Huge","Gargantuan"],["Diminuto","Pequeño","Mediano","Grande","Enorme","Gargantuesco"]);
  switch (id) {
    case "UNgkJB1hNYCx1HyF": case "suUDV5DHvN6DKUim": {
      const r=n-1+(id==="suUDV5DHvN6DKUim"?5:0);
      if (!r) return L("No reinforcements","Sin refuerzos");
      return r+L(" reinforcements · options: +"," refuerzos · opciones +")+10*r+L(" HP, +"," PV, +")+Math.floor(r/2)+L(" AC, +"," CA, +")+Math.floor(r/3)+L(" min / resist "," min / reducir ")+r+L(" / size +"," / tamaño +")+5*Math.floor(r/2)+" ft";
    }
    case "BYmBLfm5BYDJi6wX": return L("Extra properties or ft +","Propiedades extra o pies +")+(n-1);
    case "UDfkfCSGbLDQ98xX": return L("Stun HP limit +","Límite de PV para aturdir +")+25*(n-1);
    case "X11WN98Wg3kWsTP8": return ({1:L("Eel","Anguila"),2:L("Piranhas","Pirañas"),4:L("Serpent","Serpiente"),6:L("Killer whale","Orca"),12:L("Sperm whale","Cachalote")})[n]??L("Select a combination for ","Elige una combinación por ")+n+L(" CE"," EM");
    case "iekatqZz8ODvkP4j": return n+L(" stone cubes"," cubos de piedra");
    case "jTp8GXWnG9RHFgGl": return L("Physical painting · ","Pintura física · ")+n+" h · "+(level>=11?1200:level>=6?600:level>=3?120:30)+" ft";
    case "gFS3FTelaA2euILe": return sizes[[1,2,3,4,6,10].indexOf(n)]??L("Check size cost","Revisa el costo por tamaño");
    case "Jf6kX6ukS0BzcayA": return n+L(" willing targets"," objetivos voluntarios");
    case "yn7JrUsDc5H8JdGr": return L("Information × ","Datos × ")+n;
    case "mhfBeFLgedquCkLf": return L("Enter the form’s HP · 2 × CR or level, cost ","Introduce los PV de la forma · 2 × VD o nivel, costo ")+(n+1);
    case "I1SyCWcDjCAYCYdl": return L("Chaos Bolt · extra spell levels +","Chaos Bolt · niveles extra +")+n+L(" (max level 9)"," (nivel máximo 9)");
    case "XwmFtNdk688spebl": return sizes[Math.min(5,n+1)];
    case "iDDMRSZhS7reJKiU": case "AnnihilateAction": return L("CR ","VD ")+(2*n-1)+"–"+2*n;
    case "Ax6kkdh9ljdOKEzP": return n===1?L("Hand or foot","Mano o pie"):n===3?L("Arm or leg","Brazo o pierna"):L("Check body part cost","Revisa el costo de la extremidad");
    case "BbMsDIlRoSMylz1C": return L("Slow · ","Ralentización · ")+n+L(" turns"," turnos");
    case "vEcHzLX4wvXVsrEe": return n+L(" properties · special costs 3"," propiedades · especial cuesta 3");
    case "3drv7wD2oocnfAsX": return "+"+5*n+L(" psychic damage"," de daño psíquico");
    case "JwvU7XUNyvApOkhe": case "QdXYPPF95EqhZQSF": return 10*n+" ft";
    case "FbMipC8WWqQSgfdW": return 10*n+" gal";
    case "G0keUGeOLwqn2zt8": return "+"+5*n+"%";
    case "y0xkFff9ta46MTeq": return "+"+(n-1)+" Fate";
    case "y5TidkWt2wHekPJS": return "−"+6*n+" s";
    case "dcQm0JQlx7Bps7r8": return "+"+n+"d8";
    case "DlGq5vWai6I7V0Dw": return "+"+n+L(" AC"," CA");
    case "chqpgCFu0whYbncy": return "+"+n+L(" AC / saves"," CA / salvaciones");
    case "fGNq4PZAPtSUfT4N": return L("Damage tiers +","Categorías de daño +")+Math.floor(n/2);
    case "QAL2FXDt3LBc2P1d": return "+"+10*n+" ft";
    case "QpQH07Xh1euY8cqp": return "+"+10*n+" ft · +2 "+L("AC","CA");
    case "tgeBW16oNUq6SVid": return n>1?"+"+2*(n-1)+"d10":"";
    case "cuxPRyAQGDEgB5Up": return "+"+n+L(" mass · +"," masa · +")+n+L(" unarmed damage"," daño sin armas");
    case "MBFVtqxWvJil5f3W": return "−"+n+L(" mass"," masa")+" · +"+10*n+" ft";
    case "3OANy2KyMvwhz2io": return L("Options · +","Opciones · +")+5*n+L(" damage / "," daño / ")+n+L(" temp CE"," EM temporal");
    case "hyuZ1bsrWzieYdoK": return "−"+n+L(" CE on failure"," EM al fallar");
    case "oDmto0UToZTftTUX": return L("Grade ","Grado ")+({3:4,4:3,6:2,10:1}[2+n]??L("unavailable","no disponible"));
    case "QcgNIk4rbHwUWGOy": return n<=4?L("Grade ","Grado ")+(5-n):L("Check Special Grade consequences","Revisa las consecuencias del grado especial");
    case "hNJjLKYxQtIoCxkj": return L("Choose profiles in the summon dialog","Elige perfiles en el diálogo de invocación");
    case "Yvnov7vqStqVLRed": return L("CR or level ","VD o nivel ")+2*(n-1)+"–"+(2*n-1);
    default: return "";
  }
}
// Discrete costs are not a linear slider. Return extra steps, never the discounted cost.
export function adjacentStep(id,current,direction,cap=null) {
  const choices={
    gFS3FTelaA2euILe:[0,1,2,3,5,9],
    oDmto0UToZTftTUX:[0,1,3,7],
    Ax6kkdh9ljdOKEzP:[0,2],
    XwmFtNdk688spebl:[0,1,2,3]
  }[id];
  const step=choices ? (direction>0 ? choices.find(n=>n>current) : choices.findLast(n=>n<current)) : current+direction;
  return step==null || step<0 || (cap!=null && step>cap) ? current : step;
}
export function areaSize(a,steps,ctx={}) {
  const id=a.id??a._id;
  const flags=a.item?.flags?.jjk5e??ctx.flags??{};
  const rule=flags.radiusPerStep?.[id];
  const template=a.target?.template;
  const size=id==="OM31HL66a1JtFZY2" ? 20+5*steps : rule ? typeof rule==="object" ? Number(rule.base??0)+steps*Number(rule.per) : Number(rule)*(1+steps) : template?.size;
  const n=previewFormula(size,steps,ctx.data);
  if (!rule && n>0 && template?.units==="ft" && ["radius","sphere","cylinder"].includes(template.type) && ctx.distance) return ctx.distance(+n);
  return n;
}
export function areaLabel(a,text,ctx) {
  if (!["DoKKYxnV31QiXUSk","OtKbgunrTjifi2uE"].includes(a.id??a._id)) return text;
  const n=areaSize(a,0,ctx);
  return +n>0 ? text.replace(/\d+(?=-ft| pies| ft)/,String(n)) : text;
}
export function previewStats(a,steps=0,range="",ctx={}) {
  const data=ctx.data??{}, flags=a.item?.flags?.jjk5e??ctx.flags??{}, id=a.id??a._id;
  let roll=data;
  const calc=value=>{
    if (roll===data && String(value).includes("@mod") && !Number.isFinite(data.mod)) {
      try { roll={...data,mod:a.getRollData?.()?.mod}; } catch { roll={...data}; }
    }
    return previewFormula(value,steps,roll);
  };
  const level=ctx.level??data.details?.level;
  const tier=flags.dmgScale?.[id]?.filter?.(r=>r[0]<=level).sort((x,y)=>y[0]-x[0])[0]?.[1]?.match(/^(\d+)d(\d+)$/);
  const laser=flags.laserLightScaling && flags.ceSteps?.[id] && level ? Number(level>=6)+Number(level>=11)+Number(level>=18) : null;
  const parts=Array.from(a.damage?.parts??[],(p,i)=>partText(p,steps,calc,i?null:tier,i?null:laser));
  const L=(en,es)=>globalThis.game?.i18n?.lang?.startsWith("es")?es:en;
  if (ctx.damage) for (let i=0;i<parts.length;i++) if (parts[i]) parts[i]=ctx.damage(parts[i]);
  if (id==="Ax6kkdh9ljdOKEzP" && steps>0) parts.length=0;
  if (a.healing && id!=="mhfBeFLgedquCkLf") {
    const hp=partText(a.healing,steps,calc);
    if (hp) parts.push((Array.from(a.healing.types??[]).includes("temphp")?L("Temp HP ","PV temporales "):L("Healing ","Curación "))+hp);
  }
  if (a.roll?.formula) parts.push(calc(a.roll.formula));
  const result=[parts.filter(Boolean).join(" + ")];
  const template=a.target?.template;
  const measure=(value,unit,reduce)=> {
    const number=calc(value);
    if (!number) return "";
    const effective=reduce && unit==="ft" && +number>0 && ctx.distance?ctx.distance(+number):number;
    return [effective,unit].filter(Boolean).join(" ");
  };
  const ft=range?.match?.(/^(.*) ft$/);
  const reach=ft ? measure(ft[1],"ft",true) : range || measure(a.range?.value,a.range?.units,true);
  if (reach) result.push(reach);
  const size=areaSize(a,steps,ctx);
  if (size) {
    const area=measure(size,template?.units,false);
    const type=template?.type;
    const labels={radius:"radio",cone:"cono",cube:"cubo",sphere:"esfera",cylinder:"cilindro",line:"línea"};
    result.push([ctx.localize && type ? L(type,labels[type]??type) : type,area].filter(Boolean).join(" "));
    if (template?.height) result.push(L("Height ","Altura ")+measure(template.height,template.units,false));
  }
  const targets=calc(a.target?.affects?.count);
  if (targets && targets!=="1") result.push(L("Targets ","Objetivos ")+targets);
  if (a.duration?.value) {
    const value=calc(a.duration.value), unit=a.duration.units;
    const reduced=+value>0 && ctx.duration?.(+value,unit);
    result.push([reduced?.value??value,reduced?.units??unit].filter(Boolean).join(" "));
  }
  const per=Number(flags.dcSteps?.[id]??0);
  const dc=Number(a.save?.dc?.value || calc(a.save?.dc?.formula));
  const run=id==="2k2T3rPBNDGM0Tcw" && flags.technique==="Cursed Speech";
  const increase=run ? Math.max(0,steps-Math.max(0,(ctx.targets??0)-1)) : per*steps;
  const base=run ? data.jjk?.cedc : dc;
  if (base>0 || increase) result.push(L("DC ","CD ")+(base>0?base+increase:"+"+increase));
  if (flags.trackerUse?.[id]?.op==="unit" && level) result.push(L("Construct HP ","PV del constructo ")+level*Math.max(1,Number(flags.ceCosts?.[id]??0)+Number(flags.ceSteps?.[id]??0)*steps));
  if (flags.ceSteps?.[id]) {
    const effect=special(id,steps+1,L,level);
    if (effect) result.push(effect);
    const nominal=Number(flags.ceCosts?.[id]??0)+steps*Number(flags.ceSteps[id]);
    if (!ctx.hideBase && Number.isFinite(nominal)) result.push(L("Base CE ","EM base ")+nominal);
  }
  return result.filter(Boolean).join(" · ");
}
