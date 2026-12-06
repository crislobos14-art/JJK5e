# Auditoría estática individual de spells innatos — JJK5e

> Generado desde el compendio y las fuentes. **No certifica ejecución en Foundry ni fidelidad semántica a cada regla**.

- Spells examinados: **360**; técnicas agrupadas: **81**.
- Utilidad sin efecto configurado: revisar lógica: **2**.
- Utilidad con efecto: comprobar activación: **3**.
- Dominio genérico: resolver propiedades particulares: **2**.
- Salvación sin daño/efecto automático: **2**.
- Ataque sin daño propio: comprobar intención: **0**.
- Mecánica configurada; falta prueba Foundry: **38**.
- Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry: **313**.

## Interpretación

- **Mecánica configurada** significa que existe una actividad de ataque/daño/salvación/curación/invocación, pero aún debe verificarse su regla, objetivo, costo, resultado, duración y comportamiento multijugador.
- **Utilidad sin efecto** puede ser una decisión manual, una habilidad pasiva o una función incompleta. No se rellena con efectos inventados.
- **Dominio** puede usar el motor genérico de expansión, que no implementa necesariamente las peculiaridades de cada dominio.
- **Ataque sin daño propio** puede ser válido cuando su efecto depende del arma u otra actividad; requiere revisión individual.

## Cursed Technique Overhaul — lote 1

Validación realizada contra los PDF del proyecto, no contra una partida real de Foundry:

| Técnica | Fuente revisada | Resultado de este lote | Validación |
|---|---|---|---|
| Dark and Light | *Creeps and Curses: 5e Expansion V.3.1*, pp. 33-35 | Se confirmaron costes, acciones, escalado, áreas, condiciones, duración, Maximum y dominio. Se conservaron las automatizaciones existentes y se fijaron sus referencias de página. Las partes que el propio compendio marca como manuales siguen sin presentarse como automáticas. | Estática + pruebas simuladas de actividades/Midi; sin Foundry real. |
| Vengeful Spirit Manipulation | *JJK 5e V.6*, pp. 255-257; *CT Reversals*, p. 45 | Partial Manifestation deja de sumar incorrectamente el modificador de CE a su 1d12. Mimicry ahora ordena usar la Garra del espíritu manifestado, en vez de crear un ataque del usuario con daño inventado. Stronger Bond añade al token invocado PG temporales iguales a la mitad de los PG actuales del invocador sin modificar la plantilla ni su copia personalizada. | Estática + simulación del hook de invocación; sin IA de berserk ni Foundry real. |

Seguimiento de Vengeful Spirit (V.6 pp. 255-256). Tras aplicar daño que supera nivel + modificador de EM, se tira Sabiduría CD 20 una vez por aplicación. El flujo cuenta el daño absorbido por PG temporales, comprueba el registro de invocación e indica la colocación en caso de fallo. Manifestación Parcial queda bloqueada mientras el espíritu está activo. Mimicry requiere el espíritu, un objetivo y confirmar el impacto de Garra. El DJ coloca el token y resuelve control, frenesí, Persuasión y recuperación tras morir.

## Cursed Technique Overhaul — lote 2

Páginas contadas desde la primera hoja de cada PDF. Creeps and Curses V.3.1 (p. 61) aporta el Nyoi Staff, un objeto aparte de las cargas de Lightning Discharge. Los tres grupos conservan automatizaciones parciales.

| Técnica y fuente | Comprobado en datos o simulación | Pendiente de automatizar o comprobar en mesa |
|---|---|---|
| Limitless · V.6 pp. 171-174, CT Reversals p. 29 | Infinity separa activación reactiva y mantenimiento de 2 EM. Lapse Blue diferencia el uso normal de Maximum Output. Offensive Infinity escala 2d8 o 3d8 por EM hasta el modificador elegido. Reversal Red parte de 4d8 por 2 EM y suma 2d8 por cada tramo adicional hasta el doble del modificador. Unlimited Void separa la inconsciencia del deterioro y Teleportation tiene costes distintos por viajeros. | Infinity requiere adjudicar la negación, Dodge y el mantenimiento. En Blue faltan arrastre, margen de fallo, control de la plantilla y tiradas de inicio de turno. En Teleportation, el DJ mueve fichas y verifica contacto y destino. En Offensive Infinity y Red faltan empujes, choques y los efectos de Maximum Output de Offensive Infinity. En Unlimited Void, el DJ excluye las criaturas en contacto, adjudica las restricciones y retira los efectos por Greater Restoration o Wish. |
| Ten Shadows · V.6 pp. 244-249, CT Reversals p. 44 | Trial distingue el ritual gratuito de la invocación pagada. Las invocaciones de una hora vencen por tiempo de mundo. Well’s Unknown Abyss calcula y cobra las copias, valida tamaño y cupos, y registra las fichas que coloca el DJ. Totality calcula las bases de la fusión y ofrece una ficha preliminar. Shadow Manipulation y Chimera Shadow Garden usan Acrobacias. Summon Dispelling calcula el coste y solicita la salvación al invocador. | El DJ confirma la victoria en solitario y la hora de ritual de Totality, transfiere rasgos y dados y enlaza la forma definitiva. También coloca y configura las fichas de Abyss. Quedan inventario, respiración, reaparición, aplicación tras Acrobacias, copias de shikigami y excepciones del dominio. En Summon Dispelling quedan la conexión de sombras, la inversión o retirada y su veto temporal. |
| Mythical Beast Amber · V.6 pp. 185-187, CT Reversals p. 34 | Lightning Discharge separa las cargas por objetivo y caduca cada una al minuto. La actividad del dominio da tres a cada criatura elegible sin el tope normal. Release consume un uso sin recuperación por descanso. Cursed Claw modifica ataques desarmados durante la forma. La desactivación tira Constitución y suma el agotamiento de la etapa antes de terminar la forma. Suppression pausa el avance de etapas durante la concentración, cuenta los turnos equivalentes a la progresión normal y exige la salvación al interrumpirse. Loud Blast ofrece un seguimiento de trueno sin gastar otra acción. El Beam admite 0-4 EM adicionales. | Confirmar el impacto de Electric Energy al marcar, usar el pulso de iniciativa 20 y resolver daño de extremidades, el centro de Loud Blast, acciones extra y el avance de Suppression fuera de iniciativa. Un Release anterior a este cambio no deja historial de uso recuperable. |

Seguimiento de Amber (V.6 p. 185). Lightning Body usa la característica de EM elegida al calcular la iniciativa. Los contadores de copias anteriores conservan sus reglas hasta actualizar el objeto. Las cargas antiguas sin objetivo quedan sin asignar.

### Verificación en escena pendiente

Repetir estas pruebas como jugador y DJ desde Innate Technique, primero con dnd5e y luego con Midi-QOL y DAE. El lote se comprobó con datos y simulación de Node.

- **Teleportation (V.6 pp. 172–173).** Probar 30 pies con uno y dos viajeros. La reserva debe descontar 3 y 6 EM, y el círculo preparado 5 EM antes de modificadores. Activar la dependencia de Six Eyes y repetir con y sin el rasgo. El DJ verifica contacto y destino y mueve las fichas.
- **Shadow Clones (V.6 p. 249).** Con modificador de EM +3, abrir Chimera Shadow Garden, pedir tres clones y verificar la acción adicional, el coste y la cantidad en chat. Un cuarto clon por el mismo uso debe quedar bloqueado. El DJ coloca los clones con 3 PG cada uno y prueba elegir una copia para el intercambio al recibir un golpe.
- **Loud Blast (V.6 p. 187).** Desde etapa 2, repetir con acierto y fallo. Abrir el seguimiento, centrar los 15 pies en el objetivo del ataque y comprobar la salvación de Constitución, medio daño sin sordera al superar, y sordera hasta el inicio del turno del lanzador al fallar. Verificar que el seguimiento no gasta otra acción.
- **Lightning Discharge y Lightning God’s Realm (V.6 pp. 185 y 187).** Marcar dos objetivos en tiempos distintos tras impactos de Electric Energy. Comprobar que se bloquean cero o varios objetivos, que las cargas vencen por separado y que la descarga gasta solo las del objetivo de la tirada. Cambiar el objetivo antes de pulsar el botón nativo de daño y repetir con Midi-QOL. Activar el pulso dos veces en la misma ronda y otra vez en la siguiente. Verificar tres cargas por pulso para criaturas elegibles dentro, incluidas las aliadas, y cero para las de fuera o protegidas por una defensa contra el impacto garantizado.
- **Unlimited Void (V.6 p. 174).** Fallar la salvación inicial, avanzar 59 segundos y comprobar que la tarjeta aún no permite repetirla. Al minuto, comprobar que vence la inconsciencia y tirar Inteligencia desde la tarjeta. Un fallo conserva el deterioro y permite intentar de nuevo tras otro minuto. Un éxito retira el deterioro y no repite el daño. Repetir tras cerrar el dominio y con un token no vinculado.
- **Summon Dispelling (CT Reversals p. 44).** Elegir invocaciones de VD ½ y VD 5 y comprobar descuentos de 0 y 2 EM. Tirar con quien invocó, usando su característica de EM contra la CD del lanzador. Comprobar éxito, fallo por 1–4 y fallo por 5 o más. En fallo leve, aplicar Summon Inverted a la invocación y comprobar el final del siguiente turno del lanzador. En fallo grave, el DJ retira la ficha y controla los asaltos hasta que pueda volver a convocarse.
- **Desactivación de Mythical Beast Amber Release (V.6 p. 186).** Con Release activo, superar CD 15 en etapa 2 para sumar un nivel de agotamiento y fallar CD 30 en etapa 5 para aplicar seis. Comprobar que la salvación incluye las características de la etapa, que solo hay una salvación y que el agotamiento queda en la ficha.
- **Mythical Beast Suppression (CT Reversals p. 34).** Acelerar hasta etapa 2 con dos rondas de progreso y activar Suppression. Comprobar que la etapa se mantiene y que debe concentrarse durante siete turnos propios. Tras completar, revisar que Release y concentración se retiren sin agotamiento. Repetir en etapa 5 y perder la concentración para verificar una sola salvación de Constitución CD 30 y la secuela correspondiente.
- **Lapse Blue (V.6 p. 172).** Probar Maximum Output con modificadores de EM +4 y +5. Confirmar radio de 25 pies y 7d8 por 5 EM, concentración de un minuto y movimiento de la esfera solo con la concentración correspondiente. El DJ mueve la plantilla y las criaturas y resuelve las salvaciones de inicio de turno y el margen de fallo.
- **Cursed Claw (V.6 p. 187).** Durante Release, atacar con un golpe desarmado con dado y con un arma Fist. Confirmar el dado extra, las cinco opciones de tipo y el 1d10 de relámpago por separado. Repetir con crítico, arma normal y golpe sin dado base.
- **Shadow Manipulation (V.6 p. 247).** Usar la actividad de dominio con un objetivo dentro y otro fuera. Aplicar la trampa y verificar la salvación de Fuerza o Destreza al final del turno. Una salvación exitosa debe retirar el efecto; el DJ coloca al objetivo derribado.
- **Offensive Infinity y Reversal Red (V.6 p. 174, CT Reversals p. 29).** Con modificador de EM +3 elegido y la otra característica más alta, probar Repel y Crush con 1 y 3 EM, y Red con 2 y 6 EM. Verificar dados, daño en salvación exitosa y bloqueo del gasto superior. El DJ decide los choques y mueve las fichas.
- **Trial y Divine Dogs (V.6 pp. 244–245).** Como jugador, abrir un ritual para Gama y comprobar alcance de 30 pies, reserva intacta y ficha hostil independiente. Confirmar la victoria en solitario y marcar a Gama domado para usar su invocación pagada. Con nivel 3, comprobar que dos perros cuentan como un grupo, Rabbit Escape ocupa el segundo y el ritual no ocupa cupo. Bajar al adversario del ritual a 0 PG y comprobar que no aparece como baja de Totality. Adelantar el reloj hasta una hora y comprobar la retirada de las invocaciones temporales, incluso si el combate terminó antes. Repetir el ritual por solicitud al DJ.
- **Well’s Unknown Abyss (V.6 p. 248).** Probar la mitad de un coste impar, reducir una categoría de tamaño y usar un donante de VD 4 o superior con una copia ya activa. Confirmar el gasto de EM con el consumo automático y cancelar otra cotización para comprobar que conserva el saldo. El DJ coloca fichas de PNJ sin vínculo y las registra desde el chat. Mientras quede una activa, una invocación normal debe quedar bloqueada para el jugador. Al retirar la última, la invocación vuelve a estar disponible. Los PG del plan se calculan sobre la ficha base seleccionada.
- **Totality (V.6 p. 246).** Elegir un superviviente y un donante marcado como baja y comprobar la combinación de características, PG, CA, movimiento, VD y coste. Rabbit Escape y Mahoraga deben quedar fuera. Crear un borrador como DJ, revisar los perfiles originales y volver a pulsar el botón para comprobar que no duplica la ficha. La transferencia de rasgos, los dados, el ritual y la vinculación final quedan a cargo del DJ.

## Cursed Technique Overhaul — lote 3

| Técnica y fuente | Comprobado en datos o simulación | Pendiente en mesa |
|---|---|---|
| Light Manipulation · CT Reversals p. 44 | Los tres destellos usan la CD de EM. El destello básico elige una sombra visible. Light Ridge aplica ceguera hasta el final del turno en el que se aplicó y reserva el fallo para el ataque que provocó la reacción. Shadow Flash conserva la salvación repetida y dura hasta un minuto. | El DJ comprueba si el ataque original era cuerpo a cuerpo, la distancia de 10 pies y si la criatura depende de la vista. Resuelve el resultado del ataque tras la salvación y la concentración CD 15 para los objetos guardados. |
| Antigravity System · V.6 pp. 53–54 | Lasting Field se paga en el propio lanzamiento. Cada EM adicional añade 10 pies al radio y una ronda al campo. La altura escala con el nivel. | El aumento de alcance se interpreta como radio porque el campo se centra en el lanzador. El DJ verifica exclusiones, objetos de agarre, elevación, choque y caída. Los lotes 14 y 15 amplían la cobertura de Zero Gravity, Antigravity Shield, Light Fall y Sweeping Gravity. |

- **Light Ridge.** Aplicar ceguera tras un fallo durante el turno de una tercera criatura. Pasar al turno siguiente y comprobar que se elimina. Repetir tras mover la iniciativa hacia atrás. Confirmar que un éxito conserva el ataque y que cualquier ataque posterior se resuelve sin el antiguo efecto de fallo.
- **Antigravity.** Con Boosted System y modificador de EM +3 elegido, gastar 3 EM adicionales y comprobar 6 EM de coste total, 40 pies de radio, 100 pies de altura a nivel 11 y cuatro rondas. Lanzar los seguimientos con y sin Midi-QOL y comprobar su duración. Usar Zero Gravity y comprobar que se resuelve normalmente una salvación de Constitución ajena a Antigravity.

## Cursed Technique Overhaul — lote 4

| Técnica y fuente | Comprobado en datos o simulación | Pendiente en mesa |
|---|---|---|
| Faceless God · V.6 pp. 140–141 y CT Reversals p. 21 | Madness Inducement aplica un temporizador personal de un minuto por 3 EM. El seguimiento del aura limita al 25/50/75/100% con Obsession and Insanity según nivel. La corrupción puede volver a subir tras bajar, conserva el suelo de 25% al haberlo superado y lee registros anteriores. Desde el panel se resuelve Paranoia con d10, d6, d4 o ataque automático al 100%. Madness Removal usa la CD de EM del lanzador y la salvación de la criatura objetivo. | Confirmar visión e inmunidades al activar, aplicar el +5% al final del turno elegible y el −5% tras superar la salvación. Las comprobaciones de concentración y dirección se detallan en el lote 9. |
| Shadow Killer · V.6 pp. 222–223 y CT Reversals p. 39 | Shadow Strike usa la CD y el modificador de EM elegidos. Shadows of Mortality conserva el coste de 1 EM y la acción gratuita sin conceder un crítico persistente. Zero Hour y Merciful Shadow calculan solo el complemento de EM. Shadow Release ofrece el chequeo normal como acción adicional y con ventaja como turno completo, ambos por 2 EM. | Adjudicar sombras visibles, conocimiento del objetivo, impacto automático y empate de Percepción. Resolver el ataque original, sus dados, el crítico y la excepción de Black Flash. El DJ retira el arma que inmoviliza con Dark Binding y verifica las salidas de Void Steps y el pulso de Zero Hour. |

- **Faceless God.** Probar un lanzador y una criatura aliada visible y no exenta. Confirmar los límites al cambiar de nivel y el ajuste manual del DJ. Reducir de 100% a 95% y volver a subir. Desde la ficha afectada, probar los cuatro tramos de Paranoia. Desde la ficha del lanzador, seleccionar a quien se oculta para tirar la salvación de Sabiduría con la CD correcta. Comprobar Face of Wisdom y las exclusiones con dnd5e y con Midi-QOL/DAE.
- **Shadow Killer.** Elegir una característica de EM con menor modificador. Probar Shadow Strike con un objetivo que conoce la técnica y otro que la desconoce. Comparar el daño con el arma real en Zero Hour y Merciful Shadow. Usar una vez Shadows of Mortality, intentar repetir en el mismo turno y verificar que un ataque posterior conserva su crítico normal. Probar Shadow Release con las dos activaciones y confirmar 2 EM y el bloqueo de acción, acción adicional y movimiento tras el turno completo.

## Cursed Technique Overhaul — lote 5

| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Madness Enhancement · p. 141 | Exige el temporizador activo y un objetivo. Registra un uso por turno en combate. El marcador aplica 5% más 5% por EM adicional, hasta competencia, y respeta el límite de corrupción del lanzador. | Confirmar el impacto cuerpo a cuerpo antes de usarla. Revisar el escalado registrado por la tarjeta y la aplicación de efectos con dnd5e y Midi-QOL. |
| Maximum: Rumination · p. 141 | Cuesta 6 EM. La tarjeta conserva la corrupción del objetivo al lanzar. Los rolls vinculados aplican 1d10 psíquico por cada 10% completo en fallo de Inteligencia, con desventaja estrictamente por encima de 50%. Usa la CD de EM elegida. | Confirmar visibilidad y que la corrupción procede del lanzador. Probar la tarjeta nativa y el flujo de Midi-QOL con 50%, 55% y 65%, cambiando la selección antes de pulsar daño. |
| Domain Expansion: Theia Mania · p. 142 | El pulso selecciona criaturas sin distinguir bandos, comprueba que estén dentro de la apertura activa y registra una activación por asalto en combate. | El DJ pulsa en iniciativa 20 y comprueba las defensas contra el impacto garantizado. |

## Cursed Technique Overhaul — lote 6

| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Shadow Strike · p. 222 | Minor Illusion tiene una actividad de una acción, 5 pies de alcance y un minuto, sin coste de EM. | El DJ adjudica el sonido o imagen, su ubicación y el examen de la ilusión. |
| Dark Binding · p. 223 | El ataque con arma se confirma en mesa. Una sola aplicación por 3 EM inflige agarrado y apresado con duración abierta. Bloquea los desplazamientos solicitados por jugadores, incluidos los cambios de elevación, y el DJ conserva el control. Se eliminan ambas condiciones al retirar ese efecto. | Resolver el ataque que retira el arma, su inventario y la sustitución del daño inicial. Comprobar en mesa la aplicación y retirada con dnd5e y Midi-QOL y el movimiento que el DJ autorice. Una inmovilización de versiones anteriores puede tener dos efectos separados. |
| Void Steps · p. 223 | Tras Esconderse, un ataque tirado o usar una técnica elimina el efecto propio y respeta otras invisibilidades. Hay una actividad para terminarlo al entrar en luz plena. Pass Without Trace cuesta 2 EM y configura concentración de hasta una hora, +10 a Sigilo y selección en 30 pies. Conserva la visión en la oscuridad de 200 pies. | Comprobar luz tenue y luz plena, visibilidad en oscuridad mágica y comprobaciones de rastreo. Al perder concentración, comprobar que se retiren los beneficios en todos los receptores. |

Minor Illusion y Pass Without Trace se contrastaron con las [reglas básicas de D&D 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells). Se comprobó en código fuente cómo leen el campo de concentración [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/data/activity/base-activity.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/data/activity/base-activity.mjs).

## Cursed Technique Overhaul — lote 7

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Zero Hour · V.6 p. 223 | El pulso se valida contra la apertura activa y admite entre una y tres criaturas distintas dentro del dominio, con las exclusiones por defensas existentes. Registra un uso por asalto. Una tirada vinculada a la tarjeta de una apertura anterior se rechaza al reabrir el dominio. | El DJ usa el pulso en iniciativa 20 y adjudica la visibilidad especial de las sombras. El cálculo completo del daño se detalla en el lote 10. |
| Face of Wisdom · CT Reversals p. 21 | Cuesta 6 EM y el lanzador recibe protección durante dos minutos. El seguimiento comparte el tiempo restante con criaturas elegidas en 30 pies. Los efectos de receptores se enlazan al del lanzador. Se bloquea el solapamiento de ambas activaciones del mismo lanzador y el pulso de Madness Inducement exige su temporizador. La ventaja nativa se limita a Inteligencia, Sabiduría y Carisma. | El DJ confirma que las criaturas vean al lanzador. Verificar resistencia psíquica, inmunidad a hechizado y asustado y la retirada de efectos al desactivar la fuente con dnd5e y Midi-QOL/DAE. También comprobar un personaje que recibe la protección de otro lanzador. |

Los efectos compartidos usan el vínculo de dependencias de dnd5e. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/mixins/dependent.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/mixins/dependent.mjs)

## Cursed Technique Overhaul — lote 8

| Habilidad V.6 | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Madness Removal · p. 141 | Al terminar un descanso largo con corrupción arraigada en el 25%, se ofrece una salvación nativa de Sabiduría. Un éxito conserva el 25% y permite bajar hasta 0% con las salvaciones normales posteriores. Se guarda la CD de la última fuente identificada que aumentó realmente la corrupción. El DJ puede introducir la CD para registros anteriores o confirmar un éxito resuelto en mesa. | Se automatiza el paso del suelo de 25% a 0%. La mesa interpreta las franjas superiores y adjudica qué lanzador corresponde cuando hay varias fuentes. Verificar que un descanso corto, un fallo o una tirada cancelada conservan el suelo, y que el éxito habilita el siguiente −5%. |
| Theia Mania · p. 142 | El pulso añade efectivamente 5 puntos de corrupción. Las tiradas nativas aplican −1 por cada 10% completo a la ficha situada dentro del dominio activo. La tirada usa el token de su hablante si hay varios vinculados al mismo actor. Daño y curación reciben una sola penalización por tirada, cargada al primer componente. | Probar ataques, pruebas, salvaciones, iniciativa y daño con dnd5e y Midi-QOL al cruzar el borde del dominio. El DJ ajusta tiradas de macros fuera del flujo nativo y daño de varios tipos si el primer componente no absorbe los puntos de penalización. |

Se comprobó el punto de extensión de las tiradas nativas en [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/dice/basic-roll.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/dice/basic-roll.mjs).

## Cursed Technique Overhaul — lote 9

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Obsession and Insanity · V.6 pp. 140–141 | Desde 50% termina la concentración mediante dnd5e y se bloquean nuevas actividades que la requieren antes de consumir recursos. Al cargar también se revisan efectos vigentes. Desde 90%, la criatura puede tirar Sabiduría desde su panel una vez por turno con la CD guardada. Al fallar, se elige una de ocho direcciones mediante un d8. El DJ puede introducir la CD de registros anteriores. | Probar con un conjuro concentrado y efectos dependientes, con y sin Midi-QOL/DAE, bajar a 45% y verificar que recupera la posibilidad de concentrarse. Confirmar el flujo de dirección como jugador y DJ. El manual indica dirección aleatoria y deja la distancia sin cuantificar. El DJ resuelve distancia, obstáculos y colocación. |

La pérdida de concentración usa el método del actor y el bloqueo usa el punto de extensión previo a crear la concentración. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/actor/actor.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/actor/actor.mjs)

## Cursed Technique Overhaul — lote 10

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Shadow Strike · V.6 p. 222 | Conserva 1 EM. Tras confirmar el ataque, usa la tirada nativa del arma o ataque desarmado y presenta el resultado completo como daño necrótico con el modificador de EM según nivel. Conserva la actividad de salvación de Destreza para objetivos que conocen la técnica. | Adjudicar sombras visibles, Percepción, impacto y el daño definitivo. Verificar armas versátiles y bonificadores situacionales. |
| Shadows of Mortality · V.6 p. 223 | Conserva la acción gratuita por 1 EM. Un objetivo sorprendido o que aún espera turno en la primera ronda causa crítico en la tirada seleccionada. La tirada especial omite Black Flash sin consumir una marca ajena. | Verificar el gasto, el crítico y la selección del ataque con dnd5e y Midi-QOL. El DJ puede confirmar un crítico que no se deduzca de la iniciativa, por ejemplo al incorporar un combatiente tarde. |
| Merciful Shadow · CT Reversals p. 39 | Conserva 2 EM. Ante un impacto, obtiene la tirada del arma o ataque desarmado elegido sin crear una tarjeta de daño del ataque. Presenta la curación resultante con el bono de EM y admite daño a dos manos de arma versátil. Ante un fallo registra el lanzamiento sin tirar daño. | Confirmar que el objetivo esté al alcance y que el ataque se elija antes de aplicar daño. Los ataques que requieren munición o bonificaciones situacionales pueden necesitar adjudicación. |
| Zero Hour · V.6 p. 223 | El pulso calcula una sola tirada completa del arma o ataque desarmado, añade cuatro veces el modificador de EM y presenta el total necrótico para cada criatura elegible. Mantiene el límite de tres y un uso por asalto por apertura. | Pulsar en iniciativa 20, confirmar visibilidad y aplicar el daño en mesa. Probar con defensas del dominio y armas con más de un componente. |
| Dark Binding · V.6 p. 223 | Cobra 3 EM por ataque declarado. El jugador registra el arma y el resultado antes del daño. En un impacto el DJ aplica desde la tarjeta un único efecto que registra el arma, impide el movimiento y aplica agarrado y apresado. | Adjudicar el impacto, omitir el daño del arma al acertar y retirar el efecto al sacar el arma como ataque. Comprobar el flujo con Midi-QOL y gestionar el arma en inventario. |
| Mimicry · V.6 pp. 256–257 | El cupo es el modificador de EM. Antes de gastar 3 EM, el jugador elige qué rasgo visto copiar y qué copias retirar si necesita espacio. Una tirada fallida conserva las copias. Cancelar conserva las copias y la EM. Las copias rechazan el escalado y registran un uso por resolución. | Verificar permisos sobre el actor de origen, la selección con una cuenta de jugador y las limitaciones sobre efectos simultáneos. La mesa confirma si vio el rasgo y si cuenta con una parte del cuerpo de su usuario. |

El DJ activo puede aplicar el resultado desde la tarjeta, una vez por objetivo registrado. Si Foundry interrumpe la escritura, la tarjeta conserva el estado pendiente para evitar repetir un cambio incierto. En la prueba en vivo, comprobar inmunidades al daño necrótico, límites de curación y retirada de objetivos.

La tirada base reutiliza la configuración y el constructor de daño de dnd5e con creación de tarjeta desactivada. La técnica presenta un solo resultado. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/activity/mixin.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/activity/mixin.mjs)

## Cursed Technique Overhaul — lote 11

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| True Mutual Love · V.6 p. 257 | El gasto de EM de los rasgos de técnica, incluidas las copias, es cero mientras el lanzador permanezca dentro de su propia apertura. Se conservan los usos de la copia y el coste de expansión. La tarjeta registra un pulso por asalto y lista las copias disponibles y los hostiles elegibles. | La activación desde la tarjeta se detalla en el lote 13. |
| Well’s Unknown Abyss · V.6 p. 248 | Tras pagar, el DJ puede crear una ficha separada con los PG y tamaño cotizados, la velocidad de vuelo de Nue o el objeto del donante. Se preserva la plantilla personalizada. Si se prepara un borrador, la tarjeta solo registra sus propios tokens sin vínculo. | El DJ coloca las fichas y registra la cantidad pagada. Probar las ocho alteraciones, los efectos de cada objeto copiado y el final de la invocación en Foundry. La preparación manual sigue disponible si cambió el perfil. |
| Chimera Shadow Garden · V.6 p. 249 | Los shikigamis normales cuestan 0 EM mientras el invocador permanezca dentro de su propio dominio. Se conservan sus requisitos de doma y cupo, y se cobra Abyss y Shadow Clones como antes. | Verificar la colocación de fichas con dnd5e y Midi-QOL. Las copias de shikigamis se detallan en el lote 12. |

## Cursed Technique Overhaul — lote 12

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Shikigami Clones · V.6 p. 249 | Durante el turno del invocador, la tarjeta cotiza el perfil domado elegido a su precio fuera del dominio. El DJ puede colocar hasta el modificador de EM en copias sin vínculo. El flujo comprueba Mahoraga, la posición, el gasto y la acción del perfil. El registro distingue cada copia de su original. | Probar la colocación nativa en dnd5e 5.3 y 6.1, el gasto con Midi-QOL y los efectos del perfil personalizado. Si Foundry interrumpe la escritura tras el cobro, el DJ revisa la tarjeta pendiente y los tokens de la escena. |
| Stronger Bond · V.6 p. 257 | La actividad guarda dos características distintas. Las manifestaciones posteriores ganan +2 a ambas puntuaciones y sus máximos en el token, más los PG temporales existentes. Un efecto de +2 a la puntuación de EM y su máximo del invocador dura mientras el registro conserve una manifestación completa. | Comprobar el máximo y los modificadores derivados en la ficha real. Cambiar la selección se aplica a la siguiente manifestación. Verificar el cierre al morir, retirar o expirar la última manifestación. |

Las copias reutilizan la preparación del token de la actividad de invocación. Midi-QOL registra la acción tras crear las fichas cuando su API está disponible. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/activity/summon.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/activity/summon.mjs) · [Midi-QOL](https://github.com/tposney/midi-qol/blob/dnd6/MACROS.md)

## Cursed Technique Overhaul — lote 13

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| True Mutual Love · V.6 p. 257 | La tarjeta permite al DJ activar una copia ofensiva instantánea contra los hostiles elegibles de la apertura y el asalto en curso. Usa una actividad temporal, conserva la acción normal y descuenta un solo uso. Rechaza tarjetas repetidas o caducadas, excluye aliados y defensas y reserva el intento si su estado es incierto. | El DJ usa la tarjeta en iniciativa 20 y adjudica disposiciones ambiguas, efectos persistentes y las demás copias especiales. Probar rollos y aplicación de efectos con y sin Midi-QOL. |
| Mimicry · V.6 pp. 256–257 | Las copias nuevas omiten invocaciones y perfiles de VD 5 o superior. Una comprobación en la colocación nativa cubre copias anteriores. La tarjeta conserva los datos de la copia al consumir su último uso y puede terminar la tirada. | Comprobar las tarjetas nativas 5.3 y 6.1, los permisos de compendio y los perfiles personalizados. En una copia antigua, el rechazo en la colocación puede ocurrir después de consumir la actividad. |

La acción extra usa los objetivos explícitos de Midi-QOL, y dnd5e recibe la selección de la escena. Las tarjetas de uso conservan la copia con los datos que reconocen ambos sistemas. [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/chat-message.mjs) · [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/chat-message.mjs) · [Midi-QOL](https://github.com/tposney/midi-qol/blob/dnd6/MACROS.md)

## Cursed Technique Overhaul — lote 14

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Zero Gravity · V.6 pp. 53–54 | El DJ aplica el pulso una vez por asalto a las criaturas elegidas y elegibles sin tirar las salvaciones de Antigravity. Gravity Field interrumpe la concentración e impone desventaja de ataque y Boosted System aplica aturdimiento hasta el final del siguiente turno. Se puede liberar a criaturas elegidas, o a todas sin selección. El cierre retira los efectos ligados a la apertura y respeta las otras salvaciones y condiciones. | Confirmar la altura, los objetos de agarre, los choques y las caídas en mesa. Usar la tarjeta en iniciativa 20 y verificar la desventaja, la salida de la barrera y las duraciones con y sin Midi-QOL y DAE. |
| Antigravity Shield · V.6 p. 54 | La reacción alternativa conserva los 2 EM y exige una criatura distinta a 5 pies y constancia de Esquivar, o adjudicación del DJ. La reducción excluye psíquico y toma el nivel y el modificador de EM del lanzador. En simulación, la desventaja afecta al ataque contra la ficha protegida y el escudo vence al inicio del próximo turno del lanzador. | Confirmar el ataque detonante, la aplicación de la reacción al objetivo ajeno y la expiración en Foundry con y sin Midi-QOL y DAE. |

## Cursed Technique Overhaul — lote 15

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Sweeping Gravity · V.6 p. 54 | La tarjeta registra la CD de EM del lanzamiento con Boosted System. Midi-QOL omite la tirada solo para objetivos con puntuación de Destreza inferior a la CD y los incluye entre los fallos. dnd5e bloquea únicamente la salvación de Destreza vinculada a esa tarjeta y avisa que se aplique Lifted desde ella. | Probar el flujo en dnd5e 5.3 y 6.1 con y sin Midi-QOL y DAE. El DJ determina si hay un objeto fijo al alcance y resuelve la elevación y el choque. |
| Light Fall · V.6 p. 54 | Reacción de 1 EM con el lanzador y hasta competencia en otras criaturas a 120 pies. La inmunidad se limita al tipo `falling` en versiones que lo tienen. El efecto dura hasta aterrizar y se retira al aplicar ese daño. | El DJ verifica la caída y el descenso de 60 pies por asalto. También retira el efecto si el aterrizaje no genera daño tipado o la versión carece de ese tipo. Confirmar selección, caída y expiración en Foundry. |

Los hooks se contrastaron con [Midi-QOL](https://raw.githubusercontent.com/tposney/midi-qol/dnd6/src/module/Workflow.ts) y la [guía de efectos activos de dnd5e](https://github.com/foundryvtt/dnd5e/wiki/Active-Effect-Guide).

## Cursed Technique Overhaul — lote 16

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Kaichi · V.6 p. 55 | El ataque cuerpo a cuerpo de 30 pies usa la bonificación de la característica elegida para EM. Conserva los dados por nivel y el coste de 1 EM para invocar. | Confirmar la tirada nativa y adjudicar el ataque adicional en cada turno del usuario mientras dure el cuerno. |
| Reiki · V.6 p. 55 | La bonificación de CA de +5 termina al inicio del próximo turno. El doble movimiento incluye excavar, dura hasta el final del próximo turno y se renueva sin acumularse. | Confirmar aplicación de efectos, retroceso del turno y la reacción con y sin Midi-QOL y DAE. |
| Kirin y Auspicious Beasts’ Realm · V.6 pp. 55–56 | Kirin conserva 5 PG temporales por EM e inmoviliza hasta el inicio del siguiente turno. El pulso gratuito calcula los PG temporales con el modificador de EM elegido y deja intacto el movimiento. | El DJ controla el pulso en iniciativa 20, las demás bestias activas en el dominio y la supresión del agotamiento mientras queden los PG temporales de Kirin. |
| Ryu · V.6 p. 56 | El aterrizaje cuesta 10 EM y usa 8d10 perforante con salvación de Fuerza contra la CD de EM. La orden es una acción adicional separada y el marcador de diez minutos se aplica al colocar a Ryu. | El manual consultado no ofrece ficha de Ryu. El DJ coloca su ficha, determina quién ocupa el punto y aplica Esquivar, inconsciencia y el bloqueo de diez minutos tras su destrucción. Probar también el aterrizaje sin objetivo. |
| Inauspicious Beast Banishment · CT Reversals p. 2 | La reversión ofrece acción y reacción, ambas de 5 EM. La tarjeta usa la CD de EM y selecciona manualmente hasta 60 pies. | Confirmar las dos activaciones. El DJ elige a los invocadores, resuelve la salvación de EM y retira las invocaciones de quienes fallen. |

El ataque de Kaichi usa la fórmula nativa de bonificación fija de [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/data/activity/attack-data.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/data/activity/attack-data.mjs).

## Cursed Technique Overhaul — lote 17

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Cursed Crows y Raven’s Eye · V.6 pp. 57–58 | El contador empieza con tres cuervos y conserva los valores previos, incluido cero. Raven’s Eye sigue leyendo el contador para la Percepción pasiva. | El DJ identifica a los cuervos disponibles y adjudica su control, la visión a través de ellos y la ceguera. Comprobar la preparación de Percepción al importar fichas antiguas. |
| Omen of Death · V.6 p. 57 | La salvación inicial usa la CD de EM y se dirige a criaturas elegidas a 30 pies. Los ataques contra un único objetivo asustado reciben ventaja nativa y con Midi-QOL. | Probar la selección de objetivos visibles y la repetición de la salvación al final del turno. Resolver ataques con varios objetivos según la condición de cada uno. |
| Bird Strike y Black Mahakala · V.6 p. 58 | Las actividades usan la CD de EM. Bird Strike conserva 8 EM, 10d10 necrótico en fallo, mitad en éxito y la extremidad en fallo. El pulso gratuito conserva tres objetivos como máximo. | El DJ valida el alcance de vuelo desde el cuervo, la pérdida del cuervo y el pulso del dominio en iniciativa 20. Verificar el daño y las extremidades en Foundry. |
| White Bird Manipulation · CT Reversals p. 3 | La conversión cuesta 2 EM por cuervo y la curación usa 1d8 por EM con el tope del manual. La protección es un marcador sin ventaja general. La curación y la protección toman a la paloma como referencia. | El DJ confirma las cantidades, el consumo de la paloma, las distancias, las salvaciones contra miedo y encanto, la estabilización y la supresión temporal. |

## Cursed Technique Overhaul — lote 18

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Dark Cube y Black Box Reinforcement · V.6 p. 59 | El tope se comprueba antes del cobro y continúa aplicándose al registrar el cubo. Exige Black Box Reinforcement para gastar más EM. El límite es el modificador de EM y se duplica a nivel 11. La CA del cubo y la salvación usan la CD de EM elegida. | Confirmar el escalado en el diálogo nativo, el tamaño Grande o inferior, la luz dentro del cubo y la cobertura. |
| Maximum: Midnight Armor · V.6 p. 60 | El coste adicional se limita a dos veces el modificador de EM. Los PG temporales base y la CA del cubo usan la característica de EM elegida. El ataque desarmado usa la bonificación de ataque de EM y 3d8 + modificador de EM necrótico. | La tarjeta calcula el gasto adicional como Persistence. El DJ adjudica la distribución sin Size, la vigencia de la armadura y su fin al agotar los PG temporales. |
| Glass Box y Glass Weakening · CT Reversals pp. 3–4 | La acción, la reacción, la rotura y la CA usan la CD de EM. La rotura calcula el número de d8 con el modificador de EM y la competencia. El lado del cubo se limita a 20 pies y conserva los demás efectos de las debilidades pagadas. | Confirmar colocación, alcance desde el cubo destruido, desventaja de quienes estaban dentro y el daño adicional por debilidad. |
| Perfect Cube y Primordial Gap · V.6 p. 60 | Reglas contrastadas con el manual. El lote 19 cubre el lanzamiento de Perfect Cube y los Dark Cubes creados dentro de Primordial Gap. | Queda el pulso de iniciativa 20 y sus tres cubos ligados al dominio. |

## Cursed Technique Overhaul — lote 19

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Perfect Cube · V.6 p. 60 | Una acción cuesta 7 EM e incluye los cinco refuerzos del suplemento de 5 EM. Los demás refuerzos conservan el tope habitual. El cubo resiste el daño tipado y sin tipo y rechaza Barrier Intruder. | Probar colocación, aplicación de la salvación y recarga de escena. El DJ adjudica visión y las habilidades especiales contra objetos, estructuras o barreras. |
| Primordial Gap · V.6 p. 60 | Los Dark Cubes que el lanzador coloca dentro de su propio dominio activo se registran como Perfect Cubes sin cobrar el suplemento. | Queda registrar el pulso de iniciativa 20 con hasta tres cubos y retirarlos al cerrar el dominio. |
| Ignition y Mantle of Courage · V.6 p. 61 | Se impide gastar sobre la competencia al usar Ignition. La activación de Mantle comprueba que Ignition esté activo antes de gastar 3 EM. | Probar el efecto activo en Foundry, las entradas al aura, la aplicación al arma elegida y los ataques desarmados. |
| Maximum: Conflagration · V.6 p. 62 | El cono usa la CD de EM. La tarjeta de quemaduras graves registra la competencia del lanzador al aplicar el efecto y se retira cuando la víctima completa un descanso largo. | El DJ aplica la tarjeta solo si la salvación falla por 5 o más. Comprobar daño de fuego y expiración con dnd5e, Midi-QOL y DAE. La variante de Blazing Courage de Creeps and Curses V.3.1 p. 112 tiene su propia progresión. |

## Cursed Technique Overhaul — lote 20

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Freezing Resolve · CT Reversals p. 5 | El gasto usa la característica de EM elegida, con un máximo de dos veces el modificador y un mínimo de 2 EM para ese máximo. El texto cambia la unidad al nivel 6. Aplica 2d6 por cada 2 EM en el tramo base, 2d8 por EM a nivel 6 y 2d10 por EM a nivel 11. | Comprobar los dados en la tirada de arma. El DJ identifica el arma sostenida y aplica la reparación temporal de la hoja. |
| Mantle of Resolve · CT Reversals p. 5 | La acción cuesta 6 EM y requiere Freezing Resolve. El aura conserva el número de dados registrado al aplicarse, permite elegir cualquier criatura y usa la CD de EM. La mitad de daño y el efecto de velocidad 0 se separan según el resultado de la salvación. | El DJ comprueba entrada e inicio de turno en el aura y adjudica cuánto dura la inmovilización. Probar el flujo con y sin Midi-QOL y DAE. |

## Cursed Technique Overhaul — lote 21

| Habilidad y fuente | Comprobado en datos o simulación | Pendiente en Foundry |
|---|---|---|
| Fire of the Heart · V.6 p. 62 | El pulso gratuito admite criaturas elegidas dentro del dominio. El DJ aplica una tirada compartida con el máximo de Ignition, sin salvación. La tarjeta queda vinculada a la apertura y al asalto y respeta las defensas de dominio. Con el ajuste de impacto garantizado activado, las armas cuerpo a cuerpo equipadas lo reciben contra objetivos elegibles. | Probar el flujo en iniciativa 20 con dnd5e, Midi-QOL y DAE. El DJ aplica el daño de Ignition máximo del arma sostenida e identifica qué armas se llevan realmente en la mano. |
| Regresiones de v2.32.1 · V.6 pp. 59–62 | El selector de Dark Cube, Perfect Cube y Midnight Armor admite el último refuerzo permitido. La colocación fuera de alcance se rechaza con devolución de EM. Fire of the Heart libera el pulso si falla la creación de su tarjeta y detiene el daño restante si avanza el asalto. Un dominio incompleto no da impacto garantizado al arma. | Verificar el diálogo, el reembolso y la tarjeta del DJ en una partida real. |

## Revisión de los PR 147 a 150

Se recuperaron los [relevos de auditoría](INNATE_SPELL_AUDIT_HANDOFFS.md) de las ramas de Claude. El inventario de este archivo se sigue generando a partir de los compendios.

| Habilidad | Comprobado en simulación | Pendiente en Foundry |
|---|---|---|
| Inverse y Power Inversion · PR #148 | Cambian el total que descuenta PG y usan la característica de EM elegida. Conservan la curación, los PG temporales y sus máximos. | Probar un daño mixto con la tarjeta de combate nativa y con Midi-QOL. |
| Strong Destiny, Virtual Mass y Circuit Breaker · PR #145, #147 y #149 | Los temporizadores escriben el formato de duración de Foundry 14. Los efectos caducados se excluyen al comprobar las actividades que los requieren o que los bloquean. | Comprobar activación y cambio de asalto o de tiempo de mundo con dnd5e y DAE. |

El total de daño que se aplica a PG se contrastó con el código de [dnd5e 5.3.3](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-5.3.3/module/documents/actor/actor.mjs) y [dnd5e 6.1.0](https://raw.githubusercontent.com/foundryvtt/dnd5e/release-6.1.0/module/documents/actor/actor.mjs).

## Auditoría global de técnicas — lote 4: semántica del tope de escalado (Claude)

En el diálogo de uso de dnd5e 6.1 (`ActivityUsageDialog`), `consumption.scaling.max` es el **valor** de escalado más alto (1 + EM extra) y `usageConfig.scaling` guarda solo los pasos extra. Si el tope vale 1 o menos, el diálogo oculta el escalado. Varias fórmulas y `outputScalingLimit` (Reduced/Maximum Output) contaban el tope como pasos extra. Con eso, el diálogo no dejaba alcanzar la EM total del manual, y Reduced Output devolvía al diálogo un tope con un paso de menos.

- **`outputScalingLimit`:** convierte el tope en pasos extra (`max − 1`) y devuelve `límite + 1` al diálogo. Pruebas de `runtime.test.mjs` adaptadas (`max: "3"` / `"1 + @abilities.wis.mod"` para el mismo escenario).
- **Simulador de pruebas:** `simplifyBonus` evalúa aritmética con `floor`, `ceil`, `min` y `max`, como el de dnd5e.

| Técnica | Actividad | Tope anterior | Tope nuevo |
|---|---|---|---|
| Limitless | Lapse Blue / Maximum Output | `mod − 1` / `mod − 5` | `max(1, mod)` / `max(1, mod − 4)` |
| Limitless | Offensive Infinity (Repel y Crush) | `mod − 1` | `max(1, mod)` |
| Limitless | Reversal Red (2 EM por paso, hasta 2 × mod) | `mod − 1` | `max(1, mod)` |
| Ten Shadows | Shadow Clones (Chimera Shadow Garden) | `mod − 1` | `max(1, mod)` |
| Antigravity System | dote Repelling Forces (hasta 3 EM) | 2 | 3 |
| Missile Fist | Brutal Bombardment (6 + hasta mod) | `mod` | `1 + mod` |
| Disaster Storms | Sunny Day (6 + hasta 2 × competencia) | `6 + 2 × comp.` (4 de más) | `1 + 2 × comp.` |
| Projection Sorcery | Replay (2 EM por paso, hasta 2 × mod) | `2 × mod` (el doble) | `mod` |
| Disaster Vermin | Earthen Insect Trance (hasta 2 insectos) | 4 | 2 |
| Construction | Liquid Metal (hasta 4 EM) | 3 | 4 |
| Earth Manipulation | dote Rock Burst | base 1 y `floor(comp. / 2)` | reacción gratis y `1 + floor(comp. / 2)` |
| Esoteric Art | Cursed Painting (EM extra hasta el mod.) | `2 × mod` | `1 + mod` |

Black Box: Dark Cube, Perfect Cube y Maximum: Midnight Armor ya usaban `1 + …` (2.32.1). Glass Weakening tenía `2 × mod` (el doble de debilitamientos); ahora `max(1, mod)`: hasta 2 × mod EM extra a 2 por debilitamiento, con el primero en la base de 2 EM.

## Inventario por técnica

### Antigravity System (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Antigravity | 1 | save:Antigravity (3 CE; add CE with Lasting Field); damage:Fall damage (field ends); save:Disorienting Gravity (Gravity Field); utility:Nauseating Gravity (Boosted System) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/antigravity_YYIXcaNXo5YH89Yp.json) |
| Gravity Field | 3 | utility:Light Fall — Reaction (1 CE); save:Disorienting Gravity: lifted creature (CON) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/gravity-field_XJWuaIPUC0PQuyZ1.json) |
| Antigravity Shield | 6 | utility:Reaction (2 CE); utility:Shield another creature while dodging (2 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/antigravity-shield_PeFhjb43m6fIn3JU.json) |
| Boosted System | 11 | utility:Lasting Field (scale the Antigravity cast); utility:Nauseating Gravity: failed Disorienting save → stunned | Utilidad con efecto: comprobar activación | [JSON](../src/packs/jjk5e-techniques/boosted-system_7QrXKBBmTXN0jBGO.json) |
| Domain Expansion: Zero Gravity | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: Antigravity (sure-hit); utility:Release Antigravity | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-zero-gravity_PMfC5O2A8EvH721k.json) |

### Auspicious Beast Summon (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Auspicious Beast #1: Kaichi | 1 | utility:Summon Kaichi — Action (1 CE); attack:Kaichi Horn (extra attack) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/auspicious-beast-1-kaichi_YljWeNwIC8We2aY4.json) |
| Auspicious Beast #2: Reiki | 3 | utility:Bonus Action (1 CE); utility:Reaction (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/auspicious-beast-2-reiki_KToQLeKrM7o8UuVK.json) |
| Auspicious Beast #3: Kirin | 6 | heal:Bonus Action (1+ CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/auspicious-beast-3-kirin_1rOPHbR5sjBm2zKZ.json) |
| Auspicious Beast #4: Ryu | 11 | save:Action (10 CE); utility:Ryu: command (bonus action); utility:Track Ryu after placing it | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/auspicious-beast-4-ryu_NcFMNwa5YsVhp9y3.json) |
| Domain Expansion: Auspicious Beasts’ Realm | 18 | utility:Expand Domain (20 CE); heal:Initiative 20: Kirin refresh | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-auspicious-beasts-realm_1YkXcsbuzkLSjva5.json) |

### Black Bird Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Crows | 1 | utility:Action (1 CE); utility:See through a crow (Action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-crows_y3LBulYKMnbDwSNs.json) |
| Omen of Death | 3 | save:Bonus Action | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/omen-of-death_aCWMUrg04UP5kxwC.json) |
| Raven’s Eye | 6 | utility:Bonus Action | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/raven-s-eye_VRx1ByQ8bVhRmbdx.json) |
| Bird Strike | 11 | save:Action (8 CE); utility:Damaged limb (d6) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/bird-strike_9Q2ddIFWSmNrpEH8.json) |
| Domain Expansion: Black Mahakala | 18 | utility:Expand Domain (20 CE); save:Initiative 20: Bird Strike ×3 (free) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-black-mahakala_Ao4mm1RP1nEiYzPS.json) |

### Black Box (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Dark Cube | 1 | save:Action (2+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/dark-cube_gniQgtH4HauRqvgz.json) |
| Perfect Cube | 6 | save:Create Perfect Cube (7+ CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/perfect-cube_0VcTooXJ3pi9MX0A.json) |
| Maximum: Midnight Armor | 11 | heal:Action (6+ CE); attack:Midnight Armor strike (unarmed) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-midnight-armor_LUVi8jTFaORAG7eK.json) |
| Domain Expansion: Primordial Gap | 18 | utility:Expand Domain (20 CE); save:Initiative 20: three Perfect Cubes | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-primordial-gap_eaPQms8jfUQLLGOl.json) |

### Blazing Courage (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Ignition | 1 | utility:Ignition — 1 CE; utility:Ignition — 2 CE; utility:Ignition — 3 CE; utility:Ignition — 4 CE; utility:Ignition — 5 CE; utility:Ignition — 6 CE | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ignition_frIRVKvBDYwCRUVj.json) |
| Mantle of Courage | 3 | utility:Mantle on — free action (3 CE); save:Mantle: burn (enters / starts turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/mantle-of-courage_zPJOSM22ueBIRL4q.json) |
| Maximum: Conflagration | 11 | save:Action (10 CE); utility:Severe burns (failed by 5+) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-conflagration_aUswLfL2rRp0CXOG.json) |
| Domain Expansion: Fire of the Heart | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: Mantle of Courage | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-fire-of-the-heart_vGPxt14AJTLy0Gyu.json) |

### Blood Manipulation (6 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Blood Constructs | 1 | utility:Action (1+ CE, 1+ HP) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/blood-constructs_NKo4xTL2nxoqeOSt.json) |
| Blood Techniques | 1 | save:Crimson Binding (1 CE, 1 HP); save:Crimson Rain (3 CE, 2 HP); attack:Slicing Exorcism (1 CE, 1 HP); utility:Blood Edge (free, CE up to your modifier); save:Blood Burst (1 CE, 1 HP); attack:Blood Meteorite (1 CE, 3 HP); save:Blood Geyser (3 CE, 3 HP); utility:Crimson Rain with Convergence: failed save → prone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/blood-techniques_s8hzPznLcMB8vsLg.json) |
| Flowing Red Scale | 3 | utility:Bonus Action (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/flowing-red-scale_0LPEMZDITFa9osgY.json) |
| Convergence | 6 | utility:Charge (bonus action, reaction and movement); utility:Quick Convergence (1+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/convergence_NY4mXqV70GgnVRot.json) |
| Piercing Blood | 11 | save:Action (8 CE); save:Convergence: sweep the lingering beam | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/piercing-blood_4tuBpUmDZZPmETHW.json) |
| Domain Expansion: Bloodbath | 18 | damage:Initiative 20: blood attacks from inside; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-bloodbath_Fbv1XCPZS9QhB6nh.json) |

### Body Manipulation (1 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Graverobber | 1 | utility:Transfer into a corpse (1 CE, long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/graverobber_QoIxDJ2ApVfogPIv.json) |

### Boogie Woogie (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Boogie | 1 | utility:Action (1 CE); utility:Bonus Action (1 CE); utility:Reaction (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/boogie_5vAGmViQgCS1lFHt.json) |
| Clap Back | 6 | utility:Free-action Boogie (1 CE, once per turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/clap-back_wh6kIPv5jF9mXwov.json) |
| Domain Expansion: Standing Ovation | 18 | utility:Free Boogie (no CE, unlimited); utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-standing-ovation_jH3RgblvAF3tyNmI.json) |

### Centipede Shroud (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Centipede | 1 | utility:Bonus Action (3 CE); utility:Bonus Action (free once per long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-centipede_21lnu8kbAphhST0q.json) |
| Earthquake | 6 | save:Action (3 CE); save:Bonus Action with centipede summoned (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/earthquake_DkEVmnT5xCcHJWzN.json) |
| Hundred Leg Catastrophe | 11 | attack:Action (8 CE); save:Pushed or pulled 30 ft and prone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hundred-leg-catastrophe_k2z0gWagLw0keUWh.json) |
| Domain Expansion: Oomukade Banzai | 18 | utility:Initiative 20: centipedes restrain everyone; utility:Expand Domain (20 CE); damage:Centipedes assist: +2d10 on an attack vs a restrained creature | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-oomukade-banzai_AL362dkbXUfLAD8r.json) |

### Clone (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| One Man Army | 1 | utility:Action (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/one-man-army_BTUW78kwj863OxX0.json) |
| Twice the Fun | 3 | utility:Create clones (3 CE each) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/twice-the-fun_huWZEPcUrmqk36im.json) |
| Four is a Party | 11 | utility:Swap bodies with a clone (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/four-is-a-party_SDramqMcTdzcvVKw.json) |
| Domain Expansion: Divide and Conquer | 18 | utility:Free clone (bonus action, once per turn); utility:Expand Domain (20 CE); utility:Initiative 20: extra clone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-divide-and-conquer_yHfhhod8QZmTjtWa.json) |

### Comedian (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Comedy | 1 | utility:Action (1 CE); save:Regain control (end of turn, DC 15 WIS); utility:Gag dodge — Reaction (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/comedy_Jl4NsvTGrLe6S2DE.json) |
| Commit to the Bit | 3 | utility:Blasting Off — on a melee hit (1 CE); utility:Props — Bonus Action (2 CE); save:Powerful Punchline (3 CE): 30-ft sphere within 80 ft; save:Powerful Punchline (3 CE): 60-ft line; save:Powerful Punchline (3 CE): 30-ft cone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/commit-to-the-bit_ddEwns90CtDAv2iC.json) |
| Maximum: Peak Comedy | 11 | utility:Action (10 CE); damage:Punchline: extra dice (2 CE); save:Cutaway (Action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-peak-comedy_8lD36BfUqndCBmNA.json) |
| Domain Expansion: Stand Up Comedy | 18 | damage:Booed (once per round); utility:Expand Domain (20 CE); utility:Initiative 20: cutaway; utility:Tell a joke (full turn): Persuasion vs Insight | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-stand-up-comedy_kCIBMzUknW2TOySQ.json) |

### Construction (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Construct | 1 | utility:Construct — Bonus Action (3+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/construct_uJBhnTudE8G6T5WK.json) |
| Cursed Creation | 3 | utility:Create a cursed tool (3 CE, +2 per grade above 4) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-creation_3SKl5qzgphoe5in3.json) |
| Liquid Metal | 6 | utility:Liquid Metal (1–4 CE extra) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/liquid-metal_O4cN7o6CDngD9xOo.json) |
| Insectoid Armor | 11 | utility:Bonus Action (10 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/insectoid-armor_BQMHIhgw7gdse8gy.json) |
| Domain Expansion: Threefold Affliction | 18 | utility:Expand Domain (20 CE); utility:Create an item (free in the domain) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-threefold-affliction_Z4nVb185TCkskJ4R.json) |

### Contractual Recreation (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Recreation | 1 | utility:Reservation receipt (4 CE); save:Structure receipt (20 CE); utility:Object / vehicle receipt — Tiny (2 CE); save:Object / vehicle receipt — Small (4 CE); save:Object / vehicle receipt — Medium (6 CE); save:Object / vehicle receipt — Large (8 CE); save:Object / vehicle receipt — Huge (10 CE); save:Object / vehicle receipt — Gargantuan (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/recreation_Z9Ni91hHu2mMVtHZ.json) |
| Quick Spender | 3 | utility:Bonus Action | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/quick-spender_qP8ItUbMudHGs7Ms.json) |
| Contractual Control | 11 | save:Vehicle charge 60 ft (3 CE); attack:Telekinetic weapon (3 CE); utility:Move summoned objects 60 ft (3 CE each) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/contractual-control_KQ0xKxXHF4freo6F.json) |
| Domain Expansion: Black Friday | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: random receipt (d4) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-black-friday_h9YVxaMHywr3BtDi.json) |

### Cursed Cannon (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Granite Blast | 1 | attack:Action (1+ CE); attack:Grape Choux: split blast (+1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/granite-blast_TlxFnlnJaW0uDBcH.json) |
| Maximum: Granita Lusso | 11 | save:Action (6+ CE); utility:Technique Burnout (until end of next turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-granita-lusso_0Vvjb032PUzeQY5O.json) |
| Domain Expansion: Il Gran Dolce | 18 | utility:Expand Domain (20 CE); attack:Initiative 20: Granite Blast ×3 | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-il-gran-dolce_fXBj2a32DG28BgH1.json) |

### Cursed Circuitry (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Circuit | 1 | utility:Circuit on yourself — Bonus Action (2 CE); utility:Circuit on a willing creature (5 CE); utility:Circuit on an item (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/circuit_LLsfnjkR98WtV2WQ.json) |
| Pure Energy Efficiency | 3 |  | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/pure-energy-efficiency_4bXHS5NUENSlo5bS.json) |
| High Performance Circuit | 6 | utility:High Performance Circuit — Bonus Action (2 CE); utility:High Performance item (2 CE); utility:High Performance on a willing creature (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/high-performance-circuit_w5mMIEOHpgEp361L.json) |
| Circuit Breaker | 11 | utility:Release a circuit (bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/circuit-breaker_ySExszCtKEff7Lhl.json) |
| Domain Expansion: Deus ex Machina | 18 | utility:Expand Domain (20 CE); utility:Domain: permanent Circuit; damage:Initiative 20: sap cursed energy | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-deus-ex-machina_Ga4rJYPGjtSVOdr3.json) |

### Cursed Corpse Creation (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Corpse Creation | 1 | utility:Imbue a core (action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-corpse-creation_79ap6DgHUVAq6trE.json) |
| Corpse Tactics | 3 | utility:Cooperative Tactics (part of command); utility:Offensive Tactics (part of command); utility:Defensive Tactics (part of command); utility:Guerilla Tactics (Disengage); utility:Mobility Tactics (Dash) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/corpse-tactics_us4vpuR3VHkSqbfn.json) |
| Perfect Creations | 18 | utility:Command all corpses (bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/perfect-creations_FW1g0lrHsR4I2Dfn.json) |

### Cursed Speech (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Power of Words | 1 | utility:Sleep (1+ CE): 5d8 HP of creatures; save:Return (1+ CE): unsummon; utility:Run Away (2+ CE); save:Blast Away (4+ CE); save:Plummet (6+ CE); save:Get Twisted (8+ CE); save:Get Crushed (10+ CE); utility:Don't Move (12+ CE): Power Word Stun; save:Explode (14+ CE); save:Die (16+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/power-of-words_PYKTN7ypRA7nj61N.json) |
| Interjection | 3 | utility:Bonus Action | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/interjection_OjriXIhJJ8zduMfC.json) |
| Domain Expansion: Echo Chamber | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: a word on everyone (free) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-echo-chamber_nBfeiSn64MN1fSES.json) |

### Cursed Spirit Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Spirit Absorption | 1 | utility:Absorb a cursed spirit (1 CE, action/reaction); save:Eat a curse above your level: CON save, DC 5 + its CR (set the DC); damage:Failed to eat it: 2 exhaustion levels and Xd12 necrotic (X = its CR); save:Every 10 spirits eaten: DC 10 WIS save; utility:Failed the WIS save by 5+: 2 exhaustion levels; utility:Failed the WIS save by 10+: 3 exhaustion levels | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-spirit-absorption_xSoW2QmMDoKA0mY2.json) |
| Curse Infused Spirits | 3 | heal:Sacrifice a spirit: reduce damage (X CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/curse-infused-spirits_sJ7cTapmdLmiABwi.json) |
| Perfect Control | 6 | utility:Summon cursed spirit (bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/perfect-control_W0HmlfoJxTJqDsPv.json) |
| Maximum: Uzumaki | 11 | save:Uzumaki (2+ spirits) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-uzumaki_GcIm0q24VQZQPjMl.json) |
| Domain Expansion: Womb Profusion | 18 | utility:Expand Domain (20 CE); save:Absorb cursed spirits | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-womb-profusion_F55gMSM27KKH5qPV.json) |

### Cursed Transmutation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Basic Transmutation | 1 | utility:Action (1+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/basic-transmutation_JE38jRZe07KGrjZx.json) |
| Chemical Formulae | 3 | save:Transmute Explosion (on hit, 2 CE); heal:Shell (1 CE per 5 temp HP, up to your CE modifier); utility:Harden (2 CE); utility:Slick (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/chemical-formulae_EK3gaDikW90ogzkX.json) |
| Areal Transmute | 6 | save:Slippery (6 CE); save:Explosive: detonate (next turn); damage:Spikey: 2d4 per 5 ft walked; utility:Explosive: prime the ground (6 CE); utility:Spikey: form spikes (6 CE); utility:Shifting: difficult terrain (6 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/areal-transmute_639LoXhgerK4Iwgw.json) |
| Maximum: Railgun | 11 | attack:Action (8 CE); save:Action — save; damage:Impact with object: 2d12; save:Creatures in the path (DEX) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-railgun_7e1MLm2DCQtxl0qA.json) |
| Domain Expansion: Mandala of Dependant Origination | 18 | utility:Expand Domain (20 CE); save:Initiative 20: domain-wide Slippery | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-mandala-of-dependant-or_Y4dv3CGqUaPgeAZk.json) |

### Dark Claw (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Claw | 1 | utility:Form claw — Bonus Action (1 CE); attack:Claw strike | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/claw_uaZXduMgpa7QEYE3.json) |
| Claws Modifications | 3 | damage:Absorbing Claws (on hit, 1 CE): +1d6 necrotic, heal that much; save:Barbed Claws (on hit, 2 CE): CON or bleeding; utility:Brutal / Elemental / Pure (passive options) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/claws-modifications_QHFUIT3ubv4jRSHX.json) |
| Ultimate Claws | 6 | damage:Absorbing Claws (on hit, 1 CE): +2d6 necrotic, heal that much; save:Barbed Claws (on hit, 2 CE): CON or bleeding; utility:Brutal / Elemental / Pure (passive options) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ultimate-claws_knygdgMi5lm5yekS.json) |
| Maximum: Zenith Claw Option | 11 | utility:Crush a cursed tool (3/4/6/10 CE by grade) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-zenith-claw-option_RwJRQgb1vBORMJE1.json) |
| Domain Expansion: Hall of the Five Clawed Dragon | 18 | utility:Expand Domain (20 CE); damage:Initiative 20: guaranteed critical claw; utility:Domain: claws always hit | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-hall-of-the-five-clawed_rccn9Z3zTunjKZM3.json) |

### Dark and Light (8 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Light Constructs | 1 | utility:Form a bar of light (2 CE, 1 minute); attack:Light Construct strike / throw (20/60); attack:Light Beam (1 CE, 6th level): launch the bar at advantage, 60 ft | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/light-constructs_XX6Rnw19OtQjYBnb.json) |
| Light Techniques | 3 | save:Rain of Light (3 CE): 10-ft radius; save:Dark of Dawn (2 CE): 30 ft; save:Rain of Light (3 CE): 15-ft cone | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/light-techniques_HTujAuWtwUzZQr2G.json) |
| Hyperspeed | 6 | attack:Light Beam (1 CE): ranged construct attack at advantage | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hyperspeed_wgDtozCWclpmllfO.json) |
| Maximum: Light Speed | 11 | save:Action (8 CE); save:Per thing passed through: CON vs your own DC | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-light-speed_CaaEcBGImDyI8hBg.json) |
| Domain Expansion: Reverse Transcendence | 18 | damage:Light-speed teleport: 4d12 to a creature at either end; utility:Expand Domain (20 CE); damage:Initiative 20: 6d12 radiant to all; utility:Domain: double speed, movement can't be reacted to | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-reverse-transcendence_YkSDOUb7CYJvTBFE.json) |
| ████ and Dark | — | utility:Darkness (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/and-dark_RyTWIhz0ek8SiIp7.json) |
| Dark Constructs (Reversal) | — | utility:Form a bar of darkness (4 CE, 1 minute); attack:Dark Construct strike / throw (20/60) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/dark-constructs-reversal_HXiFoYwsPXElvgDk.json) |
| Dark Vortex (Reversal) | — | save:Action (12 CE); save:Maintain the vortex (action): repeat the save; utility:Absorb (reaction): reduce the damage by this roll | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/dark-vortex-reversal_FbtpCHsWVTKGQ9Rk.json) |

### Deadly Sentencing (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Judge’s Gavel | 1 | utility:Action (1 CE); utility:Use (limited, no CE); attack:Gavel: Light hammer; attack:Gavel: Maul; attack:Gavel: Pole hammer (reach) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/judge-s-gavel_BP2dCOForc7QrwFI.json) |
| Domain Expansion: Deadly Sentencing | 3 | utility:Evidence (Deadly Sentencing table); utility:Expand Domain (20 CE); utility:Trial (automatic): evidence + contested Persuasion; utility:Sentence: Confiscation; attack:Executioner's Sword (kills on hit); utility:Domain: no offensive actions | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-deadly-sentencing_EdkOzraQgWFnQMJT.json) |
| Gavel Improvements | 6 | utility:Action (2 CE); save:Action | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/gavel-improvements_HrqIX9ihcD7nvEPE.json) |
| Unstopping Justice | 18 | utility:Free Deadly Sentencing (CE mod per long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/unstopping-justice_bxSurrzBgl0GtcSQ.json) |

### Disaster Flames (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Flames of Disaster | 1 | save:Wave of flames — Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/flames-of-disaster_H3zzUtaO4Cap4QOd.json) |
| Erupting Volcanoes | 3 | utility:Create volcanoes (2 CE each); save:Erupt (bonus action, per volcano) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/erupting-volcanoes_wqgf4qz5z0zgYZ9K.json) |
| Ember Insects | 6 | utility:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ember-insects_VSqFE0jfDFne8RpL.json) |
| Maximum: Meteor | 11 | save:Action (10 CE); utility:Rise 120 ft (until end of next turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-meteor_uJD8rltKMIu5fwrr.json) |
| Domain Expansion: Coffin of the Iron Mountain | 18 | damage:Initiative 20: 10d8 fire to all others; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-coffin-of-the-iron-moun_KRWrFxJblGacGrpx.json) |

### Disaster Storms (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Storms of Disaster | 1 | save:Cutting winds — Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/storms-of-disaster_1oP2gwQofeJq4BzA.json) |
| Lightning | 3 | attack:Action (2 CE); attack:Chain to a creature within 10 ft (half damage) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/lightning_rKANGZ47xLsfVBJD.json) |
| Storm Creation | 6 | save:Create storm (3+ CE): 10 ft + 5 ft per extra CE | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/storm-creation_ujyEsUgfQSrgLbJD.json) |
| Maximum: Divine Storm Sovereign | 11 | utility:Divine Storm Sovereign (10 CE); utility:Replace an attack with Lightning (2 CE, no sight needed) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-divine-storm-sovereign_3mJStu8usYRZi2wT.json) |
| Domain Expansion: Heavenly Throne of the Raging Tempest | 18 | damage:Initiative 20: 6d12 lightning to all; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-heavenly-throne-of-the-_QYNj4Bn6j6DQy5LH.json) |

### Disaster Tides (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Tides of Disaster | 1 | attack:Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/tides-of-disaster_OswVkVAkUYOOzURL.json) |
| Domain Expansion: Horizon of Captivating Skhanda | 3 | utility:Free expansion (2 per long rest); utility:Expand Domain (20 CE); utility:Death Swarm (X CE by shikigami) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-horizon-of-captivating-_NUoFYdG435JZWnLM.json) |
| Water Defensive Ring | 6 | heal:Water ring (6 CE); heal:Water ring as reaction (8 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/water-defensive-ring_8R4ubskMKSNo9cjj.json) |
| Flash Flood | 11 | attack:Water ball (6 CE): 10d8 cold, push 80 ft; save:Action (8 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/flash-flood_5EjQTkPsRJ3rKiT9.json) |
| Maximum: Tsunami | 18 | save:Tsunami (8 CE, as 8th-level spell); save:Wall moves 50 ft (start of your turn): 1d10 less each round | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-tsunami_ht3B9B5NSQBfgmUH.json) |

### Disaster Verdure (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Forests of Disaster | 1 | save:Binding Plants (1 CE); utility:Wall of Roots (reaction, 1 CE); save:Piercing Roots (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/forests-of-disaster_rXXHBBI0bIPLLHsu.json) |
| Root Bundle | 3 | attack:Send a ball (bonus action); utility:Create two wooden balls (2 CE); utility:Stand on a ball (bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/root-bundle_u7p2yaIifyDSZYtW.json) |
| Flower Field | 6 | save:Action (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/flower-field_MLLR1v3HhPAmTEO8.json) |
| Cursed Buds | 11 | attack:Cursed buds (6 CE): one attack per bud; utility:Bud tree (10 CE): one bud at each hostile within 30 ft | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-buds_rAbsflTzfT1qFbq4.json) |
| Domain Expansion: Ceremonial Sea of Light | 18 | damage:Initiative 20: Flower Field + 2d4 necrotic; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-ceremonial-sea-of-light_7clE8rWvh6MVK4iK.json) |

### Disaster Vermin (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Vermin of Disaster | 1 | utility:Create Insect Swarm (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/vermin-of-disaster_KCq00fhfScjcilZM.json) |
| Earthen Insect Trance | 3 | utility:Summon pouch insect (2 CE each, up to 2) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/earthen-insect-trance_iPsDZpKgj5u032te.json) |
| Parthenogenesis | 11 | utility:Lay egg (8 CE, −1 per creature devoured in 8 h) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/parthenogenesis_2TX7VyPgCnFRXgkD.json) |
| Domain Expansion: Brood Cathedral of the Crawling God | 18 | damage:Initiative 20: eggs burst (3 creatures, 6d10); utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-brood-cathedral-of-the-_C4DMbvYDumMLyH33.json) |

### Divergent Fist (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Divergent Flow | 1 | damage:Divergent Flow (on hit, 1 CE): delayed necrotic | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/divergent-flow_WwsOi9d6vXukT6rB.json) |
| Martial Prowess | 3 | utility:One-Two (bonus action: two unarmed strikes); save:Manji Kick (on unarmed hit); damage:One-Two: second hit bonus (+3× mod); utility:Weave (Dodge as a reaction) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/martial-prowess_CrWM1xCTd63nJBUq.json) |
| Stance of the Sparks | 11 | utility:Enter Stance of the Sparks (action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/stance-of-the-sparks_dmeqRRSG8j49BR5r.json) |

### Dragon Vein (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Ley Line Command | 3 | utility:Ley Line (3 CE, 1 minute); utility:Reinforce: resist triggering damage (1 CE); utility:Ley Line (3 CE, 1 minute) — 11th level: also immune to grappled, restrained and prone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ley-line-command_qTsOx6OCHUpYLbgX.json) |
| Earth Dragon Soul | 6 | utility:Lock resistance until Ley Line ends (3 CE); damage:Earth Dragon Soul (once per turn on melee hit) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/earth-dragon-soul_XDoCAxQgRPhFISef.json) |
| World Anchor | 11 | utility:Resist all damage (≤ half HP, 3 CE); heal:Start of turn: temp HP (grounded) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/world-anchor_h8SxUENKo3mSge4y.json) |
| Domain Expansion: Of Primordial World | 18 | damage:Crushed: teleport or fly >10 ft (5d10 force, once per turn); utility:Expand Domain (20 CE); utility:Domain: permanent Ley Line | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-of-primordial-world_BOWeUicZygm9sbIU.json) |

### Earth Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Excavation | 1 | save:Stone cubes (1 CE each, up to CE mod) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/excavation_AQpmy5BZluKFUBx2.json) |
| Sculpted Earth | 3 | attack:Rock Blast (1 CE); save:Tremor (3 CE); attack:Rock Blast, necrotic (2 CE); utility:Earthen Armor (1 CE per +1 AC, max prof) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sculpted-earth_CZ2e6aKrHci9L2Qq.json) |
| Wall of Stone | 6 | utility:Wall of Stone (4 CE, ten 10×10 panels); save:Move panels 30 ft (1 CE, DEX or pushed) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/wall-of-stone_G5JohGkx3AABfoyH.json) |
| Stone Arms | 11 | save:Action (5 CE); utility:Keep arms (1 CE, start of turn); save:Crush restrained target | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/stone-arms_pTdglNHJKLO2Srb0.json) |
| Domain Expansion: Trichiliocosm | 18 | damage:Initiative 20: 6d12 + restrained; utility:Expand Domain (20 CE); utility:Reshape: 20-ft chasm (1d10 × 10 ft deep); damage:Spiked terrain: 2d4 per 5 ft moved | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-trichiliocosm_UrKH3JnnRbRhWS8Q.json) |

### Eight Heads (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Eight Lives | 1 | heal:Spend a life (1 CE): revive at half HP | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/eight-lives_iexwqjWgin5qIIIF.json) |
| Collective Will | 3 | utility:Triggered reroll (1 CE; 1/8 uses) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/collective-will_Gnvd68sXDmEW2FWO.json) |
| Fangs of Orochi | 6 | utility:Summon Fangs (1 CE each, up to 8) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/fangs-of-orochi_3IWNlxcrnJFvNxap.json) |
| Maximum: Sacrifice | 11 | utility:Sacrifice barrier (6 CE, needs 3+ Fangs) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-sacrifice_QG7cUSxrMY5gk5jI.json) |
| Domain Expansion: Ama ga Fuchi | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: Orochi bites (1d8 creatures); damage:Orochi bite | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-ama-ga-fuchi_XZKCNxG6TgtmJLys.json) |

### Esoteric Art (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Painting | 1 | save:Cursed Painting (1 CE): DEX or sucked in; utility:Keep creatures inside (1 CE, start of turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-painting_uTkKYysExKqyTfA0.json) |
| Impasto Canvas | 3 | save:Pit Trap (DEX): 2d6 + prone; utility:Ink Shikigami: Ink Wolves (1 CE each); utility:Exit Shift (80 ft); utility:Difficult terrain (15 ft); utility:Structure Generation (30 ft cube); save:Spike Trap (DEX): 2d10 piercing + prone; save:Snare Trap (DEX): restrained; save:Boulder Trap (DEX): 30-ft line, 4d10 + prone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/impasto-canvas_geIiULNWftqTgOLM.json) |
| Sgraffito | 6 | save:Ink Wave (2 CE): 30-ft cone; utility:Greater Ink Wolf (2 CE); utility:Ink Crow (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sgraffito_kxqSZAEhS2KvXJZa.json) |
| Panoramic Composition | 11 | save:Panoramic Composition (1 CE per creature) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/panoramic-composition_1j8EyDLkddYqXHmE.json) |
| Domain Expansion: Magnum Opus | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: two Impasto Canvas effects | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-magnum-opus_kUgWQuaoTcYppNWF.json) |

### Explosive Flesh (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Self-Destruction | 1 | save:Throw Tiny part (tooth, finger, hair) (1 CE + HP); save:Throw Small part (ear, nose) (2 CE + HP); save:Throw Medium part (hand, foot) (4 CE + HP); save:Throw Large part (arm, leg) (6 CE + HP) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/self-destruction_xHgNg53HKZU5LCTU.json) |
| Faster Throws | 3 |  | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/faster-throws_TeIZqCZDUnfAtHgr.json) |
| Guerilla Tactics | 6 | save:Instant explosion (reaction on melee hit given/received) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/guerilla-tactics_RQb419zvaYlemuUU.json) |
| Stronger Explosions | 11 | save:Explosion aftermath (on failed DEX); save:Aftermath at 18th (deafened + blinded) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/stronger-explosions_6HchntUbMrRiBTpO.json) |
| Domain Expansion: True Art | 18 | utility:Expand Domain (20 CE); save:Initiative 20: detonate a creature's limb | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-true-art_Rzlgaj4eRo9sh64x.json) |

### Fa Jin (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Instantaneous Movement | 3 | utility:Gain a Jin charge (start of turn, 1 CE or forgo movement); utility:Spend a charge: +10 ft speed, triple jump; utility:Spend charges: move 10 ft each (reaction, no OA; scale = extra charges) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/instantaneous-movement_Wk2tHOObH8Up9ocX.json) |
| Fist of Explosive Power | 6 | save:Blunt blast: 15-ft cone, CON (3 CE); save:Edged blast: 30-ft line, DEX (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/fist-of-explosive-power_Qg7EnOsToGuy1kOy.json) |
| Maximize Potential Energy | 11 | utility:Give Jin charges by touch (up to CE mod) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximize-potential-energy_9mtD8EPd3LMxJE3R.json) |
| Domain Expansion: Hall of Divine Bagua | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: negative Jin on all | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-hall-of-divine-bagua_WwelZoITRpIds1NY.json) |

### Faceless God (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Madness Inducement | 1 | utility:Activate madness (3 CE, 1 minute); utility:Aura: add 5% Mental Corruption; utility:Add 10% Mental Corruption (manual adjustment); utility:Add 25% Mental Corruption (manual adjustment); utility:Paranoia: use the affected creature's JJK panel; save:Out of sight: WIS save (success: use “Reduce by 5%”); utility:Reduce Mental Corruption by 5% (after a successful save) | Salvación sin daño/efecto automático | [JSON](../src/packs/jjk5e-techniques/madness-inducement_KdemmuLMMISHWRIP.json) |
| Maximum: Rumination | 11 | save:Rumination (6 CE): 1d10 per 10% corruption | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-rumination_Rf5Hd5OWeGdCdMU0.json) |
| Domain Expansion: Theia Mania | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: +5% corruption to chosen creatures | Dominio genérico: resolver propiedades particulares | [JSON](../src/packs/jjk5e-techniques/domain-expansion-theia-mania_zSGeI3ieeQad8lzW.json) |

### Fate (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Fate Manipulation | 1 | utility:Bind two creatures (2 CE, +1 Fate per 2 CE); save:Magnetic: pulled within 5 ft → tangled and prone (STR to pull away) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/fate-manipulation_745MVTDDNhtfctQQ.json) |
| Cursed Eyes of Fate | 3 | utility:Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-eyes-of-fate_dpjaBTyscou71Drz.json) |
| Strong Destiny | 6 | save:Unlucky phenomena (reaction at its turn start, 2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/strong-destiny_0cwUM0MVo8t1hBck.json) |
| Karmic Entanglement | 11 | utility:Karmic Entanglement (1 week ritual, 8 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/karmic-entanglement_iHFQdjB7DhXF1CEU.json) |
| Domain Expansion: Road of Karma | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: choose Destined Foe | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-road-of-karma_1bA6LFa3Mo1Ekpqx.json) |

### G Warstaff (2 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Warstaff | 1 | utility:Summon Warstaff (2 CE); utility:View the future (1 CE, bonus/reaction); attack:Warstaff strike (reach); utility:Ink: +1 second marked (on hit); utility:Foresight 1 s: its attacks vs you at disadvantage (1 CE); utility:Foresight 3 s: you have advantage vs it (1 CE); utility:Foresight 1 s: its attacks vs you at disadvantage (1 CE, reaction); utility:Foresight 3 s: you have advantage vs it (1 CE, reaction) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/warstaff_lPvmTuuxb9GiKkQ4.json) |
| Domain Expansion: Storyboard Dominion | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: see 6 s into everyone's future | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-storyboard-dominion_HxfdcfxdpJridm05.json) |

### Golden Hour (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Golden Hour | 1 | utility:Stop time (1 CE) until end of turn; utility:Frozen creatures (stopped time) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/golden-hour_4q9OGsvSzNAxybcY.json) |
| Majestic Pose | 3 | utility:Majestic Pose (full turn): 1 extra turn per 3 CE; utility:Strain: speed 0 after time resumes | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/majestic-pose_by9eHzYOCKk4O6zh.json) |
| Golden Week | 6 | utility:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/golden-week_BiQmr9X82yv0uLD4.json) |
| Samsara Rewind | 11 | utility:Samsara Rewind (full turn, 8 CE): rewind 1 round within 100 ft | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/samsara-rewind_GHA3E4TudpXbvdC4.json) |
| Domain Expansion: The World | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: stop time, take a turn | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-the-world_3bit65lbBkYI7DGN.json) |

### Hair Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Scorpion Hair | 1 | attack:Scorpion stinger (1 CE, replaces an attack) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/scorpion-hair_Y5f6ekgOoItXjNcS.json) |
| Drill Hair | 3 | attack:Drill shot (1 CE, replaces an attack); save:Explosive drill (+2 CE): 5-ft burst | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/drill-hair_SB8gb2EXYIofLXBl.json) |
| Aircraft Hair | 6 | utility:Helicopter Hair (3 CE, 1 minute); attack:Rotor blades (2 CE, replaces an attack); save:Jet ram (DEX): push 30 ft, prone; utility:Jet Hair (3 CE, 1 minute); utility:Keep form 1 more minute (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/aircraft-hair_Fg2uQWtBv1hbcKXy.json) |
| Hair Spray | 11 | utility:Save technique as bonus action (4 CE, target disadvantage); utility:Attack technique as bonus action (+2 CE, advantage) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hair-spray_XELY6ZF06NXQTLhs.json) |
| Domain Expansion: Silken Strand Execution Ground | 18 | damage:Hair cuts: 2d10 per 5 ft moved; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-silken-strand-execution_2ACdzLEnWCXja6i9.json) |

### Heart Catch (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Hands of Love | 1 | utility:Create Love Hands (1 CE); attack:Love Hand strike (replaces an attack); utility:Grapple/shove with a hand (advantage) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hands-of-love_hhllCgATbWx58n7P.json) |
| Handy | 3 | utility:Grappled by a hand: restrained | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/handy_3jjmhmnaeXtHfWJw.json) |
| Cutie Honey | 11 | save:Cutie Honey (on melee hit, 5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cutie-honey_DKJPQD3LXXPc2tHm.json) |
| Domain Expansion: Lover’s Grasp | 18 | utility:Initiative 20: all restrained + charmed; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-lover-s-grasp_ZAqh5epfSwH68e8V.json) |

### Ice Formation (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Ice Creation | 1 | save:Ice cone (1 CE): 10 ft | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ice-creation_6d05GBnkO9d2vAY9.json) |
| Frost Calm | 6 | save:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/frost-calm_Jcsw1LCj12wtxbiG.json) |
| Ice Fall | 11 | attack:Ice Fall (8 CE): shard at each chosen creature; save:Falling spikes (DEX, hit or miss); utility:You lie prone until your next turn | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ice-fall_wkzTg4f1GGLksKAv.json) |
| Domain Expansion: White Abyss | 18 | damage:End of each turn: 10d8 cold + restrained; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-white-abyss_dKwXApTwzsxj95yd.json) |

### Idle Transfiguration (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Transfiguration | 1 | save:Transfigure (1 CE): CON save; damage:Soul touch (+1d6 necrotic on unarmed/natural hit); utility:Transfigured creatures (storage) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/transfiguration_D6lKzdMZxIzyGlg6.json) |
| Alteration | 3 | utility:Self-Alteration: Sword Arms (2 CE); utility:Self-Alteration: Spike Hands (2 CE); utility:Self-Alteration: Arm Shields (2 CE); utility:Self-Alteration: Long Arms (2 CE); utility:Self-Alteration: Wings (4 CE); utility:Ally Alteration (rest); utility:Self-Alteration: Horse Hooves (3 CE); utility:Self-Alteration: Spiked Skin (2 CE); damage:Spiked Skin (reaction to a melee attack within 5 ft); utility:Size Change: enlarge (2 CE, 6th); utility:Size Change: reduce (2 CE, 6th) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/alteration_VAvGtxSod2JL2DbT.json) |
| Body Clone | 6 | utility:Action (6 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/body-clone_LyLbkXAvBNfW1loQ.json) |
| Soul Multiplicity | 11 | attack:Body Repel (5 CE, 2+ transfigured); utility:Polymorphic Soul Isomer (5 CE, 1 minute) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/soul-multiplicity_ksjHxv60hPYhyyuJ.json) |
| Domain Expansion: Self Embodiment of Perfection | 18 | utility:Expand Domain (20 CE); save:Initiative 20: double Transfiguration | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-self-embodiment-of-perf_B6X39yIsShm1Q2km.json) |

### Illusive Mirage (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Illusion | 1 | save:Action (2 CE); save:First distorted face: INT or confused | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-illusion_wFUB8DfdT2QqwFQg.json) |
| Self Distortion | 3 | attack:Phase Fist (3 CE): phantom attack at disadvantage; utility:Blurring (3 CE); utility:Distorting Disguise (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/self-distortion_7vtgeOWGHfDsoDM5.json) |
| Object Distortion | 6 | damage:Bump into invisible object: 1d6, lose reaction; utility:Make it invisible (+3 CE); utility:Distort object (1–10 CE by size) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/object-distortion_nj6asjw6WgTG2Vst.json) |
| Illusive Terrain | 11 | utility:Action (10 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/illusive-terrain_HlWRvtMxlN8OCQD9.json) |
| Domain Expansion: House of Mirrors | 18 | utility:Redirect an attack (roll for new target); utility:Expand Domain (20 CE); save:Initiative 20: illusion on everyone (CHA) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-house-of-mirrors_TDn8CRNZOzsQlu56.json) |

### Inverse (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Inversion | 1 | utility:Activate Inverse (2 CE, 1 minute); utility:Extend 1 minute (1 CE); utility:Show threshold and limit | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/inversion_M48Lb0FJgSB7lVfk.json) |
| Quick Inversion | 11 | utility:Activate/deactivate Inverse (reaction) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/quick-inversion_nBS99egazwd4cDfZ.json) |
| Domain Expansion: Synesthesia | 18 | utility:Initiative 20: invert a sense (d4); utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-synesthesia_DrswMpqH5qloWUqP.json) |

### Laplace’s Demon (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Demonic Intellect | 1 | utility:Bonus Action (1 CE); utility:Action as a reaction (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/demonic-intellect_ys1D7UKVzPiTeAEA.json) |
| Future and Past | 3 | utility:Replace a roll with a foretelling (1 CE); utility:Short rest: gain a foretelling roll (1 CE); utility:Long rest: roll two foretelling d20s | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/future-and-past_2oseicP8E0w28WjF.json) |
| Overload | 6 | save:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/overload_8nsX5YC7QP3jFS6b.json) |
| Imaginary Demon Brain | 11 | utility:Action (8 CE); utility:Add INT to a roll (reaction, 15 ft) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/imaginary-demon-brain_hETxArHfIr95Mghx.json) |
| Domain Expansion: Laplace Threshold | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: −2 to all rolls vs you (stacks) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-laplace-threshold_GgpqwrzwFIiCXpfm.json) |

### Limitless (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Infinity | 1 | utility:Activate Infinity (1 CE, +1 CE per turn); utility:Upkeep / auto-6 (1 CE); utility:Activate Infinity when targeted (reaction, 1 CE, level 11); utility:Infinity roll (d6); utility:Sustain Infinity with automatic 6s (2 CE, level 11) | Utilidad con efecto: comprobar activación | [JSON](../src/packs/jjk5e-techniques/infinity_Z8th34Qso5xXJcFA.json) |
| Lapse Blue | 3 | save:Lapse Blue (1+ CE): 5-ft pull radius per CE; utility:Maximum Output: move the sphere 30 ft; save:Lapse Blue: Maximum Output (5+ CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/lapse-blue_kKlEBs83oZmc1GgC.json) |
| Teleportation | 6 | utility:Teleport one creature (1 CE per 10 ft); utility:Teleport to a prepared circle (5 CE); utility:Teleport two creatures (2 CE per 10 ft) | Utilidad sin efecto configurado: revisar lógica | [JSON](../src/packs/jjk5e-techniques/teleportation_Udk2fPMDLwKx7fER.json) |
| Offensive Infinity | 11 | save:Repel (CE up to mod): 10-ft burst, 2d8 per CE; save:Crush against a wall (CE up to mod): 3d8 per CE | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/offensive-infinity_EMDjz5QEQDEucr5I.json) |
| Domain Expansion: Unlimited Void | 18 | save:Initiative 20: Unlimited Void (INT); utility:Expand Domain (20 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-unlimited-void_pKNgqGZiGhI1CjxQ.json) |

### Love Rendezvous (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Love Rendezvous | 1 | utility:Mark ★Imai (1 CE, touch or unarmed hit); utility:Mark ★Acrux (1 CE, touch or unarmed hit); utility:Mark ★Mimosa (1 CE, touch or unarmed hit); utility:Mark ★Ginan (1 CE, touch or unarmed hit); utility:Mark ★Gacrux (1 CE, touch or unarmed hit); damage:Star collision (2 dice per 10 ft); utility:Moved out of star order: restrained until its next turn | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/love-rendezvous_HlC6hqoZAtbyQ2hV.json) |
| Effective Marking | 3 | utility:Mark as a reaction (+CE mod extra mark-only reactions) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/effective-marking_WabghuPJeXcFn395.json) |
| Domain Expansion: Star Crossed Lovers | 18 | utility:Pull a marked creature 30 ft toward another (guaranteed hit); utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-star-crossed-lovers_Z9I5KdkmVysGWEBn.json) |

### Miracle (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Blind Luck | 1 | heal:Blind Luck (Miracle): reduce damage CE-mod d4 + prof; heal:Blind Luck reaction (Miracle + 1 CE): d6s + 2× prof | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/blind-luck_PzwUt0MCons6qKtx.json) |
| Miraculous Outcome | 3 | utility:Add a die to a failed roll (Miracle + 1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/miraculous-outcome_IGdHEkIEb2j1ZSh2.json) |
| Domain Expansion: Luck of the Draw | 18 | utility:Expand Domain (20 CE); utility:Domain cost (2d20 CE) and duration (1d4 min); utility:Initiative 20: gain 3 Miracles | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-luck-of-the-draw_VRBpLzLuP2FWrulp.json) |

### Missile Fist (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Missile Impact | 1 | attack:Missile Fist (1 CE activates for the turn); attack:Missile Fist (replaces an attack, free) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/missile-impact_I0xFb7zyyLxQKE7A.json) |
| Devastating Barrage | 3 | utility:Extra Missile Fists (1 CE each, up to CE mod); utility:Grab instead of damage (grappled); utility:Grab a grappled target (restrained) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/devastating-barrage_EJrxqMj9OKy7ZhlK.json) |
| Unrelenting Fury | 6 | save:Unrelenting Fury (3 CE; set extra attacks in scaling); damage:Additional Fury damage (1+ CE, same action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/unrelenting-fury_mBjxZbJJs4CS4osY.json) |
| Maximum: Brutal Bombardment | 11 | save:Brutal Bombardment (full turn, 6 CE): main target; save:Splash: creatures near the target (STR) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-brutal-bombardment_ExKo8huWEv4TTFFX.json) |
| Domain Expansion: Unrelenting Ring of Spirit | 18 | attack:Free Missile Fist anywhere in the domain; utility:Expand Domain (20 CE); damage:Initiative 20: Missile Fists | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-unrelenting-ring-of-spi_tEi4q2oYSdR5bUCp.json) |

### Moon Dregs (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Lunar Jellyfish | 1 | utility:Summon Moon Dregs (5 CE); utility:Summon Moon Dregs (free, 1 per long rest); utility:Resize Moon Dregs (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/lunar-jellyfish_u6sqYNJyHeifcShB.json) |
| Poisonous Cursed Energy | 3 | damage:Poisonous hit (1 CE, once per turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/poisonous-cursed-energy_8iRl9rttNMiSJeyK.json) |
| Noxious Poison | 6 | save:Noxious: CON or poisoned (with the poisonous hit) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/noxious-poison_3Dl1NrZNEan9OFpc.json) |
| Domain Expansion: Liberation Rite of Water and Land | 18 | utility:Command the tiny jellyfish (guaranteed hits); utility:Expand Domain (20 CE); damage:Initiative 20: 8d6 poison/acid | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-liberation-rite-of-wate_TiEYlOhaBmnH1gBW.json) |

### Mythical Beast Amber (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Electric Energy | 1 | damage:Electric Energy (on melee damage, 1 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/electric-energy_Cd0MIDnKJNY1E74w.json) |
| Lightning Discharge | 6 | damage:Discharge bolt (1d12 per charge); utility:Positive charge (on Electric Energy hit) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/lightning-discharge_6uqGLAdNxT5G3Tfw.json) |
| Mythical Beast Amber Release | 11 | utility:Release (8 CE): enter Stage 1; save:Cursed Beam (Stage 5, 6 CE): 30-ft line; save:Loud Blast: thunder follow-up (no second action); utility:Deactivate at Stage 1 (DC 10 CON); utility:Advance to Stage 2; utility:Deactivate at Stage 2 (DC 15 CON); utility:Advance to Stage 3; utility:Deactivate at Stage 3 (DC 20 CON); utility:Advance to Stage 4; utility:Deactivate at Stage 4 (DC 25 CON); utility:Advance to Stage 5; utility:Deactivate at Stage 5 (DC 30 CON); utility:Expedite: 1 round per 2 CE; attack:Loud Blast (Stage 2+): 6d10 lightning | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/mythical-beast-amber-release_rxvUmHNbggsQeh3C.json) |
| Domain Expansion: Lightning God’s Realm | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: 3 positive charges on all | Dominio genérico: resolver propiedades particulares | [JSON](../src/packs/jjk5e-techniques/domain-expansion-lightning-god-s-realm_Pz1PAtJv8qsrJIGZ.json) |

### New Shadow Style (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| New Shadow Style: Simple Domain | 1 | utility:Simple Domain (free use, bonus action, 15 ft) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/new-shadow-style-simple-domain_IpEcKAh0dIJX4o2O.json) |
| Batto Sword Draw | 3 | attack:Batto (3 CE): one attack vs up to prof targets, advantage | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/batto-sword-draw_YpGzHiufmF1oU7iu.json) |
| Moonlight Veil | 11 | utility:Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/moonlight-veil_YRRHIojsCbPDOfoF.json) |
| Perfect Shadow Style | 18 | utility:Extend techniques to 60 ft (bonus action); utility:Two free weapon attacks (prof per long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/perfect-shadow-style_QTcy6dQu1j5Lv2Mu.json) |

### Pachinko Fever (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Great Luck | 1 | utility:Force a critical (1 per long rest, no Black Flash) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/great-luck_ekaS8GYbKDcFu0i8.json) |
| Domain Expansion: Idle Death Gamble | 3 | attack:Bonus Action (+10% expectation); attack:Bonus Action (+25% expectation); attack:Golden Train Door (4 CE, +50%); utility:Free expansion (1 per long rest); utility:Expand Domain (20 CE); save:Train door: STR or restrained; utility:Bet: event roll (d20 + expectation); utility:Event length (d10 rounds); utility:Multiplier roll (d20 + expectation); utility:Jackpot dice (3d12: triples win); utility:Jackpot dice (3d10: triples win); utility:Jackpot dice (3d8: triples win); utility:Jackpot dice (3d6: triples win); utility:JACKPOT: 4 rounds of immortality | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-idle-death-gamble_JgbhHu3Xdg6y4dKN.json) |
| Luckiest Sorcerer Alive | 18 | utility:Multiplier roll (best of 3d20) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/luckiest-sorcerer-alive_BL0AkVup5SylGoSO.json) |

### Pain Killer (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Pain Killer | 1 | heal:Pain Killer (1 CE): stop ongoing damage + temp HP | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/pain-killer_kiwHEzmGJGB8ucAg.json) |
| Practiced Hands | 3 | heal:Pain Killer on all willing nearby (1 CE each) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/practiced-hands_bWfoIzaKvg4hfuBH.json) |
| Analgesic | 11 | utility:Analgesic (4 CE): halve damage to a creature within 10 ft | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/analgesic_j9yv3LQ6VU4LZZeC.json) |
| Domain Expansion: Medical Clinic | 18 | utility:Free Analgesic (once per damage instance); utility:Expand Domain (20 CE); heal:Initiative 20: Pain Killer on chosen creatures | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-medical-clinic_9IgJ0CNa9s1UAeaN.json) |

### Paralyzing Gaze (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Immobilizing Eyes | 1 | save:Action (2 CE); utility:Maintain gaze (1 CE, bonus action); utility:Eyes at 0 HP: blinded | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/immobilizing-eyes_hVxwa4zAWjFsDhiB.json) |
| Peripheral Vision | 3 | utility:Maintain on each extra creature (1 CE each); save:Gaze at several (full turn, +1 CE per extra creature) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/peripheral-vision_tUu7Y7Fpc26s97zh.json) |
| Reactive Eye Movement | 6 | save:Reactive gaze (2 CE): DEX or disadvantage on its attack | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/reactive-eye-movement_aRhLqFgvq7Kx3qQ2.json) |
| Maximum: Paralyzing Gaze | 11 | save:Action (6 CE); utility:Maintain paralysis (2 CE, bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-paralyzing-gaze_L9RcJelTKo86oVLG.json) |
| Domain Expansion: Chamber of Fractured Reflections | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: gaze on 3 creatures | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-chamber-of-fractured-re_wvTri5uUZ3FfDuPH.json) |

### Prayer Song (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Prayer | 1 | utility:Start Prayer (1 CE): turn 1; utility:Prayer: advance to turn 2; utility:Prayer: advance to turn 3; utility:Prayer: advance to turn 4; utility:Prayer: advance to turn 5; utility:Prayer turn 2+: your opponent's AC −2 | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/prayer_O8EAishBxZWvLMqb.json) |
| Marcado | 3 | damage:Marcado (on hit, 1 CE): +2 damage dice | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/marcado_CmjdZjazhBQ3onBG.json) |
| Caesura | 6 | utility:Caesura: force a reroll (while dancing) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/caesura_tigG746ROVPhGTyr.json) |
| Domain Expansion: Dance Dance Revolution | 18 | utility:Expand Domain (20 CE); utility:Domain: all ten Prayer turns | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-dance-dance-revolution_mnWo4JotkNCbzihS.json) |

### Projection Sorcery (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Projection | 1 | utility:Activate Projection (1 CE); utility:Upkeep (1 CE, start of turn); utility:Missed the frame: speed 0 | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/projection_C5RGYdyoQiko1drM.json) |
| 24 Frame Rule | 6 | save:Freeze frame (on unarmed hit, 2 CE, no damage) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/24-frame-rule_xSSfkLjiDQ8aBAEs.json) |
| Domain Expansion: Lunar Palace Womb of Time | 18 | damage:Moves or acts: 8d10 necrotic; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-lunar-palace-womb-of-ti_aKwBW0FtSBN296Y8.json) |

### Puppet Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Ultimate Mechamaru | 1 | utility:Imbue a puppet (1 CE, 2 Minor traits); attack:Energy Cannon (Absolute Mech, 6 CE): 20d6; attack:Energy Volley (Absolute Mech, 4 CE): 5 orbs × 6d6; heal:Deflect Missiles (puppet reaction): reduce 1d12 + level | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ultimate-mechamaru_lykgQMTyi1PLER7x.json) |
| Lesser Puppet | 3 | utility:Summon Lesser Puppet (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/lesser-puppet_brI7kRSO5w3zcgwM.json) |
| Advanced Puppet | 6 | utility:Summon Advanced Puppet (6 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/advanced-puppet_2hdXZ4El5oK4nKXT.json) |
| Absolute Puppet | 11 | utility:Summon Absolute Puppet (10 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/absolute-puppet_7dMiTpDehniSeq7U.json) |
| Domain Expansion: Puppet Show | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: every creature takes an action you choose (no CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-puppet-show_1SZNbSAkT5kDKvtC.json) |

### Ratio (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Ratio | 3 | utility:Ratio roll (on hit, 1 CE): 3 or 7 = critical | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ratio_2n2TueL9H08LTHZ5.json) |
| Collapse | 6 | save:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/collapse_reU5zR7aPdvrc8di.json) |
| Domain Expansion: Golden Ratio | 18 | utility:Expand Domain (20 CE); utility:Domain: every attack is a critical | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-golden-ratio_YckjoN5r8h1jyJW8.json) |

### Regalia (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Regalia | 1 | utility:Manifest Regalia (2 CE, CE mod hours); damage:Regalia necrotic (on hit, 1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/regalia_akoptGrJDbodhSRV.json) |
| Cursed Wave | 3 | save:Cursed Wave (1 CE, replaces an attack) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-wave_PGx9JDu1JoHTHWuk.json) |
| Divine Protection | 6 | heal:Redirect damage to the Regalia pool (1 CE); utility:Resummon broken Regalia (CE mod per long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/divine-protection_kErS8w7ITb2KTHxT.json) |
| Soul Bound Treasure | 11 | utility:Hover the Regalia (10 CE, 1 minute); save:Regalia line (100 ft, DEX); attack:Attack from the hovering Regalia | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/soul-bound-treasure_jGiSURG0H6aGEgTN.json) |
| Domain Expansion: Cursed Soul Armory | 18 | utility:Soul Bound Treasure free (immune to damage); utility:Expand Domain (20 CE); damage:Initiative 20: Lesser Regalia | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-cursed-soul-armory_0EfuxPmRKXaYG7ms.json) |

### Retrograde (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Reversion | 1 | utility:Reversion (1 CE): reroll your attack/save; utility:Reversion on a creature within 30 ft (+2 CE, no bonus) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/reversion_W67pztE5YzdQ8tVp.json) |
| Regression | 3 | utility:Regression (3 CE): retrace to turn start; save:Blocking creature (DEX): prof d8 + pushed; utility:Regress to previous turn start (+3 CE, 6th) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/regression_54dzavXGzF80Hu5T.json) |
| Enhanced Reversion | 6 | utility:Reversion without a reaction (prof per round); utility:Reroll with advantage (+3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/enhanced-reversion_HFuaDzzNauD0VMjN.json) |
| Invert Causality | 11 | attack:Invert Causality (8 CE): rewind and strike first | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/invert-causality_mnTFpMXKYAUFX5Aw.json) |
| Domain Expansion: Requiem of Retrograde | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: reverse a creature's first act | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-requiem-of-retrograde_hgum5VAcDalK1FTK.json) |

### Rockstar (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Sound Amplification | 1 | attack:Sound Blast (1 CE); save:Sound Blast push (STR or 10 ft) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sound-amplification_wmS4XVAE6EL1dJ17.json) |
| Jacked Audio | 3 | utility:Extra Sound Blast (1 CE each; 2, or 3 at 11th) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/jacked-audio_EJxDOAJZ1UjcbLR9.json) |
| Resonating Music | 6 | save:Action (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/resonating-music_YMUit2oYBKZFVC0u.json) |
| Maximum: Epic Solo | 11 | utility:Epic Solo (8 CE, +2d10 per extra CE); damage:Solo aura: ends turn within 15 ft | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-epic-solo_2KYLeuvZfdjkOvzV.json) |
| Domain Expansion: Hall of Fame | 18 | damage:Initiative 20: Sound Blast damage + deafened; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-hall-of-fame_QmfPpOxDrEUDCBSU.json) |

### Rot (6 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Rotten Blood | 1 | damage:Rotten Blood (once per turn on hit while hurt) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/rotten-blood_P3P35yj02Ltq67v3.json) |
| Rot Techniques | 1 | save:Blood Spit (1 CE, 2 HP); damage:Rot Burst (on melee hit, 1 CE, 1 HP); attack:Rotten Blood Beam (3 CE, 4 HP); save:Corrosive Wave (3 CE, 5 HP); attack:Homing Blood Missile (4 CE, 5 HP; 6th); utility:Blood Soak (3 CE, 3 HP; 6th); attack:Crimson Spear (2 CE, 3 HP; 11th); save:Crimson Rain (2 CE, 3 HP; 11th); heal:Blood Shield (reaction): 10 HP per CE, 2 HP per CE | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/rot-techniques_8ob4DIhgqqluRPbD.json) |
| Decay | 3 | utility:Decay (3 CE): infect everyone you hurt this minute; utility:Continue Decay (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/decay_sg0SgAZBqxgPvW74.json) |
| Scarlet Rot | 6 | utility:Failed save vs Rot: poisoned 1 minute | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/scarlet-rot_SisjRsbJMU1CYl6j.json) |
| Maximum: Wing King | 11 | utility:Bonus Action (8 CE); attack:Line of blood (3 free per turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-wing-king_xWdQR7gjV6e3o70B.json) |
| Domain Expansion: Mind Palace of Corrupted Ego | 18 | utility:Expand Domain (20 CE); damage:Initiative 20: extra Decay damage (all) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-mind-palace-of-corrupte_pei0xqJxONsFvIou.json) |

### Schrift X (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Piercing Schrift | 1 | utility:Phase through cover (1 CE, on a ranged attack) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/piercing-schrift_diVgFAJkfw6xhcmJ.json) |
| X-Axis Shot | 3 | damage:X-Axis Shot (3 CE): auto-hit + necrotic; utility:After the shot: speed 0 this turn | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/x-axis-shot_SiPL1Dzm9Ck74Wah.json) |
| Cursed Mark | 6 | utility:Critical Mark (3 CE); utility:Multi-Mark (3 CE, up to CE mod targets) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-mark_LIyLn3xqjfp3xIBD.json) |
| Intangibility | 11 | utility:Bonus Action (6 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/intangibility_djiYzCUqNqKK4eqo.json) |
| Domain Expansion: Divine Sight | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: Cursed Mark on everyone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-divine-sight_RWZxCvu1t7IKQbV3.json) |

### Seance (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Seance | 1 | heal:Seance (full turn, 2 CE per information); save:Soul Information: CHA save vs the dead (upkeep 1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/seance_JAeKHJYaOvVKwaEI.json) |
| Blessing of the Grateful Dead | 3 | heal:Physical channelling: temp HP (level + prof) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/blessing-of-the-grateful-dead_lF18uQBxg4fzpAp2.json) |
| Maximum: Black Seance | 11 | heal:Overload (+5 CE after the ritual) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-black-seance_04GKHfCeCbyONYQP.json) |
| Domain Expansion: Seance Parlor | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: Seance on a willing creature (free) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-seance-parlor_emxMfPh3YWvdbE3U.json) |

### Shadow Killer (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Shadow Strike | 1 | utility:Shadow Strike (1 CE): necrotic attack; save:Aware target: DEX save (failure: automatic hit; success: roll vs AC); utility:Minor Illusion through your shadow | Salvación sin daño/efecto automático | [JSON](../src/packs/jjk5e-techniques/shadow-strike_STzACDlhuJvyy7Il.json) |
| Dark Binding | 3 | utility:Pin a shadow (3 CE): replace weapon damage | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/dark-binding_k99PoGAn3z4E5y6l.json) |
| Void Steps | 6 | utility:Pass Without Trace (2 CE); utility:After Hide in dim light or darkness: become invisible; utility:End Void Steps invisibility | Utilidad con efecto: comprobar activación | [JSON](../src/packs/jjk5e-techniques/void-steps_56DoYOAjvHn5LVtK.json) |
| Shadows of Mortality | 11 | utility:Free Shadow Strike (1 CE, once per turn) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/shadows-of-mortality_waS7WxGlqH3cHO7I.json) |
| Domain Expansion: Zero Hour | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: full Shadow Strike for up to three creatures | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-zero-hour_dK1MasxExSPNNJSp.json) |

### Shrine (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Dismantle | 1 | attack:Dismantle (1+ CE, replaces an attack) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/dismantle_7EnbbkEp3o7f0VLb.json) |
| Cleave | 3 | attack:Cleave (1–10 CE); save:Cleave: CON or adapted (ignores its resistances) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cleave_KzRHCk2wttIY8wKv.json) |
| Divine Flame Open | 6 | save:Divine Flame (1+ CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/divine-flame-open_mxwFcvMxYv3CzmBv.json) |
| Slicing and Severing | 11 | utility:Dismantle as bonus action / reaction | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/slicing-and-severing_LwQFSsaYhkLR6WV0.json) |
| Domain Expansion: Malevolent Shrine | 18 | utility:Expand Domain (20 CE); damage:Initiative 20: max Dismantle (everything); damage:Initiative 20: max Cleave (creatures with CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-malevolent-shrine_O5AXSTSlqi53tosZ.json) |

### Sky Manipulation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Sky Shape | 1 | utility:Sky Shape (1 CE): +4 AC; attack:Redirect a missed ranged attack; utility:Missed melee: limb stuck | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sky-shape_J9LNnuJcYPznq0zd.json) |
| Sky Armor | 3 | utility:Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sky-armor_44NLHabuBSw6VRZ5.json) |
| Sky Shape Improvement | 6 | utility:Redirect a cone/line save (3 CE, on success) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/sky-shape-improvement_1KKP2bcsJmg1yA0g.json) |
| Thin Ice Breaker | 11 | save:Action (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/thin-ice-breaker_fr7czB9pC6rA0hCl.json) |
| Domain Expansion: Heaven’s Gate | 18 | utility:Expand Domain (20 CE); damage:Domain ends: maximum falling damage | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-heaven-s-gate_YJwMFSe1lpxbi8FF.json) |

### Solo Forbidden Zone (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Forbidden Zone | 1 | utility:Action (1 CE); utility:Maintain the Zone (bonus action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/forbidden-zone_9UTHSBip7mmqaupO.json) |
| Bless | 3 | utility:Action (3 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/bless_afIIyhhgkqx1ldcN.json) |
| Ritual Dance | 6 | save:Seal the zone: hostiles WIS or can't enter/leave; utility:Ritual Zone (full turn, CE up to mod + prof) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/ritual-dance_uhroQuF4Rbd2kMyx.json) |
| Maximize Output | 11 | utility:Maximize an ally's technique damage (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximize-output_CaRX3lIbroOmofpK.json) |
| Domain Expansion: Hallowed Zone | 18 | utility:Expand Domain (20 CE); utility:Domain: max Ritual Zone for all allies | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-hallowed-zone_9Z4vMDDLb62nB51l.json) |

### Star Dictator (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Minor Star Shikigami | 1 | utility:Summon minor stars (1 CE each, up to prof); utility:Share senses with a star (blinded & deafened) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/minor-star-shikigami_VF9rOo0wZKbbBy7s.json) |
| Pseudo-Domain Constitution | 3 | save:Pseudo-domain (end of your turn): DEX, 1d6 per orbiting star | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/pseudo-domain-constitution_LjQg82tR5YL4UbNQ.json) |
| Major Star Shikigami | 6 | utility:Summon the major star (6 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/major-star-shikigami_68zRFEvni8MoZ7To.json) |
| Army of the Dictator | 11 | damage:Army pseudo-domain (1d10 per star, ignores slashing resistance) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/army-of-the-dictator_LSe1S6W9A2O7cWJF.json) |
| Domain Expansion: Divine Mandate | 18 | damage:Initiative 20: 1d12 per star shikigami; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-divine-mandate_FgyzDjSsxafAoVYo.json) |

### Star Rage (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Virtual Mass Increase | 1 | utility:Virtual Mass Increase (X CE = X mass); save:Mass Impact (on unarmed crit): CON or prone | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/virtual-mass-increase_IqCosBDfGxvNyaCw.json) |
| Virtual Mass Mastery | 11 | utility:Quick activation (free action) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/virtual-mass-mastery_yYkcM2fCzHLvLzzr.json) |
| Domain Expansion: Event Horizon | 18 | damage:Special; utility:Expand Domain (20 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-event-horizon_XjwAhuZxPS1qCUPA.json) |

### Starlight Symphony (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Cursed Fog | 1 | utility:Cursed Fog (1 CE per 10 ft); utility:Fog reaction (6th): advantage/disadvantage to a roll | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cursed-fog_rrxmgN9E1kMY4Y6C.json) |
| Kitsune Creation | 3 | utility:Summon a fox shikigami (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/kitsune-creation_p2UOibKpvVVJg9bI.json) |
| Living Fog | 6 | save:Choke a creature whose space you occupy (CON); utility:Become fog (3 CE, concentration 1 hour) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/living-fog_JTj0PkI6UX19MGBs.json) |
| Inari | 11 | utility:Summon Inari (full turn, 8 CE, 1 minute) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/inari_orRoUK5XNH9MciAs.json) |
| Domain Expansion: Heaven and Earth | 18 | damage:Special; utility:Expand Domain (20 CE); utility:Domain: everyone else blinded in the fog | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-heaven-and-earth_gKmWnQNo0RtBc5t6.json) |

### Straw Doll Technique (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Nail Projectile | 1 | attack:Nail Projectile (1 CE): one of two nail attacks; attack:Second nail (free, same action); utility:Two more nails (+2 CE; reuse the attacks) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/nail-projectile_PyipLA81fAY46mo6.json) |
| Resonance | 3 | utility:Take a piece (reaction, Sleight of Hand vs AC); utility:Mix it into the doll (3 CE); damage:Resonate — Minor (blood/hair): disadvantage on attacks; damage:Resonate — Medium (teeth/skin/bone): no reactions; save:Resonate — Major (limb): CON or stunned 1 minute | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/resonance_6l2g51jwQdY63PVK.json) |
| Hair Pin | 6 | utility:Drive a nail (1 CE, +1d8 per extra CE); save:Hair Pin: detonate (bonus action); save:Hair Pin: detonate (reaction: creature within 5 ft of a nail) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hair-pin_fDcXasO9qtbZEnXH.json) |
| Improved Resonance | 11 | attack:Improved Resonance (6 CE): helpless target | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/improved-resonance_xVlUYlQhKObMVAM2.json) |
| Domain Expansion: Wara Ningyo | 18 | utility:Expand Domain (20 CE); damage:Initiative 20: full Improved Resonance on all | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-wara-ningyo_5cJeAI1z9NwuCHIx.json) |

### Technique Extermination (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Extinguishment | 1 | save:Action (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/extinguishment_ksvKQksG46ElTLQX.json) |
| Angel’s Blessing | 3 | utility:Bonus Action (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/angel-s-blessing_7l4nQGOha2dpDXkG.json) |
| Improved Extinguishment | 6 |  | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/improved-extinguishment_7ntdHb934PcYXYk5.json) |
| Maximum: Jacob’s Ladder | 11 | save:Action (10 CE); attack:Destroy a cursed object/barrier (6 CE): CE attack vs its DC; utility:With Maximum Output: 30-ft circle, ignores damage reduction | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-jacob-s-ladder_xwJtNVF6QPcHKkK2.json) |
| Domain Expansion: Garden of Eden | 18 | utility:Expand Domain (20 CE); save:Initiative 20: full Jacob's Ladder on all | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-garden-of-eden_QzNVXitimr4FN9q6.json) |

### Teleportation (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Teleport | 1 | utility:Mark (1 CE, touch); utility:Teleport to a mark (2 CE, unseen) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/teleport_XgpkqX2WVbuoEe3W.json) |
| Improved Teleport | 3 | utility:Teleport as a reaction (2 CE, hidden from view) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/improved-teleport_BqyAkex2Rh3zkicX.json) |
| Mastered Teleport | 6 | utility:Teleport spell to a mark (8 CE, exact); save:Teleport an unwilling creature (CE save) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/mastered-teleport_HNOXHeofJKDjUaXx.json) |
| Improved Marking | 11 | utility:Permanent mark (5 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/improved-marking_6TuIxZgnzBdihaIn.json) |
| Domain Expansion: Crossroads of Instance | 18 | utility:Teleport a creature (reaction, domain); utility:Expand Domain (20 CE); utility:Initiative 20: relocate up to 2 × CE mod creatures | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-crossroads-of-instance_AiOuuvz1Ke0PUE6e.json) |

### Ten Shadows (6 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Divine Dogs | 1 | summon:Summon 1 Divine Dog (1 CE); summon:Summon 2 Divine Dogs (2 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/divine-dogs_x65tUSq8GjFrdeNz.json) |
| Trial | 3 | summon:Begin a solo taming ritual (free); summon:Summon Gama (1 CE); summon:Summon Nue (2 CE); summon:Summon Great Serpent (4 CE); summon:Summon Rabbit Escape (6 CE); summon:Summon Mourning Tiger (7 CE); summon:Summon Max Elephant (8 CE); summon:Summon Round Deer (9 CE); summon:Summon Piercing Ox (10 CE); summon:Summon Mahoraga (20 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/trial_qRCrItVBtBcRJpaC.json) |
| Totality | 3 | summon:Summon Divine Dog Totality (2 CE); summon:Summon Chimera Agito (16 CE); utility:Plan a Totality during a rest | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/totality_z1mJ0orAc2rvKGlW.json) |
| Shadow Manipulation | 6 | utility:Shadow Storage: interact (1 CE); check:Trap in your shadow (2 CE): Acrobatics vs DC; utility:Trap in your shadow (2 CE): target inside your domain | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/shadow-manipulation_Msi6iz1TGSA7DnZl.json) |
| Well’s Unknown Abyss | 11 | utility:Prepare altered shikigami (variable CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/well-s-unknown-abyss_9LQ4u1eh0eGQileG.json) |
| Domain Expansion: Chimera Shadow Garden | 18 | utility:Shadow Clones (1+ CE; one clone per CE); utility:Expand Domain (20 CE); check:End of turn in the domain: Acrobatics or sink; utility:Domain: Freedom of Movement; utility:Swap places with a Shadow Clone when hit (reaction); utility:Shikigami Clones: quote and request placement | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-chimera-shadow-garden_ico8O7Iw5bcSqC7e.json) |

### Tool Manipulation (6 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Guided Control | 1 | utility:Imbue held tool (1 CE per hour, up to CE mod) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/guided-control_st3cozIWTsDaaE5B.json) |
| Floating Tool | 3 | utility:Create Floating Tool (+2 CE; 1 CE with Floating Tool Improvement); attack:Command Floating Tool: move 35 ft and attack | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/floating-tool_mSD3lm8nPAmP6Uez.json) |
| Wind Scythe | 6 | save:From an imbued tool you hold (3 CE); utility:11th: knocked prone; save:From a Floating Tool within 60 ft (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/wind-scythe_gig1BD38hPdQI65H.json) |
| Combat Tool Improvement | 6 | utility:Tool guard (reaction): +AC by size; heal:Tool guard: reduce damage (2d6 medium) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/combat-tool-improvement_tqugDcnrPlxkDgBx.json) |
| Tool Mastery | 11 | utility:Command two Floating Tools (bonus action); utility:Grant advantage to an attack with your imbued tool (reaction) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/tool-mastery_c2w7ELQ8oGbTnvyF.json) |
| Domain Expansion: Tsukumogami Spirit World | 18 | utility:Expand Domain (20 CE); utility:Domain: others' weapon attacks miss; utility:Initiative 20: all Floating Tools attack (or Wind Scythe) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-tsukumogami-spirit-worl_zZKvJON3anKgwIvl.json) |

### Triple Core (3 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| First Core | 1 | utility:Unblockable Blows (on melee hit, 1 CE); attack:Energy Blast (CE up to mod): 2d6 per CE; heal:Defensive Form (bonus action): temp HP = 2 × current CE; utility:Divebomb (bonus action, CE up to mod) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/first-core_bWsg0w91O42mU8As.json) |
| Upgraded Form | 6 | utility:Divebomb upgrade: Dash/Disengage/Dodge (1 CE, bonus); heal:Defensive upgrade: reduce damage (reaction); damage:Unblockable upgrade: damage on a miss | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/upgraded-form_4D6hQtvYSoTdHU4R.json) |
| Domain Expansion: Rule of Three | 18 | utility:Expand Domain (20 CE); utility:Domain: all three cores active | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-rule-of-three_kVXEl04i6zoZvUq6.json) |

### Vairocana (7 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Harmony | 1 | utility:Locate Creature (3 CE); utility:Speak with Animals / Tongues (2 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/harmony_yFuudP4sVGA43MxC.json) |
| Chaos | 3 | attack:Chaos Bolt (2 CE); utility:Chaos (2 CE): roll the Chaos Table | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/chaos_5GIEPo1b6c1zyGl0.json) |
| Chaos Amplification | 6 | utility:Amplify: +CE mod dice or double duration (1 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/chaos-amplification_UATRcguzxf0S7YgE.json) |
| Balance | 11 | utility:Order / Equilibrium (prof per long rest) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/balance_paRshIeAw9opHQxu.json) |
| Domain Expansion: Mandala of Mutual Paradox | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: chosen Chaos effect (≤ 90) on chosen creatures | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-mandala-of-mutual-parad_yQ18DyR8axN13pwh.json) |
| Cosmic Genesis (Reversal) | — | utility:Action (4 CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/cosmic-genesis-reversal_bUI5DQpp7zvbRciW.json) |
| Entropy (Reversal) | — | utility:Entropy (1 CE, start of turn) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/entropy-reversal_ZvSOk5JO7MypjFsd.json) |

### Vengeful Spirit Manipulation (4 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Partial Manifestation | 1 | attack:Additional claw attack (1 CE) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/partial-manifestation_uBsOHGjgsss8QfcX.json) |
| Vengeful Spirit Manifestation | 3 | save:Big hit: DC 20 WIS or the spirit manifests; utility:Calm the spirit (free, once per round); summon:Manifest (failed save: berserk, charmed by you, 200 ft); summon:Manifest at will (11th level: bonus action, 1 minute, obeys you) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/vengeful-spirit-manifestation_QpphinJEtE0mIWIf.json) |
| Mimicry | 6 | utility:Replicate a technique feature (3 CE, CE check); utility:Command manifested spirit: Claw and extract DNA | Utilidad sin efecto configurado: revisar lógica | [JSON](../src/packs/jjk5e-techniques/mimicry_PxLYScnzwfsspeiN.json) |
| Domain Expansion: True Mutual Love | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: extra action for a copied technique (all hostiles) | Mecánica configurada; falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-true-mutual-love_wXbGY4lU6MeFrIOc.json) |

### Voracity (5 spells)

| Spell | Nivel | Actividad(es) | Evaluación estática | Fuente |
|---|---:|---|---|---|
| Hunger of the Accursed | 1 | utility:Devour a corpse (reaction, 3 CE; 2 at 6th); utility:Steal another ability (+3 CE; 2 with Digestion) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/hunger-of-the-accursed_i2elcnfEM3PqD4Xu.json) |
| Regurgitation | 3 | utility:Regurgitate a past ability (4 CE; 3 at 6th, 1 hour) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/regurgitation_r1eIkRbHNYcdzsvl.json) |
| Digestion | 6 | utility:Efficiency: stolen ability costs 1 less; utility:Output: spend more CE on a stolen ability | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/digestion_gigQp0SO5fgfeziK.json) |
| Maximum: Body of the Devourer | 11 | heal:Transform into a devoured creature (2 × CR CE) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/maximum-body-of-the-devourer_eTQgHnQfLmlqyKNA.json) |
| Domain Expansion: Tomb of the Devoured | 18 | utility:Expand Domain (20 CE); utility:Initiative 20: regurgitate a devoured creature (ally) | Automatizada a mano desde el manual (Midi-QOL); falta prueba Foundry | [JSON](../src/packs/jjk5e-techniques/domain-expansion-tomb-of-the-devoured_MVFoU6nfhwq857cp.json) |

