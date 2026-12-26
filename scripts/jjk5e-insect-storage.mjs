/** V6 Insect Storage, and since 3.46 the Shadow Storage of Ten Shadows. The container stays on the summoner, even when the summon ends. */
const INSECT_ITEM_TYPES = new Set(["weapon", "equipment", "consumable", "container", "loot", "tool"]);
const KG_PER_LB = 0.45359237;

export function insectStorageCapacity(score, proficiency) {
  return Number.isFinite(score) && score > 0 && Number.isFinite(proficiency) && proficiency > 0
    ? 2 * score * proficiency : 0;
}

export function insectWeightLb(item) {
  const weight = item.system?.weight;
  const value = typeof weight === "number" ? weight : weight?.value;
  if (!Number.isFinite(value) || value < 0) return Infinity;
  const units = weight?.units ?? "lb";
  const pounds = units === "lb" ? value : units === "kg" ? value / KG_PER_LB : Infinity;
  return pounds * Number(item.system.quantity ?? 1);
}

export function createInsectStorage({ MODULE_ID, hasFeature, isSummoned, isDead, ceAbility, isActiveGM, label, reportError, onSpill,
  containerId = "JjkInsectStorage", flag = "insectStorage", name = ["Insect Storage", "Almacén del ciempiés"], img = `modules/${MODULE_ID}/icons/techniques/centipede-shroud.svg`, properties = ["weightlessContents"],
  capacityOf = (actor) => insectStorageCapacity(Number(actor.system?.abilities?.[ceAbility(actor)]?.value), Number(actor.system?.attributes?.prof)), spills = true,
  blocked = ["Withdraw this item from Insect Storage first.", "Retira este objeto del almacén del ciempiés para usarlo."],
  onHook = (event, fn) => Hooks.on(event, fn) }) {
  const query = `${MODULE_ID}.${flag}`;
  const pending = new Map();
  const isContainer = item => item?.id === containerId && item.type === "container" && item.flags?.[MODULE_ID]?.[flag] === true;
  const containerOf = actor => {
    const item = actor?.items?.get(containerId);
    return isContainer(item) ? item : null;
  };
  const stored = item => item?.system?.container === containerId && !!containerOf(item.actor);
  const freeForStorage = (item, occupied) => INSECT_ITEM_TYPES.has(item.type) && !isContainer(item) &&
    Number(item.system.quantity ?? 1) === 1 && !item.system.equipped && !item.system.attuned &&
    !Object.values(item.system.currency ?? {}).some(amount => Number(amount) > 0) &&
    !occupied.has(item.id) && Number.isFinite(insectWeightLb(item));

  function summary(actor) {
    const capacity = capacityOf(actor);
    const items = actor.items.filter(stored);
    const occupied = new Set(actor.items.map(item => item.system?.container).filter(Boolean));
    return {
      items, capacity, weight: items.reduce((total, item) => total + insectWeightLb(item), 0),
      available: actor.items.filter(item => !stored(item) && freeForStorage(item, occupied)),
      summoned: hasFeature(actor) && !isDead(actor) && isSummoned(actor)
    };
  }

  function electedOwner(actor) {
    return [...(game.users ?? [])]
      .filter(user => user.active && actor.testUserPermission?.(user, "OWNER"))
      .sort((a, b) => a.id.localeCompare(b.id))[0];
  }

  function authority(actor) {
    return game.users?.activeGM ? isActiveGM() : (electedOwner(actor)?.id ?? game.user.id) === game.user.id && actor.isOwner;
  }

  async function transact(actor, operation, id) {
    if (actor.pack || !authority(actor) || !actor.isOwner) return "permission";
    if (pending.has(actor.uuid)) return "busy";
    const task = Promise.resolve().then(async () => {
      let state = summary(actor);
      if (operation === "spill") {
        if (!isDead(actor) || !state.items.length) return "unavailable";
        const updates = state.items.map(item => ({ _id: item.id, "system.container": null }));
        await actor.updateEmbeddedDocuments("Item", updates, { jjk5eInsectStorage: true });
        const spilled = state.items.filter(item => !stored(actor.items.get(item.id)));
        if (spilled.length) await onSpill(actor, spilled);
        return spilled.length === state.items.length ? "ok" : "unavailable";
      }
      if (!state.summoned) return "unavailable";
      const item = actor.items.get(id);
      if (operation === "withdraw") {
        if (!stored(item)) return "item";
        await item.update({ "system.container": null }, { jjk5eInsectStorage: true });
        return !stored(actor.items.get(id)) ? "ok" : "item";
      }
      if (operation !== "deposit" || !state.available.includes(item)) return "item";
      if (!(state.capacity > 0) || state.weight + insectWeightLb(item) > state.capacity + 1e-8) return "capacity";
      if (!containerOf(actor)) {
        if (actor.items.get(containerId)) return "unavailable";
        await actor.createEmbeddedDocuments("Item", [{
          _id: containerId, name: label(...name),
          type: "container", img,
          system: { weight: { value: 0, units: "lb" }, properties, quantity: 1 },
          flags: { [MODULE_ID]: { [flag]: true } }
        }], { keepId: true, jjk5eInsectStorage: true });
        state = summary(actor);
      }
      // A token can be dismissed and inventory can change while the container is being created.
      if (!state.summoned || !containerOf(actor)) return "unavailable";
      if (!state.available.includes(item)) return "item";
      if (!(state.capacity > 0) || state.weight + insectWeightLb(item) > state.capacity + 1e-8) return "capacity";
      await item.update({ "system.container": containerId }, { jjk5eInsectStorage: true });
      return stored(actor.items.get(id)) ? "ok" : "item";
    });
    pending.set(actor.uuid, { task, operation });
    try { return await task; }
    finally { pending.delete(actor.uuid); }
  }

  async function handleQuery(msg, { user } = {}) {
    if (!isActiveGM() || !user?.active || !["deposit", "withdraw"].includes(msg?.operation) ||
        typeof msg.actorUuid !== "string" || typeof msg.id !== "string") return "permission";
    const actor = await fromUuid(msg.actorUuid).catch(() => null);
    if (actor?.documentName !== "Actor" || (!user.isGM && !actor.testUserPermission?.(user, "OWNER"))) return "permission";
    return transact(actor, msg.operation, msg.id);
  }

  async function move(actor, operation, id) {
    if (!actor?.isOwner || !["deposit", "withdraw"].includes(operation)) return "permission";
    if (authority(actor)) return transact(actor, operation, id).catch(error => {
      reportError("insect storage move", error);
      return "unavailable";
    });
    const gm = game.users?.activeGM;
    if (!gm?.query) return "permission";
    // Do not automatically retry requests whose response timed out.
    return gm.query(query, { actorUuid: actor.uuid, operation, id }, { timeout: 30000 }).catch(() => "unavailable");
  }

  const isStorageDestination = (actor, id) => {
    const destination = actor?.items?.get(id);
    return isContainer(destination) || stored(destination);
  };
  const change = (data, path) => data?.[path] ?? foundry.utils.getProperty(data, path);
  function install() {
    if (CONFIG.queries) CONFIG.queries[query] = handleQuery;
    onHook("dnd5e.preUseActivity", activity => {
      if (!stored(activity?.item)) return;
      ui.notifications.warn(label(...blocked));
      return false;
    }, { anyUse: true });
    Hooks.on("preCreateItem", (item, data, options) => {
      if (!options?.jjk5eInsectStorage && isStorageDestination(item.actor, data?.system?.container)) return false;
    });
    Hooks.on("preUpdateItem", (item, data, options) => {
      if (options?.jjk5eInsectStorage) return;
      const changesContainer = Object.hasOwn(data, "system.container") || Object.hasOwn(data.system ?? {}, "container");
      if (isContainer(item) && (changesContainer || ["currency", "weight", "properties"]
        .some(key => change(data, "system." + key) !== undefined))) return false;
      if (changesContainer && (stored(item) || isStorageDestination(item.actor, change(data, "system.container")))) return false;
      if (stored(item) && ["weight", "weight.value", "weight.units", "quantity", "equipped", "attunement", "attuned"]
        .some(key => change(data, "system." + key) !== undefined)) return false;
    });
    Hooks.on("preDeleteItem", item => {
      if (isContainer(item) && item.actor?.items.some(stored)) return false;
    });
    const spill = async subject => {
      const actor = subject.documentName === "Actor" ? subject : subject.parent;
      if (actor?.documentName !== "Actor" || !authority(actor) || !isDead(actor)) return;
      const running = pending.get(actor.uuid);
      if (running?.operation === "spill") return;
      if (running) {
        // Defer until the in-flight move finishes, including its finality checks.
        running.task.finally(() => queueMicrotask(() => spill(actor))).catch(() => null);
      } else if (actor.items.some(stored)) {
        await transact(actor, "spill").catch(error => reportError("insect storage spill", error));
      }
    };
    if (spills) for (const event of ["updateActor", "createActiveEffect", "updateActiveEffect"]) Hooks.on(event, spill);
  }

  return { install, summary, move, handleQuery };
}
