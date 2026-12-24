/**
 * JJK5e — windows of choices in Sealed Ink (3.48): cards, steppers, a table of options and a line that says at every moment
 * what the choice costs or what is missing. Markup is built by pure functions; askInk opens the window.
 */
const attr = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** One choice as a card. `type`: radio or checkbox; `note` says what it gives; `value` is a short figure on the right. */
export const inkCard = ({ type = "checkbox", name, value, label, note = "", figure = "", checked = false, disabled = false }) =>
  `<label class="jjk-ink-card"><input type="${type}" name="${attr(name)}" value="${attr(value)}"${checked ? " checked" : ""}${disabled ? " disabled" : ""}><span class="jjk-ink-text"><b>${attr(label)}</b>${note ? `<small>${attr(note)}</small>` : ""}</span>${figure ? `<span class="jjk-ink-figure">${attr(figure)}</span>` : ""}</label>`;
/** A group with its title. `max` stops the cards when that many are marked; the title carries the count. */
export const inkGroup = (title, body, { max = 0, key = "", wide = false, when = "" } = {}) =>
  `<fieldset class="jjk-ink-group${wide ? " is-wide" : ""}"${max ? ` data-max="${Number(max)}"` : ""}${key ? ` data-group="${attr(key)}"` : ""}${when ? ` data-when="${attr(when)}"` : ""}><legend>${attr(title)}${max ? ` <output class="jjk-ink-count">0/${Number(max)}</output>` : ""}</legend><div class="jjk-ink-cards">${body}</div></fieldset>`;
export const inkPick = (name, label, rows, chosen = null) => `<label class="jjk-ink-pick"><span>${attr(label)}</span><select name="${attr(name)}">${rows.map(([id, text]) => `<option value="${attr(id)}"${chosen !== null && String(id) === String(chosen) ? " selected" : ""}>${attr(text)}</option>`).join("")}</select></label>`;
/** A number with its two buttons. `base` is what it is added to: the sum is shown beside it. */
export const inkStepper = ({ name, label, value = 0, min = 0, max = 9, base = null, less, more }) =>
  `<div class="jjk-ink-step"><span>${attr(label)}</span><button type="button" data-step="-1" aria-label="${attr(less)}">−</button><input type="number" aria-label="${attr(label)}" name="${attr(name)}" min="${min}" max="${max}" step="1" value="${value}"><button type="button" data-step="1" aria-label="${attr(more)}">+</button>${base === null ? "" : `<output data-base="${Number(base)}">${Number(base) + Number(value)}</output>`}</div>`;
/** Options by rows and states by columns. `rows`: { key, label, note, state }; `states`: [[value, name], …]. */
export const inkTable = (head, states, rows) => `<table class="jjk-ink-options"><thead><tr><th scope="col">${attr(head)}</th>${states.map(([, name]) => `<th scope="col">${attr(name)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) =>
  `<tr><th scope="row"><b>${attr(r.label)}</b>${r.note ? `<small>${attr(r.note)}</small>` : ""}</th>${states.map(([value, name]) => `<td><label><input type="radio" name="${attr(r.key)}" value="${attr(value)}"${Number(r.state) === Number(value) ? " checked" : ""} aria-label="${attr(`${r.label}: ${name}`)}"></label></td>`).join("")}</tr>`).join("")}</tbody></table>`;
/** Two totals side by side; the higher one stands out, and the words say who wins. */
export const inkVersus = ({ mine, theirs, me, other, won, text }) => `<div class="jjk-ink-versus ${won ? "is-won" : "is-lost"}"><span${won ? ' class="is-top"' : ""}><small>${attr(me)}</small><b>${Number(mine)}</b></span><i aria-hidden="true">/</i><span${won ? "" : ' class="is-top"'}><small>${attr(other)}</small><b>${Number(theirs)}</b></span><p>${attr(text)}</p></div>`;

/** Keeps counts, sums and limits right while the form changes. */
export function refreshInk(form) {
  for (const group of form.querySelectorAll(".jjk-ink-group[data-max]")) {
    const max = Number(group.dataset.max), boxes = [...group.querySelectorAll('input[type="checkbox"]')], on = boxes.filter((b) => b.checked).length, count = group.querySelector(".jjk-ink-count");
    if (count) count.textContent = `${on}/${max}`;
    for (const b of boxes) b.disabled = !b.checked && on >= max;
  }
  // «when: "trait=elemental"»: a group that only matters with that choice.
  for (const group of form.querySelectorAll("[data-when]")) { const [name, value] = group.dataset.when.split("="); group.hidden = ![...form.querySelectorAll("input")].some((b) => b.name === name && b.value === value && b.checked); }
  for (const out of form.querySelectorAll(".jjk-ink-step output[data-base]")) out.textContent = String(Number(out.dataset.base) + (Number(out.parentElement.querySelector("input")?.value) || 0));
}
let inkWindows = 0;
/**
 * Opens the window. `check(form)` answers { text, blocked? } for the line at the bottom: while it is blocked, the main
 * button waits and points at that line. `read(form)` gives the answer; closing or cancelling gives null.
 * `risky`: Enter cancels, for what cannot be undone.
 */
export function askInk({ title, content, action, icon = "fas fa-check", cancel, width = 480, check = null, risky = false, read }) {
  let line = null, main = null;
  const lineId = `jjk-ink-line-${++inkWindows}`;
  const update = (form) => {
    refreshInk(form);
    const { text = "", blocked = false } = check?.(form) ?? {};
    if (line && line.textContent !== text) line.textContent = text;
    line?.classList.toggle("is-blocked", blocked);
    if (main) main.disabled = blocked;
  };
  return foundry.applications.api.DialogV2.wait({
    classes: ["jjk5e-ui", "jjk5e-dialog", "jjk-ink-window"], window: { resizable: true, title }, position: { width }, rejectClose: false,
    content: `<div class="jjk-ink-form">${content}${check ? `<p class="jjk-ink-line" id="${lineId}" role="status"></p>` : ""}</div>`,
    render: (event, dialog) => {
      const root = dialog?.element ?? event?.target?.element, form = root?.querySelector?.("form") ?? root;
      if (!form?.querySelector) return;
      line = form.querySelector(".jjk-ink-line");
      main = root.querySelector('button[data-action="apply"]');
      if (line) main?.setAttribute("aria-describedby", lineId);
      form.addEventListener("input", () => update(form));
      form.addEventListener("change", () => update(form));
      for (const b of form.querySelectorAll("[data-step]")) b.addEventListener("click", () => {
        const input = b.parentElement.querySelector("input"), next = Math.min(Number(input.max), Math.max(Number(input.min), (Number(input.value) || 0) + Number(b.dataset.step)));
        if (next !== Number(input.value)) { input.value = String(next); update(form); }
      });
      update(form);
    },
    buttons: [{ action: "cancel", label: cancel, icon: "fas fa-times", default: risky, callback: () => null }, { action: "apply", label: action, icon, default: !risky, callback: (_event, button) => read(button.form) }]
  }).then((answer) => (answer === "cancel" || answer === undefined ? null : answer));
}
