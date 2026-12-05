# Pruebas en vivo de técnicas y dominios

Usad una escena de prueba con un DJ y un jugador conectados. Anotad en el PR el commit, la versión del módulo, Foundry, dnd5e, Midi-QOL, DAE y Sequencer, y si cada dependencia estaba activa. Repetid los casos de combate con Midi-QOL y DAE activos y en una copia del mundo con la resolución nativa. En modo nativo, el DJ usa los botones de la tarjeta para resolver salvaciones, daño y efectos que requieren confirmación.

## Qué comprobar por actividad

Para cada actividad, registrad el pasaje de V.6, el nombre y el identificador de actividad, el resultado esperado, el observado y una captura o el enlace a la evidencia. Anotad si hay una decisión del DJ prevista. El [inventario de hechizos](../INNATE_SPELL_AUDIT.md) sirve para localizar los datos. La ejecución se comprueba por separado en esta matriz.

| Flujo | Ejemplo | Resultado que se puede comprobar |
| --- | --- | --- |
| Lanzamiento y EM | Granite Blast, base y con EM adicional | La ficha refleja el coste base y escalado una vez por lanzamiento. Cancelar el diálogo o carecer de EM deja el saldo intacto. |
| Ataque y daño | Granite Blast contra una CA conocida | Comparar acierto y fallo. En el acierto, comprobar dados, tipo de daño, resistencia e impacto final en los PG. |
| Salvación y estado | Rain of Light con un objetivo que supera y otro que falla | Revisar la CD del lanzador, el estado Restringido donde corresponda, su retirada al finalizar y la exclusión del propio lanzador. |
| Curación y usos | Undaunted en un Warrior con PG perdidos | Recupera `1d10 + nivel de Warrior` dentro de su máximo y gasta un uso. Probar restauración tras descanso y dos usos desde nivel 10. |
| Contador y recuperación | Power of Words con Cursed Speech | Con gasto automático, registrar EM y PG de cuerdas antes y después de una palabra con escalado y otra con descuento. A 0 cuerdas, intentar otra palabra y comprobar el rechazo antes del cobro. Probar inicio de turno, descanso corto y largo. |
| Invocación y retirada | Clone, Body Clone y Divine Dogs | Verificar cantidad, dueño, ficha y posición de los tokens. Probar retirada, límite de invocaciones y actualización de recursos. |
| Área persistente y reacción | Dos expansiones de dominio enfrentadas | Verificar reacción, resolución por refinamiento, visibilidad del área y limpieza de suelo y fondo tras el cierre o cambio de escena. |

## Técnicas complejas del segundo lote

| Caso | Resultado esperado en Foundry |
|---|---|
| Lapse Blue con 1, 3 y 5 EM, y un aliado junto al objetivo de Offensive Infinity | Blue coloca radios de 5, 15 y 25 pies, tira 3d8, 5d8 y 7d8 y cobra la EM una vez. Offensive Infinity incluye al aliado. |
| Infinity a nivel 10 y 11. Unlimited Void con un aliado dentro y una criatura tocando al lanzador | A nivel 11 la reacción cuesta 1 EM y activa el efecto. El mantenimiento con seises cuesta 2 EM. Selecciona al aliado para Void, excluye a quien toca al lanzador y retira el efecto tras la primera salvación posterior superada. |
| Acrobatics de Shadow Manipulation y Chimera Shadow Garden con un objetivo competente y otro sin competencia | La tarjeta tira Acrobacias, incluidos los modificadores de habilidad. El DJ aplica el efecto tras fallar. Sinking pide Atletismo al inicio del turno y desaparece tras superar la prueba. |
| Destello de Light Manipulation a nivel 10 y 11 | El intento de nivel 10 queda bloqueado. A nivel 11, gasta 6 EM como acción adicional, traza un radio de 20 pies alrededor de la sombra elegida y solo aplica Cegado a quienes fallan Constitución. Se repite al inicio de cada turno, durante un máximo de un minuto. |
| Amber en etapas 1, 2 y 5. Segundo intento de Release después de desactivar y descansar | Blast queda disponible en etapa 2. Beam queda disponible en etapa 5. Compara Beam de 6 y 10 EM, con 10d10 y 14d10 y CD base y base +4. Desactivar solo funciona con la actividad de la etapa actual. El descanso conserva el uso vitalicio gastado y el nuevo intento no debita EM. |
| Amber Suppression con y sin Release activo | Solo se puede iniciar con Release activo. La mesa comprueba el gasto de 6 EM y resuelve manualmente la duración, la interrupción o el cierre seguro. |
| Lightning Body con Sabiduría de +2 como EM y Carisma de +5 | La iniciativa recibe +2 por Lightning Body. Repite con la otra característica elegida. |
| Vengeful Spirit, personaje de nivel 6 con +3 de EM | Aplica 9 y 10 puntos de daño con dnd5e y con Midi-QOL, incluyendo PG temporales y daño aplicado desde un cliente de jugador. Solo el golpe de 10 genera una salvación de Sabiduría CD 20. En caso de fallo se indica qué actividad de invocación usar y que el control dura tres rondas. Repite con el espíritu activo y confirma que el disparador se omite. |
| Manifestación Parcial y Mimicry con y sin el espíritu activo | Con el espíritu activo, Manifestación Parcial queda bloqueada antes del gasto. Mimicry solo admite un objetivo y conserva la muestra al confirmar un impacto con la Garra. Repite con un fallo, una cancelación y con dos objetivos. |

## 1. Idle Transfiguration

1. El jugador tiene un personaje con *Transfiguration*. El DJ pone un PNJ humanoide con pocos PG.
2. El jugador usa la tirada de salvación de Transfiguration o el toque de alma, y el DJ aplica el daño necrótico hasta 0 PG.
3. Comprobad lo siguiente:
   - aparece la tarjeta «se convierte en Criatura Transfigurada»;
   - existe la carpeta *JJK: Transfigured* con la copia (tipo no muerto, Int, Sab y Car a 4, CA 10 + Des, golpe 1d6);
   - el jugador es propietario de la copia.
4. Abrid la reserva desde la ficha (botón `n/máximo`) y desde la tarjeta. Probad *Abrir ficha*, *Sacar al mapa*, *Guardar* y *Liberar*.
5. Repetid con estos casos. Ninguno debe crear una copia:
   - daño de fuego u otra técnica;
   - un PNJ de tipo Constructo;
   - aplicar dos veces el mismo daño (clic duplicado en la tarjeta);
   - la reserva llena (nivel × mod. de EM).
6. Con Midi-QOL activo, repetid el paso 2 y comprobad que solo sale una copia.
7. Usad Body Repel con una sola criatura (debe avisar) y con dos o más (debe abrir la reserva para liberar las fusionadas).

## 2. Dominios

1. Abrid un dominio junto al borde del mapa. La Región no debe verse fuera de la capa de Regiones. Con Sequencer debe verse el suelo animado bajo las fichas, y debe poder hacerse clic en las fichas.
2. Un segundo lanzador defiende con su dominio (reacción). Ambos clientes deben ver un choque breve en la zona de encuentro. Confirmad que los tokens siguen siendo seleccionables durante la animación.
3. Resolved el choque por refinamiento y cerrad los dominios. Comprobad que desaparecen las capas del suelo y el fondo asociados a cada cierre y que el choque deja de verse por sí solo.
4. Cambiad el alcance (encoger el dominio). El suelo debe ajustarse al nuevo tamaño.
5. Cambiad de escena y volved. No deben quedar capas sueltas.
6. Cambiad *Área del dominio en el mapa* a «Visible para todos» y comprobad que los dominios abiertos se actualizan.

## 3. PG a 0

1. PNJ normal a 0 PG fuera de combate: estado Muerto con icono grande. En combate: además queda derrotado.
2. PNJ importante (casilla *Importante* en la ficha): queda inconsciente y hace tiradas de muerte.
3. Un personaje a 0 PG queda inconsciente y al recuperar PG se despierta. Repetid hasta tres fallos de salvación de muerte. Ahora la curación ordinaria debe conservar el estado Muerto.
4. Escribid `-2` en los PG del token o de la ficha. dnd5e lo toma como «restar 2». El valor nunca debe quedar por debajo de 0.
5. Si se reproduce el «−2 PG» original, anotad cómo se aplicó el daño (tarjeta, Midi, barra del token o macro).

## 4. Clone y Body Clone

1. Con un personaje que ya tenía la técnica antes de actualizar y otro recién creado, lanzad *Clone* como jugador con permiso para controlar al personaje. Anotad cantidad solicitada y creada, EM antes y después, PG y propiedad de los clones. Repetid con escalado.
2. Lanzad *Body Clone* por 6 EM. Verificad un solo clon adyacente, el reparto de PG y EM, y que solo puede usar Self-Alteration. Intentad crear otro mientras sigue activo.
3. Usad *Reunirse con el clon* y comprobad que se retira el token y vuelven los PG máximos del lanzador y la EM que le quedaba al clon. Repetid terminando el clon por daño o borrado y comprobad la recuperación de PG máximos.
4. Probad como jugador sin permiso para crear tokens con DJ activo y después sin DJ activo. Contrastad el aviso y el saldo de EM de cada intento. Repetid desde la ficha y desde la tarjeta de uso, con y sin Midi-QOL.

## 5. Cursed Speech

1. Partid con 10 PG de cuerdas y usad *Run Away* con 2 EM adicionales. El saldo de EM y las cuerdas deben bajar en 4. Probad con Six Eyes y contrastad el coste reducido del recibo con la pérdida de cuerdas.
2. Cancelad el diálogo, intentad usar la palabra con la reserva de EM vacía y repetid con una transacción de EM rechazada. Comprobad que las cuerdas quedan intactas. Si hay una reserva en revisión, registrad su saldo por separado.
3. Consumid las últimas cuerdas con un nivel de agotamiento previo. Debe sumarse uno y bloquearse la siguiente palabra antes del gasto. A 0 las cuerdas no se recuperan con un turno ni un descanso corto. Un descanso largo restaura las cuerdas y quita el nivel que añadió perder la voz, además de la recuperación de agotamiento propia del descanso. Contrastad también la recuperación manual en la ficha.
4. Con gasto de EM manual, registrad la pérdida de cuerdas con el control de su contador. El bloqueo a 0 debe seguir activo.
5. Con Return, apuntad a una invocación registrada y hacedle fallar la salvación de Carisma. Sin Midi-QOL, el DJ aplica el efecto de la tarjeta al objetivo que falló. Con Midi-QOL y DAE configurados para aplicar efectos, comprobad la retirada automática. Debe desaparecer solo el token y constar como retirado en el gestor de invocaciones. Repetid con una salvación superada, un PNJ corriente y un actor con varios tokens vinculados.
6. Con las cuerdas a 0 y PG perdidos, aplicad primero curación ordinaria y después curación de Técnica Maldita Inversa. La primera recupera solo PG. La segunda también recupera cuerdas por los PG ganados y retira el nivel de agotamiento vocal. Repetid con curación de otra ficha y con autocuración, en la vía nativa y con Midi-QOL. Probad el límite del contador con las cuerdas ya por encima de 0.

## 6. Esquema de tokens y reserva de transfigurados

Base de reproducción: JJK5e **2.29.10** (`efb474a`). Para cada fila, repetir con DJ y jugador en Foundry **14.368**, D&D5e **5.3.3** y Midi-QOL **14.0.20**, primero con Midi-QOL desactivado y luego activo. Anotar también el commit que se prueba. Los resultados simulados proceden de Node y usan documentos de prueba.

| Técnica y regla de V.6 | Paso en la escena de prueba | Resultado esperado | Observado y primera línea disponible |
| --- | --- | --- | --- |
| **Body Clone**, nivel 6, 6 EM y reparto de PG y EM | Con un jugador propietario y un DJ, situar un PJ con 31/46 PG y 22 EM. Usar Body Clone desde la ficha. Abrir la ficha del clon y probar Self-Alteration. | Un token controlable con 16/23 PG y 8 EM. El lanzador queda en 15/23 PG y 8 EM. Self-Alteration sigue disponible. Reunirse repone el máximo de PG y la EM restante del clon. | En mesa, el usuario informó de que se rechaza `items[0]` por ausencia de `name` y `type`. Falta la línea completa de consola. La simulación comprueba ambos campos, el reparto y la recuperación. |
| **Idle Transfiguration**, daño necrótico que baja a 0 PG y reserva de nivel × modificador de EM | Con un PJ de nivel 3 y modificador +2, aplicar daño necrótico de Transfiguration a un PNJ humanoide. Abrir el PNJ creado. Sacarlo desde la reserva como jugador, atacar, bajarlo a 6 PG, guardarlo y sacarlo otra vez. | Ficha de PNJ no muerto controlable por el jugador, CA 10 + Des y ataque sin armas de 1d6. La reserva admite 6 criaturas. Reaparece un único token con 6 PG. Un constructo y un daño de otro tipo quedan fuera. | En simulación, el formato real de la instantánea de PG dejaba al objetivo sin convertir en la base. La corrección crea la ficha, conserva la propiedad y los 6 PG tras volver a sacarla. Falta ejecutar en mesa y registrar la primera línea si falla. |
| **Ten Shadows**, shikigamis con su propio perfil | Con el perfil desbloqueado, usar **Trial → Summon Great Serpent** y luego **Summon Mahoraga** en una zona con espacio. | Cada invocación usa su ficha y tamaño, aparece una vez y se puede seleccionar. El gasto corresponde a la actividad. | Pendiente en mesa. Sin línea de error confirmada. |
| **Vengeful Spirit Manifestation**, aparición voluntaria desde nivel 11 | Usar **Manifest at will** como acción adicional. Repetir por separado con el comando de invocación del módulo y comprobar la ficha y su reserva de EM. | El Espíritu se manifiesta durante un minuto y obedece al invocador. Su reserva de EM se carga sin rechazar documentos de objeto. | La inspección detectó otra entrada parcial en `scaleVengefulSpirit` cuando falta el objeto de EM en el delta. Pendiente de mesa y de corrección en la rama del relevo. |
| **Cursed Corpse Creation**, núcleo, cuerpo y reserva de EM | Completar el cuerpo y su núcleo con la técnica. Imbuirlo y desplegar el PNJ preparado. Probar un comando con el DJ y el jugador. | Perfil de constructo con el tamaño y la reserva preparados. El DJ comprueba la creación y los comandos siguiendo la técnica. | Pendiente en mesa. Sin línea de error confirmada. |

Fuente de reglas: [JJK 5e V.6](https://docs.google.com/document/d/1eC8tEMHnupOuaX6At1X8JORz5iarNe6I-A7j2QzScrE/edit), técnicas Idle Transfiguration, Ten Shadows, Vengeful Spirit Manipulation y Cursed Corpse Creation.
