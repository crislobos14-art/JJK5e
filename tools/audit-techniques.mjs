/**
 * Audit EVERY innate-technique spell and its source / fallback data.
 * This is STATIC coverage, not a certification of correct Foundry execution.
 * node tools/audit-techniques.mjs [--check] [--write]
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

const SOURCE = "src/packs/jjk5e-techniques";
const FALLBACK = "data/jjk5e-techniques.json";
const REPORT = "docs/INNATE_SPELL_AUDIT.md";
const flags = new Set(process.argv.slice(2));
const pack = JSON.parse(fs.readFileSync(FALLBACK, "utf8"));
const source = new Map();
const errors = [];
for (const file of fs.readdirSync(SOURCE).filter(n => n.endsWith(".json") && !n.startsWith("_folder"))) {
  const doc = JSON.parse(fs.readFileSync(path.join(SOURCE, file), "utf8"));
  if (source.has(doc._id)) errors.push(`Duplicate source id ${doc._id}`);
  source.set(doc._id, { doc, file });
}
if (source.size !== pack.documents.length) errors.push(`Source/fallback item count differs: ${source.size} / ${pack.documents.length}`);
const statusText = {
  "utility-unresolved": "Utilidad sin efecto configurado: revisar lógica",
  "utility-with-effect": "Utilidad con efecto: comprobar activación",
  "domain-generic": "Dominio genérico: resolver propiedades particulares",
  "save-unresolved": "Salvación sin daño/efecto automático",
  "attack-no-damage": "Ataque sin daño propio: comprobar intención",
  "mechanics-present": "Mecánica configurada; falta prueba Foundry",
  "hand-automated": "Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry"
};
const rows = [];
const critical = [];
for (const item of pack.documents) {
  const id = item._id, src = source.get(id);
  if (!src) { errors.push(`Missing source id: ${id}`); continue; }
  if (src.doc.name !== item.name || src.doc.type !== item.type)
    errors.push(`Source metadata differs: ${id} ${item.name}`);
  // Foundry adds pack metadata to embedded documents in the source tree.
  const effects = doc => (doc.effects ?? []).map(({ _key, _stats, ...effect }) => effect);
  if (!isDeepStrictEqual(item.system, src.doc.system) || !isDeepStrictEqual(item.flags, src.doc.flags) ||
      !isDeepStrictEqual(effects(item), effects(src.doc)))
    errors.push(`Source/fallback mechanics differ: ${item.name} (${id})`);
  const acts = item.system?.activities ?? {};
  const sActs = src.doc.system?.activities ?? {};
  const actIds = Object.keys(acts);
  if (actIds.join("|") !== Object.keys(sActs).join("|"))
    errors.push(`Source activity ids differ: ${item.name} (${id})`);
  for (const [aid, activity] of Object.entries(acts)) {
    if (activity._id !== aid) errors.push(`Activity key != _id: ${item.name} (${aid})`);
    const sourceActivity = sActs[aid];
    if (!sourceActivity) continue;
    if (activity.type !== sourceActivity.type || activity.activation?.type !== sourceActivity.activation?.type)
      errors.push(`Source activity differs: ${item.name} (${aid})`);
    if (!["attack","check","damage","save","heal","summon","utility"].includes(activity.type))
      errors.push(`Unsupported activity type: ${item.name} (${aid})`);
    for (const fx of activity.effects ?? []) {
      if (!(item.effects ?? []).some(e => e._id === fx._id)) errors.push(`Missing referenced effect: ${item.name} (${aid})`);
    }
  }
  const costs = item.flags?.jjk5e?.ceCosts ?? {};
  const steps = item.flags?.jjk5e?.ceSteps ?? {};
  for (const [aid, cost] of Object.entries(costs)) {
    if (!acts[aid] || !Number.isFinite(Number(cost)) || Number(cost) < 0)
      errors.push(`Invalid CE cost: ${item.name} (${aid})`);
    if (Number(cost) !== Number(src.doc.flags?.jjk5e?.ceCosts?.[aid]))
      errors.push(`Source CE cost differs: ${item.name} (${aid})`);
  }
  for (const aid of Object.keys(steps)) if (!acts[aid]) errors.push(`Invalid CE scaling ref: ${item.name} (${aid})`);
  if (JSON.stringify(item.flags?.jjk5e?.selfBuffs ?? null) !== JSON.stringify(src.doc.flags?.jjk5e?.selfBuffs ?? null))
    errors.push(`Self buff source differs: ${item.name}`);
  if (JSON.stringify(item.flags?.jjk5e?.tokenSwap ?? null) !== JSON.stringify(src.doc.flags?.jjk5e?.tokenSwap ?? null))
    errors.push(`Token swap source differs: ${item.name}`);
  const shadowAttacks = item.flags?.jjk5e?.shadowAttack ?? {};
  if (JSON.stringify(shadowAttacks) !== JSON.stringify(src.doc.flags?.jjk5e?.shadowAttack ?? {}))
    errors.push(`Shadow attack source differs: ${item.name}`);
  for (const [aid, mode] of Object.entries(shadowAttacks)) {
    if (acts[aid]?.type !== "utility" || !["strike", "mortality", "merciful", "zero", "binding"].includes(mode))
      errors.push(`Invalid shadow attack activity: ${item.name} (${aid})`);
    if (mode === "binding" && ((acts[aid]?.effects?.length ?? 0) || !src.doc.effects?.some(effect => effect.flags?.jjk5e?.darkBinding)))
      errors.push(`Dark Binding must apply its own pin effect through the GM card: ${item.name}`);
  }
  const activityHandlers = ["abyssFusion", "trueMutualLovePulse", "gardenCopies", "strongerBondConfig", "antigravityShieldAlly", "lightFallActivity", "fireHeartPulse"]
    .filter(key => item.flags?.jjk5e?.[key] || src.doc.flags?.jjk5e?.[key]);
  for (const key of activityHandlers) {
    const aid = item.flags?.jjk5e?.[key];
    if (aid !== src.doc.flags?.jjk5e?.[key] || acts[aid]?.type !== "utility") errors.push(`Invalid ${key} reference: ${item.name}`);
  }
  const perfectCubeCast = item.flags?.jjk5e?.perfectCubeCast;
  if (perfectCubeCast !== src.doc.flags?.jjk5e?.perfectCubeCast ||
      (perfectCubeCast && (acts[perfectCubeCast]?.type !== "save" || item.flags.jjk5e.ceCosts?.[perfectCubeCast] !== 7)))
    errors.push(`Invalid Perfect Cube cast: ${item.name}`);
  const zeroGravity = item.flags?.jjk5e?.zeroGravityActivities ?? {};
  if (JSON.stringify(zeroGravity) !== JSON.stringify(src.doc.flags?.jjk5e?.zeroGravityActivities ?? {}))
    errors.push(`Zero Gravity source differs: ${item.name}`);
  for (const [aid, mode] of Object.entries(zeroGravity)) {
    if (acts[aid]?.type !== "utility" || !["pulse", "release"].includes(mode) || acts[aid].effects?.length)
      errors.push(`Invalid Zero Gravity card activity: ${item.name} (${aid})`);
  }
  if (item.type !== "spell") continue;
  const activityList = Object.values(acts);
  const isOnlyUtility = activityList.length > 0 && activityList.every(a => a.type === "utility");
  const unresolvedSave = activityList.some(a => a.type === "save" && !(a.damage?.parts?.length) && !(a.effects?.length));
  const unresolvedAttack = activityList.some(a => a.type === "attack" && !(a.damage?.parts?.length) && !a.damage?.includeBase);
  const declarativeMechanic = !!Object.keys(item.flags?.jjk5e?.selfBuffs ?? {}).length
    || !!Object.keys(item.flags?.jjk5e?.tokenSwap ?? {}).length;
  const unresolvedUtility = isOnlyUtility && !(item.effects ?? []).length && !declarativeMechanic && !item.flags?.jjk5e?.domain;
  const handAutomated = item.flags?.jjk5e?.automation === "automated";
  const status = handAutomated && !unresolvedSave && !unresolvedAttack ? "hand-automated"
    : unresolvedSave ? "save-unresolved" : unresolvedAttack ? "attack-no-damage"
    : Object.keys(shadowAttacks).length || activityHandlers.length || Object.keys(zeroGravity).length ? "mechanics-present"
    : item.flags?.jjk5e?.domain && isOnlyUtility ? "domain-generic"
    : unresolvedUtility ? "utility-unresolved" : isOnlyUtility ? "utility-with-effect" : "mechanics-present";
  rows.push({ item, src: src.file, status, actIds, costs });
  if (!["mechanics-present", "hand-automated"].includes(status)) critical.push({ id, name: item.name, status });
}
const counts = Object.fromEntries(Object.keys(statusText).map(k => [k, rows.filter(r => r.status === k).length]));
const techs = [...new Set(rows.map(r => r.item.flags?.jjk5e?.technique))].sort();
const esc = s => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const lines = [
  "# Auditoría estática individual de spells innatos — JJK5e",
  "",
  "> Generado desde el compendio y las fuentes. **No certifica ejecución en Foundry ni fidelidad semántica a cada regla**.",
  "",
  `- Spells examinados: **${rows.length}**; técnicas agrupadas: **${techs.length}**.`,
  `- ${statusText["utility-unresolved"]}: **${counts["utility-unresolved"]}**.`,
  `- ${statusText["utility-with-effect"]}: **${counts["utility-with-effect"]}**.`,
  `- ${statusText["domain-generic"]}: **${counts["domain-generic"]}**.`,
  `- ${statusText["save-unresolved"]}: **${counts["save-unresolved"]}**.`, 
  `- ${statusText["attack-no-damage"]}: **${counts["attack-no-damage"]}**.`,
  `- ${statusText["mechanics-present"]}: **${counts["mechanics-present"]}**.`,
  `- ${statusText["hand-automated"]}: **${counts["hand-automated"]}**.`,
  "",
  "## Interpretación",
  "",
  "- **Mecánica configurada** significa que existe una actividad de ataque/daño/salvación/curación/invocación, pero aún debe verificarse su regla, objetivo, costo, resultado, duración y comportamiento multijugador.",
  "- **Utilidad sin efecto** puede ser una decisión manual, una habilidad pasiva o una función incompleta. No se rellena con efectos inventados.",
  "- **Dominio** puede usar el motor genérico de expansión, que no implementa necesariamente las peculiaridades de cada dominio.",
  "- **Ataque sin daño propio** puede ser válido cuando su efecto depende del arma u otra actividad; requiere revisión individual.",
  "",
  "## Cursed Technique Overhaul — lote 1",
  "",
  "Validación realizada contra los PDF del proyecto, no contra una partida real de Foundry:",
  "",
  "| Técnica | Fuente revisada | Resultado de este lote | Validación |",
  "|---|---|---|---|",
  "| Dark and Light | *Creeps and Curses: 5e Expansion V.3.1*, pp. 33-35 | Se confirmaron costes, acciones, escalado, áreas, condiciones, duración, Maximum y dominio. Se conservaron las automatizaciones existentes y se fijaron sus referencias de página. Las partes que el propio compendio marca como manuales siguen sin presentarse como automáticas. | Estática + pruebas simuladas de actividades/Midi; sin Foundry real. |",
  "| Vengeful Spirit Manipulation | *JJK 5e V.6*, pp. 255-257; *CT Reversals*, p. 45 | Partial Manifestation deja de sumar incorrectamente el modificador de CE a su 1d12. Mimicry ahora ordena usar la Garra del espíritu manifestado, en vez de crear un ataque del usuario con daño inventado. Stronger Bond añade al token invocado PG temporales iguales a la mitad de los PG actuales del invocador sin modificar la plantilla ni su copia personalizada. | Estática + simulación del hook de invocación; sin IA de berserk ni Foundry real. |",
  "",
  "Seguimiento de Vengeful Spirit (V.6 pp. 255-256). Tras aplicar daño que supera nivel + modificador de EM, se tira Sabiduría CD 20 una vez por aplicación. El flujo cuenta el daño absorbido por PG temporales, comprueba el registro de invocación e indica la colocación en caso de fallo. Manifestación Parcial queda bloqueada mientras el espíritu está activo. Mimicry requiere el espíritu, un objetivo y confirmar el impacto de Garra. El DJ coloca el token y resuelve control, frenesí, Persuasión y recuperación tras morir.",
  "",
  "## Cursed Technique Overhaul — lote 2",
  "",
  "Páginas contadas desde la primera hoja de cada PDF. Creeps and Curses V.3.1 (p. 61) aporta el Nyoi Staff, un objeto aparte de las cargas de Lightning Discharge. Los tres grupos conservan automatizaciones parciales.",
  "",
  "| Técnica y fuente | Comprobado en datos o simulación | Pendiente de automatizar o comprobar en mesa |",
  "|---|---|---|",
  "| Limitless · V.6 pp. 171-174, CT Reversals p. 29 | Infinity separa activación reactiva y mantenimiento de 2 EM. Lapse Blue diferencia el uso normal de Maximum Output. Offensive Infinity escala 2d8 o 3d8 por EM hasta el modificador elegido. Reversal Red parte de 4d8 por 2 EM y suma 2d8 por cada tramo adicional hasta el doble del modificador. Unlimited Void separa la inconsciencia del deterioro y Teleportation tiene costes distintos por viajeros. | Infinity requiere adjudicar la negación, Dodge y el mantenimiento. En Blue faltan arrastre, margen de fallo, control de la plantilla y tiradas de inicio de turno. En Teleportation, el DJ mueve fichas y verifica contacto y destino. En Offensive Infinity y Red faltan empujes, choques y los efectos de Maximum Output de Offensive Infinity. En Unlimited Void, el DJ excluye las criaturas en contacto, adjudica las restricciones y retira los efectos por Greater Restoration o Wish. |",
  "| Ten Shadows · V.6 pp. 244-249, CT Reversals p. 44 | Trial distingue el ritual gratuito de la invocación pagada. Las invocaciones de una hora vencen por tiempo de mundo. Well’s Unknown Abyss calcula y cobra las copias, valida tamaño y cupos, y registra las fichas que coloca el DJ. Totality calcula las bases de la fusión y ofrece una ficha preliminar. Shadow Manipulation y Chimera Shadow Garden usan Acrobacias. Summon Dispelling calcula el coste y solicita la salvación al invocador. | El DJ confirma la victoria en solitario y la hora de ritual de Totality, transfiere rasgos y dados y enlaza la forma definitiva. También coloca y configura las fichas de Abyss. Quedan inventario, respiración, reaparición, aplicación tras Acrobacias, copias de shikigami y excepciones del dominio. En Summon Dispelling quedan la conexión de sombras, la inversión o retirada y su veto temporal. |",
  "| Mythical Beast Amber · V.6 pp. 185-187, CT Reversals p. 34 | Lightning Discharge separa las cargas por objetivo y caduca cada una al minuto. La actividad del dominio da tres a cada criatura elegible sin el tope normal. Release consume un uso sin recuperación por descanso. Cursed Claw modifica ataques desarmados durante la forma. La desactivación tira Constitución y suma el agotamiento de la etapa antes de terminar la forma. Suppression pausa el avance de etapas durante la concentración, cuenta los turnos equivalentes a la progresión normal y exige la salvación al interrumpirse. Loud Blast ofrece un seguimiento de trueno sin gastar otra acción. El Beam admite 0-4 EM adicionales. | Confirmar el impacto de Electric Energy al marcar, usar el pulso de iniciativa 20 y resolver daño de extremidades, el centro de Loud Blast, acciones extra y el avance de Suppression fuera de iniciativa. Un Release anterior a este cambio no deja historial de uso recuperable. |",
  "",
  "Seguimiento de Amber (V.6 p. 185). Lightning Body usa la característica de EM elegida al calcular la iniciativa. Los contadores de copias anteriores conservan sus reglas hasta actualizar el objeto. Las cargas antiguas sin objetivo quedan sin asignar.",
  "",
  "### Verificación en escena pendiente",
  "",
  "Repetir estas pruebas como jugador y DJ desde Innate Technique, primero con dnd5e y luego con Midi-QOL y DAE. El lote se comprobó con datos y simulación de Node.",
  "",
  "- **Teleportation (V.6 pp. 172–173).** Probar 30 pies con uno y dos viajeros. La reserva debe descontar 3 y 6 EM, y el círculo preparado 5 EM antes de modificadores. Activar la dependencia de Six Eyes y repetir con y sin el rasgo. El DJ verifica contacto y destino y mueve las fichas.",
  "- **Shadow Clones (V.6 p. 249).** Con modificador de EM +3, abrir Chimera Shadow Garden, pedir tres clones y verificar la acción adicional, el coste y la cantidad en chat. Un cuarto clon por el mismo uso debe quedar bloqueado. El DJ coloca los clones con 3 PG cada uno y prueba elegir una copia para el intercambio al recibir un golpe.",
  "- **Loud Blast (V.6 p. 187).** Desde etapa 2, repetir con acierto y fallo. Abrir el seguimiento, centrar los 15 pies en el objetivo del ataque y comprobar la salvación de Constitución, medio daño sin sordera al superar, y sordera hasta el inicio del turno del lanzador al fallar. Verificar que el seguimiento no gasta otra acción.",
  "- **Lightning Discharge y Lightning God’s Realm (V.6 pp. 185 y 187).** Marcar dos objetivos en tiempos distintos tras impactos de Electric Energy. Comprobar que se bloquean cero o varios objetivos, que las cargas vencen por separado y que la descarga gasta solo las del objetivo de la tirada. Cambiar el objetivo antes de pulsar el botón nativo de daño y repetir con Midi-QOL. Activar el pulso dos veces en la misma ronda y otra vez en la siguiente. Verificar tres cargas por pulso para criaturas elegibles dentro, incluidas las aliadas, y cero para las de fuera o protegidas por una defensa contra el impacto garantizado.",
  "- **Unlimited Void (V.6 p. 174).** Fallar la salvación inicial, avanzar 59 segundos y comprobar que la tarjeta aún no permite repetirla. Al minuto, comprobar que vence la inconsciencia y tirar Inteligencia desde la tarjeta. Un fallo conserva el deterioro y permite intentar de nuevo tras otro minuto. Un éxito retira el deterioro y no repite el daño. Repetir tras cerrar el dominio y con un token no vinculado.",
  "- **Summon Dispelling (CT Reversals p. 44).** Elegir invocaciones de VD ½ y VD 5 y comprobar descuentos de 0 y 2 EM. Tirar con quien invocó, usando su característica de EM contra la CD del lanzador. Comprobar éxito, fallo por 1–4 y fallo por 5 o más. En fallo leve, aplicar Summon Inverted a la invocación y comprobar el final del siguiente turno del lanzador. En fallo grave, el DJ retira la ficha y controla los asaltos hasta que pueda volver a convocarse.",
  "- **Desactivación de Mythical Beast Amber Release (V.6 p. 186).** Con Release activo, superar CD 15 en etapa 2 para sumar un nivel de agotamiento y fallar CD 30 en etapa 5 para aplicar seis. Comprobar que la salvación incluye las características de la etapa, que solo hay una salvación y que el agotamiento queda en la ficha.",
  "- **Mythical Beast Suppression (CT Reversals p. 34).** Acelerar hasta etapa 2 con dos rondas de progreso y activar Suppression. Comprobar que la etapa se mantiene y que debe concentrarse durante siete turnos propios. Tras completar, revisar que Release y concentración se retiren sin agotamiento. Repetir en etapa 5 y perder la concentración para verificar una sola salvación de Constitución CD 30 y la secuela correspondiente.",
  "- **Lapse Blue (V.6 p. 172).** Probar Maximum Output con modificadores de EM +4 y +5. Confirmar radio de 25 pies y 7d8 por 5 EM, concentración de un minuto y movimiento de la esfera solo con la concentración correspondiente. El DJ mueve la plantilla y las criaturas y resuelve las salvaciones de inicio de turno y el margen de fallo.",
  "- **Cursed Claw (V.6 p. 187).** Durante Release, atacar con un golpe desarmado con dado y con un arma Fist. Confirmar el dado extra, las cinco opciones de tipo y el 1d10 de relámpago por separado. Repetir con crítico, arma normal y golpe sin dado base.",
  "- **Shadow Manipulation (V.6 p. 247).** Usar la actividad de dominio con un objetivo dentro y otro fuera. Aplicar la trampa y verificar la salvación de Fuerza o Destreza al final del turno. Una salvación exitosa debe retirar el efecto; el DJ coloca al objetivo derribado.",
  "- **Offensive Infinity y Reversal Red (V.6 p. 174, CT Reversals p. 29).** Con modificador de EM +3 elegido y la otra característica más alta, probar Repel y Crush con 1 y 3 EM, y Red con 2 y 6 EM. Verificar dados, daño en salvación exitosa y bloqueo del gasto superior. El DJ decide los choques y mueve las fichas.",
  "- **Trial y Divine Dogs (V.6 pp. 244–245).** Como jugador, abrir un ritual para Gama y comprobar alcance de 30 pies, reserva intacta y ficha hostil independiente. Confirmar la victoria en solitario y marcar a Gama domado para usar su invocación pagada. Con nivel 3, comprobar que dos perros cuentan como un grupo, Rabbit Escape ocupa el segundo y el ritual no ocupa cupo. Bajar al adversario del ritual a 0 PG y comprobar que no aparece como baja de Totality. Adelantar el reloj hasta una hora y comprobar la retirada de las invocaciones temporales, incluso si el combate terminó antes. Repetir el ritual por solicitud al DJ.",
  "- **Well’s Unknown Abyss (V.6 p. 248).** Probar la mitad de un coste impar, reducir una categoría de tamaño y usar un donante de VD 4 o superior con una copia ya activa. Confirmar el gasto de EM con el consumo automático y cancelar otra cotización para comprobar que conserva el saldo. El DJ coloca fichas de PNJ sin vínculo y las registra desde el chat. Mientras quede una activa, una invocación normal debe quedar bloqueada para el jugador. Al retirar la última, la invocación vuelve a estar disponible. Los PG del plan se calculan sobre la ficha base seleccionada.",
  "- **Totality (V.6 p. 246).** Elegir un superviviente y un donante marcado como baja y comprobar la combinación de características, PG, CA, movimiento, VD y coste. Rabbit Escape y Mahoraga deben quedar fuera. Crear un borrador como DJ, revisar los perfiles originales y volver a pulsar el botón para comprobar que no duplica la ficha. La transferencia de rasgos, los dados, el ritual y la vinculación final quedan a cargo del DJ.",
  "",
  "## Cursed Technique Overhaul — lote 3",
  "",
  "| Técnica y fuente | Comprobado en datos o simulación | Pendiente en mesa |",
  "|---|---|---|",
  "| Light Manipulation · CT Reversals p. 44 | Los tres destellos usan la CD de EM. El destello básico elige una sombra visible. Light Ridge aplica ceguera hasta el final del turno en el que se aplicó y reserva el fallo para el ataque que provocó la reacción. Shadow Flash conserva la salvación repetida y dura hasta un minuto. | El DJ comprueba si el ataque original era cuerpo a cuerpo, la distancia de 10 pies y si la criatura depende de la vista. Resuelve el resultado del ataque tras la salvación y la concentración CD 15 para los objetos guardados. |",
  "| Antigravity System · V.6 pp. 53–54 | Lasting Field se paga en el propio lanzamiento. Cada EM adicional añade 10 pies al radio y una ronda al campo. La altura escala con el nivel. | El aumento de alcance se interpreta como radio porque el campo se centra en el lanzador. El DJ verifica exclusiones, objetos de agarre, elevación, choque y caída. Los lotes 14 y 15 amplían la cobertura de Zero Gravity, Antigravity Shield, Light Fall y Sweeping Gravity. |",
  "",
  "- **Light Ridge.** Aplicar ceguera tras un fallo durante el turno de una tercera criatura. Pasar al turno siguiente y comprobar que se elimina. Repetir tras mover la iniciativa hacia atrás. Confirmar que un éxito conserva el ataque y que cualquier ataque posterior se resuelve sin el antiguo efecto de fallo.",
  "- **Antigravity.** Con Boosted System y modificador de EM +3 elegido, gastar 3 EM adicionales y comprobar 6 EM de coste total, 40 pies de radio, 100 pies de altura a nivel 11 y cuatro rondas. Lanzar los seguimientos con y sin Midi-QOL y comprobar su duración. Usar Zero Gravity y comprobar que se resuelve normalmente una salvación de Constitución ajena a Antigravity.",
  "",
  "## Cursed Technique Overhaul — lote 4",
  "",
  "| Técnica y fuente | Comprobado en datos o simulación | Pendiente en mesa |",
  "|---|---|---|",
  "| Faceless God · V.6 pp. 140–141 y CT Reversals p. 21 | Madness Inducement aplica un temporizador personal de un minuto por 3 EM. El seguimiento del aura limita al 25/50/75/100% con Obsession and Insanity según nivel. La corrupción puede volver a subir tras bajar, conserva el suelo de 25% al haberlo superado y lee registros anteriores. Desde el panel se resuelve Paranoia con d10, d6, d4 o ataque automático al 100%. Madness Removal usa la CD de EM del lanzador y la salvación de la criatura objetivo. | Confirmar visión e inmunidades al activar, aplicar el +5% al final del turno elegible y el −5% tras superar la salvación. Las comprobaciones de concentración y dirección se detallan en el lote 9. |",
  "| Shadow Killer · V.6 pp. 222–223 y CT Reversals p. 39 | Shadow Strike usa la CD y el modificador de EM elegidos. Shadows of Mortality conserva el coste de 1 EM y la acción gratuita sin conceder un crítico persistente. Zero Hour y Merciful Shadow calculan solo el complemento de EM. Shadow Release ofrece el chequeo normal como acción adicional y con ventaja como turno completo, ambos por 2 EM. | Adjudicar sombras visibles, conocimiento del objetivo, impacto automático y empate de Percepción. Resolver el ataque original, sus dados, el crítico y la excepción de Black Flash. El DJ retira el arma que inmoviliza con Dark Binding y verifica las salidas de Void Steps y el pulso de Zero Hour. |",
  "",
  "- **Faceless God.** Probar un lanzador y una criatura aliada visible y no exenta. Confirmar los límites al cambiar de nivel y el ajuste manual del DJ. Reducir de 100% a 95% y volver a subir. Desde la ficha afectada, probar los cuatro tramos de Paranoia. Desde la ficha del lanzador, seleccionar a quien se oculta para tirar la salvación de Sabiduría con la CD correcta. Comprobar Face of Wisdom y las exclusiones con dnd5e y con Midi-QOL/DAE.",
  "- **Shadow Killer.** Elegir una característica de EM con menor modificador. Probar Shadow Strike con un objetivo que conoce la técnica y otro que la desconoce. Comparar el daño con el arma real en Zero Hour y Merciful Shadow. Usar una vez Shadows of Mortality, intentar repetir en el mismo turno y verificar que un ataque posterior conserva su crítico normal. Probar Shadow Release con las dos activaciones y confirmar 2 EM y el bloqueo de acción, acción adicional y movimiento tras el turno completo.",
  "",
  "## Cursed Technique Overhaul — lote 5",
  "",
  "| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Madness Enhancement · p. 141 | Exige el temporizador activo y un objetivo. Registra un uso por turno en combate. El marcador aplica 5% más 5% por EM adicional, hasta competencia, y respeta el límite de corrupción del lanzador. | Confirmar el impacto cuerpo a cuerpo antes de usarla. Revisar el escalado registrado por la tarjeta y la aplicación de efectos con dnd5e y Midi-QOL. |",
  "| Maximum: Rumination · p. 141 | Cuesta 6 EM. La tarjeta conserva la corrupción del objetivo al lanzar. Los rolls vinculados aplican 1d10 psíquico por cada 10% completo en fallo de Inteligencia, con desventaja estrictamente por encima de 50%. Usa la CD de EM elegida. | Confirmar visibilidad y que la corrupción procede del lanzador. Probar la tarjeta nativa y el flujo de Midi-QOL con 50%, 55% y 65%, cambiando la selección antes de pulsar daño. |",
  "| Domain Expansion: Theia Mania · p. 142 | El pulso selecciona criaturas sin distinguir bandos, comprueba que estén dentro de la apertura activa y registra una activación por asalto en combate. | El DJ pulsa en iniciativa 20 y comprueba las defensas contra el impacto garantizado. |",
  "",
  "## Cursed Technique Overhaul — lote 6",
  "",
  "| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Shadow Strike · p. 222 | Minor Illusion tiene una actividad de una acción, 5 pies de alcance y un minuto, sin coste de EM. | El DJ adjudica el sonido o imagen, su ubicación y el examen de la ilusión. |",
  "| Dark Binding · p. 223 | El ataque con arma se confirma en mesa. Una sola aplicación por 3 EM inflige agarrado y apresado con duración abierta. Bloquea los desplazamientos solicitados por jugadores, incluidos los cambios de elevación, y el DJ conserva el control. Se eliminan ambas condiciones al retirar ese efecto. | Resolver el ataque que retira el arma, su inventario y la sustitución del daño inicial. Comprobar en mesa la aplicación y retirada con dnd5e y Midi-QOL y el movimiento que el DJ autorice. Una inmovilización de versiones anteriores puede tener dos efectos separados. |",
  "| Void Steps · p. 223 | Tras Esconderse, un ataque tirado o usar una técnica elimina el efecto propio y respeta otras invisibilidades. Hay una actividad para terminarlo al entrar en luz plena. Pass Without Trace cuesta 2 EM y configura concentración de hasta una hora, +10 a Sigilo y selección en 30 pies. Conserva la visión en la oscuridad de 200 pies. | Comprobar luz tenue y luz plena, visibilidad en oscuridad mágica y comprobaciones de rastreo. Al perder concentración, comprobar que se retiren los beneficios en todos los receptores. |",
  "",
  "Minor Illusion y Pass Without Trace se contrastaron con las [reglas básicas de D&D 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells). Se comprobó en código fuente cómo leen el campo de concentración [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/data/activity/base-activity.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/data/activity/base-activity.mjs).",
  "",
  "## Cursed Technique Overhaul — lote 7",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Zero Hour · V.6 p. 223 | El pulso se valida contra la apertura activa y admite entre una y tres criaturas distintas dentro del dominio, con las exclusiones por defensas existentes. Registra un uso por asalto. Una tirada vinculada a la tarjeta de una apertura anterior se rechaza al reabrir el dominio. | El DJ usa el pulso en iniciativa 20 y adjudica la visibilidad especial de las sombras. El cálculo completo del daño se detalla en el lote 10. |",
  "| Face of Wisdom · CT Reversals p. 21 | Cuesta 6 EM y el lanzador recibe protección durante dos minutos. El seguimiento comparte el tiempo restante con criaturas elegidas en 30 pies. Los efectos de receptores se enlazan al del lanzador. Se bloquea el solapamiento de ambas activaciones del mismo lanzador y el pulso de Madness Inducement exige su temporizador. La ventaja nativa se limita a Inteligencia, Sabiduría y Carisma. | El DJ confirma que las criaturas vean al lanzador. Verificar resistencia psíquica, inmunidad a hechizado y asustado y la retirada de efectos al desactivar la fuente con dnd5e y Midi-QOL/DAE. También comprobar un personaje que recibe la protección de otro lanzador. |",
  "",
  "Los efectos compartidos usan el vínculo de dependencias de dnd5e. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/mixins/dependent.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/mixins/dependent.mjs)",
  "",
  "## Cursed Technique Overhaul — lote 8",
  "",
  "| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Madness Removal · p. 141 | Al terminar un descanso largo con corrupción arraigada en el 25%, se ofrece una salvación nativa de Sabiduría. Un éxito conserva el 25% y permite bajar hasta 0% con las salvaciones normales posteriores. Se guarda la CD de la última fuente identificada que aumentó realmente la corrupción. El DJ puede introducir la CD para registros anteriores o confirmar un éxito resuelto en mesa. | Se automatiza el paso del suelo de 25% a 0%. La mesa interpreta las franjas superiores y adjudica qué lanzador corresponde cuando hay varias fuentes. Verificar que un descanso corto, un fallo o una tirada cancelada conservan el suelo, y que el éxito habilita el siguiente −5%. |",
  "| Theia Mania · p. 142 | El pulso añade efectivamente 5 puntos de corrupción. Las tiradas nativas aplican −1 por cada 10% completo a la ficha situada dentro del dominio activo. La tirada usa el token de su hablante si hay varios vinculados al mismo actor. Daño y curación reciben una sola penalización por tirada, cargada al primer componente. | Probar ataques, pruebas, salvaciones, iniciativa y daño con dnd5e y Midi-QOL al cruzar el borde del dominio. El DJ ajusta tiradas de macros fuera del flujo nativo y daño de varios tipos si el primer componente no absorbe los puntos de penalización. |",
  "",
  "Se comprobó el punto de extensión de las tiradas nativas en [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/dice/basic-roll.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/dice/basic-roll.mjs).",
  "",
  "## Cursed Technique Overhaul — lote 9",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Obsession and Insanity · V.6 pp. 140–141 | Desde 50% termina la concentración mediante dnd5e y se bloquean nuevas actividades que la requieren antes de consumir recursos. Al cargar también se revisan efectos vigentes. Desde 90%, la criatura puede tirar Sabiduría desde su panel una vez por turno con la CD guardada. Al fallar, se elige una de ocho direcciones mediante un d8. El DJ puede introducir la CD de registros anteriores. | Probar con un conjuro concentrado y efectos dependientes, con y sin Midi-QOL/DAE, bajar a 45% y verificar que recupera la posibilidad de concentrarse. Confirmar el flujo de dirección como jugador y DJ. El manual indica dirección aleatoria y deja la distancia sin cuantificar. El DJ resuelve distancia, obstáculos y colocación. |",
  "",
  "La pérdida de concentración usa el método del actor y el bloqueo usa el punto de extensión previo a crear la concentración. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/actor/actor.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/actor/actor.mjs)",
  "",
  "## Cursed Technique Overhaul — lote 10",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Shadow Strike · V.6 p. 222 | Conserva 1 EM. Tras confirmar el ataque, usa la tirada nativa del arma o ataque desarmado y presenta el resultado completo como daño necrótico con el modificador de EM según nivel. Conserva la actividad de salvación de Destreza para objetivos que conocen la técnica. | Adjudicar sombras visibles, Percepción, impacto y el daño definitivo. Verificar armas versátiles y bonificadores situacionales. |",
  "| Shadows of Mortality · V.6 p. 223 | Conserva la acción gratuita por 1 EM. Un objetivo sorprendido o que aún espera turno en la primera ronda causa crítico en la tirada seleccionada. La tirada especial omite Black Flash sin consumir una marca ajena. | Verificar el gasto, el crítico y la selección del ataque con dnd5e y Midi-QOL. El DJ puede confirmar un crítico que no se deduzca de la iniciativa, por ejemplo al incorporar un combatiente tarde. |",
  "| Merciful Shadow · CT Reversals p. 39 | Conserva 2 EM. Ante un impacto, obtiene la tirada del arma o ataque desarmado elegido sin crear una tarjeta de daño del ataque. Presenta la curación resultante con el bono de EM y admite daño a dos manos de arma versátil. Ante un fallo registra el lanzamiento sin tirar daño. | Confirmar que el objetivo esté al alcance y que el ataque se elija antes de aplicar daño. Los ataques que requieren munición o bonificaciones situacionales pueden necesitar adjudicación. |",
  "| Zero Hour · V.6 p. 223 | El pulso calcula una sola tirada completa del arma o ataque desarmado, añade cuatro veces el modificador de EM y presenta el total necrótico para cada criatura elegible. Mantiene el límite de tres y un uso por asalto por apertura. | Pulsar en iniciativa 20, confirmar visibilidad y aplicar el daño en mesa. Probar con defensas del dominio y armas con más de un componente. |",
  "| Dark Binding · V.6 p. 223 | Cobra 3 EM por ataque declarado. El jugador registra el arma y el resultado antes del daño. En un impacto el DJ aplica desde la tarjeta un único efecto que registra el arma, impide el movimiento y aplica agarrado y apresado. | Adjudicar el impacto, omitir el daño del arma al acertar y retirar el efecto al sacar el arma como ataque. Comprobar el flujo con Midi-QOL y gestionar el arma en inventario. |",
  "| Mimicry · V.6 pp. 256–257 | El cupo es el modificador de EM. Antes de gastar 3 EM, el jugador elige qué rasgo visto copiar y qué copias retirar si necesita espacio. Una tirada fallida conserva las copias. Cancelar conserva las copias y la EM. Las copias rechazan el escalado y registran un uso por resolución. | Verificar permisos sobre el actor de origen, la selección con una cuenta de jugador y las limitaciones sobre efectos simultáneos. La mesa confirma si vio el rasgo y si cuenta con una parte del cuerpo de su usuario. |",
  "",
  "El DJ activo puede aplicar el resultado desde la tarjeta, una vez por objetivo registrado. Si Foundry interrumpe la escritura, la tarjeta conserva el estado pendiente para evitar repetir un cambio incierto. En la prueba en vivo, comprobar inmunidades al daño necrótico, límites de curación y retirada de objetivos.",
  "",
  "La tirada base reutiliza la configuración y el constructor de daño de dnd5e con creación de tarjeta desactivada. La técnica presenta un solo resultado. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/activity/mixin.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/activity/mixin.mjs)",
  "",
  "## Cursed Technique Overhaul — lote 11",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| True Mutual Love · V.6 p. 257 | El gasto de EM de los rasgos de técnica, incluidas las copias, es cero mientras el lanzador permanezca dentro de su propia apertura. Se conservan los usos de la copia y el coste de expansión. La tarjeta registra un pulso por asalto y lista las copias disponibles y los hostiles elegibles. | La activación desde la tarjeta se detalla en el lote 13. |",
  "| Well’s Unknown Abyss · V.6 p. 248 | Tras pagar, el DJ puede crear una ficha separada con los PG y tamaño cotizados, la velocidad de vuelo de Nue o el objeto del donante. Se preserva la plantilla personalizada. Si se prepara un borrador, la tarjeta solo registra sus propios tokens sin vínculo. | El DJ coloca las fichas y registra la cantidad pagada. Probar las ocho alteraciones, los efectos de cada objeto copiado y el final de la invocación en Foundry. La preparación manual sigue disponible si cambió el perfil. |",
  "| Chimera Shadow Garden · V.6 p. 249 | Los shikigamis normales cuestan 0 EM mientras el invocador permanezca dentro de su propio dominio. Se conservan sus requisitos de doma y cupo, y se cobra Abyss y Shadow Clones como antes. | Verificar la colocación de fichas con dnd5e y Midi-QOL. Las copias de shikigamis se detallan en el lote 12. |",
  "",
  "## Cursed Technique Overhaul — lote 12",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Shikigami Clones · V.6 p. 249 | Durante el turno del invocador, la tarjeta cotiza el perfil domado elegido a su precio fuera del dominio. El DJ puede colocar hasta el modificador de EM en copias sin vínculo. El flujo comprueba Mahoraga, la posición, el gasto y la acción del perfil. El registro distingue cada copia de su original. | Probar la colocación nativa en dnd5e 5.3 y 6.1, el gasto con Midi-QOL y los efectos del perfil personalizado. Si Foundry interrumpe la escritura tras el cobro, el DJ revisa la tarjeta pendiente y los tokens de la escena. |",
  "| Stronger Bond · V.6 p. 257 | La actividad guarda dos características distintas. Las manifestaciones posteriores ganan +2 a ambas puntuaciones y sus máximos en el token, más los PG temporales existentes. Un efecto de +2 a la puntuación de EM y su máximo del invocador dura mientras el registro conserve una manifestación completa. | Comprobar el máximo y los modificadores derivados en la ficha real. Cambiar la selección se aplica a la siguiente manifestación. Verificar el cierre al morir, retirar o expirar la última manifestación. |",
  "",
  "Las copias reutilizan la preparación del token de la actividad de invocación. Midi-QOL registra la acción tras crear las fichas cuando su API está disponible. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/activity/summon.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/activity/summon.mjs) · [Midi-QOL](https://github.com/tposney/midi-qol/blob/dnd6/MACROS.md)",
  "",
  "## Cursed Technique Overhaul — lote 13",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| True Mutual Love · V.6 p. 257 | La tarjeta permite al DJ activar una copia ofensiva instantánea contra los hostiles elegibles de la apertura y el asalto en curso. Usa una actividad temporal, conserva la acción normal y descuenta un solo uso. Rechaza tarjetas repetidas o caducadas, excluye aliados y defensas y reserva el intento si su estado es incierto. | El DJ usa la tarjeta en iniciativa 20 y adjudica disposiciones ambiguas, efectos persistentes y las demás copias especiales. Probar rollos y aplicación de efectos con y sin Midi-QOL. |",
  "| Mimicry · V.6 pp. 256–257 | Las copias nuevas omiten invocaciones y perfiles de VD 5 o superior. Una comprobación en la colocación nativa cubre copias anteriores. La tarjeta conserva los datos de la copia al consumir su último uso y puede terminar la tirada. | Comprobar las tarjetas nativas 5.3 y 6.1, los permisos de compendio y los perfiles personalizados. En una copia antigua, el rechazo en la colocación puede ocurrir después de consumir la actividad. |",
  "",
  "La acción extra usa los objetivos explícitos de Midi-QOL, y dnd5e recibe la selección de la escena. Las tarjetas de uso conservan la copia con los datos que reconocen ambos sistemas. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/chat-message.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/chat-message.mjs) · [Midi-QOL](https://github.com/tposney/midi-qol/blob/dnd6/MACROS.md)",
  "",
  "## Cursed Technique Overhaul — lote 14",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Zero Gravity · V.6 pp. 53–54 | El DJ aplica el pulso una vez por asalto a las criaturas elegidas y elegibles sin tirar las salvaciones de Antigravity. Gravity Field interrumpe la concentración e impone desventaja de ataque y Boosted System aplica aturdimiento hasta el final del siguiente turno. Se puede liberar a criaturas elegidas, o a todas sin selección. El cierre retira los efectos ligados a la apertura y respeta las otras salvaciones y condiciones. | Confirmar la altura, los objetos de agarre, los choques y las caídas en mesa. Usar la tarjeta en iniciativa 20 y verificar la desventaja, la salida de la barrera y las duraciones con y sin Midi-QOL y DAE. |",
  "| Antigravity Shield · V.6 p. 54 | La reacción alternativa conserva los 2 EM y exige una criatura distinta a 5 pies y constancia de Esquivar, o adjudicación del DJ. La reducción excluye psíquico y toma el nivel y el modificador de EM del lanzador. En simulación, la desventaja afecta al ataque contra la ficha protegida y el escudo vence al inicio del próximo turno del lanzador. | Confirmar el ataque detonante, la aplicación de la reacción al objetivo ajeno y la expiración en Foundry con y sin Midi-QOL y DAE. |",
  "",
  "## Cursed Technique Overhaul — lote 15",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Sweeping Gravity · V.6 p. 54 | La tarjeta registra la CD de EM del lanzamiento con Boosted System. Midi-QOL omite la tirada solo para objetivos con puntuación de Destreza inferior a la CD y los incluye entre los fallos. dnd5e bloquea únicamente la salvación de Destreza vinculada a esa tarjeta y avisa que se aplique Lifted desde ella. | Probar el flujo en dnd5e 5.3 y 6.1 con y sin Midi-QOL y DAE. El DJ determina si hay un objeto fijo al alcance y resuelve la elevación y el choque. |",
  "| Light Fall · V.6 p. 54 | Reacción de 1 EM con el lanzador y hasta competencia en otras criaturas a 120 pies. La inmunidad se limita al tipo `falling` en versiones que lo tienen. El efecto dura hasta aterrizar y se retira al aplicar ese daño. | El DJ verifica la caída y el descenso de 60 pies por asalto. También retira el efecto si el aterrizaje no genera daño tipado o la versión carece de ese tipo. Confirmar selección, caída y expiración en Foundry. |",
  "",
  "Los hooks se contrastaron con [Midi-QOL](https://raw.githubusercontent.com/tposney/midi-qol/dnd6/src/module/Workflow.ts) y la [guía de efectos activos de dnd5e](https://github.com/foundryvtt/dnd5e/wiki/Active-Effect-Guide).",
  "",
  "## Cursed Technique Overhaul — lote 16",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Kaichi · V.6 p. 55 | El ataque cuerpo a cuerpo de 30 pies usa la bonificación de la característica elegida para EM. Conserva los dados por nivel y el coste de 1 EM para invocar. | Confirmar la tirada nativa y adjudicar el ataque adicional en cada turno del usuario mientras dure el cuerno. |",
  "| Reiki · V.6 p. 55 | La bonificación de CA de +5 termina al inicio del próximo turno. El doble movimiento incluye excavar, dura hasta el final del próximo turno y se renueva sin acumularse. | Confirmar aplicación de efectos, retroceso del turno y la reacción con y sin Midi-QOL y DAE. |",
  "| Kirin y Auspicious Beasts’ Realm · V.6 pp. 55–56 | Kirin conserva 5 PG temporales por EM e inmoviliza hasta el inicio del siguiente turno. El pulso gratuito calcula los PG temporales con el modificador de EM elegido y deja intacto el movimiento. | El DJ controla el pulso en iniciativa 20, las demás bestias activas en el dominio y la supresión del agotamiento mientras queden los PG temporales de Kirin. |",
  "| Ryu · V.6 p. 56 | El aterrizaje cuesta 10 EM y usa 8d10 perforante con salvación de Fuerza contra la CD de EM. La orden es una acción adicional separada y el marcador de diez minutos se aplica al colocar a Ryu. | El manual consultado no ofrece ficha de Ryu. El DJ coloca su ficha, determina quién ocupa el punto y aplica Esquivar, inconsciencia y el bloqueo de diez minutos tras su destrucción. Probar también el aterrizaje sin objetivo. |",
  "| Inauspicious Beast Banishment · CT Reversals p. 2 | La reversión ofrece acción y reacción, ambas de 5 EM. La tarjeta usa la CD de EM y selecciona manualmente hasta 60 pies. | Confirmar las dos activaciones. El DJ elige a los invocadores, resuelve la salvación de EM y retira las invocaciones de quienes fallen. |",
  "",
  "El ataque de Kaichi usa la fórmula nativa de bonificación fija de [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/data/activity/attack-data.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/data/activity/attack-data.mjs).",
  "",
  "## Cursed Technique Overhaul — lote 17",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Cursed Crows y Raven’s Eye · V.6 pp. 57–58 | El contador empieza con tres cuervos y conserva los valores previos, incluido cero. Raven’s Eye sigue leyendo el contador para la Percepción pasiva. | El DJ identifica a los cuervos disponibles y adjudica su control, la visión a través de ellos y la ceguera. Comprobar la preparación de Percepción al importar fichas antiguas. |",
  "| Omen of Death · V.6 p. 57 | La salvación inicial usa la CD de EM y se dirige a criaturas elegidas a 30 pies. Los ataques contra un único objetivo asustado reciben ventaja nativa y con Midi-QOL. | Probar la selección de objetivos visibles y la repetición de la salvación al final del turno. Resolver ataques con varios objetivos según la condición de cada uno. |",
  "| Bird Strike y Black Mahakala · V.6 p. 58 | Las actividades usan la CD de EM. Bird Strike conserva 8 EM, 10d10 necrótico en fallo, mitad en éxito y la extremidad en fallo. El pulso gratuito conserva tres objetivos como máximo. | El DJ valida el alcance de vuelo desde el cuervo, la pérdida del cuervo y el pulso del dominio en iniciativa 20. Verificar el daño y las extremidades en Foundry. |",
  "| White Bird Manipulation · CT Reversals p. 3 | La conversión cuesta 2 EM por cuervo y la curación usa 1d8 por EM con el tope del manual. La protección es un marcador sin ventaja general. La curación y la protección toman a la paloma como referencia. | El DJ confirma las cantidades, el consumo de la paloma, las distancias, las salvaciones contra miedo y encanto, la estabilización y la supresión temporal. |",
  "",
  "## Cursed Technique Overhaul — lote 18",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Dark Cube y Black Box Reinforcement · V.6 p. 59 | El tope se comprueba antes del cobro y continúa aplicándose al registrar el cubo. Exige Black Box Reinforcement para gastar más EM. El límite es el modificador de EM y se duplica a nivel 11. La CA del cubo y la salvación usan la CD de EM elegida. | Confirmar el escalado en el diálogo nativo, el tamaño Grande o inferior, la luz dentro del cubo y la cobertura. |",
  "| Maximum: Midnight Armor · V.6 p. 60 | El coste adicional se limita a dos veces el modificador de EM. Los PG temporales base y la CA del cubo usan la característica de EM elegida. El ataque desarmado usa la bonificación de ataque de EM y 3d8 + modificador de EM necrótico. | La tarjeta calcula el gasto adicional como Persistence. El DJ adjudica la distribución sin Size, la vigencia de la armadura y su fin al agotar los PG temporales. |",
  "| Glass Box y Glass Weakening · CT Reversals pp. 3–4 | La acción, la reacción, la rotura y la CA usan la CD de EM. La rotura calcula el número de d8 con el modificador de EM y la competencia. El lado del cubo se limita a 20 pies y conserva los demás efectos de las debilidades pagadas. | Confirmar colocación, alcance desde el cubo destruido, desventaja de quienes estaban dentro y el daño adicional por debilidad. |",
  "| Perfect Cube y Primordial Gap · V.6 p. 60 | Reglas contrastadas con el manual. El lote 19 cubre el lanzamiento de Perfect Cube y los Dark Cubes creados dentro de Primordial Gap. | Queda el pulso de iniciativa 20 y sus tres cubos ligados al dominio. |",
  "",
  "## Cursed Technique Overhaul — lote 19",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Perfect Cube · V.6 p. 60 | Una acción cuesta 7 EM e incluye los cinco refuerzos del suplemento de 5 EM. Los demás refuerzos conservan el tope habitual. El cubo resiste el daño tipado y sin tipo y rechaza Barrier Intruder. | Probar colocación, aplicación de la salvación y recarga de escena. El DJ adjudica visión y las habilidades especiales contra objetos, estructuras o barreras. |",
  "| Primordial Gap · V.6 p. 60 | Los Dark Cubes que el lanzador coloca dentro de su propio dominio activo se registran como Perfect Cubes sin cobrar el suplemento. | Queda registrar el pulso de iniciativa 20 con hasta tres cubos y retirarlos al cerrar el dominio. |",
  "| Ignition y Mantle of Courage · V.6 p. 61 | Se impide gastar sobre la competencia al usar Ignition. La activación de Mantle comprueba que Ignition esté activo antes de gastar 3 EM. | Probar el efecto activo en Foundry, las entradas al aura, la aplicación al arma elegida y los ataques desarmados. |",
  "| Maximum: Conflagration · V.6 p. 62 | El cono usa la CD de EM. La tarjeta de quemaduras graves registra la competencia del lanzador al aplicar el efecto y se retira cuando la víctima completa un descanso largo. | El DJ aplica la tarjeta solo si la salvación falla por 5 o más. Comprobar daño de fuego y expiración con dnd5e, Midi-QOL y DAE. La variante de Blazing Courage de Creeps and Curses V.3.1 p. 112 tiene su propia progresión. |",
  "",
  "## Cursed Technique Overhaul — lote 20",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Freezing Resolve · CT Reversals p. 5 | El gasto usa la característica de EM elegida, con un máximo de dos veces el modificador y un mínimo de 2 EM para ese máximo. El texto cambia la unidad al nivel 6. Aplica 2d6 por cada 2 EM en el tramo base, 2d8 por EM a nivel 6 y 2d10 por EM a nivel 11. | Comprobar los dados en la tirada de arma. El DJ identifica el arma sostenida y aplica la reparación temporal de la hoja. |",
  "| Mantle of Resolve · CT Reversals p. 5 | La acción cuesta 6 EM y requiere Freezing Resolve. El aura conserva el número de dados registrado al aplicarse, permite elegir cualquier criatura y usa la CD de EM. La mitad de daño y el efecto de velocidad 0 se separan según el resultado de la salvación. | El DJ comprueba entrada e inicio de turno en el aura y adjudica cuánto dura la inmovilización. Probar el flujo con y sin Midi-QOL y DAE. |",
  "",
  "## Cursed Technique Overhaul — lote 21",
  "",
  "| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Fire of the Heart · V.6 p. 62 | El pulso gratuito admite criaturas elegidas dentro del dominio. El DJ aplica una tirada compartida con el máximo de Ignition, sin salvación. La tarjeta queda vinculada a la apertura y al asalto y respeta las defensas de dominio. Con el ajuste de impacto garantizado activado, las armas cuerpo a cuerpo equipadas lo reciben contra objetivos elegibles. | Probar el flujo en iniciativa 20 con dnd5e, Midi-QOL y DAE. El DJ aplica el daño de Ignition máximo del arma sostenida e identifica qué armas se llevan realmente en la mano. |",
  "| Regresiones de v2.32.1 · V.6 pp. 59–62 | El selector de Dark Cube, Perfect Cube y Midnight Armor admite el último refuerzo permitido. La colocación fuera de alcance se rechaza con devolución de EM. Fire of the Heart libera el pulso si falla la creación de su tarjeta y detiene el daño restante si avanza el asalto. Un dominio incompleto no da impacto garantizado al arma. | Verificar el diálogo, el reembolso y la tarjeta del DJ en una partida real. |",
  "",
  "## Revisión de los PR 147 a 150",
  "",
  "Se recuperaron los [relevos de auditoría](INNATE_SPELL_AUDIT_HANDOFFS.md) de las ramas de Claude. El inventario de este archivo se sigue generando a partir de los compendios.",
  "",
  "| Habilidad | Comprobado en simulación | Pendiente en Foundry |",
  "|---|---|---|",
  "| Inverse y Power Inversion · PR #148 | Cambian el total que descuenta PG y usan la característica de EM elegida. Conservan la curación, los PG temporales y sus máximos. | Probar un daño mixto con la tarjeta de combate nativa y con Midi-QOL. |",
  "| Strong Destiny, Virtual Mass y Circuit Breaker · PR #145, #147 y #149 | Los temporizadores escriben el formato de duración de Foundry 14. Los efectos caducados se excluyen al comprobar las actividades que los requieren o que los bloquean. | Comprobar activación y cambio de asalto o de tiempo de mundo con dnd5e y DAE. |",
  "",
  "El total de daño que se aplica a PG se contrastó con el código de [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/actor/actor.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/actor/actor.mjs).",
  "",
  "## Inventario por técnica",
  ""
];
for (const tech of techs) {
  const group = rows.filter(r => r.item.flags?.jjk5e?.technique === tech);
  lines.push(`### ${esc(tech)} (${group.length} spells)`, "", "| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |", "|---|---:|---|---|---|");
  for (const r of group) {
    const item = r.item;
    const types = Object.values(item.system?.activities ?? {}).map(a => `${a.type}:${a.name}`).join("; ");
    lines.push(`| ${esc(item.name)} | ${item.flags?.jjk5e?.level ?? "—"} | ${esc(types)} | ${statusText[r.status]} | [JSON](../${SOURCE}/${encodeURIComponent(r.src)}) |`);
  }
  lines.push("");
}
const report = lines.join("\n") + "\n";
if (flags.has("--write")) {
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, report);
}
if (flags.has("--check") && fs.existsSync(REPORT) && fs.readFileSync(REPORT, "utf8").replace(/\r\n/g, "\n") !== report)
  errors.push("Saved report differs: run node tools/audit-techniques.mjs --write");
console.log(JSON.stringify({ total:rows.length, techniques:techs.length, statuses:counts, source:source.size, errors:errors.length }, null, 2));
if (errors.length) {
  for (const err of errors.slice(0, 50)) console.error("ERROR", err);
  process.exitCode = 1;
}
