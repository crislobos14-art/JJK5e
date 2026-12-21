# Auditoría por tandas de las técnicas restantes

Continúa `docs/auditoria-3-13.md` y `docs/auditoria-3-14.md`. Quedan 72 técnicas sin revisión individual, ordenadas alfabéticamente y repartidas en tandas de 15 a 20. Fuentes: V.6, Creeps and Curses V.3.1 y CT Reversals.

Método por técnica: se leen las frases del manual con cifras (técnica e inversión) junto a los datos del módulo (nivel, costes de EM, dados y escalado, salvaciones, áreas, alcance, duración y estado de automatización). Antes, un script compara cada actividad con su descripción y marca los casos dudosos, que se leen a mano.

## Tanda 1 (18 técnicas)

Antigravity System, Auspicious Beast Summon, Black Bird Manipulation, Black Box, Blazing Courage, Body Manipulation, Boogie Woogie, Centipede Shroud, Clone, Comedian, Construction, Contractual Recreation, Cursed Cannon, Cursed Circuitry, Cursed Corpse Creation, Cursed Speech, Cursed Transmutation y Dark Claw.

Las cifras (niveles, costes, dados, escalado, salvaciones, áreas y alcances) coinciden con el manual. Se comprobaron a mano los casos dudosos: Disorienting Gravity (CON), Boogie como reacción (1 + 2 EM), Perfect Cube (2 + 5 EM), Granite Blast (150/600 pies), cuerdas vocales (1/3 y, a nivel 6, la mitad de los PG), Ignition (límite del bono de competencia) y Barbed Claws (1d6 y 2d6).

### Errores corregidos

1. **Cursed Immutation (inversión de Cursed Transmutation).** Los PG temporales usaban 1d8 por EM + CON. El manual dice que equivalen a la curación de la RCT con esa EM: 10 PG por EM en V.6, o la tasa de Support Specialist. Ahora usa `@scaling * @jjk.rctper`, un dato nuevo de tirada con los PG por EM de la RCT del personaje.
2. **Clasificación.** Quince rasgos «automated» dejaban partes a mano con formas que la prueba no detectaba («applied by the GM», «GM applies», «adjust the dice», «add the rest», «edit your … actor», «to your inventory», «tracked by the player»). Pasan a parciales y la prueba reconoce esas formas: Construct, Contractual Control, Cursed Corpse Creation, Cursed Crows, Cursed Shield, Domain Expansion: Deadly Sentencing, Domain Expansion: Threefold Affliction, Earthquake, Glass Weakening, Gravity System, Insectoid Armor, Prograde, Stillbirth Colony, Cursed Immutation y Graverobber.
3. **Graverobber.** Nota nueva: la actividad cobra la EM y la mesa aplica el cambio de cuerpo.

### Pruebas en Foundry

1. Cursed Immutation con 3 EM: 30 PG temporales; con un Support Specialist de nivel 5, 60.

## Tanda 2 (7 técnicas)

Deadly Sentencing, Disaster Flames, Disaster Storms, Disaster Tides, Disaster Verdure, Disaster Vermin y Divergent Fist.

Las cifras coinciden con el manual. Se comprobaron a mano el escalado por nivel de las ondas (5, 11 y 17), Storms of Disaster (cortante o trueno), Water Defensive Ring (15 × mod. de EM), Tsunami como conjuro de nivel 8 y la CD de Manji Kick (8 + competencia + FUE o DES).

### Errores corregidos

1. **Heat Extinguishment (inversión de Disaster Flames).** CT Reversals permite usarlo como acción o como reacción; el módulo solo tenía la reacción. Se añade la actividad de acción (2 EM).
2. **Clasificación.** Doce rasgos «automated» pedían arrastrar un actor del compendio o editar una hoja a mano. Pasan a parciales y la prueba reconoce esas formas: Ember Insects, Vermin of Disaster, Almighty Swarm, Strong Destiny, Seance, Fang Versatility, Tyrant Shikigami, Lunar Jellyfish, Fangs of Orochi, Lesser Puppet, Advanced Puppet y Absolute Puppet.

## Tanda 3 (7 técnicas)

Dragon Vein, Earth Manipulation, Eight Heads, Esoteric Art, Explosive Flesh, Fa Jin y Faceless God.

Las cifras coinciden con el manual. Se comprobaron a mano Eight Lives (3 usos, 4 a nivel 3 y 8 a nivel 6) y Collective Will (8 por descanso largo), la tabla de Self-Destruction (coste en PG, alcance, radio y dados por tamaño), Living Bomb (doble coste y dados) y la tabla de corrupción de Faceless God.

### Errores corregidos

1. **Stronger Explosions (Explosive Flesh).** Las dos actividades de secuelas pedían una salvación nueva (CON y DES) antes de ensordecer o cegar. Según V.6, el estado llega al fallar la salvación de DES de la explosión y la CON solo sirve para terminarlo al inicio de cada turno. Ahora aplican el estado directamente y la repetición de CON sigue en el efecto.
2. **Faster Throws** decía estar automatizado, pero pide cambiar la activación a mano. Pasa a parcial y la prueba reconoce esa forma.

## Tanda 4 (7 técnicas)

Fate, G Warstaff, Golden Hour, Hair Manipulation, Heart Catch, Ice Formation e Illusive Mirage.

Las cifras coinciden con el manual. Se comprobaron a mano el bono de Scorpion Hair (+1 a +4 al ataque y al daño), el escalado de Ice Creation (niveles 3, 6, 10, 14 y 20), la tabla de costes de Object Distortion y el alcance de Hand Shield (5 pies alrededor de las manos, que están a 15 o 30 pies de ti).

### Errores corregidos

1. **Clasificación.** Precognition (G Warstaff), Cursed Eyes of Fate y Hands of Love decían estar automatizados, pero dejan a la mesa bajar el umbral de crítico, revelar la información o sustituir el dado. Pasan a parciales y la prueba reconoce esas formas. Ningún código aplica Precognition.

## Tanda 5 (7 técnicas)

Inverse, Laplace’s Demon, Love Rendezvous, Miracle, Missile Fist, Moon Dregs y Mythical Beast Amber.

Las cifras coinciden con el manual. Se comprobaron a mano el alcance de Missile Fist por nivel (20, 30, 50, 70 y 90 pies), Poisonous Cursed Energy (2d6, 4d6, 6d8 y 6d10), Electric Energy (1d10 a 6d10 con los niveles 14 y 18) y las CD de desactivación de Amber (10 a 30).

### Errores corregidos

1. **Blind Luck (Miracle).** La versión básica sumaba el bono de competencia a la reducción. V.6 da Xd4 (X = mod. de EM); solo la reacción con 1 EM usa d6 y suma el bono dos veces.
2. **Clasificación.** Love Rendezvous (editar el dado de colisión), Domain Expansion: Luck of the Draw (ajustar el coste de 2d20), Maximum: Brutal Bombardment (igualar la salpicadura y quitar el daño contundente si salva) y Leg Aegis (quitar los PG temporales sobrantes) pasan a parciales.
3. **Lista de excepciones de cifras.** Se retira la excepción de la salvación de DES de Stronger Explosions, que ya no existe.

Lightning Body sigue como parcial: su efecto suma `@jjk.cemod` a la iniciativa, pero falta confirmar en Foundry que dnd5e resuelve ese dato en el bono de iniciativa.

## Tanda 6 (7 técnicas)

New Shadow Style, Pachinko Fever, Pain Killer, Paralyzing Gaze, Prayer Song, Puppet Manipulation y Ratio.

Las cifras coinciden con el manual. Se comprobaron a mano los PG temporales de Pain Killer (mod. de EM + nivel), el alcance de Practiced Hands (5, 10 y 15 pies), los PG de los ojos de Paralyzing Gaze (1/3 y, a nivel 11, 1/2), las tablas de Prayer y Crescendo, y los dados de expectativas de Idle Death Gamble.

### Errores corregidos

1. **Pain Breaker.** Decía estar automatizado, pero solo aplica la pericia en Medicina. Quitar una condición y estabilizar no lo hace ningún código. Pasa a parcial, con una nota que lo explica.
2. **Caesura.** Decía estar automatizado, pero el botón solo gasta la reacción. Pasa a parcial, con una nota: la criatura repite la tirada en la mesa.
3. **Clasificación.** Evening Moon Sword Drawing (usar el dado del arma), Ratio (repetir el daño como crítico), Collapse (marcar el terreno difícil) y Ultimate Mechamaru (construir el títere como actor) pasan a parciales. La prueba reconoce esas formas.

## Tanda 7 (7 técnicas)

Regalia, Retrograde, Rockstar, Rot, Schrift X, Seance y Shadow Killer.

Las cifras coinciden con el manual. Se comprobaron a mano el daño de Regalia (1d8 a 6d8), el bono de Reversion (+2 a +5), Sound Blast (alcance de 30 y 60 pies, 2d10 a 6d10), los costes en EM y PG de las técnicas de Rot y X-Axis Shot (2d6 a 7d6).

### Errores corregidos

1. **Reversion y Enhanced Reversion (Retrograde).** Decían estar automatizados, pero ningún código hace la nueva tirada ni cuenta los usos sin reacción. Pasan a parciales con notas nuevas.
2. **Clasificación.** Divine Protection (bajar la reserva), Cursed Wave (daño supuesto), Invert Causality (deshacer el daño), Lifeblood (escribir el daño como curación), X-Axis Shot (tirar el daño del arma), Maximum: Black Seance (anotar los PG del muerto), Blessing of the Grateful Dead (elegir los rasgos del muerto) y Possession (controlar la ficha) pasan a parciales. La prueba reconoce esas formas.

## Tanda 8 (7 técnicas)

Shrine, Sky Manipulation, Solo Forbidden Zone, Star Dictator, Starlight Symphony, Straw Doll Technique y Technique Extermination.

Las cifras coinciden con el manual, salvo lo corregido abajo. Se comprobaron a mano el alcance de Dismantle (120/250 pies), los clavos de Nail Projectile (20/60 pies, 1 EM por los dos primeros y 2 EM por dos más), Hair Pin (1d8 por clavo, +1d8 por EM extra), la escala de Extinguishment (2d12 y 5d12 a nivel 6), Jacob's Ladder (10d12, 200 pies, círculo de 10 pies) y la niebla de Cursed Fog (1×, 2× y 3× el mod. de EM).

### Errores corregidos

1. **Dados por EM que no escalaban (fallo de sistema).** En dnd5e 6.1.2, una parte de daño o curación sin `scaling.mode` no suma dados al gastar EM extra: `scaledFormula` solo escala con «whole» o «half». Treinta y una actividades lo tenían vacío; por ejemplo, Army of the Dictator y Divine Mandate tiraban siempre un dado. Ahora usan «whole» en la parte que escala por EM, carga, estrella o distancia. Mass Disintegration queda sin escalar a propósito (el coste fija los cubos, no el daño).
2. **Dark Fog.** El máximo de EM no subía a nivel 11. V.6 permite 2×, 4× (nivel 6) y 5× (nivel 11) el mod. de EM, con pasos de 2 EM.
3. **Clasificación.** Slicing and Severing, Sky Shape y Sky Destruction pasan a parciales. La prueba reconoce esas formas.

### Pruebas pendientes en Foundry

- Gastar EM extra en Army of the Dictator, Granite Blast o Light Techniques y comprobar que la tirada suma dados.
- Dark Fog a nivel 11: el selector de EM debe llegar a 5× el mod. (en pasos de 2).

## Tanda 9 (5 técnicas)

Teleportation, Tool Manipulation, Triple Core, Vairocana y Voracity. Con esta tanda se completan las 72 técnicas pendientes.

Las cifras coinciden con el manual. Se comprobaron a mano el alcance de Improved Teleport ((mod. de EM + bono de competencia + nivel) × 100 pies), el coste de Mastered Teleport (8 EM), Wind Scythe (3 EM; 4 EM desde una Floating Tool; 3d10 y 6d10 a nivel 11), Energy Blast (2d6 por EM), los PG temporales de Body of the Devourer y el coste de 2 × VD.

### Errores corregidos

1. **Creature Manipulation.** A nivel 11 afecta a tantas criaturas como el mod. de EM (mínimo 2); antes siempre apuntaba a una.
2. **Guided Control.** El +2 al ataque está automatizado, pero el dado de daño no sube y el bono cuenta para cualquier ataque con arma. Pasa a parcial con una nota.
3. **Combat Tool Improvement.** El +1 por EM y los valores por tamaño de la guardia se ponen a mano. Pasa a parcial con una nota.
4. **Voracity.** Hunger of the Accursed, Regurgitation y Digestion gastan la EM y marcan el tiempo, pero la habilidad robada se copia a mano. Body of the Devourer pide escribir los PG temporales. Pasan a parciales.

### Pruebas pendientes en Foundry

- Creature Manipulation a nivel 11: la tarjeta debe permitir elegir varios objetivos.

## Auditoría completa (3.20.0)

Revisión del módulo entero tras 3.19.0, con las herramientas del repositorio y comprobaciones nuevas en todos los compendios.

### Comprobaciones automáticas

- `node --test tests/*.test.mjs`, eslint 9, `validate-packs.py`, `audit-inert.py`, `audit-wiring.py`, `audit-content.mjs`, `audit-techniques.mjs --check`, `check-description-numbers.mjs`, `stamp-rev.py --check` y `test_rollback.py`: sin errores.
- `tools/ui-qa/run.mjs` (102 casos de interfaz), `technique-tables.mjs` y `technique-sizes.cjs` en Chromium: sin hallazgos.

### Comprobaciones nuevas en todos los compendios

- Partes de daño o curación que no escalaban con EM extra (el fallo de `scaling.mode` de la tanda 8), ahora también en dotes, rasgos de clase y equipo.
- Salvaciones sin CD o sin característica, escalados sin máximo y costes de EM que no coinciden con el nombre de la acción o apuntan a acciones que ya no existen.
- Áreas y alcances del nombre de cada acción frente a su plantilla y su alcance.
- Claves de efecto obsoletas: las de movimiento (`movement.walk` y similares) las convierte el propio módulo al crear el efecto o el objeto.
- Notas de rasgos «automated» que piden hacer algo a mano, ahora también en el equipo.
- Los avisos del contraste numérico de las descripciones (grados de Improved Items, Shikigami Feed, armas) se revisaron a mano: eran párrafos mal emparejados por la herramienta.

### Errores corregidos

1. **Spatial Skirmishing.** El golpe no sumaba el daño de Lapse Blue (2d8 + 1d8 de fuerza por EM). Ahora lo suma. Además, hay una nueva acción «Red on the fist» con el daño de Reversal Red (4d8 con 2 EM, +2d8 por EM extra).
2. **Hands of Madness.** El golpe de la mano izquierda no hacía daño, y los 1d6 psíquicos estaban en la salvación de miedo, que los reducía a la mitad al superarla. Ahora el golpe hace 1d6 psíquico + mod., y la salvación solo asusta.
3. **Clasificación.** Pasan a parciales diez rasgos cuya nota pide hacer algo a mano: Cursed Projectiles, Sunshine, Charger, Healer, Maximum: Crippling Neurotoxin, Blackened Blood, Chainsaw Dismantle, Clockwork Amulet, Prayer Beads y Necklace of Adaptation. La prueba de notas cubre ahora también el equipo.

### Pruebas pendientes en Foundry

- Spatial Skirmishing: atacar con 1 y con 3 EM y comprobar 3d8 y 5d8 de fuerza; usar «Red on the fist» con 2 y 3 EM.
- Hands of Madness: atacar con la mano izquierda y hacer la salvación de miedo.
