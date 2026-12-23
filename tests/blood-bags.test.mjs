// 3.34: each Blood Bag with its date, its five days out of the fridge and what is spent first (jjk5e-blood-bags.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BAG_LIFE, warmth, bagLeft, bagSpoiled, bagsTotal, drainBags, readBags, fillBag, chillBag, dateBag, hundredDollars, isBag } from "../scripts/jjk5e-blood-bags.mjs";

const DAY = 86400, bag = (hp, at, extra = {}) => ({ hp, at, warm: 0, since: at, fridge: false, made: "rest", ...extra });

test("a bag lasts five days out of the fridge, and the fridge stops the count", () => {
  let b = bag(3, 0);
  assert.equal(bagLeft(b, 2 * DAY), 3 * DAY); assert.equal(bagSpoiled(b, BAG_LIFE - 1), false); assert.equal(bagSpoiled(b, BAG_LIFE), true);
  b = chillBag(b, true, 2 * DAY); assert.equal(warmth(b, 90 * DAY), 2 * DAY);
  b = chillBag(b, false, 90 * DAY); assert.equal(bagLeft(b, 92 * DAY), DAY); assert.equal(bagSpoiled(b, 93 * DAY), true);
});

test("blood kept before 3.34 stays, with no invented date, until the GM starts its days", () => {
  const { bags, spoiled } = readBags(undefined, 7, 400 * DAY);
  assert.deepEqual([bagsTotal(bags), spoiled.length, bags.old.at], [7, 0, null]);
  assert.equal(bagLeft(bags.old, 900 * DAY), null);
  assert.equal(bagLeft(dateBag(bags.old, 900 * DAY), 901 * DAY), 4 * DAY);
});

test("what spoils first is spent first, production before every bag, and a short store pays nothing", () => {
  const bags = { late: bag(3, 3 * DAY), soon: bag(3, 0), made: bag(10, 0, { made: "production", since: null }), old: bag(4, null, { since: null }) };
  assert.deepEqual(Object.fromEntries(Object.entries(drainBags(bags, 12, 4 * DAY)).map(([k, b]) => [k, b.hp])), { late: 3, soon: 1, old: 4 });
  assert.equal(drainBags(bags, 21, 4 * DAY), null);
  assert.equal(bags.made.hp, 10, "the originals do not change");
});

test("the old counter still rules: lowering it takes blood, raising it adds an undated bag, spoiled bags go", () => {
  const stored = { a: bag(3, 0), b: bag(3, 4 * DAY), p: bag(10, 0, { made: "production", since: null }) };
  assert.deepEqual(Object.fromEntries(Object.entries(readBags(stored, 4, DAY).bags).map(([k, b]) => [k, b.hp])), { a: 1, b: 3, p: 10 });
  assert.equal(readBags(stored, 8, DAY).bags.old.hp, 2);
  const late = readBags(stored, 6, 6 * DAY); assert.deepEqual([Object.keys(late.bags), late.spoiled.map((x) => x.id)], [["b", "p"], ["a"]]);
});

test("one more bag needs room and holds at most the proficiency bonus", () => {
  const one = fillBag({}, "x", 9, { room: 1, most: 3, now: 5 });
  assert.equal(one.x.hp, 3); assert.equal(fillBag(one, "y", 2, { room: 1, most: 3, now: 5 }), null); assert.equal(fillBag({}, "y", 0, { room: 1, most: 3, now: 5 }), null);
  assert.ok(fillBag({ p: bag(10, 0, { made: "production" }) }, "y", 2, { room: 1, most: 3, now: 5 }), "production is not a bag"); assert.equal(isBag(one.x), true);
});

test("$100 comes out of the purse with change, or not at all", () => {
  assert.deepEqual(hundredDollars({ gp: 3 }), { gp: 2 }); assert.deepEqual(hundredDollars({ pp: 1 }), { pp: 0, gp: 9 });
  assert.deepEqual(hundredDollars({ ep: 1, sp: 5, cp: 7 }), { ep: 0, sp: 0, cp: 7 }); assert.equal(hundredDollars({ sp: 9 }), null);
});
