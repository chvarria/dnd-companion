// Nube con Supabase sin librerías: login con correo y contraseña (Auth) y la tabla
// public.characters (PostgREST). Cada usuario solo ve sus filas por la regla de seguridad.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const SK = "dnd-cloud-session";
let sess = read();

function read() { try { return JSON.parse(localStorage.getItem(SK) || "null"); } catch (e) { return null; } }
function write(s) { sess = s; try { s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); } catch (e) {} }

export const configured = () => !!(SUPABASE_URL && SUPABASE_KEY);
export const user = () => sess?.user || null;

const ES = {
  "Invalid login credentials": "Correo o contraseña incorrectos",
  "Email not confirmed": "Falta confirmar el correo en Supabase",
  "Signups not allowed for this instance": "El registro está cerrado",
};
function errText(j, status) {
  const m = j?.msg || j?.error_description || j?.message || j?.error || `Error ${status}`;
  return ES[m] || m;
}

async function auth(path, body) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(errText(j, r.status)); e.status = r.status; throw e; }
  return j;
}
function keep(j) {
  write({ access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: Date.now() + (j.expires_in || 3600) * 1000, user: { id: j.user.id, email: j.user.email } });
}

export async function signIn(email, password) {
  keep(await auth("token?grant_type=password", { email, password }));
  return user();
}
export async function signOut() {
  const t = sess?.access_token;
  write(null);
  if (t) fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}` } }).catch(() => {});
}

let refreshing = null;
async function token() {
  if (!sess) throw new Error("Sin sesión");
  if (Date.now() > sess.expires_at - 60000) {
    refreshing ||= auth("token?grant_type=refresh_token", { refresh_token: sess.refresh_token })
      .then(keep)
      .catch(e => { if (e.status >= 400 && e.status < 500) write(null); throw e; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  return sess.access_token;
}

async function rest(path, opts = {}) {
  const t = await token();
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (r.status === 401) { write(null); throw new Error("La sesión expiró: vuelve a entrar"); }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(errText(j, r.status)); }
  return r.status === 204 || r.headers.get("content-length") === "0" ? null : r.json().catch(() => null);
}

const q = encodeURIComponent;
/** Personajes del usuario: id, definición (solo los creados) y fecha */
export const list = () => rest("characters?select=id,definition,updated_at,state&order=updated_at.desc");
export async function get(id) {
  const rows = await rest(`characters?id=eq.${q(id)}&select=id,definition,state,updated_at`);
  return rows?.[0] || null;
}
/** Guarda o reemplaza un personaje; updated_at viene del estado para comparar dispositivos */
export function put(id, state, definition = null) {
  return rest("characters?on_conflict=owner,id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ owner: sess?.user?.id, id, state, definition, updated_at: new Date(state?.updatedAt || Date.now()).toISOString() }),
  });
}
export const remove = id => rest(`characters?id=eq.${q(id)}`, { method: "DELETE" });
export const remoteTime = row => (row?.updated_at ? Date.parse(row.updated_at) : 0);

/* ---------------- historial (tabla events) ---------------- */
const djb = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
/** Id estable de una entrada del historial; las viejas no traen uno y se calcula de su contenido */
export const eventUid = e => e.i || `${e.t}-${djb(`${e.k}|${e.x}|${e.d || ""}`)}`;
export async function pushEvents(characterId, entries) {
  for (let i = 0; i < entries.length; i += 500) {
    const rows = entries.slice(i, i + 500).map(e => ({ owner: sess?.user?.id, character_id: characterId, uid: eventUid(e),
      t: new Date(e.t).toISOString(), kind: e.k || "", text: String(e.x ?? ""), detail: String(e.d ?? "") }));
    await rest("events?on_conflict=owner,character_id,uid", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(rows) });
  }
}
/** Entradas después de `since` (ms), las más recientes primero hasta `limit`, devueltas en orden */
export async function getEvents(characterId, since = 0, limit = 3000) {
  const rows = await rest(`events?character_id=eq.${q(characterId)}&t=gte.${q(new Date(since).toISOString())}&select=uid,t,kind,text,detail&order=t.desc&limit=${limit}`);
  return (rows || []).reverse().map(r => ({ i: r.uid, t: Date.parse(r.t), k: r.kind, x: r.text, d: r.detail }));
}
export const clearEvents = characterId => rest(`events?character_id=eq.${q(characterId)}`, { method: "DELETE" });

/* ---------------- versiones guardadas (tabla snapshots) ---------------- */
export function snapshot(characterId, state, definition, reason) {
  return rest("snapshots", { method: "POST", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ owner: sess?.user?.id, character_id: characterId, reason, state, definition }) });
}
export const listSnapshots = characterId =>
  rest(`snapshots?character_id=eq.${q(characterId)}&select=id,reason,created_at,state&order=created_at.desc&limit=60`);
export async function pruneSnapshots(characterId, keep = 30) {
  const old = await rest(`snapshots?character_id=eq.${q(characterId)}&select=id&order=created_at.desc&offset=${keep}`);
  if (old?.length) await rest(`snapshots?id=in.(${old.map(r => r.id).join(",")})`, { method: "DELETE" });
}
export const clearSnapshots = characterId => rest(`snapshots?character_id=eq.${q(characterId)}`, { method: "DELETE" });

/* ---------------- ajustes del usuario (tabla user_settings) ---------------- */
export async function getSetting(key) {
  const rows = await rest(`user_settings?key=eq.${q(key)}&select=value,updated_at`);
  return rows?.[0] ? { value: rows[0].value, at: Date.parse(rows[0].updated_at) } : null;
}
export function setSetting(key, value, at = Date.now()) {
  return rest("user_settings?on_conflict=owner,key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ owner: sess?.user?.id, key, value, updated_at: new Date(at).toISOString() }) });
}
export const deleteSetting = key => rest(`user_settings?key=eq.${q(key)}`, { method: "DELETE" });

/* ---------------- notas de aventura (tabla journal) ---------------- */
export function pushJournal(characterId, rows) {
  if (!rows.length) return Promise.resolve();
  const body = rows.map(e => ({ owner: sess?.user?.id, character_id: characterId, id: e.id, type: e.type || "free", title: e.title || "",
    tag: e.tag || "", text: e.text || "", session: e.session ?? null, done: !!e.done, deleted: !!e.deleted,
    updated_at: new Date(e.at || Date.now()).toISOString() }));
  return rest("journal?on_conflict=owner,character_id,id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(body) });
}
export async function getJournal(characterId, since = 0) {
  const rows = await rest(`journal?character_id=eq.${q(characterId)}&updated_at=gt.${q(new Date(since).toISOString())}&select=id,type,title,tag,text,session,done,deleted,updated_at&order=updated_at.asc`);
  return (rows || []).map(r => ({ id: r.id, type: r.type, title: r.title, tag: r.tag, text: r.text, session: r.session, done: r.done, deleted: r.deleted, at: Date.parse(r.updated_at) }));
}
export const clearJournal = characterId => rest(`journal?character_id=eq.${q(characterId)}`, { method: "DELETE" });

/* ---------------- retratos (Storage, bucket privado "portraits") ---------------- */
export const portraitHash = djb;
export async function uploadPortrait(characterId, dataUrl) {
  const t = await token(), blob = await (await fetch(dataUrl)).blob();
  const path = `${sess.user.id}/${characterId}.jpg`;
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/portraits/${path}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": blob.type || "image/jpeg", "x-upsert": "true" }, body: blob });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(errText(j, r.status)); }
  return `storage:portraits/${path}`;
}
export async function downloadPortrait(ref) {
  const t = await token(), path = String(ref).replace(/^storage:/, "");
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${path}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}` } });
  if (!r.ok) throw new Error(`Retrato: ${r.status}`);
  const b = await r.blob();
  return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
}
/** Borra entradas sueltas del historial por su id */
export function deleteEvents(characterId, uids) {
  if (!uids.length) return Promise.resolve();
  const list = uids.map(u => `"${String(u).replace(/"/g, "")}"`).join(",");
  return rest(`events?character_id=eq.${q(characterId)}&uid=in.(${q(list)})`, { method: "DELETE" });
}
