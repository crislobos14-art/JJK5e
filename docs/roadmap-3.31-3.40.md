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
