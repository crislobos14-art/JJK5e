# Matriz de automatización

Generada con `node tools/coverage-matrix.mjs --write` a partir de los compendios. La CI comprueba que esté al día.

Estados:

- **Automatizado**: el módulo hace todo lo que pide el manual.
- **Parcial**: el módulo hace una parte; la nota del rasgo dice qué queda a mano.
- **Asistido**: el módulo prepara la tirada o el efecto y el jugador lo confirma.
- **Manual**: se resuelve en la mesa; el rasgo lo explica.
- **Nativo**: un arma o un consumible corriente que resuelve dnd5e sin ayuda del módulo.
- **Pendiente**: tiene actividades o efectos, pero nadie lo ha clasificado todavía. No se da por automatizado.
- **Texto**: no tiene mecánica propia (descripción, regla o resumen de la técnica).

Que un rasgo figure como automatizado significa que sus datos y sus pruebas en Node lo cubren. La prueba en un mundo de Foundry con Midi-QOL y DAE sigue pendiente salvo que su auditoría diga lo contrario.

## Por compendio

| Compendio | Total | Automatizado | Nativo | Parcial | Asistido | Manual | Pendiente | Texto | Cobertura con mecánica |
|---|---|---|---|---|---|---|---|---|---|
| Técnicas innatas | 586 | 341 | 0 | 159 | 1 | 4 | 0 | 81 | 68 % automatizado, 99 % con ayuda |
| Dotes | 397 | 124 | 0 | 57 | 2 | 61 | 143 | 10 | 32 % automatizado, 47 % con ayuda |
| Rasgos de clase | 142 | 100 | 0 | 19 | 0 | 4 | 0 | 19 | 81 % automatizado, 97 % con ayuda |
| Equipo | 150 | 48 | 35 | 24 | 0 | 15 | 1 | 27 | 67 % automatizado, 87 % con ayuda |
| Orígenes | 48 | 27 | 0 | 2 | 0 | 4 | 0 | 15 | 82 % automatizado, 88 % con ayuda |
| Trasfondos | 22 | 16 | 0 | 0 | 0 | 1 | 0 | 5 | 94 % automatizado, 94 % con ayuda |

## Por técnica innata

Rasgos de la técnica (sin contar el resumen «Innate Technique»), con sus inversiones, técnicas Maximum y expansiones de dominio.

| Técnica | Rasgos | Acciones | Automatizado | Parcial | Asistido / manual | Pendiente | Inversiones | Maximum | Dominio |
|---|---|---|---|---|---|---|---|---|---|
| Antigravity System | 6 | 16 | 0 | 6 | 0 | 0 | 1 | 0 | 1 |
| Auspicious Beast Summon | 6 | 12 | 1 | 5 | 0 | 0 | 1 | 0 | 1 |
| Black Bird Manipulation | 6 | 13 | 2 | 4 | 0 | 0 | 1 | 0 | 1 |
| Black Box | 7 | 10 | 2 | 5 | 0 | 0 | 2 | 1 | 1 |
| Blazing Courage | 7 | 19 | 3 | 4 | 0 | 0 | 2 | 1 | 1 |
| Blood Manipulation | 7 | 18 | 5 | 2 | 0 | 0 | 1 | 0 | 1 |
| Body Manipulation | 4 | 2 | 0 | 2 | 2 | 0 | 1 | 0 | 0 |
| Boogie Woogie | 6 | 10 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Centipede Shroud | 6 | 13 | 3 | 3 | 0 | 0 | 1 | 0 | 1 |
| Clone | 6 | 10 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Comedian | 7 | 18 | 7 | 0 | 0 | 0 | 2 | 1 | 1 |
| Construction | 6 | 11 | 3 | 3 | 0 | 0 | 1 | 0 | 1 |
| Contractual Recreation | 6 | 20 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Cursed Cannon | 6 | 12 | 4 | 2 | 0 | 0 | 1 | 1 | 1 |
| Cursed Circuitry | 6 | 11 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Cursed Corpse Creation | 5 | 9 | 3 | 1 | 1 | 0 | 0 | 1 | 0 |
| Cursed Speech | 6 | 17 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Cursed Spirit Manipulation | 6 | 14 | 3 | 3 | 0 | 0 | 1 | 1 | 1 |
| Cursed Transmutation | 6 | 18 | 5 | 1 | 0 | 0 | 1 | 1 | 1 |
| Dark and Light | 8 | 19 | 3 | 5 | 0 | 0 | 3 | 1 | 1 |
| Dark Claw | 6 | 15 | 4 | 2 | 0 | 0 | 1 | 1 | 1 |
| Deadly Sentencing | 6 | 16 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Disaster Flames | 6 | 14 | 3 | 3 | 0 | 0 | 1 | 1 | 1 |
| Disaster Storms | 7 | 11 | 6 | 1 | 0 | 0 | 2 | 1 | 1 |
| Disaster Tides | 6 | 12 | 5 | 1 | 0 | 0 | 1 | 1 | 1 |
| Disaster Verdure | 6 | 14 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Disaster Vermin | 6 | 7 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Divergent Fist | 5 | 7 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| Dragon Vein | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Earth Manipulation | 8 | 21 | 8 | 0 | 0 | 0 | 3 | 0 | 1 |
| Eight Heads | 6 | 9 | 5 | 1 | 0 | 0 | 1 | 1 | 1 |
| Esoteric Art | 7 | 18 | 6 | 1 | 0 | 0 | 2 | 0 | 1 |
| Explosive Flesh | 6 | 16 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Fa Jin | 7 | 14 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Faceless God | 6 | 14 | 0 | 6 | 0 | 0 | 1 | 1 | 1 |
| Fate | 6 | 9 | 3 | 3 | 0 | 0 | 1 | 0 | 1 |
| G Warstaff | 6 | 14 | 3 | 2 | 1 | 0 | 1 | 0 | 1 |
| Golden Hour | 7 | 10 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Hair Manipulation | 6 | 13 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Heart Catch | 6 | 10 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Ice Formation | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Idle Transfiguration | 6 | 21 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Illusive Mirage | 6 | 13 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Inverse | 6 | 8 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Laplace’s Demon | 7 | 15 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Limitless | 6 | 17 | 0 | 6 | 0 | 0 | 1 | 0 | 1 |
| Love Rendezvous | 6 | 12 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Miracle | 7 | 10 | 5 | 2 | 0 | 0 | 1 | 0 | 1 |
| Missile Fist | 6 | 13 | 4 | 2 | 0 | 0 | 1 | 1 | 1 |
| Moon Dregs | 7 | 10 | 4 | 2 | 1 | 0 | 2 | 0 | 1 |
| Mythical Beast Amber | 6 | 20 | 0 | 6 | 0 | 0 | 1 | 0 | 1 |
| New Shadow Style | 5 | 8 | 3 | 2 | 0 | 0 | 0 | 0 | 0 |
| Pachinko Fever | 6 | 19 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Pain Killer | 7 | 9 | 5 | 2 | 0 | 0 | 2 | 0 | 1 |
| Paralyzing Gaze | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Prayer Song | 6 | 14 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Projection Sorcery | 6 | 9 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Puppet Manipulation | 6 | 10 | 2 | 4 | 0 | 0 | 1 | 0 | 1 |
| Ratio | 6 | 7 | 3 | 3 | 0 | 0 | 1 | 0 | 1 |
| Regalia | 6 | 12 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Retrograde | 6 | 13 | 2 | 4 | 0 | 0 | 1 | 0 | 1 |
| Rockstar | 6 | 9 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Rot | 7 | 19 | 5 | 2 | 0 | 0 | 1 | 1 | 1 |
| Schrift X | 7 | 10 | 6 | 1 | 0 | 0 | 2 | 0 | 1 |
| Seance | 6 | 10 | 2 | 4 | 0 | 0 | 1 | 1 | 1 |
| Shadow Killer | 7 | 13 | 0 | 7 | 0 | 0 | 2 | 0 | 1 |
| Shrine | 6 | 9 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Sky Manipulation | 6 | 10 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Solo Forbidden Zone | 6 | 9 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Star Dictator | 6 | 9 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Star Rage | 6 | 7 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Starlight Symphony | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Straw Doll Technique | 6 | 16 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Technique Extermination | 6 | 9 | 5 | 1 | 0 | 0 | 1 | 1 | 1 |
| Teleportation | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Ten Shadows | 7 | 30 | 0 | 7 | 0 | 0 | 1 | 0 | 1 |
| Tool Manipulation | 9 | 14 | 7 | 2 | 0 | 0 | 1 | 0 | 1 |
| Triple Core | 6 | 15 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Vairocana | 7 | 11 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Vengeful Spirit Manipulation | 6 | 11 | 1 | 5 | 0 | 0 | 1 | 0 | 1 |
| Voracity | 6 | 9 | 2 | 4 | 0 | 0 | 1 | 1 | 1 |

## Qué queda a mano en cada técnica

Rasgos no automatizados del todo. Su nota de automatización, en la ficha y en la tabla de la técnica, explica qué hacer.

- **Antigravity System**: Antigravity (parcial), Antigravity Shield (parcial), Boosted System (parcial), Domain Expansion: Zero Gravity (parcial), Gravity Field (parcial), Gravity System (parcial).
- **Auspicious Beast Summon**: Auspicious Beast #1: Kaichi (parcial), Auspicious Beast #3: Kirin (parcial), Auspicious Beast #4: Ryu (parcial), Domain Expansion: Auspicious Beasts’ Realm (parcial), Inauspicious Beast Banishment (parcial).
- **Black Bird Manipulation**: Bird Strike (parcial), Cursed Crows (parcial), Domain Expansion: Black Mahakala (parcial), White Bird Manipulation (parcial).
- **Black Box**: Dark Cube (parcial), Glass Box (parcial), Glass Weakening (parcial), Maximum: Midnight Armor (parcial), Perfect Cube (parcial).
- **Blazing Courage**: Domain Expansion: Fire of the Heart (parcial), Freezing Resolve (parcial), Mantle of Resolve (parcial), Maximum: Conflagration (parcial).
- **Blood Manipulation**: Blood Techniques (parcial), Domain Expansion: Bloodbath (parcial).
- **Body Manipulation**: Brain Manipulation (parcial), Graverobber (parcial), Immortality (manual), Skill Theft (manual).
- **Boogie Woogie**: Boogie (parcial).
- **Centipede Shroud**: Cursed Centipede (parcial), Earthquake (parcial), Insect Storage (parcial).
- **Clone**: Four is a Party (parcial).
- **Construction**: Construct (parcial), Domain Expansion: Threefold Affliction (parcial), Insectoid Armor (parcial).
- **Contractual Recreation**: Contractual Control (parcial).
- **Cursed Cannon**: Cursed Shield (parcial), Maximum: Granita Lusso (parcial).
- **Cursed Corpse Creation**: Cursed Corpse Creation (parcial), Maximum: Prized Creation (manual).
- **Cursed Spirit Manipulation**: Curse Infused Spirits (parcial), Domain Expansion: Womb Profusion (parcial), Maximum: Uzumaki (parcial).
- **Cursed Transmutation**: Cursed Immutation (parcial).
- **Dark and Light**: Dark Vortex (Reversal) (parcial), Hyperspeed (parcial), Light Constructs (parcial), Light Techniques (parcial), Maximum: Light Speed (parcial).
- **Dark Claw**: Claws Modifications (parcial), Ultimate Claws (parcial).
- **Deadly Sentencing**: Domain Expansion: Deadly Sentencing (parcial), Gavel Improvements (parcial).
- **Disaster Flames**: Ember Insects (parcial), Erupting Volcanoes (parcial), Heat Extinguishment (parcial).
- **Disaster Storms**: Sunshine (parcial).
- **Disaster Tides**: Dehydration (parcial).
- **Disaster Verdure**: Flower Field (parcial).
- **Disaster Vermin**: Almighty Swarm (parcial), Stillbirth Colony (parcial).
- **Eight Heads**: Fangs of Orochi (parcial).
- **Esoteric Art**: Sgraffito (parcial).
- **Explosive Flesh**: Faster Throws (parcial), Living Bomb (parcial).
- **Faceless God**: Domain Expansion: Theia Mania (parcial), Face of Wisdom (parcial), Madness Enhancement (parcial), Madness Inducement (parcial), Maximum: Rumination (parcial), Obsession and Insanity (parcial).
- **Fate**: Cursed Eyes of Fate (parcial), Karmic Entanglement (parcial), Strong Destiny (parcial).
- **G Warstaff**: Highlighted Panels (parcial), Precognition (parcial), Predictable Strikes (asistido).
- **Heart Catch**: Hands of Love (parcial).
- **Idle Transfiguration**: Body Clone (parcial).
- **Inverse**: Break the Strong (parcial), Extreme Opposites (parcial).
- **Limitless**: Domain Expansion: Unlimited Void (parcial), Infinity (parcial), Lapse Blue (parcial), Offensive Infinity (parcial), Reversal Red (parcial), Teleportation (parcial).
- **Love Rendezvous**: Gravity (parcial), Love Rendezvous (parcial).
- **Miracle**: Domain Expansion: Luck of the Draw (parcial), Fated for Fortune (parcial).
- **Missile Fist**: Leg Aegis (parcial), Maximum: Brutal Bombardment (parcial).
- **Moon Dregs**: Cleansing of Purity (manual), Lunar Jellyfish (parcial), Solar Jellyfish (parcial).
- **Mythical Beast Amber**: Domain Expansion: Lightning God’s Realm (parcial), Electric Energy (parcial), Lightning Body (parcial), Lightning Discharge (parcial), Mythical Beast Amber Release (parcial), Mythical Beast Suppression (parcial).
- **New Shadow Style**: Evening Moon Sword Drawing (parcial), Perfect Shadow Style (parcial).
- **Pain Killer**: Pain Breaker (parcial), Pain Killer (parcial).
- **Prayer Song**: Caesura (parcial).
- **Projection Sorcery**: Acceleration (parcial), Projection (parcial).
- **Puppet Manipulation**: Absolute Puppet (parcial), Advanced Puppet (parcial), Lesser Puppet (parcial), Ultimate Mechamaru (parcial).
- **Ratio**: Collapse (parcial), Critical Focus (parcial), Ratio (parcial).
- **Regalia**: Cursed Wave (parcial), Divine Protection (parcial).
- **Retrograde**: Enhanced Reversion (parcial), Invert Causality (parcial), Prograde (parcial), Reversion (parcial).
- **Rot**: Lifeblood (parcial), Rotten Blood (parcial).
- **Schrift X**: X-Axis Shot (parcial).
- **Seance**: Blessing of the Grateful Dead (parcial), Maximum: Black Seance (parcial), Possession (parcial), Seance (parcial).
- **Shadow Killer**: Dark Binding (parcial), Domain Expansion: Zero Hour (parcial), Merciful Shadow (parcial), Shadow Release (parcial), Shadow Strike (parcial), Shadows of Mortality (parcial), Void Steps (parcial).
- **Shrine**: Slicing and Severing (parcial).
- **Sky Manipulation**: Sky Destruction (parcial), Sky Shape (parcial).
- **Solo Forbidden Zone**: Depletion Zone (parcial).
- **Star Rage**: Virtual Mass Decrease (parcial).
- **Straw Doll Technique**: Cursed Doll Transformation (parcial).
- **Technique Extermination**: Technique Ignition (parcial).
- **Ten Shadows**: Divine Dogs (parcial), Domain Expansion: Chimera Shadow Garden (parcial), Light Manipulation (parcial), Shadow Manipulation (parcial), Totality (parcial), Trial (parcial), Well’s Unknown Abyss (parcial).
- **Tool Manipulation**: Combat Tool Improvement (parcial), Guided Control (parcial).
- **Vengeful Spirit Manipulation**: Domain Expansion: True Mutual Love (parcial), Mimicry (parcial), Partial Manifestation (parcial), Stronger Bond (parcial), Vengeful Spirit Manifestation (parcial).
- **Voracity**: Digestion (parcial), Hunger of the Accursed (parcial), Maximum: Body of the Devourer (parcial), Regurgitation (parcial).
