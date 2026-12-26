# Emulador JJK5e

Prueba el módulo sin abrir Foundry. Carga los 17 `esmodules` de `module.json`, en su orden, dentro de un mundo simulado con DOM (jsdom). Usa el simulador de `tests/harness/foundry-mock.mjs` para documentos, hooks, dados y ajustes, y `dnd5e-lite.mjs` para la parte de D&D 5e.

## Capa dnd5e (`dnd5e-lite.mjs`)

Reproduce lo que el módulo usa de dnd5e 6, con los mismos hooks y en el mismo orden:

| Área | Qué hace |
|---|---|
| `CONFIG.DND5E` | Características, habilidades, tipos de daño, condiciones, tipos de actividad, tamaños, escuelas, propiedades |
| Actividades | `ActivityCollection` con una clase por tipo. `use()` → `preUseActivity` → `consume()` (envuelto por los adaptadores de EM vía libWrapper) → tarjeta de uso → `postUseActivity` |
| Tiradas | `rollAttack()` (crítico con 20 natural), `rollDamage()` (duplica dados en crítico), CD de salvación y bono de ataque calculados como dnd5e |
| Actor | Modificadores, salvaciones, habilidades, competencia por nivel, CD de conjuro, CA, PG; `statuses` solo con efectos transferidos |
| Daño | `applyDamage`/`calculateDamage`: resistencias, inmunidades, vulnerabilidades, PG temporales y curación |
| Tiradas del actor | `rollSavingThrow`, `rollAbilityCheck`, `rollSkill`, `rollConcentration`, `rollDeathSave` |
| Descansos | `shortRest`/`longRest` con recuperación de usos (`recovery`) de objetos y actividades |
| Estados | `toggleStatusEffect`, `beginConcentrating`/`endConcentration` |
| Usos | `uses.max` con fórmula, calculado como dnd5e; `uses.value` derivado |
| Hojas | Clases `CharacterActorSheet`/`NPCActorSheet` y `DocumentSheetConfig`, para que Sealed Ink registre sus hojas |
| libWrapper | Versión mínima (Midi-QOL lo exige en una mesa real) |

`--no-dnd5e` desactiva la capa y vuelve al simulador básico.

## Subidas de nivel (`advancement.mjs`)

Sigue el `AdvancementManager` de dnd5e 6.1.2: trabaja sobre un clon del actor, crea los pasos por nivel (`forLevelChange`, `forNewItem`, `forDeletedItem`), aplica cada avance y termina con `dnd5e.preAdvancementManagerComplete` → actualización en bloque → `dnd5e.advancementManagerComplete`.

| Avance | Qué hace |
|---|---|
| HitPoints | Media del dado (máximo en el nivel 1 de la clase original); sube los PG actuales con dado + CON |
| ItemGrant / ItemChoice | Añade los objetos desde el compendio real (`data/*.json`) |
| AbilityScoreImprovement | +2 a la característica más alta bajo su tope, o la dote elegida |
| Trait | Salvaciones, habilidades, armaduras, armas, idiomas, resistencias |
| Subclass | Primera subclase de la clase, o la elegida |
| ScaleValue | `@scale.<clase>.<id>` en los datos de tirada (la reserva de EM depende de esto) |
| Size | Tamaño de la raza |

Los flujos de ASI, ItemChoice, ItemGrant, Subclass y Trait se renderizan con un DOM mínimo, así que los hooks `renderAbilityScoreImprovementFlow`, `renderItemChoiceFlow` y demás del módulo se ejecutan. Para elegir: `world.choose({ "Innate Technique": [uuid], AbilityScoreImprovement: { type: "asi", assignments: { con: 2 } } })`, o en la CLI `--technique` y `--asi con=2`.

No se emulan los avances propios de los objetos concedidos (dnd5e los añade como pasos extra) ni la reconfiguración de elecciones.

## Midi-QOL (`midi-lite.mjs`)

Basado en el código de Midi-QOL 14.7.4 (MIT). Con Midi activo, cada actividad usa una subclase Midi cuyo `use()` sigue `MidiActivityMixin#use`, y el `Workflow` recorre los estados de Midi:

Start → AoETargetConfirmation → ValidateRoll → PreambleComplete → WaitForAttackRoll → AttackRollComplete → WaitForDamageRoll → DamageRollComplete → WaitForSaves → SavesComplete → AllRollsComplete → ApplyDynamicEffects → RollFinished → Cleanup → Completed

En cada transición dispara `midi-qol.pre<Estado>` y `midi-qol.post<Estado>`, que pueden cancelarla, con las variantes `.<uuid>` y `premades`. También dispara los hooks con nombre que usa el módulo: `preItemRollV2`, `targetingComplete`, `preAttackRoll`, `preAttackRollConfig`, `hitsChecked`, `AttackRollComplete`, `preDamageRoll`, `DamageRollComplete`, `preCheckSaves`, `preTargetSave`, `postCheckSaves`, `preTargetDamageApplication` y `RollComplete`. El ataque se compara con la CA, el crítico duplica dados, una salvación superada reduce el daño a la mitad. El daño se calcula una vez, con las opciones de `processDamageRoll` (solo nombran la tarjeta), y se aplica con una copia de ellas y sin recalcular, como `createReverseDamageCard`. Incluye `workflow.damageList`, la API de acciones y reacciones (`MidiQOL.hasUsedReaction`, etc.), `applyTokenDamage` y `createEffects`.

Los ajustes están en `world.midiConfig` (por defecto, automatización completa). Igual que Midi, si un hook sigue cancelando el workflow corta a las 250 transiciones y registra un error.

No se emulan las macros OnUse/DamageBonus, las plantillas, los avisos de reacción, las tiradas de concentración ni las duraciones especiales de DAE.

## Instalación (una vez)

```bash
npm install --no-save --ignore-scripts jsdom@26.1.0
```

Requiere Node 22. La CLI se relanza sola con `--experimental-vm-modules`.

## Comandos

| Comando | Qué hace |
|---|---|
| `node tools/emulator/emu.mjs boot` | Carga todo (Foundry 14, dnd5e 6.1, Midi activo) e informa por script: errores, avisos y hooks registrados. |
| `node tools/emulator/emu.mjs matrix` | Arranca los 8 perfiles (v14/v13 × Midi sí/no × DJ/jugador). Una línea por perfil. |
| `node tools/emulator/emu.mjs list "Antigravity"` | Lista las actividades de un objeto de `data/*.json`. |
| `node tools/emulator/emu.mjs use "Antigravity" "Fall"` | Usa una actividad con un PJ de nivel 20 y 200 EM. Muestra CD, bono de ataque, EM antes/después, chat, avisos y errores. |
| `... use "Objeto" "Actividad" --roll --target` | Además pulsa los botones de la tarjeta (ataque, daño o curación) y aplica el daño a un muñeco PNJ de 100 PG. |
| `... use ... --resist fire,cold` | El muñeco resiste esos tipos de daño. |
| `node tools/emulator/emu.mjs save wis 15` | Tirada de salvación contra CD 15. |
| `node tools/emulator/emu.mjs damage 30 fire` | Aplica 30 de daño de fuego al PJ con `applyDamage`. |
| `node tools/emulator/emu.mjs rest long "Objeto"` | Gasta usos y EM, descansa y muestra qué se recuperó. |
| `node tools/emulator/emu.mjs sheet "Antigravity"` | Renderiza todas las pestañas de la ficha (Sealed Ink + pestaña JJK) en `tools/emulator/out/sheet.html`. `--native` usa la hoja de dnd5e. |
| `node tools/emulator/emu.mjs level "Juggernaut" 5 --technique "Antigravity" --down` | Personaje nuevo: añade la clase con el `AdvancementManager`, sube con `api.levelUp` del módulo y baja una vez. Muestra PG, EM, objetos y flujos. |
| `node tools/emulator/emu.mjs smoke --pack jjk5e-feats` | Usa cada actividad del compendio con `activity.use()` y lista los errores. Sin `--pack`, todos (unos 6 minutos). |
| `node tools/emulator/emu.mjs repl` | Consola interactiva con el mundo cargado. |

### Opciones

| Opción | Efecto |
|---|---|
| `--profile v14` / `v13` | Foundry 14.371 + dnd5e 6.1.2 (por defecto) o Foundry 13 + dnd5e 5.3.3. |
| `--nomidi` | Midi-QOL y DAE desactivados. |
| `--player` | El usuario es un jugador; el DJ está conectado. |
| `--lang es` | Textos de `lang/es.json`. |
| `--with mod1,mod2` | Marca otros módulos como activos. Sus API no se emulan. |
| `--also "Objeto"` | Añade otro objeto al PJ de prueba (con `use`). |
| `--dice 20,4` | Resultados fijos para los próximos dados. |
| `--answers true,false` | Respuestas para los diálogos de confirmación, en orden. |
| `--chat [archivo.html]` | Escribe una vista previa del chat con el CSS Sealed Ink real. Por defecto: `tools/emulator/out/chat.html`. |
| `--json` | Salida en JSON. |
| `--first-run` | Ejecuta la importación del primer arranque. Falla por límites del emulador, no del módulo. |
| `--random` | Dados al azar. Por defecto, cada dado da su media redondeada hacia arriba. |
| `--out archivo.html` | Ruta de la vista previa de `sheet`. |
| `--no-dnd5e` | Sin la capa dnd5e. |

El código de salida es 1 si algo lanzó un error o escribió un error en consola. Sirve para CI.

## Auditoría (`audit.mjs`)

`node tools/emulator/audit.mjs` (unos 4 minutos; `--quick` en unos 25 segundos) recorre:

- el arranque en las 8 combinaciones;
- todas las actividades con Midi y sin Midi, como DJ y como jugador, y en español;
- las 7 clases del nivel 1 al 20 y de vuelta al 1, con descansos, ficha y combate.

Informa de:

- errores y avisos agrupados por tipo;
- EM gastada frente a la del nombre, y con Midi frente a sin Midi;
- qué hooks cancelan qué (archivo:línea), y si un `false` llega tarde a un hook síncrono;
- claves de traducción que faltan;
- workflows de Midi que no terminan y actividades encadenadas que no se lanzan.

Escribe `tools/emulator/out/audit.md` y `audit.json`.

## Combates con semilla (`combat.mjs`)

`node tools/emulator/combat.mjs` (unos 10 minutos) juega 365 combates de diez rondas con dos personajes. Cada par técnica × clase, técnica × nivel y clase × nivel aparece al menos una vez, y cada dote, rasgo de origen y objeto está en algún personaje. Alterna Midi, DJ o jugador y reglas opcionales.

Cada combate incluye acciones, reacciones, un personaje a 0 PG que se recupera, un uso cancelado, una desconexión, un dominio cerrado, la EM agotada y un descanso largo. Tras cada turno comprueba errores, valores sin resolver y los límites de PG y EM.

| Opción | Efecto |
|---|---|
| `--runs 20` | Solo los primeros 20 combates. |
| `--seed 7` | Otra semilla: otros dados, otras decisiones y otro reparto. |
| `--only 12` | Solo el combate 12, para repetir un fallo. |
| `--repeat 6` | Juega otra vez los 6 primeros y exige el mismo resultado. |
| `--json archivo.json` | Guarda el informe completo. |

Son pares, no todas las combinaciones de tres. Los niveles son 1, 5, 6, 8, 10, 11, 15, 17 y 20.

## Rendimiento (`bench.mjs`)

`node --experimental-vm-modules --no-warnings tools/emulator/bench.mjs [--json] [--writes]` mide en Node el tiempo del módulo, sus escrituras y sus lecturas de tamaño. Sirve para comparar dos versiones en el mismo equipo (copia el archivo en la otra). No mide el lienzo, la red ni los fotogramas por segundo.

## Acciones que piden un estado previo (`scenarios.mjs`)

`node tools/emulator/scenarios.mjs [--user player] [--no-midi] [--only "Miracle"] [--verbose]` prepara lo que pide cada acción (dominio abierto, criatura a 0 PG, un Milagro guardado) y comprueba que funciona. Los casos están en `scenarios-list.mjs`. Con `--user player`, el cliente del DJ también oye lo que escribe el del jugador (`gmClient`).

## Técnicas enteras (`kits.mjs`)

`node tools/emulator/kits.mjs` juega cada técnica innata con todos sus rasgos dentro de un combate: uno por turno, dos vueltas, 12 rondas más, fin del combate y descanso largo.

Lo que ese orden no alcanza se prueba después en un combate propio, con lo que pueda necesitar: un arma, el dominio abierto, un aliado como objetivo, un espíritu a 0 PG, otra acción antes (`SCENES`), o el estado concreto que pide (`STATES`). `WHY=1` muestra cada intento y el motivo del rechazo.

| Opción | Efecto |
|---|---|
| `--levels 1,3,6,11,18` | Niveles del personaje (por defecto, 18). Cada nivel tarda alrededor de un minuto. |
| `--user player` | Como jugador, con el DJ conectado. |
| `--no-midi` | Sin Midi-QOL. |
| `--technique "Heart Catch"` | Solo esa técnica. |
| `--buttons` | Pulsa también todos los botones de las tarjetas. |

Falla con errores, efectos con valores sin resolver o EM fuera de sus límites. «Never used» lista las actividades que no hicieron nada y el aviso que dio el módulo; suelen necesitar un estado que ese orden no alcanza.

Usa tres ayudas de `world.mjs` que también sirven en las pruebas:

- `w.foundryExtra.openCanvas()`: escena con distancias y fichas.
- `w.foundryExtra.autoDialogs()`: responde los diálogos con su botón principal.
- `await w.startCombat(actor, enemigo)`: combate con `next()` y `end()`; `next()` avanza turnos, rondas y tiempo.

## Consola (`repl`)

```js
pj = char("Antigravity")                 // PJ de prueba con esos objetos
await use(pj, "Antigravity", "Disorienting")
d = dummy()                              // PNJ de 100 PG
await use(pj, "Antigravity", "Fall", { roll: true, target: d })
await pj.rollSavingThrow({ ability: "wis", target: 15 })
await pj.applyDamage([{ value: 10, type: "fire" }])
await pj.longRest()
await pj.toggleStatusEffect("prone")
ce(pj)                                   // { value, max }
await round(2)                           // avanza el combate a la ronda 2
world.chat; world.notes; world.errors
preview()                                // escribe tools/emulator/out/chat.html
```

## Desde una prueba

```js
import { createWorld, addCharacter, useActivity } from "../tools/emulator/world.mjs";
const world = await createWorld({ profile: "v14", midi: false });
const pj = addCharacter(world, { items: ["Antigravity"] });
const r = await useActivity(world, pj, "Antigravity");
```

Los archivos que importan `world.mjs` necesitan `node --experimental-vm-modules`. `tests/emulator-boot.test.mjs` evita ese requisito porque lanza la CLI.

## Qué emula y qué no

| Sí | No |
|---|---|
| Carga conjunta de los 17 scripts y su orden | Canvas, plantillas de área, animaciones (hay fichas en una escena, sin dibujar) |
| Ramas de Foundry 14 (`game.release.generation`) | Plantillas reales de la hoja de dnd5e (se usa un esqueleto) |
| Flujo de actividades, tiradas, daño, descansos y estados de dnd5e 6 | Espacios de conjuro, dados de golpe, invocación de fichas |
| Subidas y bajadas de nivel con el `AdvancementManager` | Avances propios de objetos concedidos |
| Workflow de Midi-QOL 14.7 (estados, hooks, impactos, salvaciones, daño) | Macros de Midi, reacciones, API de Sequencer, BG3 HUD, Token Magic |
| EM, efectos activos, chat, notificaciones, compendios | |
| Hoja Sealed Ink y pestaña JJK generadas por el módulo | CSS propio de Foundry y dnd5e (solo una aproximación) |

Confirma en Foundry todo lo que dependa de la columna derecha.
