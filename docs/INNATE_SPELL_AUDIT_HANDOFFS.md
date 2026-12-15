# Relevos de la auditoría de Claude

Estas notas históricas proceden de las revisiones integradas en los PR [#148](https://github.com/crislobos14-art/JJK5e/pull/148), [#149](https://github.com/crislobos14-art/JJK5e/pull/149) y [#150](https://github.com/crislobos14-art/JJK5e/pull/150). La [auditoría generada](INNATE_SPELL_AUDIT.md) contiene el inventario y las verificaciones posteriores. Los casos indicados como pendientes se conservan tal como se registraron.

## Cursed Technique Overhaul — Hair Manipulation (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Hair Manipulation» (Scorpion Hair, Drill Hair, Aircraft Hair, Hair Spray, Silken Strand Execution Ground) y sus dotes (Scorpion Tactics, Mega-Drill, Air Bomber); *CT Reversals*, «Doll Hairs».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Drill Hair · «This attack deals 1d6 + your CE modifier» | El disparo usaba la tabla de la explosión: 5d6 a nivel 6, 8d6 a 11 y 10d6 a 18 | Sin `dmgScale` en el disparo; solo escala la explosión | Datos y test |
| Hair Spray · «The melee reach of your techniques increases by 5 ft» | Solo una nota | Los ataques cuerpo a cuerpo de Hair Manipulation suman 5 pies de alcance si el usuario tiene Hair Spray | Simulación |
| Dote Mega-Drill · «5 ft wide, 80 ft long line … half … 8d10 at 6th level and becomes 10d10 at 11th» | Sin plantilla, sin mitad con éxito explícita y sin escalado | Línea de 80 × 5 pies, mitad con éxito y `dmgScale` 6d10 / 8d10 / 10d10 | Datos y test |

Datos revisados sin cambios: Scorpion Hair (+1 por nivel), Aircraft Hair (6d8 → 10d8; Jet: X = modificador), la dote Air Bomber (Copter Frenzy de 5 EM) y el dominio. Sigue en manos del DJ: Scorpion Tactics (reacción, agarre, +mod una vez por turno), el daño por impacto de Jet Crash, el daño por ataques de oportunidad de Helicopter, los usos de Doll Hairs (2 × modificador a través del pelo implantado) y el daño por movimiento del dominio.

Pendiente en Foundry real: a nivel 11, comprobar el alcance de 15 pies de Scorpion Hair en la tarjeta y la plantilla de Mega-Drill.

## Cursed Technique Overhaul — Heart Catch (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Heart Catch» (Hands of Love, Handy, Hand Shield, Cutie Honey, Lover's Grasp) y sus dotes (Lover's Embrace, Handy Dandy, Maximum: Love at First Sight); *CT Reversals*, «Fine Line».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Hands of Love · «you create a pair of translucent hands … You can replace any attacks … with an attack from your Love Hands» | Los golpes y agarres con las manos se usaban sin crearlas | `needsEffect: Love Hands` en el golpe y el agarre | Simulación |
| Hand Shield · «Alternatively, you can have each hand guard a different target to grant them half cover» | Solo existía la cobertura de tres cuartos | Nueva actividad para dos criaturas con +2 a CA y a salvaciones de DES | Datos y test |
| Dote Maximum: Love at First Sight · «instantly put a creature you can see under the effects of Cutie Honey» | La actividad (8 EM) no aplicaba nada | Aplica el hechizo de Cutie Honey (salvación de SAB al inicio de cada turno), sin golpe ni restricción | Datos y test |

Datos revisados sin cambios: Fine Line (5d6, cono de 30 pies, asustado), Cutie Honey, Handy y el dominio. Sigue en manos del DJ: el dado desarmado de las manos, la CA y los PG de las manos, el 1d6 por turno de Lover's Embrace a criaturas agarradas, la plataforma de Handy Dandy y el impacto seguro del dominio.

Pendiente en Foundry real: crear las manos y golpear; probar la cobertura de ½ en dos aliados y Love at First Sight sobre un PNJ.

## Cursed Technique Overhaul — Illusive Mirage (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Illusive Mirage» (Cursed Illusion, Self Distortion, Object Distortion, Illusive Terrain, House of Mirrors) y sus dotes (Funny Faces, Cursed Tracking); *CT Reversals*, «Materialization».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Cursed Illusion · «At 6th level, you can target a number of creatures up to your Cursed Energy modifier … spending 2 CE for each» | El valor de escalado llegaba a 2 × modificador desde el nivel 1 y siempre había 1 objetivo | Un objetivo antes del nivel 6; desde el 6, hasta el modificador; el número de objetivos sigue al valor de escalado | Test de la fórmula |
| Materialization · «disadvantage on Intelligence, Wisdom, and Charisma checks and saves» | Faltaba la desventaja en salvaciones de CAR | Añadida (Midi-QOL) | Datos y test |

Sigue en manos del DJ: el rasgo de nivel 6 de Cursed Illusion (desventaja en salvaciones mentales y perder concentración), la repetición de la salvación de Materialization, Phase Fist, el tamaño en Object Distortion y las dotes Funny Faces y Cursed Tracking.

Pendiente en Foundry real: a nivel 6 con modificador +3, comprobar que el diálogo ofrece hasta 3 objetivos (6 EM).

## Cursed Technique Overhaul — Inverse (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Inverse» (Inversion, Extreme Opposites, Break the Strong, Quick Inversion, Synesthesia); *CT Reversals*, «Power Inversion». No tiene dotes propias en V.6.

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Inversion · «damage limit equals your proficiency bonus times your Cursed Energy score, and the threshold … times your Cursed Energy modifier» | El efecto Inverse estaba vacío: el daño recibido no se invertía | En `dnd5e.calculateDamage`, con Inverse activo el daño por encima del umbral pierde el umbral y el de debajo pasa a límite − daño (sin cambios si sale negativo). Se reparte entre los tipos de daño | Ejemplos del manual (90 → 70, 10 → 90) y simulación |
| Power Inversion · «when you deal damage, it is modified based on a set damage limit and a threshold» | El efecto estaba vacío | La misma aritmética sobre el daño que aplica el usuario desde su tarjeta | Ejemplo del manual (100 → 80) |

Sigue en manos del DJ: Extreme Opposites (el manual no dice si va antes o después de la inversión), las ventajas de Break the Strong, las reacciones extra de Quick Inversion y los sentidos del dominio. Con daño que no pasa por `calculateDamage` (escrito directo en la hoja) no hay inversión.

Pendiente en Foundry real: activar Inverse y aplicar un golpe pequeño y otro grande desde la tarjeta. Con Power Inversion, golpear a un PNJ y comprobar el daño final.

## Cursed Technique Overhaul — Laplace's Demon (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Laplace's Demon» (Demonic Intellect, Future and Past, Overload, Imaginary Demon Brain, Laplace Threshold) y sus dotes (Combat IQ, Hyper-Intellect, Calculate Scenario); *CT Reversals*, «Chaos Theory» y «Butterfly Effect».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Demonic Intellect · «You can spend 2 CE to take an action as a reaction» (mientras dura el overclock) | La reacción se usaba sin activar Demonic Intellect | `needsEffect: Overclocked` | Simulación |
| Dote Combat IQ · «when using Demonic Intellect … You can spend 1 CE to gain an additional reaction» | Igual | `needsEffect: Overclocked` | Simulación |

Datos revisados sin cambios: Future and Past (tiradas de adivinación automáticas desde la 2.23.1), Overload, Imaginary Demon Brain, el −2 acumulable del dominio, Chaos Theory (INT al ataque en vez de bajar la CA) y Butterfly Effect. Sigue en manos del DJ: la dote 2000 IQ de Demonic Intellect, los +1 de INT de Hyper-Intellect a niveles 6, 11 y 18 (hoy solo suma +3), y el resto de Combat IQ y Calculate Scenario.

Pendiente en Foundry real: intentar la reacción sin y con Demonic Intellect activo.

## Cursed Technique Overhaul — Miracle (relevo de Claude, revisión sin cambios)

Fuentes: *JJK 5e V.6*, «Miracle» (Little Miracles, Blind Luck, Miraculous Outcome, Deadly Miracle, Fated for Fortune, Luck of the Draw); *CT Reversals*, «Calamity».

Revisado contra el manual sin cambios: el contador de Milagros (máximo 6; +1/+2/+3 por nivel), Blind Luck (Xd4 + competencia o Xd6 + 2 × competencia con reacción), los dados de Miraculous Outcome (d6/d8/d10), el coste de 2 Milagros + 2 EM y la ventaja en salvaciones de muerte de Deadly Miracle, y las marcas de Calamity. Sigue en manos del DJ: detectar cuándo se presencia un milagro, el umbral de nivel 11 de Deadly Miracle, el crítico de Fated for Fortune y el coste de 2d20 y el límite infinito del dominio.

## Cursed Technique Overhaul — Missile Fist (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Missile Fist» (Missile Impact, Devastating Barrage, Unrelenting Fury, Maximum: Brutal Bombardment, Unrelenting Ring of Spirit) y sus dotes (Armored Missile Fist, Titan's Grasp, Exploding Fighting Spirit); *CT Reversals*, «Leg Aegis».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Missile Impact · «spend 1 cursed energy as a bonus action … Until the end of your turn, you can replace any of your attacks with a Missile Fist» | La versión gratuita se usaba sin activar los puños | Al activar se crea «Missile Fists (active)», que se borra cuando pasa el turno; la versión gratuita lo exige | Simulación |
| Brutal Bombardment · «spend cursed energy up to your CE modifier to increase the damage by 3d8 per CE spent» | La EM extra estaba en la actividad de salpicadura, sin coste (`ceSteps` vacío): el escalado era gratis | La ola principal escala hasta el modificador con 1 EM por paso y +3d8; la salpicadura copia el valor sin cobrar | Datos y test |

Datos revisados sin cambios: el escalado y alcance de Missile Fist, Devastating Barrage (hasta el modificador), Unrelenting Fury, Leg Aegis (hasta 2 × modificador, 10 PG por EM), Armored Missile Fist (+2 CA), Titan's Grasp y Exploding Fighting Spirit. Sigue en manos del DJ: agarrar o apresar en vez de dañar, los ataques por acción de Unrelenting Fury, los PG del Leg Aegis al empezar el turno y el daño de Missile Fist en golpes desarmados de Armored Missile Fist.

Pendiente en Foundry real: activar Missile Impact en combate, usar la versión gratuita, pasar el turno y comprobar que deja de estar disponible.

## Cursed Technique Overhaul — Moon Dregs (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Moon Dregs» (Lunar Jellyfish, Poisonous Cursed Energy, Noxious Poison, Cleansing of Purity, Liberation Rite of Water and Land) y sus dotes (Adorable Poison Jar, Maximum: Crippling Neurotoxin, Immortal Jellyfish); *CT Reversals*, «Sun Dregs: Solar Jellyfish / Anti-Venom Cursed Energy».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Lunar Jellyfish · «summon a Jellyfish shikigami, which lasts for 8 hours» | La invocación con EM duraba 1 minuto y la gratuita no tenía duración | Ambas duran 8 horas | Datos y test |

Datos revisados sin cambios: el escalado de Poisonous Cursed Energy (2d6 → 6d10), Noxious Poison (envenenado y agotamiento temporal), las dotes Adorable Poison Jar y Crippling Neurotoxin, y Anti-Venom (4d6 radiante). Sigue en manos del DJ: el actor de Moon Dregs y Sun Dregs (no hay actividad `summon`), no tener ambos invocados antes del nivel 18, el tiempo de espera tras su destrucción, la cobertura de Noxious Poison y las mejoras de Cleansing of Purity.

## Cursed Technique Overhaul — New Shadow Style (relevo de Claude)

Fuentes: *JJK 5e V.6*, «New Shadow Style» (Simple Domain, Batto Sword Draw, Evening Moon Sword Drawing, Moonlight Veil, Perfect Shadow Style) y sus dotes (First Strike, Maculation, True New Shadow Style, Instantaneous Attack). No tiene reversión.

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Perfect Shadow Style · «Simple Domain costs no cursed energy» | El Simple Domain seguía costando 4 EM | Flag genérico `freeItems` en el rasgo: los objetos listados cuestan 0 EM (`activityCost` y `activityEnergyProfile`) | Simulación |
| Evening Moon Sword Drawing · «When a creature willingly moves in or out of your Simple Domain» | La interceptación se usaba sin Simple Domain activo | `needsEffect: Simple Domain`; las puertas por nombre aceptan variantes como «Simple Domain (15 ft)» | Simulación |

Datos revisados sin cambios: los usos gratis y el área de 15 pies del Simple Domain de la técnica, Batto, el escalado de Evening Moon (hasta el modificador), Moonlight Veil y Maculation. Sigue en manos del DJ: mover el Simple Domain, el alcance de 60 pies, los ataques libres de Perfect Shadow Style y los PG extra de True New Shadow Style.

Pendiente en Foundry real: con Perfect Shadow Style, activar Simple Domain y comprobar que no descuenta EM y que la barrera se crea igual.

## Cursed Technique Overhaul — Pain Killer (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Pain Killer» (Pain Killer, Practiced Hands, Pain Breaker, Analgesic, Medical Clinic) y sus dotes (Long Lasting Medicine, Maximum: Panacea, Dull Pain); *CT Reversals*, «Killer Pain / Pain Maker».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Killer Pain · «spend CE up to your CE modifier to cause them to take 5 additional psychic damage from any source of damage for every 2 CE spent» | El efecto estaba vacío; el valor de escalado llegaba al modificador entero (hasta 2 × modificador de EM) | Valor máximo ⌊modificador / 2⌋. El efecto `killerPain` añade 5 psíquico por paso a cada daño, en `preCalculateDamage` (así cuentan las resistencias) | Simulación |

Datos revisados sin cambios: Pain Killer, Practiced Hands, Analgesic, el dominio y las dotes Long Lasting Medicine y Dull Pain. Sigue en manos del DJ: detener el daño continuo, quitar condiciones con Pain Breaker, Panacea (quedarse a 10 PG) y los extras de Pain Maker.

Pendiente en Foundry real: aplicar Killer Pain con valor 2 y golpear al objetivo desde una tarjeta: debe sumar 10 psíquico.

## Cursed Technique Overhaul — Paralyzing Gaze (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Paralyzing Gaze» (Immobilizing Eyes, Peripheral Vision, Reactive Eye Movement, Maximum: Paralyzing Gaze, Chamber of Fractured Reflections) y sus dotes (Destructive Gaze, Immobilized Limbs, Eye Drops); *CT Reversals*, «Energizing Gaze».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Peripheral Vision · «you instead spend a Full-Turn Action … to affect a number of creatures up to your Cursed Energy modifier, spending 1 CE for every creature beyond the first» | Era una acción normal de 1 EM con tantos objetivos como el modificador, aunque se pagara menos | Acción de turno completo; 2 EM por la primera criatura (el coste de Immobilizing Eyes) + 1 por cada extra; un objetivo por valor de escalado | Datos y test |

Datos revisados sin cambios: Immobilizing Eyes (los usos del objeto son los PG de los ojos), Reactive Eye Movement, el Máximo, Energizing Gaze y las dotes Destructive Gaze, Immobilized Limbs y Eye Drops. Sigue en manos del DJ: el daño a los ojos según cuánto supere la salvación y el cambio de objetivo del dominio.

Pendiente en Foundry real: usar Peripheral Vision con valor 3 en combate: 4 EM, 3 objetivos y que gaste la acción, la acción adicional y el movimiento.

## Cursed Technique Overhaul — Prayer Song (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Prayer Song» (Prayer, Marcado, Caesura, Crescendo, Dance Dance Revolution) y sus dotes (Fortissimo, Cadence, Maximum: Double Time); *CT Reversals*, «Sad Song».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Caesura · «As a reaction while dancing» | Se usaba sin Prayer activo | `needsEffect: Prayer` (acepta «Prayer (turn N)») | Simulación |
| Sad Song · «you can stop using your technique … to enter this new sad form» | Se podía empezar Prayer durante Sad Song | `blockedBy: Sad Song` en el inicio de Prayer | Simulación |
| Dote Fortissimo · «Once per turn, when you hit … while Prayer is active, you can spend 3 CE to deal maximum damage» | Era una acción de 3 EM sin requisito | Opción al golpear (activación especial) que exige Prayer | Datos y test |

Datos revisados sin cambios: el contador de compases de Prayer (efecto por turno aplicado por el módulo), Marcado, Crescendo, Cadence y la dote Double Time. Sigue en manos del DJ: el daño máximo de Fortissimo, la repetición de Caesura, los efectos de Crescendo sobre el rival y la EM recuperada con Sad Song.

## Cursed Technique Overhaul — Puppet Manipulation (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Puppet Manipulation» (Ultimate Mechamaru y los rasgos de marioneta, Lesser/Advanced/Absolute Puppet, Puppet Show) y sus dotes (Puppet Armor, Communication Puppets, Maximum: Ultimate Puppet); *CT Reversals*, «Severed Strings».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Dote Puppet Armor · «you can wear one of your puppets … and also increases your AC by 2» | La actividad no aplicaba nada | Efecto propio de +2 a la CA | Datos y test |

Datos revisados sin cambios: los costes de invocación (1/3/6/10 EM), Energy Cannon y Volley, Deflect Missiles y Severed Strings (salvación de EM al final de cada turno). Sigue en manos del DJ: crear los actores de marioneta con sus rasgos (no hay actividad `summon`), los PG temporales de Puppet Armor, Communication Puppets, Ultimate Puppet y las acciones forzadas del dominio.

## Cursed Technique Overhaul — Ratio (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Ratio» (Critical Focus, Ratio, Collapse, Improved Ratio, Golden Ratio) y sus dotes (Focused Attacks, Weapon Breaker, Maximum: Deadly Ratio); *CT Reversals*, «Inverse Ratio».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Critical Focus / Ratio / Collapse / Improved Ratio · «an additional damage dice on a critical hit» … «2 / 3 / 4 additional damage dice» | La nota pedía escribir los dados extra en cada arma a mano | Cada rasgo suma +1 a `flags.dnd5e.meleeCriticalDamageDice` (1, 2, 3 y 4 dados en total) | Datos y test |
| Improved Ratio · «you now roll 2d10 … spend additional CE up to your Cursed Energy modifier to roll an additional d10» | Ratio escalaba hasta modificador + 1 desde el nivel 3 | Antes del nivel 11, un solo d10; desde el 11, 2d10 + 1 por EM hasta el modificador | Test de la fórmula |

Datos revisados sin cambios: el rango crítico (19) de Critical Focus y Focused Attacks, Collapse, Inverse Ratio, Weapon Breaker y Deadly Ratio. Sigue en manos del DJ: los dados extra en ataques a distancia o de técnica (el flag de dnd5e solo cubre armas cuerpo a cuerpo), convertir en crítico con 3 o 7, los +5 dados del dominio y las extremidades de Deadly Ratio.

Pendiente en Foundry real: con un personaje de nivel 6, hacer un crítico cuerpo a cuerpo y comprobar 3 dados extra.

## Cursed Technique Overhaul — Regalia (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Regalia» (Regalia, Cursed Wave, Divine Protection, Soul Bound Treasure, Cursed Soul Armory) y sus dotes (Celestial Raiment, Maximum: Instrumentalization, Regalia Versatility); *CT Reversals*, «Riches to Rags».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Regalia / Cursed Wave · ataques con la Regalia manifestada | El daño necrótico y Cursed Wave se usaban sin manifestarla | `needsEffect: Regalia` | Simulación |

Datos revisados sin cambios: el bonus +1/+2/+3/+4 por nivel, el escalado del daño necrótico, la reserva de PG de Divine Protection, Soul Bound Treasure, Celestial Raiment e Instrumentalization (daño al alma). Sigue en manos del DJ: el arma concreta de la Regalia (el bonus se aplica a todo ataque cuerpo a cuerpo con arma), Riches to Rags (inutilizar un arma maldita), el retorno tras flotar y el dominio.

## Cursed Technique Overhaul — Retrograde (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Retrograde» (Reversion, Regression, Enhanced Reversion, Invert Causality, Requiem of Retrograde); *CT Reversals*, «Prograde».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Prograde, Certain Defeat · «The first time the creature takes damage … each round, they take a number of d10s in necrotic damage equal to your proficiency bonus» | El daño había que tirarlo a mano | La primera vez por asalto que recibe daño, el DJ tira (competencia)d10 necrótico y lo aplica (sin encadenarse) | Simulación |
| Prograde, Certain Victory | La actividad no aplicaba ningún efecto | Efecto «Certain Victory» de 1 minuto que marca a la criatura | Datos y test |

Datos revisados sin cambios: Reversion, Regression, Enhanced Reversion, Invert Causality y el dominio. Sigue en manos del DJ: el disparo de Certain Defeat al fallar una salvación, las reglas de ventaja de Certain Victory, una sola declaración a la vez, los +2…+5 de Reversion y el daño al atravesar en Regression.

Pendiente en Foundry real: declarar Certain Defeat sobre un PNJ y golpearlo dos veces en el mismo asalto: solo el primero añade necrótico.

## Cursed Technique Overhaul — Rockstar (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Rockstar» (Sound Amplification, Jacked Audio, Resonating Music, Maximum: Epic Solo, Hall of Fame) y sus dotes (Emotional Melodies, Musical Climax, Rock Squad); *CT Reversals*, «Smooth Jazz».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Epic Solo · «additional 2d10 thunder … spend additional cursed energy up to half your proficiency bonus to deal an additional 2d10 thunder per CE» | Con `JJKSCALING` = 1 + pasos, sin EM extra daba 4d10; el valor de escalado llegaba a 8 + ⌈competencia / 2⌉ | Bonus `(2 × JJKSCALING)d10` (2d10 base) y valor máximo 1 + ⌊competencia / 2⌋ | Datos y test |
| Dote Emotional Melodies · «They can repeat the save at the beginning of their turn»; Sad Vibes · «fall prone and their speed becomes 0» | La salvación se repetía al final del turno; Sad Vibes no dejaba la velocidad a 0 ni se podía repetir | OverTime al inicio del turno; Sad Vibes con velocidad × 0 y su propia salvación | Datos y test |

Datos revisados sin cambios: el escalado de Sound Blast, el alcance, Jacked Audio, Resonating Music, Smooth Jazz (ensordecido e inmune al trueno), Musical Climax y el dominio. Sigue en manos del DJ: Angry Vibes (berserk), una sola vibra a la vez, el daño de aura del solo, Rock Squad y la concentración de Smooth Jazz.

## Cursed Technique Overhaul — Rot (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Rot» (Rotten Blood, Rot Techniques, Decay, Scarlet Rot, Maximum: Wing King, Mind Palace of Corrupted Ego) y sus dotes (Blood Production, Condensed Decay, Wing King Improvement, Blackened Blood); *CT Reversals*, «Lifeblood».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Rotten Blood · «When you have less than your hit point maximum … an additional 1d8 acid damage once per turn» | Consumía un uso del objeto (1 por descanso largo): solo funcionaba una vez al día, también con los PG al máximo | Sin uso por descanso; nuevo flag `needsHurt` la rechaza con los PG al máximo | Simulación |
| Rot Techniques, Crimson Rain · «taking 1d10 piercing and 2d10 acid damage» | Solo 1d10 de ácido | 1d10 perforante + 2d10 ácido | Datos y test |

Datos revisados sin cambios: el resto de Rot Techniques (costes de EM y PG, nivel de desbloqueo), Blood Shield (2 PG por EM), Decay, Scarlet Rot, Wing King y las dotes. Sigue en manos del DJ: las bolsas de sangre como fuente alternativa, Lifeblood (curar en vez de dañar), la reducción de PG máximos de Decay y los PG ajenos del dominio.

## Cursed Technique Overhaul — Schrift X (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Schrift X» (Piercing Schrift, X-Axis Shot, Cursed Mark, Intangibility, Divine Sight) y sus dotes (Piercing Burst, Cursed Seal Expert, Maximum: Sancrosanct); *CT Reversals*, «Schrift Y / Y-Axis Block».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Schrift Y · «attacks as if all creatures are behind half cover. At 11th level … three quarters cover» | La penalización usaba `@details.level` del objetivo, no el nivel del lanzador | `JJKORIGINLEVEL` (nivel del lanzador) | Datos y test |
| Intangibility · «While Intangibility is active, you cannot use your innate technique features» | Se podían usar | `noTechnique` en el efecto; Sancrosanct mantiene su propio efecto sin ese bloqueo | Datos y test |

Barrido general: entre los efectos que se aplican a otras criaturas solo hay otro que lee datos del objetivo (`@prof` en Severe burns de Maximum: Conflagration), y queda fuera porque Conflagration está en la rama `codex/black-box-followup`. Sigue en manos del DJ: X-Axis Shot (impacto automático), las marcas de Cursed Mark, Crippling Mark de Cursed Seal Expert, Piercing Burst y Y-Axis Block.

## Cursed Technique Overhaul — Seance (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Seance» (Seance, Blessing of the Grateful Dead, Ritual of Resurrection, Maximum: Black Seance, Seance Parlor) y sus dotes (Bestial Seance, Perfect Ritual, Cling to Life); *CT Reversals*, «Possession».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Seance · «As a Full Turn Action»; Ritual of Resurrection · «a Full Turn Action … every turn»; Possession · «As a full turn action» | Eran acciones normales: dejaban libres la acción adicional y el movimiento | Activación especial «Full-turn action», que el módulo reconoce (`isFullTurn`) | Datos y test |

Datos revisados sin cambios: 2 EM por información, el mantenimiento de 1 EM, los PG temporales de Blessing of the Grateful Dead, la sobrecarga de Black Seance, el dominio y la dote Perfect Ritual. Sigue en manos del DJ: copiar rasgos y puntuaciones del muerto, la salvación de alma, la Bestial Seance y Cling to Life.

## Cursed Technique Overhaul — Shrine (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Shrine» (Dismantle, Cleave, Divine Flame Open, Slicing and Severing, Malevolent Shrine) y sus dotes (Spiderweb, Chainsaw Dismantle, Disassembly, Maximum: World Cutting Slash); *CT Reversals*, «Assemble».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Assemble · «spend cursed energy up to twice your CE modifier … regain 2d8 hit points per 2 cursed energy» | El valor de escalado llegaba a 2 × modificador (hasta 4 × modificador de EM) | Valor máximo = modificador; el aumento de nivel 18 conserva su proporción | Test de la fórmula |

Datos revisados sin cambios: Dismantle (hasta competencia EM), Cleave (hasta 10), Divine Flame Open (hasta 2 × competencia, 1d12 por EM), Slicing and Severing, el dominio y las dotes. Sigue en manos del DJ: la ventaja contra quien no ve Dismantle, el rango crítico por nivel, la adaptación de Cleave a la resistencia, la reacción de Chainsaw Dismantle y los miembros heridos de Assemble.

## Cursed Technique Overhaul — Sky Manipulation (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Sky Manipulation» (Sky Shape, Sky Armor, Sky Shape Improvement, Thin Ice Breaker, Heaven's Gate) y sus dotes (Cloak of Invisibility, Spatial Shatter, Maximum: Hurricane); *CT Reversals*, «Sky Destruction».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Dote Spatial Shatter · «make an attack on your turn into a melee cursed energy attack roll» | Gastaba la acción entera | Sustituye un ataque (activación especial) | Datos y test |

Datos revisados sin cambios: Sky Shape (+4 CA), Sky Armor (CA 11 + mod + competencia y vuelo), Thin Ice Breaker (2 × mod d10), Sky Destruction (falla por 5: aturdido), Cloak of Invisibility y Hurricane. Sigue en manos del DJ: redirigir ataques, el miembro atascado, la desventaja de Thin Ice Breaker en vuelo, el daño por choque de Sky Destruction y la caída del dominio.

## Cursed Technique Overhaul — Solo Forbidden Zone (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Solo Forbidden Zone» (Forbidden Zone, Bless, Ritual Dance, Maximize Output, Hallowed Zone) y sus dotes (Blessing of Combat, Blessing of Resilience, Maximum: Shrine of The Gods); *CT Reversals*, «Depletion Zone».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Ritual Dance · «as a Full Turn Action (Action + Bonus Action + Movement)» | Era una acción normal | Activación de turno completo | Datos y test |

Datos revisados sin cambios: Forbidden Zone, Bless, el +5 por EM de la Ritual Zone (`5 × JJKSCALING`, el valor es la EM gastada), el límite de modificador + competencia, Maximize Output y Depletion Zone. Sigue en manos del DJ: la EM temporal de los aliados, el límite extra de EM, el sellado de la zona y la EM perdida en Depletion Zone.

## Cursed Technique Overhaul — Star Dictator (relevo de Claude, revisión sin cambios)

Fuentes: *JJK 5e V.6*, «Star Dictator» (Minor Star Shikigami, Pseudo-Domain Constitution, Major Star Shikigami, Army of the Dictator, Divine Mandate) y sus dotes (Judicial Amputation, Tyrant Shikigami, Domineering Shikigami); *CT Reversals*, «Star Guardian».

Revisado contra el manual sin cambios: 1 EM por estrella menor hasta la competencia, el dado del pseudo-dominio por estrella (d6 → d8 → d10) con salvación de DES a mitad, la estrella mayor (6 EM), Judicial Amputation (tabla de extremidades automática) y los tamaños de Tyrant Shikigami. Sigue en manos del DJ: los actores de las estrellas (no hay actividad `summon`), el radio según las estrellas en órbita, el pseudo-dominio especial, el anti-dominio de Star Guardian y el dominio.

## Cursed Technique Overhaul — Star Rage (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Star Rage» (Virtual Mass Increase, Improved Duration, Virtual Mass Improvement, Virtual Mass Mastery, Event Horizon) y sus dotes; *CT Reversals*, «Virtual Mass Decrease».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Virtual Mass Increase · «for a number of rounds equal to your Cursed Energy modifier»; Improved Duration · «twice … three times at 11th level and four at 18th» | El efecto no tenía duración: duraba para siempre | Flag `virtualMass`: duración = modificador × (1/2/3/4 por nivel) asaltos | Función y simulación |
| Virtual Mass Increase · «You can only activate this technique again after the full duration has passed»; Decrease · «cannot be used with Virtual Mass Increase» | Se podía renovar y combinar | `blockedBy` con «Virtual Mass» y «Mass Decrease» | Simulación |
| Virtual Mass Decrease · «spend twice as much Cursed energy … lasts double your current time limit» | Escalado hasta 99 y sin duración | Valor máximo = 2 × el de Increase; duración doble | Datos y test |

Datos revisados sin cambios: los límites por nivel de Increase (2/3/4 × modificador) y el +1 al daño por masa. Sigue en manos del DJ: el dado desarmado por masa, Mass Impact, el tamaño para agarrar, la ventaja de Increased Strength y los críticos de Mastery.

## Cursed Technique Overhaul — Starlight Symphony (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Starlight Symphony» (Cursed Fog, Kitsune Creation, Living Fog, Inari, Heaven and Earth) y sus dotes (Fox Fire, Maximum: Fog of Exorcism, Enduring Shikigami); *CT Reversals*, «Dark Fog».

| Habilidad y regla | Fallo reproducido | Corrección | Validación |
|---|---|---|---|
| Cursed Fog · «You create 10 feet of fog around yourself for each cursed energy» | La plantilla era siempre de 10 pies; había que agrandarla a mano | Flag genérico `radiusPerStep`: el radio = 10 pies × valor de escalado (en `preActivityConsumption`) | Simulación |
| Dark Fog · «up to twice your Cursed Energy modifier … 10 feet of fog for every 2 cursed energy … four times at 6th level» | El valor llegaba a 2 × modificador (el doble de EM) y el radio no crecía | Valor máximo = modificador (2 × desde el nivel 6) y radio por paso | Test de la fórmula |
| Inari · «as a full turn action … Inari disappears after 1 minute» | Acción normal sin duración | Turno completo y 1 minuto | Datos y test |

Datos revisados sin cambios: Kitsune Creation (2 EM, hasta competencia), Living Fog, el dominio y las dotes Fox Fire y Fog of Exorcism. Sigue en manos del DJ: los zorros e Inari como actores, la invisibilidad extra de Living Fog y Enduring Shikigami.

Nota de rama: el PR #148 se fusionó antes de sus 5 últimos commits (Sky Manipulation, Solo Forbidden Zone, Star Dictator y Star Rage); esta rama los incluye. El agregado `data/` ya no lleva `_key` en los efectos.

## Cursed Technique Overhaul — Straw Doll Technique (relevo de Claude, revisión sin cambios)

Fuentes: *JJK 5e V.6*, «Straw Doll Technique» (Nail Projectile, Resonance, Hair Pin, Improved Resonance, dominio); *CT Reversals*, «Cursed Doll Transformation».

Revisado contra el manual sin cambios: los clavos (contador del panel, 24 al empezar), las tres piezas de Resonance con sus dados, el aturdimiento de la pieza mayor (el daño se aplica aunque salve), Hair Pin (dados de detonación en el panel) e Improved Resonance. Sigue en manos del DJ: el umbral de daño de cada pieza, perder las reacciones con la pieza mediana, el alcance largo de 60 pies y el ¼ de daño compartido de Cursed Doll Transformation (el módulo no sabe qué criatura está vinculada).

## Cursed Technique Overhaul — Technique Extermination (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Technique Extermination» (Extinguishment, Angel's Blessing, Improved Extinguishment, Maximum: Jacob's Ladder); *CT Reversals*, «Technique Ignition».

- **Extinguishment / Jacob's Ladder:** el manual dice que el objetivo que falla «pierde la capacidad de usar energía maldita» durante 1 minuto. El efecto solo llevaba la repetición de la salvación. Ahora lleva `noCE`, el mismo bloqueo que ya usan otros efectos del módulo, y se cancelan las actividades que cuestan EM mientras dure.
- Sigue en manos del DJ: suprimir las herramientas malditas (6.º), la desventaja de no muertos y espíritus en Jacob's Ladder y la subida de un tramo del dado de daño de Technique Ignition (el efecto solo suma el modificador de EM a los ataques de técnica).
- Revisado sin cambios: Angel's Blessing (vuelo y resistencia radiante).

## Cursed Technique Overhaul — Teleportation (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Teleportation» (Teleport, Improved Teleport, Mastered Teleport, Improved Marking, dominio); *CT Reversals*, «Grounding».

- **Improved Marking (11.º):** el manual sube las marcas a 3 × mod. de EM, pero los usos de Teleport (que cuentan las marcas) se quedaban en 2 × y la nota pedía subirlos a mano. Ahora el máximo es `(2 + floor(min(@details.level, 11) / 11)) × mod. de EM`.
- Sigue en manos del DJ: marcar como acción gratuita desde el 11.º, la duración de una semana de las marcas desde el 6.º (el efecto dura 12 horas) y comprobar que nadie te ve antes de teletransportarte.
- Revisado sin cambios: el alcance de 500 pies que pasa a (mod. de EM + competencia + nivel) × 100 en el 3.º, la reacción, Mastered Teleport y Grounding (velocidad 0 con salvación de EM al final de cada turno).

## Cursed Technique Overhaul — Tool Manipulation (relevo de Claude), y dotes de Teleportation y Technique Extermination

Fuentes: *JJK 5e V.6*, «Tool Manipulation» (Guided Control, Floating Tool, Wind Scythe, Tool Improvement) y las dotes de técnica de Teleportation y Technique Extermination; *CT Reversals*, «Creature Manipulation».

- **Nuevo `flags.jjk5e.costWithItem`:** `{ actividad: { items: [nombres], cost?, minusCEMod? } }`. Si el actor tiene uno de esos rasgos, el coste base baja a `cost` o se reduce en el mod. de EM (mínimo 1).
- **Floating Tool:** cuesta 1 EM con Floating Tool Improvement (antes siempre 2; el nombre decía «1 CE at 6th»).
- **Perfected Teleport (dote):** teletransportarse cuesta 1 EM (Teleport, la reacción de Improved Teleport y el teletransporte forzado de Mastered Teleport) y lanzar Teleport cuesta 8 − mod. de EM. Antes había que ajustarlo a mano.
- **Blessed Blow (dote):** era una acción sin escalado. Ahora es un añadido «al impactar» (activación especial) que sube 1d12 por cada EM extra, hasta gastar en total tu mod. de EM.
- **Sword of Michael (dote):** su efecto «Extinguished» también lleva `noCE`, igual que Extinguishment.
- Sigue en manos del DJ: la duración de 1 hora por EM de Guided Control (el efecto dura 1 hora), el +1 EM de Wind Scythe lanzado desde una Floating Tool y el empuje.
- Revisado sin cambios: Wind Scythe (3d10, 6d10 y derribo en el 11.º), Creature Manipulation, Eyes in the Skies, Tools of the Craft, Tsukumogami, Offensive Shunt, Soul Swap y las dotes de Straw Doll Technique.

## Cursed Technique Overhaul — Triple Core (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Triple Core» (First Core, Triple Threat, Upgraded Form, Core Exhaustion, dominio) y sus dotes de técnica; *CT Reversals*, «Core Reversal».

- **Divebomb:** el manual da +10 pies de velocidad por EM gastada. El efecto usaba `10 × (JJKSCALING + 1)`, pero `JJKSCALING` ya es la EM gastada (1 + pasos extra), así que daba 10 pies de más. Ahora es `10 × JJKSCALING`.
- **Maximum: Blitz (dote):** «en su lugar» +15 pies por EM y +4 a la CA. Antes era un interruptor de +4 CA que se sumaba al +2 de Divebomb (+6) y dejaba la velocidad igual. Ahora el efecto de Divebomb lleva `flags.jjk5e.itemSwap`: si tienes la dote, sus valores pasan a `15 × JJKSCALING` y `+4`. Se quitó el interruptor.
- **Unblockable Blows:** cuesta 1 EM fija; tenía el escalado activado sin coste por paso.
- **Nuevo `flags.jjk5e.itemSwap`** `{ item, values: { clave: valor } }`: un rasgo propio cambia esos valores al crear el efecto.
- **Nuevo `flags.jjk5e.durationPerScaling`** (rondas por EM gastada). Lo usa **Guided Control** (Tool Manipulation): el imbuido dura 1 hora por EM gastada (antes siempre 1 hora).
- Sigue en manos del DJ: el daño extra por moverse en línea recta (Divebomb y Blitz), una sola forma activa a la vez y perder la forma una semana con Core Exhaustion.
- Revisado sin cambios: Energy Blast (2d6 por EM hasta el mod.), Defensive Form (PG temporales = 2 × EM actual), Upgraded Form, Core Reversal, Fortress, Blast Away y Crippling Strikes.

## Cursed Technique Overhaul — Voracity (relevo de Claude)

Fuentes: *JJK 5e V.6*, «Voracity» (Hunger of the Accursed, Regurgitation, Digestion, Maximum: Body of the Devourer, dominio) y sus dotes de técnica; *CT Reversals*, «Indigestion».

- **Digestion (6.º):** Hunger of the Accursed y Regurgitation cuestan 1 EM menos. Antes había que ajustarlo a mano; ahora lo aplica `costWithItem` (3 → 2 y 4 → 3) mientras tengas Digestion.
- Sigue en manos del DJ: qué habilidad se roba y su forma, las 24 horas y el límite de criaturas desde el 6.º, las ventajas de Digestion (Efficiency, Output, Speed, Reinforcement, Instinct), la hoja de Body of the Devourer y los PG temporales de Gourmand.
- Revisado sin cambios: Body of the Devourer (2 × VD en EM, con escalado), Indigestion (velocidad a la mitad y salvación de CON al final del turno), Cannibalism y Necrophage.

## Auditoría global de técnicas — lote 1 (Claude)

Barrido automático de las 81 técnicas y sus dotes (`jjk5e-techniques` y `jjk5e-feats` con `forTechniques`). Se comprobó: coste del nombre frente a `ceCosts`, escalado sin coste por paso, pasos sin escalado, referencias de efectos rotas, salvaciones sin CD ni característica, plantillas sin tamaño, ataques sin daño, `JJKSCALING + 1`, claves de cambio y estados inexistentes, banderas con actividades obsoletas, requisitos de dotes con nombres que no existen y efectos aplicados a otros que leen los datos del objetivo. Cada hallazgo se contrastó con *JJK 5e V.6* y *CT Reversals*.

| Técnica | Fallo | Arreglo |
|---|---|---|
| Disaster Storms | El efecto «Storm Creation (caster)» (+mod. de EM al daño) se aplicaba a todas las criaturas de la tormenta, con su propio modificador. | Nuevo `flags.jjk5e.selfEffects`: el efecto se aplica solo a quien lanza. |
| Fa Jin | Store and Release recuperaba todas las cargas de Jin con un descanso largo; el manual dice que se pierden. | Recuperación `loseAll`. |
| Fa Jin | Instantaneous Movement no ganaba ni gastaba cargas («ajústalas a mano»). | Nuevo `flags.jjk5e.jinUse`: ganar suma una carga y gastar las resta (bloquea si faltan). |
| Idle Transfiguration | La dote Soul Alteration dejaba escalar hasta el mod. de EM sin cobrar la EM extra; no subía a 10 PG por EM en el 11.º y la reacción estaba disponible antes. | `ceSteps`, curación `5 × (1 + floor(min(nivel, 11) / 11))` y reacción desde el 11.º. |
| Cursed Spirit Manipulation | La dote Curse Restoration no subía a 10 PG por EM en el 11.º. | Misma fórmula por nivel. |
| Triple Core | La nota de Core Reversal decía que el DJ cobraba el mantenimiento de Offensive Form, pero ya se cobra solo. | Nota corregida. |

Sin hallazgos en: claves de cambio, estados, salvaciones, plantillas, referencias de efectos, banderas obsoletas y requisitos de dotes.

## Auditoría global de técnicas — lote 2 (Claude)

Barrido de dados y alcances: se compararon los dados y los «aumenta a … en el nivel N» de cada descripción (*JJK 5e V.6*) con las actividades, `dmgScale` y fórmulas por nivel del pack. Las tablas de grado de dado (d10 → d12 → 2d8) y los ejemplos se descartaron.

| Técnica | Fallo | Arreglo |
|---|---|---|
| Disaster Flames (dote Hellscape) | La salvación de la lava hacía 10d8 y no existían los dos ataques de lava. | La salvación pasa a 8d8 (al entrar o empezar el turno en la lava); nueva actividad de ataque de 10d8 a 60 pies. |
| Cursed Transmutation (dote Transmute Aether) | Faltaba el daño de los cubos pequeños. | Nueva actividad de 10d4 necrótico. |
| Esoteric Art (dote Air Brush) | El ataque no subía a 4d10 en el 6.º ni a 5d10 en el 11.º, y figuraba como acción. | `dmgScale` y activación especial (sustituye un ataque). |
| Centipede Shroud (Oomukade Banzai) | Faltaba el +2d10 a los ataques contra criaturas apresadas por los ciempiés. | Nueva actividad de daño adicional (perforante, el manual no da el tipo). |
| Centipede Shroud (dote Dowsing Vibrations) | El efecto daba el +2 al ataque pero no la percepción de temblores. | Percepción de temblores de 100, 150, 200 y 300 pies según nivel. |

## Auditoría global de técnicas — lote 3 (Claude)

Barridos de costes, duraciones, alcances y topes de escalado contra *JJK 5e V.6*. En dnd5e, `consumption.scaling.max` es el **valor** máximo del escalado (1 + EM extra), así que «EM adicional hasta N» se escribe `1 + N`.

| Técnica | Fallo | Arreglo |
|---|---|---|
| Cursed Cannon | Granite Blast, Grape Choux y Granita Lusso permitían 1 EM extra menos que el mod. de EM. | Tope `1 + mod. de EM`. |
| Faceless God | Madness Enhancement permitía 1 EM extra menos que la competencia. | Tope `1 + competencia`. |
| Mythical Beast Amber | Cursed Beam permitía 3 EM extra en vez de 4. | Tope 5. |
| Teleportation (dote Offensive Shunt) | Tope de un paso menos y escalado disponible antes del 6.º. | `1 + competencia` desde el 6.º. |
| Disaster Storms | Storm Creation dejaba gastar 2 EM de más y el radio no crecía. | Tope `1 + competencia`; `radiusPerStep` acepta `{ base, per }` (10 pies + 5 por EM extra). |
| Tool Manipulation | Wind Scythe desde una Floating Tool (+1 EM) no existía. | Actividad de 4 EM con los mismos dados por nivel. |
| Voracity | Las habilidades devoradas duraban 1 hora siempre; el manual da 24 horas desde el 6.º. | Nuevo `flags.jjk5e.durationByLevel` (`[[nivel, rondas], …]`). |
| Blood Manipulation (dote Supernova) | La esfera tenía alcance 10 pies y sin plantilla. | Alcance 30 pies y explosión de 10 pies de radio. |
| Explosive Flesh (dote Bites the Dust) | Sin plantilla de 20 pies y tope `floor(competencia / 2)` en vez de 1 + mitad redondeada hacia arriba. | Plantilla de 20 pies y tope `1 + ceil(competencia / 2)`. |

Revisado sin cambio: Ritual Dance (el manual da la EM total), Devastating Barrage (total hasta el mod.), Epic Solo y Fate Manipulation (redacción ambigua). Glass Weakening y Midnight Armor son de Black Box, en manos de Codex.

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

## Auditoría global de técnicas — lote 5: tipo de activación (Claude)

Se compararon las frases «as an action / bonus action / reaction» del manual (*JJK 5e V.6*) con la activación de cada actividad. La mayoría de las diferencias son órdenes a shikigami o a enjambres (acción adicional sin coste ni tirada), que no necesitan actividad propia. Se corrigió lo que cambia el juego:

| Técnica | Fallo | Arreglo |
|---|---|---|
| Cursed Spirit Manipulation | Cursed Spirit Absorption y Cursed Spirit Annihilation se usan «como acción o reacción»; solo había reacción. | Actividad de acción con el mismo coste; la absorción como acción abre el mismo flujo (`SPIRIT_ABSORB_ACTION`). |
| Disaster Flames (dote Shooting Star) | Era una acción de 2 EM sin efecto. El manual da acción adicional, EM hasta el mod. y vuelo de 60 pies durante mod. de EM asaltos por EM. | Acción adicional sobre ti, 1 EM + 1 por paso (tope `max(1, mod)`), efecto de vuelo 60 pies y levitar; `durationPerScaling: "cemod"` da la duración. |
| Black Box (Glass Weakening) | Tope `2 × mod`: el doble de debilitamientos. | Tope `max(1, mod)`. |

Sin cambio: Quick Spender (acción o adicional; la actividad adicional cubre el uso habitual), Cursed Mark (el ataque que activa las marcas es un ataque normal), Pseudo-Domain Constitution (la orden es adicional; la actividad es el daño al final del turno) y Quick Pose (Golden Week como adicional se resuelve en Golden Week).

## Reglas que quedaban al DJ y banderas de Midi sin Midi-QOL — 2.33.1 (Claude)

**Sin Midi-QOL** (`scripts/jjk-midi-native.mjs`, ajuste `nativeMidiFlags`): ahora toda bandera `flags.midi-qol.*` del compendio tiene equivalente nativo.

| Bandera | Cómo se aplica sin Midi |
|---|---|
| `superSaver.<car>` | Contra una actividad de salvación de esa característica: 0 daño si salva, mitad si falla (resultado leído de `outcomes` de la tarjeta de uso de dnd5e 6.1). |
| `magicResistance.all` | Ventaja en salvaciones contra técnicas (`flags.jjk5e.technique`) y conjuros. |
| `grants.disadvantage.save.all` | Quien salva contra una actividad de esa criatura tira con desventaja. |
| `max.damage.all` | Los dados de daño salen al máximo (respeta `kh`). |
| `ignoreCover` | Las salvaciones de DES contra esa criatura no suman la cobertura (`@cover`). |
| `DR.all` | Corregido: ahora también ajusta el total que dnd5e 6.1 aplica a los PG (`damages.amount`). |

**Reglas automatizadas:**

| Técnica | Regla (V.6 / CT Reversals) | Cómo |
|---|---|---|
| Shrine — Dismantle | +1 al rango crítico en 3.º, 6.º, 11.º y 18.º; ventaja si el objetivo no ve Dismantle (Percepción pasiva < CD de EM) | `critByLevel`, `unseenAdvantage` |
| Teleportation | Marcas de una semana desde el 6.º; marcar como acción gratuita desde el 11.º | `durationByLevel`, `activationByLevel` |
| Triple Core — Divebomb | +1d4 por cada 15 pies en línea recta antes de golpear | Actividad de daño escalable |
| Prayer Song — Fortissimo | Daño máximo en el golpe | `maximizeNext`: la siguiente tirada de daño sale al máximo |
| Straw Doll — Cursed Doll Transformation | La criatura vinculada recibe ¼ del daño que recibes (redondeo arriba), ignorando resistencias e inmunidades, durante 1 minuto | Se vincula el objetivo al usarla; el DJ activo aplica la parte al recibir daño |

Ya estaban automatizadas aunque las notas decían lo contrario: Hyper-Intellect (+1 INT en 6.º, 11.º y 18.º por tabla de nivel), Guided Control (1 hora por EM), Wind Scythe desde Floating Tool y las 24 horas de Voracity.

Siguen con el DJ las reglas que dependen de juicio o de actores que el módulo no crea (qué habilidad se roba, presenciar un milagro, actores de marionetas, estrellas o zorros, redirigir ataques, salvaciones compartidas de Cursed Doll).

## Auditoría de los spells de técnica — 2.33.2 (Claude)

Revisión de las 505 entradas de técnicas y dotes de técnica (1288 actividades) contra *JJK 5e V.6*, *CT Reversals* y *Creeps and Curses*. Barridos nuevos: característica de salvación, tipo de daño, forma y tamaño de plantilla, tipo de ataque, condiciones, usos por descanso y curación o PG temporales. Repetidos: coste de cada actividad con y sin escalado (sin errores) y evaluación de todas las fórmulas (sin errores).

| Técnica | Fallo | Arreglo |
|---|---|---|
| Technique Extermination — Technique Ignition | Una criatura no dispuesta debe salvar EM y repetir la salvación al inicio de su turno; no había salvación. | Actividad de salvación de EM (4 EM, 60 pies) con el efecto y su repetición por turno. |
| Limitless — Spatial Skirmishing | Con Red en el puño, salvación de FUE o sale despedido; faltaba. | Actividad de salvación de FUE al impactar. |
| Boogie Woogie — Slow Dance | La repetición era de SAB; el manual dice salvación de EM. | `saveAbility=JJKCESAVE`. |
| Straw Doll — Nail Volley | El cono es 10 pies × clavos; la plantilla quedaba en 10. | `radiusPerStep` de 10 pies por clavo. |
| Dragon Vein — Ascetic Void | Curación de 2 × mod. de EM al inicio del turno volando; faltaba. | Actividad de curación. |
| Dragon Vein — Maximum: Dragon Pulse (dote) | 5 PG temporales por criatura que falla; faltaba. | Actividad de PG temporales escalable. |
| Esoteric Art — Impasto Canvas | Terreno difícil de 15 pies de radio sin plantilla. | Plantilla de 15 pies. |

Sin cambio tras revisarlos: condiciones (los avisos eran de frases que no aplican la condición), daño de Resonance, Air Bomber y Nail Volley (el manual no da tipo o remite a otra técnica), robo de vida de Claws y la curación de Merciful Shadow (dependen del daño hecho: el DJ usa la tarjeta de curación).

## Auditoría de dotes generales y RCT (Claude)

Textos de dotes y reversals comparados con el manual (`14 — Customization & Feats`, *Cursed Technique Reversals*, Creeps and Curses): coinciden salvo una errata de tabla en Hate Separation. Revisadas las 138 dotes generales (físicas, de habilidad, de EM, de barrera, RCT, Profane Points, Boons, Special Traits, Heavenly Pacts, técnicas Minor/Major) y las reglas de RCT del capítulo *Intricacies of Sorcery* y de la clase Support Specialist.

| Elemento | Problema | Corrección |
|---|---|---|
| Tough, Gunner | El efecto venía desactivado (toggle) aunque no tiene condición. | Efecto pasivo activo. |
| Cursed Energy Perception | Daba competencia en Percepción; el manual da pericia. | Un efecto de pericia (valor 2). |
| Darkvision (1 PP) | 60 pies fijos; el manual sube a 120 a nivel 8. | `levelTable` 60/120. |
| Increased Speed (1 PP) | +5 fijo; +10 a nivel 10. | `levelTable` 5/10. |
| Alternate Movement Improvement | Excavar 10 fijo; 15 a nivel 10. | `levelTable` en el cambio de excavar. |
| Poisonous Weapon | 2d4 sin escalar; 3d4 a nivel 6 y 4d4 a nivel 12. | `dmgScale`. |
| Curse Weapon: Fangs / Gnarled Fist | CD de EM; el manual usa 8 + BC + FUE. | Fórmula de CD. |
| Greater Flight Improvement | Actividad que aplicaba *Prone*; faltaba el vuelo. | Efecto pasivo: vuelo 30 pies con levitar. |
| Heavy Armor Master | Faltaba la reducción de 3 al daño no mágico contundente, perforante y cortante. | Efecto con `dm.amount` −3 y `bypasses: mgc`, activo solo con armadura pesada equipada (al equipar, crear o borrar armadura). |
| Perfect Form (Stirring/Awakened) | Subía FUE/DES/CON +4 pero no su máximo. | Máximo +4 en cada nivel. |
| Perfect Form (Dormant) | Faltaba *Extra Eyes*. | Ventaja en Percepción, como Multiple Eyes. |
| Support Specialist, RCT a nivel 5 | Recibía el rasgo pero no la reserva de curación; curaba 10 por EM en vez de 20. | El módulo concede la reserva y ajusta la curación: 20 (nivel 5), 30 y reserva × mod. de EM (Reverse Technique Understanding), 35 y reserva doble (Mastered Reverse Technique). |
| Reverse Cursed Master | Sin automatizar. | Duplica la reserva y la curación por EM. |
| RCT despertado por otras vías | Recibía la competencia en Medicina del Support Specialist. | Medicina solo con 5 niveles de Support Specialist; pericia si ya era competente. |
| Tratamientos de RCT (miembros, alma) | Asumían 10 PG por EM. | Usan la curación por EM del personaje; la reserva pierde solo los PG usados (10 por miembro roto, 20 por miembro perdido). |
| Hate Separation | Errata «Gargantu2d12 an». | «Gargantuan 2d12». |

Revisado sin cambios: el resto de dotes generales (mecánica ya configurada o de aplicación narrativa), la regeneración de 10 PG cada dos asaltos y la recarga en The Zone. Prueba en Foundry pendiente: Support Specialist 5/10/17 y Heavy Armor Master al equipar y quitar armadura pesada.

## Rules of Thumb y Optional Rules (Claude)

Revisado contra *JJK 5e V.6* (Rules of Thumb y Optional Rules). Ya estaban automatizados y con tests: grados y CR de las maldiciones generadas, Technique Burnout (bloqueo, 2 niveles de agotamiento, fin con Black Flash vía The Zone), Burnout Recovery (RCT + refinamiento 750, 4 EM, CD 5 +5 por éxito, −5 por minuto, reinicio en descanso largo), espíritus malditos (invisibilidad, inmunidad no mágica, vulnerabilidad radiante en grado 3 o menor, permeabilidad), acciones de turno completo, Incomplete Domain (ventaja, desventaja en salvaciones, 5 asaltos de burnout, efecto ambiental con salvación y mitad), Simple Domain y las 30 reglas opcionales.

| Regla | Problema | Corrección |
|---|---|---|
| Tough Trials | Aplicaba siempre los cuatro aumentos y +2 a dos características; el manual deja elegir cualquiera, con +2 a entre una y tres características. | Diálogo del GM con los cuatro aumentos y las características a elegir (máximo 3). |
| Cursed Upon Death | Ofrecía cualquier dote. | Solo dotes de energía maldita o de técnica innata que cumpla. |
| Six Eyes Dependency | El sostén de Infinity con 6 automáticos (2 EM) quedaba en 3 EM, igual que el normal. | 3 EM activar y mantener; el sostén con 6 automáticos, 4 EM. |
| RCT Weakness | El RCT no curaba a razas Cursed Spirit, pero sí a maldiciones PNJ. | Tampoco cura a maldiciones generadas ni a PNJ de tipo Cursed/Vengeful Spirit; los shikigami sí se curan. |
| Heavenly Restriction (Visibility) | Faltaba la prueba para localizar una maldición. | Botón *Percibir una maldición*: Sabiduría (Percepción) CD 18 − VD contra el objetivo. |
| Falling (Fall Collision) | Solo había daño de caída. | Al caer sobre una criatura objetivo: salvación de Destreza CD 15 +2 por tamaño mayor; si falla, el daño se reparte. |

Queda en manos del GM: objetos que caen sobre criaturas, miembros perdidos por daño de alma (no se marcan como irrecuperables), daño crítico de *Critical Saves* (se duplica el total, no solo los dados) y los efectos de Object Soul Awareness 1–2 contra objetos.

## Efectos propios sin Midi-QOL y suelo del dominio (Claude)

**Técnicas complejas que no se aplicaban (Amber, transformaciones).** Sin Midi-QOL, dnd5e solo ofrece los efectos de una actividad en la bandeja de la tarjeta del chat: Mythical Beast Amber Release, Ignition, Infinity, Alteration, armaduras y posturas (185 actividades) no hacían nada hasta pulsar *Aplicar*. Ahora una actividad JJK de utilidad o curación que afecta solo a su usuario aplica sus efectos al usarla, con la lógica de la bandeja de dnd5e (concentración, escalado y duración). Las elecciones entre tres o más efectos (Blessing of the Hydra) siguen en la tarjeta. Ajuste *Aplicar efectos propios sin Midi-QOL* (activo). Con Midi-QOL no cambia nada.

**Dominio en el mapa.** El radio de reglas sigue en 175 pies (V.6). Lo que se dibuja:

| Capa | Antes | Ahora |
|---|---|---|
| Sigilo y onda del suelo | 92 % y 66 % del diámetro (≈320 pies) girando sobre todo el mapa, centrados en el centro del mapa recortado | Centrados en el lanzador, como máximo 16 y 11 casillas |
| Anillo del muro | Dibujado aunque el muro quedara fuera del mapa | Solo si la barrera cabe en el mapa |
| Fondo (textura) | Borde negro alrededor de todo el mapa; opacidad 0,35 | Sin borde cuando se recorta al mapa; opacidad por defecto 0,25 |

## Prueba de humo de todas las actividades (Claude)

Cada actividad de técnicas, dotes y rasgos de clase (1469) pasó por los hooks de uso de JJK, con y sin Midi-QOL; los 78 dominios se abrieron y cerraron con y sin Midi-QOL. Sin excepciones ni errores. Hallazgos:

| Hallazgo | Corrección |
|---|---|
| Con la aplicación automática de efectos propios, Intangibility aplicaba *Intangible* (sin técnicas) antes de cobrar y salía gratis. | Los efectos propios se aplican después del pago. |
| Un uso no válido (Mantle of Courage sin Ignition, escalado por encima del límite) no hacía nada y no decía nada. | Aviso con el nombre de la técnica y qué revisar. |
| Una actividad que solo funciona con el dominio abierto avisaba solo «Bloqueado». | Aviso que dice que solo funciona con su expansión de dominio abierta. |

Los demás bloqueos son requisitos del manual (reversals sin requisito, estados activos, selección de objetivo).

## 2.34 · Encargo «Corregir las técnicas y verificar la partida» (Claude)

Rama `claude/prompt-idle-domain` sobre `main` 3118a7e (incluye 6c4b11e, que quedó fuera del PR #163).

| Caso | Resultado | Prueba |
|---|---|---|
| I1 | CD 8+BC+mod EM, 1 EM, mitad con éxito, escala 1/3/6/11/18. Solo la acción reduce PG máx. (40→20 con 20 de daño); el toque no. | `tests/prompt-idle-2-34.test.mjs` |
| I2 | Causa del aviso «Player Character no está a 0 PG»: Midi marcaba al lanzador al usar la actividad de reserva (objetivo *self*). Arreglado en la actividad y en la ruta manual. 32→33/33, una copia por kill repetida, gemelo no vinculado intacto, reintento completa creación a medias. | ídem |
| I3 | Constructo, no a 0, sin técnica y sin permiso devuelven motivos distintos que ve el jugador. | ídem |
| I4 | 18 puntos, +10/+4/+4 → 22/18/17, mentales 4, CA 14, desde la cuenta del dueño. | ídem |
| M1 | 3 de 5 → quedan 2, 4d8+1d8; aportar 1 se rechaza antes del gasto. | ídem |
| D1/D2 | 51 PG/CA 15 (ref 1, mod +5), 250/17 (ref 200), 35 / 17,5 / 131 casillas; cancelar la vista previa conserva 30 EM. | `tests/prompt-domain-2-34.test.mjs` |
| S1, R1, E1 | Costes de Ten Shadows, cupo ⌈nivel/2⌉ con pareja de perros como una entidad, Object Transfiguration (máx. 2×BC = valor de escalado de dnd5e) y Rain of Light (cono 45 / radio 20, 8d10 a nivel 11) ya coinciden con los manuales. | revisión de datos |

Pendiente en Foundry: I1–I4 con jugador y DJ en clientes distintos (Midi activo y sin Midi); vista previa del dominio con Midi (la confirmación vuelve a abrir el uso); D3/D4 (limpieza por instancia, iniciativa 20, Chimera Shadow Garden, Simple Domain compartido); A1 y C1 en mesa.

## 2.34.1 · Deadly Sentencing, estados a 0 PG, Sincronizar técnica (Claude)

- Deadly Sentencing: flag `freeDomainUses`; los usos del rasgo (`max(1, floor(@details.level / 18) * @jjk.cemod)`, recuperación en descanso largo) cuentan las expansiones gratuitas. `freeDomainUseLeft` pone el coste a 0 y `payActivityCE` gasta un uso.
- Estados aleatorios: dnd5e crea el rider *Prone* al crear *Unconscious* (`collectRiders`), y `applyDowned` solo quitaba *Unconscious*; además se ejecutaba en cualquier actualización de PG si el valor ya era 0. Ahora requiere la transición >0 → 0 (`preUpdateActor` guarda los PG previos) y marca el rider `autoDownedRider` para quitarlo al curar.
- Sincronizar técnica: `syncTechniqueNow` (botón de la hoja) añade, actualiza (`updateAutomation`) y notifica siempre.
- Tests: `tests/fixes-2-34-1.test.mjs`. Pendiente en Foundry: los tres casos con un jugador.

## 2.35.0 · Encargo 2 (relevo tras 2.34.1) (Claude)

Rama `claude/prompt2-fixes` sobre `main` c3b52f7. Diagnóstico del encargo antes → después:

| Caso | Antes | Después | Prueba |
|---|---|---|---|
| I2 contador | panel 5/99, reserva 0/33 | panel = reserva (0/33), sin +/−, contador viejo como aviso | `tests/prompt2-2-34-2.test.mjs` |
| I2 última plaza | 34/33 | 33/33, la segunda «full» (cola por lanzador) | ídem |
| I3 sin evento | `created` | `noEvent` (marca `idleKill` o tarjeta Idle reciente) | ídem |
| M1 Isómero | 0 actores, 0 tokens | actor + token 1 min, retirada por tiempo/ronda; fallo devuelve EM y conserva criaturas | ídem |
| M1 fallo de pago | 2 criaturas consumidas | ninguna (fusión dentro del manejador principal tras pagar; selección por id) | ídem |
| D1 métrico | 175 m, 116,7 casillas, dentro a 40 | 52,5 m, 35 casillas, fuera a 40 (factor dnd5e 10/3) | ídem |
| D3 limpieza | finalizaba core/wall/wave vivas | conserva las de zonas vivas | ídem |
| H1/S1 | sin grupo, perros «gratis» | grupo de invocaciones, «1 EM por perro», disponibilidad por cupo | ídem |
| D1/D2 activación | siempre turno completo | turno completo / acción (200) / acción adicional (1000) | ídem |
| M1 Body Repel | +1d8 al primer bloque | reserva de d8 repartida por botones (3d8 + 2d8) | `tests/prompt-idle-2-34.test.mjs` |
| R1 | sin selector | selector, coste ≤ 2×BC, devolución, deshacer por origen | `tests/prompt2-2-34-2.test.mjs` |
| I4 ficha base | — | `Transfigured Creature (base)` (`TrnsfgCrtrBase01`) en shikigami | `validate-packs` |

Pendiente en Foundry (jugador y DJ en clientes distintos, Midi on/off): Isómero (colocación, propiedad del token, retirada), reparto de Body Repel con dos blancos, Object Transfiguration sobre un arma real, grupo de invocaciones con ficha antigua, A1/C1/D4/E1, animación bloqueada de D3. Sin revisar: las seis entradas genéricas del auditor (Theia Mania, Lightning God's Realm, Madness Inducement, Shadow Strike, Teleportation, Mimicry).

## 2.35.0 · Encargo 2 (relevo tras 2.34.1) (Claude)

Rama `claude/prompt2-fixes` sobre `main` c3b52f7. Diagnóstico del encargo antes → después:

| Caso | Antes | Después | Prueba |
|---|---|---|---|
| I2 contador | panel 5/99, reserva 0/33 | panel = reserva (0/33), sin +/−, contador viejo como aviso | `tests/prompt2-2-34-2.test.mjs` |
| I2 última plaza | 34/33 | 33/33, la segunda «full» (cola por lanzador) | ídem |
| I3 sin evento | `created` | `noEvent` (marca `idleKill` o tarjeta Idle reciente) | ídem |
| M1 Isómero | 0 actores, 0 tokens | actor + token 1 min, retirada por tiempo/ronda; fallo devuelve EM y conserva criaturas | ídem |
| M1 fallo de pago | 2 criaturas consumidas | ninguna (fusión dentro del manejador principal tras pagar; selección por id) | ídem |
| D1 métrico | 175 m, 116,7 casillas, dentro a 40 | 52,5 m, 35 casillas, fuera a 40 (factor dnd5e 10/3) | ídem |
| D3 limpieza | finalizaba core/wall/wave vivas | conserva las de zonas vivas | ídem |
| H1/S1 | sin grupo, perros «gratis» | grupo de invocaciones, «1 EM por perro», disponibilidad por cupo | ídem |
| D1/D2 activación | siempre turno completo | turno completo / acción (200) / acción adicional (1000) | ídem |
| M1 Body Repel | +1d8 al primer bloque | reserva de d8 repartida por botones (3d8 + 2d8) | `tests/prompt-idle-2-34.test.mjs` |
| R1 | sin selector | selector, coste ≤ 2×BC, devolución, deshacer por origen | `tests/prompt2-2-34-2.test.mjs` |
| I4 ficha base | — | `Transfigured Creature (base)` (`TrnsfgCrtrBase01`) en shikigami | `validate-packs` |

Pendiente en Foundry (jugador y DJ en clientes distintos, Midi on/off): Isómero (colocación, propiedad del token, retirada), reparto de Body Repel con dos blancos, Object Transfiguration sobre un arma real, grupo de invocaciones con ficha antigua, A1/C1/D4/E1, animación bloqueada de D3. Sin revisar: las seis entradas genéricas del auditor (Theia Mania, Lightning God's Realm, Madness Inducement, Shadow Strike, Teleportation, Mimicry).

## 2.35.3 · Auditoría de los PR #163–#173 (Claude)

Rango v2.33.5..587700f (incluye #171 y #173 de Codex).

| Comprobación | Resultado |
|---|---|
| `node --test`, eslint, `audit-techniques --check`, `validate-packs` | 1052 ok antes del arreglo, 0 fallos |
| `node --check` de todos los scripts | sin errores |
| Humo de 1469 actividades con y sin Midi | solo el artefacto conocido `activity.updateSource` (6) |
| 78 dominios × con/sin Midi (vista previa desactivada) | 156 ok |
| Claves i18n usadas por el código / marcadores en/es | 0 faltan, 0 distintos |
| Revisión manual del diff de #171/#173 (carrera, dinero, Hechizos, comida de shikigami, detector) y de 2.34–2.35.1 | 1 fallo |

Fallo arreglado: Object Transfiguration calculaba la EM «pagada» aunque `autoSpendCE` estuviera desactivado. Con EM manual, cancelar devolvía EM nunca cobrada y aplicar siempre fallaba («cuesta más de lo pagado»). Ahora el presupuesto es el coste del uso y solo se devuelve EM si el módulo la cobró (`refundable`). Sin objeto que sostener, la EM cobrada vuelve. Test: `tests/prompt2-2-34-2.test.mjs`.

Sin ejecutar: `tools/check-spellbook-dom.mjs` (necesita jsdom, sin red para instalarlo). Pendiente en Foundry lo ya listado en 2.35.0–2.35.1.

## Compatibilidad con seis módulos (Claude)

Comprobado contra el código fuente de cada módulo (clones de GitHub; Dice So Nice está en GitLab y no fue accesible):

| Módulo | Versión | Lo que usa JJK5e | Estado |
|---|---|---|---|
| Vision 5e | 3.2.3 (tag) | lee `senses.ranges` de dnd5e | 14 efectos usaban `senses.<sentido>`, shim «until DnD5e 6.1»: migrados a `senses.ranges.<sentido>` (existe desde 5.3, el mínimo) |
| Carousel Combat Tracker | main (5.0.5) | `combat-tracker-dock-init`, `CombatantPortrait.renderInner` | coincide |
| D&D5e Animations | main (3.3.0) | solo rellena el autorec de Automated Animations; JJK detiene AA en sus objetos con `AutomatedAnimations-WorkflowStart` → `stopWorkflow` | coincide con AA actual |
| Splatter | main (7.1.2) | `flags.splatter.bloodColor` (#RRGGBBAA) | coincide |
| Calendaria | release-1.4.11 | `createNote`, `deleteNote`, `timestampToDate`, `setDateTime`, `getCurrentDateTime`, `setActiveCalendar`, visibilidad `visible/secret` | coincide |
| Dice So Nice | 6.4.5 | `diceSoNiceReady`, `diceSoNiceRollStart`, `waitFor3DAnimationByMessageID` | sin fuente; sin cambios |

El movimiento (`movement.walk`…) sigue en la ruta antigua: su shim dura hasta dnd5e 7.0 y `movement.speeds` no existe en 5.3. Pendiente en Foundry: sentidos con Vision 5e en una ficha con Six Eyes o Enhanced Senses tras *Actualizar automatización*.

## 2.74.2 · Rain of Light sin DJ con Midi-QOL (Claude)

Error del jugador: «Light Techniques: the use failed with an error and was stopped (Could not execute handler 'setupRegion' () as GM, because no GM is connected.)». El mensaje es de Midi-QOL (`midi-qol.UseFailed`). En `MidiActivityMixin`, una actividad con alcance *self* y plantilla `radius`/`squareRadius` se coloca sola (`activityHasAutoPlaceTemplate`) y su enganche al token se escribe con `timedAwaitExecuteAsGM("setupRegion")`; sin DJ, la promesa falla a mitad de uso. JJK5e no puede cambiar ese flujo, así que `midiNeedsGMForArea` corta en `dnd5e.preUseActivity` (antes de cobrar) con `Notify.AreaNeedsGM`. El cono no se ve afectado. Test: `tests/midi-area-nogm-2-50-4.test.mjs`. Pendiente en Foundry: jugador sin DJ (aviso) y con DJ (área colocada).

## 2.74.3 · Técnicas que dependen del DJ (Claude)

Barrido tras 2.74.2: (1) `midiNeedsGMForArea` ya cubre las 126 actividades con alcance *self* y radio (no está limitado a Rain of Light). (2) Dentro del módulo, `viaTech` sin DJ avisa `Notify.NoGM` pero después de cobrar. Usos con cobro y resultado en el DJ: creación de clones (`isCloneCreation`), `tokenSwap` (Boogie Woogie), `SOUL_FUSION` (Body Repel, Isómero), `SPIRIT_ABSORB`/`SPIRIT_ABSORB_ACTION`, Four is a Party (`cloneSwap`). `techniqueUseNeedsGM` los corta en `dnd5e.preUseActivity` con `Notify.TechniqueNeedsGM`. Fuera de alcance: Midi-QOL también necesita al DJ para aplicar daño a criaturas ajenas (`createReverseDamageCard`); es un requisito de Midi, no se bloquea. Test: `tests/midi-area-nogm-2-50-4.test.mjs`.

## Auditoría general 2.74.4

Se revisó todo el código y los compendios contra el manual V.6, Creeps and Curses V.3.1 y CT Reversals, sin hallazgos que corregir.

- Comprobaciones estáticas: 1343 tests sin fallos, eslint 0 (con no-undef, no-unsafe-optional-chaining y similares, un solo aviso falso porque el filtro previo ya protege el acceso), auditor de técnicas 0, validación de compendios 0.
- Comprobaciones de datos: el coste de EM del nombre de cada actividad coincide con `ceCosts`; no hay partes de daño sin dados ni salvaciones sin característica; las 72 entradas `OverTime` se interpretan con `parseOverTime`; en/es tienen las mismas 2280 claves; dados de golpe y salvaciones de las 7 clases coinciden con el V.6.
- Efectos de apresado: 14 tienen la salvación repetida del manual; los 17 restantes no la tienen en el manual.
- Las 9 entradas que el auditor marca (Theia Mania, Lightning God's Realm, Teleportation, Mimicry, Madness Inducement, Shadow Strike, Void Steps, Boosted System, Infinity) tienen lógica propia en código y tests. Theia Mania aplica la penalización en `dnd5e.preRollV2`, que cubre todas las tiradas nativas, incluido el daño.
- Los `dnd5e.preUseActivity` de nivel superior se ejecutan antes que el manejador principal; ninguno cobra EM antes de una cancelación por falta de DJ.
- Pendiente en Foundry: vista previa de dominio, atajos de Spells como jugador, Isómero, reparto de Body Repel, Object Transfiguration, sentidos con Vision 5e y avisos sin DJ en Rain of Light.

## Mejoras 2.75.0

- `tests/smoke-all.test.mjs` corre en CI las actividades de técnicas, dotes y rasgos de clase (con y sin Midi-QOL) y los dominios con y sin Midi-QOL. La actividad simulada tiene `updateSource`, que hacía fallar 4 actividades solo en el entorno de pruebas.
- `tools/check-description-numbers.mjs` compara coste de EM, dados y salvaciones con la descripción. Las 49 diferencias revisadas (costes compuestos o variables, salvaciones heredadas de la técnica base, el mordisco provisional de Ama ga Fuchi) están en `tools/description-numbers-allow.json` con su motivo; una diferencia nueva o una entrada que ya no aplica hace fallar CI.
- `audit-techniques` cuenta como mecánica configurada lo que el código maneja (id de actividad o nombre en scripts, o un flag de mecánica que apunta a la actividad).
- Quench `jjk5e.live`: pendiente de ejecutar en un mundo real.
- `flags.jjk5e.ceUndo` en la reserva; `ceUndoAvailable` y `undoLastCE` en la API.
- `flags.jjk5e.gmQueue` en el actor; `DEFERRABLE_TECH` limita la cola a acciones de reserva; el DJ activo la procesa en `ready` y al cambiar el flag, comprobando que quien pidió sigue siendo dueño.
- `scripts/jjk5e-hook-bus.mjs` agrupa preUseActivity, postUseActivity y updateActor; `api.hookOrder(event)` muestra el orden.
- Separación de `jjk5e.js`: solo declaraciones sin referencias a otras variables del módulo (análisis con eslint-scope). El resto depende de muchas funciones compartidas y necesita una refactorización por partes.
- Pendiente en Foundry: lote Quench `jjk5e.live`, botón Deshacer del panel de historial, cola del DJ al reconectar.

## Revisión 2.75.1

- Se revisaron las importaciones de los 46 archivos que carga Foundry (nombres y rutas), los recursos referenciados, los enlaces @UUID de los compendios y las claves de traducción: sin fallos.
- Prueba de las 1470 actividades como jugador sin DJ y como jugador con DJ (consultas al DJ simuladas): sin errores; añadidas a CI.
- `ceUndoAvailable` devuelve null para jugadores con la autoridad de EM del DJ activa.
- `processGMQueue` quita solo las entradas procesadas, al final.
- `jjk5e-hook-bus` registra en consola los errores posteriores al primero.
- Pendiente en Foundry: lote Quench `jjk5e.live`, botón Deshacer, cola del DJ al reconectar.

## Revisión 2.75.5

- Revisión de los cambios 2.75.2 a 2.75.4 (eslint, importaciones, 1411 tests, smoke como DJ y como jugador con y sin DJ, auditor, compendios, manual, traducciones, recursos, @UUID) más una revisión manual del diff.
- `recovering()` usaba `findIndex(...) ?? window.position`; `findIndex` devuelve -1, así que el respaldo nunca se usaba. Ahora usa la posición registrada si el combatiente ya no está.
- `intercept()` (daño nativo): no se intercepta una actualización con claves distintas de `system.attributes.hp.{value,temp,tempmax}`. Con dnd5e 6.1.1 no ocurre (applyDamage solo genera esas tres); es una protección ante otros módulos.
- `sameDay` en jjk-table acepta `{month, dayOfMonth}` desde cero además de `{month, day}`. La API pública de Calendaria 1.4.11 ya devuelve el formato público; es una protección ante otras versiones.
- Pendiente en Foundry: letargo de Prisa al quitar un combatiente y el calendario de Tokio con una versión antigua de Calendaria.

## Compatibilidad 2.75.5

Revisión contra el código fuente de Midi-QOL 14.7.3, DAE 14.6.13, Sequencer, Token Magic FX, FXMaster, Automated Animations, D&D5e Animations, Splatter, BG3 HUD 0.8.0, Carousel, Monk's TokenBar, Calendaria 1.4.x y Vision 5e. Sin fuente: Dice So Nice, Beneos, Visual Active Effects, Bar Brawl, Sheet Tailor, libWrapper, socketlib, Monk's Active Tiles / Enhanced Journal, System Abstraction, 3DS:ATLAS (solo se comprobó que el uso está protegido).

- Midi 14.7: `checkAttackAdvantage` reinicia el tracker tras `preAttackRoll`; la ventaja se da en `preAttackRollConfig`. `preAttackRoll` queda solo para `midiCEGuard`.
- `checkHitTarget`: `isHitEC = false` con golpe seguro. `hitsChecked`: añade en el TokenDocumentSet existente. Hooks de área: `prePreambleComplete`, `postTemplatePlaced`, `preAoETargetConfirmation`. `RollModifierTracker.modifiers.succeed`. `Workflow.workflowFor(activity)`.
- Sequencer: `getEffects` ignora `sceneId`; los barridos filtran por `effect.data.sceneId`. `tint()` recibe `Color.css`.
- AA: orden actividad, objeto; `killAnim`/`isEnabled` de la actividad; términos excluidos vacíos no excluyen.
- `techniqueAreaCleanup` (5 s por defecto): el DJ activo borra regiones con `flags.dnd5e.activity` de objetos JJK, sin `dependentOn`, sin comportamientos y sin flags jjk5e. Mismo margen que Midi para que Automated Animations lea el área.
- Pendiente en Foundry: limpieza de áreas con Midi (región propia y adjunta al token), ventaja de Omen con Midi 14.7.3, barrera y barrido de dominios con dos escenas.
