# Hoja de ruta 3.31 a 3.40

Diez etapas sobre la rama `feat/roadmap-3-31-3-40`, con un commit por etapa. Nada se fusiona en `main` ni se publica sin autorización. Si el trabajo se interrumpe, este archivo dice dónde seguir.

Fuentes: JJK 5e V.6, Creeps and Curses V.3.1 y CT Reversals (texto actual de Drive, 23 de diciembre de 2026). Cambio respecto a la copia anterior: solo Beguiling Tactics.

Cómo se etiqueta cada comprobación: **estático** (lectura del código y auditorías), **unitario** (Node), **emulador** (dnd5e y Midi-QOL simulados), **navegador**, **Foundry real** y **pendiente** (la tiene que hacer una persona). Hasta ahora **ninguna etapa se ha probado en Foundry real**.

## Punto de partida (3.30.0)

| Compendio | Total | Automatizado | Parcial | Asistido | Manual |
|---|---|---|---|---|---|
| Técnicas innatas | 586 | 360 | 141 | 1 | 3 |
| Dotes | 397 | 186 | 175 | 2 | 34 |
| Rasgos de clase | 142 | 100 | 19 | 0 | 4 |
| Equipo | 150 | 55 | 25 | 0 | 8 |
| Orígenes | 48 | 27 | 3 | 0 | 3 |
| Trasfondos | 22 | 16 | 0 | 0 | 1 |

1919 pruebas de Node y 1726 actividades en el emulador, sin errores.

## Etapa 1 · 3.31.0 · Reduced Output por origen

- **Estado:** hecha.
- **Problemas encontrados:**
  - La recuperación por minutos quitaba los seis niveles de Sealing Cube.
  - Sealing Cube no preguntaba si se sellaba el output.
  - Soul Punch figuraba como automatizado y nunca aplicaba Reduced Output.
  - DAE marca los efectos como caducados y los conserva durante el combate. El módulo solo limpiaba al borrarlos: los dominios, el agotamiento del burnout y los puntos de golpe temporales no terminaban.
- **Corrección:** cada origen guarda sus niveles, quién los puso, el efecto, cuándo y cómo se recuperan. El total se calcula y los datos de las actividades no cambian. Los personajes anteriores conservan su total sin fechas inventadas.
- **Archivos:** `scripts/jjk5e-output-engine.mjs`, `scripts/jjk5e-output-wiring.mjs`, `scripts/jjk5e.js`, `scripts/jjk5e-rct-lookup.mjs`.
- **Reglas:** V.6, Maximum Output y Reduced Output; Sealing Cube; Maximum: Soul Punch; Black Flash; Technique Burnout.
- **Ambigüedades:** el manual no dice qué origen baja con un Black Flash: baja un nivel y el cubo queda para el final. La reducción de área en líneas y conos se deja como estaba. Un descanso también quita el sobreuso, porque dura más de nueve minutos sin gastar EM.
- **Pruebas:** `tests/output-engine.test.mjs` (unitario) y `tests/emulator-3-31.test.mjs` (emulador).
- **Pendiente:** Foundry real, con la guía `docs/testing/prueba-en-vivo-3-31.md`.
- **Riesgo:** un efecto del módulo que otra herramienta marque como caducado se borra. DAE en modo «suppress» se respeta.
