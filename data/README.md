# Datos de reglas

- `srd-5.2/` — contenido del **System Reference Document 5.2** (SRD 5.2) de Wizards of the Coast LLC, con licencia [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/legalcode). Normalizado desde los datos abiertos de [Open5e](https://github.com/open5e/open5e-api). No editar a mano: se regenera con el script.
- `i18n/es.json` — traducción al español curada para esta app. La clave es el id del SRD; si falta una entrada, la app muestra el nombre en inglés.

Regenerar la base:

```bash
node scripts/build-srd.mjs              # descarga desde GitHub
node scripts/build-srd.mjs <ruta-local> # o desde un clon de open5e-api (data/v2/wizards-of-the-coast/srd-2024)
```

Atribución: *This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.*

## Contenido propio compartido

`custom/shared.json` agrega conjuros del PHB 2024 que no están en el SRD 5.2 (solo nombre, datos básicos y una descripción breve propia). Lo usan todos los personajes; el contenido propio de cada personaje va en su JSON y tiene prioridad.
