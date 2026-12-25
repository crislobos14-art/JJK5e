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
| Técnicas innatas | 586 | 455 | 0 | 28 | 21 | 1 | 0 | 81 | 90 % automatizado, 100 % con ayuda |
| Dotes | 397 | 335 | 0 | 38 | 14 | 10 | 0 | 0 | 84 % automatizado, 97 % con ayuda |
| Rasgos de clase | 142 | 110 | 0 | 10 | 1 | 2 | 0 | 19 | 89 % automatizado, 98 % con ayuda |
| Equipo | 150 | 73 | 35 | 10 | 0 | 5 | 0 | 27 | 88 % automatizado, 96 % con ayuda |
| Orígenes | 48 | 27 | 0 | 3 | 0 | 3 | 0 | 15 | 82 % automatizado, 91 % con ayuda |
| Trasfondos | 22 | 16 | 0 | 0 | 0 | 1 | 0 | 5 | 94 % automatizado, 94 % con ayuda |

## Por técnica innata

Rasgos de la técnica (sin contar el resumen «Innate Technique»), con sus inversiones, técnicas Maximum y expansiones de dominio.

| Técnica | Rasgos | Acciones | Automatizado | Parcial | Asistido / manual | Pendiente | Inversiones | Maximum | Dominio |
|---|---|---|---|---|---|---|---|---|---|
| Antigravity System | 6 | 15 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Auspicious Beast Summon | 6 | 12 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Black Bird Manipulation | 6 | 13 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Black Box | 7 | 9 | 5 | 0 | 2 | 0 | 2 | 1 | 1 |
| Blazing Courage | 7 | 18 | 7 | 0 | 0 | 0 | 2 | 1 | 1 |
| Blood Manipulation | 7 | 19 | 7 | 0 | 0 | 0 | 1 | 0 | 1 |
| Body Manipulation | 4 | 3 | 2 | 0 | 2 | 0 | 1 | 0 | 0 |
| Boogie Woogie | 6 | 10 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Centipede Shroud | 6 | 13 | 5 | 0 | 1 | 0 | 1 | 0 | 1 |
| Clone | 6 | 10 | 5 | 0 | 1 | 0 | 1 | 0 | 1 |
| Comedian | 7 | 18 | 6 | 0 | 1 | 0 | 2 | 1 | 1 |
| Construction | 6 | 12 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Contractual Recreation | 6 | 20 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Cursed Cannon | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Cursed Circuitry | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Cursed Corpse Creation | 5 | 10 | 3 | 1 | 1 | 0 | 0 | 1 | 0 |
| Cursed Speech | 6 | 17 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Cursed Spirit Manipulation | 6 | 14 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Cursed Transmutation | 6 | 24 | 5 | 0 | 1 | 0 | 1 | 1 | 1 |
| Dark and Light | 8 | 19 | 8 | 0 | 0 | 0 | 3 | 1 | 1 |
| Dark Claw | 6 | 14 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Deadly Sentencing | 6 | 16 | 3 | 2 | 1 | 0 | 1 | 0 | 1 |
| Disaster Flames | 6 | 14 | 5 | 1 | 0 | 0 | 1 | 1 | 1 |
| Disaster Storms | 7 | 11 | 7 | 0 | 0 | 0 | 2 | 1 | 1 |
| Disaster Tides | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Disaster Verdure | 6 | 14 | 5 | 0 | 1 | 0 | 1 | 0 | 1 |
| Disaster Vermin | 6 | 8 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Divergent Fist | 5 | 7 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| Dragon Vein | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Earth Manipulation | 8 | 21 | 7 | 1 | 0 | 0 | 3 | 0 | 1 |
| Eight Heads | 6 | 8 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Esoteric Art | 7 | 18 | 5 | 2 | 0 | 0 | 2 | 0 | 1 |
| Explosive Flesh | 6 | 20 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Fa Jin | 7 | 14 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Faceless God | 6 | 14 | 4 | 0 | 2 | 0 | 1 | 1 | 1 |
| Fate | 6 | 11 | 4 | 0 | 2 | 0 | 1 | 0 | 1 |
| G Warstaff | 6 | 13 | 5 | 0 | 1 | 0 | 1 | 0 | 1 |
| Golden Hour | 7 | 10 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Hair Manipulation | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Heart Catch | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Ice Formation | 6 | 9 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Idle Transfiguration | 6 | 21 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Illusive Mirage | 6 | 13 | 4 | 1 | 1 | 0 | 1 | 0 | 1 |
| Inverse | 6 | 8 | 4 | 2 | 0 | 0 | 1 | 0 | 1 |
| Laplace’s Demon | 7 | 15 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Limitless | 6 | 19 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Love Rendezvous | 6 | 13 | 4 | 1 | 1 | 0 | 1 | 0 | 1 |
| Miracle | 7 | 11 | 7 | 0 | 0 | 0 | 1 | 0 | 1 |
| Missile Fist | 6 | 13 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Moon Dregs | 7 | 10 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Mythical Beast Amber | 6 | 20 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| New Shadow Style | 5 | 8 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| Pachinko Fever | 6 | 19 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Pain Killer | 7 | 9 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Paralyzing Gaze | 6 | 12 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Prayer Song | 6 | 13 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Projection Sorcery | 6 | 8 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Puppet Manipulation | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Ratio | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Regalia | 6 | 12 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Retrograde | 6 | 14 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Rockstar | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Rot | 7 | 22 | 7 | 0 | 0 | 0 | 1 | 1 | 1 |
| Schrift X | 7 | 11 | 7 | 0 | 0 | 0 | 2 | 0 | 1 |
| Seance | 6 | 10 | 5 | 0 | 1 | 0 | 1 | 1 | 1 |
| Shadow Killer | 7 | 13 | 6 | 1 | 0 | 0 | 2 | 0 | 1 |
| Shrine | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Sky Manipulation | 6 | 10 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Solo Forbidden Zone | 6 | 8 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Star Dictator | 6 | 9 | 5 | 1 | 0 | 0 | 1 | 0 | 1 |
| Star Rage | 6 | 8 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Starlight Symphony | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Straw Doll Technique | 6 | 16 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Technique Extermination | 6 | 9 | 6 | 0 | 0 | 0 | 1 | 1 | 1 |
| Teleportation | 6 | 10 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Ten Shadows | 7 | 33 | 7 | 0 | 0 | 0 | 1 | 0 | 1 |
| Tool Manipulation | 9 | 13 | 9 | 0 | 0 | 0 | 1 | 0 | 1 |
| Triple Core | 6 | 15 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Vairocana | 7 | 11 | 4 | 1 | 2 | 0 | 2 | 0 | 1 |
| Vengeful Spirit Manipulation | 6 | 11 | 6 | 0 | 0 | 0 | 1 | 0 | 1 |
| Voracity | 6 | 12 | 4 | 1 | 1 | 0 | 1 | 1 | 1 |

## Qué queda a mano en cada técnica

Rasgos no automatizados del todo. Su nota de automatización, en la ficha y en la tabla de la técnica, explica qué hacer.

- **Antigravity System**: Antigravity (parcial), Gravity System (parcial).
- **Auspicious Beast Summon**: Auspicious Beast #4: Ryu (parcial), Domain Expansion: Auspicious Beasts’ Realm (parcial).
- **Black Bird Manipulation**: White Bird Manipulation (parcial).
- **Black Box**: Dark Cube (asistido), Perfect Cube (asistido).
- **Body Manipulation**: Immortality (manual), Skill Theft (asistido).
- **Boogie Woogie**: Boogie (parcial).
- **Centipede Shroud**: Insect Storage (asistido).
- **Clone**: Object Cloning (asistido).
- **Comedian**: Domain Expansion: Stand Up Comedy (asistido).
- **Construction**: Deconstruction (parcial), Liquid Metal (parcial).
- **Contractual Recreation**: Contractual Transformation (parcial).
- **Cursed Corpse Creation**: Cursed Corpse Creation (parcial), Perfect Creations (asistido).
- **Cursed Transmutation**: Cursed Immutation (asistido).
- **Deadly Sentencing**: Domain Expansion: Deadly Sentencing (parcial), Gavel Improvements (parcial), Proven Innocence (asistido).
- **Disaster Flames**: Ember Insects (parcial).
- **Disaster Verdure**: Flower Field (asistido).
- **Earth Manipulation**: Dustify (parcial).
- **Esoteric Art**: Impasto Canvas (parcial), Sgraffito (parcial).
- **Faceless God**: Madness Inducement (asistido), Obsession and Insanity (asistido).
- **Fate**: Freedom (asistido), Karmic Entanglement (asistido).
- **G Warstaff**: Backstory Flashback (asistido).
- **Illusive Mirage**: Domain Expansion: House of Mirrors (parcial), Object Distortion (asistido).
- **Inverse**: Break the Strong (parcial), Extreme Opposites (parcial).
- **Love Rendezvous**: Hate Separation (asistido), Love Rendezvous (parcial).
- **Pachinko Fever**: Joint Bankruptcy (parcial).
- **Regalia**: Soul Bound Treasure (parcial).
- **Retrograde**: Domain Expansion: Requiem of Retrograde (parcial).
- **Seance**: Blessing of the Grateful Dead (asistido).
- **Shadow Killer**: Void Steps (parcial).
- **Sky Manipulation**: Sky Shape Improvement (parcial).
- **Star Dictator**: Star Guardian (parcial).
- **Vairocana**: Balance (asistido), Cosmic Genesis (Reversal) (asistido), Entropy (Reversal) (parcial).
- **Voracity**: Hunger of the Accursed (asistido), Maximum: Body of the Devourer (parcial).
