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

## Etapa 2 · 3.32.0 · Economía de acciones y multijugador

- **Estado:** hecha en Node y en el emulador.
- **Problemas encontrados:**
  - Dos clics seguidos pagaban dos veces y saltaban el límite por turno y la acción.
  - Deshacer restauraba una copia completa de los límites y borraba usos posteriores.
  - Deshacer no devolvía la acción, la reacción ni los contadores.
  - Un segundo DJ que no era el activo ejecutaba la acción en su cliente, donde se descartaba.
  - Diez actividades que reemplazan un ataque no gastaban ninguno.
  - Siete actividades «una vez por turno» no tenían límite.
- **Archivos:** `scripts/jjk5e-operations.mjs`, `scripts/jjk5e-limit-wiring.mjs`, `scripts/jjk5e-limit-rules.mjs`, `scripts/jjk-technique-trackers.mjs`, `scripts/jjk5e.js`.
- **Pruebas:** `tests/operations.test.mjs` (unitario) y `tests/emulator-3-32.test.mjs` (emulador).
- **Pendiente:** latencia real, GM que se desconecta a mitad de un uso y tokens no vinculados con dos navegadores (`docs/testing/prueba-en-vivo-3-32.md`).
- **Riesgo:** dos clientes que pagan en el mismo instante todavía pueden coincidir si «Autoridad de EM del DJ» está desactivada; la reserva es por cliente.

## Etapa 3 · 3.33.0 · Ten Shadows, Dark and Light y Limitless

- **Estado:** hecha en Node y en el emulador, con los límites de abajo.
- **Problemas encontrados:** Infinity no hacía nada contra ataques ni salvaciones; Hyperspeed, Light Speed y Dark Vortex dejaban a mano reglas exactas; Spatial Skirmishing no tenía su límite por turno; el ritual no registraba quién participó.
- **Comprobado sin cambios:** costes y requisitos de los diez shikigami, dos Divine Dogs y Rabbit Escape como un solo grupo, límite de medio nivel, exclusión de caídos y de Mahoraga y Rabbit Escape en Totality, movimiento de la esfera de Lapse Blue.
- **Warrior de nivel 8** (dos ataques, Carisma 20, Immense Cursed Energy, Genius, Irradiated Light): el constructo gasta la acción adicional y sus dos ataques comparten una acción.
- **Archivos:** `scripts/jjk5e-infinity.mjs`, `scripts/jjk5e-ritual.mjs`, `scripts/jjk5e-feat-wiring.mjs`, `scripts/jjk5e-feat-rules.mjs`.
- **Reglas:** V.6, Limitless y Ten Shadows; Creeps and Curses V.3.1, Dark and Light.
- **Ambigüedades:** Infinity al esquivar puede cubrir a las criaturas a tu alcance; no se automatiza porque el jugador elige a quién.
- **Pruebas:** `tests/emulator-3-33.test.mjs`.
- **A mano:** panel de Defensive Constructs, objetos destruidos, Chimerafication, órdenes a los shikigami.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-33.md`, sobre todo el orden de Infinity con otras reacciones de Midi-QOL.

## Etapa 4 · 3.34.0 · Vengeful Spirit, Copy y Blood Manipulation

- **Estado:** hecha en Node y en el emulador, con los límites de abajo.
- **Problemas encontrados:** la sangre era un solo número sin caducidad; Rot no podía pagar con bolsas; Blood Production no pagaba nada; Contagious Luck no gastaba Great Luck; Technique Storage no daba usos adicionales; Piercing Blood se podía usar con las alas.
- **Comprobado sin cambios:** Partial Manifestation (1d12 cortante; 1, 2 y 3 ataques a niveles 1, 6 y 11; 1 EM por turno, no por ataque; bloqueada con el espíritu fuera); Mimicry (CD de EM + 2, 3 EM, límite por modificador, usos por competencia, doble con una parte del cuerpo, coste base, sin dominios ni invocaciones de CR 5 o más); Pachinko Fever (cada tirada, multiplicador y Jackpot se cuenta una vez).
- **Migración:** la sangre anterior pasa a una bolsa sin fecha. Es repetible y no borra nada.
- **Archivos:** `scripts/jjk5e-blood-bags.mjs`, `scripts/jjk-technique-trackers.mjs`, `scripts/jjk5e-feat-wiring.mjs`, `scripts/jjk5e.js`.
- **Pruebas:** `tests/blood-bags.test.mjs` y `tests/emulator-3-34.test.mjs`.
- **A mano:** Bloodbath con PG de otras criaturas; sacar una copia guardada del espíritu.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-34.md`.

## Etapa 5 · 3.35.0 · Dotes

- **Estado:** hecha en Node y en el emulador para las dotes con resolución determinista. Quedan dotes parciales y manuales.
- **Matriz de dotes:** de 186 automatizadas, 175 parciales, 2 asistidas y 34 manuales (3.30) a 208, 153, 2 y 34.
- **Problemas encontrados:** cinco dotes atacaban sin el arma; Bloodlust mejoraba todos los ataques; nueve efectos había que encenderlos a mano; Sapping Roots, Laugh Track, Lasting Laughs, Shrine of The Gods, Contagious Luck y Judgeman no hacían nada; tres notas describían como manual algo ya automático (Heavy Armor Master, Shooting Star, la duración del vuelo).
- **Archivos:** `scripts/jjk5e-feat-wiring.mjs`, `scripts/jjk5e-feat-rules.mjs`, `scripts/jjk5e-save-edges.mjs`, `scripts/jjk5e.js`.
- **Pruebas:** `tests/emulator-3-35.test.mjs`.
- **Siguen manuales:** las que eligen otra dote (cuatro), las de creación entre sesiones, las narrativas y los ejemplos de Creeps and Curses para el DJ (ocho).
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-35.md`.

## Etapa 6 · 3.36.0 · Dominios y RCT

- **Estado:** hecha en Node y en el emulador.
- **Problemas encontrados:** el choque no avanzaba en combates sin escena; 0.2 Second Expansion dependía de DAE para terminar; un dominio quedaba abierto sin aviso si su usuario caía; la curación no decía su coste ni la reserva.
- **Comprobado en el emulador:** dos y tres dominios con igual refinamiento; 20 y 100 puntos de diferencia; barrera destruida; recarga; doble cierre con un solo burnout; Falling Blossom Emotion suspende el golpe seguro solo mientras dura.
- **Comprobado antes y sin cambios** (`tests/domain-*.test.mjs`, `tests/clash-*.test.mjs`, `tests/rct-*.test.mjs`, `tests/emulator-3-25-3.test.mjs`): dominios no letales, sin barrera e incompletos; Simple Domain, Hollow Wicker Basket y Domain Amplification; recuperación sin DJ; reservas y límites de RCT de Support Specialist 5, 6, 11, 17 y 20; curación a aliados; heridas del alma y extremidades.
- **Archivos:** `scripts/jjk5e.js`.
- **Pruebas:** `tests/emulator-3-36.test.mjs`.
- **Ambigüedades:** muerte o inconsciencia de quien mantiene el dominio.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-36.md`; pérdida del DJ a mitad de un choque con dos navegadores.

## Etapa 7 · 3.37.0 · Movimiento y compatibilidad

- **Estado:** hecha en Node y en el emulador. La compatibilidad con módulos se revisó leyendo su código, no ejecutándolos.
- **Problemas encontrados:** hexágonos con las ocho direcciones de la cuadrícula cuadrada; choques con criaturas a otra altura; tokens grandes que se metían en la pared por las esquinas; dos objetivos en línea chocaban entre sí; un empuje en tu turno contaba como tu movimiento; deshacer un movimiento activaba otra vez una trampa de Active Tile Triggers; el empuje de una copia de Multilevel Tokens se perdía.
- **Comprobado en el emulador:** cuadrícula cuadrada, hexagonal y sin cuadrícula; elevación; tokens de 3×3; pared; borde de escena; varios objetivos; un solo movimiento y un solo aviso de choque por empuje.
- **Módulos leídos:** Monk's Active Tile Triggers 14.01, Multilevel Tokens 1.7.0, Point of Interest Teleporter 0.3.0, Beneos, Vision 5e 3.2.3, Sequencer, Token Magic FX y Midi-QOL. Point of Interest Teleporter y Vision 5e no escuchan el movimiento de tokens en sus ganchos.
- **Archivos:** `scripts/jjk5e-table-rules.mjs`, `scripts/jjk5e-table-wiring.mjs`, `scripts/jjk5e.js`, `scripts/jjk-technique-trackers.mjs`.
- **Pruebas:** `tests/emulator-3-37.test.mjs` y `tests/table-rules-3-29.test.mjs`.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-37.md`: puertas, niveles nativos de Foundry 14 y los módulos en ejecución.

## Etapa 8 · 3.38.0 · Rendimiento

- **Estado:** hecha con medidas simuladas en Node. No hay medidas en Foundry real.
- **Escenario:** diez rondas, una técnica por personaje y turno, en el mismo equipo y con el mismo guion. 3.30.0 frente a 3.38.0, mediana de tres ejecuciones.

| Escenario | Usar una técnica (ms) | Pasar turno (ms) | Diez rondas (ms) | Lecturas de tamaño de la pantalla | Escrituras de actor |
|---|---:|---:|---:|---:|---:|
| 1 personaje y 1 enemigo | 10.0 → 7.0 | 0.47 → 0.50 | 150 → 112 | 340 → 5 | 31 → 32 |
| 6 personajes y 6 enemigos | 9.3 → 7.0 | 0.44 → 0.41 | 590 → 478 | 1415 → 5 | 155 → 160 |
| 20 tokens | 8.5 → 7.2 | 0.30 → 0.38 | 569 → 503 | 1410 → 5 | 155 → 160 |
| 40 tokens | 8.4 → 7.4 | 0.29 → 0.36 | 632 → 613 | 1430 → 5 | 155 → 160 |
| 60 tokens | 8.3 → 7.2 | 0.33 → 0.44 | 697 → 729 | 1460 → 5 | 155 → 160 |
| 60 tokens y 400 actores más en el mundo | 8.3 → 7.1 | 0.45 → 0.55 | 820 → 838 | 1495 → 5 | 155 → 160 |

- **Qué se midió además:** arranque, creación de personajes y dibujo de las tablas de técnica (486 paneles y ventanas en alrededor de un segundo), sin diferencias mayores que el ruido.
- **Lo que mejora:** usar una técnica tarda entre un 12 y un 30 % menos, y casi desaparecen las lecturas de tamaño, que en un navegador obligan a recalcular la página.
- **Lo que no mejora:** pasar turno cuesta hasta 0,11 ms más por las comprobaciones añadidas desde la 3.31.0. Con 60 tokens, el total de diez rondas queda igual o hasta un 5 % peor.
- **Escrituras:** la 3.32.0 añadió una escritura por uso para poder deshacer. La 3.38.0 quita otra, así que el total vuelve a ser casi el de la 3.30.0.
- **Memoria:** el emulador no da una cifra fiable. Las colecciones que crecían por ataque tienen ahora un límite.
- **Archivos:** `scripts/jjk5e.js`, `scripts/sealed-ink-events.mjs`, `scripts/jjk-fx.mjs`, `scripts/jjk-combat-ce.mjs`, `scripts/jjk-setup.mjs`, `tools/emulator/bench.mjs`.
- **Pruebas:** `tests/emulator-3-38.test.mjs`.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-38.md`: fotogramas, memoria y sockets.

## Etapa 9 · 3.39.0 · Sealed Ink y calidad de vida

- **Estado:** hecha en Node, en el emulador y en Chrome con la página de pruebas de la interfaz.
- **Añadido:** estado del turno, efectos activos con botón para terminar, invocaciones, vista previa, historiales y resumen de descansos, en el panel y en el Combat HUD.
- **Tablas de las 81 técnicas:** `tools/ui-qa/technique-tables.mjs` pulsa cada botón y comprueba su actividad, sus textos en español y que no quede una fórmula sin resolver.
- **Tamaños probados en Chrome:** 360, 480, 600, 768, 1024, 1280 y 1920 px, cada uno al 100, 125 y 150 %. 63 casos, sin hallazgos. La prueba nueva de palabras partidas encontró 72, ya corregidas.
- **Ya existía y se conserva:** favoritos, recientes, buscador, contadores, reinicio, etiquetas de automatización, atajos de teclado y el puente con BG3 HUD.
- **Archivos:** `scripts/sealed-ink-live.mjs`, `scripts/sealed-ink-combat.mjs`, `scripts/sealed-ink-events.mjs`, `scripts/jjk5e.js`, `styles/sealed-ink.css`.
- **Pruebas:** `tests/emulator-3-39.test.mjs` y `node tools/ui-qa/run.mjs --case=sizes`.
- **Límites:** el historial pierde lo que se borra del chat. La página de pruebas no carga los estilos de Foundry.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-39.md`.

## Etapa 10 · 3.40.0 · Inspector, Emulador 2.0 y auditoría final

- **Estado:** hecha en Node y en el emulador.
- **Inspector:** `scripts/jjk-actor-inspector.mjs`. Leer no escribe nada (probado). Las reparaciones se repiten sin efecto y se deshacen.
- **Emulador 2.0** (`tools/emulator/combat.mjs`, semilla 1): 365 combates de diez rondas, 14 600 turnos, 18 379 usos, 3646 reacciones, 290 invocaciones, 51 dominios, 365 caídas a 0 PG y 343 usos cancelados. Cero errores, cero valores sin resolver, cero PG o EM fuera de límite y cero transacciones o dominios abiertos al final. Los seis combates repetidos dieron el mismo resultado.
- **Cobertura:** 81 técnicas, siete clases, dos subclases, nueve niveles, 586 rasgos de técnica, 397 dotes, 142 rasgos de clase, 150 objetos y 51 rasgos de origen están en algún personaje. 934 objetos distintos se usaron al menos una vez.
- **Límites del emulador:** 14 258 intentos fueron rechazados por las reglas del módulo (sin EM, acción gastada, requisito que falta). Solo hubo dos Black Flash, porque salen de la tirada; sus reglas se prueban aparte. Ocho criaturas del compendio de dnd5e se sustituyen por otra. No mide lienzo, red ni varios clientes a la vez.

- **Auditoría del emulador** (`audit.mjs`): 1728 actividades en cinco pasadas (Midi sí y no, DJ y jugador, inglés y español), arranque en ocho perfiles y siete clases del 1 al 20 y vuelta. Cero errores.
- **Técnicas enteras** (`kits.mjs`): niveles 5, 10, 17 y 20, 2776 usos y 731 botones de tarjeta. Cero errores.
- **Auditoría universal:** 527 archivos, 516 enlaces, 19 macros, 2779 textos por idioma, 1415 referencias a actividades, 172 usos de ajustes, 104 ventanas, 225 carpetas y 14 consultas entre clientes, sin errores.
- **Pruebas:** `tests/emulator-3-40.test.mjs` y `tests/emulator-2.test.mjs`.
- **Pendiente:** Foundry real con `docs/testing/prueba-en-vivo-3-40.md`.

## Commits y suites completas

| Versión | Commit | Suite completa antes del commit |
|---|---|---|
| 3.31.0 | `3358d009` | 1933 pasan |
| 3.32.0 | `df28d065` | 1948 pasan |
| 3.33.0 | `9f6d3f91` | 1953 pasan |
| 3.34.0 | `88e4412a` | 1962 pasan, 1 corregida y repetida |
| 3.35.0 | `6c103120` | 1967 pasan, 4 corregidas y repetidas |
| 3.36.0 | `bdf8bd1b` | 1975 pasan, 1 corregida y repetida |
| 3.37.0 | `e765309e` | 1982 pasan |
| 3.38.0 | `9e804d68` | 1985 pasan |
| 3.39.0 | `362172e1` | 1986 pasan, 2 corregidas y repetidas |
| 3.40.0 | el siguiente a `362172e1` | 1993 pasan |

## Matriz inicial y final

| Grupo | 3.30.0 (automática / parcial / asistida / manual) | 3.40.0 |
|---|---|---|
| Rasgos de técnica | 360 / 141 / 1 / 3 | 363 / 138 / 1 / 3 |
| Dotes | 186 / 175 / 2 / 34 | 208 / 153 / 2 / 34 |
| Rasgos de clase | 100 / 19 / 0 / 4 | 101 / 18 / 0 / 4 |

Un rasgo «parcial» funciona, pero deja una decisión o un paso al DJ o al jugador. El módulo no está completamente automatizado.

## 3.41.0 · Auditoría completa
Ventanas, diálogos, tarjetas, tablas, botones y números de los compendios. Ver `CHANGELOG.md` y `docs/testing/prueba-en-vivo-3-41.md`.

## 3.42.0 · Acciones que piden un estado previo
69 escenarios nuevos en el emulador y correcciones de contadores y acciones adicionales. Ver `CHANGELOG.md` y `docs/testing/prueba-en-vivo-3-42.md`.

## 3.43.0 · Fate
La técnica completa: hilos entre criaturas, los siete Fates, puntos de destino, Destined Foe, Freedom y dotes. Ver `CHANGELOG.md` y `docs/testing/prueba-en-vivo-3-43.md`.

## 3.44.0 · Técnicas avanzadas, primera entrega
Iniciativa 20 de los dominios, reacciones al daño y otros rasgos parciales. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.45.0 · Técnicas y dotes, segunda entrega
27 rasgos completados y 13 mejorados. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.46.0 · Cinco técnicas complejas
Ten Shadows, Vengeful Spirit Manipulation, Limitless, Dark and Light y Uzumaki. 16 rasgos pasan a automáticos. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.47.0 · Marionetas, clones, garras y sesiones
35 rasgos pasan a automáticos y 8 mejoran sin llegar a serlo. Quedan parciales sobre todo los que piden una decisión del DJ. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.48.0 · Agarres, ciempiés y remates
8 rasgos de técnica y 15 dotes pasan a automáticos. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.49.0 · Sombras, inversiones y aguantar a 0
19 rasgos de técnica, 13 dotes y 7 rasgos de clase pasan a automáticos. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.50.0 · Herramientas malditas
16 objetos, 2 técnicas, 4 dotes y 1 rasgo de clase pasan a automáticos. Seguimiento en `docs/advanced-technique-automation.md`.

## 3.51.0 · Auditoría de las 81 técnicas innatas y sus inversiones
86 rasgos corregidos en 51 técnicas. Dominios que actúan mientras están abiertos, auras, EM temporal y dados del manual.

## 3.51.1 · Corrección de fallos
Actualización de personajes, turnos hacia atrás, nombre de Soul Awareness y restos de dominios cerrados sin DJ.

## 3.52.0 · Deshacer un uso, ficha y división del script
Deshacer completo desde la tarjeta, tarjeta JJK de la ficha más corta y 15 módulos por tema.

## 3.52.1 · Tablas en ventanas estrechas y deshacer
Revisión de cada ventana al cambiar de tamaño, vistas amplia y compacta, historial de EM del monitor y dos correcciones del deshacer.

## 3.52.2 · Límites del deshacer
Reabrir dominios cerrados por un uso, EM temporal de dominio y pérdidas de PG máximos que suman varios usos.

## 3.52.3 · Dominios al deshacer y emulador
Apertura deshecha sin restos en la escena, choques que siguen al reabrir y las 1040 actividades de técnica probadas en combate.

## 3.52.4 · Deshacer contadores, inspiración y límites por turno
Marcas y contadores de personaje y objeto, inspiración, agotamiento, EM máxima permanente y consecuencias que ya no aparecen al deshacer.

## 3.53.0 · Resultados que cambian, reacciones a tiempo y rasgos rápidos
Tandas 1 y 2 de la revisión de los rasgos parciales y manuales. Quedan las tandas 3 (elegir y repartir), 4 (zonas de daño), 5 (versiones menores) y 6 (cambios de cuerpo).

## 3.54.0 · Estabilidad y transacciones
Primera de las cuatro versiones pedidas. Sigue la 3.55.0 con las técnicas innatas.

## 3.55.0 · Técnicas innatas
Segunda de las cuatro versiones pedidas. Sigue la 3.56.0 con las dotes.

## 3.56.0 · Dotes
Tercera de las cuatro versiones pedidas. Sigue la 3.57.0 con las reacciones.

## 3.57.0 · Reacciones
Última de las cuatro versiones pedidas. Falta la prueba en Foundry real de las cuatro.
