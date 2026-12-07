// Motor de reglas D&D 2024: calcula los valores derivados de un personaje
// a partir de sus elecciones y del contenido (SRD 5.2 + contenido propio).
// Módulo ES sin dependencias: lo usan la app y las pruebas (node --test).

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
export const ABBR = { str: "STR", dex: "DEX", con: "CON", int: "INT", wis: "WIS", cha: "CHA" };
export const SKILLS = {
  "acrobatics": "dex", "animal-handling": "wis", "arcana": "int", "athletics": "str", "deception": "cha",
  "history": "int", "insight": "wis", "intimidation": "cha", "investigation": "int", "medicine": "wis",
  "nature": "int", "perception": "wis", "performance": "cha", "persuasion": "cha", "religion": "int",
  "sleight-of-hand": "dex", "stealth": "dex", "survival": "wis"
};
export const LINEAGES = {
  "elf": {
    "drow": { level1: { cantrips: ["dancing-lights"], darkvision: 120 }, spells: { 3: "faerie-fire", 5: "darkness" } },
    "high-elf": { level1: { cantrips: ["prestidigitation"] }, spells: { 3: "detect-magic", 5: "misty-step" } },
    "wood-elf": { level1: { cantrips: ["druidcraft"], speed: 35 }, spells: { 3: "longstrider", 5: "pass-without-trace" } }
  }
};

export const mod = score => Math.floor((score - 10) / 2);
export const sign = n => (n >= 0 ? "+" : "−") + Math.abs(n);

/** Junta el contenido del SRD con el contenido propio (capa 3). El propio gana si repite id. */
export function buildIndex(srd, custom = {}) {
  const by = (list = []) => Object.fromEntries(list.map(x => [x.id, x]));
  const idx = {};
  for (const k of ["classes", "spells", "species", "backgrounds", "feats", "weapons", "armor", "items"]) {
    idx[k] = { ...by(srd[k]), ...by(custom[k]) };
  }
  return idx;
}

/** Cantidad de dados de un truco según el nivel de personaje (5, 11, 17). */
export function cantripDice(dice, level) {
  const m = String(dice || "").match(/^(\d+)d(\d+)(.*)$/);
  if (!m) return dice;
  const steps = level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0;
  return `${+m[1] + steps}d${m[2]}${m[3]}`;
}

export function derive(char, idx) {
  const level = char.level || 1;
  const cls = idx.classes[char.class];
  if (!cls) throw new Error(`Clase desconocida: ${char.class}`);
  const sp = idx.species[char.species?.id] || null;
  const lineage = sp && char.species?.lineage ? (LINEAGES[sp.id] || {})[char.species.lineage] : null;
  const pb = cls.progression?.proficiency?.[level - 1] ?? (2 + Math.floor((level - 1) / 4));

  const scores = Object.fromEntries(ABILITIES.map(a => [a, (char.abilities?.base?.[a] ?? 10) + (char.abilities?.bonus?.[a] ?? 0)]));
  const mods = Object.fromEntries(ABILITIES.map(a => [a, mod(scores[a])]));

  const saveProf = new Set(cls.saves || []);
  const saves = Object.fromEntries(ABILITIES.map(a => {
    const calc = mods[a] + (saveProf.has(a) ? pb : 0), ov = char.overrides?.saves?.[a];
    return [a, { value: ov ?? calc, calc, prof: saveProf.has(a), overridden: ov != null }];
  }));

  const skillProf = new Set(char.proficiencies?.skills || []);
  const expertise = new Set(char.proficiencies?.expertise || []);
  const skills = Object.fromEntries(Object.entries(SKILLS).map(([id, ab]) => {
    const p = skillProf.has(id), e = expertise.has(id);
    const calc = mods[ab] + (e ? pb * 2 : p ? pb : 0);
    const ov = char.overrides?.skills?.[id];
    return [id, { ability: ab, prof: p, expertise: e, value: ov ?? calc, calc, overridden: ov != null }];
  }));

  // Puntos de golpe: máximo del dado a nivel 1, luego promedio fijo (o tiradas guardadas).
  const hd = cls.hitDie;
  let hpMax = hd + mods.con;
  for (let l = 2; l <= level; l++) hpMax += (char.hp?.rolls?.[l] ?? (hd / 2 + 1)) + mods.con;
  hpMax += char.hp?.bonus || 0;

  // Clase de armadura base (sin conjuros activos).
  let ac = 10 + mods.dex, acSource = "Sin armadura";
  const armor = char.equipment?.armor ? idx.armor[char.equipment.armor] : null;
  if (armor) {
    const dex = armor.addDex ? (armor.dexCap != null ? Math.min(mods.dex, armor.dexCap) : mods.dex) : 0;
    ac = armor.base + dex; acSource = armor.name;
  }
  if (char.equipment?.shield) ac += 2;

  const speed = char.species?.speed ?? lineage?.level1?.speed ?? sp?.speed ?? 30;

  // Lanzamiento de conjuros.
  let casting = null;
  if (cls.spellAbility) {
    const ab = char.spellcasting?.ability || cls.spellAbility;
    casting = {
      ability: ab,
      dc: 8 + pb + mods[ab],
      attack: pb + mods[ab],
      slots: cls.progression?.slots?.[level - 1] || (cls.id === "warlock" ? pactSlots(level) : []),
      cantrips: cls.progression?.cantrips?.[level - 1] || 0,
      prepared: cls.progression?.prepared?.[level - 1] || 0
    };
  }

  // Trucos y conjuros conocidos, incluidos los del linaje.
  const lineageCantrips = lineage?.level1?.cantrips || [];
  const lineageSpells = Object.entries(lineage?.spells || {}).filter(([l]) => level >= +l).map(([, s]) => s);
  const spells = {
    cantrips: [...new Set([...(char.spells?.cantrips || []), ...lineageCantrips])],
    book: char.spells?.book || [],
    prepared: char.spells?.prepared || [],
    always: lineageSpells
  };

  // Ataques: armas que lleva, golpe sin armas y trucos de ataque.
  const attacks = [];
  for (const w of char.equipment?.weapons || []) {
    const wd = idx.weapons[w.id] || w;
    const finesse = w.finesse || /dagger|rapier|scimitar|shortsword|whip|dart/i.test(wd.id || "");
    const ranged = RANGED.has(wd.id) || (!!wd.range && !THROWN.has(wd.id) && !idx.weapons[w.id]);
    const ab = ranged ? "dex" : finesse ? (mods.dex > mods.str ? "dex" : "str") : "str";
    const prof = w.proficient ?? weaponProficient(cls, wd);
    attacks.push({ id: w.id, name: w.name || wd.name, kind: "weapon", ability: ab, bonus: mods[ab] + (prof ? pb : 0),
      damage: { dice: wd.damage, mod: mods[ab], type: wd.type }, versatile: w.versatile || null, range: !wd.range ? "5 pies" : ranged ? `${wd.range}/${wd.longRange} pies` : `5 pies o ${wd.range}/${wd.longRange} arrojada` });
  }
  if (char.equipment?.unarmed !== false) {
    attacks.push({ id: "unarmed", name: "Unarmed Strike", kind: "unarmed", ability: "str", bonus: mods.str + pb,
      damage: { dice: null, flat: 1 + mods.str, type: "bludgeoning" }, range: "5 pies" });
  }
  for (const id of spells.cantrips) {
    const s = idx.spells[id];
    if (s && s.attack && s.damage && casting) {
      attacks.push({ id, name: s.name, kind: "spell", ability: casting.ability, bonus: casting.attack,
        damage: { dice: cantripDice(s.damage, level), mod: 0, type: (s.damageTypes || [])[0] || "" }, range: s.range });
    }
  }

  return {
    level, pb, scores, mods, saves, skills, hpMax, ac, acSource, speed,
    initiative: mods.dex + (char.initiativeBonus || 0),
    passive: {
      perception: char.overrides?.passive?.perception ?? 10 + skills.perception.calc,
      insight: 10 + skills.insight.value, investigation: 10 + skills.investigation.value
    },
    casting, spells, attacks, hitDie: hd,
    features: classFeatures(cls, level, char.subclass)
  };
}

// Armas a distancia de verdad; las demás con alcance son arrojadizas y se usan cuerpo a cuerpo.
const RANGED = new Set(["shortbow", "longbow", "light-crossbow", "hand-crossbow", "heavy-crossbow", "sling", "blowgun", "musket", "pistol"]);
const THROWN = new Set(["dagger", "dart", "handaxe", "javelin", "light-hammer", "spear", "trident"]);

/** Espacios de Magia de pacto del brujo: [nivel1..nivel9] con la cantidad en el nivel del espacio. */
export function pactSlots(level) {
  const n = level < 2 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4;
  const sl = Math.min(5, Math.ceil(level / 2));
  return Array.from({ length: 9 }, (_, i) => (i === sl - 1 ? n : 0));
}

function weaponProficient(cls, w) {
  const t = (cls.weapons || "").toLowerCase();
  if (t.includes("martial")) return true;
  if (t.includes("simple")) return !!w.simple;
  return false;
}

export function classFeatures(cls, level, subclassId) {
  const own = (cls.features || []).filter(f => f.levels?.length && f.levels[0] <= level);
  const sub = (cls.subclasses || []).find(s => s.id === subclassId);
  const subF = sub ? sub.features.filter(f => (f.levels?.[0] ?? 99) <= level) : [];
  return [...own, ...subF];
}

/** Nombre a mostrar en español si existe, si no en inglés. */
export function tr(i18n, kind, id, fallback) {
  return i18n?.[kind]?.[id] || fallback || id;
}
