// Exercise the actual module in Chromium with the D&D5e inventory and choice markup.
const path = require("node:path");
const assert = require("node:assert/strict");
module.exports = async browser => {
  const page = await browser.newPage({ viewport: { width: 1030, height: 662 } });
  const origin = "https://jjk.test";
  await page.route("**/*", route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
    if (!/^\/scripts\/[a-z0-9-]+\.mjs$/i.test(pathname)) return route.abort();
    return route.fulfill({ path: path.join(__dirname, "../..", pathname), contentType: "text/javascript" });
  });
  await page.goto(origin);
  await page.addStyleTag({ content: "* { box-sizing:border-box } body { margin:0 } .window-content { padding: 10px; display:flex; flex-direction:column } .item-name { display:flex; align-items:center; gap:8px }" });
  for (const file of require("../../module.json").styles) await page.addStyleTag({ path: path.resolve(__dirname, "../..", file) });
  const docs = require("../../data/jjk5e-techniques.json").documents.filter(i => i.flags?.jjk5e?.technique);
  const counts = await page.evaluate(async documents => {
    globalThis.Hooks = { once() {}, on() {} };
    globalThis.game = { i18n: { lang: "es" }, user: { id: "p1" }, users: [], combat: null, time: { worldTime: 0 },
      settings: { get: () => ({}) }, modules: { get: () => ({ api: {} }) } };
    let opened = 0;
    globalThis.foundry = { utils: { hasProperty: () => false }, applications: { api: {
      ApplicationV2: class { render() { opened++; } }
    } } };
    const tt = await import("/scripts/jjk-technique-trackers.mjs");
    const names = new Set(documents.map(i => i.flags.jjk5e.technique));
    const problems = new Set();
    let targets = 0, folds = 0, blocked = 0, transitions = 0;
    let rows = 0, selectors = 0, clicks = 0;
    for (const tech of names) {
      const items = documents.filter(i => i.flags.jjk5e.technique === tech && !i.flags.jjk5e.reversal);
      const actor = { id: "actor", isOwner: true, items, effects: [], getFlag: (_, k) => k === "technique" ? tech : undefined,
        system: { details: { level: 20 }, attributes: { prof: 6, hp: { max: 200 } } } };
      items.get = id => items.find(i => i.id === id);
      for (const item of items) {
        item.id = item._id;
        item.actor = actor;
        item.system.activities = new Map(Object.entries(item.system.activities ?? {}).map(([id, a]) => [id, { ...a, id }]));
      }
      if (!items.length || !tt.trackerWindowBody(actor, "panel").includes("jjk-tt-panel")) throw Error("Missing table: " + tech);
      for (const item of items) {
        const key = tech + " / " + item.name;
        document.body.innerHTML = '<li data-item-id="' + item.id + '"><div class="item-name" role="button"><span class="name"></span></div></li>';
        const host = document.querySelector(".item-name");
        host.style.width = "140px";
        host.querySelector(".name").textContent = item.name;
        const before = opened;
        let bubbled = false;
        document.querySelector(".item-name").onclick = () => { bubbled = true; };
        tt.addTechniqueTableButtons({ actor }, document.body);
        tt.addTechniqueTableButtons({ actor }, document.body);
        const buttons = document.querySelectorAll(".jjk-open-tech-table");
        if (buttons.length !== 1) throw Error("Missing or duplicate table button: " + key);
        if (host.scrollWidth > host.clientWidth + 1 || buttons[0].offsetWidth < 20) problems.add("row: " + key);
        if (item.name === "Blood Techniques") {
          globalThis.checkKeyboard = () => {
            if (opened !== before + 1 || bubbled) throw Error("Opening table activated the item");
          };
          globalThis.mountRow = () => {
            document.body.replaceChildren(host);
            bubbled = false;
            opened = before;
          };
        }
        buttons[0].click();
        if (opened !== before + 1 || bubbled) throw Error("Table button triggered item or failed: " + key);
        actor.isOwner = false;
        tt.addTechniqueTableButtons({ actor }, document.body);
        if (host.querySelector(".jjk-open-tech-table")) throw Error("Lost permission: " + key);
        actor.isOwner = true;
        tt.addTechniqueTableButtons({ actor }, document.body);
        rows++;
        if (!item.system.activities.size) continue;
        document.body.innerHTML = '<div class="activity-choice"><header><menu></menu></header><section class="window-content"><menu></menu></section></div>';
        const root = document.querySelector(".activity-choice");
        const ids = [...item.system.activities.keys()];
        for (const id of [...ids, "extra"]) {
          const li = document.createElement("li");
          li.innerHTML = '<button data-action="choose" data-activity-id="' + id + '">' + id + '<span class="uses">12 / 12</span></button>';
          root.querySelector(".window-content menu").append(li);
        }
        const clean = root.cloneNode(true);
        const fired = [];
        root.onclick = e => {
          const choice = e.target.closest("[data-action=choose]");
          if (choice) fired.push(choice.dataset.activityId);
        };
        tt.renderTechniqueChoice({ item }, root);
        tt.renderTechniqueChoice({ item }, root);
        if (fired.length || root.querySelectorAll(".jjk-activity-table").length !== 1 ||
            !root.querySelector('menu [data-activity-id="extra"]')) throw Error("Selector missing or changed on render: " + key);
        const choices = [...root.querySelectorAll('.jjk-activity-table [data-action="choose"]:enabled')];
        const disabled = [...root.querySelectorAll(".jjk-activity-table button[data-activity-id]:disabled")];
        for (const b of disabled) {
          b.click();
          if (fired.length || b.dataset.action || root.querySelector('button[data-activity-id="' + b.dataset.activityId + '"]:enabled')) throw Error("Blocked option reactivated: " + key);
          blocked++;
        }
        const shown = [...choices, ...disabled].map(b => b.dataset.activityId);
        if (choices.length) {
          const activity = item.system.activities.get(choices[0].dataset.activityId);
          activity.canUse = false;
          choices[0].click();
          delete activity.canUse;
          actor.isOwner = false;
          choices[0].click();
          actor.isOwner = true;
          const read = actor.getFlag;
          actor.getFlag = () => "Changed";
          choices[0].click();
          actor.getFlag = read;
          if (fired.length) throw Error("Stale selection: " + key);
        }
        const checkState = (id, off) => {
          const dialog = clean.cloneNode(true);
          tt.renderTechniqueChoice({ item }, dialog);
          const buttons = dialog.querySelectorAll('[data-activity-id="' + id + '"]');
          if (buttons.length !== 1 || buttons[0].disabled !== off) throw Error("Incorrect state: " + key + " / " + id);
          transitions++;
        };
        if (ids.includes("XqirC5HlyduiZnUJ")) {
          const read = actor.getFlag;
          actor.getFlag = (n,k) => k === "pachinkoEvent" ? {key:"transport", die: 8} : read(n,k);
          checkState("XqirC5HlyduiZnUJ", true);
          actor.getFlag = read;
          checkState("XqirC5HlyduiZnUJ", false);
        }
        if (ids.includes("7Q6eriB8SlAkXxjM")) {
          const held = items.find(i => /Store and Release/i.test(i.name));
          const uses = held.system.uses;
          held.system.uses = {max: 3, spent: 3};
          checkState("7Q6eriB8SlAkXxjM", true);
          held.system.uses.spent = 2;
          checkState("7Q6eriB8SlAkXxjM", false);
          held.system.uses = uses;
        }
        if (ids.some(id => !shown.includes(id)) || shown.some(id => !ids.includes(id))) throw Error("Wrong activities: " + key);
        if (item.name === "Blood Techniques") {
          globalThis.mountSelector = () => {
            document.body.replaceChildren(root);
            root.querySelector(".jjk-activity-table").style.zoom = "1";
            fired.length = 0;
            return ids[0];
          };
          globalThis.selections = fired;
        }
        const wc = root.querySelector(".window-content");
        const table = root.querySelector(".jjk-activity-table");
        for (const summary of table.querySelectorAll("details > summary")) {
          const details = summary.parentElement, old = details.open;
          summary.click();
          if (details.open === old || fired.pop() !== undefined) throw Error("Fold selected activity: " + key);
          details.open = true;
          folds++;
        }
        for (const [width, zoom] of [[280,1.6], [360,1], [480,1.3], [650,0.8]]) {
          root.style.width = width + "px";
          table.style.zoom = zoom;
          const label = key + " at " + width + " / " + zoom;
          if (wc.scrollWidth > wc.clientWidth + 1) problems.add("overflow: " + label);
          for (const button of choices) {
            button.scrollIntoView({block:"center", behavior:"instant"});
            const box = button.getBoundingClientRect();
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            if (!button.contains(hit)) problems.add("obscured: " + label);
            if (button.scrollHeight > button.clientHeight + 2 || button.scrollWidth > button.clientWidth + 2) problems.add("clipped: " + label);
            targets++;
          }
        }
        for (const button of choices) {
          button.click();
          if (fired.length !== 1 || fired.pop() !== button.dataset.activityId) throw Error("Wrong click: " + key);
          clicks++;
        }
        selectors++;
      }
    }
    return { techniques: names.size, rows, selectors, clicks, targets, folds, blocked, transitions, failures: problems.size, examples: [...problems].slice(0, 10) };
  }, docs);
  console.log("Technique selector", counts);
  assert.equal(counts.techniques, 81);
  assert.ok(counts.transitions >= 4);
  await page.setViewportSize({width: 320, height: 440});
  await page.evaluate(() => mountRow());
  await page.locator(".jjk-open-tech-table").press("Enter");
  await page.evaluate(() => checkKeyboard());
  const id = await page.evaluate(() => mountSelector());
  const action = page.locator('[data-activity-id="' + id + '"]').first();
  const search=page.locator(".jjk-choice-tools input");
  await search.fill("zzz-no-match");
  assert.equal(await page.locator(".jjk-choice-tools option").count(),1);
  await search.fill("");
  await search.press("Enter");
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset?.activityId != null),true);
  const star=page.locator(".jjk-choice-tools button[aria-pressed]");
  await star.click();
  assert.equal(await star.getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator('.jjk-choice-tools optgroup[label="Favoritos"] option').count(),1);
  await star.click();
  assert.equal(await star.getAttribute("aria-pressed"),"false");
  assert.deepEqual(await page.evaluate(()=>selections),[]);
  await action.press("Space");
  await action.dblclick({timeout: 3000});
  assert.deepEqual(await page.evaluate(() => selections), [id, id]);
  await page.evaluate(async()=>{
    const tt=await import("/scripts/jjk-technique-trackers.mjs");
    const actor={uuid:"Actor.reopen",items:[],effects:[],system:{details:{level:11}},isOwner:true,getFlag:(_,k)=>k==="technique"?"Dark and Light":undefined};
    const item={id:"copy",name:"Test",actor,flags:{jjk5e:{copied:{uses:2,max:3},technique:"Blood Manipulation"}},system:{activities:new Map([["a",{name:"First",id:"a"}]])}};
    actor.items.push(item);
    actor.items.get=id=>id===item.id?item:null;
    let live=0;
    const Native=window.ResizeObserver;
    try {
      window.ResizeObserver=class { observe(){live++;} disconnect(){live--;} };
      for(let i=0;i<100;i++){
        const app=new EventTarget();
        const root=app.element=document.createElement("section");
        root.innerHTML='<menu><li><button data-action="choose" data-activity-id="a">First</button></li></menu>';
        app.item=item;
        tt.renderTechniqueChoice(app,root);
        if (!root.querySelector(".jjk-choice-tools output")?.textContent.includes("2/3")) throw Error("Lost copy count");
        app.dispatchEvent(new Event("close"));
      }
      if (live!==0) throw Error("Resize observers retained after close: "+live);
    } finally { window.ResizeObserver=Native; }
  });
  await page.setViewportSize({ width: 1030, height: 662 });
  await page.evaluate(async () => {
    Hooks.once = (event, fn) => { if (event === "ready") fn(); };
    await import("/scripts/fluid-windows.mjs");
    const element = document.querySelector(".activity-choice");
    element.classList.add("application");
    const app = { element, position: { left: 340, top: 180, width: 650, height: 400 },
      setPosition(next) { this.position = next; Object.assign(element.style, {
        position: "fixed", left: next.left + "px", top: next.top + "px", width: next.width + "px", height: next.height + "px"
      }); } };
    app.setPosition(app.position);
    foundry.applications.instances = new Map([["choice", app]]);
  });
  await page.setViewportSize({ width: 320, height: 440 });
  await page.waitForFunction(() => {
    const box = document.querySelector(".activity-choice").getBoundingClientRect();
    return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  }, null, { timeout: 3000 });
  assert.equal(counts.failures, 0);
  await page.close();
};
