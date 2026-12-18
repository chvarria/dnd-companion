// Construye las estructuras que usan las pantallas a partir de un personaje,
// el contenido (SRD 5.2 + propio) y la capa de español.
import { buildIndex, derive, ABBR, SKILLS as SKILL_AB, mod } from "./rules.js";

const AB_SHORT = { str: "Fue", dex: "Des", con: "Con", int: "Int", wis: "Sab", cha: "Car" };
const AB_EN = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
const DMG_SHORT = { contundente: "contund.", perforante: "perfor.", cortante: "cortante" };
const SKILL_EN = id => id.split("-").map(w => w === "of" ? "of" : w[0].toUpperCase() + w.slice(1)).join(" ");

// Nombres del Player's Handbook para conjuros que el SRD renombra (para mostrar y enlazar).
export const PHB_NAMES = { "Hideous Laughter": "Tasha’s Hideous Laughter", "Floating Disk": "Tenser’s Floating Disk", "Acid Arrow": "Melf’s Acid Arrow", "Arcane Hand": "Bigby’s Hand", "Black Tentacles": "Evard’s Black Tentacles", "Faithful Hound": "Mordenkainen’s Faithful Hound", "Private Sanctum": "Mordenkainen’s Private Sanctum", "Arcane Sword": "Mordenkainen’s Sword", "Resilient Sphere": "Otiluke’s Resilient Sphere", "Freezing Sphere": "Otiluke’s Freezing Sphere", "Secret Chest": "Leomund’s Secret Chest", "Tiny Hut": "Leomund’s Tiny Hut", "Telepathic Bond": "Rary’s Telepathic Bond", "Irresistible Dance": "Otto’s Irresistible Dance", "Instant Summons": "Drawmij’s Instant Summons", "Magnificent Mansion": "Mordenkainen’s Magnificent Mansion", "Arcanist’s Magic Aura": "Nystul’s Magic Aura" };
const enName = s => PHB_NAMES[s.name] || s.name;

export const sign = n => (n >= 0 ? "+" : "−") + Math.abs(n);

/** Traduce los textos cortos del SRD (tiempo, alcance, duración). */
export function trTime(t = "") {
  return t.replace(/^1 bonus action$/i, "Acción adicional").replace(/^bonus action$/i, "Acción adicional")
    .replace(/^1 action$/i, "Acción").replace(/^action$/i, "Acción").replace(/^1 reaction.*$/i, "Reacción").replace(/^reaction.*$/i, "Reacción")
    .replace(/(\d+) minutes?/i, (_, n) => `${n} ${n === "1" ? "minuto" : "minutos"}`).replace(/(\d+) hours?/i, (_, n) => `${n} ${n === "1" ? "hora" : "horas"}`);
}
export function trRange(r = "") {
  return r.replace(/^self$/i, "Personal").replace(/^touch$/i, "Toque").replace(/(\d+)\s*feet/i, "$1 pies").replace(/^Self \((.+)\)$/i, "Personal ($1)");
}
export function trDur(d = "") {
  return d.replace(/^instantaneous$/i, "Instantáneo").replace(/^concentration, up to /i, "Concentración, ")
    .replace(/(\d+) minutes?/i, (_, n) => `${n} min`).replace(/(\d+) hours?/i, (_, n) => `${n} ${n === "1" ? "hora" : "horas"}`)
    .replace(/(\d+) rounds?/i, (_, n) => `${n} ${n === "1" ? "asalto" : "asaltos"}`).replace(/until dispelled/i, "Hasta que se disipe");
}
const firstSentence = t => (String(t || "").split(/(?<=\.)\s/)[0] || "").slice(0, 220);

export function buildSheet(def, srd, es, shared = {}) {
  // contenido propio: el compartido y luego el del personaje (gana el del personaje)
  const own = def.custom || {}, custom = {};
  for (const k of new Set([...Object.keys(shared), ...Object.keys(own)])) {
    if (Array.isArray(shared[k]) || Array.isArray(own[k])) custom[k] = [...(shared[k] || []), ...(own[k] || [])];
  }
  const idx = buildIndex(srd, custom);
  const D = derive(def, idx);
  const cls = idx.classes[def.class];
  const T = def.texts || {};
  const esName = (kind, id, fb) => es?.[kind]?.[id] || fb;
  const dmgEs = t => es?.damage?.[t] || t;
  const dmgShort = t => DMG_SHORT[dmgEs(t)] || dmgEs(t);
  const castAb = D.casting?.ability;

  // ---- características y habilidades
  const ABIL = ["str", "dex", "con", "int", "wis", "cha"].map(k => ({
    k, n: esName("abilities", k, AB_EN[k]), en: AB_EN[k], ab: ABBR[k], short: AB_SHORT[k],
    s: D.scores[k], m: D.mods[k], sv: D.saves[k].value, p: D.saves[k].prof
  }));
  const SKILLS = Object.keys(SKILL_AB).map(id => {
    const sk = D.skills[id];
    return [esName("skills", id, SKILL_EN(id)), AB_SHORT[sk.ability], sk.value, sk.prof ? 1 : 0, SKILL_EN(id), id];
  }).sort((a, b) => a[0].localeCompare(b[0], "es"));

  // ---- conjuros
  const spellIds = [...D.spells.cantrips, ...D.spells.book.filter(id => !D.spells.cantrips.includes(id)), ...D.spells.always];
  const SPELLS = [...new Set(spellIds)].map(id => {
    const s = idx.spells[id]; if (!s) return null;
    const tx = es?.spellText?.[id] || {};
    const o = {
      id, lvl: s.level, n: s.es || esName("spells", id, s.name), en: enName(s),
      time: tx.time || trTime(s.time), range: tx.range || trRange(s.range), dur: tx.dur || trDur(s.duration),
      desc: tx.desc || (s.custom ? s.desc : s.desc), descEn: !tx.desc && !s.custom
    };
    if (s.concentration) o.conc = true;
    if (s.ritual) o.ritual = true;
    if (s.attack && s.damage && D.casting) {
      const m = String(D.attacks.find(a => a.id === id)?.damage.dice || s.damage).match(/(\d+)d(\d+)/);
      o.atk = { bonus: D.casting.attack, dmg: { n: +m[1], d: +m[2], m: 0, t: dmgEs((s.damageTypes || [])[0]) } };
    }
    if (id === "mage-armor") o.effect = "mageArmor";
    if (id === "shield") o.effect = "shield";
    if (id === "magic-missile") o.missile = true;
    if (s.save) o.save = esName("abilities", s.save, AB_EN[s.save]);
    if (D.spells.always.includes(id)) o.always = true;
    return o;
  }).filter(Boolean);

  // ---- recuadros de efecto
  const FX = {};
  for (const sp of SPELLS) {
    const s = idx.spells[sp.id], fxo = es?.fx?.[sp.id];
    if (sp.id === "mage-armor") FX[sp.id] = { v: `AC ${13 + D.mods.dex}`, s: "base", k: "def", res: "Sin tirada" };
    else if (sp.id === "shield") FX[sp.id] = { v: "+5", s: "AC", k: "def", res: "Sin tirada" };
    else if (sp.id === "magic-missile") FX[sp.id] = { v: "3 × 1d4+1", s: dmgEs("force"), k: "dmg", res: "Auto" };
    else if (s.attack && s.damage) FX[sp.id] = { v: (D.attacks.find(a => a.id === sp.id)?.damage.dice || s.damage).replace(/\s/g, ""), s: dmgEs((s.damageTypes || [])[0]), k: "dmg", res: `ATK ${sign(D.casting.attack)}` };
    else if (s.save) FX[sp.id] = { v: `DC ${D.casting.dc}`, s: ABBR[s.save], k: s.damage ? "dmg" : "ctl", res: `Save ${ABBR[s.save]}` };
    else FX[sp.id] = { v: fxo?.v || "Efecto", s: fxo?.s || "", k: fxo ? (fxo.k || (sp.id === "blade-ward" ? "def" : "util")) : "util", res: "Sin tirada" };
  }

  // ---- ataques
  const ATTACKS = [], DMG = {};
  const txA = id => T.attacks?.[id] || {};
  for (const a of D.attacks.filter(a => a.kind === "spell")) {
    const s = idx.spells[a.id], dm = a.damage.dice.match(/(\d+)d(\d+)/);
    DMG[a.id] = { n: +dm[1], d: +dm[2], m: 0, t: dmgEs(a.damage.type), l: s.es || esName("spells", a.id, s.name) };
    ATTACKS.push({
      key: a.id, n: DMG[a.id].l, en: s.name, fx: { v: a.damage.dice, s: dmgEs(a.damage.type), k: "dmg" }, res: `ATK ${sign(a.bonus)}`,
      time: "Acción", range: trRange(s.range), tags: [["Truco", "r"]],
      meta: txA(a.id).meta || [["Tipo", `Truco de ${(es?.schools?.[s.school] || s.school).toLowerCase()}`], ["Alcance", trRange(s.range)], ["Ataque", `ATK ${sign(a.bonus)} (${ABBR[a.ability]} ${sign(D.mods[a.ability])}, PB +${D.pb})`]],
      desc: txA(a.id).desc || (es?.spellText?.[a.id]?.desc) || firstSentence(s.desc), notes: txA(a.id).notes || [],
      btns: [["atk", a.id, "Atacar"], ["dmgdirect", a.id, "Solo daño"]], bonus: a.bonus
    });
  }
  if (SPELLS.some(s => s.id === "magic-missile")) {
    const s = idx.spells["magic-missile"];
    ATTACKS.push({
      key: "magic-missile", n: s.es || esName("spells", "magic-missile", s.name), en: s.name, fx: { v: "3 × 1d4+1", s: dmgEs("force"), k: "dmg" }, res: "Auto",
      time: "Acción", range: "120 pies", tags: [["Gasta 1 espacio", "c"]],
      meta: txA("magic-missile").meta || [["Tipo", "Conjuro de nivel 1"], ["Alcance", "120 pies"], ["Coste", "1 espacio"]],
      desc: txA("magic-missile").desc || "", notes: txA("magic-missile").notes || [], btns: [["cast", "magic-missile", "Lanzar"]]
    });
  }
  for (const a of D.attacks.filter(a => a.kind === "weapon")) {
    const w = (def.equipment?.weapons || []).find(x => x.id === a.id) || {};
    const name = esName("weapons", a.id, a.name), dm = String(a.damage.dice).match(/(\d+)d(\d+)/);
    DMG[a.id] = { n: +dm[1], d: +dm[2], m: a.damage.mod, t: dmgEs(a.damage.type), l: name };
    const btns = [["atk", a.id, "Atacar"], ["dmgdirect", a.id, "Daño"]];
    const tags = [];
    if (w.versatile) {
      const v = w.versatile.match(/(\d+)d(\d+)/);
      DMG[a.id + "-2h"] = { n: +v[1], d: +v[2], m: a.damage.mod, t: dmgEs(a.damage.type), l: `${name} a dos manos` };
      btns.push(["dmgdirect", a.id + "-2h", "Daño a dos manos"]);
      tags.push([`Versátil · ${w.versatile}${sign(a.damage.mod)}`, "r"]);
    }
    ATTACKS.push({
      key: a.id, n: name, en: a.name, fx: { v: `${a.damage.dice}${a.damage.mod ? sign(a.damage.mod).replace("−", "-") : ""}`, s: dmgShort(a.damage.type), k: "dmg" },
      res: `ATK ${sign(a.bonus)}`, time: "Acción", range: a.range, tags,
      meta: txA(a.id).meta || [["Tipo", "Arma"], ["Alcance", a.range], ["Ataque", `ATK ${sign(a.bonus)} (${ABBR[a.ability]} ${sign(D.mods[a.ability])}, PB +${D.pb})`]],
      desc: txA(a.id).desc || "", notes: txA(a.id).notes || [], btns, bonus: a.bonus, ref: "weapon"
    });
  }
  const un = D.attacks.find(a => a.kind === "unarmed");
  if (un) ATTACKS.push({
    key: "unarmed", n: "Golpe sin armas", en: "Unarmed Strike", fx: { v: String(un.damage.flat), s: "contund.", k: "dmg" }, res: `ATK ${sign(un.bonus)}`,
    time: "Acción", range: "5 pies", tags: [],
    meta: txA("unarmed").meta || [["Tipo", "Cuerpo a cuerpo"], ["Alcance", "5 pies"], ["Ataque", `ATK ${sign(un.bonus)} (STR ${sign(D.mods.str)}, PB +${D.pb})`]],
    desc: txA("unarmed").desc || "Un puñetazo, una patada o un empujón.", notes: txA("unarmed").notes || [], btns: [["atk", "unarmed", "Atacar"]], flat: un.damage.flat, bonus: un.bonus, ref: "unarmed"
  });

  // ---- rasgos
  const trF = f => { const t = es?.featureText?.[f.name]; return t ? [t[0], t[1]] : [f.name, firstSentence(f.desc)]; };
  const trT = t => { const x = es?.traitText?.[t.name]; return x ? [x[0], x[1]] : [t.name, firstSentence(t.desc)]; };
  const trFeat = f => { const x = es?.featText?.[f.name]; return x ? [x[0], x[1]] : [esName("feats", f.id, f.es || f.name), firstSentence(f.benefits?.[0] || f.desc)]; };
  // Rasgos de clase que llegan al subir de nivel (los de nivel 1 ya están en los textos propios del personaje)
  const later = D.features.filter(f => (f.levels?.[0] ?? 1) >= 2).map(trF);
  const FEATURES = T.features ? [...T.features, ...later] : [
    ...D.features.map(trF),
    ...((idx.species[def.species?.id]?.traits) || []).filter(t => !/^(size|speed)$/i.test(t.name)).map(trT),
    ...(def.feats || []).map(id => idx.feats[id]).filter(Boolean).map(trFeat)
  ];

  // ---- conjuros que puede aprender (lista de clase hasta el nivel de espacio disponible)
  const maxLvl = (D.casting?.slots || []).reduce((m, n, i) => (n ? i + 1 : m), 0);
  const learnRow = s => [s.es || esName("spells", s.id, s.name), enName(s), es?.schools?.[s.school] || s.school,
    (s.ritual ? "r" : "") + (s.concentration ? "c" : ""), es?.spellShort?.[s.id] || s.short || firstSentence(s.desc)];
  const listIds = new Set([...(cls.spellList || []), ...Object.values(idx.spells).filter(s => s.custom && s.classes?.includes(def.class)).map(s => s.id)]);
  const list = [...listIds].map(id => idx.spells[id]).filter(Boolean).sort((a, b) => enName(a).localeCompare(enName(b), "en"));
  const LEARN = { c: list.filter(s => s.level === 0).map(learnRow) };
  for (let l = 1; l <= Math.max(1, maxLvl); l++) LEARN[l] = list.filter(s => s.level === l).map(learnRow);

  const sp = idx.species[def.species?.id];
  const subtitle = (T.subtitle && T.subtitle.replace(/nivel \d+/, `nivel ${D.level}`)) || `${esName("classes", def.class, cls.name)} nivel ${D.level}, ${def.species?.lineage ? esName("lineages", def.species.lineage, def.species.lineage) : (esName("species", sp?.id, sp?.name) || "")}`.toLowerCase().replace(/^./, c => c.toUpperCase());

  const CH = {
    id: def.id, name: def.name, portrait: def.portrait || null, emblem: def.emblem ?? null, subtitle, level: D.level, pb: D.pb,
    hpMax: D.hpMax, hitDie: D.hitDie, hitDice: D.level, ac: D.ac, acMageArmor: 13 + D.mods.dex, acSource: D.acSource,
    acSourceEs: es?.armor?.[def.equipment?.armor] || (def.equipment?.armor ? D.acSource : "Sin armadura"), shield: !!def.equipment?.shield,
    hasMageArmor: SPELLS.some(s => s.id === "mage-armor"), caster: !!D.casting && SPELLS.length > 0, custom: String(def.id).startsWith("u-"), init: D.initiative,
    speed: D.speed, passive: D.passive.perception, dc: D.casting?.dc ?? null, atk: D.casting?.attack ?? null,
    castAbility: castAb, castAbilityEs: castAb ? esName("abilities", castAb, AB_EN[castAb]) : null,
    slots: D.casting?.slots?.[0] || 0, slots2: D.casting?.slots?.[1] || 0, slotsAll: [...(D.casting?.slots || [])], classId: def.class, pact: def.class === "warlock", cantripsMax: D.casting?.cantrips || 0, preparedMax: D.casting?.prepared || 0,
    arcaneRecovery: def.class === "wizard", conMod: D.mods.con, dexMod: D.mods.dex,
    className: esName("classes", def.class, cls.name), classEn: cls.name,
    personality: def.personality || {}, story: T.story || [], proficiencies: def.proficiencies || {},
    background: (idx.backgrounds[def.background?.id] || {}), alignment: def.alignment || "",
    storageKey: def.storage?.localStorageKey || `dnd-${def.id}`, idbKey: def.storage?.idbKey || def.id,
    items: def.equipment?.items || [], coins: def.equipment?.coins || { pc: 0, pp: 0, pe: 0, po: 0, pt: 0 },
    prepared: def.spells?.prepared || []
  };
  return { D, CH, ABIL, SKILLS, SPELLS, FX, ATTACKS, DMG, FEATURES, LEARN, idx };
}
