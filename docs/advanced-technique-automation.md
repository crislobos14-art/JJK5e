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
| Blood Manipulation (fase 5) | Completa: faltaba la sangre ajena en Bloodbath. |
| Cursed Spirit Manipulation (fase 6) | Falta extraer acciones de los espíritus en Uzumaki. |
| Projection Sorcery (fase 8) | Rasgos base completos. |
| Construction (fase 11) | Armas creadas y mezcladas. Los objetos corrientes, en la mesa. |
| Ten Shadows, Limitless, Vengeful Spirit, Dark and Light (fases 1 a 4) | Trabajo de 3.33 a 3.35. Quedan los pendientes de la lista. |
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
| Antigravity System | 9 | 1 A 8 P | 1 A 8 P | — | 8 | 7 |
| Auspicious Beast Summon | 9 | 4 A 5 P | 4 A 5 P | — | 5 | 4 |
| Black Bird Manipulation | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 6 |
| Black Box | 10 | 4 A 6 P | 4 A 6 P | — | 6 | 9 |
| Blazing Courage | 11 | 7 A 4 P | 7 A 4 P | — | 4 | 6 |
| Blood Manipulation | 13 | 12 A 1 P | 13 A | Domain Expansion: Bloodbath | 0 | 24 |
| Body Manipulation | 7 | 3 P 4 M | 3 P 4 M | — | 7 | 1 |
| Boogie Woogie | 9 | 6 A 2 P 1 M | 6 A 2 P 1 M | — | 3 | 12 |
| Centipede Shroud | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 7 |
| Clone | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 99 |
| Comedian | 10 | 9 A 1 P | 9 A 1 P | — | 1 | 7 |
| Construction | 9 | 5 A 3 P 1 M | 7 A 1 P 1 M | Construct, Domain Expansion: Threefold Affliction | 2 | 10 |
| Contractual Recreation | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 5 |
| Cursed Cannon | 10 | 6 A 4 P | 6 A 4 P | — | 4 | 7 |
| Cursed Circuitry | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 2 |
| Cursed Corpse Creation | 9 | 3 A 3 P 3 M | 3 A 3 P 3 M | — | 6 | 2 |
| Cursed Speech | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 12 |
| Cursed Spirit Manipulation | 9 | 5 A 4 P | 8 A 1 P | Curse Infused Spirits, Domain Expansion: Womb Profusion, Defensive Summoning | 1 | 10 |
| Cursed Transmutation | 9 | 6 A 2 P 1 M | 6 A 2 P 1 M | — | 3 | 5 |
| Dark Claw | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 8 |
| Dark and Light | 12 | 6 A 6 P | 6 A 6 P | — | 6 | 24 |
| Deadly Sentencing | 9 | 5 A 4 P | 6 A 3 P | Tool Versatility | 3 | 10 |
| Disaster Flames | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 9 |
| Disaster Storms | 10 | 7 A 3 P | 7 A 3 P | — | 3 | 7 |
| Disaster Tides | 9 | 8 A 1 M | 8 A 1 M | — | 1 | 5 |
| Disaster Verdure | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 6 |
| Disaster Vermin | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 4 |
| Divergent Fist | 8 | 7 A 1 P | 7 A 1 P | — | 1 | 8 |
| Dragon Vein | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 3 |
| Earth Manipulation | 11 | 8 A 2 P 1 M | 8 A 2 P 1 M | — | 3 | 6 |
| Eight Heads | 10 | 8 A 2 P | 8 A 2 P | — | 2 | 13 |
| Esoteric Art | 10 | 7 A 3 P | 7 A 3 P | — | 3 | 4 |
| Explosive Flesh | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 8 |
| Fa Jin | 10 | 9 A 1 P | 9 A 1 P | — | 1 | 14 |
| Faceless God | 9 | 2 A 7 P | 2 A 7 P | — | 7 | 10 |
| Fate | 9 | 5 A 3 P 1 M | 6 A 3 P | Cursed Eyes of Fate, Web of Fate | 3 | 9 |
| G Warstaff | 9 | 3 A 5 P 1 As | 5 A 3 P 1 As | Highlighted Panels, Precognition | 4 | 7 |
| Golden Hour | 10 | 8 A 2 P | 8 A 2 P | — | 2 | 4 |
| Hair Manipulation | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 4 |
| Heart Catch | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 5 |
| Ice Formation | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 3 |
| Idle Transfiguration | 10 | 7 A 3 P | 7 A 3 P | — | 3 | 20 |
| Illusive Mirage | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 2 |
| Inverse | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 3 |
| Laplace’s Demon | 10 | 8 A 2 P | 8 A 2 P | — | 2 | 4 |
| Limitless | 9 | 2 A 7 P | 2 A 7 P | — | 7 | 44 |
| Love Rendezvous | 9 | 5 A 4 P | 5 A 4 P | — | 4 | 4 |
| Miracle | 10 | 7 A 3 P | 7 A 3 P | — | 3 | 4 |
| Missile Fist | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 5 |
| Moon Dregs | 10 | 7 A 3 P | 7 A 3 P | — | 3 | 4 |
| Mythical Beast Amber | 9 | 5 A 4 P | 6 A 3 P | Lightning Discharge | 3 | 15 |
| New Shadow Style | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 5 |
| Pachinko Fever | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 13 |
| Pain Killer | 10 | 8 A 2 P | 8 A 2 P | — | 2 | 4 |
| Paralyzing Gaze | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 3 |
| Prayer Song | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 7 |
| Projection Sorcery | 9 | 6 A 3 P | 8 A 1 P | Projection, Acceleration | 1 | 10 |
| Puppet Manipulation | 9 | 2 A 6 P 1 M | 2 A 6 P 1 M | — | 7 | 1 |
| Ratio | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 4 |
| Regalia | 9 | 6 A 3 P | 7 A 2 P | Divine Protection | 2 | 2 |
| Retrograde | 9 | 4 A 5 P | 4 A 5 P | — | 5 | 6 |
| Rockstar | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 3 |
| Rot | 11 | 8 A 3 P | 8 A 3 P | — | 3 | 11 |
| Schrift X | 10 | 7 A 2 P 1 M | 7 A 2 P 1 M | — | 3 | 5 |
| Seance | 9 | 2 A 5 P 2 M | 2 A 5 P 2 M | — | 7 | 4 |
| Shadow Killer | 10 | 1 A 9 P | 1 A 9 P | — | 9 | 5 |
| Shrine | 10 | 8 A 2 P | 9 A 1 P | Chainsaw Dismantle | 1 | 22 |
| Sky Manipulation | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 2 |
| Solo Forbidden Zone | 9 | 8 A 1 P | 9 A | Depletion Zone | 0 | 9 |
| Star Dictator | 9 | 9 A | 9 A | — | 0 | 1 |
| Star Rage | 9 | 8 A 1 P | 9 A | Virtual Mass Decrease | 0 | 6 |
| Starlight Symphony | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 4 |
| Straw Doll Technique | 9 | 6 A 3 P | 6 A 3 P | — | 3 | 9 |
| Technique Extermination | 9 | 8 A 1 P | 8 A 1 P | — | 1 | 3 |
| Teleportation | 9 | 7 A 2 P | 7 A 2 P | — | 2 | 8 |
| Ten Shadows | 10 | 9 P 1 M | 9 P 1 M | — | 10 | 24 |
| Tool Manipulation | 12 | 10 A 1 P 1 M | 10 A 1 P 1 M | — | 2 | 8 |
| Triple Core | 10 | 10 A | 10 A | — | 0 | 2 |
| Vairocana | 10 | 8 A 2 P | 8 A 2 P | — | 2 | 7 |
| Vengeful Spirit Manipulation | 9 | 2 A 7 P | 2 A 7 P | — | 7 | 12 |
| Voracity | 9 | 3 A 5 P 1 M | 3 A 5 P 1 M | — | 6 | 5 |

## Pendientes

Qué falta en cada rasgo está en su nota, visible en la ficha y en el inspector. Una parte es decisión de la mesa y no se va a automatizar.

- **Antigravity System**: Antigravity (parcial), Gravity Field (parcial), Antigravity Shield (parcial), Boosted System (parcial), Domain Expansion: Zero Gravity (parcial), Gravity System (parcial), Levitation System (parcial), Dense Antigravity Shield (parcial).
- **Auspicious Beast Summon**: Auspicious Beast #3: Kirin (parcial), Auspicious Beast #4: Ryu (parcial), Domain Expansion: Auspicious Beasts’ Realm (parcial), Inauspicious Beast Banishment (parcial), Zero Friction (parcial).
- **Black Bird Manipulation**: Bird Strike (parcial), Domain Expansion: Black Mahakala (parcial), White Bird Manipulation (parcial), Maximum: Kamikaze (parcial).
- **Black Box**: Dark Cube (parcial), Perfect Cube (parcial), Maximum: Midnight Armor (parcial), Glass Box (parcial), Glass Weakening (parcial), Instant Manifestation (parcial).
- **Blazing Courage**: Maximum: Conflagration (parcial), Domain Expansion: Fire of the Heart (parcial), Freezing Resolve (parcial), Mantle of Resolve (parcial).
- **Body Manipulation**: Graverobber (parcial), Skill Theft (manual), Immortality (manual), Brain Manipulation (parcial), Flawless Acting (manual), Memory Bank (manual), Maximum: Backup (parcial).
- **Boogie Woogie**: Boogie (parcial), Beguiling Tactics (parcial), Maximum: Best Friend (manual).
- **Centipede Shroud**: Cursed Centipede (parcial), Insect Storage (parcial), Earthquake (parcial), Centipede Festival (parcial).
- **Clone**: Four is a Party (parcial), Meant to be Expendable (parcial), Unstoppable Legion (parcial), Maximum: Conga Line (parcial).
- **Comedian**: Super Gag (parcial).
- **Construction**: Insectoid Armor (parcial), Imbue (manual).
- **Contractual Recreation**: Contractual Control (parcial), Bulk Buyer (parcial), Master of Receipts (parcial).
- **Cursed Cannon**: Maximum: Granita Lusso (parcial), Cursed Shield (parcial), Highest Output Alive (parcial), Parfait Singulier (parcial).
- **Cursed Circuitry**: Closed Circuit (parcial), Layered Grid (parcial), Maximum: Overclock (parcial).
- **Cursed Corpse Creation**: Cursed Corpse Creation (parcial), Maximum: Prized Creation (manual), Expert Maker (manual), Soul Imbuement (manual), Cursed Tactician (parcial), Mutate Specialist (parcial).
- **Cursed Speech**: Megaphone (parcial).
- **Cursed Spirit Manipulation**: Maximum: Uzumaki (parcial).
- **Cursed Transmutation**: Cursed Immutation (parcial), Amplified Transmute (manual), Transmute Aether (parcial).
- **Dark Claw**: Claws Modifications (parcial), Ultimate Claws (parcial), Close Combat Specialist (parcial), Cutting Edge (parcial).
- **Dark and Light**: Light Constructs (parcial), Light Techniques (parcial), Maximum: Light Speed (parcial), Dark Vortex (Reversal) (parcial), Dazzling Glare (parcial), Defensive Constructs (parcial).
- **Deadly Sentencing**: Domain Expansion: Deadly Sentencing (parcial), Gavel Improvements (parcial), Judgeman Release (parcial).
- **Disaster Flames**: Ember Insects (parcial), Heat Extinguishment (parcial), Pyrokinesis (parcial), Hellscape (parcial).
- **Disaster Storms**: Sunshine (parcial), Flying Nimbus (parcial), Squall (parcial).
- **Disaster Tides**: Shoal (manual).
- **Disaster Verdure**: Flower Field (parcial), Chlorokinesis (parcial), Bouquet (parcial).
- **Disaster Vermin**: Stillbirth Colony (parcial), Reinforced Vermin (parcial), Vermin Techniques (parcial), Festering Life Sword (parcial).
- **Divergent Fist**: Opportunistic Blow (parcial).
- **Dragon Vein**: Ley Line Extension (parcial), Ground Control (parcial), Maximum: Dragon Pulse (parcial).
- **Earth Manipulation**: Density Manipulation (manual), Rock Burst (parcial), Arms of the Giant (parcial).
- **Eight Heads**: Fangs of Orochi (parcial), Incarnation (parcial).
- **Esoteric Art**: Sgraffito (parcial), Diptych (parcial), Air Brush (parcial).
- **Explosive Flesh**: Living Bomb (parcial), Maximum: Bites the Dust (parcial).
- **Fa Jin**: Maximum: Destructive Release (parcial).
- **Faceless God**: Madness Inducement (parcial), Madness Enhancement (parcial), Obsession and Insanity (parcial), Maximum: Rumination (parcial), Domain Expansion: Theia Mania (parcial), Face of Wisdom (parcial), Veil of the Faceless God (parcial).
- **Fate**: Karmic Entanglement (parcial), Freedom (parcial), Maximum: Shears of Three Fates (parcial).
- **G Warstaff**: Predictable Strikes (asistido), Greater Foresight (parcial), GG True Warstaff (parcial), Maximum: Omniscient Reader’s Viewpoint (parcial).
- **Golden Hour**: Quick Pose (parcial), Prime Time (parcial).
- **Hair Manipulation**: Mega-Drill (parcial).
- **Heart Catch**: Hands of Love (parcial), Handy Dandy (parcial).
- **Ice Formation**: Maximum: Shatter (parcial).
- **Idle Transfiguration**: Body Clone (parcial), Transfiguration Adept (parcial), Awakening (parcial).
- **Illusive Mirage**: Cursed Tracking (parcial), Maximum: Absolute Perspective (parcial).
- **Inverse**: Extreme Opposites (parcial), Break the Strong (parcial), Inverted Field (parcial), Maximum: Antithesis (parcial).
- **Laplace’s Demon**: Hyper-Intellect (parcial), Calculate Scenario (parcial).
- **Limitless**: Infinity (parcial), Lapse Blue (parcial), Teleportation (parcial), Offensive Infinity (parcial), Domain Expansion: Unlimited Void (parcial), Maximum: Hollow Purple (parcial), Delayed Purple (parcial).
- **Love Rendezvous**: Love Rendezvous (parcial), Gravity (parcial), Repelling Forces (parcial), Maximum: Star Crossed (parcial).
- **Miracle**: Fated for Fortune (parcial), Domain Expansion: Luck of the Draw (parcial), Innate Luck (parcial).
- **Missile Fist**: Maximum: Brutal Bombardment (parcial), Exploding Fighting Spirit (parcial), Armored Missile Fist (parcial).
- **Moon Dregs**: Lunar Jellyfish (parcial), Solar Jellyfish (parcial), Maximum: Crippling Neurotoxin (parcial).
- **Mythical Beast Amber**: Mythical Beast Amber Release (parcial), Domain Expansion: Lightning God’s Realm (parcial), Mythical Beast Suppression (parcial).
- **New Shadow Style**: Evening Moon Sword Drawing (parcial), Perfect Shadow Style (parcial), Instantaneous Attack (parcial).
- **Pachinko Fever**: Maximum: Love Train (parcial).
- **Pain Killer**: Pain Breaker (parcial), Maximum: Panacea (parcial).
- **Paralyzing Gaze**: Eye Drops (parcial).
- **Prayer Song**: Caesura (parcial), Maximum: Double Time (parcial).
- **Projection Sorcery**: Air Shatter (parcial).
- **Puppet Manipulation**: Ultimate Mechamaru (parcial), Lesser Puppet (parcial), Advanced Puppet (parcial), Absolute Puppet (parcial), Puppet Armor (parcial), Communication Puppets (parcial), Maximum: Ultimate Puppet (manual).
- **Ratio**: Ratio (parcial).
- **Regalia**: Cursed Wave (parcial), Regalia Versatility (parcial).
- **Retrograde**: Reversion (parcial), Enhanced Reversion (parcial), Invert Causality (parcial), Retrograde Station (parcial), Flash Regress (parcial).
- **Rockstar**: Emotional Melodies (parcial), Rock Squad (parcial).
- **Rot**: Lifeblood (parcial), Blackened Blood (parcial), Wing King Improvement (parcial).
- **Schrift X**: X-Axis Shot (parcial), Piercing Burst (manual), Maximum: Sancrosanct (parcial).
- **Seance**: Seance (parcial), Blessing of the Grateful Dead (parcial), Maximum: Black Seance (parcial), Possession (parcial), Bestial Seance (manual), Perfect Ritual (parcial), Cling to Life (manual).
- **Shadow Killer**: Shadow Strike (parcial), Dark Binding (parcial), Void Steps (parcial), Shadows of Mortality (parcial), Domain Expansion: Zero Hour (parcial), Merciful Shadow (parcial), Shadow Release (parcial), Shadow User (parcial), Maximum: Heavenly Star of Darkness (parcial).
- **Shrine**: Slicing and Severing (parcial).
- **Sky Manipulation**: Sky Shape (parcial), Sky Destruction (parcial).
- **Starlight Symphony**: Maximum: Fog of Exorcism (parcial).
- **Straw Doll Technique**: Cursed Doll Transformation (parcial), 1000 Needles (parcial), Maximum: Last Nail in the Coffin (parcial).
- **Technique Extermination**: Technique Ignition (parcial).
- **Teleportation**: Offensive Shunt (parcial), Maximum: Soul Swap (parcial).
- **Ten Shadows**: Divine Dogs (parcial), Trial (parcial), Totality (parcial), Shadow Manipulation (parcial), Well’s Unknown Abyss (parcial), Domain Expansion: Chimera Shadow Garden (parcial), Light Manipulation (parcial), Shadow User (parcial), Chimerafication (manual), Maximum: Embodiment (parcial).
- **Tool Manipulation**: Tools of the Craft (manual), Maximum: Tsukumogami (parcial).
- **Vairocana**: Tides of Harmony (parcial), Chaos Control (parcial).
- **Vengeful Spirit Manipulation**: Partial Manifestation (parcial), Vengeful Spirit Manifestation (parcial), Mimicry (parcial), Stronger Bond (parcial), Domain Expansion: True Mutual Love (parcial), Partial Manifestation Versatility (parcial), Technique Storage (parcial).
- **Voracity**: Hunger of the Accursed (parcial), Digestion (parcial), Maximum: Body of the Devourer (parcial), Cannibalism (manual), Necrophage (parcial), Gourmand (parcial).
