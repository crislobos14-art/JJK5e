# Automatización avanzada de técnicas innatas

Seguimiento por técnica desde la 3.42.0. Se genera a partir de los compendios; la descripción de cada rasgo y su nota dicen qué hace el módulo.

**Fuentes:** JJK 5e V.6, Creeps and Curses V.3.1 y CT Reversals. Las reglas se citan por sección, no por página: los textos de trabajo no conservan la numeración.

**Qué prueba qué:** *estático* (datos y auditorías), *unitario* (Node), *emulador* (dnd5e y Midi-QOL simulados), *navegador* (ventanas en Chrome). **Nada de esta tabla se ha probado en Foundry real.** Los pasos para hacerlo están en `docs/testing/advanced-techniques-live.md`.

**Leyenda:** A automatizado, P parcial, As asistido, M manual. Incluye las dotes propias de cada técnica. La columna Pruebas cuenta los archivos de prueba que nombran la técnica o uno de sus rasgos; no mide cuánto se prueba.

## Estado

| Bloque del encargo | Estado |
|---|---|
| Inventario y recuento (sección 3) | Hecho. Está en la tabla de abajo. |
| Iniciativa 20 de los dominios (fase 13) | Hecho en 60 dominios: tarjeta por ronda, objetivos marcados y uso. |
| Turnos dentro de un dominio (fase 13) | Hecho en Chimera Shadow Garden, Womb Profusion e Ice Formation. |
| Fate | Completa salvo lo que decide la mesa. |
| Segunda entrega (3.45.0) | 27 rasgos completados y 13 mejorados: tiradas de un solo uso, armas detrás de una técnica, Refined Domain y pactos. |
| Blood Manipulation (fase 5) | Completa: faltaba la sangre ajena en Bloodbath. |
| Cursed Spirit Manipulation (fase 6) | Completa: Uzumaki extrae acciones de los espíritus. |
| Projection Sorcery (fase 8) | Rasgos base completos. |
| Construction (fase 11) | Armas creadas y mezcladas. Los objetos corrientes, en la mesa. |
| Ten Shadows, Limitless, Vengeful Spirit, Dark and Light (fases 1 a 4) | Hecho en 3.46.0, salvo los pendientes de la lista. |
| Tercera entrega (3.46.0) | 16 rasgos completados en las cinco técnicas, base común de invocaciones y paneles vivos. |
| Cuarta entrega (3.47.0) | 35 rasgos completados y 8 mejorados: marionetas, clones, cadáveres malditos, garras, Seance y resultados de salvaciones. |
| Quinta entrega (3.48.0) | 8 rasgos de técnica y 15 dotes: agarres enfrentados, ciempiés con PG propios, Cleave, Fire of the Heart y remates. |
| Sexta entrega (3.49.0) | 19 rasgos de técnica, 13 dotes y 7 rasgos de clase: ataques por la sombra, inversiones, barreras de clase y aguantar a 0 PG. |
| Séptima entrega (3.50.0) | 16 objetos, 2 técnicas, 4 dotes y 1 rasgo de clase: herramientas malditas, choques, explosiones y vibras. |
| Octava entrega (3.51.0) | Auditoría de las 81 técnicas innatas y sus inversiones: 86 rasgos corregidos en 51 técnicas. |
| Pruebas por nivel y por pares de técnicas (fase 17) | Hecho en 3.41 y 3.42 con el emulador; no repetido entero aquí. |
| Migración | "Actualizar automatizaciones" del asistente. No hay migración nueva. |

## Decisiones

- **Iniciativa 20:** la tarjeta sale al llegar el primer turno con iniciativa 20 o menos. La ventana trae marcadas a todas las criaturas si el manual dice "todas", a las hostiles si dice "de tu elección". Se puede quitar cualquiera. Quien está protegido del dominio no aparece.
- **Turnos en un dominio:** tira el cliente del DJ activo. Las protecciones contra el golpe garantizado también valen aquí.
- **Reacciones al daño:** el módulo aplica el daño y devuelve lo que la reacción evita, como en las que ya existían.
- **Línea recta:** se mide desde la ficha en el turno actual. Un cambio de dirección empieza de nuevo. El movimiento forzado y los teletransportes no cuentan.

## Por técnica

| Técnica | Rasgos | En 3.42.0 | Ahora | Completados desde entonces | Pendientes | Pruebas |
|---|---|---|---|---|---|---|
| Antigravity System | 9 | 1 A 8 P | 7 A 2 P | Gravity Field, Antigravity Shield, Boosted System, Domain Expansion: Zero Gravity, Levitation System, Dense Antigravity Shield | 2 | 11 |
| Auspicious Beast Summon | 9 | 4 A 5 P | 7 A 2 P | Auspicious Beast #3: Kirin, Inauspicious Beast Banishment, Zero Friction | 2 | 7 |
| Black Bird Manipulation | 9 | 5 A 4 P | 8 A 1 P | Bird Strike, Domain Expansion: Black Mahakala, Maximum: Kamikaze | 1 | 8 |
| Black Box | 10 | 4 A 6 P | 8 A 2 As | Maximum: Midnight Armor, Glass Box, Glass Weakening, Instant Manifestation | 2 | 12 |
| Blazing Courage | 11 | 7 A 4 P | 11 A | Maximum: Conflagration, Domain Expansion: Fire of the Heart, Freezing Resolve, Mantle of Resolve | 0 | 9 |
| Blood Manipulation | 13 | 12 A 1 P | 13 A | Domain Expansion: Bloodbath | 0 | 25 |
| Body Manipulation | 7 | 3 P 4 M | 2 A 1 P 1 As 3 M | Graverobber, Brain Manipulation | 5 | 2 |
| Boogie Woogie | 9 | 6 A 2 P 1 M | 8 A 1 P | Beguiling Tactics, Maximum: Best Friend | 1 | 13 |
| Centipede Shroud | 9 | 5 A 4 P | 8 A 1 As | Cursed Centipede, Earthquake, Centipede Festival | 1 | 11 |
| Clone | 9 | 5 A 4 P | 8 A 1 As | Four is a Party, Meant to be Expendable, Unstoppable Legion, Maximum: Conga Line | 1 | 111 |
| Comedian | 10 | 9 A 1 P | 8 A 1 P 1 As | — | 2 | 9 |
| Construction | 9 | 5 A 3 P 1 M | 6 A 2 P 1 M | Construct, Insectoid Armor, Domain Expansion: Threefold Affliction | 3 | 13 |
| Contractual Recreation | 9 | 6 A 3 P | 7 A 2 P | Contractual Control, Master of Receipts | 2 | 8 |
| Cursed Cannon | 10 | 6 A 4 P | 10 A | Maximum: Granita Lusso, Cursed Shield, Highest Output Alive, Parfait Singulier | 0 | 9 |
| Cursed Circuitry | 9 | 6 A 3 P | 9 A | Closed Circuit, Layered Grid, Maximum: Overclock | 0 | 4 |
| Cursed Corpse Creation | 9 | 3 A 3 P 3 M | 5 A 1 P 1 As 2 M | Maximum: Prized Creation, Cursed Tactician, Mutate Specialist | 4 | 4 |
| Cursed Speech | 9 | 8 A 1 P | 9 A | Megaphone | 0 | 15 |
| Cursed Spirit Manipulation | 9 | 5 A 4 P | 9 A | Curse Infused Spirits, Maximum: Uzumaki, Domain Expansion: Womb Profusion, Defensive Summoning | 0 | 15 |
| Cursed Transmutation | 9 | 6 A 2 P 1 M | 7 A 1 P 1 As | Amplified Transmute | 2 | 10 |
| Dark Claw | 9 | 5 A 4 P | 9 A | Claws Modifications, Ultimate Claws, Close Combat Specialist, Cutting Edge | 0 | 11 |
| Dark and Light | 12 | 6 A 6 P | 12 A | Light Constructs, Light Techniques, Maximum: Light Speed, Dark Vortex (Reversal), Dazzling Glare, Defensive Constructs | 0 | 29 |
| Deadly Sentencing | 9 | 5 A 4 P | 6 A 2 P 1 As | Tool Versatility, Judgeman Release | 3 | 12 |
| Disaster Flames | 9 | 5 A 4 P | 6 A 1 P 2 As | Heat Extinguishment | 3 | 13 |
| Disaster Storms | 10 | 7 A 3 P | 10 A | Sunshine, Flying Nimbus, Squall | 0 | 13 |
| Disaster Tides | 9 | 8 A 1 M | 8 A 1 P | — | 1 | 6 |
| Disaster Verdure | 9 | 6 A 3 P | 6 A 3 As | — | 3 | 9 |
| Disaster Vermin | 9 | 5 A 4 P | 8 A 1 P | Stillbirth Colony, Reinforced Vermin, Festering Life Sword | 1 | 9 |
| Divergent Fist | 8 | 7 A 1 P | 8 A | Opportunistic Blow | 0 | 10 |
| Dragon Vein | 9 | 6 A 3 P | 9 A | Ley Line Extension, Ground Control, Maximum: Dragon Pulse | 0 | 6 |
| Earth Manipulation | 11 | 8 A 2 P 1 M | 9 A 2 P | Density Manipulation, Rock Burst | 2 | 11 |
| Eight Heads | 10 | 8 A 2 P | 10 A | Fangs of Orochi, Incarnation | 0 | 16 |
| Esoteric Art | 10 | 7 A 3 P | 6 A 4 P | — | 4 | 6 |
| Explosive Flesh | 9 | 7 A 2 P | 9 A | Living Bomb, Maximum: Bites the Dust | 0 | 10 |
| Fa Jin | 10 | 9 A 1 P | 10 A | Maximum: Destructive Release | 0 | 18 |
| Faceless God | 9 | 2 A 7 P | 7 A 2 As | Madness Enhancement, Maximum: Rumination, Domain Expansion: Theia Mania, Face of Wisdom, Veil of the Faceless God | 2 | 13 |
| Fate | 9 | 5 A 3 P 1 M | 6 A 1 P 2 As | Cursed Eyes of Fate, Web of Fate | 3 | 10 |
| G Warstaff | 9 | 3 A 5 P 1 As | 8 A 1 As | Highlighted Panels, Predictable Strikes, Precognition, Greater Foresight, GG True Warstaff, Maximum: Omniscient Reader’s Viewpoint | 1 | 10 |
| Golden Hour | 10 | 8 A 2 P | 10 A | Quick Pose, Prime Time | 0 | 8 |
| Hair Manipulation | 9 | 8 A 1 P | 9 A | Mega-Drill | 0 | 5 |
| Heart Catch | 9 | 7 A 2 P | 9 A | Hands of Love, Handy Dandy | 0 | 6 |
| Ice Formation | 9 | 8 A 1 P | 9 A | Maximum: Shatter | 0 | 7 |
| Idle Transfiguration | 10 | 7 A 3 P | 8 A 2 P | Body Clone | 2 | 22 |
| Illusive Mirage | 9 | 7 A 2 P | 6 A 2 P 1 As | Cursed Tracking | 3 | 3 |
| Inverse | 9 | 5 A 4 P | 6 A 3 P | Maximum: Antithesis | 3 | 7 |
| Laplace’s Demon | 10 | 8 A 2 P | 10 A | Hyper-Intellect, Calculate Scenario | 0 | 6 |
| Limitless | 9 | 2 A 7 P | 9 A | Infinity, Lapse Blue, Teleportation, Offensive Infinity, Domain Expansion: Unlimited Void, Maximum: Hollow Purple, Delayed Purple | 0 | 52 |
| Love Rendezvous | 9 | 5 A 4 P | 7 A 1 P 1 As | Gravity, Repelling Forces, Maximum: Star Crossed | 2 | 8 |
| Miracle | 10 | 7 A 3 P | 10 A | Fated for Fortune, Domain Expansion: Luck of the Draw, Innate Luck | 0 | 9 |
| Missile Fist | 9 | 6 A 3 P | 9 A | Maximum: Brutal Bombardment, Exploding Fighting Spirit, Armored Missile Fist | 0 | 9 |
| Moon Dregs | 10 | 7 A 3 P | 10 A | Lunar Jellyfish, Solar Jellyfish, Maximum: Crippling Neurotoxin | 0 | 5 |
| Mythical Beast Amber | 9 | 5 A 4 P | 9 A | Lightning Discharge, Mythical Beast Amber Release, Domain Expansion: Lightning God’s Realm, Mythical Beast Suppression | 0 | 16 |
| New Shadow Style | 9 | 6 A 3 P | 9 A | Evening Moon Sword Drawing, Perfect Shadow Style, Instantaneous Attack | 0 | 6 |
| Pachinko Fever | 9 | 8 A 1 P | 8 A 1 P | Maximum: Love Train | 1 | 15 |
| Pain Killer | 10 | 8 A 2 P | 10 A | Pain Breaker, Maximum: Panacea | 0 | 8 |
| Paralyzing Gaze | 9 | 8 A 1 P | 9 A | Eye Drops | 0 | 6 |
| Prayer Song | 9 | 7 A 2 P | 9 A | Caesura, Maximum: Double Time | 0 | 12 |
| Projection Sorcery | 9 | 6 A 3 P | 9 A | Projection, Acceleration, Air Shatter | 0 | 11 |
| Puppet Manipulation | 9 | 2 A 6 P 1 M | 8 A 1 As | Ultimate Mechamaru, Lesser Puppet, Advanced Puppet, Absolute Puppet, Puppet Armor, Communication Puppets | 1 | 4 |
| Ratio | 9 | 8 A 1 P | 8 A 1 P | Ratio | 1 | 7 |
| Regalia | 9 | 6 A 3 P | 7 A 2 P | Cursed Wave, Divine Protection | 2 | 8 |
| Retrograde | 9 | 4 A 5 P | 7 A 2 P | Reversion, Enhanced Reversion, Invert Causality, Retrograde Station | 2 | 12 |
| Rockstar | 9 | 7 A 2 P | 8 A 1 P | Rock Squad | 1 | 7 |
| Rot | 11 | 8 A 3 P | 11 A | Lifeblood, Blackened Blood, Wing King Improvement | 0 | 17 |
| Schrift X | 10 | 7 A 2 P 1 M | 10 A | X-Axis Shot, Piercing Burst, Maximum: Sancrosanct | 0 | 10 |
| Seance | 9 | 2 A 5 P 2 M | 6 A 2 P 1 As | Seance, Maximum: Black Seance, Possession, Cling to Life | 3 | 7 |
| Shadow Killer | 10 | 1 A 9 P | 7 A 2 P 1 As | Shadow Strike, Dark Binding, Shadows of Mortality, Domain Expansion: Zero Hour, Merciful Shadow, Shadow Release | 3 | 8 |
| Shrine | 10 | 8 A 2 P | 10 A | Slicing and Severing, Chainsaw Dismantle | 0 | 32 |
| Sky Manipulation | 9 | 7 A 2 P | 8 A 1 P | Sky Shape, Sky Destruction | 1 | 8 |
| Solo Forbidden Zone | 9 | 8 A 1 P | 9 A | Depletion Zone | 0 | 11 |
| Star Dictator | 9 | 9 A | 8 A 1 P | — | 1 | 2 |
| Star Rage | 9 | 8 A 1 P | 9 A | Virtual Mass Decrease | 0 | 6 |
| Starlight Symphony | 9 | 8 A 1 P | 9 A | Maximum: Fog of Exorcism | 0 | 6 |
| Straw Doll Technique | 9 | 6 A 3 P | 9 A | Cursed Doll Transformation, 1000 Needles, Maximum: Last Nail in the Coffin | 0 | 13 |
| Technique Extermination | 9 | 8 A 1 P | 8 A 1 M | Technique Ignition | 1 | 5 |
| Teleportation | 9 | 7 A 2 P | 8 A 1 P | Offensive Shunt | 1 | 10 |
| Ten Shadows | 10 | 9 P 1 M | 9 A 1 As | Divine Dogs, Trial, Totality, Shadow Manipulation, Well’s Unknown Abyss, Domain Expansion: Chimera Shadow Garden, Light Manipulation, Chimerafication, Maximum: Embodiment | 1 | 31 |
| Tool Manipulation | 12 | 10 A 1 P 1 M | 12 A | Tools of the Craft, Maximum: Tsukumogami | 0 | 9 |
| Triple Core | 10 | 10 A | 10 A | — | 0 | 4 |
| Vairocana | 10 | 8 A 2 P | 6 A 1 P 3 As | Tides of Harmony | 4 | 10 |
| Vengeful Spirit Manipulation | 9 | 2 A 7 P | 9 A | Partial Manifestation, Vengeful Spirit Manifestation, Mimicry, Stronger Bond, Domain Expansion: True Mutual Love, Partial Manifestation Versatility, Technique Storage | 0 | 16 |
| Voracity | 9 | 3 A 5 P 1 M | 7 A 1 P 1 As | Digestion, Cannibalism, Necrophage, Gourmand | 2 | 10 |

## Pendientes

Qué falta en cada rasgo está en su nota, visible en la ficha y en el inspector. Una parte es decisión de la mesa y no se va a automatizar.

- **Antigravity System**: Antigravity (parcial), Gravity System (parcial).
- **Auspicious Beast Summon**: Auspicious Beast #4: Ryu (parcial), Domain Expansion: Auspicious Beasts’ Realm (parcial).
- **Black Bird Manipulation**: White Bird Manipulation (parcial).
- **Black Box**: Dark Cube (asistido), Perfect Cube (asistido).
- **Body Manipulation**: Skill Theft (asistido), Immortality (manual), Flawless Acting (manual), Memory Bank (manual), Maximum: Backup (parcial).
- **Boogie Woogie**: Boogie (parcial).
- **Centipede Shroud**: Insect Storage (asistido).
- **Clone**: Object Cloning (asistido).
- **Comedian**: Domain Expansion: Stand Up Comedy (asistido), Super Gag (parcial).
- **Construction**: Liquid Metal (parcial), Deconstruction (parcial), Imbue (manual).
- **Contractual Recreation**: Contractual Transformation (parcial), Bulk Buyer (parcial).
- **Cursed Corpse Creation**: Cursed Corpse Creation (parcial), Perfect Creations (asistido), Expert Maker (manual), Soul Imbuement (manual).
- **Cursed Transmutation**: Cursed Immutation (asistido), Transmute Aether (parcial).
- **Deadly Sentencing**: Domain Expansion: Deadly Sentencing (parcial), Gavel Improvements (parcial), Proven Innocence (asistido).
- **Disaster Flames**: Ember Insects (parcial), Pyrokinesis (asistido), Hellscape (asistido).
- **Disaster Tides**: Shoal (parcial).
- **Disaster Verdure**: Flower Field (asistido), Chlorokinesis (asistido), Bouquet (asistido).
- **Disaster Vermin**: Vermin Techniques (parcial).
- **Earth Manipulation**: Dustify (parcial), Arms of the Giant (parcial).
- **Esoteric Art**: Impasto Canvas (parcial), Sgraffito (parcial), Diptych (parcial), Air Brush (parcial).
- **Faceless God**: Madness Inducement (asistido), Obsession and Insanity (asistido).
- **Fate**: Karmic Entanglement (asistido), Freedom (asistido), Maximum: Shears of Three Fates (parcial).
- **G Warstaff**: Backstory Flashback (asistido).
- **Idle Transfiguration**: Transfiguration Adept (parcial), Awakening (parcial).
- **Illusive Mirage**: Object Distortion (asistido), Domain Expansion: House of Mirrors (parcial), Maximum: Absolute Perspective (parcial).
- **Inverse**: Extreme Opposites (parcial), Break the Strong (parcial), Inverted Field (parcial).
- **Love Rendezvous**: Love Rendezvous (parcial), Hate Separation (asistido).
- **Pachinko Fever**: Joint Bankruptcy (parcial).
- **Puppet Manipulation**: Maximum: Ultimate Puppet (asistido).
- **Ratio**: Weapon Breaker (parcial).
- **Regalia**: Soul Bound Treasure (parcial), Regalia Versatility (parcial).
- **Retrograde**: Domain Expansion: Requiem of Retrograde (parcial), Flash Regress (parcial).
- **Rockstar**: Emotional Melodies (parcial).
- **Seance**: Blessing of the Grateful Dead (asistido), Bestial Seance (parcial), Perfect Ritual (parcial).
- **Shadow Killer**: Void Steps (parcial), Shadow User (asistido), Maximum: Heavenly Star of Darkness (parcial).
- **Sky Manipulation**: Sky Shape Improvement (parcial).
- **Star Dictator**: Star Guardian (parcial).
- **Technique Extermination**: Archangel’s Present (manual).
- **Teleportation**: Maximum: Soul Swap (parcial).
- **Ten Shadows**: Shadow User (asistido).
- **Vairocana**: Balance (asistido), Cosmic Genesis (Reversal) (asistido), Entropy (Reversal) (parcial), Chaos Control (asistido).
- **Voracity**: Hunger of the Accursed (asistido), Maximum: Body of the Devourer (parcial).
