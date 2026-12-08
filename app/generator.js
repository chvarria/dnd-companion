// Generador de personajes (nivel 1, reglas 2024). Sin interfaz: recibe un borrador
// y el índice de contenido, y devuelve opciones, validaciones y el JSON del personaje.
import { ABILITIES, SKILLS, derive, mod } from "./rules.js";

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
export const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUDGET = 27;

/** Reparto sugerido del arreglo estándar por clase (Player's Handbook 2024). */
export const SUGGESTED = {
  barbarian: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  bard: { str: 8, dex: 14, con: 12, int: 13, wis: 10, cha: 15 },
  cleric: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
  druid: { str: 8, dex: 12, con: 14, int: 13, wis: 15, cha: 10 },
  fighter: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
  monk: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 },
  paladin: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  ranger: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
  rogue: { str: 12, dex: 15, con: 13, int: 14, wis: 10, cha: 8 },
  sorcerer: { str: 10, dex: 13, con: 14, int: 8, wis: 12, cha: 15 },
  warlock: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  wizard: { str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 }
};

/** Opciones de especie que cambian la hoja. */
export const SPECIES_CHOICES = {
  elf: { lineage: ["drow", "high-elf", "wood-elf"], keenSenses: ["insight", "perception", "survival"] },
  human: { skillful: Object.keys(SKILLS) }
};

export const STEPS = [
  { id: "class", t: "Clase" }, { id: "background", t: "Trasfondo" }, { id: "species", t: "Especie" },
  { id: "abilities", t: "Puntuaciones" }, { id: "skills", t: "Habilidades" }, { id: "equipment", t: "Equipo" },
  { id: "spells", t: "Conjuros" }, { id: "details", t: "Detalles" }, { id: "review", t: "Revisión" }
];

export function newDraft() {
  return {
    class: null, background: null, species: null,
    lineage: null, keenSenses: null, skillful: null,
    bonusMode: "2-1", bonus: { plus2: null, plus1: null, triple: [] },
    method: "standard", scores: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
    skills: [], classEquip: "A", bgEquip: "A",
    cantrips: [], spells: [],
    name: "", alignment: "", languages: "Común", personality: { traits: "", ideal: "", bond: "", flaw: "" }
  };
}

/** Habilidades que la clase deja elegir (el bardo elige 3 de cualquiera). */
export function classSkills(cls) {
  if (!cls) return { choose: 0, from: [] };
  if (!cls.skills?.choose) return { choose: cls.id === "bard" ? 3 : 0, from: Object.keys(SKILLS) };
  return cls.skills;
}

export function spellNeeds(cls) {
  const p = cls?.progression || {};
  const cantrips = p.cantrips?.[0] || 0;
  const prepared = p.prepared?.[0] || 0;
  return { cantrips, spells: cls?.id === "wizard" ? 6 : prepared, prepared, caster: !!cls?.spellAbility && (cantrips + prepared > 0) };
}

export function spellOptions(cls, idx, level) {
  const ids = new Set([...(cls?.spellList || []), ...Object.values(idx.spells).filter(s => s.custom && s.classes?.includes(cls?.id)).map(s => s.id)]);
  return [...ids].map(id => idx.spells[id]).filter(s => s && s.level === level).sort((a, b) => a.name.localeCompare(b.name));
}

/** Bonos del trasfondo (+2/+1 o +1/+1/+1 entre sus tres características). */
export function backgroundBonus(d) {
  const b = Object.fromEntries(ABILITIES.map(a => [a, 0]));
  if (d.bonusMode === "1-1-1") for (const a of d.bonus.triple || []) b[a] += 1;
  else { if (d.bonus.plus2) b[d.bonus.plus2] += 2; if (d.bonus.plus1) b[d.bonus.plus1] += 1; }
  return b;
}

export function pointsSpent(scores) {
  return ABILITIES.reduce((t, a) => t + (POINT_COST[scores[a]] ?? 0), 0);
}

/** Separa un texto de equipo del SRD en armas, armadura, escudo, objetos y oro. */
export function parseEquipment(text = "", idx, es = {}) {
  const out = { weapons: [], armor: null, shield: false, items: [], gp: 0 };
  const clean = text.replace(/\s*\((?:same as above|chosen[^)]*)\)/gi, "").replace(/ of your choice/gi, "").replace(/ chosen for the tool proficiency above/gi, "").replace(/Ar mor/g, "Armor").replace(/Ar rows/g, "Arrows").replace(/Ar cane/g, "Arcane").replace(/\*[^*]*\*/g, "");
  const byName = (list) => Object.fromEntries(Object.values(list).map(x => [x.name.toLowerCase(), x]));
  const W = byName(idx.weapons), A = byName(idx.armor);
  const parts = clean.split(/,\s*(?:and\s+)?|\s+and\s+/).map(s => s.trim()).filter(Boolean);
  for (let p of parts) {
    const gp = p.match(/^(\d+)\s*GP$/i);
    if (gp) { out.gp += +gp[1]; continue; }
    let q = 1;
    const m = p.match(/^(\d+)\s+(.+)$/);
    if (m) { q = +m[1]; p = m[2]; }
    const inner = p.match(/^(.+?)\s*\((.+)\)$/);
    const base = inner ? inner[1] : p;
    const sing = base.replace(/ies$/, "y").replace(/(?<!s)s$/, "");
    const w = W[base.toLowerCase()] || W[sing.toLowerCase()] || (inner && W[inner[2].toLowerCase()]);
    const a = A[base.toLowerCase()];
    if (w) {
      if (!out.weapons.some(x => x.id === w.id)) out.weapons.push({ id: w.id });
      out.items.push(item(inner && !W[base.toLowerCase()] ? p : w.name, q, "Armas y foco", es.weapons?.[w.id], w.id));
      continue;
    }
    if (a) {
      if (a.id === "shield") out.shield = true; else out.armor = a.id;
      out.items.push(item(a.name, q, "Armas y foco", es.armor?.[a.id], a.id));
      continue;
    }
    const cat = /focus|holy symbol|spellbook|book|parchment|calligrap/i.test(p) ? (/focus|holy symbol/i.test(p) ? "Armas y foco" : "Magia y estudio")
      : /pack|clothes|robe|quiver|arrows|kit|tools|crowbar|pouch/i.test(p) ? "Equipo de explorador" : "Botín y otros";
    const esBase = es.gear?.[base] || es.gear?.[sing];
    out.items.push(item(p, q, cat, esBase ? (inner ? `${esBase} (${inner[2]})` : esBase) : null));
  }
  return out;
}
function mergeItems(list) {
  const out = [];
  for (const i of list) { const m = out.find(x => x.id === i.id); if (m) { m.q += i.q; if (m.q > 1) m.stack = true; } else out.push({ ...i }); }
  return out;
}
function item(en, q, cat, esName, id) {
  const slug = (id || en).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { id: slug, n: esName || en, en, q, cat, d: "", ...(q > 1 ? { stack: true } : {}) };
}

/** Errores de cada paso; un paso sin errores está completo. */
export function validate(d, idx) {
  const cls = idx.classes[d.class], bg = idx.backgrounds[d.background], sp = idx.species[d.species];
  const e = Object.fromEntries(STEPS.map(s => [s.id, []]));
  if (!cls) e.class.push("Elige una clase");
  if (!bg) e.background.push("Elige un trasfondo");
  else if (d.bonusMode === "1-1-1") { if ((d.bonus.triple || []).length !== 3) e.background.push("Reparte +1 en sus tres características"); }
  else if (!d.bonus.plus2 || !d.bonus.plus1 || d.bonus.plus2 === d.bonus.plus1) e.background.push("Elige dónde va el +2 y dónde el +1");
  if (!sp) e.species.push("Elige una especie");
  if (d.species === "elf") { if (!d.lineage) e.species.push("Elige un linaje élfico"); if (!d.keenSenses) e.species.push("Elige la habilidad de Sentidos agudos"); }
  if (d.species === "human" && !d.skillful) e.species.push("Elige la habilidad de Hábil");
  const sc = d.scores;
  if (ABILITIES.some(a => !Number.isFinite(sc[a]))) e.abilities.push("Asigna las seis puntuaciones");
  else if (d.method === "standard") {
    const used = ABILITIES.map(a => sc[a]).sort((x, y) => y - x);
    if (used.join() !== STANDARD_ARRAY.join()) e.abilities.push("Usa cada valor del arreglo una sola vez");
  } else if (d.method === "points") {
    if (ABILITIES.some(a => sc[a] < 8 || sc[a] > 15)) e.abilities.push("Con compra por puntos van de 8 a 15");
    if (pointsSpent(sc) > POINT_BUDGET) e.abilities.push(`Te pasaste de ${POINT_BUDGET} puntos`);
  } else if (ABILITIES.some(a => sc[a] < 3 || sc[a] > 18)) e.abilities.push("Las puntuaciones van de 3 a 18");
  const cs = classSkills(cls);
  if (cls && d.skills.length !== cs.choose) e.skills.push(`Elige ${cs.choose} habilidades de clase`);
  const need = spellNeeds(cls);
  if (need.caster) {
    if (d.cantrips.length !== need.cantrips && need.cantrips) e.spells.push(`Elige ${need.cantrips} trucos`);
    if (d.spells.length !== need.spells && need.spells) e.spells.push(`Elige ${need.spells} conjuros de nivel 1`);
  }
  if (!d.name.trim()) e.details.push("Ponle nombre");
  return e;
}

/** Habilidades fijas que ya da el trasfondo o la especie (no cuentan para la clase). */
export function grantedSkills(d, idx) {
  const g = new Set(idx.backgrounds[d.background]?.skills || []);
  if (d.species === "elf" && d.keenSenses) g.add(d.keenSenses);
  if (d.species === "human" && d.skillful) g.add(d.skillful);
  return g;
}

const WEAPON_ES = { "Simple weapons": "Armas sencillas", "Simple and Martial weapons": "Armas sencillas y marciales" };
const ARMOR_ES = { "None": "Ninguna", "Light armor": "Armaduras ligeras", "Light armor and Shields": "Armaduras ligeras y escudos", "Light and Medium armor and Shields": "Armaduras ligeras, medias y escudos", "Light, Medium, and Heavy armor and Shields": "Todas las armaduras y escudos" };

/** Arma el JSON del personaje con el mismo formato que characters/herneval.json. */
export function buildCharacter(d, idx, es = {}, id) {
  const cls = idx.classes[d.class], bg = idx.backgrounds[d.background];
  const need = spellNeeds(cls);
  const cEq = parseEquipment((cls.equipment.find(x => x.key === d.classEquip) || cls.equipment[0]).text, idx, es);
  const bgText = (bg.equipment || "").replace(/\*[^*]*\*/g, "").split(/;\s*or\s*/i);
  const bEq = parseEquipment((d.bgEquip === "B" ? bgText[1] : bgText[0] || "").replace(/^\s*\([AB]\)\s*/, ""), idx, es);
  const weapons = [...cEq.weapons, ...bEq.weapons.filter(w => !cEq.weapons.some(x => x.id === w.id))];
  const versatile = { quarterstaff: "1d8", spear: "1d8", longsword: "1d10", battleaxe: "1d10", warhammer: "1d10", trident: "1d10" };
  for (const w of weapons) if (versatile[w.id]) w.versatile = versatile[w.id];
  const skills = [...new Set([...grantedSkills(d, idx), ...d.skills])];
  const featId = (bg.feat || "").toLowerCase().replace(/\s*\(.*\)$/, "").replace(/[^a-z]+/g, "-");
  const tools = [bg.tool, ...(cls.tools ? [cls.tools] : [])].filter(t => t && !/^choose/i.test(t));
  const char = {
    id: id || "u-" + (d.name || "pj").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 6),
    schema: 1, name: d.name.trim(), portrait: d.portrait || null, emblem: d.portrait ? null : (d.emblem ?? 0), level: 1, class: d.class,
    species: { id: d.species, ...(d.lineage ? { lineage: d.lineage } : {}), choices: { ...(d.keenSenses ? { "keen-senses": d.keenSenses } : {}), ...(d.skillful ? { skillful: d.skillful } : {}) } },
    background: { id: d.background }, alignment: d.alignment || "",
    abilities: { base: { ...d.scores }, bonus: backgroundBonus(d), method: d.method },
    proficiencies: {
      skills, weapons: WEAPON_ES[cls.weapons] || cls.weapons, armor: ARMOR_ES[cls.armor] || cls.armor,
      tools, languages: d.languages.split(/,\s*/).map(s => s.trim()).filter(Boolean)
    },
    spells: need.caster ? { cantrips: [...d.cantrips], book: [...d.spells], prepared: d.spells.slice(0, need.prepared) } : { cantrips: [], book: [], prepared: [] },
    equipment: {
      weapons, armor: cEq.armor || bEq.armor, shield: cEq.shield || bEq.shield,
      coins: { po: cEq.gp + bEq.gp }, items: mergeItems([...cEq.items, ...bEq.items])
    },
    feats: featId ? [featId] : [],
    personality: { ...d.personality },
    created: new Date().toISOString()
  };
  return char;
}

/** Vista previa en vivo: lo que se pueda calcular con el borrador como va. */
export function preview(d, idx) {
  if (!idx.classes[d.class]) return null;
  const scores = Object.fromEntries(ABILITIES.map(a => [a, Number.isFinite(d.scores[a]) ? d.scores[a] : 10]));
  const fake = { ...d, scores, name: d.name || "x", background: d.background || null };
  try {
    const char = idx.backgrounds[fake.background] ? buildCharacter(fake, idx, {}, "preview") :
      { class: d.class, level: 1, abilities: { base: scores }, species: { id: d.species, lineage: d.lineage } };
    return derive(char, idx);
  } catch (e) { return null; }
}

const NAMES = ["Aelar", "Brenna", "Corvin", "Dalia", "Eldrin", "Fenna", "Garrick", "Hollis", "Ilse", "Joren", "Kaela", "Lorien", "Mirela", "Nox", "Orsik", "Perrin", "Quell", "Rhoswen", "Sable", "Tavin", "Ulla", "Varis", "Wren", "Yara", "Zeph"];

/** «Sorpréndeme»: un personaje completo y válido al azar. */
export function randomDraft(idx, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const pickN = (a, n) => { const c = [...a], o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; };
  const d = newDraft();
  d.class = pick(Object.keys(idx.classes).filter(k => SUGGESTED[k]));
  const cls = idx.classes[d.class];
  d.background = pick(Object.keys(idx.backgrounds));
  d.species = pick(Object.keys(idx.species));
  if (d.species === "elf") { d.lineage = pick(SPECIES_CHOICES.elf.lineage); d.keenSenses = pick(SPECIES_CHOICES.elf.keenSenses); }
  d.scores = { ...SUGGESTED[d.class] };
  const bgAb = idx.backgrounds[d.background].abilities;
  const order = [...bgAb].sort((a, b) => d.scores[b] - d.scores[a]);
  d.bonus = { plus2: order[0], plus1: order[1], triple: [] };
  if (d.species === "human") d.skillful = pick(Object.keys(SKILLS).filter(s => !grantedSkills(d, idx).has(s)));
  const g = grantedSkills(d, idx), cs = classSkills(cls);
  d.skills = pickN(cs.from.filter(s => !g.has(s)), cs.choose);
  d.classEquip = "A"; d.bgEquip = "A";
  const need = spellNeeds(cls);
  if (need.caster) {
    d.cantrips = pickN(spellOptions(cls, idx, 0).map(s => s.id), need.cantrips);
    d.spells = pickN(spellOptions(cls, idx, 1).map(s => s.id), need.spells);
  }
  d.name = pick(NAMES);
  d.alignment = pick(["Neutral bueno", "Caótico bueno", "Legal bueno", "Neutral", "Caótico neutral"]);
  return d;
}

export { mod };
