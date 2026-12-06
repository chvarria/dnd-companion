# D&D Companion

Companions de partida para mis personajes de D&D (reglas 2024). Cada personaje vive en su propia carpeta y se instala como app independiente en el teléfono, con soporte sin conexión.

| Personaje | Carpeta |
|---|---|
| Herneval, mago elfo de los bosques | [`herneval/`](herneval/) |

## Instalar en el teléfono

Abre `https://chvarria.github.io/dnd-companion/` y entra al personaje.

- **iPhone (Safari):** Compartir → Agregar a inicio.
- **Android (Chrome):** menú → Instalar app.

Después de la primera visita funciona sin internet. El progreso se guarda en el dispositivo; para moverlo entre dispositivos usa *Personaje → Ajustes → Copiar progreso / Pegar progreso*.

## Agregar un personaje

1. Copia la carpeta `herneval/` con el nombre del nuevo personaje.
2. Edita sus datos en `index.html` y cambia `name`/`short_name` en `manifest.webmanifest`.
3. Cambia `CACHE` en `sw.js` (por ejemplo `nombre-v1`) y la clave `KEY` de `localStorage` en `index.html`, para que no compartan datos.
4. Agrega una tarjeta en el `index.html` de la raíz.

Cuando cambies los archivos de un personaje, sube el número de versión de `CACHE` en su `sw.js` para que los teléfonos descarguen la versión nueva.
