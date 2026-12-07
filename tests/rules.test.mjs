// Pruebas del motor de reglas: Herneval debe dar los mismos valores que su hoja.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildIndex, derive, cantripDice } from "../app/rules.js";

const load = async p => JSON.parse(await readFile(new URL("../" + p, import.meta.url), "utf8"));
const srd = Object.fromEntries(await Promise.all(["classes", "spells", "species", "backgrounds", "feats", "weapons", "armor", "items"]
  .map(async k => [k, await load(`data/srd-5.2/${k}.json`)])));
const herneval = await load("characters/herneval.json");
const idx = buildIndex(srd, herneval.custom);
const d = derive(herneval, idx);

test("modificadores y competencia", () => {
  assert.deepEqual(d.mods, { str: 1, dex: 2, con: 1, int: 2, wis: 1, cha: 0 });
  assert.equal(d.pb, 2);
});
test("salvaciones de mago (INT y WIS)", () => {
  assert.equal(d.saves.int.value, 4); assert.equal(d.saves.wis.value, 3);
  assert.equal(d.saves.str.value, 1); assert.equal(d.saves.cha.prof, false);
});
test("HP, AC, iniciativa y velocidad de elfo de los bosques", () => {
  assert.equal(d.hpMax, 7); assert.equal(d.ac, 12); assert.equal(d.initiative, 2); assert.equal(d.speed, 35);
});
test("lanzamiento de conjuros", () => {
  assert.equal(d.casting.dc, 12); assert.equal(d.casting.attack, 4);
  assert.deepEqual(d.casting.slots.slice(0, 2), [2, 0]); assert.equal(d.casting.prepared, 4); assert.equal(d.casting.cantrips, 3);
});
test("trucos incluyen Druidcraft del linaje y Blade Ward propio", () => {
  assert.ok(d.spells.cantrips.includes("druidcraft")); assert.ok(idx.spells["blade-ward"].custom);
});
test("habilidades competentes", () => {
  assert.equal(d.skills.investigation.value, 4); assert.equal(d.skills.religion.value, 4);
  assert.equal(d.skills.medicine.value, 3); assert.equal(d.skills.insight.value, 3);
  assert.equal(d.skills.arcana.value, 2); assert.equal(d.passive.perception, 11);
});
test("ajustes manuales de la hoja tienen prioridad", () => {
  assert.equal(d.skills.perception.value, 3); assert.equal(d.skills.perception.calc, 1); assert.ok(d.skills.perception.overridden);
  assert.equal(d.skills.nature.value, 3); assert.equal(d.skills.survival.value, 3); assert.equal(d.skills.stealth.value, 2);
});
test("ataques: bastón, golpe sin armas y Rayo de fuego", () => {
  const by = Object.fromEntries(d.attacks.map(a => [a.id, a]));
  assert.equal(by.quarterstaff.bonus, 3); assert.equal(by.quarterstaff.damage.dice, "1d6"); assert.equal(by.quarterstaff.damage.mod, 1);
  assert.equal(by.unarmed.bonus, 3); assert.equal(by.unarmed.damage.flat, 2);
  assert.equal(by["fire-bolt"].bonus, 4); assert.equal(by["fire-bolt"].damage.dice, "1d10");
});
test("escalado de trucos por nivel", () => {
  assert.equal(cantripDice("1d10", 4), "1d10"); assert.equal(cantripDice("1d10", 5), "2d10"); assert.equal(cantripDice("1d10", 17), "4d10");
});
test("un guerrero de nivel 3 con cota de malla", () => {
  const f = derive({ level: 3, class: "fighter", species: { id: "human" }, abilities: { base: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 } },
    proficiencies: { skills: ["athletics", "perception"] }, equipment: { armor: "chain-mail", shield: true, weapons: [{ id: "longsword" }] } }, idx);
  assert.equal(f.hpMax, 10 + 2 + 2 * (6 + 2)); assert.equal(f.ac, 16 + 2); assert.equal(f.casting, null);
  assert.equal(f.attacks.find(a => a.id === "longsword").bonus, 5);
});
