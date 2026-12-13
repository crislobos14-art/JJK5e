/** GM-initiated campaign profile. Never move a world's clock on startup. */
const ID = "jjk5e";
const calendarId = "custom-jjk-tokyo";
const dates = [
  ["Segundo incidente de Shibuya", { year:2027, month:2, day:3 }],
  ["Inicio de la historia", { year:2027, month:4, day:3 }]
];

export function tokyoCalendar(base) {
  const data = structuredClone(base.toObject?.() ?? base);
  data.id = calendarId;
  data.name = "東京 · Tokio";
  data.metadata = { ...data.metadata, id:calendarId, isCustom:true, author:"JJK5e" };
  const months = Object.values(data.months.values);
  const days = Object.values(data.days.values);
  if (months.length !== 12 || days.length !== 7) throw new Error("Calendaria · Gregorian");
  for (const month of months) month.name = month.abbreviation = month.ordinal + "月";
  for (const day of days) {
    day.abbreviation = "日月火水木金土"[day.ordinal - 1];
    day.name = day.abbreviation + "曜日";
  }
  return data;
}

export async function installTokyo(namespace, state, persist) {
  const api = namespace?.api;
  const needed = ["getCalendar","setActiveCalendar"];
  if (dates.some(([,date]) => !state["month"+date.month])) needed.push("createNote");
  if (!state.started) needed.push("setDateTime","getCurrentDateTime");
  if (needed.some(key => typeof api?.[key] !== "function")) return false;
  if (!await api.getCalendar(calendarId)) {
    const base = await api.getCalendar("gregorian");
    const manager = namespace.managers?.CalendarManager;
    if (!base || !manager?.createCustomCalendar) return false;
    if (!await manager.createCustomCalendar(calendarId, tokyoCalendar(base))) return false;
  }
  const active = await api.getActiveCalendar?.();
  if ((active?.metadata?.id ?? active?.id) !== calendarId && !await api.setActiveCalendar(calendarId)) return false;
  for (const [name, startDate] of dates) {
    const key = "month" + startDate.month;
    if (state[key]) continue;
    const note = await api.createNote({ name, startDate:{...startDate}, allDay:true, visibility:"secret",
      icon:"fas fa-calendar-day", color:"#b52c48", openSheet:false });
    if (!note?.id) throw new Error("Calendaria · " + name);
    state[key] = note.id;
    await persist({...state});
  }
  if (!state.started) {
    const date = dates[1][1];
    if (await api.setDateTime({...date, hour:0, minute:0, second:0}) === false) return false;
    const now = await api.getCurrentDateTime();
    if (!now || Object.keys(date).some(key => date[key] !== now[key])) throw new Error("Calendaria · 2027-04-03");
    state.started = true;
    await persist({...state});
  }
  return true;
}

let busy = false;
export async function applyTable() {
  if (!game.user.isGM || busy) return;
  busy = true;
  try {
    const on = id => game.modules.get(id)?.active;
    const installed = on("calendaria") && await installTokyo(globalThis.CALENDARIA,
      {...game.settings.get(ID,"tokyoNotes")}, value => game.settings.set(ID,"tokyoNotes",value));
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
  } finally { busy = false; }
}

globalThis.Hooks?.once("init", () => {
  game.settings.register(ID,"tokyoNotes",{scope:"world",config:false,type:Object,default:{}});
});
