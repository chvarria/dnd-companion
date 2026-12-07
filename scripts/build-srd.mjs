#!/usr/bin/env node
// Genera data/srd-5.2/*.json a partir de los datos abiertos de Open5e (SRD 5.2, CC-BY 4.0).
// Uso: node scripts/build-srd.mjs [ruta-local-a/open5e-api/data/v2/wizards-of-the-coast/srd-2024]
// Sin ruta, descarga los archivos desde GitHub (raw.githubusercontent.com).
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data", "srd-5.2");
const RAW = "https://raw.githubusercontent.com/open5e/open5e-api/main/data/v2/wizards-of-the-coast/srd-2024/";
const local = process.argv[2];

async function load(name) {
  if (local) return JSON.parse(await readFile(join(local, name + ".json"), "utf8"));
  const r = await fetch(RAW + name + ".json");
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
}
const strip = pk => pk.replace(/^srd-2024_/, "");
const ABIL = { strength:"str", dexterity:"dex", constitution:"con", intelligence:"int", wisdom:"wis", charisma:"cha" };
const SKILLS = {
  "acrobatics":"dex","animal handling":"wis","arcana":"int","athletics":"str","deception":"cha","history":"int",
  "insight":"wis","intimidation":"cha","investigation":"int","medicine":"wis","nature":"int","perception":"wis",
  "performance":"cha","persuasion":"cha","religion":"int","sleight of hand":"dex","stealth":"dex","survival":"wis"
};
const skillId = s => s.toLowerCase().replace(/\s+/g, " ").replace("in sight", "insight").trim().replace(/ /g, "-");
const SPELL_ABILITY = { bard:"cha", cleric:"wis", druid:"wis", paladin:"cha", ranger:"wis", sorcerer:"cha", warlock:"cha", wizard:"int" };

function abilitiesIn(text) {
  return Object.entries(ABIL).filter(([n]) => new RegExp("\\b" + n + "\\b", "i").test(text)).map(([, a]) => a);
}
function skillsIn(text) {
  const t = text.toLowerCase().replace(/in sight/g, "insight");
  return Object.keys(SKILLS).filter(s => t.includes(s)).map(s => s.replace(/ /g, "-"));
}
function parseTraitTable(desc) {
  const rows = {};
  for (const line of desc.split("\n")) {
    const m = line.match(/^\|([^|]+)\|(.+)\|\s*$/);
    if (m && m[1].trim() && !/^-+$/.test(m[1].trim())) rows[m[1].trim()] = m[2].trim();
  }
  return rows;
}

const [classes, features, featureItems, spells, species, speciesTraits, backgrounds, bgBenefits, feats, featBenefits, weapons, armor, items] =
  await Promise.all(["CharacterClass","ClassFeature","ClassFeatureItem","Spell","Species","SpeciesTrait","Background","BackgroundBenefit","Feat","FeatBenefit","Weapon","Armor","Item"].map(load));

// ---------- spells
const outSpells = spells.map(({ pk, fields: f }) => ({
  id: strip(pk), name: f.name, level: f.level, school: f.school,
  time: f.casting_time, range: f.range_text || (f.range ? `${f.range} ${f.range_unit || "feet"}` : ""),
  components: { v: !!f.verbal, s: !!f.somatic, m: f.material ? (f.material_specified || true) : false },
  duration: f.duration, concentration: !!f.concentration, ritual: !!f.ritual,
  attack: f.attack_roll || false, save: f.saving_throw_ability ? (ABIL[f.saving_throw_ability.toLowerCase()] || f.saving_throw_ability) : null,
  damage: f.damage_roll || null, damageTypes: f.damage_types || [],
  classes: (f.classes || []).map(strip), desc: f.desc, higher: f.higher_level || ""
})).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

// ---------- classes
const itemsByFeature = {};
for (const { fields: f } of featureItems) (itemsByFeature[f.parent] ||= []).push(f);
const table = (featPk) => {
  const rows = itemsByFeature[featPk] || [];
  if (!rows.some(r => r.column_value != null)) return null;
  const arr = Array(20).fill(0);
  for (const r of rows) arr[r.level - 1] = isNaN(+String(r.column_value).replace("+", "")) ? r.column_value : +String(r.column_value).replace("+", "");
  return arr;
};
const featuresOf = (classPk) => features
  .filter(f => f.fields.parent === classPk)
  .map(({ pk, fields: f }) => {
    const levels = (itemsByFeature[pk] || []).filter(i => i.column_value == null).map(i => i.level).sort((a, b) => a - b);
    return { id: strip(pk), name: f.name, levels, desc: f.desc, table: table(pk) };
  });
const outClasses = classes.filter(c => !c.fields.subclass_of).map(({ pk, fields: f }) => {
  const id = strip(pk), feats = featuresOf(pk);
  const core = feats.find(x => x.id.endsWith("_core-traits"));
  const t = core ? parseTraitTable(core.desc) : {};
  const skillTxt = t["Skill Proficiencies"] || "";
  const nSkills = +(skillTxt.match(/Choose (\d+)/) || [0, 0])[1];
  const eq = (t["Starting Equipment"] || "").replace(/^Choose [^:]+:\s*/, "");
  const options = [...eq.matchAll(/\(([A-Z])\)\s*([^;]+?)(?=;|$|\s*or \()/g)].map(m => ({ key: m[1], text: m[2].replace(/^or\s+/, "").replace(/[;,]\s*$/, "").trim() }));
  const slotFeats = feats.filter(x => /_slots-\d/.test(x.id)).sort((a, b) => a.id.localeCompare(b.id));
  const slots = Array.from({ length: 20 }, (_, lv) => slotFeats.map(s => (s.table ? +s.table[lv] || 0 : 0)));
  const pick = suf => (feats.find(x => x.id.endsWith(suf)) || {}).table || null;
  const subclasses = classes.filter(c => c.fields.subclass_of === pk).map(s => ({
    id: strip(s.pk), name: s.fields.name,
    features: features.filter(f => f.fields.parent === s.pk)
      .map(({ pk: fp, fields: ff }) => ({ id: strip(fp), name: ff.name, levels: (itemsByFeature[fp] || []).map(i => i.level).sort((a, b) => a - b), desc: ff.desc }))
  }));
  return {
    id, name: f.name, hitDie: +String(f.hit_dice).replace(/\D/g, ""), saves: f.saving_throws,
    primary: abilitiesIn(t["Primary Ability"] || ""), caster: f.caster_type.toLowerCase(),
    spellAbility: SPELL_ABILITY[id] || null,
    skills: { choose: nSkills, from: skillsIn(skillTxt.replace(/Choose \d+:/, "")) },
    weapons: t["Weapon Proficiencies"] || "", armor: t["Armor Training"] || "", tools: t["Tool Proficiencies"] || "",
    equipment: options,
    progression: {
      proficiency: pick("_proficiency-bonus") || Array.from({ length: 20 }, (_, i) => 2 + Math.floor(i / 4)),
      cantrips: pick("_cantrips"), prepared: pick("_prepared-spells"),
      slots: slotFeats.length ? slots : null
    },
    features: feats.filter(x => !/_slots-\d|_core-traits$|_proficiency-bonus$|_cantrips$|_prepared-spells$/.test(x.id))
      .map(({ table, ...rest }) => rest).sort((a, b) => (a.levels[0] || 99) - (b.levels[0] || 99)),
    subclasses,
    spellList: outSpells.filter(s => s.classes.includes(id)).map(s => s.id)
  };
});

// ---------- species
const outSpecies = species.filter(s => !s.fields.subspecies_of).map(({ pk, fields: f }) => {
  const traits = speciesTraits.filter(t => t.fields.parent === pk).sort((a, b) => a.fields.order - b.fields.order)
    .map(t => ({ name: t.fields.name, type: t.fields.type, desc: t.fields.desc }));
  const speed = +((traits.find(t => /speed/i.test(t.name)) || {}).desc || "30").match(/\d+/)[0];
  return { id: strip(pk), name: f.name, desc: f.desc, speed, size: (traits.find(t => /size/i.test(t.name)) || {}).desc || "", traits };
});

// ---------- backgrounds
const outBackgrounds = backgrounds.map(({ pk, fields: f }) => {
  const b = Object.fromEntries(bgBenefits.filter(x => x.fields.parent === pk).map(x => [x.fields.type, x.fields.desc]));
  return { id: strip(pk), name: f.name, desc: f.desc, abilities: abilitiesIn(b.ability_score || ""), skills: skillsIn(b.skill_proficiency || ""),
    tool: b.tool_proficiency || "", feat: b.feat || "", equipment: b.equipment || "" };
});

// ---------- feats
const outFeats = feats.map(({ pk, fields: f }) => ({ id: strip(pk), name: f.name, type: f.type, prerequisite: f.prerequisite, desc: f.desc,
  benefits: featBenefits.filter(x => x.fields.parent === pk).map(x => x.fields.desc) }));

// ---------- equipment
const outWeapons = weapons.map(({ pk, fields: f }) => ({ id: strip(pk), name: f.name, damage: f.damage_dice, type: f.damage_type, simple: f.is_simple, range: f.range || null, longRange: f.long_range || null }));
const outArmor = armor.map(({ pk, fields: f }) => ({ id: strip(pk), name: f.name, base: f.ac_base, addDex: f.ac_add_dexmod, dexCap: f.ac_cap_dexmod, stealthDis: f.grants_stealth_disadvantage, str: f.strength_score_required }));
const outItems = items.map(({ pk, fields: f }) => ({ id: strip(pk), name: f.name, category: f.category, cost: f.cost, weight: f.weight, desc: f.desc }));

await mkdir(OUT, { recursive: true });
const files = { classes: outClasses, spells: outSpells, species: outSpecies, backgrounds: outBackgrounds, feats: outFeats, weapons: outWeapons, armor: outArmor, items: outItems };
for (const [n, d] of Object.entries(files)) await writeFile(join(OUT, n + ".json"), JSON.stringify(d) + "\n");
await writeFile(join(OUT, "index.json"), JSON.stringify({
  source: "System Reference Document 5.2 (SRD 5.2) by Wizards of the Coast LLC, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode). Data via Open5e (github.com/open5e/open5e-api).",
  generated: new Date().toISOString().slice(0, 10),
  counts: Object.fromEntries(Object.entries(files).map(([n, d]) => [n, d.length]))
}, null, 1) + "\n");
console.log("Listo:", Object.entries(files).map(([n, d]) => `${n} ${d.length}`).join(" · "));
