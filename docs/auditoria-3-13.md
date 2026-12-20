# Auditoría de estabilización 3.13.0

Base: `main` en 3.12.1 (commit e65dbb6). Fuentes: Jujutsu Kaisen 5e V.6, Creeps and Curses V.3.1 y CT Reversals. Los manuales no se incluyen en el repositorio.

## Método

Cada comprobación global se hizo con un script sobre los compendios y después se leyeron, una por una, las frases del manual de cada caso dudoso. Solo se corrige lo que el texto del manual confirma.

| Comprobación global | Alcance | Resultado |
|---|---|---|
| Dados y escalado por nivel (`dmgScale`) frente al texto | Técnicas, dotes, rasgos y equipo | Sin discrepancias |
| Áreas y plantillas frente al texto | Todas las actividades con plantilla | Sin discrepancias |
| «half as much» frente a `damage.onSave` | 169 salvaciones con daño | Sin discrepancias. Los 11 casos dudosos tienen la mitad en otra actividad del mismo rasgo o no la tienen en el manual |
| Expansiones de dominio | 77 expansiones | Todas usan 20 EM, 175 pies y 1 minuto |
| Estado «automated» frente a su nota | Técnicas, dotes y rasgos | 8 rasgos decían estar automatizados y dejaban una parte a mano |
| Rasgos sin estado declarado | 498 rasgos de técnica | 2 sin estado |

## Revisión individual contra el manual

| Área | Qué se contrastó | Resultado |
|---|---|---|
| Vengeful Spirit Manipulation | Garra 1d12, 1/2/3 garras por turno, 1 EM solo la primera, bloqueo con el espíritu manifestado, sin gastar el ataque de la clase. Manifestación (CD 20, CD 15 a nivel 6, nivel 11). Mimicry (CD +2, éxito si ya se copió, usos por competencia ×2 con extremidad, forma base, una familia a la vez). Stronger Bond y True Mutual Love | Correcto. La nota de Partial Manifestation estaba desactualizada |
| Dark and Light | Light Constructs 2d8, 20/60; Rain of Light 3/5/8/10d10, cono +15 y radio +5 por nivel; Dark of Dawn; Hyperspeed; Laser Light; Light Speed 18d10 y 120/200/300 pies; Reverse Transcendence; Dark Constructs 4d8; Dark Vortex 6/10/14/18d10 con concentración | Correcto. Quedan en mesa el teletransporte de 10 pies, el arrastre de 10 pies del vórtice y el efecto de extremidad en Maximum Output |
| Star Rage | Masa hasta 2/3/4 × mod. de EM (`scaling.max` es el total), dado +1 tier por cada 2 de masa, +1 al daño por masa, ventaja de FUE y CON con 5+ y +1 por masa adicional, crítico +1 por cada 4, duración 1/2/3/4 × mod. | Correcto |
| Blood Manipulation | Convergence: cargas, recarga de turno completo y prohibición de combinar los dos métodos | Correcto |
| RCT | Orígenes (Support Specialist, Understanding, Mastered, Prodigy, Reverse Cursed Master); usos libres 1 o 2 sin sumarse; Prodigy redundante con Understanding si la regla opcional está activa | Correcto |
| Antidominios | Simple Domain (4 EM, 10 pies, PG = competencia × 2 × mod., termina al moverse), Hollow Wicker Basket (4 EM, 15 pies, acción, adicional o reacción), Falling Blossom Emotion (5 EM defensa, 4 EM ofensiva) | Correcto |

## Errores corregidos

1. **Clasificación.** Claws Modifications, Ultimate Claws, Flower Field, Pain Killer, Critical Focus, Master of Receipts, Focus y Enhanced Creativity decían estar automatizados, pero su nota deja una parte a mano. Ahora son parciales.
2. **Partial Manifestation.** La nota pedía contar las garras en la mesa, aunque el módulo ya las cuenta y cobra solo la primera.
3. **Skill Theft e Insect Storage** no declaraban estado. Ahora son manual y parcial, con notas basadas en el manual.

Una prueba nueva impide que un rasgo «automated» deje una parte a mano y que un rasgo de técnica quede sin estado.

## Motor de acciones

`actionGate`, `techniqueRefusal`, `activityRequirement`, `activityEnergyProfile` y el libro de transacciones de EM ya centralizan las comprobaciones desde 3.12. El libro usa estados de reserva, confirmación y reembolso, y la confirmación es idempotente. Las pruebas existentes cubren dobles clics, solicitudes concurrentes, reintentos, reconexiones y dos dueños del mismo actor. En esta ronda no se encontró un fallo nuevo en el motor y no se modificó.

## Matriz de las 81 técnicas

Las entradas raíz no cuentan como rasgos. Los estados vienen de los compendios.

| Técnica | Actividades | Automáticos | Parciales o asistidos | Manuales |
|---|---:|---:|---:|---:|
| Antigravity System | 16 | 1 | 5 | 0 |
| Auspicious Beast Summon | 12 | 1 | 5 | 0 |
| Black Bird Manipulation | 12 | 3 | 3 | 0 |
| Black Box | 10 | 4 | 3 | 0 |
| Blazing Courage | 19 | 3 | 4 | 0 |
| Blood Manipulation | 18 | 7 | 0 | 0 |
| Body Manipulation | 2 | 2 | 0 | 2 |
| Boogie Woogie | 10 | 6 | 0 | 0 |
| Centipede Shroud | 10 | 5 | 1 | 0 |
| Clone | 10 | 6 | 0 | 0 |
| Comedian | 18 | 7 | 0 | 0 |
| Construction | 11 | 6 | 0 | 0 |
| Contractual Recreation | 20 | 6 | 0 | 0 |
| Cursed Cannon | 12 | 6 | 0 | 0 |
| Cursed Circuitry | 11 | 6 | 0 | 0 |
| Cursed Corpse Creation | 9 | 3 | 0 | 1 |
| Cursed Speech | 17 | 6 | 0 | 0 |
| Cursed Spirit Manipulation | 14 | 6 | 0 | 0 |
| Cursed Transmutation | 18 | 6 | 0 | 0 |
| Dark Claw | 15 | 4 | 2 | 0 |
| Dark and Light | 19 | 3 | 5 | 0 |
| Deadly Sentencing | 16 | 5 | 1 | 0 |
| Disaster Flames | 13 | 6 | 0 | 0 |
| Disaster Storms | 11 | 7 | 0 | 0 |
| Disaster Tides | 12 | 6 | 0 | 0 |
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
| Idle Transfiguration | 21 | 6 | 0 | 0 |
| Illusive Mirage | 13 | 6 | 0 | 0 |
| Inverse | 8 | 4 | 2 | 0 |
| Laplace’s Demon | 15 | 7 | 0 | 0 |
| Limitless | 17 | 0 | 6 | 0 |
| Love Rendezvous | 12 | 4 | 1 | 0 |
| Miracle | 10 | 6 | 1 | 0 |
| Missile Fist | 13 | 6 | 0 | 0 |
| Moon Dregs | 10 | 6 | 0 | 1 |
| Mythical Beast Amber | 20 | 0 | 6 | 0 |
| New Shadow Style | 8 | 5 | 0 | 0 |
| Pachinko Fever | 19 | 6 | 0 | 0 |
| Pain Killer | 9 | 6 | 0 | 0 |
| Paralyzing Gaze | 12 | 6 | 0 | 0 |
| Prayer Song | 14 | 6 | 0 | 0 |
| Projection Sorcery | 9 | 6 | 0 | 0 |
| Puppet Manipulation | 10 | 6 | 0 | 0 |
| Ratio | 7 | 4 | 1 | 0 |
| Regalia | 12 | 5 | 0 | 0 |
| Retrograde | 13 | 6 | 0 | 0 |
| Rockstar | 9 | 6 | 0 | 0 |
| Rot | 18 | 7 | 0 | 0 |
| Schrift X | 10 | 7 | 0 | 0 |
| Seance | 10 | 5 | 0 | 0 |
| Shadow Killer | 13 | 0 | 7 | 0 |
| Shrine | 9 | 6 | 0 | 0 |
| Sky Manipulation | 10 | 6 | 0 | 0 |
| Solo Forbidden Zone | 9 | 6 | 0 | 0 |
| Star Dictator | 9 | 6 | 0 | 0 |
| Star Rage | 6 | 6 | 0 | 0 |
| Starlight Symphony | 10 | 6 | 0 | 0 |
| Straw Doll Technique | 16 | 6 | 0 | 0 |
| Technique Extermination | 9 | 6 | 0 | 0 |
| Teleportation | 10 | 6 | 0 | 0 |
| Ten Shadows | 30 | 0 | 7 | 0 |
| Tool Manipulation | 14 | 9 | 0 | 0 |
| Triple Core | 15 | 6 | 0 | 0 |
| Vairocana | 11 | 7 | 0 | 0 |
| Vengeful Spirit Manipulation | 11 | 1 | 5 | 0 |
| Voracity | 9 | 6 | 0 | 0 |
| **Total** | 1014 | 420 | 74 | 4 |

## Limitaciones pendientes

- Gavel Improvements: el manual no define el tier del martillo ligero ni del mazo.
- Cursed Projectiles, Shikigami Specialist y Elemental Adept tienen requisitos cualitativos que el módulo no comprueba.
- Las técnicas no listadas en «Revisión individual» pasaron solo las comprobaciones globales. No se leyeron rasgo por rasgo en esta ronda.
- Ninguna comprobación de esta ronda se ejecutó en Foundry. Las pruebas usan los datos de los compendios y el entorno simulado del módulo.

## Pruebas en Foundry pendientes

1. Vengeful Spirit a nivel 6 y 11: usar la garra varias veces en un turno; solo la primera cobra 1 EM y el límite es 2 o 3.
2. Star Rage a nivel 11 con 8 de masa: rango de crítico 18–20 y dado del golpe sin armas.
3. Simple Domain: golpe directo y daño de área a dos ocupantes; la barrera se descuenta una vez.
4. Insect Storage: guardar un objeto sin el ciempiés invocado (debe negarse) y superar el límite de peso.
