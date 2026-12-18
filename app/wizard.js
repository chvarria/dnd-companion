// Pantallas del generador. Usa los estilos de la app y agrega los suyos (gen-*).
import { buildIndex, ABILITIES, ABBR, SKILLS, mod } from "./rules.js";
import * as G from "./generator.js";

const DRAFT_KEY = "dnd-companion-draft";
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sign = n => (n >= 0 ? "+" : "−") + Math.abs(n);
const first = t => (String(t || "").split(/(?<=\.)\s/)[0] || "").slice(0, 200);

const CSS = `
.gen{max-width:760px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 14px) 16px calc(env(safe-area-inset-bottom) + 110px)}
.gen-h{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.gen-h h1{font:800 26px/1.1 "Alegreya",serif;margin:0}
.gen-h p{margin:2px 0 0;color:var(--muted);font-size:15px}
.gen-h>div{flex:1}
.gen-steps{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:none}
.gen-steps button{flex:none;display:flex;align-items:center;gap:6px;padding:6px 12px 6px 6px;border-radius:99px;background:var(--surface);font-size:14px;font-weight:700;color:var(--muted);box-shadow:var(--shadow)}
.gen-steps i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:12px;background:var(--surface-2)}
.gen-steps .ok i{background:var(--moss);color:#fff}
.gen-steps [aria-current]{color:var(--accent);outline:2px solid var(--accent)}
.gen-steps [aria-current] i{background:var(--accent);color:#fff}
.gen-prev{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;background:var(--accent-soft);color:var(--accent);border-radius:14px;padding:9px 14px;margin-bottom:12px;font-size:14px}
.gen-prev b{font-size:17px;color:var(--ink)}
.gen-prev span{white-space:nowrap}
.gen-prev em{font-style:normal;font-weight:700}
.gopts{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.gopt{text-align:left;background:var(--surface);border-radius:16px;padding:12px 14px;box-shadow:var(--shadow);border:2px solid transparent;display:flex;flex-direction:column;gap:3px;min-height:44px}
.gopt[aria-pressed="true"]{border-color:var(--accent);background:var(--accent-soft)}
.gopt b{font:700 19px/1.2 "Alegreya",serif}
.gopt small{color:var(--muted);font-size:13px}
.gopt span{font-size:14px;line-height:1.4}
.gopt .gm{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.gopt ul{margin:4px 0 0;padding-left:18px;font-size:14px}
.gchips{display:flex;flex-wrap:wrap;gap:8px}
.gchip{padding:8px 13px;border-radius:99px;background:var(--surface-2);font-size:15px;font-weight:600;border:1.5px solid transparent;min-height:38px}
.gchip[aria-pressed="true"]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}
.gchip.lock{background:var(--moss-soft);color:var(--moss)}
.gchip:disabled:not(.lock){opacity:.4}
.glbl{font-weight:700;margin:14px 0 8px;display:flex;justify-content:space-between;gap:8px}
.glbl:first-child{margin-top:0}
.glbl small{color:var(--muted);font-weight:600}
.gab{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.3fr) 48px 52px 48px;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--line)}
.gab:first-of-type{border-top:0}
.gab .n b{display:block}
.gab .n small{color:var(--muted);font-size:13px}
.gab .t{font:800 22px "Alegreya Sans",sans-serif;text-align:center}
.gab .m{font-weight:800;text-align:center;color:var(--accent)}
.gab .b{text-align:center;color:var(--moss);font-weight:700}
.gab select,.gin{font:16px "Alegreya Sans",sans-serif;color:var(--ink);background:var(--surface-2);border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;width:100%}
.gport{width:76px;height:76px;border-radius:20px;display:grid;place-items:center;color:#fff;font:800 34px "Alegreya",serif;overflow:hidden;flex:none;background:var(--surface-2)}
.gport img{width:100%;height:100%;object-fit:cover}
.gab-h{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.3fr) 48px 52px 48px;gap:8px;font-size:12px;color:var(--muted);font-weight:700}
.gab-h span:nth-child(n+3){text-align:center}
.gsp{display:flex;gap:10px;align-items:flex-start;text-align:left;width:100%;padding:10px 4px;border-top:1px solid var(--line)}
.gsp:first-child{border-top:0}
.gsp i{flex:none;width:24px;height:24px;border-radius:8px;border:2px solid var(--line);margin-top:2px;display:grid;place-items:center;font-style:normal;font-size:14px;color:#fff}
.gsp[aria-pressed="true"] i{background:var(--accent);border-color:var(--accent)}
.gsp b{font-size:16px}
.gsp small{color:var(--muted)}
.gsp p{margin:2px 0 0;font-size:14px;color:var(--muted)}
.gsp:disabled{opacity:.45}
.gf{position:fixed;left:0;right:0;bottom:0;background:var(--surface);box-shadow:0 -6px 18px -12px rgba(0,0,0,.4);padding:10px 16px calc(env(safe-area-inset-bottom) + 10px);z-index:20}
.gf>div{max-width:760px;margin:0 auto;display:flex;align-items:center;gap:10px}
.gf .err{flex:1;font-size:14px;color:var(--blood);text-align:center}
.gf .err.ok{color:var(--moss)}
.gtiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.gtile{background:var(--surface-2);border-radius:14px;padding:8px;text-align:center}
.gtile small{display:block;color:var(--muted);font-size:12px;font-weight:700}
.gtile b{font:800 22px "Alegreya Sans",sans-serif}
.gtile span{display:block;font-size:13px;color:var(--accent);font-weight:700}
.grev p{margin:4px 0;font-size:15px}
.gta{width:100%;min-height:64px;resize:vertical}
@media (max-width:520px){.gen-h h1{font-size:22px}.gen .seg button{font-size:13px}.gab,.gab-h{grid-template-columns:minmax(0,1fr) 92px 34px 40px 36px;gap:6px}.gopts{grid-template-columns:1fr}}
`;

export function startWizard({ srd, es, shared, onSave, onDraft }) {
  const idx = buildIndex(srd, shared || {});
  const T = (kind, id, fb) => es?.[kind]?.[id] || fb || id;
  const skillEs = id => T("skills", id, id);
  const abEs = a => T("abilities", a, a);
  const spellEs = s => s.es || T("spells", s.id, s.name);
  const EMB = [["#8a2a20","#c25a12"],["#2d2479","#4237a3"],["#1f5a3f","#2f8a5f"],["#24518f","#4f8ad6"],["#5f6d64","#1c2620"]];
  let d = G.newDraft(), step = 0, q = "", seen = new Set(["class"]);
  try { const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); if (saved && saved.d) { d = { ...d, ...saved.d }; step = saved.step || 0; seen = new Set(saved.seen || ["class"]); } } catch (e) {}
  const persist = () => { const v = { d, step, seen: [...seen], at: Date.now() }; try { localStorage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch (e) {} onDraft?.(v); };

  document.title = "Nuevo personaje";
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  document.body.innerHTML = `<main class="gen">
    <header class="gen-h"><a class="hbtn" href="./" aria-label="Volver a la portada"><svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></a>
      <div><h1>Nuevo personaje</h1><p id="gsub"></p></div>
      <button class="btn ghost sm" data-g="surprise">Sorpréndeme</button></header>
    <nav class="gen-steps" id="gsteps" aria-label="Pasos"></nav>
    <div class="gen-prev" id="gprev"></div>
    <section id="gbody"></section>
  </main>
  <footer class="gf"><div><button class="btn ghost" data-g="back">Atrás</button><span class="err" id="gerr"></span><button class="btn pri" data-g="next" id="gnext">Siguiente</button></div></footer>`;

  const $ = s => document.querySelector(s);
  const cls = () => idx.classes[d.class];
  const need = () => G.spellNeeds(cls());
  const steps = () => G.STEPS.filter(s => s.id !== "spells" || !cls() || need().caster);
  const errs = () => G.validate(d, idx);

  function render() {
    const S = steps(); step = Math.max(0, Math.min(step, S.length - 1));
    const cur = S[step], E = errs(); seen.add(cur.id);
    $("#gsub").textContent = `Paso ${step + 1} de ${S.length} · ${cur.t}`;
    $("#gsteps").innerHTML = stepsHTML(S, E);
    $("#gsteps [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
    renderPreview();
    $("#gbody").innerHTML = VIEWS[cur.id]();
    const last = step === S.length - 1;
    const allOk = S.every(s => !E[s.id].length);
    $("#gnext").textContent = last ? "Guardar personaje" : "Siguiente";
    $("#gnext").disabled = last ? !allOk : !!E[cur.id].length;
    const firstBad = S.find(s => E[s.id].length);
    $("#gerr").className = "err" + (E[cur.id].length || (last && !allOk) ? "" : " ok");
    $("#gerr").textContent = E[cur.id][0] || (last && !allOk ? `Falta: ${firstBad.t.toLowerCase()}` : last ? "Todo listo" : "");
    $("[data-g=back]").disabled = step === 0;
    persist();
  }
  const done = (s, E) => !E[s.id].length && seen.has(s.id);
  const stepsHTML = (S, E) => S.map((s, i) => `<button data-g="go" data-i="${i}" class="${done(s, E) ? "ok" : ""}" ${i === step ? 'aria-current="step"' : ""}><i>${done(s, E) ? "✓" : i + 1}</i>${s.t}</button>`).join("");
  function renderPreview() {
    const P = G.preview(d, idx), c = cls();
    if (!P) { $("#gprev").innerHTML = `<span>Elige una clase para ver tu hoja en vivo.</span>`; return; }
    const sp = idx.species[d.species];
    $("#gprev").innerHTML = [
      `<em>${esc(T("classes", c.id, c.name))}${sp ? " · " + esc(T("species", sp.id, sp.name)) : ""}</em>`,
      `<span>HP <b>${P.hpMax}</b></span>`, `<span>AC <b>${P.ac}</b></span>`, `<span>INIT <b>${sign(P.initiative)}</b></span>`,
      `<span>SPEED <b>${P.speed}</b></span>`, `<span>PB <b>+${P.pb}</b></span>`,
      P.casting ? `<span>DC <b>${P.casting.dc}</b></span><span>ATK <b>${sign(P.casting.attack)}</b></span>` : ""
    ].join("");
  }

  const opt = (g, val, on, body) => `<button class="gopt" data-g="${g}" data-v="${esc(val)}" aria-pressed="${on}">${body}</button>`;
  const chip = (g, val, on, label, dis) => `<button class="gchip" data-g="${g}" data-v="${esc(val)}" aria-pressed="${on}" ${dis ? "disabled" : ""}>${label}</button>`;

  const VIEWS = {
    class: () => `<div class="gopts">${Object.values(idx.classes).map(c => {
      const n = G.spellNeeds(c);
      return opt("class", c.id, d.class === c.id, `<b>${esc(T("classes", c.id, c.name))}</b><small>${esc(c.name)}</small>
        <span>${esc(es.classInfo?.[c.id] || "")}</span>
        <span class="gm"><span class="badge">d${c.hitDie}</span>${(c.primary || []).map(a => `<span class="badge c">${ABBR[a]}</span>`).join("")}${n.caster ? '<span class="badge prep">Conjuros</span>' : ""}</span>`);
    }).join("")}</div>`,

    background: () => {
      const bg = idx.backgrounds[d.background];
      return `<div class="gopts">${Object.values(idx.backgrounds).map(b => opt("background", b.id, d.background === b.id,
        `<b>${esc(T("backgrounds", b.id, b.es || b.name))}</b><small>${esc(b.name)}</small>
        <span>Habilidades: ${b.skills.map(skillEs).join(", ")}</span>
        <span>Dote: ${esc(T("feats", (b.feat || "").toLowerCase().replace(/\s*\(.*\)$/, "").replace(/[^a-z]+/g, "-"), b.feat))}${/\(/.test(b.feat) ? " " + esc(b.feat.match(/\(.*\)/)[0]) : ""}</span>
        <span class="gm">${b.abilities.map(a => `<span class="badge c">${ABBR[a]}</span>`).join("")}</span>`)).join("")}</div>
      ${bg ? `<div class="card" style="margin-top:12px"><div class="glbl">Aumentos de característica <small>de ${esc(T("backgrounds", bg.id, bg.name))}</small></div>
        <div class="seg" style="grid-template-columns:1fr 1fr;box-shadow:none;background:var(--surface-2)"><button data-g="bmode" data-v="2-1" aria-pressed="${d.bonusMode === "2-1"}">+2 y +1</button><button data-g="bmode" data-v="1-1-1" aria-pressed="${d.bonusMode === "1-1-1"}">+1 a las tres</button></div>
        ${d.bonusMode === "2-1" ? `<div class="glbl">+2 a</div><div class="gchips">${bg.abilities.map(a => chip("plus2", a, d.bonus.plus2 === a, `${abEs(a)} · ${ABBR[a]}`)).join("")}</div>
        <div class="glbl">+1 a</div><div class="gchips">${bg.abilities.map(a => chip("plus1", a, d.bonus.plus1 === a, `${abEs(a)} · ${ABBR[a]}`, d.bonus.plus2 === a)).join("")}</div>`
        : `<p class="muted" style="margin:0">${bg.abilities.map(abEs).join(", ")} suben 1 cada una.</p>`}</div>` : ""}`;
    },

    species: () => {
      const traits = sp => (sp.traits || []).filter(t => !/^(size|speed)$/i.test(t.name)).map(t => t.name).join(", ");
      let extra = "";
      if (d.species === "elf") extra = `<div class="card" style="margin-top:12px"><div class="glbl">Linaje élfico</div>
        <div class="gchips">${G.SPECIES_CHOICES.elf.lineage.map(l => chip("lineage", l, d.lineage === l, esc(T("lineages", l, l)))).join("")}</div>
        <div class="glbl">Sentidos agudos <small>una habilidad</small></div>
        <div class="gchips">${G.SPECIES_CHOICES.elf.keenSenses.map(s => chip("keen", s, d.keenSenses === s, esc(skillEs(s)))).join("")}</div></div>`;
      if (d.species === "human") extra = `<div class="card" style="margin-top:12px"><div class="glbl">Hábil <small>una habilidad cualquiera</small></div>
        <div class="gchips">${Object.keys(SKILLS).filter(s => !(idx.backgrounds[d.background]?.skills || []).includes(s)).map(s => chip("skillful", s, d.skillful === s, esc(skillEs(s)))).join("")}</div>
        <p class="muted" style="margin:10px 0 0;font-size:14px">La dote extra de Versátil la anotas tú por ahora.</p></div>`;
      return `<div class="gopts">${Object.values(idx.species).map(sp => opt("species", sp.id, d.species === sp.id,
        `<b>${esc(T("species", sp.id, sp.name))}</b><small>${esc(sp.name)} · ${sp.speed} pies</small>
        <span>${esc(es.speciesInfo?.[sp.id] || "")}</span><small>${esc(traits(sp))}</small>`)).join("")}</div>${extra}`;
    },

    abilities: () => {
      const bonus = G.backgroundBonus(d), sc = d.scores;
      const methods = [["suggested", "Recomendado"], ["standard", "Arreglo"], ["points", "Puntos"], ["roll", "Dados"]];
      const used = ABILITIES.map(a => sc[a]);
      const ctl = a => {
        if (d.method === "standard") return `<select data-g="std" data-a="${a}" aria-label="${abEs(a)}"><option value="">—</option>${G.STANDARD_ARRAY.map(v => `<option value="${v}" ${sc[a] === v ? "selected" : ""}>${v}${sc[a] !== v && used.includes(v) ? " (cambiar)" : ""}</option>`).join("")}</select>`;
        if (d.method === "points") return `<div class="step" style="justify-content:center"><button data-g="pt" data-a="${a}" data-v="-1" aria-label="Bajar ${abEs(a)}">−</button><output>${sc[a] ?? 8}</output><button data-g="pt" data-a="${a}" data-v="1" aria-label="Subir ${abEs(a)}">+</button></div>`;
        return `<input class="gin" type="number" inputmode="numeric" min="3" max="18" data-g="man" data-a="${a}" value="${sc[a] ?? ""}" aria-label="${abEs(a)}">`;
      };
      const head = d.method === "points" ? `<p class="muted" style="margin:0 0 10px">Te quedan <b>${G.POINT_BUDGET - G.pointsSpent(sc)}</b> de ${G.POINT_BUDGET} puntos. Cada puntuación va de 8 a 15.</p>`
        : d.method === "roll" ? `<p class="muted" style="margin:0 0 10px">Tira 4d6 y quédate con los tres más altos para cada una, o escribe tus resultados.</p><button class="btn ghost sm" data-g="roll" style="margin-bottom:10px">Tirar 4d6 × 6</button>`
        : d.method === "standard" ? `<p class="muted" style="margin:0 0 10px">Reparte 15, 14, 13, 12, 10 y 8; elegir uno que ya usaste los intercambia.</p>` : "";
      return `<div class="seg" style="grid-template-columns:repeat(4,1fr)">${methods.map(([m, l]) => `<button data-g="method" data-v="${m}" aria-pressed="${m === "suggested" ? d.method === "standard" && !!d.suggested : d.method === m && !(m === "standard" && d.suggested)}">${l}</button>`).join("")}</div>
      <div class="card">${head}<div class="gab-h"><span>Característica</span><span></span><span>Trasf.</span><span>Total</span><span>Mod.</span></div>
      ${ABILITIES.map(a => { const t = Number.isFinite(sc[a]) ? sc[a] + bonus[a] : null; return `<div class="gab"><div class="n"><b>${abEs(a)}</b><small>${ABBR[a]}${(cls()?.primary || []).includes(a) ? " · principal" : ""}</small></div>
        ${ctl(a)}<span class="b">${bonus[a] ? "+" + bonus[a] : ""}</span><span class="t">${t ?? "—"}</span><span class="m">${t != null ? sign(mod(t)) : ""}</span></div>`; }).join("")}</div>`;
    },

    skills: () => {
      const g = G.grantedSkills(d, idx), cs = G.classSkills(cls());
      return `<div class="card"><div class="glbl">Ya las tienes <small>trasfondo y especie</small></div>
        <div class="gchips">${[...g].map(s => `<span class="gchip lock">${esc(skillEs(s))}</span>`).join("") || '<span class="muted">Ninguna todavía</span>'}</div>
        <div class="glbl">De tu clase <small>${d.skills.length} de ${cs.choose}</small></div>
        <div class="gchips">${cs.from.filter(s => !g.has(s)).sort((a, b) => skillEs(a).localeCompare(skillEs(b), "es")).map(s => chip("skill", s, d.skills.includes(s), `${esc(skillEs(s))} <small style="opacity:.7">${ABBR[SKILLS[s]]}</small>`, !d.skills.includes(s) && d.skills.length >= cs.choose)).join("")}</div></div>`;
    },

    equipment: () => {
      const c = cls(), bg = idx.backgrounds[d.background];
      const show = (text) => { const p = G.parseEquipment(text, idx, es); return `<ul>${p.items.map(i => `<li>${i.q > 1 ? i.q + " × " : ""}${esc(i.n)}</li>`).join("")}${p.gp ? `<li><b>${p.gp} GP</b></li>` : ""}</ul>`; };
      const bgParts = (bg?.equipment || "").replace(/\*[^*]*\*/g, "").split(/;\s*or\s*/i).map(t => t.replace(/^\s*\([AB]\)\s*/, ""));
      return `<div class="glbl">De tu clase</div><div class="gopts">${c.equipment.map(o => opt("ceq", o.key, d.classEquip === o.key, `<b>Opción ${o.key}</b>${show(o.text)}`)).join("")}</div>
        ${bg ? `<div class="glbl">De tu trasfondo</div><div class="gopts">${bgParts.map((t, i) => opt("beq", "AB"[i], d.bgEquip === "AB"[i], `<b>Opción ${"AB"[i]}</b>${show(t)}`)).join("")}</div>` : ""}`;
    },

    spells: () => {
      const n = need(), c = cls();
      const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const list = (lvl, sel, max, g) => G.spellOptions(c, idx, lvl).filter(s => !q || norm(spellEs(s)).includes(norm(q)) || norm(s.name).includes(norm(q)))
        .map(s => { const on = sel.includes(s.id); return `<button class="gsp" data-g="${g}" data-v="${s.id}" aria-pressed="${on}" ${!on && sel.length >= max ? "disabled" : ""}><i>${on ? "✓" : ""}</i><span><b>${esc(spellEs(s))}</b> <small>${esc(s.name)} · ${esc(T("schools", s.school, s.school))}${s.concentration ? " · concentración" : ""}${s.ritual ? " · ritual" : ""}</small><p>${esc(es.spellShort?.[s.id] || s.short || first(s.desc))}</p></span></button>`; }).join("") || '<p class="muted">Ninguno coincide.</p>';
      const libro = c.id === "wizard" ? `<p class="muted" style="margin:-2px 0 8px;font-size:14px">Van a tu libro; preparas ${n.prepared} (los primeros que elijas) y cambias cuando descanses.</p>` : "";
      return `<input class="search" id="gq" type="search" placeholder="Buscar en español o inglés" value="${esc(q)}">
        ${n.cantrips ? `<div class="card"><div class="glbl">Trucos <small>${d.cantrips.length} de ${n.cantrips}</small></div>${list(0, d.cantrips, n.cantrips, "cantrip")}</div>` : ""}
        ${n.spells ? `<div class="card"><div class="glbl">Nivel 1 <small>${d.spells.length} de ${n.spells}</small></div>${libro}${list(1, d.spells, n.spells, "spell")}</div>` : ""}`;
    },

    details: () => `<div class="card">
      <div class="glbl">Retrato <small>opcional</small></div>
      <div class="row" style="gap:14px;align-items:center;flex-wrap:wrap">
        <div class="gport" style="${d.portrait ? "" : `background:linear-gradient(145deg,${EMB[d.emblem ?? 0][0]},${EMB[d.emblem ?? 0][1]})`}">${d.portrait ? `<img src="${esc(d.portrait)}" alt="">` : esc((d.name || "?")[0])}</div>
        <div><label class="btn ghost sm" style="cursor:pointer">Subir imagen o foto<input type="file" accept="image/*" id="gport" hidden></label>
        <div class="row" style="gap:8px;margin-top:8px">${EMB.map(([x, y], i) => `<button data-g="emb" data-v="${i}" aria-label="Emblema ${i + 1}" aria-pressed="${!d.portrait && (d.emblem ?? 0) === i}" style="width:36px;height:36px;border-radius:10px;border:0;background:linear-gradient(145deg,${x},${y});${!d.portrait && (d.emblem ?? 0) === i ? "box-shadow:0 0 0 3px var(--ink)" : ""}"></button>`).join("")}</div></div>
      </div>
      <div class="glbl">Nombre</div><div class="row" style="gap:8px"><input class="gin" id="gname" value="${esc(d.name)}" placeholder="¿Cómo se llama?" autocomplete="off"><button class="btn ghost sm" data-g="rname">Al azar</button></div>
      <div class="glbl">Alineamiento</div><div class="gchips">${(es.alignments || []).map(a => chip("align", a, d.alignment === a, esc(a))).join("")}</div>
      <div class="glbl">Idiomas <small>Común y dos más</small></div><input class="gin" id="glang" value="${esc(d.languages)}" placeholder="Común, Élfico, Enano">
      ${[["traits", "Rasgos de personalidad"], ["ideal", "Ideal"], ["bond", "Vínculo"], ["flaw", "Defecto"]].map(([k, l]) => `<div class="glbl">${l} <small>opcional</small></div><textarea class="gin gta" data-p="${k}">${esc(d.personality[k])}</textarea>`).join("")}
    </div>`,

    review: () => {
      const E = errs(), bad = steps().filter(s => E[s.id].length);
      if (bad.length) return `<div class="card"><h2>Falta poco</h2>${bad.map(s => `<p class="trait"><b>${s.t}.</b> ${E[s.id].join(". ")}. <button class="btn ghost sm" data-g="go" data-i="${steps().indexOf(s)}">Ir</button></p>`).join("")}</div>`;
      const ch = G.buildCharacter(d, idx, es, "preview"), P = G.preview(d, idx), c = cls(), sp = idx.species[d.species];
      const atk = P.attacks.map(a => `${esc(a.kind === "spell" ? spellEs(idx.spells[a.id]) : a.kind === "unarmed" ? "Golpe sin armas" : T("weapons", a.id, a.name))} ${sign(a.bonus)}`).join(" · ");
      return `<div class="card grev"><h2>${esc(d.name)} <small>${esc(T("classes", c.id, c.name))} nivel 1, ${esc((d.lineage ? T("lineages", d.lineage) : T("species", sp.id, sp.name)).toLowerCase())}</small></h2>
        <div class="gtiles">${[["HP", P.hpMax], ["AC", P.ac], ["INIT", sign(P.initiative)], ["SPEED", P.speed], ["PB", "+" + P.pb], ...(P.casting ? [["DC", P.casting.dc], ["ATK", sign(P.casting.attack)]] : [])].map(([k, v]) => `<div class="gtile"><small>${k}</small><b>${v}</b></div>`).join("")}</div>
        <div class="gtiles" style="margin-top:8px">${ABILITIES.map(a => `<div class="gtile"><small>${ABBR[a]}</small><b>${P.scores[a]}</b><span>${sign(P.mods[a])}</span></div>`).join("")}</div></div>
      <div class="card grev"><h2>Lo que sabe hacer</h2>
        <p><b>Habilidades.</b> ${ch.proficiencies.skills.map(skillEs).sort((a, b) => a.localeCompare(b, "es")).join(", ")}</p>
        <p><b>Salvaciones.</b> ${(c.saves || []).map(abEs).join(", ")}</p>
        <p><b>Ataques.</b> ${atk}</p>
        ${P.casting ? `<p><b>Trucos.</b> ${P.spells.cantrips.map(id => esc(spellEs(idx.spells[id] || { id, name: id }))).join(", ") || "—"}</p><p><b>Conjuros.</b> ${ch.spells.book.map(id => esc(spellEs(idx.spells[id]))).join(", ")}${c.id === "wizard" ? ` <small class="muted">(preparados: ${ch.spells.prepared.map(id => esc(spellEs(idx.spells[id]))).join(", ")})</small>` : ""}</p>` : ""}
        <p><b>Equipo.</b> ${ch.equipment.items.map(i => `${i.q > 1 ? i.q + " × " : ""}${esc(i.n)}`).join(", ")} · <b>${ch.equipment.coins.po} GP</b></p></div>
      <p class="muted" style="text-align:center;font-size:14px">Se guarda en este dispositivo. Después podrás ajustar valores a mano en la hoja.</p>`;
    }
  };

  const setScore = (a, v) => {
    if (d.method === "standard") {
      const other = ABILITIES.find(x => x !== a && d.scores[x] === v);
      if (other) d.scores[other] = d.scores[a];
    }
    d.scores[a] = v;
  };

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-g]"); if (!el) return;
    const g = el.dataset.g, v = el.dataset.v;
    switch (g) {
      case "back": step--; window.scrollTo(0, 0); break;
      case "next": {
        if (step === steps().length - 1) {
          const ch = G.buildCharacter(d, idx, es);
          try { localStorage.removeItem(DRAFT_KEY); } catch (err) {}
          onSave(ch); return;
        }
        step++; window.scrollTo(0, 0); break;
      }
      case "go": step = +el.dataset.i; window.scrollTo(0, 0); break;
      case "surprise": d = G.randomDraft(idx); steps().forEach(s => seen.add(s.id)); step = steps().length - 1; window.scrollTo(0, 0); break;
      case "class":
        if (d.class !== v) { d.class = v; d.skills = []; d.cantrips = []; d.spells = []; if (d.suggested || ABILITIES.every(a => d.scores[a] == null)) { d.scores = { ...G.SUGGESTED[v] }; d.suggested = true; d.method = "standard"; } }
        break;
      case "background":
        if (d.background !== v) {
          d.background = v; const bg = idx.backgrounds[v];
          const order = [...bg.abilities].sort((a, b) => (d.scores[b] ?? 0) - (d.scores[a] ?? 0));
          d.bonus = { plus2: order[0], plus1: order[1], triple: [...bg.abilities] };
          d.skills = d.skills.filter(s => !bg.skills.includes(s));
          if (d.skillful && bg.skills.includes(d.skillful)) d.skillful = null;
        }
        break;
      case "bmode": d.bonusMode = v; d.bonus.triple = [...(idx.backgrounds[d.background]?.abilities || [])]; break;
      case "plus2": d.bonus.plus2 = v; if (d.bonus.plus1 === v) d.bonus.plus1 = null; break;
      case "plus1": d.bonus.plus1 = v; break;
      case "species": if (d.species !== v) { d.species = v; d.lineage = null; d.keenSenses = null; d.skillful = null; } break;
      case "lineage": d.lineage = v; break;
      case "keen": d.keenSenses = v; d.skills = d.skills.filter(s => s !== v); break;
      case "skillful": d.skillful = v; d.skills = d.skills.filter(s => s !== v); break;
      case "method":
        if (v === "suggested") { d.method = "standard"; d.suggested = true; if (d.class) d.scores = { ...G.SUGGESTED[d.class] }; }
        else { d.suggested = false; d.method = v; if (v === "points") d.scores = Object.fromEntries(ABILITIES.map(a => [a, Math.min(15, Math.max(8, d.scores[a] ?? 8))])); }
        break;
      case "pt": {
        const a = el.dataset.a, nv = (d.scores[a] ?? 8) + +v;
        if (nv < 8 || nv > 15) break;
        const test = { ...d.scores, [a]: nv };
        if (G.pointsSpent(test) > G.POINT_BUDGET) break;
        d.scores[a] = nv; break;
      }
      case "roll": {
        const r = () => { const x = [1, 2, 3, 4].map(() => 1 + Math.floor(Math.random() * 6)).sort((p, q2) => q2 - p); return x[0] + x[1] + x[2]; };
        for (const a of ABILITIES) d.scores[a] = r();
        break;
      }
      case "skill": d.skills = d.skills.includes(v) ? d.skills.filter(s => s !== v) : [...d.skills, v]; break;
      case "ceq": d.classEquip = v; break;
      case "beq": d.bgEquip = v; break;
      case "cantrip": d.cantrips = d.cantrips.includes(v) ? d.cantrips.filter(s => s !== v) : [...d.cantrips, v]; break;
      case "spell": d.spells = d.spells.includes(v) ? d.spells.filter(s => s !== v) : [...d.spells, v]; break;
      case "align": d.alignment = d.alignment === v ? "" : v; break;
      case "rname": d.name = G.randomDraft(idx).name; break;
      case "emb": d.emblem = +v; d.portrait = null; break;
      default: return;
    }
    render();
  });
  document.addEventListener("change", e => {
    const el = e.target;
    if (el.id === "gport" && el.files?.[0]) {
      createImageBitmap(el.files[0]).then(img => {
        const c = document.createElement("canvas"), sz = 256, m = Math.min(img.width, img.height); c.width = c.height = sz;
        c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, sz, sz);
        d.portrait = c.toDataURL("image/jpeg", 0.8); render();
      }).catch(() => {});
    }
    if (el.dataset.g === "std") { setScore(el.dataset.a, el.value ? +el.value : null); d.suggested = false; render(); }
    if (el.dataset.g === "man") { const n = parseInt(el.value, 10); d.scores[el.dataset.a] = Number.isFinite(n) ? n : null; render(); }
  });
  document.addEventListener("input", e => {
    const el = e.target;
    if (el.id === "gq") { q = el.value; const pos = el.selectionStart; render(); const n = $("#gq"); n.focus(); n.setSelectionRange(pos, pos); }
    if (el.id === "gname") { d.name = el.value; renderLight(); }
    if (el.id === "glang") { d.languages = el.value; persist(); }
    if (el.dataset.p) { d.personality[el.dataset.p] = el.value; persist(); }
  });
  // Al escribir el nombre no se vuelve a pintar el paso (para no perder el foco).
  function renderLight() {
    const S = steps(), E = errs(), cur = S[step];
    $("#gnext").disabled = !!E[cur.id].length;
    $("#gerr").className = "err" + (E[cur.id].length ? "" : " ok");
    $("#gerr").textContent = E[cur.id][0] || "";
    $("#gsteps").innerHTML = stepsHTML(S, E);
    persist();
  }
  render();
}
