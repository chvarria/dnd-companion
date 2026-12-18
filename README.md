# D&D Companion

Companions de partida para mis personajes de D&D (reglas 2024). Cada personaje vive en su propia carpeta y se instala como app independiente en el teléfono, con soporte sin conexión.

| Personaje | Carpeta |
|---|---|
| Herneval, mago elfo de los bosques | [`herneval/`](herneval/) |

## Instalar en el teléfono

Abre `https://chvarria.github.io/dnd-companion/` y entra al personaje.

- **iPhone (Safari):** Compartir → Agregar a inicio.
- **Android (Chrome):** menú → Instalar app.

Después de la primera visita funciona sin internet. Al entrar con tu cuenta, el progreso se guarda en el dispositivo y en la nube, y se sincroniza entre dispositivos.

## Cuenta y nube (Supabase)

- La app usa Supabase para el login (correo y contraseña) y PostgreSQL. La configuración está en `app/config.js`; la clave publicable es pública por diseño.
- El esquema vive en `supabase/migrations/`. En un proyecto nuevo, corre esos archivos en orden en el SQL Editor (o con `supabase db push`).
- Tablas: `characters` (estado y definición), `events` (historial), `snapshots` (versiones guardadas), `journal` (notas de aventura), `user_settings` (borrador del creador y preferencias) y el bucket privado `portraits`. Cada usuario solo ve sus filas.
- Para crear la cuenta: en Supabase, *Authentication → Users → Add user* con *Auto Confirm User*, y desactiva el registro abierto.

## Agregar un personaje

1. Copia la carpeta `herneval/` con el nombre del nuevo personaje.
2. Edita sus datos en `index.html` y cambia `name`/`short_name` en `manifest.webmanifest`.
3. Cambia `CACHE` en `sw.js` (por ejemplo `nombre-v1`) y la clave `KEY` de `localStorage` en `index.html`, para que no compartan datos.
4. Agrega una tarjeta en el `index.html` de la raíz.

Cuando cambies los archivos de un personaje, sube el número de versión de `CACHE` en su `sw.js` para que los teléfonos descarguen la versión nueva.
