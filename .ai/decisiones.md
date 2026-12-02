# Decisiones de colaboración

## GitHub como registro del trabajo

Cada tarea tiene un Issue, una rama y un PR cuando hay cambios que revisar. Los relevos van en el Issue o PR. Las decisiones duraderas van en este archivo con el enlace que explica su contexto.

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
