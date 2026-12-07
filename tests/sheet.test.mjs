// La hoja generada para Herneval debe coincidir con la que tenía la app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildSheet } from "../app/sheet.js";

const load = async p => JSON.parse(await readFile(new URL("../" + p, import.meta.url), "utf8"));
const srd = Object.fromEntries(await Promise.all(["classes", "spells", "species", "backgrounds", "feats", "weapons", "armor", "items"]
  .map(async k => [k, await load(`data/srd-5.2/${k}.json`)])));
const es = await load("data/i18n/es.json");
const H = buildSheet(await load("characters/herneval.json"), srd, es, await load("data/custom/shared.json"));

test("características igual que la app", () => {
  assert.deepEqual(H.ABIL.map(a => [a.n, a.ab, a.s, a.m, a.sv, a.p]), [
    ["Fuerza", "STR", 12, 1, 1, false], ["Destreza", "DEX", 14, 2, 2, false], ["Constitución", "CON", 12, 1, 1, false],
    ["Inteligencia", "INT", 15, 2, 4, true], ["Sabiduría", "WIS", 12, 1, 3, true], ["Carisma", "CHA", 11, 0, 0, false]]);
});
test("habilidades con los valores de la hoja", () => {
  const v = Object.fromEntries(H.SKILLS.map(s => [s[0], [s[2], s[3]]]));
  assert.deepEqual(v["Percepción"], [3, 0]); assert.deepEqual(v["Sigilo"], [2, 1]); assert.deepEqual(v["Investigación"], [4, 1]);
  assert.equal(H.SKILLS[0][0], "Acrobacias"); assert.equal(H.SKILLS.find(s => s[0] === "Perspicacia")[4], "Insight");
});
test("conjuros en español con su texto", () => {
  const n = H.SPELLS.map(s => s.n);
  for (const x of ["Rayo de fuego", "Cuchilla protectora", "Remendar", "Druidismo", "Armadura de mago", "Escudo", "Proyectil mágico", "Dormir", "Grasa", "Detectar magia"]) assert.ok(n.includes(x), x);
  const fb = H.SPELLS.find(s => s.id === "fire-bolt");
  assert.equal(fb.time, "Acción"); assert.equal(fb.range, "120 pies"); assert.equal(fb.atk.bonus, 4);
  assert.equal(H.SPELLS.find(s => s.id === "sleep").save, "Sabiduría");
});
test("recuadros de efecto", () => {
  assert.deepEqual(H.FX["fire-bolt"], { v: "1d10", s: "fuego", k: "dmg", res: "ATK +4" });
  assert.equal(H.FX["sleep"].v, "DC 12"); assert.equal(H.FX["mage-armor"].v, "AC 15"); assert.equal(H.FX["magic-missile"].res, "Auto");
});
test("ataques en el orden de la app", () => {
  assert.deepEqual(H.ATTACKS.map(a => [a.n, a.res, a.fx.v]), [
    ["Rayo de fuego", "ATK +4", "1d10"], ["Proyectil mágico", "Auto", "3 × 1d4+1"], ["Bastón", "ATK +3", "1d6+1"], ["Golpe sin armas", "ATK +3", "2"]]);
  assert.deepEqual(H.DMG["quarterstaff-2h"], { n: 1, d: 8, m: 1, t: "contundente", l: "Bastón a dos manos" });
});
test("datos del personaje", () => {
  assert.equal(H.CH.subtitle, "Mago nivel 1, elfo de los bosques");
  assert.equal(H.CH.passive, 11); assert.equal(H.CH.speed, 35); assert.equal(H.CH.dc, 12); assert.equal(H.CH.slots, 2);
  assert.equal(H.LEARN.c.length >= 14, true); assert.equal(H.LEARN[1].find(r => r[1] === "Sleep")[0], "Dormir");
});
test("lista para aprender igual que antes", () => {
  const X = { c: ["Blade Ward", "Friends", "Thunderclap", "Toll the Dead"], 1: ["Witch Bolt", "Tasha’s Hideous Laughter", "Tenser’s Floating Disk"] };
  for (const lv of ["c", "1"]) for (const en of X[lv]) assert.ok(H.LEARN[lv].some(r => r[1] === en), en);
  assert.equal(H.LEARN.c.length, 19); assert.equal(H.LEARN[1].length, 31);
  assert.equal(H.LEARN.c[0][0], "Salpicadura de ácido");
});
