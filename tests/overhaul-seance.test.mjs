// Cursed Technique Overhaul — Seance (V.6 "Seance", "Ritual of Resurrection"; CT Reversals "Possession").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const act = (doc, id) => techs.find((d) => d._id === doc).system.activities[id];

test("Seance, the resurrection ritual and Possession are full-turn actions", () => {
  for (const [doc, id] of [["JAeKHJYaOvVKwaEI", "yn7JrUsDc5H8JdGr"], ["pCVNLTJfW9n5olZi", "PWy7ySyZWFTbBLUl"], ["Ul7y20Csgiq19Dtw", "886Pnz5kN0SnYAWF"]]) {
    const a = act(doc, id);
    assert.equal(a.activation.type, "special", a.name);
    assert.match(a.activation.condition, /^Full-turn/);
  }
});

test("Ritual Dance (Solo Forbidden Zone) is a full-turn action", () => {
  const a = act("uhroQuF4Rbd2kMyx", "3OANy2KyMvwhz2io");
  assert.equal(a.activation.type, "special");
  assert.match(a.activation.condition, /^Full-turn/);
});
