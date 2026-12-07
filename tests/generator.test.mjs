import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildIndex, derive } from "../app/rules.js";
import { buildSheet } from "../app/sheet.js";
import * as G from "../app/generator.js";

const load = async p => JSON.parse(await readFile(new URL("../" + p, import.meta.url), "utf8"));
const srd = Object.fromEntries(await Promise.all(["classes", "spells", "species", "backgrounds", "feats", "weapons", "armor", "items"].map(async k => [k, await load(`data/srd-5.2/${k}.json`)])));
const es = await load("data/i18n/es.json"), shared = await load("data/custom/shared.json");
const idx = buildIndex(srd, shared);
const valid = e => Object.values(e).every(x => !x.length);

test("equipo de todas las clases y trasfondos se entiende", () => {
  for (const c of Object.values(idx.classes)) for (const o of c.equipment) {
    const p = G.parseEquipment(o.text, idx, es);
    assert.ok(p.gp > 0 || p.items.length, `${c.id} ${o.key}`);
  }
  const f = G.parseEquipment(idx.classes.fighter.equipment[0].text, idx, es);
  assert.equal(f.armor, "chain-mail"); assert.deepEqual(f.weapons.map(w => w.id), ["greatsword", "flail", "javelin"]); assert.equal(f.gp, 4);
  assert.equal(f.items.find(i => i.id === "javelin").q, 8);
  const w = G.parseEquipment(idx.classes.wizard.equipment[0].text, idx, es);
  assert.deepEqual(w.weapons.map(x => x.id), ["dagger", "quarterstaff"]); assert.equal(w.gp, 5);
  const cl = G.parseEquipment(idx.classes.cleric.equipment[0].text, idx, es);
  assert.equal(cl.armor, "chain-shirt"); assert.equal(cl.shield, true);
});

test("un mago elfo armado paso a paso", () => {
  const d = G.newDraft();
  assert.equal(valid(G.validate(d, idx)), false);
  Object.assign(d, { class: "wizard", background: "sage", species: "elf", lineage: "wood-elf", keenSenses: "perception",
    scores: { ...G.SUGGESTED.wizard }, bonus: { plus2: "int", plus1: "con", triple: [] }, skills: ["investigation", "medicine"],
    cantrips: ["fire-bolt", "mage-hand", "light"], spells: ["mage-armor", "shield", "magic-missile", "sleep", "detect-magic", "grease"], name: "Prueba" });
  assert.deepEqual(G.validate(d, idx), Object.fromEntries(G.STEPS.map(s => [s.id, []])));
  const ch = G.buildCharacter(d, idx, es);
  const D = derive(ch, idx);
  assert.equal(D.scores.int, 17); assert.equal(D.mods.int, 3); assert.equal(D.hpMax, 6 + 2); assert.equal(D.speed, 35);
  assert.equal(D.casting.dc, 13); assert.equal(D.spells.prepared.length, 4);
  assert.ok(D.skills.arcana.prof && D.skills.perception.prof);
  assert.equal(ch.equipment.coins.po, 5 + 8);
});

test("el bardo elige 3 habilidades de cualquiera y el brujo tiene magia de pacto", () => {
  assert.equal(G.classSkills(idx.classes.bard).choose, 3);
  const D = derive({ class: "warlock", level: 1, abilities: { base: G.SUGGESTED.warlock } }, idx);
  assert.equal(D.casting.slots[0], 1);
});

test("Sorpréndeme siempre da personajes válidos que la hoja puede mostrar", () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const d = G.randomDraft(idx, rnd);
    assert.ok(valid(G.validate(d, idx)), JSON.stringify(G.validate(d, idx)) + d.class);
    const ch = G.buildCharacter(d, idx, es);
    const H = buildSheet(JSON.parse(JSON.stringify(ch)), srd, es, shared);
    assert.ok(H.CH.hpMax > 0 && H.CH.ac >= 10, d.class);
  }
});

test("armas arrojadizas se usan cuerpo a cuerpo con Fuerza", () => {
  const D = derive({ class: "barbarian", level: 1, abilities: { base: G.SUGGESTED.barbarian }, equipment: { weapons: [{ id: "handaxe" }, { id: "greataxe" }] } }, idx);
  const h = D.attacks.find(a => a.id === "handaxe");
  assert.equal(h.ability, "str"); assert.equal(h.bonus, 2 + 2); assert.match(h.range, /arrojada/);
});
