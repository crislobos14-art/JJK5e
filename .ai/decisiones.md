# Decisiones de colaboración

## Instalación de la mesa · [#209](https://github.com/crislobos14-art/JJK5e/issues/209)

El manifiesto de 2.59.5 declara los módulos de mesa en `relationships.requires` con URL de versión. Las ayudas de diagnóstico leen ambas listas. Las instalaciones nuevas usan Calendaria 1.1.3, que no requiere Atlas. Antes de actualizar los enlaces se debe revisar el árbol de dependencias y la compatibilidad con D&D 5e 6.1. No se desinstalan paquetes existentes ni se modifica el reloj al instalar.

## Componentes y limpieza de escena · [#176](https://github.com/crislobos14-art/JJK5e/issues/176)

El índice de Hechizos y el lanzamiento consultan la misma función para determinar los requisitos de cada actividad. Solo se modifica la copia temporal de D&D5e. Los campos sin especificar y las exenciones expresas tienen filtros distintos. La limpieza de Sequencer respeta el nombre de capa, la zona y la escena de origen. El diagnóstico enumera las recomendaciones del manifiesto sin activar módulos.

## Hechizos y componentes · [#172](https://github.com/crislobos14-art/JJK5e/issues/172)

Los componentes comunes se guardan en las propiedades nativas del conjuro. Los de una variante se suman mediante `flags.jjk5e.activityComponents`. Una marca ausente significa que no hay datos. El ritual de Diez Sombras filtra la copia temporal de D&D5e y respeta los perfiles originales. Ver [reglas y pruebas](../docs/HECHIZOS_COMPONENTES.md).

## GitHub como registro del trabajo

Cada tarea tiene un Issue, una rama y un PR cuando hay cambios que revisar. Los relevos van en el Issue o PR. Las decisiones duraderas van en este archivo con el enlace que explica su contexto.

## Técnicas, fichas y dominios en 2.34.2

El contador de Idle se deriva de las criaturas de la reserva. Se conserva el dato antiguo para facilitar la vuelta atrás. La nota de Polymorphic Soul Isomer en V.6 indica duración y almas aportadas. Hasta verificar un bloque completo de estadísticas se utiliza un PNJ de mundo elegido por el DJ. La ficha de la víctima sigue siendo la base de las transfiguraciones normales. Las pruebas deben incluir cliente de jugador y DJ activo con y sin Midi-QOL.

Los accesos de Hechizos usan las actividades originales y sus costes. La geometría de dominio se guarda en pies, se convierte al mostrarla o pasarla a píxeles y se asocia a la apertura y a la zona. La vista previa es local. Se mantienen los permisos de Foundry y el estilo se limita al módulo. Seguimiento en [#19](https://github.com/crislobos14-art/JJK5e/issues/19) y [#23](https://github.com/crislobos14-art/JJK5e/issues/23).

## Avisos de reacción al recibir daño

El aviso de curación se abre tras confirmar el daño. Se aplica a las actividades con disparador de autocuración posterior al daño identificado en el reglamento. Las reacciones que reducen, redirigen o impiden el daño requieren su propio punto de intervención. [#75](https://github.com/crislobos14-art/JJK5e/issues/75)

## Reparto de trabajo

Claude Code implementa, el Codex coordinador define pautas y verifica, y el ChatGPT del compañero apoya. Comparten la misma tarea y la misma base. Una persona decide los cambios de alcance y aprueba la fusión.

## Plantillas de ataques de área

Las plantillas de ataques instantáneos se retiran cuando termina Midi-QOL, dejando unos segundos para las animaciones. El uso nativo deja 20 segundos desde la colocación. Se verifica la procedencia de cada zona y se preservan las áreas de duración, concentración, terreno persistente y dominio. [#77](https://github.com/crislobos14-art/JJK5e/issues/77)

## Golpes sin armas de clase

Scout, Shikigami User y Heavenly Restriction delegan la elección de Fuerza o Destreza a D&D 5e mediante el tipo de arma natural y la clasificación de ataque sin armas. Juggernaut y Warrior usan Fuerza. Cada fórmula suma al dado de clase el modificador seleccionado para el ataque. [#79](https://github.com/crislobos14-art/JJK5e/issues/79)

## Una entrada común para Codex y Claude Code

`AGENTS.md` contiene las reglas comunes y `CLAUDE.md` las importa. El flujo y la memoria se versionan con el módulo para que ambos ordenadores puedan sincronizarlos junto con el código.

## Acceso a Reversals y Avances

Sealed Ink ofrece los Reversals en Técnica y el gestor de Avances en Progresión. La sincronización de inversiones usa el compendio del módulo cuando falta una entrada traducida. El DJ puede conceder la dote a un personaje con RCT y registrar avances manuales en el historial. [#81](https://github.com/crislobos14-art/JJK5e/issues/81)

Los rasgos conservan su tipo y sus actividades al mostrarse en Hechizos. La sincronización al añadir una técnica concede sus habilidades según el nivel y aplica por separado los requisitos de Reversals. La selección de dotes muestra los requisitos de RCT y agrupa el contenido de Creeps and Curses. [#83](https://github.com/crislobos14-art/JJK5e/issues/83)

## Índice de Creeps and Curses

El compendio de consulta CyC enlaza a las entradas originales para que los objetos conserven su UUID en las fichas, los avances y las referencias. Las carpetas de técnicas se aplican tanto al paquete del módulo como a su copia traducida. [#83](https://github.com/crislobos14-art/JJK5e/issues/83)

Las tablas de consulta y tirada enlazan a los mismos objetos que las fichas. Las tiradas de catálogo sirven para consultar opciones de personaje con sus requisitos. Los pesos de los resultados de reglas coinciden con el ancho de sus rangos para que Foundry pueda normalizarlos sin modificar las probabilidades. [#85](https://github.com/crislobos14-art/JJK5e/issues/85)

## Concesión de objetos por el DJ

La concesión manual de una inversión guarda la excepción en el objeto del actor para que el propietario pueda usarla. La sincronización automática sigue aplicando los requisitos. La ficha recoloca las filas nativas de rasgos para conservar actividades, usos y datos en actores existentes. [#87](https://github.com/crislobos14-art/JJK5e/issues/87)

El actualizador incluye las técnicas de tipo conjuro cuando su procedencia corresponde a una entrada de un compendio JJK. Si el origen principal ya no existe, consulta el origen alternativo registrado. Al actualizar una inversión, conserva su concesión del DJ y los usos del actor. El selector trata el nombre anterior de Dark and Light como un alias y vuelve a comprobar la elección y los objetos antes de retirar una técnica. [#92](https://github.com/crislobos14-art/JJK5e/issues/92)

## Insect Storage

El almacén es un contenedor sin peso añadido en la ficha del invocador. Depositar y retirar mueve el objeto original dentro de la misma ficha. El Manto activo y una invocación vinculada con identidad válida habilitan el acceso. La interfaz solicita confirmación humana del tamaño porque el inventario de dnd5e no ofrece dimensiones uniformes. En muerte confirmada se vacía el contenedor y se avisa al DJ para que coloque el botín. [#94](https://github.com/crislobos14-art/JJK5e/issues/94)

## Interpretaciones de reglas de dominio (V.6)

Ver [#23](https://github.com/crislobos14-art/JJK5e/issues/23) y los PR #38–#42.

- **Diferencia de refinamiento de 1 a 9 en un choque:** la tabla del manual empieza en 10 (9 rondas). El módulo usa 10 rondas.
- **Área de choque:** «350 ft» se entiende como el diámetro para dos dominios, con 175 ft más por cada dominio extra. Se dibuja como un círculo de 87,5 ft × n de radio, centrado entre los lanzadores. Es solo visual: las reglas usan el radio de cada dominio.
- **Abrir un punto débil:** la barrera debe haber perdido al menos 1/3 de sus PG máximos. La salvación se tira contra la CD de EM del lanzador, porque el manual no da una CD.
- **Tinte de escena de FXMaster:** se usa un id fijo (`apiMacro_jjk5eDomain_f`) y no se multiplica el mapa por un color oscuro.
- **Medios propios (2.11):** todos los sonidos, efectos de vídeo y fondos de dominio se generan con código en `tools/build-fx.py` y `tools/fx_recipes.py`. No se usa audio ni imagen de terceros ni del anime. Las descripciones públicas de cómo suenan las técnicas solo guían la síntesis. Para regenerarlos: `python3 tools/build-fx.py`.
- **Recursos de técnica:** solo se automatizan los cambios que el texto fija (descansos, fin de combate, inicio de turno, ataque cuerpo a cuerpo fallado de Fa Jin). Lo que depende de la mesa (presenciar un milagro, una calamidad, domar un shikigami) se marca a mano en el panel.
- **Visibilidad de la EM en combate:** por defecto, los jugadores ven su EM y la de los demás personajes jugadores, pero no la de los PNJ. Los combatientes ocultos nunca se muestran.
- **Integraciones de 2.14:** JJK no reemplaza a los módulos de la mesa: se engancha a sus API públicas (`tokenActionHudCoreAddActionHandlerExtenders`, `renderPortraitPanelArgonComponent`, `combat-tracker-dock-init`, `game.MonksTokenBar.requestRoll`) y cada puente se apaga solo si el módulo no está activo. Sin Monk's TokenBar, la salvación de grupo es una tarjeta con el enricher `[[/save]]` de dnd5e. El daño automático de los perfiles de dominio sigue en manos del DJ, que ahora tira todas las salvaciones sin diálogos.
- **Compatibilidad en 2.14:** los avisos al arrancar siguen los requisitos que publica cada módulo (por ejemplo, Midi-QOL 14.6 exige dnd5e 6.0.6 y Foundry 14.369). El DJ recibe una tarjeta solo cuando cambia el conjunto de avisos. En Foundry 14 la caducidad de efectos la lleva DAE, así que el respaldo propio de JJK queda solo para versiones anteriores; las lecturas de `-=` se mantienen porque solo detectan borrados en mundos de Foundry 13.
- **Dominios en 2.16:** todo cierre pasa por `closeDomainOf`. Sin `openingId` cierra el dominio abierto; con un `openingId` explícito (incluido `null` de una petición vieja) solo cierra si coincide. Las acciones de ApplicationV2 no se llaman `close`, `tab` ni `toggleControls`, porque esos nombres son acciones propias de la ventana.
- **Íconos en 2.16:** los íconos del módulo se generan con `tools/build-icons.mjs` a partir de las familias de `jjk-identity.mjs` y de glifos de Font Awesome Free (CC BY 4.0, atribución en README). Un ícono nuevo se añade ahí, no a mano con letras.

- **Invocaciones en 2.17:** las criaturas de una técnica se invocan con actividades `summon` de dnd5e que apuntan a la copia del mundo (`Actor.<id>`). Su BC iguala el del invocador, y la CA y los PG escalan con el BC. Si una ficha usa la EM del invocador, lleva `flags.jjk5e.summonerCEMod`: un hook de `createToken` lo rellena con el modificador de EM del invocador, leído de `flags.dnd5e.summon.origin`.
- **Contadores en 2.18:** las actividades declaran en los flags del objeto qué contador mueven (`trackerUse`) y cuántos dados tira su daño (`trackerDice`). El número de dados se cambia en `dnd5e.preRollDamageV2`, para que valga igual con o sin Midi-QOL. Los Milagros y las Marcas de Calamidad se guardan en los usos de su objeto, y no en un flag aparte. Las cargas de Lightning Discharge se cuentan del lado del usuario, no en cada objetivo. Samsara Rewind solo lo aplica el DJ, desde la tarjeta, porque mueve fichas que no son del jugador.
- **Origen de invocaciones de dnd5e (2.18.1):** dnd5e 5/6 guarda `flags.dnd5e.summon.origin` (la UUID del **objeto** que invoca) en el actor invocado, o en su delta si el token no está vinculado, y no en el token. Para encontrar al invocador hay que leer `token.actor.flags.dnd5e.summon.origin`. Los dados de los contadores se fijan dentro del `preRollDamageV2` de `jjk5e.js`, antes de los críticos y de la potencia del dominio.
- **EM transaccional (#60).** El DJ vincula cada recibo confirmado con la tarjeta original. Midi puede reanudar la actividad desde esa tarjeta para su autor. Una actividad encadenada con coste propio obtiene otro recibo. Los tipos sin adaptador conservan el gasto habitual de EM.
Las actividades de seguimiento de Dark Vortex y Sunny Day exigen que el efecto inicial siga activo. Reversal Red reserva Prone para la actividad de colisión. Sunshine consume un ataque de la acción de Atacar. Las reacciones registradas en el cliente se reinician al inicio del turno propio. Cursed Silence cancela la acción desde el hook asíncrono de Midi-QOL.
En 2.21.0 el perfil de energía es común a la ficha y a ambos modos de consumo. El daño al alma se registra al aplicar los PG y el descanso distingue daño temporal de persistente. La RCT consume sus dos reservas dentro de la misma cola que el daño al alma.
- **Auditoría 2.21.1:** dnd5e compara `visibility.level` de las técnicas con el nivel del conjuro, así que el bloqueo por nivel de personaje se declara en `flags.jjk5e.activityLevel.<actividad>` y lo aplica `preUseActivity`. La EM actual se refleja siempre en `flags.jjk5e.ceNow`, para las fórmulas. El mantenimiento por turno se declara en el flag `upkeep` del efecto y lo cobra el DJ. El motor de EM rechaza antes de reservar lo que dnd5e o el módulo van a rechazar. Una negativa nativa imprevista sigue yendo a revisión del DJ. Las tarjetas de dnd5e 6 se leen con `cardMeta()` (`message.type` + `message.system`).
- **Motores 2.22 (invocaciones y votos):** cada invocación se identifica por `flags.jjk5e.summon.id`, estampado en los datos del token antes de crearlo. El registro vive en el invocador, solo lo modifica el DJ (o el dueño si no hay DJ) y nunca sirve para borrar un token que no lleve ese mismo id. Las reglas de cada técnica son datos (`summonRules`) y no hay límites universales. Los votos usan el esquema v2 con estados y siguen escribiendo `active` y `broken` derivados. Con aprobación activada, el ajuste de mundo `vowLedger` guarda `idVoto:huella`. Las reglas vigiladas son datos validados y un incumplimiento solo genera una alerta que el DJ confirma.
- **Iconos 2.22.1:** un documento de compendio no usa iconos genéricos de Foundry (`icons/svg/*`). Su sello vive en `icons/items/<nombre>.svg` y se genera con `node tools/build-icons.mjs --fa <Font Awesome Free> --generic` desde `tools/item-icons.json`. Un objeto nuevo con icono genérico necesita una entrada en ese archivo. Los resultados de tabla y los efectos quedan fuera.
- **Motores 2.23 (avances y barreras):** el registro `flags.jjk5e.breakthroughLog` es la única fuente de los avances. `breakthroughs` es su reflejo y solo lo escriben `addBreakthrough` y la reparación. Cada evento lleva un id (`bf:<mensaje>`, `rct:<actor>`), y las recuperaciones de The Zone se marcan en el evento para ejecutarse una sola vez. Un avance `manual` del DJ solo cuenta y no da The Zone. Las barreras que no son de dominio viven en `scene.flags.jjk5e.barriers` y solo las escribe el DJ (consulta `jjk5e.barrier`); las de dominio siguen en el motor de dominios. Las zonas (Simple Domain, Hollow Wicker Basket) son efectos y no bloquean el movimiento. Una invocación se juzga por sus propios datos (selector `summonOf`).
- **2.23.1:** (1) Un gasto de EM que hace un jugador sobre su propio actor no pide aprobación al DJ, porque solo le perjudica a él; un reembolso o una ganancia sí la piden. (2) Un uso anidado se vincula a su origen si comparte la configuración de uso (Midi) o si dnd5e nombra el origen en `cause.activity`. Sin causa, un uso ajeno sigue esperando. (3) Future and Past tiene 3 usos (2 de descanso largo + 1 de corto), y el descanso largo deja 2. (4) El Black Flash de invocaciones depende del ajuste `summonBlackFlash`, desactivado por defecto según V.6. (5) Los diarios de reglas no llevan imagen porque JournalEntry no tiene campo `img` en v14; no se trata como pendiente. (6) El título de la release sale del encabezado del CHANGELOG.
- **2.23.2:** el descuento de Barrera Pura (Cortina por 1 EM) solo se aplica con la regla opcional `pureBarrier` activada, venga del Gestor de Barreras o del permiso de escena del panel. El nombre de la dote es «Basic Curtain».
- **2.23.4 (guía Foundry v14):** antes de una migración del mundo se pide una copia de seguridad. Las tiradas usan `messageMode` y no `rollMode`. Los efectos se crean con `changes`/`mode`, que el núcleo v14 migra a `system.changes`/`type`; pasarlos a mano queda para cuando se retire el soporte de dnd5e 5.3. Las claves `-=` solo se leen, en los hooks, para detectar borrados.
- **2.24.0 (rasgos pasivos):** (1) Black Box Reinforcement se lee como un reparto: cada refuerzo va a Persistencia, Dureza o Tamaño, a elección; lo no asignado va a Persistencia. El Tamaño sube de 2 en 2 hasta un cubo de 20 pies. La reducción de Dureza se aplica antes de la resistencia. (2) Round of Applause («hasta cuatro criaturas a la vez»): con 2 o 4 objetivos se intercambian por parejas en el orden en que se seleccionaron (1↔2, 3↔4), y para incluirte te seleccionas a ti mismo. Cada criatura debe estar a 60 pies o menos del lanzador. «En cuerpo a cuerpo» se mide de centro a centro, con 7,5 pies como máximo. (3) Eternal Flames: el fallo por poco cuenta solo si se falla contra todos los objetivos; la mitad se redondea hacia abajo. El alcance de +10 pies no se automatiza, porque dnd5e no tiene un bonificador de alcance. (4) Splurge solo se aplica sin Midi-QOL, porque con Midi la economía de acciones la lleva Midi. (5) El daño a un marcador de barrera se trata como un golpe desde fuera.
- **División de `jjk5e.js`:** los datos y reglas puras salen a módulos `scripts/jjk5e-*.mjs` sin variables globales de Foundry. El arnés de pruebas los incorpora con la lista de su expresión regular, así que un módulo nuevo debe añadirse ahí, y sus nombres de nivel superior no pueden coincidir con los de `jjk5e.js`.


Las facciones de reputación se configuran por mundo. Al quitar un grupo se conservan sus puntuaciones por personaje y se recuperan al volver a añadirlo con el mismo nombre. El ascenso por decisión del DJ queda registrado en el historial de carrera.
El Espíritu Vengativo aplica CA, PG y EM desde la competencia del invocador al crear cada token. El registro manual de avances permite sumar varios con una nota y conserva la distinción entre registro histórico y avances que activan The Zone.

- **Output y golpe de expansión (JJK V.6):** Reduced Output valida los límites de EM antes de los descuentos. Alcance, áreas y duración se ajustan en la copia temporal de la actividad. Maximum Output puede aplicar alcance o duración en esa copia y pagar técnica y recargo en el mismo movimiento de EM. La autoridad vuelve a calcular el costo desde el objeto original. Los demás beneficios se calculan en el cuadro de diálogo. El DJ elige a las criaturas expulsadas y juzga choques y muros. Cada golpe se vincula a una apertura y registra los objetivos antes de aplicar daño para evitar repetirlo. La contención de la respiración termina al encogerse o cerrarse el dominio.
- **Output y Vairocana después de 2.24.12:** Maximum Output vincula daño, ataque y CD al actor y actividad del uso. Se amplifica una sola tirada de daño. Los beneficios de invocación se escriben en el token sintético durante la colocación desde el flujo nativo. Los perfiles originales quedan intactos. Chaos usa el documento enlazado por Creeps and Curses V.3.1. Mandala comprueba la apertura y el asalto. Los resultados que dependen de la escena se presentan al DJ con su texto y las tiradas disponibles. La ficha JJK usa la misma operación de EM que el panel, con bloqueo durante una reserva.
- **2.24.15 (bajar de nivel):** se baja de nivel con `AdvancementManager.forLevelChange(actor, clase, -1)`, la misma vía que usa la ficha nativa, para que dnd5e deshaga lo que concedió ese nivel. No se permite bajar una clase de nivel 1, porque dnd5e borraría la clase. La experiencia solo se ajusta cuando termina el gestor (`dnd5e.advancementManagerComplete`); si se cierra sin terminar, no cambia nada.
- **2.25.0 (herramientas rápidas de PNJ):** la reserva de EM de un PNJ es el mismo objeto `Cursed Energy (NPC)` que usan los hechiceros generados, con máximo sugerido 3 × VD + 4 (mínimo 4) y característica de EM Sabiduría si no tenía ninguna. Los avances se suman o restan solo como DJ, a través del registro de avances. El ataque múltiple es un único rasgo de PNJ con `flags.jjk5e.multiattack {count, itemId}`, entre 2 y 8 ataques; describe el ataque, pero no lo tira solo.
- **2.26.0 (herramientas de personaje):** (1) Los arquetipos usan el conjunto estándar (15, 14, 13, 12, 10, 8), que también es una compra de 27 puntos válida, y la característica de EM es Sabiduría o Carisma, las únicas que admite el módulo. (2) «Empezar a más nivel» usa un único `forLevelChange` con el delta completo. (3) Deshacer EM solo funciona si el valor actual coincide con el que dejó el cambio; deshacer un avance añade una corrección en el registro de avances con id `undo:<evento>`, y solo lo hace el DJ. (4) El hechicero con técnica recibe los rasgos de técnica con nivel menor o igual que su VD redondeado (máximo 20). Ataques: 1, 2 desde VD 4, 3 desde VD 11 y 4 desde VD 17. Avances por grado: 0, 0, 1, 2 y 4. RCT solo en grado 1 y especial. Son valores del módulo, no del manual. (5) El ataque múltiple tira con `rollAttack` y `rollDamage` de dnd5e sin diálogo. Si no hay objetivo, cuenta todos los ataques salvo el 1 natural. (6) La referencia busca en `jjk5e-rules` filtrando por `flags.jjk5e.lang`; no tiene textos propios.
- **2.26.2 (Dark and Light, CyC V.3.1):** las construcciones siguen siendo ataques de conjuro cuerpo a cuerpo de la actividad, que pueden provocar Black Flash, con alcance 20/60. Dazzling Glare se divide en una opción sin daño y otra con daño desde el nivel 6 (flag `activityMinLevel`). Light Beam usa el flag `attackAdvantage` (ventaja propia del ataque). La duración de Irradiated Light usa `durationCEModRounds`. El escudo de Defensive Constructs es +2 CA, el valor estándar de un escudo, porque el texto no da un número.
- **2.27.0 (Cursed Strike en armas):** se añade una actividad de daño `jjkCursedStrike1` a cada arma cuerpo a cuerpo del actor (un ataque melee, o tipo `*M`/`natural` sin ataque), con `ceCosts`/`ceSteps` = 1 y escalado hasta `@prof`. Usa el mejor nivel: Mastered 2d8, Advanced d12, Skilled d8, base d6. `flags.jjk5e.rawCEActivities` limita los rasgos de EM bruta a esa actividad. La actividad se quita con `ForcedReplacement`. El rasgo Cursed Strike original se conserva.
- **2.28.0 (compatibilidad):** (1) Automated Animations: el hook `AutomatedAnimations-WorkflowStart` detiene el flujo (`stopWorkflow`) en los objetos JJK (con `rev`, `technique`, `rawCE`, `cePool`, `domain`, o una actividad en `rawCEActivities`) salvo que tengan una animación personalizada (`isEnabled` + `isCustomized`). `aaHandles` sigue la misma regla, para que el efecto propio se muestre. Ajuste `jjkAnimationsFirst`. (2) Splatter lee primero `flags.splatter.bloodColor` del token; se rellena en `preCreateToken` solo si está vacío. (3) La integración de descanso de Calendaria pone `advanceTime: true` cuando dnd5e descansa sin diálogo, así que el descanso de grupo envía `advanceTime` solo al primero. Las notas de votos se crean con `CALENDARIA.api.createNote`, se guardan en `flags.jjk5e.calendarNotes` y la sincronización va en cola por actor.
- **2.29.0 (transfigurados, dominio, 0 PG):** (1) Solo se transfiguran PNJ; un personaje jugador a 0 PG lo decide la mesa. La copia es un actor del mundo con `flags.jjk5e.transfigured {caster, eventId}` y `worldCopy`/`personalFor`, así que sale al mapa por `gmSummon`. El id de evento es `<mensaje>:<uuid objetivo>` y el objetivo guarda `transfiguredInto`. Los puntos mentales se reparten por turnos entre Fue, Con y Des; el jugador los puede mover en la ficha. (2) El estado a 0 PG lo aplica el DJ activo con efectos marcados `autoDowned` (también el flag de dnd5e). No actúa en combate si el ajuste `autoApplyDowned` de dnd5e está activo, para no duplicarlo. (3) Las Regiones de dominio y choque usan `REGION_VISIBILITY.LAYER` por defecto. El suelo y el choque son efectos persistentes de Sequencer con nombres `jjk5e-domain-floor-<zona>-<capa>` y `jjk5e-domain-clash-<uuids>`, y se dibujan solo en la escena que mira el DJ.
- **Dotes de técnica como conjuros (2.29.0):** una dote con `flags.jjk5e.asSpell` (o en `FEATS_AS_SPELLS`) se convierte en el actor en un conjuro de método `technique` con el mismo `_id`, nivel `spellLevel` y `techniqueFeat: true`. Se borra la dote y se crea el conjuro con `keepId`, para que el avance y las referencias sigan valiendo. La actualización de automatización convierte también la entrada fresca del compendio. El compendio sigue guardándola como dote, para que el selector de dotes la encuentre.
- **2.29.1 (característica de ataque):** los rasgos que permiten otra característica no cambian los objetos. Se amplía en `setup` el getter `availableAbilities` de la actividad de ataque de dnd5e, y dnd5e elige el modificador más alto. Las armas «scout» o de artes marciales de Scout y Shikigami User son la espada corta y las armas sencillas cuerpo a cuerpo sin `two` ni `hvy`. Los dos «Martial Arts» se distinguen por la clase del actor.
- **2.29.2 (limpiar efectos):** un efecto del actor es «de técnica» si su `origin` apunta a un objeto con `flags.jjk5e` o si lleva `flags.jjk5e` propio. Las claves de `KEEP_EFFECT_KINDS` (votos, daño al alma, burnout, `ceScore`, `autoDowned`, misiones…) nunca se borran. Solo se borran efectos del actor; los pasivos que transfiere un objeto viven en el objeto y no se tocan.
- **2.29.4:** (1) La transfiguración la detecta el DJ: `preUpdateActor` guarda los PG previos en `options.jjk5eHpBefore` (las opciones llegan a todos los clientes), y `updateActor` en el DJ activo cruza la bajada a 0 con las tarjetas de Idle Transfiguration con daño necrótico de los últimos 30 s y sus objetivos (`flags.dnd5e.targets`, uuids de Midi). (2) Las acciones de técnica que escribe el DJ sin diálogo (`createClone`, `rejoinClone`) van por la consulta `jjk5e.technique`, que valida la propiedad con el usuario del contexto de Foundry y no con el payload. (3) Body Clone resta la mitad de los PG máximos con `tempmax` y devuelve ese valor al reunirse o al borrarse el clon.
- **2.29.6:** el DJ actualiza en silencio la automatización de todas las fichas una vez por versión del módulo (`automationUpdatedFor`), con la misma regla que *Actualizar automatización* sin diálogo: no toca objetos con actividades o efectos locales. La transfiguración manual (`transfigureTarget`) va por la consulta `jjk5e.technique` y exige que el lanzador tenga Idle Transfiguration.
- **Actualización de técnicas traducidas:** los documentos de actor y los tokens desvinculados se revisan juntos. Si una copia `world.jjk5e-*` tiene una revisión distinta de la publicada con el mismo identificador, la actualización en ficha usa los datos publicados y aplica la traducción del módulo. Se conserva el enlace de origen y se mantienen las entradas locales excluidas de la actualización silenciosa.
- **Verificación de técnicas:** el inventario estático identifica datos y tipos de actividad. La [matriz de mesa](../docs/testing/live-2.29.md) comprueba el resultado de cada acción del manual con cliente de jugador y DJ, en dnd5e nativo y con Midi-QOL. Registra el resultado observable, el commit y las versiones de la sesión.
- **Cursed Speech:** Return reconoce el efecto que ya incluyen las fichas y utiliza su aplicación como señal de la salvación fallida. El DJ activo retira el token identificado y el gestor actualiza la invocación mediante su flujo de retirada. El contador vocal guarda si ha añadido un nivel de agotamiento, para retirar solo esa aportación al recuperarse.
- **Curación de Cursed Speech:** la recuperación vocal se escribe junto con los PG que gana la ficha después de aplicar las restricciones de curación. A 0 cuerdas, se exige una fuente de Técnica Maldita Inversa. Midi-QOL conserva el UUID del objeto de curación en sus opciones de daño.
- **Clone en combate:** un clon de combate (`cloneOrigin` sin `bodyClone`) usa la reserva de EM de su creador (`findPool` la redirige) y le traslada los usos gastados de un rasgo con el mismo id. Las reglas de turno y de ataque son puras (`jjk5e-clone-rules.mjs`). Cada clon tiene un ataque por clave `combate:ronda:turno`, y en combate solo actúa en el turno de su creador; las reacciones quedan libres. El intercambio de Four is a Party y el paso a un clon a 0 PG van por la consulta `jjk5e.technique` (`cloneSwap`), que valida que el usuario es propietario del creador y que el token es su clon.
- **Body Clone y reserva de transfigurados (base 2.29.10):** Body Clone serializa el objeto de EM completo en el delta de actor del token. El documento conserva su ID y cambia el saldo del clon. La detección de Transfiguration acepta el valor previo de PG como número o como instantánea. El DJ activo tramita sacar y guardar mediante las consultas de técnicas, y el token de reserva se vincula al PNJ para que sus PG persistan. El d6 de Primitiveness corresponde al ataque sin armas. Las armas naturales conservan su dado y pierden la competencia.
- **2.29.11:** se revisó la conversión jjk5e v1.0.0 (misma licencia CC BY-NC-SA 4.0). No se adoptan las técnicas como subclases ni su importador. Se adoptan tres ideas con código propio: el límite de característica de Restrained Body por nivel (`levelTable` con nivel de personaje, 24 + nivel hasta 40), la desactivación de Unarmored Movement con armadura o escudo equipados y el alias `@jjk` en `getRollData` (envuelto en `setup`; no pisa un `jjk` existente). Copiar la EM en el recurso del actor ya existía (ajuste `ceResource`).
- **2.29.12 (propiedades de armas):** `def` y `fist` se registran en `CONFIG.DND5E.itemProperties` y en las propiedades válidas de las armas. Defensiva es un único efecto de actor (`flags.jjk5e.defensiveWeapon`, +1 a `ac.bonus`) que existe mientras haya un arma defensiva equipada; la limpieza de efectos lo conserva. Puño hace que el arma cuente a la vez como golpe sin armas y como arma en `attackAbilityExtras`. Los tipos de arma de V.6 se registran en `CONFIG.DND5E.weaponIds` con la UUID del compendio del módulo.
- **2.29.13 (coreografías de efectos):** `scripts/jjk-fx-choreo.mjs` asigna por ID de actividad pasos `{shape, at, delay, color}` a los momentos `cast`, `target`, `hit`, `miss` y `area`. `runChoreo` en `jjk-fx.mjs` los reproduce en una sola secuencia de Sequencer, siguiendo `audienceFor` y `levelOf` del lanzador. Un `stretchTo` a 0 px se reproduce sobre el objetivo. El momento `area` se lanza en `createRegion` y `createMeasuredTemplate` desde `flags.dnd5e.origin`, solo en el cliente del autor. `ownFXOnly(item, activity)` en `jjk5e.js` excluye JB2A si `api.fx.hasChoreo` devuelve verdadero. Las formas nuevas (`beam`, `rain`, `streak` y `flare`) se añadieron a `FX_TABLE.shapes` a mano. Regenerar la tabla con `build-fx.py --table` cambiaría el sonido publicado de Dark and Light, que es `xxxx-and-light`.
- **2.29.14 (revisión de técnicas contra V.6):** cruce automático de descripciones y datos del compendio: condiciones, habilidades de salvación, tipos de daño y daño a la mitad. Los resultados condicionales que dependen de un margen de fallo (por 5 o más) son actividades aparte que aplica el DJ; no se calcula el margen. El agotamiento se aplica con `system.attributes.exhaustion` ADD, convertido en niveles reales mientras dure el efecto. La Corrupción Mental suma `flags.jjk5e.mentalCorruption` (positivo o negativo). El DJ activo mantiene un único efecto resumen (`mentalCorruptionState`) a partir de `corruptionTotal` y `corruptionStage`. Los umbrales de CA y salvaciones se sustituyen, no se suman (−1, −2, −4). Dark and Light viene de Creeps and Curses, no de V.6.
- **2.29.15 (revisión de dotes contra V.6):** el mismo cruce automático que en 2.29.14 se aplicó a las 397 dotes, más la lista de dotes sin actividades ni efectos. Frostbite es un efecto acompañante: el DJ activo lo crea cuando un efecto con `restrained` cuyo origen es Ice Formation cae sobre un actor y el lanzador tiene la dote. Se borra con el efecto de apresado (`flags.jjk5e.frostbiteOf`). True Mania se integra en el resumen de Corrupción Mental: un cambio de nivel recrea el efecto, porque el agotamiento temporal se suma al crear y se resta al borrar. `@jjk.cescore` es la puntuación de la característica de EM. `validate-packs.py` acepta la raíz `@jjk`.
- **2.29.16 (auditoría):** el origen de un efecto aplicado se lee con `effectOriginUuid`: primero `origin` (Midi-QOL), luego `system.origin.activity`, `.item` y `.actor` (dnd5e 6 en Foundry 14). Todo efecto que crea el código pasa por `fxData`. dnd5e (`_prepareEffectData`) y Midi-QOL refrescan en lugar de duplicar un efecto que el objetivo ya tiene, así que los resultados que se acumulan son marcadores de un solo uso. `flags.jjk5e.addExhaustion` suma niveles reales y borra el marcador. La Corrupción Mental se anota en `flags.jjk5e.mentalCorruption` = {up, down, mania} del actor, en una cola por actor. El agotamiento temporal ligado a un estado (Extreme Cold, Noxious Poison, Amber y Neurotoxin) sigue como `tempExhaustion`.
- **2.29.17 (pruebas en Foundry):** `scripts/jjk5e-selftest.mjs` define lotes con la forma describe/it/assert de Mocha y Chai. Quench los registra en `quenchReady`. Sin Quench, `api.selfTest()` los ejecuta con un ejecutor propio que solo admite `ok`, `notOk`, `equal`, `isAtLeast` e `include`. No depende de Quench porque Quench solo está verificado hasta Foundry 13. Las pruebas solo corren en el DJ activo, crean actores `[JJK5e test]` y los borran. `api.testing` expone `effectOriginUuid`, `techniqueEffectsOf` y `ceMod`, solo para estas pruebas.
- **2.29.20 (EM de PNJ):** `npcUsesCE` marca como usuario de EM a un PNJ con `flags.jjk5e.shikigami`, `generatedSorcerer` o `ceAbility`, o con un objeto de técnica o una clase JJK (Heavenly Restriction sola no cuenta). Las maldiciones generadas (`flags.jjk5e.curse`) quedan fuera. `ensureNpcCE` lo ejecuta solo el DJ activo, en `createActor`, `createItem` y `createToken` (tokens no vinculados), y `ensureAllNpcCE` al cambiar de versión y en «actualizar todos». La reserva es `3 × VD + 4`, la misma de `npcCEDefault` y de los hechiceros generados. Los shikigami del compendio la traen en datos.
- **2.30.0 (automatización de mesa):**
  - **Márgenes de fallo:** `flags.jjk5e.failBy = { actividad: [{ by, effects }] }` en el objeto. `marginOutcomes` aplica todos los niveles alcanzados, que se acumulan.
    - Nativo: el DJ activo lee los mensajes `type: "save"` con `system.activity` y `rolls[0].options.target`. Con Midi activo esta vía se ignora.
    - Midi: el cliente del flujo lee `saveDisplayData` y `failedSaves` en `postCheckSaves` y pide `marginOutcome` por la consulta de técnicas. El DJ valida que la actividad sea del lanzador y recalcula la CD con la actividad.
  - **OverTime sin Midi:** `parseOverTime` y `overTimeDamage` son funciones puras. Las placeholders `JJK` sin resolver nunca se tiran. La tarjeta la publica el DJ activo en `updateCombat` y la pulsan el dueño o el DJ. Por defecto Midi elimina el efecto con la salvación superada (`saveRemove`).
  - **Reacciones contra el daño:** se declaran en `flags.jjk5e.damageReaction = { activity, formula, types?, label }`. Los tipos de daño se guardan en las opciones de `dnd5e.calculateDamage` y se leen en `dnd5e.applyDamage`. Hay una por asalto (`flags.jjk5e.reactionRound`) y el coste se toma de `ceCosts`.
  - **Sonidos:** `soundFor` y `soundSteps` dan un sonido por forma y momento. Se añaden a la misma secuencia de Sequencer con el mismo público. Los genera `SHAPE_SOUNDS` en `build-fx.py`, con `SFX_ONLY` para generar solo algunos.
  - **Efectos ligados a PG temporales:** `flags.jjk5e.endsWithTempHP`. El DJ los borra cuando los PG temporales llegan a 0.
- **2.30.1:**
  - **Márgenes de fallo:** se aplican una sola vez por uso y objetivo, con la clave `msg:<origen>` o `midi:<workflow>`.
  - **OverTime nativo:** se marca como resuelto con `flags.jjk5e.overTimeDone` en el propio efecto, porque los jugadores no pueden editar la tarjeta del DJ. `safeFormula` cambia las referencias que faltan por 0.
  - **Reacciones contra el daño:** cuentan la pérdida separada en PG y PG temporales (`dnd5e.preApplyDamage`). Admiten `whileConcentrating` y `applyEffects`.

- **Técnicas complejas:** los perfiles de invocación personalizados y el gasto de usos pertenecen al actor. El uso vitalicio de Amber consume un uso nativo sin recuperación. El selector de etapa usa los identificadores de actividad, válidos también con nombres traducidos. El DJ conserva el avance manual. Las pruebas de Acrobatics de Ten Shadows se resuelven con la actividad nativa de característica y el DJ confirma los efectos en los fallos. En las fórmulas de actividad, `@scaling` empieza en 1 y el escalado adicional empieza en 0.
- **2.31.0 (técnicas complejas, lote 3):**
  - **Mimicry:** una copia es el objeto original con `flags.jjk5e.copied = { from, uses, max, at }`. El ADN se guarda en `flags.jjk5e.mimicryDNA` y lo ya copiado en `mimicryHistory`.
  - **Espíritus malditos:** cada espíritu es un actor del mundo en la carpeta «JJK: Cursed Spirits», con `flags.jjk5e.cursedSpirit = { caster, afterRest, infused }`, igual que los Transfigured.
  - **Acciones del DJ:** pasan por la consulta de técnicas (`viaTech`), que identifica al usuario con el contexto de Foundry: `absorbSpirit`, `deploySpirit`, `storeSpirit`, `releaseSpirits` y ahora también `tokenSwap`.
  - **Flags genéricos nuevos:**
    - `dcSteps` (+CD por cada EM extra, aplicado a la copia escalada en `preActivityConsumption`).
    - `stepsRequire` (EM extra solo con un rasgo).
    - `maxHpOnly` (el daño baja los PG máximos).
    - `hpLimit` (`stun` o `die`).
    - `twisted` (`arm` o `leg`).
    - `crushed`.
    - En efectos: `projection`, `extraAttack` y `upkeep`.
  - **Interpretación de Fastest Sorcerer Alive:** su +20 pies por turno se acumula con Acceleration, igual que las notas anteriores del compendio.
  - **Reglas puras:** están en `scripts/jjk5e-hard-rules.mjs`, que el arnés de tests ya incluye.
- **2.31.1:**
  - **Tokens de clones de combate:** `sight.enabled: false`, sin luz y `detectionModes: []`, porque cada fuente de visión repite el cálculo de muros y niebla de su dueño en cada fotograma. Body Clone conserva la visión (V.6: ves por sus sentidos).
  - **Auras de Token Magic FX:** se omiten en los tokens con `cloneOrigin`.
  - **Transfiguración vista en un jugador:** el aviso va al DJ con `viaTech("transfigureTarget")`. El bloqueo de `GM_EXTRA.transfigure` usa el uuid del actor, así el token y el actor no crean dos copias.
- **2.31.2:**
  - **Panel de característica (ASI):** las reglas de `sealed-ink.css` usan selectores duplicados (`.jjk-sealed-surface.jjk-sealed-surface … li[data-score][data-score]`) para superar en especificidad a `.advancement.flow[data-type="AbilityScoreImprovement"]` de dnd5e. Anulan su `grid-template` con áreas.
  - **Estados de 0 PG al crear un token:** el DJ activo borra en `createToken` los efectos `autoDowned` (nuestros o de dnd5e) si el actor tiene más de 0 PG. A los clones les quita todos los efectos con estados.
  - **`applyDowned`:** no actúa si el actor no tiene PG máximos.
- **2.31.3:**
  - **Transfiguraciones detectadas** (cualquier evento que no empiece por `manual:`): con el ajuste `transfigOffer` activado se envía al dueño del lanzador una tarjeta `data-jjk5e-transfig-take`, una vez por lanzador y objetivo en 60 s. El botón usa `viaTech("transfigureTarget")`, la vía manual que crea la copia.
  - **`releaseTransfigured`:** pasa a `TECH_ACTIONS`, así que ya no usa el `viaGM` con confirmación.
  - **API `techniqueStorages(actor)`:** alimenta las secciones de almacenamiento de la pestaña de conjuros (Sealed Ink).
- **2.31.4:**
  - **Oferta de transfiguración:** se envía con la consulta `jjk5e.transfigOffer` al jugador activo dueño del lanzador (sin esperar respuesta). Si no hay ninguno, se muestra al DJ. Al aceptar se llama a `viaTech("transfigureTarget")`.
  - **Almacenamientos de técnica:** solo en la pestaña de conjuros.
- **Manifestación involuntaria y Mimicry:** el hook de aplicación de daño reutiliza la captura de PG de las reacciones y consume la captura una vez. La salvación se tira en el cliente que aplicó el daño. Los modos de Manifestación comparten el límite de una invocación por rasgo. El registro de invocaciones determina si están disponibles Manifestación Parcial y la orden de Garra de Mimicry. El dueño confirma el impacto y el DJ conserva la colocación y el control en mesa.
- **Teleportation, Shadow Clones y Loud Blast:** usan las actividades y el gasto de EM existentes. El coste de Teleportation escala por cada tramo de 10 pies y la dependencia de Six Eyes duplica también los tramos adicionales. Shadow Clones paga por las copias solicitadas y el DJ coloca las fichas. Loud Blast mantiene un ataque y un seguimiento de trueno independiente para centrar el área en el objetivo incluso si el ataque falla.
- **Cargas de Lightning Discharge:** las actividades actualizadas guardan las cargas por UUID de token en el lanzador. Cada carga vence a los 60 segundos de mundo. El resultado de daño conserva los identificadores concretos que usó para que un resultado duplicado o tardío respete las cargas nuevas. El pulso del dominio se registra por apertura y ronda en la misma escritura. Las copias sin actualizar mantienen el contador global anterior, que carece de información para repartir las cargas.
- **Unlimited Void:** la inconsciencia de un minuto y el deterioro persistente son efectos separados. El deterioro captura CD y próximo intento al aplicarse. La tarjeta usa la salvación nativa de Inteligencia y toma el tiempo del mundo para permitir el primer intento y las repeticiones. Una tirada cancelada conserva el intento.
- **Summon Dispelling:** el coste se calcula sobre la ficha seleccionada antes del consumo y se comprueba de nuevo al reservar. La tarjeta pide la salvación a quien la invocó con su característica de EM y conserva la CD del lanzador. El resultado indica cuándo aplicar la inversión o retirar el token. El DJ controla el veto temporal de la retirada grave.
- **Desactivación de Amber:** el personaje conserva los modificadores de su etapa al tirar Constitución. El resultado suma agotamiento a la ficha en una sola operación antes de retirar la forma. Las copias sin actualizar aún ofrecen el flujo de salvación manual.
- **Mythical Beast Suppression:** la concentración nativa guarda los turnos de progresión normal equivalentes a la etapa y el progreso, incluso si se compraron turnos con Expedite. Durante la reversión se pausa el avance de etapa para permitir completar la recuperación desde las etapas tardías. Los turnos propios completan la reversión o la pérdida de concentración usa la salvación habitual. El avance fuera de iniciativa queda a cargo del DJ.
- **Lapse Blue, Cursed Claw y Shadow Manipulation:** Blue distingue el gasto normal del lanzamiento concentrado desde 5 EM. Solo esta concentración habilita el movimiento de su esfera. Cursed Claw usa el dado que ya tenga el ataque desarmado o Fist y añade un componente de relámpago en la misma tirada. La variante de Shadow Manipulation dentro del dominio omite Acrobacias y la salida reutiliza la salvación repetida al final del turno.
- **Offensive Infinity y Reversal Red:** el límite se comprueba sobre el coste indicado en el manual antes de aplicar descuentos. Las actividades usan el modificador de EM elegido. El DJ adjudica el desplazamiento y la colisión.
- **Trial de Ten Shadows:** el ritual usa los perfiles originales con disposición hostil y ficha independiente. Una baja del ritual queda fuera de Totality, y quien juega registra la doma tras el veredicto del DJ. La capacidad consulta el registro de invocaciones activas, agrupa perros y conejos y excluye los adversarios de ritual. Las invocaciones nuevas de una hora vencen por el tiempo de mundo y el DJ conserva la opción de corregir la mesa.
- **Well’s Unknown Abyss y Totality:** las fusiones leen los perfiles seleccionados, incluidas las copias personalizadas. Abyss conserva los medios puntos de EM y valida cupos con el registro existente. Las fichas alteradas se colocan manualmente y se registran por tarjeta para impedir invocaciones normales mientras sigan activas. Totality genera un borrador separado con las estadísticas calculadas. El DJ confirma el ritual, transfiere los rasgos y termina de enlazar la ficha.
- **2.31.5:**
  - **`KEEP_JJK`:** incluye `copied` y `originalName`, para que las copias de Mimicry sobrevivan a una actualización desde el compendio.
  - **Muertes de clones:** se guardan como `{ t: worldTime, at: Date.now() }`; cada una caduca a los 60 s de juego o a los 60 s reales.
  - **Oferta de transfiguración:** el cliente evita duplicados con `TRANSFIG_ASKED` (60 s por lanzador y objetivo).
- **Light Ridge:** la ceguera se vincula al turno de combate activo cuando se aplica, incluso si quien atacó lo hizo fuera de su turno. El fallo pertenece al ataque que provocó la reacción y se adjudica en mesa. El efecto de ceguera no fuerza el fallo de un ataque posterior.
- **Antigravity:** Lasting Field escala el radio y las rondas del mismo lanzamiento, con el modificador de EM elegido y Boosted System. Los seguimientos del campo conservan el escalado registrado al aplicarse. Zero Gravity indica en el pulso qué salvaciones de Antigravity se omiten. No modifica salvaciones de otros efectos.
- **Faceless God:** el registro guarda la corrupción actual y si superó el 25%. Los registros anteriores conservan su total al leerse. El seguimiento de Madness Inducement usa el límite del lanzador cuando Foundry registra el origen. El DJ mantiene el ajuste directo. Al inicio del turno la ficha afectada puede resolver Paranoia desde su panel. La mesa adjudica visión, exenciones y el ataque obligatorio.
- **Shadow Killer:** el ataque original conserva sus propios dados y se resuelve en mesa. Zero Hour y Merciful Shadow calculan el complemento de EM. Shadows of Mortality registra la acción gratuita y el coste sin dejar un efecto que transforme el siguiente ataque en crítico.
- **Seguimientos de Faceless God:** Madness Enhancement usa el escalado registrado al aplicar el efecto, el límite de competencia y el temporizador de la técnica. Rumination toma el porcentaje al lanzar y conserva sus dados y desventaja en la tarjeta. Theia Mania registra el pulso por apertura y asalto. La mesa confirma el impacto cuerpo a cuerpo, el origen de la corrupción y los penalizadores del dominio.
- **Dark Binding y Void Steps:** el agarre y la restricción de Dark Binding forman un solo efecto. El DJ lo elimina al retirar el arma y conserva el control del movimiento. La invisibilidad de Void Steps se identifica por su propio efecto para respetar otras fuentes. La luz plena se adjudica en mesa y la concentración de Pass Without Trace usa la actividad nativa.
- **Zero Hour y Face of Wisdom:** Zero Hour admite hasta tres objetivos elegibles y comparte el límite de un pulso por asalto con Theia Mania. Los efectos compartidos de Face of Wisdom usan el vencimiento de la activación del lanzador y dependen de su efecto mediante dnd5e. Recibir la protección de otro lanzador permite activar la técnica propia.
- **Madness Removal y Theia Mania:** el éxito en descanso largo libera el suelo de 25% sin reducir la corrupción actual. La CD registrada es la de la última fuente que aumentó el total. El penalizador de Theia Mania se calcula en cada tirada nativa según la posición de la ficha y se aplica una vez al daño o la curación con varios componentes.
- **Obsession and Insanity:** al alcanzar 50% se usa el cierre de concentración nativo de dnd5e. La salvación del 90% pertenece al turno de la criatura afectada. El d8 elige una dirección y el DJ decide su desplazamiento efectivo.
- **Resolución de Shadow Killer:** Shadow Strike, Shadows of Mortality, Merciful Shadow y Zero Hour reutilizan la tirada nativa del ataque seleccionado. El DJ activo puede aplicar el total necrótico o la curación una vez por objetivo desde la tarjeta. Zero Hour usa una tirada para el pulso. Shadows of Mortality y el pulso excluyen Black Flash de esa tirada.
- **Resolución de Dark Binding:** se declara con un ataque de arma y se confirma su resultado en el diálogo antes de aplicar daño. La tarjeta registra el arma seleccionada y el DJ aplica un solo efecto al objetivo de ese ataque. El DJ adjudica el retiro del arma y elimina el efecto.
- **Cupo de Mimicry:** se elige qué copias retirar antes de consumir la acción y los 3 EM. El módulo añade la copia con éxito antes de retirar las que el jugador seleccionó. Un fallo en la prueba conserva las copias y gasta la EM.
- **True Mutual Love:** la bonificación de EM depende de la apertura activa y de la posición del token que abrió el dominio. La tarjeta de iniciativa 20 identifica copias y hostiles una vez por asalto. El DJ resuelve la acción adicional y las excepciones de mesa.
- **Ficha de Abyss:** el DJ puede crear un PNJ separado con los PG, tamaño y alteración del plan pagado. El registro conserva la colocación manual. Cuando la tarjeta tiene un borrador, acepta exclusivamente tokens sin vínculo de ese PNJ.
- **Invocaciones en Chimera Shadow Garden:** eximir de EM solo a las invocaciones normales del libro Ten Shadows con el lanzador dentro de su propia apertura. Abyss, las versiones de Maximum Output y los clones personales conservan el coste que les corresponde.
- **Copias de shikigamis en Chimera Shadow Garden:** el DJ coloca desde la tarjeta el perfil domado seleccionado, sin vínculo al actor base. El coste usa el precio unitario fuera del dominio y la cantidad queda limitada por el modificador de EM en el turno actual. El registro conserva la invocación sin contar sus copias para el cupo normal o las bajas de Totality.
- **Stronger Bond:** los dos aumentos del espíritu se calculan sobre el perfil original al preparar el delta de la manifestación. En el invocador, un único efecto de +2 sigue la característica de EM y se retira al terminar la última manifestación completa registrada.
- **Acción adicional de True Mutual Love:** el DJ elige una copia ofensiva instantánea en la tarjeta. El uso temporal mantiene la actividad original, selecciona los hostiles del dominio y consume un uso de Mimicry sin gastar la acción ordinaria. La reserva queda pendiente si dnd5e confirma consumo pero se pierde el resultado del lanzamiento.
- **Invocaciones y última copia de Mimicry:** se conservan los perfiles con VD verificable inferior a 5. El límite se comprueba también en la colocación. Al consumir el último uso, la tarjeta guarda el objeto usado para que sus tiradas posteriores sigan disponibles.
- **Pulso de Zero Gravity:** se vincula a una apertura y un asalto. El DJ aplica solo las consecuencias de Antigravity. La liberación, la salida de la barrera y el cierre retiran la elevación y desorientación ligadas a esa apertura. Nauseating Gravity conserva su vencimiento propio aunque se libere a la criatura antes.
- **Antigravity Shield:** la variante para otra criatura comprueba Esquivar y 5 pies antes del consumo. El DJ puede adjudicar Esquivar. La reducción toma los datos del lanzador al aplicar el efecto y vence al inicio de su siguiente turno, incluso si protege a otra ficha. Simple Domain conserva la regla del manual para daño de impacto garantizado y Zero Gravity aplica sus efectos sin daño.
- **Sweeping Gravity:** se vincula el umbral estricto de Destreza con la CD de EM registrada al lanzar. En Midi-QOL se preservan los objetivos del flujo y se los añade a los fallos. En dnd5e la tarjeta original conserva la aplicación de Lifted.
- **Light Fall:** el aterrizaje termina el efecto. La automatización observa la aplicación de daño tipado `falling` y el DJ retira el efecto en los demás aterrizajes. La velocidad de descenso se aplica en mesa.
- **Reiki y Kirin:** la expiración comparte el seguimiento de turnos del módulo. La velocidad de Reiki se renueva sin acumularse. Su CA y la inmovilización de Kirin terminan al comienzo del turno siguiente. El pulso de Kirin toma el modificador de EM elegido y deja intacto el movimiento.
- **Ryu e Inauspicious Beast Banishment:** marcar el tiempo de Ryu por separado de la orden de acción adicional. La reversión ofrece las dos activaciones del manual y el DJ elige a los invocadores que hacen la salvación.
- **Black Bird Manipulation:** el contador inicial de tres cuervos respeta valores anteriores del actor. Omen of Death comprueba si el objetivo seleccionado está asustado en el flujo de ataque. La protección de White Bird marca a los aliados elegidos y el DJ aplica el beneficio a las salvaciones pertinentes.
- **Black Box:** validar el tope de refuerzos antes de cobrar y volver a usarlo al registrar el cubo. Las barreras Dark Cube y Glass Box toman la CD de EM. Glass Weakening conserva las debilidades de la barrera cuando el tamaño alcanza su máximo de 20 pies.
- **Perfect Cube:** el coste combinado de 7 EM incluye cinco refuerzos. El tope ordinario se aplica a los refuerzos opcionales. Un Dark Cube colocado en el Primordial Gap activo del lanzador se registra como Perfect Cube sin pagar ese suplemento.
- **Maximum: Conflagration:** la tarjeta de quemaduras toma la competencia del lanzador al aplicar el efecto. Las quemaduras duran hasta el descanso largo de la víctima y el DJ confirma el margen de fallo.
- **Freezing Resolve y Mantle of Resolve:** se aplica literalmente la unidad de gasto de CT Reversals p. 5 para el cambio a nivel 6. El aura conserva el número de dados al activarse y puede resolverlos mientras siga activa, aunque termine primero el efecto del arma.
- **Fire of the Heart:** el DJ activa el pulso en iniciativa 20. La tarjeta se vincula a la apertura y al asalto y comparte una sola tirada de fuego sin salvaciones. El impacto garantizado usa equipamiento cuerpo a cuerpo como indicador de arma sostenida.
- **Regresiones de v2.32.1:** el máximo del diálogo cuenta el valor base como 1. Una colocación conocida fuera de alcance se considera rechazo recuperable. Fire of the Heart libera la marca de asalto si falla la tarjeta y vuelve a validar el asalto antes de resolver cada objetivo.
- **Overhaul Blood Manipulation (rama `claude/overhaul-blood-manipulation`):**
  - Convergence cargada se guarda en `flags.jjk5e.convergence = { n }` (como máximo 2) y se aplica en `preUseActivity` a la copia de uso con `updateOutputActivity`. Se gasta en `postUseActivity` con `usageConfig.jjk5eConverged`.
  - El flag genérico de efecto `maxSize` (tamaño de dnd5e) rechaza aplicar el efecto a objetivos mayores.
  - Los efectos que quitan la técnica usan `noTechnique` (ya aplicado por `vowBlocksUsage`).
- **Overhaul Body Manipulation:** Brain Manipulation usa `flags.jjk5e.neuralDisruption` + `neuralDC` (CD fijada al crear). `preUseActivity` cancela, tira CON y vuelve a llamar `use({jjk5eNeuralOk})` si pasa; si falla, `spendCE` del coste del uso.
- **Overhaul Centipede Shroud:** `flags.jjk5e.centipedeShroud` (`centipede`/`millipede`) limita los shrouds con `shroudConflict` en `preCreateActiveEffect`. Earthquake (`LvZX5Mfz0UdFWmOa`) exige `hasCursedCentipede`.
- **Overhaul Comedian:** puertas genéricas de objeto `flags.jjk5e.needsEffect` / `blockedBy` (`{names, activities?}`) por nombre de efecto activo; `flags.jjk5e.nonLethal` (ids de actividad o true) deja el daño en 1 PG; efecto con `negateNext` anula un golpe y se borra.
- **Overhaul Construction:** flag de efecto `levelSwap {level, from, to}` reescribe claves de cambios al crear el efecto según el nivel del actor (Insectoid Armor: dr → di a nivel 18).
- **Overhaul Contractual Recreation:** flag de objeto de dominio `freeInDomain` (nombres base de objetos de técnica) → `activityCost` 0 mientras `domainOpen(actor)` (salvo `outsideDomain`).
- **Overhaul Cursed Cannon:** `burnoutBlocks(actor, item)` sustituye a `inBurnout` en las puertas de rasgos de técnica (la apertura de dominio sigue con `inBurnout`). Un agotamiento `kind: burnout` (dominio) permite los objetos de `burnoutAllows` del dominio; un efecto con `burnout: true` lo bloquea todo.
- **Overhaul Cursed Circuitry:** Open Circuit usa `openCircuit` + `openCircuitMod` y lee el gasto con `options.jjk5eOpenCircuitBefore` (no reutilizar `jjk5eSpentBefore`, que ya guarda el valor de la reserva para Reduced Output). Circuit Breaker fija 8 h en efectos `circuit` del usuario.
- **Overhaul Cursed Corpse Creation:** Imbuement (`KqygVhuTM4tZcTPS`) transfiere EM al objetivo propio con reserva (núcleo) por `spendCE` en ambos actores; el núcleo recibe lo realmente descontado al creador.
- **Overhaul Cursed Transmutation:** con `packedit`, no generar ids aleatorios dentro de la función de edición (se aplica dos veces, a la fuente y al agregado). Generar fuera o copiar `system/flags/effects` de la fuente al agregado.
- **Overhaul Dark Claw:** el dado extra de Brutal Claws es una fórmula por nivel en el bonus `mwak`; Absorbing Claws cura en `dnd5e.rollDamageV2` el total tirado.
- **Overhaul Disaster Flames:** `flags.jjk5e.volcanoes` en el actor cuenta volcanes (crear: 1 + `usageConfig.scaling`, límite `ceMod`; erupción: −1, bloqueada a 0).
- **Overhaul Disaster Storms:** exclusión Sunny Day ↔ Storm Creation/Divine Storm Sovereign con `blockedBy` (nombres de efecto `Sunny Day` y `Storm Creation (caster)`).
- **Overhaul Disaster Tides:** Water Defensive Ring con `blockedBy` sobre su propio efecto.
- **Overhaul Disaster Verdure:** Cursed Bud se resuelve en el módulo (`flags.jjk5e.cursedBud`, `budMod/budProf/budCaster`), no en OverTime: turno (GM, sin retroceso) y gasto de reserva (`options.jjk5eBudBefore`, excluido el robo con `BUD_DRAINING`).
- **Overhaul Disaster Vermin:** Stillbirth Colony usa `rejectHealing`/`rejectDC`; `preApplyDamage` devuelve false para curación/PG temporales, tira CON y reaplica con `actor.update(updates, {jjk5eHealingAccepted})` si pasa. Invocaciones de enjambre bloqueadas por falta de actores.
- **Overhaul Divergent Fist:** `flags.jjk5e.lastHitDamage` en el atacante (solo si tiene Divergent Flow); el efecto `divergentFlow` copia daño, lanzador y CD; `resolveDivergentFlow` en el inicio de turno (GM). Sin `specialDuration` de DAE.
- **Overhaul Dragon Vein:** World Anchor da PG temporales (prof + mod EM) al inicio de turno (GM) si el token tiene elevación 0.
- **Escalado dnd5e:** `consumption.scaling.max` es el valor máximo (pasos extra + 1), no los pasos. Con `ceSteps` > 1, "hasta N EM a K por unidad" se traduce en máximo N/K.
- **Overhaul Eight Heads:** `flags.jjk5e.eightLives {n, last}` con `livesState(saved, worldTime)` (8 vidas, +1 cada 8 días). Al revivir se borran efectos con estados de `CONFIG.DND5E.conditionTypes` + dead/unconscious/bleeding, salvo exhaustion.
- **Overhaul Esoteric Art:** `flags.jjk5e.maxSizeByLevel [[nivel, tamaño]]` usa el nivel del actor de origen (`sizeForLevel`) en el mismo hook de `maxSize`.
- **Overhaul Explosive Flesh:** radio +5 pies de Stronger Explosions con `updateOutputActivity` sobre `target.template.size`.
- **Overhaul Fa Jin:** Fist of Explosive Power valida y gasta cargas de Store and Release en `preActivityConsumption`/`postUseActivity` (`usageConfig.jjk5eJin`). Negative Jin se borra en el siguiente `rollDamageV2` del portador.
- **Overhaul Fate:** flag de efecto `minLevel` (nivel del actor de origen) y `fate` (1 h con Strong Destiny a nivel 11).
- **Overhaul G Warstaff:** `mangaPanel` cuenta segundos por lanzador (`secondsMarked`, límite prof). Las visiones exigen los segundos en los objetivos marcados.
- **Overhaul Golden Hour:** límites de escalado de Majestic Pose y Blue Hour.
- **Revisión de código (PR #147):** `freeInDomain` se aplica en `activityEnergyProfile` (`domainWaivesCE`) para que tampoco se cobren los pasos de escalado; Negative Jin ignora tiradas de curación; los hooks de reserva leen `system.uses.spent` también como clave plana.
- **Overhaul Hair Manipulation:** las dotes de técnica (pack `jjk5e-feats`, `forTechniques`) se revisan con su técnica. Hair Spray suma alcance con `range.value` + `range.override` en `updateOutputActivity`.
- **Overhaul Heart Catch:** ids nuevos de actividad/efecto deterministas (16 caracteres legibles) cuando se crean con packedit.
- **Overhaul Illusive Mirage:** escalado por nivel con fórmula `1 + min(1, floor(@details.level / 6)) * (mod - 1)` y `target.affects.count = @scaling`.
- **Overhaul Inverse:** `invertDamage` en `dnd5e.calculateDamage` reescala `damages` (sin curación) según los efectos «Inverse»/«Inverse (quick)» del objetivo y «Power Inversion» del actor asociado al mensaje.
- **Overhaul Laplace's Demon:** las dotes también usan `needsEffect` para beneficios que dependen de un estado de la técnica.
- **Miracle:** revisado sin cambios; los contadores ya usan `trackerUse`.
- **Overhaul Missile Fist:** ventana de turno con efecto `missileFists` creado por `fxData` y borrado por el GM al cambiar de combatiente.
- **Moon Dregs:** solo duración de la invocación.
- **Overhaul New Shadow Style:** `freeItems` (objetos gratis por poseer un rasgo). Las puertas `needsEffect`/`blockedBy` aceptan el sufijo «Nombre (…)».
- **Overhaul Pain Killer:** Killer Pain suma daño en `dnd5e.preCalculateDamage` con `effectSteps` del efecto.
- **Paralyzing Gaze:** turno completo por `activation.type = special` + condición «Full-turn …» (lo detecta `isFullTurn`).
- **Prayer Song:** puertas con los efectos de compás «Prayer (turn N)».
- **Puppet Manipulation:** solo Puppet Armor (+2 CA).
- **Ratio:** dados críticos extra con `flags.dnd5e.meleeCriticalDamageDice` (ADD 1 por rasgo, efectos transferidos).
- **Regalia:** puertas con el efecto «Regalia».
- **Retrograde:** Certain Defeat en `dnd5e.applyDamage` (GM), una vez por asalto con `certainDefeatRound` en el efecto y `options.jjk5eCertainDefeat` contra la recursión.
- **Rockstar:** `JJKSCALING` vale 1 + pasos extra; las fórmulas «base + k × pasos» deben usar `(JJKSCALING - 1)`.
- **Rot:** flag `needsHurt` (ids de actividad) para rasgos que exigen PG por debajo del máximo.
- **Schrift X:** en efectos aplicados a otros, el nivel del lanzador va con `JJKORIGINLEVEL`, nunca `@details.level`.
- **Seance:** turnos completos marcados en la activación.
- **Shrine:** límite de Assemble.
- **Sky Manipulation:** solo la activación de Spatial Shatter.
- **Solo Forbidden Zone:** turno completo de Ritual Dance.
- **Star Dictator:** revisado sin cambios.
- **Star Rage:** duración de Virtual Mass en `preCreateActiveEffect` según el nivel del actor (flag `virtualMass` = factor).
- **Starlight Symphony:** flag `radiusPerStep` para plantillas que crecen con el valor de escalado. El agregado `data/*.json` no guarda `_key` en efectos (`/home/claude/audit/sync.py` sincroniza desde `src`).
- **Straw Doll Technique:** revisado sin cambios.
- **Technique Extermination:** Extinguishment y Jacob's Ladder bloquean la EM del objetivo (`noCE`).
- **Teleportation:** los usos de Teleport (marcas) suben a 3 × mod. de EM en el 11.º.
- **Tool Manipulation y dotes:** `costWithItem` (Floating Tool 1 EM con la mejora; Perfected Teleport 1 EM y Teleport 8 − mod.); Blessed Blow escala al impactar; Sword of Michael bloquea la EM.
- **Triple Core:** Divebomb +10 pies por EM (no +10 de más); Blitz cambia Divebomb a +15 pies/EM y +4 CA (`itemSwap`); Guided Control dura 1 hora por EM (`durationPerScaling`).
- **Voracity:** Digestion abarata Hunger of the Accursed y Regurgitation (`costWithItem`).
- **Auditoría global, lote 1:** `selfEffects` (Storm Creation), `jinUse` y `loseAll` (Fa Jin), escalado de Soul Alteration y Curse Restoration.
- **Auditoría global, lote 2:** dados de Hellscape, Transmute Aether, Air Brush y Oomukade Banzai; percepción de temblores de Dowsing Vibrations.
- **Auditoría global, lote 3:** topes de escalado como valor (1 + EM extra); `radiusPerStep` con base; `durationByLevel`; Wind Scythe desde Floating Tool; plantillas de Supernova y Bites the Dust.
- **Revisión posterior a los PR #147–150:** Inverse actualiza tanto el desglose como el total de daño de dnd5e. Las extensiones de Strong Destiny, Virtual Mass y Circuit Breaker escriben la duración compatible con la versión de Foundry. Los relevos se mantienen en un [documento separado](../docs/INNATE_SPELL_AUDIT_HANDOFFS.md) para que al regenerar el inventario se conserven sus pruebas pendientes.
- **Tope de escalado (dnd5e 6.1):** `consumption.scaling.max` es el valor (1 + EM extra); `outputScalingLimit` lo convierte en pasos. Corregidos los topes de 15 actividades, Glass Weakening incluida.
- **Auditoría global, lote 5:** Absorption/Annihilation como acción o reacción; Shooting Star (Disaster Flames) acción adicional con vuelo por EM; `durationPerScaling: "cemod"`.
- **Midi-QOL opcional (2026-12):** Midi-QOL y DAE pasan a `recommends`. Sin Midi, `scripts/jjk-midi-native.mjs` aplica las banderas `flags.midi-qol.*` de los efectos a las tiradas nativas (ajuste `nativeMidiFlags`). HUD recomendado: BG3 Inspired HUD – D&D5e en lugar de Argon y Token Action HUD.
- **2.33.1:** todas las banderas de Midi del compendio tienen equivalente nativo; nuevas banderas `critByLevel`, `unseenAdvantage`, `activationByLevel`, `maximizeNext`; Cursed Doll comparte ¼ del daño (DJ activo).
- **2.33.2:** auditoría de spells: salvaciones de Technique Ignition, Spatial Skirmishing y Slow Dance; cono de Nail Volley; curaciones de Ascetic Void y Dragon Pulse; plantilla de Impasto.
- 2026-12-06 · 2.33.3 · Sheet Tailor (freeform-sheets 0.7.0): JJK extiende `Dnd5eAdapter` cargándolo por import dinámico desde `modules/freeform-sheets/scripts/foundry/dnd5e-adapter.mjs` (la API solo expone `GenericAdapter`). Registrar otro adaptador con `matches` dnd5e sin heredar habría reemplazado el de Sheet Tailor. Si la ruta cambia, no se registra nada. Las inyecciones DOM de la hoja nativa salen antes en la ventana `.ffs-sheet`.
- 2026-12-09 · Auditoría de dotes y RCT: la fuerza del RCT (curación por EM y tamaño de la reserva) la calcula `rctStrength` según los rasgos del Support Specialist y el boon Reverse Cursed Master; `syncRCTStrength` reescribe la reserva y sus actividades en `applyScaling`. El rasgo *Reverse Cursed Technique* es el del Support Specialist; su Medicina se desactiva si el RCT viene de otra vía. Efectos con `requiresHeavyArmor` dependen de la armadura pesada equipada.
- 2026-12-09 · Rules of Thumb y Optional Rules: Tough Trials pide al GM qué aumentos aplicar; `isCursedSpiritBeing` (razas Cursed Spirit + `isCursedSpiritData`) decide la debilidad al RCT; caída sobre criatura con `fallCollisionDC`; *Percibir una maldición* para Heavenly Restriction.
- 2026-12-10 · Sin Midi, `applyAutoSelfEffects` aplica al usuario los efectos de actividades JJK utility/heal con `affects: self` (1–2 efectos) usando `effect-application#_applyEffectToActor` de dnd5e; ajuste `autoSelfEffects`. El suelo del dominio se centra en el lanzador y se limita a 16/11 casillas; sin anillo si la barrera se recorta.
- 2026-12-11 · Los efectos propios automáticos (`applyAutoSelfEffects`) se aplican dentro del flujo de postUseActivity después del pago de EM, nunca en un hook aparte.
- 2026-12-11 · 2.34: `transfigureTarget` devuelve `{ ok, reason, name, cap }` y la consulta técnica deja pasar objetos planos; "exists" cuenta como hecho. La reserva acepta el conjunto de uuids del lanzador (`transfigCasterIds`). La vista previa del dominio y la elección de Soul Multiplicity se muestran desde preUseActivity (síncrono): el primer uso pregunta y se detiene, la confirmación vuelve a usar la actividad. Interpretación: el doble del «touch damage» del dominio de Idle sigue siendo 10d10 (2 × la acción a nivel 18).
- 2026-12-11 · 2.34.1: el estado de 0 PG automático solo se aplica en la transición >0 → 0 y retira también el Prone que dnd5e añade como rider. Expansiones gratuitas por descanso: flag `freeDomainUses` + usos del propio rasgo.
- 2026-12-11 · 2.35.0: el Isómero (V.6 sin estadísticas propias) se construye con la ficha de la criatura fusionada de más PG máx.; no se inventan números. Las distancias JJK siguen en pies y se convierten una vez con el factor de dnd5e (`movementUnits[u].conversion`). Las altas de transfigurados de un lanzador se serializan.
- 2026-12-11 · 2.35.1: al integrar #167 se mantiene el Isómero de 2.35.0 (ficha de la criatura fusionada más fuerte) en lugar del PNJ configurado por la mesa; los accesos de Hechizos y la vista previa del dominio son los de Codex.
- 2026-12-12 · 2.35.2 ([#169](https://github.com/crislobos14-art/JJK5e/issues/169)). La economía opcional conserva el saldo JJK en dólares con 1 po = 100 $. Los últimos 50 movimientos se guardan en `flags.jjk5e.workHistory`. El DJ controla la semana de ficción. Una misión nueva guarda el giro solo para el DJ. Las pruebas válidas se cuentan por identificador de misión y las recomendaciones por nombre normalizado.
- 2026-12-12 · 2.35.3: los reembolsos de EM de una técnica solo devuelven EM que el módulo cobró (con `autoSpendCE` desactivado no hay reembolso).
- 2026-12-13: los efectos de sentidos usan `system.attributes.senses.ranges.*` (dnd5e ≥5.3); el movimiento sigue en `movement.<modo>` hasta subir el mínimo a dnd5e 6.0.

- 2026-12-13 · PR #211. El diagnóstico usa los requisitos del manifiesto instalado. Configurar mesa comprueba Calendaria antes de modificar opciones de combate y conserva los identificadores de las notas si falla el reloj. La reanudación no reinicia un reloj ya configurado.

- #213 · El autodiagnóstico compara el perfil de los clientes sin usar sus respuestas para autorizar acciones. Las reservas compartidas se identifican por el pool y se resuelven por el actor del recibo. Los duplicados se conservan para revisión. Ver docs/ACTUALIZACION-2.63.md.

## JJK5e 2.64 a 2.69 · [#215](https://github.com/crislobos14-art/JJK5e/issues/215)

La ficha consulta los mismos requisitos de efectos y Pachinko que el uso. Las comprobaciones del catálogo se complementan con pruebas de actividad en el simulador. El inventario de escena prevalece sobre la caché para detectar registros perdidos. Los topes físicos se sincronizan en serie por actor. [Guía de pruebas en mesa](../docs/ACTUALIZACION-2.69.md).

## Panel de campaña · [#217](https://github.com/crislobos14-art/JJK5e/issues/217)

Se conserva la entrada gmTable y la mesa rápida en Combate. La vista de campaña lee los documentos del mundo y usa los administradores existentes. EXP modifica la experiencia de D&D 5e y Entrenar usa el refinamiento diario. Se muestran los registros existentes y un historial local acotado. El panel delega las reversiones en los motores de EM, Breakthroughs y actualización de objetos. [Guía](../docs/GM-DASHBOARD.md).
- 2026-12-13 · 2.74.2: con Midi-QOL y sin DJ conectado, las áreas de radio centradas en el lanzador se detienen antes del pago (Midi necesita al DJ para `setupRegion`).

## Áreas instantáneas · [#220](https://github.com/crislobos14-art/JJK5e/issues/220)

El flujo nativo admite la colocación tardía. Con Midi-QOL se conservan las referencias por flujo o tarjeta hasta su resolución. La recuperación de regiones por escena exige la misma tarjeta y actividad. Nunca se eliminan en bloque por nombre o forma. Para restos antiguos, J → Limpiar áreas instantáneas exige selección del GM y una segunda verificación de origen.
- 2026-12-13 · 2.74.3: un uso cuyo resultado crea el cliente del DJ se detiene antes del pago si no hay DJ conectado (`techniqueUseNeedsGM`).
- 2026-12-13 (2.74.4): auditoría general sin hallazgos; se publica solo el registro, sin cambios de comportamiento.
- 2026-12-13 (2.75.0): bus de hooks con prioridad gate para las comprobaciones que cancelan un uso; cola del DJ solo para acciones de reserva (las técnicas del momento siguen bloqueándose); separación de jjk5e.js empezando por declaraciones autocontenidas.
- 2026-12-13 (2.75.1): la cola del DJ se vacía al final del procesado; los errores de un evento del bus se registran todos.

## Calendaria y alcance de las actividades · [#212](https://github.com/crislobos14-art/JJK5e/issues/212)

En 2.75.3 solo el DJ activo repara el calendario al iniciar y únicamente si Tokio ya está configurado y activo. La reparación conserva el reloj, las notas ajenas y los formatos de hora. El alcance se resuelve en un único punto para la ficha y las opciones de Estratega. La modificación temporal se aplica a la copia de lanzamiento. El recorrido de pruebas compara los identificadores de actividad tras generar las variantes. [Comprobaciones](../docs/MESA-REPARTO-212.md).

## Controles y tablas · [#231](https://github.com/crislobos14-art/JJK5e/issues/231)

La oferta de deshacer EM usa la misma validación en ficha, menú, chat y panel del GM. Al confirmar, se conserva el identificador del cambio seleccionado. Las tablas de combate conservan sus controles en una fila. El ajuste de tablas vuelve a observar la raíz de la aplicación después de un cambio de ventana y omite mutaciones ajenas a tablas.
- 2026-12-14 (2.75.5): Prisa usa la posición registrada si el combatiente sale; el daño nativo con claves ajenas a PG no se intercepta; las notas de Calendaria se comparan en ambos formatos de fecha.
- 2026-12-15 (2.75.5): las áreas de técnica se borran a los 5 s (ajustable) salvo concentración, comportamientos de región y regiones propias; la ventaja con Midi 14.7 va en preAttackRollConfig.

- 2026-12-15 (2.75.6) Con Midi activo, la limpieza automática espera al final del flujo. Sin Midi, el GM comprueba de nuevo el origen y la actividad antes de retirar una región. Ambas rutas respetan el ajuste de segundos y el valor cero. Los medidores comparten el reconocimiento de cambios anidados y rutas con puntos.

- 2026-12-15 (2.76.0) Cada cancelación requiere confirmación y coincidencia de tarjeta y actividad. Un origen ausente es un aviso. Solo el DJ activo puede retirar efectos marcados como vencidos tras seleccionarlos y revalidarlos. La recuperación completa incluye actores de escenas inactivas aunque coincida con una revisión periódica.

- 2026-12-15 (2.77.0) Automatización avanzada sobre 2.76.0. Confiscation guarda identificadores de objetos sin borrar inventario. El DJ revisa beneficios pasivos. Las entradas de invocación antiguas o de escenas inaccesibles conservan su estado. La identidad de combate distingue rondas iguales en encuentros distintos.

- 2026-12-15 (2.78.0) Publicación acumulativa con #237 y #239. La recuperación de zonas comprueba la apertura y el efecto activo. Simple Domain distingue tokens de un mismo actor. El historial de errores es local y acotado. El mantenimiento de invocaciones conserva los tokens sin dueño.

- 2026-12-15 (2.78.1) Las fuentes de protección se reúnen exclusivamente durante una consulta síncrona. No se comparten entre tiradas ni fotogramas. La ficha y el rastreador agrupan trabajo visual sin demorar los cambios de reglas. La medición de 100 participantes cuenta recorridos de tokens, no FPS.

- 2026-12-15 (2.79.0) Sealed Ink 2.0 usa tokens `--jjk-si-*` en una hoja propia cargada primero. Las preferencias visuales nuevas son de cliente y se aplican como atributos del `body`; las claves `sheetDesign`, `sheetDesign_*` y `sheetMotion` se conservan. El motivo de bloqueo de una técnica sale de la misma lista ordenada de comprobaciones que decide si se permite. La vista previa de uso es de solo lectura. Los recientes solo cuentan usos que llegaron a ejecutarse y no se borran al restablecer el aspecto.
- 2026-12-16 (2.79.0) La revisión de interfaz se hace con `tools/ui-qa`: el arnés de pruebas empaquetado para Chrome dibuja las superficies reales del módulo. Es local (esbuild, Playwright y Chrome) y no sustituye la prueba en Foundry. En las tablas de contenido, solo la primera columna de tiradas queda en una línea; la de clave corta va en negrita y una columna de prosa se parte normalmente. En español, la abreviatura de energía maldita es EM.
- 2026-12-16 (2.80.0) Revisión de las doce técnicas más difíciles (`docs/DOCE_TECNICAS_V6.md`). En dnd5e, `consumption.scaling.max` es el valor de escalado más alto (1 = coste base): «EM adicional hasta el modificador» se escribe `1 + modificador`, y «EM hasta el modificador» en total se escribe `modificador`. Para «hasta el final de tu siguiente turno» sobre otra criatura se usa `flags.jjk5e.originTurnEnd`, que el módulo expira según el turno del lanzador.
- 2026-12-16 (2.81.1) Cotejo con los manuales (`docs/COTEJO_MANUALES.md`). Los efectos sobre uno mismo que duran «hasta el final de tu siguiente turno» también usan `flags.jjk5e.originTurnEnd`, porque DAE `turnEnd`/`turnEndSource` los termina en el turno en que se aplican. El bestiario de Creeps and Curses, los rasgos de maldición, las herramientas de Modulo y Majestic Pose quedan pendientes de decisión del propietario.
- 2026-12-16 (2.81.2) Ningún efecto, tabla o actor de los compendios usa un icono genérico de `icons/svg/`: un efecto sin icono propio hereda el de su objeto, y las tablas y actores reciben un sello de `tools/item-icons.json`. Lo comprueba `tests/icon-coverage.test.mjs`. Los controles de cabecera de ventana quedan por encima de los bordes de redimensionado.
- 2026-12-16 (2.82.0) Auditoría de técnicas innatas (`docs/AUDITORIA_TECNICAS_INNATAS.md`). La descripción de cada objeto es el texto del manual y sirve de referencia para sus actividades. Un aviso automático de diferencia no es un error hasta comprobar `selfBuffs`, el código de ejecución y el recordatorio por requisito (`modifiersFor`). Los feats de técnica sin estado de automatización quedan pendientes de clasificar.
- 2026-12-16 (2.82.2) Los usos libres de RCT (Understanding y Prodigy: 1 por turno; Mastered: 2) se cuentan en el estado del turno del cliente del jugador y se gastan antes de la acción adicional. En la tarjeta nativa, la activación pasa a `special` con una condición propia, que no cuenta como la acción libre genérica de JJK. RCT Output descuenta la reserva en `postUseActivity`.
- 2026-12-16 (2.83.0) Auditoría de rasgos de clase (`docs/AUDITORIA_CLASES.md`). Las mejoras por nivel de un rasgo se escalan sobre su efecto (`levelTable`, `scaleKey`) y no con objetos separados. Reckless Blows también da ventaja a quien ataca al Juggernaut, en `onPreRollAttack`.
- 2026-12-17 (2.84.0) Clash se resuelve después de aplicar el daño: devuelve los PG evitados y usa el último golpe recordado (30 s, mismo turno) en el cliente que responde las reacciones. El exceso solo vuelve al atacante desde una tirada de ataque, sin parte psíquica y dentro del alcance del arma.
- 2026-12-17 (2.85.0) Puente con BG3 Inspired HUD (`scripts/jjk5e-bg3-bridge.mjs`): solo actúa cuando el adaptador dnd5e del HUD está activo en dnd5e 6 o superior, donde el HUD apaga su propio camino. Lee los flags `bg3-hud-dnd5e.advState`/`advOnce` y marca los filtros con `components.filters.used`. No modifica archivos del HUD.

## Tablas de técnica en 2.86.0

Las tablas de recursos de técnica se construyen en `scripts/jjk-technique-trackers.mjs` y se muestran en el panel JJK o en una ventana emergente. Las probabilidades salen de funciones puras de `jjk5e-technique-passives.mjs`, que usan las mismas tablas que la automatización. Las cargas de Jin se guardan en los usos de Store and Release, porque esos usos son los que gastan las actividades. El uso gratis de Idle Death Gamble se cuenta en los usos del objeto con `freeDomainUses`, igual que Deadly Sentencing. Lo mismo vale para Horizon of Captivating Skhanda (Disaster Tides).

Las tablas por técnica viven en `scripts/jjk-technique-panels.mjs` (`TECHNIQUE_PANELS`), que solo genera HTML: lee flags, efectos y usos y usa las actividades de la propia técnica. Las reglas siguen en `jjk5e.js`. Una técnica nueva con muchas opciones añade ahí su tabla; todas tienen además la guía rápida.

## Tamaño de las tablas en 2.87.0

El tamaño de texto, las secciones plegadas y el tamaño y la posición de cada tipo de ventana de tabla se guardan en el ajuste de cliente oculto `techTrackerView`. No se escriben en el actor, así que cualquier usuario puede cambiarlos sin permisos. El tamaño del texto usa `zoom` y la adaptación al ancho usa consultas de contenedor.

## Tablas de técnica y HUD · revisión de 2.87.0

Las preferencias de tabla incluyen los cambios pendientes durante los 400 ms de espera. Las escrituras se procesan en orden para que mover otra ventana o cambiar el zoom conserve la posición anterior. El puente BG3 reserva la ventaja o desventaja de un uso por actor mientras el HUD borra su estado. Los filtros de JJK siguen disponibles si falta el ámbito de Midi-QOL.

## Feats que dependen del equipo en 2.88.0

Los efectos de feats que dependen de lo que el personaje lleva puesto usan marcas en `flags.jjk5e`: `requiresHeavyArmor`, `requiresNoArmor` (armadura ligera, media o pesada; un escudo no cuenta) y `requiresDualWield` (dos armas cuerpo a cuerpo de una mano equipadas). `syncHeavyArmorEffects` los activa y desactiva al cambiar armaduras o armas y al recalcular el personaje. Los bonificadores de PG de dnd5e no funcionan con un máximo escrito a mano: el módulo avisa en lugar de sobrescribir el máximo.

## Auditoría de combate y ventanas tras 2.88.0

- Defensive usa el efecto transferido del arma y solo crea un efecto en el actor si falta el primero. Las actualizaciones se ordenan por actor. Los cambios de equipo aceptan rutas planas y anidadas.
- Clash devuelve la pérdida que evitó en el golpe original. La lectura de tipos de daño admite listas y conjuntos.
- Cuerpo vuelve a comprobar las curas gratuitas de RCT dentro de la cola de EM. El cliente refleja el uso confirmado por el DJ. Si la curación queda bloqueada, se revierten la reserva de curación y la EM.
- Cada token no vinculado abre su propia tabla. Las preferencias visuales siguen siendo comunes por tipo de tabla.

### Segunda revisión de técnicas, dotes e integraciones

La autoridad de EM registra en la reserva el contador previo de expansiones gratuitas. Solo se descuenta un uso al confirmar el gasto o al resolver una revisión sin reembolso. La marca en el objeto permite repetir la confirmación si falla la escritura del registro. RCT Output verifica la reserva de curación antes de iniciar la operación. Las tarjetas de dotes con coste de EM y el contador de volcanes usan la misma protección frente a eventos repetidos.

Se leen los objetivos de Midi-QOL desde sus documentos cuando estén disponibles. Con Midi desactivado, el HUD ignora los contadores residuales y los efectos de daño nativos respetan la curación y los PG temporales.

### 2.92.0 · Tablas de técnica compactas

Las tablas de técnica siguen este orden: fichas de estado, una línea de estado, botones de uso y tablas de consulta plegadas. El texto largo de reglas va en `info()` (descripción emergente accesible con teclado) o en el `data-tooltip` del botón, no en el cuerpo del panel. Las tablas de consulta usan `<details class="jjk-tt-ref">` con una clave `ref:<técnica>:<título>|<columnas>` (los números del título se normalizan) guardada en `techTrackerView.open`; las claves `ref:` empiezan cerradas. Los botones siguen apuntando a las mismas actividades; no se elimina ninguna acción.

### 2.93.0 · Pulido de las tablas de técnica

Los nombres en español de las actividades de técnica están en `scripts/jjk-technique-names-es.mjs`, indexados por el nombre inglés. Si una actividad cambia de nombre, se muestra en inglés hasta actualizar la lista; `tools/ui-qa/technique-tables.mjs` (en CI) lo detecta. Las vistas previas de fórmulas nunca muestran código: reducen la aritmética y, si falta un dato, lo escriben en palabras. Los puntos de golpe se escriben «PG» en todo el módulo. Las notas de automatización de los objetos siguen en inglés (318 textos); su traducción queda pendiente.

### 2.94.0 · Notas de automatización en español

Las notas de automatización de las técnicas en español están en `scripts/jjk5e-technique-notes.mjs`, indexadas por un hash FNV-1a del texto inglés. Así las copias de un objeto en el mundo (con otro id) encuentran su traducción, y si cambia una nota inglesa se muestra en inglés hasta actualizarla; `tools/ui-qa/technique-tables.mjs` lo detecta en CI. El archivo lleva el prefijo `jjk5e-` porque `scripts/jjk5e.js` lo importa y el arnés de pruebas solo integra módulos con ese prefijo. Las notas de rasgos de clase y de dotes siguen pendientes de traducción.

## Rendimiento e integraciones · 2.95.0 y 2.96.0

Solo se omiten avisos exclusivos de carpeta, orden y metadatos en las fichas Sealed Ink, las ventanas de técnica y el puente BG3. Los campos desconocidos siguen provocando actualización. Las fichas desconectadas liberan también el observador de Hechizos.

La exclusión de consumo se limita a la misma configuración y clave de actividad después de la preparación nativa. Se mantienen los usos independientes y las actividades hijas. Midi comparte solo solicitudes simultáneas del mismo flujo, contexto y tarjeta. El siguiente aviso puede reintentar. Los barridos locales de efectos se serializan y vuelven a consultar la autoridad del GM y la delegación a DAE o Times Up.

## 2.97.0 y 2.98.0 · Auditoría y búsqueda
El auditor trabaja sobre los documentos de juego agregados de data, excluye diarios y complementa los controles de src/packs y de cifras del manual. No deduce reglas nuevas. La búsqueda se construye solo al abrir Buscar y se limita a los objetos del actor. Las notas en español conservan la clave del texto en inglés y el idioma de reserva. CI comprueba que las cifras no cambien.

## 2.99.0 y 3.0.0 · Supervisión y revisión de fichas
Se abre desde el diagnóstico del DJ y se carga bajo demanda. El monitor lee el estado de combate del motor y no reconstruye las reglas. Libera sus hooks al cerrar. Las fichas sintéticas se distinguen por UUID. El análisis de actualización es de solo lectura y solo consulta la API existente. La revisión por actor se delega a updateAutomation con prompt y allowUndo desactivado para que un informe obsoleto nunca abra una reversión. Deshacer permanece en el tablero. No hay conversión masiva de referencias locales ni cambios en las reglas de la mesa.

## 3.0.1 · Reglas y auditoría
Las CD explícitas usan cálculo fijo. La parálisis de Kamutoke usa el motor de margen con CD 22 y diferencia mínima de 12. No enlazar el efecto también al fallo normal. Las dotes homónimas se distinguen por forTechniques, conservando la comparación por nombre para elementos antiguos sin etiqueta. El validador numérico incluye los compendios de objetos y registra las diferencias revisadas con su explicación. No se distribuyen exportaciones externas de los manuales.

## 3.1.0 · Avisos y Deshacer EM
Los avisos de scripts/jjk5e.js se agrupan sombreando «ui» solo en ese archivo (jjkUI en scripts/jjk5e-notify.mjs). Así no cambian las 472 llamadas ni las pruebas que extraen funciones con su propio ui simulado. Los demás scripts siguen con el ui global. Deshacer EM no es una función nueva: se reutilizan undoLastCE y ceUndoAvailable y solo se hace visible en el chat y en la barra de EM. Los usos de técnicas con EM transaccional no tienen deshacer propio; el DJ los corrige desde el diagnóstico. En la guía, guideName solo quita del nombre partes «N EM» cuando la fila tiene etiqueta de coste, y guideAuto no desactiva el botón.

## 3.2.0 · Pantallas de 15" a ultrawide
El ajuste al abrir vive en fluid-windows.mjs y reutiliza clampFrame: solo actúa si la ventana se sale de la pantalla y nunca la agranda. Se aplica a todas las ventanas del módulo, aunque las ventanas fluidas estén desactivadas, porque una ventana fuera de la pantalla no se puede usar. Las fichas Sealed Ink no reciben overflow propio en window-content, porque dnd5e gestiona su desplazamiento interno. Solo se limitan con max-width y max-height al tamaño de la pantalla.

## 3.3.0 · Contraste con los manuales (#98 y #174)
Los manuales se leyeron desde el Drive del usuario y no se copian al repositorio. Los asaltos de Reduced Output se redondean hacia abajo con un mínimo de 1. El manual pide −50 % y un mínimo de 1 asalto, y Foundry trabaja con asaltos enteros. Chaos Amplification ofrece la duración solo en resultados con «X rounds», «1 round» o «1 minute». Las demás duraciones, como «hasta el final de tu próximo turno», quedan para la mesa. Balance y Chaos Control siguen siendo actividades con usos limitados porque el DJ decide el elemento controlado.

## 3.4.0 · Contrato de API con los módulos requeridos
MODULE_API_CONTRACT (jjk5e-compat.mjs) recoge lo que JJK llama de cada módulo requerido y se comprobó contra el código de las versiones del manifiesto. Si se añade una llamada a un módulo externo, también se añade al contrato. La comprobación solo lee el espacio global y no llama a nada. Los campos «verified» del manifiesto no se suben solo por esta comprobación: requieren una prueba en Foundry.

## 3.5.0 · Body Improvements
- V.6 dice que el dado de artes marciales «aumenta 1 dado». Por defecto sube un tamaño (d10, d12, 2d6, 2d8, 2d10, 2d12; después suma dados). El ajuste de mundo bodyMightDie lo cambia a «un dado más».
- Lighting Reflexes pide «Hypersonic Reflexes», que no existe en V.6. Se mantiene Supersonic Reflexes como requisito.
- El dado y el salto se ajustan envolviendo prepareDerivedData, porque dnd5e calcula ambos ahí.
- Las reacciones extra usan flags.midi-qol.actions.reactionsMax (UPGRADE).
- Sight y Light Speed tratan como ataque de oportunidad cualquier ataque de reacción. Light Speed lo bloquea solo durante el turno del objetivo.
- Minor Precognition limpia la ventaja solo si no ser visto es su única fuente.
- Precognition quita cualquier desventaja de iniciativa, porque en 2024 la sorpresa es esa desventaja.
- Godly Might duplica el daño a barreras y marcadores de barrera, las estructuras que el módulo modela.

## 3.6.0 · Auditoría de rasgos inertes
- tools/audit-inert.py define «inerte»: sin cambios en efectos, sin actividad útil, sin avance, sin clave de flags que lea el código y sin código que lo nombre.
  - Una actividad útil tira, aplica efectos, consume, o gasta la acción adicional o la reacción.
  - Todo inerte debe ser manual o parcial con nota, o un encabezado de reglas (ruleHeader) con nota.
  - Un inerte «automated» siempre es un error.
- Las tiradas opcionales de Midi-QOL (optional.NOMBRE.*) se aceptan como «solo Midi» en tests/midi-native.test.mjs, porque Midi-QOL es requerido.
- Interception aplica la reducción desde la tirada de su tarjeta (dnd5e.rollFormulaV2): no se tira dos veces.
- Grappler (dote) da ventaja contra un objetivo agarrado; dnd5e no registra quién agarra a quién.

## 3.7.0 · Auditoría de técnicas, dotes y RCT
- tools/audit-wiring.py --check marca conexiones rotas. Un caso intencional se acepta con flags.jjk5e.wiringOk = [código] y una nota.
- flags.jjk5e.automatedBy = "scripts/archivo" declara que la automatización vive en ese archivo, que debe nombrar el objeto o su técnica.
- Las actividades radiantes de RCT se reconocen con flags.jjk5e.rctOutput, además del id histórico de RCT Output.
- Mortal (Reverse Scale) anula la curación con flags.jjk5e.noHealing en dnd5e.preCalculateDamage.

## 3.8.0 · Auditoría general contra los manuales
- Brutal Blows ajusta flags.dnd5e.meleeCriticalDamageDice en prepareDerivedData, porque dnd5e no resuelve fórmulas en esa bandera numérica. Unparalleled Movement usa @scale.scout.speed-bonus, porque la velocidad sí es un campo de fórmula.
- Gavel Improvements queda parcial: la escalera de tiers del manual (d8<d10<d12<2d8) no incluye el d4 del martillo ligero ni el 2d6 del mazo.
- Cursed Projectiles, Shikigami Specialist y Elemental Adept tienen requisitos cualitativos que el módulo no comprueba.
- La salida radiante de RCT descuenta 10 PG de la reserva por EM para todas las clases. El manual no da otra tasa para la salida ofensiva.


## 2026-12-20 · Revisión de 3.1 a 3.8

- La actividad marcada como rctOutput usa energía positiva, incluso en los dos rasgos de Support Specialist. La marca identifica una actividad concreta, sin extender el beneficio del pacto a las demás (V.6 y Creeps and Curses V.3.1).
- Grappler requiere que el origen del agarre identifique al atacante. Sin origen comprobable, la ventaja se decide en mesa. Great Weapon Fighting requiere un arma a dos manos o versátil empuñada a dos manos (V.6).
- Tunnel Fighter requiere confirmar que el ataque fue de oportunidad. Midi también registra ataques fuera de turno que gastan la reacción. Se comprueba el gasto previo y se descarta la devolución si cambió el turno (V.6).

## 2026-12-20 · 3.12.0 · #286

- Las advertencias de distancia y cantidad de objetivos en la guía son informativas. Se conserva el diálogo nativo para ajustar la selección. Las condiciones de estado se revalidan antes de pagar.
- La reserva de RCT para lesiones se comprueba con su coste de PG real. La previsualización usa el cálculo de energía del módulo.
- Simple Domain absorbe ataques directos contra su propio token. Solo el daño de área se comparte entre objetivos del círculo.
- La matriz de cobertura y los casos pendientes en mesa están en docs/auditoria-3-12.md.

## Seguimiento de 3.12 · #288

- V.6 permite tratar un estado físico por cada 10 PG recuperados mediante RCT. El GM activo selecciona lesiones físicas candidatas tras la curación efectiva. Las extremidades y las lesiones del alma mantienen sus controles propios.
- La reserva compartida de Simple Domain recuerda en el GM qué tokens cubría el círculo al primer impacto de área. La protección de una tarjeta no se traslada a otra.
- Los usos de Mimicry se comprueban en el objeto actual. Solo se permite la forma base. Se comprueban concentración y efectos activos del propio actor procedentes de otra técnica copiada.
- Se vuelven a comprobar nivel, rasgos y mantenimiento de Proyección antes del consumo.

## 3.13.0 · Auditoría de estabilización
- Un rasgo es «automated» solo si su nota no deja una parte a mano. Las correcciones opcionales (Prayer, Marcado), los casos límite (Tough) o lo que solo falta sin Midi-QOL (Irradiated Light) no cuentan.
- En dnd5e 6.1, `consumption.scaling.max` es el valor total (aumento + 1). Virtual Mass llega a 2/3/4 × mod. de EM sin error de uno.
- Skill Theft es manual: la mesa elige y registra los rasgos heredados. Insect Storage es parcial: el panel aplica la invocación y el peso; la mesa comprueba el tamaño del objeto.

## 3.14.0 · Revisión de técnicas
- Un cambio de efecto añadido con `updateSource` en `preCreateActiveEffect` no pasa por la conversión de claves de dnd5e 6 (`modernEffectData` lee los datos de creación). Debe escribirse ya con la clave moderna, como hace Mass Impact con `system.attributes.movement.multiplier`.
- «(GM)», «the GM places/moves/resolves» y «stays manual» en una nota equivalen a una parte manual: el rasgo es parcial.

## 3.15.0 · Auditoría técnica por técnica
- En dnd5e 6.1.2, `DamageData#scaledFormula` solo escala una parte con `scaling.mode` «whole» o «half». Una parte con dados por EM, carga, estrella o distancia debe llevar «whole»; una prueba lo vigila. Mass Disintegration queda sin escalar a propósito.
- `@jjk.rctper` expone los PG que cura 1 EM de RCT, para fórmulas que dependen de ella (Cursed Immutation).
- Robar o copiar rasgos de un bloque de estadísticas (Voracity, Blessing of the Grateful Dead) y elegir el dado del arma son partes manuales: el rasgo es parcial.

### Selector de actividades de técnica (#293)

El panel JJK mantiene los controles de recursos. En la ficha, las tablas se integran en ActivityChoiceDialog de dnd5e. Solo se pueden elegir los ID que ofrece el menú de ese objeto. D&D5e conserva el control de la selección, el gasto y la cancelación.

## 3.20.0 · Auditoría completa
- La comprobación de `scaling.mode` y la de notas «automated» que piden trabajo a mano cubren todos los compendios, equipo incluido.
- Un daño que el manual aplica «al impactar» va en el ataque, no en la salvación del efecto secundario (Hands of Madness).

## 3.22.0 · Pulido y estabilidad
- La release solo se publica si «Validate JJK V6» pasó en el mismo commit; el zip se comprueba contra el manifiesto con `tools/check-package.py`.
- Un rasgo con actividades o efectos sin `automation` cuenta como «pendiente», nunca como automatizado (`tools/coverage-matrix.mjs`).
- El Inspector solo lee: cualquier reparación se hace con las herramientas existentes y con confirmación.
- No se unifican los hooks de chat y combate sin medir su coste en un mundo real.

## 3.24.0 · Auditoría con emulador (#309)
- Los hooks de estado de Midi-QOL (`midi-qol.pre<Estado>`, `midi-qol.post<Estado>`, `targetingComplete`) se esperan y un `false`, también el de una promesa, cancela la transición. Un handler que no pretende cancelar no devuelve nada: `workflow=>{ tarea().catch(...); }`.
- Un objeto que el módulo concede fuera del `AdvancementManager` (sin `advancementOrigin`) no lo retira una bajada de nivel de dnd5e: quien lo concede también lo retira. La reserva de RCT de Support Specialist lleva `flags.jjk5e.autoRCTPool`.
- Los avisos pasan por `t()` con claves en `lang/en.json` y `lang/es.json`; una prueba rechaza `ui.notifications.*("texto fijo")`.
- `tools/emulator` (Node, jsdom) emula Foundry 14, dnd5e 6.1.2 y Midi-QOL 14.7.4 a partir de su código; `node tools/emulator/audit.mjs` recorre todos los compendios, las clases 1 → 20 → 1 y los hooks. No sustituye la prueba en vivo: canvas, macros de Midi y reacciones quedan fuera.

## 3.25.0 · Yenes
- Las cinco monedas de dnd5e representan ¥1, ¥10, ¥100, ¥1.000 y ¥10.000; nunca se reescriben las cantidades guardadas.
- Con Currency Manager (DnD5e) activo, la conversión es suya: JJK5e solo cambia nombres e iconos y ajusta su perfil Custom.
- Los iconos de moneda no usan `<text>`: el «¥» se dibuja con trazos.

## 3.25.0 · Strategist y Heart Catch
- Cuenta como lanzamiento de técnica toda acción o acción adicional, y las reacciones o acciones especiales que cuestan EM. No depende de que el objeto sea `spell` o `feat`. Los añadidos gratuitos, el mantenimiento y los dominios quedan fuera.
- El plan de una modificación se guarda por el objeto temporal del lanzamiento (`creativePlanOf(activity)`), no por la actividad: `item.updateSource` hace que dnd5e cree actividades nuevas.
- Midi-QOL lee el tipo de acción y los componentes antes de `dnd5e.preUseActivity`; alcance y número de objetivos, después. Solo Quickened y Subtle se adelantan, en `midi-qol.preTargeting`.
- Una duración o distancia que el módulo fija en código pasa por `castDuration` o `castFeet`.
- Las Love Hands usan el motor de invocación del módulo (`gmSummon`), con `flags.jjk5e.loveHand` en el actor y `summonedBy` en el token. Sin dado de artes marciales se mantiene el 1d4 anterior.

## 3.25.1 · Técnicas enteras en combate
- `audit.mjs` prueba cada actividad sola; `kits.mjs`, la técnica completa en combate. «Never used» es información, no un fallo: casi siempre falta un estado previo que ese orden no alcanza.
- `flags.jjk5e.selfEffects` sirve también para técnicas con concentración que incluyen a quien las lanza: las copias llevan `selfEffect` y terminan con esa concentración.
- Las variantes por EM de una misma técnica (`CE_VARIANTS`) se sustituyen, no se acumulan.
- El emulador no espera a los hooks `create*`, `updateCombat` ni `updateWorldTime`, igual que Foundry. Esperarlos creaba bloqueos falsos en la cola de dominios.

## 3.25.2 · Contraste con el texto del manual
- Las descripciones de los objetos son paráfrasis. Para auditar una técnica se compara su actividad con V.6, Creeps and Curses o Reversals, no con la descripción. Corrige lo anotado en 2.82.0.
- `system.traits.dr.all` y `system.attributes.movement.all` son válidas en los compendios: `jjkModernChange` las traduce al crear el efecto.
- `flags.jjk5e.versusOrigin` (`disadvantage`, `grantsAdvantage`, `both`) limita un efecto a su portador y a quien lo aplicó. Los flags de ataque de Midi-QOL no tienen ese límite.
- `flags.jjk5e.saveOnDamage` repite la salvación al recibir daño.
- Un OverTime cuya salvación no termina el efecto lleva `saveRemove=false`.

## 3.25.3 · RCT y dotes
- Midi-QOL elige objetivos antes de `dnd5e.preUseActivity` y no mira `range.units: "self"`. Una actividad que afecta a quien la usa necesita `target.affects.type: "self"` en los datos. Si el objetivo depende del momento (RCT), se cambia en `midi-qol.preTargeting`.
- Midi-QOL aplica todos los efectos de una actividad. Cuando la regla dice «elige uno», la actividad se declara en `flags.jjk5e.chooseEffects` (`{ [activityId]: {} }`, o `{ perStep: 1 }` si cada paso de EM añade un efecto).
- RCT ignora como destinatario a un token hostil a quien cura: es el objetivo del ataque que quedó seleccionado.
- `flags.jjk5e.versusOrigin: "others"` da desventaja contra todos menos quien aplicó el efecto. `flags.jjk5e.atHalfHP` activa un efecto pasivo a la mitad de los PG o menos.
- Una fórmula personalizada de daño sustituye la parte completa: dnd5e no suma `bonus`. El modificador va dentro de la fórmula.
- `@attributes.movement.walk` en un cambio de otra velocidad ya incluye los multiplicadores del mismo efecto.

## 3.26.0 · Invocaciones y salvaciones según su causa
- Una criatura del manual lleva `flags.jjk5e.summonActor` y se coloca con una actividad `summon` nativa. Lo que hereda de quien la invoca se calcula en `summonInheritance` (`scripts/jjk5e-summon-engine.mjs`), no en cada técnica.
- Solo se crean bloques que están en los manuales o en el SRD 5.1. Greater Ink Wolf y las criaturas de Disaster Tides sin bloque libre se colocan a mano.
- La ventaja en una salvación que depende de su causa va en `scripts/jjk5e-save-edges.mjs`: `saveEdges` en el objeto de quien salva, `saveVersus` (`origin`, `bearer`, `others`) en un efecto y `saveByLevel` en el objeto que la pide. Si no se conoce la causa, no se aplica nada.
- Las criaturas del mundo tienen su propia versión (ajuste `creatureVersion`, constante `SHIKIGAMI_AUTOMATION`). Súbela al añadir criaturas o corregir sus rasgos. `DATA_VERSION` no se sube para eso: borra y rehace tablas y macros.
- `target.affects.type: "ally"` no filtra objetivos en Midi-QOL. El módulo lo hace en `midi-qol.preTargeting` y corrige también la copia de objetivos que Midi guarda al empezar.
- El nombre de una actividad dice qué hace. El tiempo y el coste van delante porque varias pruebas y la guía buscan por ese prefijo.
- `scripts/jjk5e.js` no se divide de una vez: comparte estado entre secciones y el riesgo no compensa sin pruebas en vivo. La lógica nueva se escribe en módulos aparte.

## 3.27.0 · Dotes y armas con regla clara
- Las reglas nuevas son funciones puras en `scripts/jjk5e-feat-rules.mjs`; `scripts/jjk5e.js` solo las conecta a los hooks.
- Lo que se decide antes de tirar (Elemental Bomb, Condensed Decay, Bulk Buyer, Mounted Combatant) es un efecto con una marca en `flags.jjk5e`. La tirada lo lee y, si era de un uso, lo borra.
- Extreme Inverse se aplica después de la inversión, comparando el daño original con el umbral. El manual no fija el orden.
- Un arma maldita genérica lleva `flags.jjk5e.weaponImbue` y convierte un arma de la ficha al recibirla. Cancelar deja el objeto como estaba.
- El emulador debe llamar a cada hook de tirada con su nombre y con V2, como `BasicRoll` en dnd5e 6.
- Los nombres en español de actividades que no son de técnica van en `scripts/jjk-activity-names-es.mjs`. Una prueba exige que no falte ninguno.
- La división de `scripts/jjk5e.js` espera a la prueba en vivo.

## 3.28.0 · Técnicas, tokens y primera división del script
- Las reglas de las técnicas están en `scripts/jjk5e-technique-rules.mjs` (funciones puras). `scripts/jjk5e.js` las conecta a los hooks.
- Lo que mejora un arma o una armadura concreta es un encantamiento de dnd5e en ese objeto, no un efecto del personaje. Para la CA se usa `system.armor.value`: `magicalBonus` solo cuenta en objetos mágicos sintonizados.
- Voracity copia el objeto con `flags.jjk5e.devouredCopy` y crea un efecto con `flags.jjk5e.devoured`. Borrar el efecto borra la copia. La memoria de Regurgitation guarda las 30 últimas en `devourMemory`.
- Por debajo de nivel 6 el límite de Voracity es el modificador de EM en total; desde nivel 6 se cuentan criaturas (modificador de EM + 2). En ambos casos, por cadáver, el modificador de EM.
- Technique Ignition deja secuelas solo si dura el minuto completo. Si acaba antes por la salvación, no hay secuelas.
- `flags.jjk5e.endsTempHP` borra los puntos de golpe temporales al terminar el efecto. `flags.jjk5e.ceMaxLoss` baja el máximo de EM hasta un descanso largo.
- Los tokens se dibujan en `tools/build-tokens.mjs` y viven en `icons/tokens/`. Son dibujos originales: no se copian diseños del manga ni del anime. Los shikigami con nombre propio usan animales genéricos.
- Los iconos salen de `icons/ICONS.tsv` (archivo, familia y dibujo) con `node tools/build-icons.mjs`; los dibujos están en `tools/icon-art.mjs`. Ya no usan glifos de Font Awesome (sustituye las notas de 2.16 y 2.22.1). `#1` a `#4` o `#s` tras el dibujo muestran el grado. Una prueba exige que cada archivo coincida con la lista.
- `scripts/jjk5e.js` se divide solo por funciones sin estado ni globales de Foundry. El bloque del turno y el de las tablas se quedan: varias pruebas leen su código como texto. El resto espera a la prueba en vivo.

## 3.29.0 · Empujones, repeticiones y terreno difícil
- Las reglas están en `scripts/jjk5e-table-rules.mjs` (puras) y su conexión en `scripts/jjk5e-table-wiring.mjs`, fuera de `jjk5e.js`, que solo le pasa sus ayudas.
- `flags.jjk5e.forcedMove` describe el movimiento por actividad. El cliente que usa la técnica lee quién falló y el DJ activo mueve los tokens, comprobando que la actividad pertenece a quien la pide.
- El daño del choque nunca se aplica solo: lo confirma el DJ con el botón de la tarjeta.
- En cuadrícula, una diagonal cuenta como una casilla.
- Cada criatura guarda su última tirada de ataque, salvación y daño en `flags.jjk5e.lastRolls`, solo si alguien en la escena puede repetir tiradas. La repetición no corrige lo que Midi-QOL ya aplicó: el DJ lo deshace en su tarjeta.
- El terreno difícil de un área es un `behavior` nativo de dnd5e en la actividad. Un área con `behavior` no se borra sola. En un dominio lo añade el módulo según `flags.jjk5e.domainTerrain`.
- Quien ignora su propio terreno lleva un efecto pasivo con el mismo tipo en `movement.ignoredDifficultTerrain`.

## 3.30.0 · Límites por turno, contadores y dotes
- Las reglas están en `scripts/jjk5e-limit-rules.mjs` (puras) y su conexión en `scripts/jjk5e-limit-wiring.mjs`. `jjk5e.js` guarda el objeto `LIMITS` y le pregunta antes de un uso.
- `USE_LIMITS` va por identificador de actividad, no por bandera del objeto: así cubre también los objetos que los personajes ya tenían. El uso se cuenta en `flags.jjk5e.useLimits`, solo en combate. La ronda empieza en el turno del propio personaje.
- Si un rasgo permite repetir tras fallar (You Lost to a Monkey), no se limita.
- Las reacciones extra de un solo rasgo cambian el tipo de activación de la copia que se usa, nunca el del objeto. Se gastan antes que la reacción normal.
- Shears of Three Fates: un 1 natural cuenta como dos fallos, como en cualquier salvación de muerte de 5e.
- Una tanda de Poisoner llena las dosis; el coste de 50 po se descuenta a mano.
- Ryu no tiene bloque de estadísticas en el manual. No se inventa uno.
- `trackerUse` admite `needPerScaling` y `perTarget`. `failBy` admite `level`.
- Los bloques con estado salen de `jjk5e.js` como `connect…(d)`, llamados en el mismo sitio para conservar el orden de los hooks. Las claves de efectos y las reacciones de daño se quedan: diez pruebas usan sus funciones internas.

## 3.31.0 · Reduced Output por origen
- `flags.jjk5e.outputSources.<id>` guarda cada causa; `flags.jjk5e.reducedOutput` es solo el total calculado. Las reglas están en `jjk5e-output-engine.mjs` y la conexión en `jjk5e-output-wiring.mjs`.
- Cada causa tiene su recuperación: minutos sin gastar EM (sobreuso y ajuste manual), fin del burnout, fin del efecto (cubo) o descanso (Soul Punch).
- Los datos antiguos se leen sin inventar fechas: el reloj empieza la primera vez que se ven.
- Un efecto del módulo marcado con `duration.expired` se borra, porque toda la limpieza depende del borrado. Se respeta el modo «suppress» de DAE.
- Plan completo y estado de cada etapa: `docs/roadmap-3.31-3.40.md`.

## 3.32.0 · Una operación, un gasto
- Cada uso con coste deja un registro en `flags.jjk5e.operations` (los ocho últimos), unido al registro de deshacer de EM por su identificador. `jjk5e-operations.mjs` calcula qué devolver; nunca se restaura una copia completa.
- `flags.jjk5e.turnState` comparte el turno entre los clientes que controlan el mismo personaje. Al unir dos versiones gana el mayor gasto.
- Un uso queda reservado desde que se va a pagar hasta que termina. Si el resultado nunca llega, la reserva caduca a los tres segundos y no se devuelve nada.
- Deshacer no borra daño, efectos ni invocaciones: eso lo revisa el DJ.
- `REPLACES_ATTACK` reúne las actividades que ocupan un ataque de la acción de ataque.
- Las líneas de Maximum: Wing King (Rot) no tienen tope de tres, porque el manual permite además cambiar ataques por líneas.

## 3.33.0 · Infinity, Light Constructs y rituales
- `jjk5e-infinity.mjs` quita objetivos del workflow de Midi-QOL; sin Midi-QOL, Infinity se tira a mano como antes.
- La actividad de 1 EM de Infinity es mantenimiento en tu turno y un 6 automático fuera de él: es la misma en el manual y así no hace falta otro botón.
- `jjk5e-feat-wiring.mjs` reúne reglas que solo dependen del resultado de un uso. Se declaran en el objeto por actividad: `hitStep`, `selfSaves`, `maxOutputFail`, `limbFail`, `tempPerFail`, `spendsUse`, `extendEffect`, `weaponStrike`; y en un efecto, `whileEffect` y `drainCE`.
- El ritual nunca doma solo: el módulo informa y el DJ decide.

## 3.34.0 · Bolsas de sangre, Blood Production y Technique Storage
- `flags.jjk5e.bloodBags` guarda cada bolsa. El contador antiguo (`techTrackers.bags.value`) sigue siendo su total, y si alguien lo cambia a mano las bolsas se ajustan.
- La sangre anterior se convierte en una bolsa sin fecha (`at: null`): no se inventa cuándo se llenó.
- Se gasta primero lo que antes se pierde: Blood Production, la bolsa más cercana a caducar y al final la que no tiene fecha.
- El coste se paga entero con sangre o entero con el cuerpo, porque el manual no describe un pago mixto.
- La bolsa se llena después del descanso: los puntos de golpe gastados no vuelven con ese mismo descanso.
- `needsFeature` en un efecto lo aplica solo si quien lo causa tiene ese rasgo.

## 3.35.0 · Dotes con regla clara
- `weaponStrike` cambia la tirada, nunca el objeto: lee el arma equipada en el momento de atacar.
- `quarry` guarda la presa en el personaje (`flags.jjk5e.quarry`) durante un minuto; el crítico y el dado solo valen si es el único objetivo.
- `whileEffect`, `whileCentipede` y `requiresDuel` son pasivos que el módulo enciende y apaga. En un personaje existente hacen falta los objetos actualizados.
- `drainCE` y las penalizaciones de Judgeman las aplica el DJ activo, que comprueba el efecto de quien las pide.
- Siguen a mano las dotes que piden elegir otra dote, crear objetos en semanas de trabajo o decidir en la narración.

## 3.36.0 · Dominios probados de principio a fin y recibo de RCT
- Un combate sin escena hace avanzar los choques de sus combatientes en cualquier escena; con escena, solo los de esa escena, como antes.
- El recibo de RCT lee los puntos de golpe antes y después, así que muestra lo que se curó de verdad y no lo tirado.
- Muerte o inconsciencia del usuario de un dominio: ambiguo en V.6. Botón para el DJ, nunca cierre automático.

## 3.37.0 · movimiento forzado y módulos de movimiento
- En hexágonos el empuje sigue la recta y ajusta la casilla final. En cuadrícula cuadrada se mantienen las ocho direcciones de la 3.29.
- La altura de un token es la elevación más su profundidad, o su tamaño si no tiene profundidad. Dos tokens chocan solo si esas alturas se cruzan.
- `bypass` de Monk's Active Tile Triggers se usa solo al deshacer un movimiento. Nunca en un movimiento nuevo: caer en una trampa por un empuje es una consecuencia válida.

## 3.38.0 · rendimiento y efectos ligeros
- La EM de las estadísticas es el único dato que espera para escribirse. Si el equipo del DJ se cierra, se pierden como mucho 30 segundos de esa cifra. La EM real nunca espera.
- `lightVisuals` es un ajuste del cliente. Las animaciones que lanza otro cliente se siguen viendo.
- Las cifras de `bench.mjs` son simuladas en Node. No se presentan como fotogramas por segundo ni como medidas de un servidor.

## 3.39.0 · panel de combate, vista previa e historial
- La vista previa lee el mismo cálculo que cobra (`activityEnergyProfile`) y la misma comprobación que el botón Usar. No repite fórmulas.
- El botón Terminar solo aparece en beneficios que el propio personaje se puso con un rasgo suyo. No aparece en estados, Burnout, Reduced Output, Zone, votos ni dominios.
- El historial de acciones se lee del chat. No se guarda otra copia en el actor.

## 3.40.0 · inspector del actor, Emulador 2.0 y auditoría final
- El inspector repara solo lo que lleva la marca de JJK5e. Un efecto ajeno o casero nunca aparece como reparable.
- La copia de una reparación se escribe antes de borrar. Si la copia falla, no se borra nada. Se guardan las diez últimas.
- El Emulador 2.0 cubre todos los pares técnica × clase, técnica × nivel y clase × nivel. No cubre todos los tríos.
- `unsetFlag` del entorno de pruebas borra ahora solo la última parte de una clave anidada, como Foundry.

## 3.41.0 · Full audit: texts, windows and tables
- El contenido de un DialogV2 no lleva `<form>`: DialogV2 ya crea uno y el navegador descarta el segundo con sus clases. `audit-universal` lo vigila.
- Todo diálogo del módulo lleva las clases `jjk5e-ui` y `jjk5e-dialog`; `audit-universal` lo vigila.
- En el diagnóstico de integración solo se marca como problema un módulo inactivo que `module.json` exige.
- Los plurales "(s)" y "(es)" los resuelve `countWords` en `t()`. Si el texto lleva un verbo en plural y el número es 1, se deja como está.
- La auditoría de los números de los compendios contra los tres manuales no encontró diferencias. No se cambió ningún dato de los compendios.

## 3.42.0 · Techniques that need a state first
- Un contador del panel que ya existe como usos de un objeto lee y escribe esos usos (`itemUses`). Con `counts: "spent"` muestra los gastados. No se guardan dos copias.
- Las acciones de más de un turno salen de `extraEconomy`. Las que concede un uso (`ACTION_GRANTS`) cuentan solo en ese turno.
- La acción limitada de Flowing Red Scale, Golden Week y Sakuga usa el mismo hueco que la mentalidad Professional: la toma el primer uso que encaje.
- Blind Luck básico suma la competencia (V.6: «You add your proficiency bonus to the rolled amount»). La corrección de la 3.15 era un error.
- Se cambió una prueba: la de Blind Luck de la 3.15 fijaba la fórmula equivocada.

## 3.43.0 · Fate, thread by thread
- Los hilos de Fate viven en `scripts/jjk5e-fate.mjs`. Cada efecto guarda a quién está unido (`fateLink`) y solo cuenta a 30 pies o menos.
- El punto de destino y el bonificador de Destined One a una salvación se declaran antes de tirar. El manual permite hacerlo después de ver la tirada.
- Linked Suffering reparte el daño ya reducido por la resistencia de quien lo recibe. La otra criatura recibe su mitad sin volver a reducirla. Con varios vinculados, esa mitad se divide entre ellos.
- Con Web of Fate, Promised Time, Mirrored y los demás actúan entre todos los vinculados.
- En Road of Karma el golpe garantizado es solo contra el Destined Foe.
- La mesa comprueba el contacto (Touch): el módulo lo recuerda, no lo impide.

## 3.44.0 · Initiative 20 and other rules the table had to remember
- `domainPulse`, `domainTurn` y las opciones nuevas de `damageReaction` se declaran en los datos. El código está en `scripts/jjk5e-advanced.mjs`.
- La iniciativa 20 ofrece una tarjeta, no actúa sola: el lanzador puede tener que elegir.
- Las protecciones contra el golpe garantizado valen también para lo que un dominio exige al empezar o terminar un turno.
- Un arma de Construct queda en la ficha como objeto normal. Solo se borra la hecha en Threefold Affliction, por su marca y nunca por su nombre.
- "Cannot miss" de Threefold Affliction no es golpe garantizado: las protecciones de dominio no lo evitan.

## 3.45.0 · Twenty-eight more techniques and feats work by themselves
- `nextD20`, `nextDamage`, `refined`, `veil`, `weaponDamage` y `hitDieCE` se declaran en los datos. El código está en `scripts/jjk5e-extras.mjs`.
- Luck of the Draw: se tira primero y se exigen 20 EM en la reserva, porque la actividad cobra 20 y luego se ajusta. Lo que falta o sobra se paga cuando el dominio se abre.
- Destructive Release: el −3 a las salvaciones se escribe como +3 a la CD de ese uso. El resultado es el mismo.
- Cursed Wave conserva su fórmula escrita si no hay un arma equipada.
- Inauspicious Beast Banishment solo borra fichas con marca de invocación de ese actor, nunca por nombre.
- Extreme Opposites sigue en manos del DJ: el manual no dice en qué orden se combina con Inverse.

## 3.46.0 · Ten Shadows, Vengeful Spirit, Limitless, Dark and Light and Uzumaki
- Un módulo por sistema: `jjk5e-shadows`, `jjk5e-vengeful`, `jjk5e-uzumaki` y `jjk5e-space-light`. Las invocaciones siguen en `jjk5e-summon-engine`; no hay un segundo motor.
- `summonLink` es el único lugar que dice a quién pertenece una criatura creada por cualquier técnica. El diagnóstico lo usa.
- Totality: "they gain a bonus" no resta. Lo confirma la Divine Dog Totality del manual, que conserva CAR 6. Cambió la prueba `summon-engine-2-22`.
- Chimera: PG y velocidades suman, la puntuación más alta suma los modificadores de las otras, y el coste es el mayor más la mitad de cada otro. Coincide con Chimera Agito del manual.
- La Totality terminada es un rasgo propio, sin origen en el compendio: "Actualizar automatizaciones" no la toca.
- Domain Amplification: "you can not use your Innate Technique unless you dismiss" también apaga Infinity.
- Light Speed: si el final de la línea está ocupado o fuera de la escena, la ficha para en el último espacio libre anterior. Es una decisión de colocación, no una regla.
- Dark of Dawn acaba con áreas del conjuro Darkness o marcadas con `magicDarkness`. No adivina otras oscuridades.
- Un reembolso devuelve solo lo que el módulo cobró, con descuentos y con EM a mano.

## 3.47.0 · Puppets, clones, claws, seances and 35 traits that act by themselves
- Módulos nuevos: `jjk5e-minions`, `jjk5e-damage-rules`, `jjk5e-seance` y `jjk5e-outcomes`. Las invocaciones siguen en `jjk5e-summon-engine`.
- Flanquear: el clon y tú en lados o esquinas opuestas del objetivo. El manual no lo define; es la regla de dnd5e.
- Dense Antigravity Shield tira la reducción una vez, al levantar el escudo.
- Shatter y las demás tiradas de extremidad anuncian la extremidad. El DJ aplica la pérdida.
- Seance: los rasgos del muerto entran como copias marcadas con el efecto y se van con él. El módulo pide la CD solo si el muerto no está en la escena.
- Seance: con Cling to Life, el máximo de PG vuelve de 15 en 15 por descanso largo, aunque dnd5e lo devuelva entero.
- Blackened Blood: el tope de 3 cuenta los niveles que la criatura aún conserva. Si se recupera, puede volver a sumar.
- Crippling Neurotoxin sustituye al veneno normal. Un éxito o fallo automático sin número no tiene margen.
- Unstoppable Legion pierde su actividad de daño por flanqueo: ahora se suma sola. Cambió la prueba `emulator-3-25-3`.
- Fuera por ambiguas o narrativas: Antithesis, Inverted Field, Extreme Opposites, el multiplicador de Overclock y los cambios de cuerpo.

## 3.48.0 · Grapples that are rolled, a centipede that shares the damage and 23 traits that act by themselves
- Módulos nuevos: `jjk5e-contests`, `jjk5e-mastery`, `jjk5e-centipede` y `jjk5e-finishers`.
- Agarrar y empujar: el manual habla de pruebas de agarre y usa las reglas de dnd5e. Atletismo contra Atletismo o Acrobacias, un tamaño mayor como máximo, y el empate deja todo igual.
- Cursed Centipede: 10 + 3 × nivel PG también como sudario. Los guarda al cambiar de forma y los olvida al morir o tras un descanso largo.
- Fire of the Heart no recupera la Ignition anterior al cerrar: Technique Burnout apaga todas las formas activas.
- Riders elementales: ignorar resistencia vale para el daño de quien los puso, no para el de todos. El manual no lo aclara.
- Cursed Imbuement: solo pide la prueba si el ataque usó el modificador de EM. Con Curse Enhanced Body, los golpes sin armas no la piden.
- Piercing Burst solo cuenta enemigos: "you can also target" deja elegir, y nadie elige a un aliado.
- Malevolent Cursed Energy: la inmunidad se mide con el reloj del mundo.
- Body Clone pasa a automático sin código nuevo: se revisó su texto y todo estaba ya aplicado.
- Ventanas de elección: las nuevas se abren con `askInk` (`scripts/jjk5e-ink-forms.mjs`). Muestran coste o lo que falta antes de pagar, y el botón principal espera mientras algo falte. La ventana de agarre enseña solo el bonificador propio; el del rival es cosa del DJ. `jjk-ink-table` ya era la clase de las tablas del manual: no reutilizarla.

## 3.49.0 · Attacks through the shadow, reversals that ask, and what keeps you standing at 0 hit points
- Módulos nuevos: `jjk5e-shade`, `jjk5e-gravity`, `jjk5e-reversals`, `jjk5e-followups`, `jjk5e-inversion` y `jjk5e-grit`.
- Reglas abiertas de Inverse (Extreme Opposites, Inverted Field): dos ajustes de mundo. Por defecto decide el DJ y el módulo no cambia nada.
- Maximum: Antithesis: «within» se lee como haber alcanzado el umbral.
- Shadow Strike: quien no conoce la técnica solo la descubre si la tirada queda por debajo de su Percepción pasiva.
- Altura: se mide desde el suelo de quien lanza. Techos y objetos sueltos quedan para el DJ.
- Lifeblood: una salvación por criatura tocada.
- Barrier Technique: el manual no le da CA. Toma la CD de EM, la única CA que el manual da a una barrera básica (Curtain), y el DJ puede cambiarla.
- Permanent Techniques solo afecta a Curtain y Barrier Technique. Glass Box y Dark Cube son de otras técnicas y siguen caducando.
- God of War: solo cuenta como no mágico lo que hace un arma sin la propiedad mágica. Para las demás fuentes decide el DJ.
- Quedarse a 1 PG: una sola ventana para todos los rasgos. Squall exige la tormenta activa.
- Coup de Grace: el módulo respeta la regla opcional Additional Actions.
- Ember Insects sigue parcial: el manual no trae estadísticas del enjambre.
- Rumination, Theia Mania y Stillbirth Colony pasan a automático sin código nuevo: se revisó su texto y todo estaba ya aplicado.
- Emulador: escala las fórmulas propias, tira `(2+3)d8`, guarda la escala en la tarjeta, usa solo `system.changes` y parte del máximo efectivo de PG, como dnd5e 6.1.2.
- Pruebas cambiadas porque cambió el comportamiento: Glass Weakening y Parfait Singulier ya no tienen botón propio, Light Ridge tiene un segundo efecto, Focus deja el bono general de cuerpo a cuerpo y Lock In tira la salvación real.

## 3.50.0 · Cursed tools that act by themselves, vibes, explosions and collisions
- Módulos nuevos: `jjk5e-gear` (herramientas y objetos) y `jjk5e-encore` (lo que sigue a la primera tirada).
- Armaduras malditas: la elegida recibe los efectos y las actividades, y el objeto original desaparece. dnd5e apaga los efectos cuando no se lleva puesta.
- Sky Destruction: «depending on the size and quantity of creatures it hits» se lee como el tamaño de cada criatura con la que choca. Todas las del área chocan entre sí. Una sola no recibe daño.
- Cursed Battery: «cannot be regained until you finish a long rest» se lee tal cual. La EM guardada vuelve al terminar ese descanso.
- Poison Jar: las fichas selladas se ocultan. El módulo no borra ninguna.
- Basic Cursed Tool Knife: solo corta Curtains. El manual habla de barreras «similarly weak» sin decir cuáles.
- Honorable Death usa la regla Cursed Upon Death, que el DJ confirma en su ventana.
- Black Rope: el manual no dice cuánto dura la carga. Dura hasta tu próximo turno.
- Living Bomb: la explosión alcanza a todos, también a quien la usa. La ventana deja quitar criaturas.
- `askInk` acepta `risky`: Enter cancela en lo que no se puede deshacer.
- Siguen parciales: Inverted Spear of Heaven (el manual no dice qué rasgos apaga), Hand Sword, Nyoi Staff, Cursed Lantern, Cursewrought Weapon con munición.

## 3.51.0 · Every innate technique and its reversal, read again against the manual
- Módulos nuevos: `jjk5e-standing` (lo que hace un dominio mientras está abierto; datos en `flags.jjk5e.domainRules`) y `jjk5e-details` (letra pequeña: auras, marcas en dos pasos, EM temporal, pruebas para soltarse).
- Un efecto de dominio lleva `standing { by, opening, id }`. El DJ lo pone al abrir o al entrar y lo quita al salir, al cerrar o con una protección contra dominios.
- «All creatures within your domain» se aplica a los demás, no a quien lo abre, salvo que el texto lo incluya.
- Lunar Palace: moverse cuenta una vez por turno; acción, acción adicional y reacción, una vez cada una.
- Of Primordial World: quien sube más de 10 pies recibe el daño y baja al suelo. El manual dice que es aplastado.
- Heaven's Gate: el daño de caída máximo es 20d6, 120.
- Ceremonial Sea of Light: «half of the damage» es la mitad de la tirada, una vez, no por criatura.
- EM temporal: sube el máximo mientras dura y se gasta antes que la propia. El manual no lo detalla. `ceTemp` guarda cuánto se prestó.
- Hallowed Zone y Ritual Dance: quien crea la zona no recibe EM temporal («doesn't affect yourself»).
- Fa Jin y Offensive Tactics: «an additional damage die» es un dado igual al del ataque.
- Predictable Strikes: el crítico se aplica al primer acierto válido del turno. Sustituye al bono opcional de Midi-QOL, que servía para cualquier arma.
- Enlarged Gavel: el manual solo da la escala d8, d10, d12, 2d8. El martillo ligero y el mazo siguen como decisión del DJ.
- Un personaje que ya existe conserva las actividades retiradas hasta que se actualiza: Encased (Extreme Cold), Regain control (Comedy), Turn Warstaff hit into a critical, Domain active (varios dominios).
- `resolveOverTimeDC` parte de lo que el efecto tiene en ese momento, no de los datos de creación: así no se pierde lo que añadió otro hook.
- Un mapa de posiciones de fichas se guarda solo en clientes DJ: `preUpdateToken` no llega a los demás.
- Siguen parciales o del DJ: Ryu sin ficha, efectos y extremidad atascada de Sky Shape, orden de las estrellas de Love Rendezvous, Extreme Opposites, transformación de Body of the Devourer, Rule of Three, Transmute Self en el dominio de Cursed Transmutation, si un ataque encaja en la broma de Stand Up Comedy.
- Pruebas adaptadas porque cambia el comportamiento, con una comprobación equivalente: `audit-global-2`, `audit-wiring-3-7`, `auditoria-tecnicas-3-14`, `emulator-3-25-2`, `emulator-3-46`, `emulator-3-47`, `overhaul-comedian`, `spellbook-components`.

## 3.51.1 · Bugs found by going over the whole module again
- `turnStep(combat)` en `jjk5e-base.mjs` decide si un cambio de `updateCombat` empieza o acaba un turno. Todo código nuevo que actúe al empezar o acabar un turno debe usarlo. Volver atrás, empezar el combate o reordenar la iniciativa no acaban ni empiezan turnos.
- `scripts/jjk5e-retired.mjs` guarda los ids que las versiones publicadas tenían y ya no existen. Si una versión retira una actividad o un efecto, ejecuta `node tools/retired-ids.mjs` antes de publicarla. Sin eso, el actualizador cree que lo añadió la mesa y se salta el objeto.
- Al actualizar se conserva el estado de mesa de cada objeto (`KEEP_JJK`). Una marca nueva que guarde estado en un objeto debe añadirse ahí.
- Un objeto imbuido, transformado o construido (`TRANSFORMED`) no se actualiza hasta que vuelve a ser el original.
- El emulador lanza `updateCombat` al empezar el combate, como Foundry. Por eso Seance cuenta también el primer turno en su prueba.

## 3.52.0 · Undo a whole use, and a lighter sheet
- **Deshacer un uso** (`jjk5e-rewind.mjs`): el DJ activo guarda los 12 últimos usos en `sessionStorage`. Un cambio pertenece a un uso si algo lo nombra: la tarjeta del daño, o el objeto de origen de un efecto, una invocación o un área. Lo demás se enseña sin marcar. No se adivina.
- Una actividad que otra lanza sola (menos de 1 segundo, misma criatura) es el mismo uso. Lo que el módulo cobra o gasta en los 3 segundos siguientes a la tarjeta también.
- Prueba masiva en el emulador: 824 usos de las 81 técnicas, deshechos marcando todo. 813 vuelven al estado exacto. De los otros, 9 son del emulador, que recorta los PG al bajar el máximo y dnd5e no; Trial cierra el dominio y no lo reabre; Flower Field deja la EM que dio.
- El cliente que cambia los PG anota en las opciones de la actualización (`options.jjkHP`) los PG de antes y la tarjeta. El DJ lo lee en `updateActor`.
- Los PG vuelven por diferencia, no por copia. Las actualizaciones de deshacer llevan `jjkRewind` y `midiUndo`, para que ningún hook las tome por curación.
- `operations` guarda también los usos sin coste, con la clave `card:<id>`.
- Cerrar un dominio al deshacer escribe antes `lastDomainBurnout`: así no hay Technique Burnout ni tarjeta de condena.
- La ficha se comprobó con las plantillas y los estilos reales de dnd5e 6.1.2 en Chrome, sin Foundry.
- **División de `jjk5e.js`**: Eduardo la pidió ahora. Sustituye la nota que la dejaba para después de la prueba en vivo. Solo se movió texto: funciones y constantes que no dependen de una variable que cambie. Los hooks y los ajustes siguen en `jjk5e.js`, en el mismo orden.
- Cada parte pide lo que usa en `let …` y `linkX(d)`. `jjk5e.js` lo entrega al final. No se puede entregar una variable que se reasigne después: quedaría una copia vieja. Una prueba lo comprueba.
- Una parte nueva se añade a la lista de `tests/harness/foundry-mock.mjs`. Las pruebas que leen el código como texto usan `mainSource()` de `tests/harness/source.mjs`.
- Pruebas adaptadas: 14 leen el código con `mainSource()`; `release-184-hardening` corta en otra marca; `complex-techniques-lot-2` mira solo su marca, porque ahora toda tarjeta lleva `flags.jjk5e.use`.
- Issues abiertos revisados: el código de los diez está en `main`. Todos esperan la prueba en Foundry, así que ninguno se cierra.

## 3.52.1 · Tables that fit every window, and a more exact undo
- En las vistas "amplia" y "compacta" las tablas no pasan a tarjetas: por debajo de 640 px se desplazan dentro de `.jjk-table-wrap`. Una tabla nunca debe ensanchar su ventana.
- `tools/ui-qa/resize.mjs` cambia de tamaño cada ventana abierta. Ejecútalo en las cinco vistas al tocar estilos de tablas o ventanas.
- Todo `DialogV2` del módulo lleva la clase `jjk5e-ui` y `resizable: true`; lo comprueba `tests/adaptive-tables.test.mjs`.
- Un efecto que el módulo crea sin `origin` puede guardar en `flags.jjk5e.cause` el uuid del objeto que lo causó. Solo lo lee el deshacer.
- Límites conocidos del deshacer: no reabre un dominio que se cerró por su propio veredicto (Deadly Sentencing), no quita la EM temporal que da el dominio al empezar el turno (Disaster Verdure) y, si dos usos de Get Crushed suman en un mismo efecto, deshacer el segundo no baja la suma.

## 3.52.2 · Undo now covers closed domains, lent energy and added losses
- `reopenDomain` en `jjk5e-domain-lifecycle.mjs` repone un dominio con su estado y su efecto (mismo id). Repone primero `domainState`, para que el efecto no cuente como otra apertura ni ofrezca reacciones. Borra `lastDomainBurnout`, para que el siguiente cierre vuelva a dejar Technique Burnout.
- Si el dominio estaba en un choque, el choque se decide de nuevo al reabrir.
- Quien cierre un dominio como parte de un uso llama antes a `Hooks.callAll("jjk5e.domainEndsBy", actor, item)`. Así el deshacer lo marca; sin eso, lo ofrece sin marcar.
- Las pérdidas de PG máximos que suman varios usos en un efecto (`crushTotal`, `soulDamage`, `soulLastingDamage`) se deshacen por cantidad y no borrando el efecto. Guardan en `cause` el objeto que las causó.
- La EM que presta un dominio (`ceTemp`, claves `domain_`) avisa con `jjk5e.ceLent` y `jjk5e.ceLentEnds`.
- Quedan resueltos los tres límites del deshacer anotados en la 3.52.1.
- El emulador vuelve a preparar al actor cuando cambia uno de sus efectos, como Foundry. Eso destapó que Sfumato contaba dos veces la velocidad perdida. En dnd5e 6 la velocidad de origen está en `movement.speeds`: `_source…movement.walk` no existe.

## 3.52.3 · Undoing a domain leaves nothing behind
- `takeBackOpening` en `jjk5e-domain-lifecycle.mjs` cierra un dominio como si nunca se hubiera abierto. Marcar `lastDomainBurnout` antes de cerrar no sirve: `onDeleteEffect` sale antes de limpiar y el dominio queda abierto en la escena.
- `clashPeers(state)` guarda cómo estaban los rivales de un choque. `reopenDomain` lo usa para seguir el choque y `takeBackSuperiority` devuelve lo que ganó el rival.
- Una prueba que deshace un dominio debe mirar `domainState` y las regiones de la escena, no solo los efectos.
- `tools/emulator/kits.mjs` prueba en un combate propio lo que el orden normal no alcanza (`SCENES` y `STATES`). Una técnica nueva que pida un estado concreto se añade a `STATES`. `WHY=1` muestra cada intento.
- El emulador pone una criatura sencilla en lugar de las de `dnd5e.monsters`, y `Hooks.once` y `Hooks.off` funcionan como en Foundry.
- La prueba de Chrome espera 60 s y arranca Chrome otra vez solo si se agota ese tiempo. Lo que comprueba no cambia.

## 3.52.4 · Undo gives back counters, inspiration and once-per-turn abilities
- El deshacer compara `flags.jjk5e` del usuario y de sus objetivos entre la tarjeta y cada cambio, y lo devuelve con `takenBack` (tres versiones: antes, después y ahora). Una marca que no deba volver se añade a `REWIND_LEAVES` en `jjk5e-rewind.mjs`.
- Lo que un objeto guarda en `flags.jjk5e` vuelve igual. `LEFT_ON_ITEM` tiene las excepciones.
- El deshacer borra efectos con `{ jjkRewind: true }`. Un gancho de `deleteActiveEffect` que cree una consecuencia (letargo, vuelta como espíritu maldito) debe salir si lo recibe.
- "Una vez por turno" se guarda en el actor y no en un `WeakMap`: así lo ven el deshacer y una recarga de la página.
- `Hooks.callAll("jjk5e.ceUndone", actor, id, jobs)`: quien necesite esperar pasa una lista y recibe en ella el trabajo.

## 3.53.0 · Results that change after the roll, reactions on time and 30 more traits automated
- Un resultado nuevo pasa por `settle` (`jjk5e-corrections.mjs`): devuelve lo aplicado con las filas del deshacer y ofrece lo nuevo con una tarjeta. Las repeticiones no corrigen PG por su cuenta.
- Una reacción que sube la CA y debe contar contra el ataque que responde declara `turnsMiss` en el objeto. No hace falta código.
- Las tarjetas de oportunidad (`jjk5e-openings.mjs`) solo salen por movimiento propio: el movimiento forzado lleva `jjk5eForcedMove` y no abre ninguna.
- El control de uso (`use gate`) sigue siendo el primer gancho de `dnd5e.preUseActivity`. Llama a `QUICKEN.ease` al final, después de sus rechazos y antes de cobrar el turno.
- Con Midi los efectos llegan después de `postUseActivity`. "Solo queda el último circuito" se resuelve en `createActiveEffect`.
- Perfect Form (Stirring y Awakened) y Demigod's Figure quedan como parciales: el manual no dice qué limitación del canto se ignora, y la comida, el agua y el aire no se registran en la mesa virtual. Perfected Bond sigue manual: solo da un permiso.
- Shoal es parcial porque el manual no da perfil a sus criaturas. No se inventa ninguno.

## 3.54.0 · Combat stability: undoing in any order, buttons that work once and no leftovers
- El deshacer guarda en `log` cada cambio de PG mientras haya usos que deshacer. `hpReplay` repite los cambios posteriores sobre el nuevo estado. Un cambio de PG hecho por el deshacer lleva `jjkRewind` y no entra en el registro.
- `apply` devuelve cada parte por separado y la borra del registro en cuanto vuelve. Lo que falla se queda, y el DJ puede reintentarlo.
- Un botón de chat que cambia PG, efectos o recursos pasa por `CARDS.once(message, clave, actor, fn)`. El DJ activo decide quién llega primero.
- `jjk5e.ceUndone` recibe un cuarto dato, `amount`, cuando la EM se deshizo con su propio botón.
- Se limpia sola la zona de un dominio cuyo lanzador se borró. Los tokens de invocaciones sin dueño solo se listan: borrarlos es decisión del DJ.
- `tools/emulator/transactions.mjs` y `tools/emulator/undo.mjs` prueban el compendio entero. Ejecútalos al tocar costes, reacciones o el deshacer.

## 3.55.0 · Innate techniques: places on the map, areas that stay, Ten Shadows and Limitless complete
- `PLACES.pick(token, { feet, test })` es la única forma de elegir un lugar en el mapa. En pruebas se sustituye con `api.places.hands.pick`.
- Una actividad que mueve a alguien declara `flags.jjk5e.goes`; una zona que hace daño, `zones`; una oferta al empezar el turno, `turnAsk`; una que sigue a otra, `afterUse` o `thenOffer`.
- Las zonas las resuelve solo el DJ activo. Una criatura sufre cada zona una vez por turno, salvo las de camino (`path`), que cuentan casillas.
- El arma que rompe Dark Vortex no se borra: queda renombrada, desequipada y con `flags.jjk5e.broken`. El DJ puede arreglarla.
- Soul Swap y Possession no copian hojas. Cambian las puntuaciones con un efecto y los permisos de la hoja, y los devuelven al borrarse el efecto.
- Los conjuros que enseña una dote usan `method: "technique"`: sin espacios y con `ceCosts` igual a su nivel.
- Clasificación: `assisted` cuando el módulo hace todas las cuentas y solo queda una decisión de la mesa; `partial` cuando queda una operación mecánica.
- Las criaturas de un perfil se buscan con `summonDoc`: por su UUID y, si no existe en el mundo, por su nombre en los compendios.

## 3.56.0 · Feats: requirements, repetitions, tables of choices and feats that did nothing
- `flags.jjk5e.repeat` dice si una dote se repite: `{}`, `{ every }`, `{ max }` o `{ step }`. Va siempre con `system.prerequisites.repeatable`. Lo comprueba una prueba contra el texto.
- Lo que da una dote lleva `fromFeat` con el id de la dote. Al quitarla, se va con ella. La RCT de un pacto se queda si el personaje ya la tenía por un Breakthrough o por Support Specialist.
- Las elecciones de una tabla se guardan en `chosen` y se convierten en un solo efecto de la dote. No se escribe ninguna puntuación en la ficha.
- `capAt { n, max }` en un efecto: un aumento que no pasa de ese máximo. Se recalcula al cambiar la puntuación.
- La excepción del DJ no cambia nada más: la dote entra, y sus usos, costes y límites siguen igual.
- Orden de los costes: primero lo que cambia el coste base, después las restas (Domain Refinement, Awakened Understanding, Pachinko Manifest), después las mitades redondeadas hacia arriba, y al final Circuit. Cada paso tiene su mínimo de 1. El manual no fija el orden.
- Una dote solo se marca automática si alguna parte del módulo la nombra, usa su id o lee una de sus marcas.

## 3.57.0 · Reactions: offered at their moment, in one place, and applied to what called them
- `scripts/jjk5e-moments-data.mjs` es la única lista de momentos. La clave es el id de la actividad, así que vale para las copias que ya están en las fichas. Una prueba exige una fila o un motivo para cada reacción.
- El DJ activo decide a quién se ofrece algo: es el único cliente que puede leer a todas las criaturas. Sin DJ, lo hace el cliente que tiró, solo con lo suyo.
- Sin temporizador. Una oferta vale hasta el siguiente turno de su dueño. Las curaciones y Clash siguen valiendo solo durante el turno del golpe, como antes.
- El módulo no fija un orden entre reacciones. Cada una se comprueba otra vez al pulsarla, contra lo que haya en ese momento.
- Cuando la tirada ya está hecha, se resuelve como si la reacción hubiera llegado a tiempo: desventaja tira el segundo d20, la CA se compara otra vez y el daño vuelve. Lo que el manual obliga a elegir antes de tirar (Future and Past, Butterfly Effect) no se acepta tarde.
- Las reacciones que cambian la tirada de otro se ofrecen cuando pueden servir: contra un acierto de un enemigo o un fallo propio o de un aliado. Desde la ficha se pueden usar siempre.
- Harden, Reiki, Maculation, Antigravity Shield y Weave no nombran su momento en el manual. Se ofrecen cuando atacan a su dueño, porque dan CA o desventaja. Usarlas en otro momento sigue siendo posible.
- Una reacción con `damageReaction.free` no gasta la reacción. Solo se pone cuando el texto dice «puedes gastar» y no «como reacción».
- `Hooks.callAll("jjk5e.moment", …)` avisa a las macros de cada momento, con uuids y sin números de la ficha.
- Un rasgo no es automático porque su botón gaste energía. Si el botón no hace otra cosa que la regla pida, es parcial o asistido y su nota dice qué queda. `scripts/jjk5e-payoffs.mjs` reúne los que ahora sí actúan.
- «−2 a la salvación por cada grado» (Riches to Rags) se aplica como +2 a la CD contra esa criatura. El resultado es el mismo.
- Una herramienta sellada pierde bono, efectos y poderes, pero sigue siendo un arma o una armadura corriente. El manual no dice que desaparezca. Una destruida se queda en la ficha con cantidad 0: nadie pierde un objeto por un botón.
- Chanting: la EM se cobra al usar la técnica. Si antes se rompe la concentración, se cobra entonces. Es el mismo gasto que dice el manual y no exige devolver nada.
- Joint Bankruptcy: el manual no dice cuántas tiradas hace cada criatura ni cuándo. Las tiradas quedan en la mesa y el módulo aplica el resultado.
- Los datos que viajan en el uso de una actividad no llevan UUID como clave: Foundry parte las claves con puntos.
- `jjkCause` y `jjkWas` en una operación sobre un objeto dicen qué uso la causó y qué había antes. Con eso, deshacer el uso lo devuelve.

## 3.57.1 · Damage rules with Midi-QOL
- Midi-QOL calcula el daño en el cliente que ataca, con `midi.itemCardUuid` y sin `originatingMessage`. El cliente del DJ lo aplica sin volver a calcular. `nameDamageCard` (jjk5e.js) pone el mensaje en las opciones, no enumerable, antes que cualquier otra regla del módulo.
- Lo que una regla de `dnd5e.preCalculateDamage` o `dnd5e.calculateDamage` deje para `dnd5e.applyDamage` va en una clave propia de `options`, en filas con `of: actor.uuid`. Un `WeakMap` por opciones o un `Map` del módulo no llega al otro cliente.
- Quien cambie los valores en `dnd5e.calculateDamage` tiene que cambiar también `damages.amount`: dnd5e aplica esa suma.
- La tarjeta de Midi guarda todas las tiradas del uso. Para leer dados de daño hay que filtrar por el tipo de la tirada.
- El emulador imita ese reparto. Una prueba que necesite recalcular al aplicar está mal planteada.

## 3.57.2 · RCT, injuries and caught errors
- Todo tratamiento (PG, extremidad, Soul Damage) es un uso de RCT. `rctHow` es la única que decide qué acción toma: `none`, `free`, `bonus`, `reaction` o `null`. El cliente manda lo que vio y el DJ lo comprueba otra vez dentro de la cola del actor.
- `flags.jjk5e.limbCauses` guarda la causa por extremidad, aparte de `limbs`, que no cambia de formato. Sin causa anotada no se bloquea ni se decide: se pregunta al DJ.
- Una extremidad arrancada por Soul Damage no se regenera nunca. Soul Awareness 6 solo devuelve PG máximos.
- `rctReach` tiene tres respuestas. «unknown» no cura: pregunta al DJ.
- El bus de hooks no pasa a las reglas un uso cuya actividad no tiene id, salvo a quien pide `anyUse`.
- Las pruebas vigilan lo que el módulo captura y escribe en la consola. Un fallo provocado se declara con `expectErrors` o `{ expect }`.

## 3.58.0 · Effects that renew, openings and live tests
- Un segundo uso del mismo rasgo renueva su efecto. dnd5e lo hace solo; DAE no, salvo que el efecto traiga `flags.dae.stackable`. `scripts/jjk5e-renew.mjs` actualiza el que hay y cancela la creación, solo si los dos contarían dos veces. No se borra nada: borrar el anterior disparaba las reglas que esperan su final (Prime Time, Overclock, herramientas selladas, sombras).
- Se compara por el nombre del efecto y por quién lo aplicó, no por la actividad: dos actividades del mismo rasgo dan el mismo efecto.
- Lo que el manual acumula va en `ADDS_UP`, con la frase que lo dice. Un efecto que lleva su propia cuenta en `flags.jjk5e` (Fate, aplastado, agotamiento temporal…) no se toca.
- La actualización lleva `{ jjkRenewed }`. El deshacer anota ahí qué usos comparten un efecto, y solo lo borra con el último.
- Su hook va el último de `preCreateActiveEffect`, porque los que ponen los números del lanzador se registran al estar listo el juego.
- Un uso de RCT tiene su propio registro (`operations`). `REWIND.apart(actor, fn)` impide que además se anote en la tarjeta anterior.
- Lo que da una apertura (`SWING`) dura un uso de esa arma.
- Los personajes de `tests/harness/heroes.mjs` solo existen en las pruebas. El módulo no los nombra.
- La autoprueba dice qué había en el mundo. Un resultado correcto no dice nada de lo que no aparece en esa línea.

## 3.59.0 · Things on the map and uses that only left a mark
- Un objeto con CA y PG es una ficha sin vincular con `flags.jjk5e.prop` (`scripts/jjk5e-props.mjs`). Hay un actor base por tipo (`flags.jjk5e.propBase`), en la carpeta «JJK: Objects». `isProp` (jjk5e-base.mjs) la excluye de todo lo que cuenta criaturas: dominios, zonas, reacciones y salpicaduras.
- A 0 PG no baja a 0: `preUpdateActor` cancela el cambio y el objeto se rompe. Así no dispara lo que espera una muerte.
- El DJ activo crea, mueve y borra esas fichas. Los números salen de `PROP_STATS` en su cliente, no de lo que manda el jugador.
- Los PG de la Regalia que flota son su reserva: los dos números se escriben juntos.
- Los orbes de Supernova son áreas, no objetos: el manual no les da CA ni PG. Se pagan al hacerlos; `prepaid` deja su explosión a 0 EM. La tarjeta por acercarse solo sale con criaturas de otro bando, para no ofrecer una a cada paso de un aliado.
- Al dividir el Aether, las dos mitades conservan los PG que tenía el cubo. El manual no lo dice: el DJ puede cambiarlos en la ficha.
- Sunder no trae tabla de dureza ni de PG: los escribe el DJ en una ventana y quedan en el objeto (`objectHP`). El −3 usa `toolWorn`, que ya cuenta en ataque, daño y armadura.
- Maximum: Backup despierta con todos los PG. El conjuro Clone no da un número; la nota lo dice.
- Air Brush solo anota el ataque guardado. El manual no dice cómo sale.
- `OPENINGS.offer` admite `run`: una tarjeta que llama a una función registrada en `OPENINGS.runners`, para lo que no es ni una actividad ni un ataque.
- Antes de crear un módulo en `scripts/`, comprueba que el nombre no exista.

## 3.60.0 · The order of the stars, companions and the last uses
- Quién rompe el orden de las estrellas lo decide el lanzador con una tarjeta. El módulo solo mira si alguien se acercó a una estrella que no toca y no a la siguiente (`starMove`). Si no hay siguiente estrella en el mapa no hay camino, y el manual dice que la técnica no afecta. Si el camino estaba tapado, el lanzador ignora la tarjeta.
- En un choque, cada criatura lanzada tira sus dados: quien recibe el golpe suma todos y cada una recibe la mitad de los suyos. El manual habla de una criatura; con una sola da lo mismo.
- «Lowest cursed energy» en Hate Separation se busca entre las criaturas marcadas por ese lanzador. Las salvaciones repelidas quedan para el DJ: el manual no dice qué efecto tienen después de la tirada.
- El antidominio vive en el área (`flags.jjk5e.antiDomain`) y vale mientras su dueño tenga un efecto `antiDomain`. `domainWard` lo consulta, así que cubre todo lo que ya preguntaba por protecciones.
- Weapon Breaker: solo un golpe desarmado (`basicStrike`) va a la tabla de extremidades. Un arma natural se sigue tratando como arma.
- Joint Bankruptcy: la expectativa empieza en 0 porque el manual lo hace «whenever you expand your domain». La ventana deja cambiarla. La duración del evento no se espera.
- Body of the Devourer no usa `transformInto` de dnd5e: ese cambio crea otro actor, y la EM, los votos y los límites viven en el del personaje. Es un efecto con prioridad 50 y copias de rasgos (`formOf`) que se van con él. Por eso los ataques usan la competencia del personaje.
- Lo elegido para el compañero vive en el rasgo (`formChoice`), no en la ficha invocada, y se aplica al invocar.
- Las maniobras de Martial Adept no están en los manuales del módulo. No se añaden.
- Siguen sin decidir, porque el manual calla: Stone Cutting Style, Gavel Improvements, Air Brush, Inverted Field, Extreme Opposites, y las criaturas sin bloque de estadísticas (Ryu, Shoal, Ember Insects).

## 3.60.1 · Los módulos de la mesa en su última versión
- Una copia de Multilevel Tokens (`flags["multilevel-tokens"].stoken`) comparte el actor y, por omisión, las marcas de otros módulos. `isCopy` la reconoce; `bodies(actor)` da las fichas de un actor sin copias, y la copia solo si no hay otra en el lienzo. Usa `bodies` en vez de `getActiveTokens` cuando importe dónde está la criatura.
- El bus de avisos no pasa a JJK los movimientos, altas ni bajas de una copia. En `preCreateToken` se le quitan solo las marcas que dicen de quién es (`copyFlags`); las demás se quedan. No se tocan copias antiguas: un cambio en una copia lo redirige ese módulo a la original.
- Apuntar a una copia sigue valiendo: es la forma de atacar a alguien de otro piso.
- El ajuste ajeno que apunta a las dos fichas no se cambia; el panel de salud avisa.
- El mínimo de Foundry sigue en 14.369 aunque Midi-QOL 14.7.4+ y DAE 14.6.13+ pidan 14.371. El panel de salud lo comprueba.

## 3.60.2 · Actualizar un mundo antiguo
- `jjkCursedStrike1` la pone el módulo en las armas. El actualizador la conserva con su coste y no la toma por algo de la mesa. Si el módulo añade otra acción propia a un objeto, `freshData` debe conservarla igual.
- La actualización automática repite hasta tres pasadas por ficha: un objeto que cambia mientras se escribe ya no espera a la versión siguiente.

## 3.60.3 · Constantes de Foundry 14
- Foundry 14 no tiene `CONST.ACTIVE_EFFECT_MODES`. Un efecto creado por código pasa por `fxData` con `mode` numérico; una prueba rechaza constantes de `CONST` que no estén en su API.
- Una prueba que solo busca texto en el código no demuestra que la función corra: un arreglo de la mesa necesita una prueba que use la acción.

## 3.60.4 · Pies, metros y criaturas borradas
- Las reglas se escriben en pies. Una distancia medida en el mapa pasa por `inFeet`, una elevación por `heightFeet`, y lo que se escribe en el mapa se divide por `feetPerUnit`. `tokenDistance` devuelve pies. No compares una medida del mapa con un número del manual.
- `JJK_GRID=m` hace que el emulador use casillas de 1,5 m; `run(..., { metres: true })` hace lo mismo en una prueba y `up(pies)` da una altura en las unidades del mapa.
- Foundry 14 no tiene `User#updateTokenTargets`: usa `setTargets(ids)`. El emulador tampoco lo tiene ya.
- Los perfiles de invocación del compendio apuntan a actores del mundo (`Actor.<id>`). Si falta uno, se restaura con su id antes de pagar (`restoreCreatures`). No se restaura al entrar: el DJ puede haberlo borrado a propósito y no usarlo.
- `tools/emulator/windows.mjs` dibuja las ventanas y pulsa sus botones. Una ventana nueva entra en la lista de `tests/emulator-3-60-4.test.mjs`.

## 3.61 · Lo que quedaba en la mesa
- Se releyeron los 87 rasgos parciales y manuales. Solo se automatizó lo que el manual dice con claridad (`scripts/jjk5e-handiwork.mjs`). Siguen en la mesa lo narrativo, el tiempo libre sin tirada (Imbue, Soul Imbuement, Memory Bank…) y lo que depende del mapa (techos, luz, muros).
- La oscuridad de Heavenly Star of Darkness no se crea sola: Foundry cegaría también a quien el manual deja ver dentro.
- Lesser Sealing Talisman es un objeto de tipo `loot`, que en dnd5e no tiene actividades. Cambiar su tipo rompería las copias que ya están en las fichas.
- Requiem no deja empezar la primera acción, en vez de deshacerla: el resultado es el mismo y no hay daño que devolver. El coste en EM no se cobra; el manual no lo dice.
- `nullifies` en un arma: Infinity no la detiene y no se ofrecen reacciones de técnica ni de EM contra ella. La CA que da una técnica queda para la mesa.
- `noRevival` impide curar con técnicas, no la curación natural ni la del DJ.
- El emulador tiene `RollTable`, `Macro`, compendios del mundo y `game.settings.settings`. Calendaria se añade con `installCalendaria(w)`, escrita según su versión 1.5.

## 3.62 · Fichas impresas como imagen y revisión de un módulo ajeno
- V.6 y Creeps and Curses imprimen algunas fichas como dibujos: no salen al exportar el texto ni en la API. Antes de escribir que «el manual no da bloque», mira la página dibujada. Esto corrige lo anotado sobre Ryu, Ember Insects, Polymorphic Soul Isomer y la Orochi de Ama ga Fuchi.
- `tools/bestiary.py` escribe las 22 criaturas de Creeps and Curses y las cuatro invocaciones; `--check` compara. No edites esos JSON a mano. `printedHit` guarda el bonificador impreso y una prueba lo compara con lo que suma la ficha.
- Se revisó otro módulo de los mismos manuales con el mismo id `jjk5e`: no se pueden instalar los dos. Sirvió de lista de lo que faltaba. Cada dato se leyó de nuevo en el manual y no se copió código ni arte.
- No entró lo que no está en nuestros manuales: Steam Sorcery, Training Days, fichas inventadas para criaturas que el manual enlaza a otro bestiario, y los VD que no coinciden con el impreso.
- El bestiario es un compendio solo para el DJ y no se copia al mundo. Las cuatro invocaciones sí (`SHIKIGAMI_AUTOMATION` 362), porque los perfiles apuntan a actores del mundo.
- `then: { catches: true }` en `jjk5e-moments-data.mjs`: una tirada de ataque contra la del ataque; el empate lo detiene.
- `summonEndsWithDomain`: esa invocación se va cuando se cierra el dominio de su dueño.
- La imagen propia del dominio es un `Tile`, no un `Drawing`: el dibujo repite el patrón al tamaño del archivo.
- El emulador respeta la CA fija, los efectos con los que nace un actor y el bonificador por competencia que da una invocación.

## 3.62.1 · Cursed Energy Trait: «elige uno»
- Al elegir, la copia del personaje pierde los otros dos rasgos y sus actividades (`onlyTrait` en `scripts/jjk5e-energy-trait.mjs`). «Elegir tu rasgo» lee de nuevo el compendio. La actualización de objetos respeta lo elegido (`chosen.trait`).
- `traitActs` dice qué actividad es de un solo rasgo. Sirve para la dote, su Mastery y el Ultimate.
- El +1 al ataque de Rough: Cursed Strike se gasta después de impactar y no tiene tirada propia. Se suma a los ataques cuerpo a cuerpo que pueden llevar Cursed Strike, aunque luego no se gaste. El manual no aclara ese orden.

## 3.63.0 · «Elige N de estas»
- Un solo motor, `scripts/jjk5e-picks.mjs`, para los rasgos cuyo texto da N opciones. El objeto lo declara en `flags.jjk5e.picks`; lo elegido queda en `flags.jjk5e.chosen.options`. La copia del personaje pierde lo no elegido y «Elegir tus opciones» lee de nuevo el compendio. Cursed Energy Trait conserva su ventana propia.
- No elegir no bloquea: la ficha queda como estaba hasta que el jugador decide. Al DJ se le permite pasar del límite. A los PNJ no se les pregunta.
- Rot Techniques: V.6 da cuántas se conocen (4, 6 y 8), no un nivel por técnica. Se quitó el nivel que habíamos puesto en cada una.
- Blood Techniques guarda además lo elegido en `bloodKnownV6` (`picks.mirror`), que ya usaban su panel y su regla de primer uso.
- Dark Claw conserva su ventana, porque también guarda mejoras y elemento. `clawNeeds` dice qué actividad exige qué opción.
- No se tocaron las elecciones que el texto permite en cada uso (por ejemplo Circuit o Ground Control).
- `changeDice` (`scripts/jjk5e-rules.mjs`) es la única forma de cambiar los dados de una fórmula: entiende un número de dados entre paréntesis, como `(@prof + 10)d10`.

## 3.64.0 · Armas hechas de energía maldita
- `scripts/jjk5e-conjured.mjs`: el objeto declara `flags.jjk5e.conjures` y el inventario sigue a su efecto. El arma lleva `flags.jjk5e.conjured` y conserva los ids de las actividades del rasgo, así que costes, animaciones y seguimientos no se duplican.
- El arma la crea o la borra un solo cliente: el DJ, o quien hizo el cambio si no hay DJ.
- 1 minuto son 10 asaltos. Un efecto del módulo contado en asaltos no se acorta por un calendario que corre durante el combate (`roundsStillLeft`). El tiempo que el DJ avanza a mano sí cuenta.
- La habilidad del ataque se elige al formar la barra: la mejor entre EM, Destreza y Fuerza («you can use your Cursed Energy modifier»).

## 3.65.0 · Soul Awareness en la ficha
- `scripts/jjk5e-soul.mjs`: cada habilidad es un objeto del compendio de dotes con `flags.jjk5e.soulLevel { from, until? }`. El nivel del panel las da y las quita; lo que el jugador borra a mano no vuelve hasta que cambie el nivel.
- Soul Harming se prepara antes del ataque y se paga al impactar, porque el texto dice «when you hit». Ignora las resistencias, no las inmunidades. No baja los PG máximos (Lesser Soul Damage).
- Soul Guard no gasta la reacción: V.6 no lo pide. Devuelve también los PG máximos, porque reduce el daño.
- «Contar como alcanzar el alma» solo tiene un efecto automático, cortar los hilos de Fate. Los demás los lee la mesa.
- V.6 no dice cuándo se suma el +4 de Soul Anchoring más allá de su texto: el jugador lo marca antes de esa salvación.
- Las habilidades de nivel 1 y 2 para objetos (Object Soul Awareness) siguen a mano.

## 3.66.0 · Finales de turno
- En Foundry 14 un efecto termina cuando pasa su duración **y** llega su evento (`duration.expiry`). DAE convierte `specialDuration` en ese evento y conserva los asaltos. Por eso «hasta el final de su próximo turno» nunca lleva asaltos en Foundry 14.
- Cada efecto que termina con un turno declara `flags.jjk5e.until`: `turn`, `bearerTurn`, `casterTurn`, `bearerStart`, `bearerEnd`, `casterStart` o `casterEnd`. Lo aplica `scripts/jjk5e-turns.mjs` al crear el efecto. `flags.dae.specialDuration` se conserva para Foundry 13.
- «Until the end of their turn» (sin «next») es el turno en curso si es el suyo, y el siguiente si no.
- Sin combate, un turno son 6 segundos.
- `duration.remaining` viene en la unidad del efecto. Para segundos se usa `secondsLeft`; para saber si sigue activo, `stillRuns`. Un 0 no significa terminado.
- Si el manual no pone fin, el efecto no lo tiene: no se inventan topes de 1 minuto o 1 hora.
- El emulador imita la caducidad de Foundry 14, dnd5e 6 y DAE 14.6 (`turnEvent` en `tools/emulator/dnd5e-lite.mjs`). Sale de su código y de la documentación pública de Foundry; el núcleo de Foundry no se ha ejecutado.

## 3.67.0 · Claves que leen de verdad dnd5e, DAE y Midi-QOL
- Midi-QOL 14.7 lee `flags.midi-qol.(dis)advantage.(save|check).X`. Los nombres con `.ability.` no hacen nada y no avisan. `(dis)advantage.ability.all` y `fail.ability.save.X` sí valen. `tests/real-engines-3-67.test.mjs` tiene la lista de claves que Midi registra: una clave nueva que no esté ahí debe comprobarse antes en su código.
- `flags.midi-qol.DR.all` se escribe en positivo: DAE lo lleva a `system.traits.dm.midi.all` con el signo cambiado.
- Midi no termina `isDamaged` si no bajan los PG, ni `1Spell` si el objeto no es un hechizo. Lo hace `connectSpent` en `scripts/jjk5e-turns.mjs`.
- Midi termina `1Hit` y `1Attack` después de tirar el daño y antes de `midi-qol.RollComplete`. Un efecto que el módulo lee en ese gancho no lleva esas duraciones: lo termina el módulo.
- «Ignora el agotamiento» es inmunidad al estado (`system.traits.ci.value`). dnd5e 6 recalcula `system.attributes.exhaustion` después de los efectos.
- Midi solo considera mágicos los hechizos y los objetos con la propiedad Mágico. La ventaja contra técnicas usa además `flags.jjk5e.saveEdges`.
- «Once per turn» es `each-turn` en los bonos opcionales de Midi; `turn` solo vale en el turno propio.
- El emulador aplica las claves y las duraciones especiales de Midi según su código fuente (14.7.3). No ejecuta Midi.

## 3.68.0 · Armas de técnica en el inventario, herramientas semimalditas y choque de dominios en el mapa

- Se leyó otro módulo de Jujutsu Kaisen para D&D 5e (v1.17.0) para buscar ideas. No se copió código, datos ni arte. Cada número se volvió a leer en la V.6.
- Se tomaron tres ideas: el arma que crea una técnica es un objeto del inventario, las herramientas semimalditas llevan su cuenta y el choque de dominios se ve en el mapa. Quedaron fuera los suplementos de terceros (Sugar y Photo Manipulation), la compatibilidad con módulos que la mesa no usa y las fichas de invocación enlazadas, porque aquí se calculan en cada invocación.
- `flags.jjk5e.conjures` describe el arma en el rasgo que la crea: `forms` son las formas del texto, `pick` es la lista de armas de la V.6 leída del compendio, `bonus` es una tabla por nivel y `perTier` es la EM por nivel de daño. `reforms` marca la actividad que cambia el arma ya creada. No se crea otro motor: `scripts/jjk5e-conjured.mjs` ya hacía esto para Dark and Light.
- Al cambiar de forma, el arma conserva su id y sus encantamientos.
- Un arma de la lista lleva `conjuredTechnique`, pero no `technique`: atacar con ella no es usar una técnica.
- El bono de la Regalia está en su arma y no en un efecto del actor, que lo daba a todas las armas cuerpo a cuerpo.
- `flags.jjk5e.semi` guarda la cuenta de un arma convencional. El grado es un encantamiento con modo «mejorar», así que no se suma a Cursed Enhancement. Un grado alcanzado no se pierde salvo que el DJ baje la cuenta.
- Fuera de combate, imbuir N puntos equivale a N usos de Cursed Imbuement, que cuesta 1 EM.
- La variante «Technique Imbued Cursed Tools» queda en manos del DJ: el manual dice que su efecto cambia con cada técnica.
- El motor de dominios no cambia. El otro módulo no trae ninguna regla de dominio o de choque que faltara aquí.
- El dibujo del choque (`scripts/jjk-clash-front.mjs`) usa Drawings nativos con forma de polígono, no texturas propias de cada cliente. El suelo del perdedor es su círculo real, que ya pierde 15 pies por asalto, cortado a medio camino entre los dos lanzadores. Así el dibujo dice lo mismo que leen las reglas. Con tres dominios o más no se corta.
- Una imagen propia es un Tile y no puede tener huecos: la del ganador queda entera debajo de la del perdedor, y el frente sigue la cuadrícula.
- Fuera de combate, el choque avanza con el reloj del mundo: 6 segundos son un asalto. Si el perdedor está en un combate empezado, mandan los asaltos. No se usa un temporizador real, porque las reglas miden tiempo de juego.
- `domainSpace` viene apagado porque cambia paredes de la escena. Cada pared guarda sus valores en `flags.jjk5e.domainSpace`. Las que cruzan la barrera no se tocan. El terreno difícil del mapa tampoco: el manual lo deja al DJ.

## 3.68.1 · De dónde viene un efecto y qué guarda una tarjeta en dnd5e 6

- Un encantamiento solo cuenta en dnd5e 6 con `transfer: true` (`EnchantmentData#isApplied`). Su `origin` es el actor y no el propio objeto, porque la migración de dnd5e apaga `transfer` si el origen es el objeto que lo lleva.
- `origin` de un efecto aplicado puede ser el objeto, la actividad o, si la técnica pide concentración, el efecto de concentración del lanzador. No se compara `effect.origin` a mano: se usa `cameFrom(effect, itemUuid)` o `effectOriginUuid(effect)`, de `scripts/jjk5e-base.mjs`, u `originItem(effect)`.
- `message.system.origin` es un id en los datos de un mensaje que se va a crear y el propio mensaje cuando ya existe. Se lee con `originCardId(message)`. La EM extra está en la tarjeta de uso (`system.scaling`), no en la de daño: `usageSteps(message)`. Los objetivos de una tarjeta llevan `actor` y `token`, no `uuid`: `cardTarget(target)`.
- Los efectos ya aplicados con números equivocados no se reescriben: duran poco y no se sabe si el DJ los cambió a mano.
- El emulador copia ahora esas tres formas. Sigue sin sumar a la CA el escudo equipado, que en Foundry suma dnd5e.

## 3.68.2 · Fórmulas que los dados leen y dueños reales en el emulador

- Los dados de Foundry solo leen `+ - * / %`, paréntesis y funciones. `||`, `&&`, `?` y las comparaciones son un error de la tirada. Un dato que falta ya cuenta como 0, así que no hace falta `|| 0`. La EM actual en una fórmula es `@jjk.ce`.
- `tools/emulator/permissions.mjs` da dueño a cada criatura en los mundos con cliente de jugador y del DJ. Solo juzga lo que escribe el módulo: lo que hace la prueba con una criatura ajena, y lo que Midi-QOL manda al DJ, corre en el cliente del DJ.
- Deshacer un uso es cosa del DJ: las pruebas lo hacen en su cliente.
- `placeToken(actor, { actorLink: false })` da al token su propia criatura (`token.actor`), como los enemigos de una mesa.

## 3.69.0 · Áreas que cambian lo que pasa dentro, objetos y emanaciones

- dnd5e 6 coloca toda plantilla «radius» como una emanación: sin `x` ni `y`, con la posición en `base` y su ancho y alto en casillas. El radio se mide desde el borde del token. Ninguna función lee `shape.x` a mano: se usa `centredShape(shape, casilla)` para el centro y `movedShape(shape, by)` para mover, de `scripts/jjk5e-base.mjs`. Las pruebas de áreas alrededor del lanzador usan esa forma y no un círculo.
- El campo de Gravity System es una regla de `flags.jjk5e.zones` con `until: "casterStart"`, `holds`, `ranged` y `spares`. La vida del área es de `jjk5e-zones.mjs`; lo que hace a ataques y salvaciones, de `jjk5e-field-rules.mjs`.
- «Reduced by your Gravity System damage die»: el manual no dice si son todos los dados o uno. Lo decide el DJ con el ajuste `rulingGravity`, como en Extreme Opposites e Inverted Field. El valor inicial es «sin decidir», y entonces solo se avisa al DJ una vez por sesión.
- La reducción se aplica al daño final de cada criatura, después de la mitad por superar la salvación y de las resistencias («its total damage»). Se tira una vez por uso y por área.
- El ataque a distancia que no llega al doble de la CD falla aunque sea un 20 natural: el manual no hace excepción. Un impacto seguro de dominio sí impacta.
- «Si la gravedad afecta a un efecto» sigue en la mesa: el manual lo pide solo para la reacción y no da una lista.
- Un objeto para estas reglas es un vehículo o una cosa de `jjk5e-props.mjs`. Las barreras no cuentan: tienen sus propias reglas de daño.
- Vengeful Love guarda el rango de crítico en un efecto (`critAgainst { uuid, n }`) del espíritu o de su dueño. Quién dio el golpe viaja en la actualización de PG (`options.jjkBy`), porque solo lo sabe el cliente que aplica el daño.
- Un espíritu vinculado a 0 PG con Grudge disponible no está muerto hasta que se responde: `jjk5e.stayedDown` lo avisa.

## 3.70.0 · Apuntar conos y líneas

- `jjk5e-aim.mjs` no coloca áreas: da a la colocación de Foundry 14 (`canvas.regions.placeRegions`) un `onMove` que pone el origen en el borde del token y gira el área hacia el puntero. Solo actúa durante el `_place` de `TemplatePlacement` de dnd5e 6 y luego quita lo que puso.
- Midi-QOL envuelve el mismo método como MIXED y pasa su propio `onMove`. El módulo se registra como WRAPPER para quedar por fuera: manda su puntería y se conserva el marcado en vivo de Midi.
- Un área sale de su usuario si su alcance es «self». `aimFrom { actividad: "self" | "elsewhere" }` marca las excepciones. Air Shatter queda suelta: el manual no dice que la línea salga de ti.
- Solo afecta a objetos del módulo, y cada jugador lo puede apagar.

## 3.71.0 · Dónde va cada área

- En dnd5e 6, `radius` es una emanación: se ata al token que tiene debajo y se mide desde su borde. Solo lo llevan las áreas que rodean a una criatura. Un punto del mapa es `sphere`. `tests/areas-3-71.test.mjs` tiene la lista cerrada de las excepciones: al añadir un área, no la amplíes sin leer el manual.
- El terreno que cambia lleva `target.template.stationary`. Si el manual no dice si un área se mueve con su usuario, se deja el comportamiento de dnd5e y se anota como duda de la mesa.
- dnd5e junta en una sola región todas las áreas sueltas de un uso. `apart` las separa en el hook `dnd5e.createMeasuredTemplate`, cuando cada una cuenta por su lado (orbes, volcanes, cubos).
- Una barrera usa el centro del área que colocó el jugador; sin área, la criatura marcada; y si no, su creador. El DJ borra el área sobrante al crearla, y solo si es de ese mismo objeto.
- Alt fija el origen mientras se coloca. El `onMove` del módulo cede al de Midi-QOL cuando no tiene nada que decir, para conservar su límite de alcance.
