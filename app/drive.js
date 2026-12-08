// Respaldo en Google Drive con permiso «drive.file»: la app solo ve los archivos que ella misma crea.
// Requiere un ID de cliente OAuth (tipo «Aplicación web») autorizado para el origen de la app.
import { DRIVE_CLIENT_ID } from "./config.js";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER = "D&D Companion";
const KEEP = 10;
let token = null, tokenExp = 0, gisLoading = null, client = null;

export const configured = () => !!DRIVE_CLIENT_ID;
export const hasToken = () => !!token && Date.now() < tokenExp - 60000;

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoading) return gisLoading;
  gisLoading = new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = ok; s.onerror = () => { gisLoading = null; fail(new Error("No se pudo cargar Google (¿sin internet?)")); };
    document.head.appendChild(s);
  });
  return gisLoading;
}

/** Pide un token. Debe llamarse desde un toque del usuario la primera vez (abre la ventana de Google). */
export async function connect(hint) {
  if (!configured()) throw new Error("Falta el ID de cliente de Google");
  if (hasToken()) return token;
  await loadGis();
  return new Promise((ok, fail) => {
    client = window.google.accounts.oauth2.initTokenClient({
      client_id: DRIVE_CLIENT_ID, scope: SCOPE, hint: hint || undefined,
      callback: r => {
        if (r.error) return fail(new Error(r.error_description || r.error));
        token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) || 3600) * 1000; ok(token);
      },
      error_callback: e => fail(new Error(e?.type === "popup_closed" ? "Cerraste la ventana de Google" : "Google no respondió"))
    });
    client.requestAccessToken({ prompt: "" });
  });
}

async function api(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error("La sesión de Google venció; vuelve a conectar"); }
  if (!r.ok) throw new Error(`Drive respondió ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const q = s => encodeURIComponent(s);

async function folderId() {
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)}&fields=files(id)&spaces=drive`);
  if (res.files?.length) return res.files[0].id;
  const f = await api("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: FOLDER, mimeType: "application/vnd.google-apps.folder" })
  });
  return f.id;
}

/** Sube un respaldo y deja solo los últimos 10 de ese personaje. */
export async function upload(prefix, name, payload) {
  if (!hasToken()) throw new Error("Conecta Google Drive primero");
  const folder = await folderId();
  const boundary = "dndc" + Math.random().toString(36).slice(2);
  const meta = { name, parents: [folder], mimeType: "application/json" };
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(payload)}\r\n--${boundary}--`;
  const f = await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime", {
    method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body
  });
  const all = await list(prefix, folder);
  for (const old of all.slice(KEEP)) await api(`https://www.googleapis.com/drive/v3/files/${old.id}`, { method: "DELETE" }).catch(() => {});
  return f;
}

export async function list(prefix, folder) {
  if (!hasToken()) throw new Error("Conecta Google Drive primero");
  const fid = folder || await folderId();
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q(`'${fid}' in parents and name contains '${prefix}' and trashed=false`)}&orderBy=createdTime desc&fields=files(id,name,createdTime)&pageSize=50`);
  return res.files || [];
}

export async function download(id) {
  if (!hasToken()) throw new Error("Conecta Google Drive primero");
  return api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
}
