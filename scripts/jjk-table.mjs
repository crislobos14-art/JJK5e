/** GM-initiated campaign profile. Never move a world's clock on startup. */
const ID = "jjk5e";
const calendarId = "custom-jjk-tokyo";
const tokyoFormats = {
  short:"M月D日（ddd）", long:"Y年M月D日（dddd）", full:"Y年M月D日（dddd）",
  weekHeader:"Y年M月 第W週", yearHeader:"Y年", yearLabel:"Y年", crossCalendar:"Y年M月D日（dddd） HH:mm"
};
const dates = [
  ["Segundo incidente de Shibuya", { year:2027, month:2, day:3 }],
  ["Inicio de la historia", { year:2027, month:4, day:3 }]
];

export function tokyoCalendar(base) {
  const data = structuredClone(base.toObject?.() ?? base);
  data.id = calendarId;
  data.name = "東京 · Tokio";
  data.metadata = { ...data.metadata, id:calendarId, isCustom:true, author:"JJK5e" };
  data.dateFormats = { time:"HH:mm", ...data.dateFormats, ...tokyoFormats };
  const months = Object.values(data.months.values);
  const days = Object.values(data.days.values);
  const valid=(rows,n)=>rows.length===n && new Set(rows.map(r=>r.ordinal)).size===n &&
    rows.every(r=>Number.isInteger(r.ordinal) && r.ordinal>=1 && r.ordinal<=n);
  if (!valid(months,12) || !valid(days,7)) throw new Error("Calendaria · Gregorian");
  for (const month of months) month.name = month.abbreviation = month.ordinal + "月";
  for (const day of days) {
    day.abbreviation = "日月火水木金土"[day.ordinal - 1];
    day.name = day.abbreviation + "曜日";
  }
  return data;
}

const dateSlots = ["hudDate","miniCalHeader","bigCalHeader","bigCalWeekHeader","bigCalYearHeader","bigCalYearLabel","timekeeperDate","chatTimestamp","noteViewerDate","cinematicDate"];
const idOf = calendar => calendar?.metadata?.id ?? calendar?.id;
// Calendaria's public API returns one-based month/day; older releases may hand back the stored zero-based shape.
const publicDay = (d) => d && d.day==null && d.dayOfMonth!=null ? {...d, month:d.month+1, day:d.dayOfMonth+1} : d;
const sameDay = (a,b) => { a=publicDay(a); return !!a && a.year===b.year && a.month===b.month && a.day===b.day; };

export function tokyoDisplayPatch(formats) {
  if (!formats || typeof formats!=="object") return null;
  let changed=false;
  const next={...formats};
  for (const key of dateSlots) {
    const current=formats[key];
    if (!current && !["hudDate","miniCalHeader","bigCalHeader"].includes(key)) continue;
    if (current?.gm==="calendarDefault" && current?.player==="calendarDefault") continue;
    next[key]={...current,gm:"calendarDefault",player:"calendarDefault"};
    changed=true;
  }
  return changed ? next : null;
}

function japanese(calendar) {
  if (!calendar?.months?.values || !calendar?.days?.values) return false;
  const expected=tokyoCalendar(calendar);
  const original=calendar.toObject?.()??calendar;
  return ["months","days"].every(k=>Object.entries(expected[k].values).every(([id,row])=>
    row.name===original[k].values[id]?.name && row.abbreviation===original[k].values[id]?.abbreviation)) &&
    Object.keys(tokyoFormats).every(k=>expected.dateFormats[k]===original.dateFormats?.[k]);
}

async function restoreDisplay(settings) {
  if (!settings?.settings?.has("calendaria.displayFormats")) return true;
  const current=()=>settings.get("calendaria","displayFormats");
  const patch=tokyoDisplayPatch(current());
  if (patch) await settings.set("calendaria","displayFormats",patch);
  return !tokyoDisplayPatch(current());
}

function noteMatches(note,name,date) {
  const data=note?.flagData;
  return note?.calendarId===calendarId && note.name===name && data?.allDay===true &&
    data.visibility==="secret" && sameDay(data.startDate,date);
}

async function ensureEvents(namespace,state,persist,existing) {
  const {api}=namespace;
  let list;
  const lost=existing && !state.started && !state.month2 && !state.month4;
  if (lost && api.getAllNotes) {
    // Protect the world clock before any write, even if the missing page cannot be restored yet.
    list=await api.getAllNotes()??[];
    if (list.some(note=>note.id && dates.some(([name,date])=>noteMatches(note,name,date)))) {
      state.started=true;
      await persist({...state});
    }
  }
  for (const [name,date] of dates) {
    const key="month"+date.month;
    const id=state[key];
    if (id && !api.getNote) continue;
    const known=id && await api.getNote(id);
    if (known && (!known.calendarId || known.calendarId===calendarId) && (!known.name || known.name===name)) {
      if (!known.flagData || noteMatches(known,name,date)) continue;
      // Calendaria 1.1.3 and newer releases disagree on updateNote's public date shape.
      // Both managers store the displayed year and zero-based month/dayOfMonth.
      const manager=namespace.managers?.NoteManager;
      const noteData={allDay:true,visibility:"secret",
        startDate:{year:date.year,month:date.month-1,dayOfMonth:date.day-1,hour:0,minute:0}};
      const updated=manager?.updateNote ? await manager.updateNote(id,{noteData}) :
        await api.updateNote?.(id,{allDay:true,visibility:"secret",startDate:{...date}});
      if (!updated) return false;
      continue;
    }
    // A settings restore or a dropped response after creation must not duplicate a journal page.
    list??=await api.getAllNotes?.()??[];
    let page=list.find(n=>n.id && noteMatches(n,name,date));
    if (!page) page=await api.createNote?.({name,startDate:{...date},allDay:true,visibility:"secret",
      icon:"fas fa-calendar-day",color:"#b52c48",openSheet:false});
    if (!page?.id) return false;
    state[key]=page.id;
    await persist({...state});
  }
  return true;
}

export async function installTokyo(namespace,state,persist,{repair=false,keepTime=false,settings}={}) {
  const api=namespace?.api;
  if (!api?.getCalendar || !api?.setActiveCalendar) return false;
  if (!state.started && !keepTime && (!api.setDateTime || !api.getCurrentDateTime)) return false;
  const existing=await api.getCalendar(calendarId);
  const manager=namespace.managers?.CalendarManager;
  let refresh=false;
  if (!existing) {
    const base=await api.getCalendar("gregorian");
    if (!base || !manager?.createCustomCalendar) return false;
    const created=await manager.createCustomCalendar(calendarId,tokyoCalendar(base));
    if (!created) return false;
    // Calendaria 1.4.13 and 1.5.0: a taken id makes a second calendar («…-2») instead of nothing. Remove the one just made: it holds no notes yet.
    if (idOf(created) && idOf(created)!==calendarId) {
      await manager.deleteCustomCalendar?.(idOf(created));
      return false;
    }
    refresh=true;
  } else if (existing.months?.values && existing.days?.values && (!state.japaneseFormat || repair || !japanese(existing))) {
    if (!await manager?.updateCustomCalendar?.(calendarId,tokyoCalendar(existing))) return false;
    refresh=true;
  }
  const active=await api.getActiveCalendar?.();
  if (repair || refresh || idOf(active)!==calendarId) {
    // When the display setting is available, change just the date slots and preserve custom clock formats.
    const defaults=!settings?.settings?.has("calendaria.displayFormats");
    if (!await api.setActiveCalendar(calendarId,{useCalendarDefaults:defaults})) return false;
    if (api.getActiveCalendar && idOf(await api.getActiveCalendar())!==calendarId) return false;
    if (refresh) {
      state.japaneseFormat=true;
      await persist({...state});
    }
  }
  if (!await restoreDisplay(settings)) return false;
  if (!await ensureEvents(namespace,state,persist,!!existing)) return false;
  if (!state.started) {
    const date=dates[1][1];
    if (!keepTime) {
      if (await api.setDateTime({...date,hour:0,minute:0,second:0})===false) return false;
      if (!sameDay(await api.getCurrentDateTime(),date)) throw new Error("Calendaria · 2027-04-03");
    }
    state.started=true;
    await persist({...state});
  }
  return true;
}

/** Never switch calendars or move the clock automatically, even if a different campaign shares the module. */
export async function syncTokyoOnReady(namespace,world) {
  if (!world?.user?.isGM || (world.users?.activeGM && world.users.activeGM.id!==world.user.id) ||
    !world.modules?.get("calendaria")?.active || busy) return;
  const settings=world.settings;
  const state={...settings.get(ID,"tokyoNotes")};
  if (!state.started || settings.get(ID,"tokyoSync")===false) return;
  busy=true;
  try {
    if (idOf(await namespace?.api?.getActiveCalendar?.())!==calendarId) return;
    return await installTokyo(namespace,state,value=>settings.set(ID,"tokyoNotes",value),{keepTime:true,settings});
  } finally { busy=false; }
}

let busy = false;
export async function applyTable() {
  if (!game.user.isGM || busy) return;
  busy = true;
  try {
    const on = id => game.modules.get(id)?.active;
    const installed = on("calendaria") && await installTokyo(globalThis.CALENDARIA,
      {...game.settings.get(ID,"tokyoNotes")}, value => game.settings.set(ID,"tokyoNotes",value),{settings:game.settings});
    if (!installed) {
      ui.notifications.warn(game.i18n.localize("JJK5E.Table.CalendarUnavailable"));
      return false;
    }
    const set = async (id,key,value) => {
      if (game.settings.settings.has(id+"."+key) && game.settings.get(id,key) !== value)
        await game.settings.set(id,key,value);
    };
    for (const key of ["autoSpendCE","autoDowned","enableSummoning","transfiguredCreatures","transfigAtZero",
      "calendariaNotes","splatterColors","nativeOverTime","autoExpire"]) await set(ID,key,true);
    await set(ID,"transfigOffer",false);
    const death = game.settings.settings.get("beneos-module.beneos-death-management");
    const beneos = on("beneos-module") && on("tokenmagic") && death?.choices?.all;
    if (beneos) await set("beneos-module","beneos-death-management","all");
    const status = [["Calendaria",installed],["Beneos + Token Magic",beneos],["Splatter",on("splatter")],
      ["BG3 HUD",on("bg3-hud-core") && on("bg3-hud-dnd5e")],["Midi-QOL",on("midi-qol")]];
    ui.notifications.info(status.map(([name,ok]) => name + (ok ? " ✓" : " —")).join(" · "));
  } catch (err) {
    // installTokyo throws when Calendaria refuses the start date; tell the GM instead of an unhandled rejection.
    console.error("jjk5e | Tokyo table", err);
    ui.notifications.warn(game.i18n.localize("JJK5E.Table.CalendarUnavailable"));
    return false;
  } finally { busy = false; }
}

globalThis.Hooks?.once("init", () => {
  game.settings.register(ID,"tokyoSync",{name:"JJK5E.Table.Sync",hint:"JJK5E.Table.SyncHint",scope:"world",config:true,type:Boolean,default:true});
  game.settings.register(ID,"tokyoNotes",{scope:"world",config:false,type:Object,default:{}});
});

globalThis.Hooks?.once("calendaria.ready", async () => {
  try {
    if (await syncTokyoOnReady(globalThis.CALENDARIA,game)===false) ui.notifications.warn(game.i18n.localize("JJK5E.Table.CalendarUnavailable"));
  } catch (error) {
    console.error(ID,error);
    ui.notifications.warn(game.i18n.localize("JJK5E.Table.CalendarUnavailable"));
  }
});

export function tokyoDateLabel(date) {
  if (!date || ![date.year,date.month,date.day].every(Number.isInteger)) return "";
  const d=new Date(Date.UTC(date.year,date.month-1,date.day));
  if (d.getUTCFullYear()!==date.year || d.getUTCMonth()!==date.month-1 || d.getUTCDate()!==date.day) return "";
  return date.year+"年"+date.month+"月"+date.day+"日（"+"日月火水木金土"[d.getUTCDay()]+"曜日）";
}
const local=key=>game.i18n.localize("JJK5E.Table."+key);
export async function showTokyoSetup() {
  if (!game.user.isGM || busy) return;
  const namespace=globalThis.CALENDARIA;
  if (!game.modules.get("calendaria")?.active || !namespace?.api?.getCalendar) {
    ui.notifications.warn(local("CalendarUnavailable")); return false;
  }
  busy=true;
  try {
    const state={...game.settings.get(ID,"tokyoNotes")};
    const active=await namespace.api.getActiveCalendar?.();
    const tokyo=idOf(active)===calendarId;
    const label=tokyo && tokyoDateLabel(await namespace.api.getCurrentDateTime?.());
    const buttons=[];
    if (!state.started) buttons.push({action:"start",label:local("Start"),icon:"fas fa-calendar-check"});
    buttons.push({action:"keep",label:local("Keep"),icon:"fas fa-clock",default:true},
      {action:"cancel",label:game.i18n.localize("Cancel")});
    const rows=dates.map(([,date],i)=>'<li><time lang="ja">'+tokyoDateLabel(date)+'</time><span>'+local(i?"Story":"Incident")+'</span></li>').join("");
    const content='<section class="jjk-tokyo-preview"><h3 lang="ja">東京 · '+(label||"2027年")+'</h3>'+
      '<p>'+local(tokyo?"Active":"Activate")+'</p><ol>'+rows+'</ol><p><i class="fas fa-lock"></i> '+
      local("Private")+'</p><p>'+local(state.started?"Preserve":"First")+'</p></section>';
    const action=await foundry.applications.api.DialogV2.wait({classes:["jjk5e-ui","jjk5e-dialog"],
      window:{resizable:true,title:local("Tokyo")},position:{width:560},rejectClose:false,content,buttons});
    if (action!=="keep" && action!=="start") return false;
    const latest={...game.settings.get(ID,"tokyoNotes")};
    const ok=await installTokyo(namespace,latest,value=>game.settings.set(ID,"tokyoNotes",value),
      {repair:true,keepTime:action==="keep",settings:game.settings});
    if (!ok) { ui.notifications.warn(local("CalendarUnavailable")); return false; }
    const now=tokyoDateLabel(await namespace.api.getCurrentDateTime?.());
    ui.notifications.info(local("Tokyo")+" ✓ "+now);
    return true;
  } catch (error) {
    console.error(ID,error);
    ui.notifications.error(local("CalendarUnavailable"));
    return false;
  } finally { busy=false; }
}

globalThis.Hooks?.once("init", () => {
  if (!game.settings.registerMenu || !globalThis.foundry?.applications?.api?.ApplicationV2) return;
  class TokyoSetup extends foundry.applications.api.ApplicationV2 {
    async render() { return showTokyoSetup(); }
  }
  game.settings.registerMenu(ID,"tokyoCalendar",{ name:"JJK5E.Table.Tokyo",label:"JJK5E.Table.Tokyo",
    icon:"fas fa-calendar-days",type:TokyoSetup,restricted:true });
});
