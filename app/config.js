// ID de cliente OAuth de Google para respaldar en Drive.
// Créalo en console.cloud.google.com → APIs y servicios → Credenciales → «ID de cliente de OAuth» (Aplicación web),
// con origen autorizado https://chvarria.github.io, y habilita la Google Drive API. Pégalo aquí.
export const DRIVE_CLIENT_ID = "112437311667-qktrsjo212pvrtb3bs8n1e9h6v7rb00a.apps.googleusercontent.com";

// Supabase: PostgreSQL y login. La clave publicable es pública por diseño; la seguridad está en la regla
// de la tabla characters (cada usuario solo ve sus filas). Nunca pongas aquí la clave secret ni service_role.
export const SUPABASE_URL = "https://sgbtloyhthefnmpabzgl.supabase.co";
export const SUPABASE_KEY = "sb_publishable_63JRUwxtPeX7OJCPm29lBw_6_o67OVc";
