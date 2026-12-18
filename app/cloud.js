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
