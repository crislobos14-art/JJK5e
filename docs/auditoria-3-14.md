# Auditoría de técnicas 3.14.0

Continúa `docs/auditoria-3-13.md`. Base: 3.13.0. Fuentes: V.6, Creeps and Curses V.3.1 y CT Reversals.

## Revisión individual contra el manual

| Técnica o motor | Qué se contrastó | Resultado |
|---|---|---|
| Ten Shadows | Divine Dogs (1 EM por perro, 10 pies, 1 hora); tabla de costes de Trial (Gama 1 … Mahoraga 20); control de la mitad del nivel redondeada hacia arriba, con perros y conejos como una entidad; Totality (puntuaciones, CA, PG, velocidades, coste y CR); Well's Unknown Abyss (sin invocar normales con alterados activos); Shadow Manipulation; Chimera Shadow Garden | Correcto |
| Limitless | Infinity (4+, 3+ y 2+; 1 EM por turno; 2 EM para 6 automáticos a nivel 11); Lapse Blue (2d8 + 1d8 por EM, 5 pies por EM, Maximum Output desde 5 EM con concentración); Teleportation (10 pies por EM, doble coste con dos viajeros, círculo de 5 EM); Offensive Infinity (2d8 y 3d8 por EM); Unlimited Void (12d8, INT) | Correcto. La nota de Teleportation omitía el movimiento automático en cuadrícula cuadrada |
| Cursed Spirit Manipulation | Absorción (CR menor que el bono de competencia o 0 PG, CD 5 + CR, 2 de agotamiento y CR × d12), salvación de SAB cada 10 o 20 espíritus, Curse Infused Spirits, Perfect Control, Uzumaki (2d12 + 1d12 y +5 pies por espíritu por encima de 2) | Correcto. Tres rasgos dejaban partes al DJ y pasan a parciales |
| Idle Transfiguration | 1d10 a 5d10 con reducción de PG máximos, +1d6 al toque, tabla de Self-Alteration (costes y restricciones), Ally Alteration, Body Clone (6 EM), Soul Multiplicity (5 EM, 4d8 + 1d8), dominio con el doble del toque | Correcto |
| Projection Sorcery | Projection (1 EM y mantenimiento), Acceleration (+10 pies por turno), 24 Frame Rule (2 EM, INT), Fastest Sorcerer Alive (+30, +20 por turno, ventaja en DES, +2 DES), Lunar Palace (8d10) | Correcto |
| Star Rage · Mass Impact | Velocidad a la mitad con 3 de masa y a 0 con 4 | **Fallo corregido** |
| Choque de dominios | Rondas por diferencia de refinamiento, anulación y reanudación del impacto garantizado, área de 350 pies y encogimiento de 15 pies por ronda, choques múltiples y empate con CD 15 al bajar a 1/3 de los PG | Correcto. Con 1–9 puntos de diferencia el módulo usa 10 rondas (decisión registrada; el manual empieza en 10 puntos) |

## Errores corregidos

1. **Mass Impact (Star Rage).** La reducción de velocidad se añadía con la clave `system.attributes.movement.all`, que dnd5e 6 no lee. La conversión de claves del módulo solo procesa los datos de creación del efecto, así que la velocidad no bajaba. Ahora se escribe `system.attributes.movement.multiplier` (×0,5 o 0) y la limpieza al inicio de tu turno retira esa clave.
2. **Clasificación.** Diecinueve rasgos «automated» dejaban una parte al DJ o a la mesa («stays manual», «(GM)», «the GM places», etc.) y pasan a parciales. La prueba de coherencia de 3.13 reconoce ahora también esas formas.
3. **Teleportation.** La nota describe el destino, el cobro y el movimiento automáticos en cuadrícula cuadrada.

## Matriz de las 81 técnicas

| Técnica | Actividades | Automáticos | Parciales o asistidos | Manuales |
|---|---:|---:|---:|---:|
| Antigravity System | 16 | 1 | 5 | 0 |
| Auspicious Beast Summon | 12 | 1 | 5 | 0 |
| Black Bird Manipulation | 12 | 3 | 3 | 0 |
| Black Box | 10 | 3 | 4 | 0 |
| Blazing Courage | 19 | 3 | 4 | 0 |
| Blood Manipulation | 18 | 5 | 2 | 0 |
| Body Manipulation | 2 | 1 | 1 | 2 |
| Boogie Woogie | 10 | 5 | 1 | 0 |
| Centipede Shroud | 10 | 5 | 1 | 0 |
| Clone | 10 | 5 | 1 | 0 |
| Comedian | 18 | 7 | 0 | 0 |
| Construction | 11 | 6 | 0 | 0 |
| Contractual Recreation | 20 | 6 | 0 | 0 |
| Cursed Cannon | 12 | 5 | 1 | 0 |
| Cursed Circuitry | 11 | 6 | 0 | 0 |
| Cursed Corpse Creation | 9 | 3 | 0 | 1 |
| Cursed Speech | 17 | 6 | 0 | 0 |
| Cursed Spirit Manipulation | 14 | 3 | 3 | 0 |
| Cursed Transmutation | 18 | 6 | 0 | 0 |
| Dark Claw | 15 | 4 | 2 | 0 |
| Dark and Light | 19 | 3 | 5 | 0 |
| Deadly Sentencing | 16 | 5 | 1 | 0 |
| Disaster Flames | 13 | 4 | 2 | 0 |
| Disaster Storms | 11 | 7 | 0 | 0 |
| Disaster Tides | 12 | 5 | 1 | 0 |
| Disaster Verdure | 14 | 5 | 1 | 0 |
| Disaster Vermin | 7 | 6 | 0 | 0 |
| Divergent Fist | 7 | 5 | 0 | 0 |
| Dragon Vein | 12 | 6 | 0 | 0 |
| Earth Manipulation | 21 | 8 | 0 | 0 |
| Eight Heads | 9 | 6 | 0 | 0 |
| Esoteric Art | 18 | 7 | 0 | 0 |
| Explosive Flesh | 10 | 6 | 0 | 0 |
| Fa Jin | 14 | 7 | 0 | 0 |
| Faceless God | 14 | 0 | 6 | 0 |
| Fate | 8 | 6 | 0 | 0 |
| G Warstaff | 12 | 4 | 2 | 0 |
| Golden Hour | 10 | 6 | 0 | 0 |
| Hair Manipulation | 13 | 6 | 0 | 0 |
| Heart Catch | 10 | 6 | 0 | 0 |
| Ice Formation | 10 | 6 | 0 | 0 |
| Idle Transfiguration | 21 | 5 | 1 | 0 |
| Illusive Mirage | 13 | 6 | 0 | 0 |
| Inverse | 8 | 4 | 2 | 0 |
| Laplace’s Demon | 15 | 7 | 0 | 0 |
| Limitless | 17 | 0 | 6 | 0 |
| Love Rendezvous | 12 | 4 | 1 | 0 |
| Miracle | 10 | 6 | 1 | 0 |
| Missile Fist | 13 | 6 | 0 | 0 |
| Moon Dregs | 10 | 6 | 0 | 1 |
| Mythical Beast Amber | 20 | 0 | 6 | 0 |
| New Shadow Style | 8 | 4 | 1 | 0 |
| Pachinko Fever | 19 | 6 | 0 | 0 |
| Pain Killer | 9 | 6 | 0 | 0 |
| Paralyzing Gaze | 12 | 6 | 0 | 0 |
| Prayer Song | 14 | 6 | 0 | 0 |
| Projection Sorcery | 9 | 4 | 2 | 0 |
| Puppet Manipulation | 10 | 6 | 0 | 0 |
| Ratio | 7 | 4 | 1 | 0 |
| Regalia | 12 | 5 | 0 | 0 |
| Retrograde | 13 | 6 | 0 | 0 |
| Rockstar | 9 | 6 | 0 | 0 |
| Rot | 18 | 6 | 1 | 0 |
| Schrift X | 10 | 7 | 0 | 0 |
| Seance | 10 | 5 | 0 | 0 |
| Shadow Killer | 13 | 0 | 7 | 0 |
| Shrine | 9 | 6 | 0 | 0 |
| Sky Manipulation | 10 | 6 | 0 | 0 |
| Solo Forbidden Zone | 9 | 6 | 0 | 0 |
| Star Dictator | 9 | 6 | 0 | 0 |
| Star Rage | 6 | 6 | 0 | 0 |
| Starlight Symphony | 10 | 6 | 0 | 0 |
| Straw Doll Technique | 16 | 5 | 1 | 0 |
| Technique Extermination | 9 | 6 | 0 | 0 |
| Teleportation | 10 | 6 | 0 | 0 |
| Ten Shadows | 30 | 0 | 7 | 0 |
| Tool Manipulation | 14 | 9 | 0 | 0 |
| Triple Core | 15 | 6 | 0 | 0 |
| Vairocana | 11 | 7 | 0 | 0 |
| Vengeful Spirit Manipulation | 11 | 1 | 5 | 0 |
| Voracity | 9 | 6 | 0 | 0 |
| **Total** | 1014 | 401 | 93 | 4 |

## Pruebas en Foundry pendientes

1. Star Rage con 3 y con 4 de masa: un crítico sin armas que haga fallar la salvación debe dejar la velocidad del objetivo a la mitad o a 0 hasta el inicio de tu siguiente turno.
2. Teleportation en cuadrícula cuadrada: indicar casillas debe cobrar 1 EM por cada 10 pies y mover la ficha; con 0,0, el movimiento queda manual.
3. Ten Shadows a nivel 5: con tres entidades invocadas, una cuarta debe negarse; los perros cuentan como una sola.
4. Choque de dominios con 25 puntos de diferencia: 8 rondas y encogimiento de 15 pies por ronda del perdedor.
