/**
 * Generator data for the career, mission and curse generators (JJK 5e V.6): grades, factions, reputation labels,
 * mission tables and pay, and the CR-based numbers used to build a cursed spirit. Pure data and helpers, no Foundry
 * globals. Moved out of jjk5e.js in 2.24 (first step of splitting the main file).
 */
export const GRADES = ["4", "3", "2", "1", "special"];

export const FACTIONS = ["higherUps", "tokyo", "kyoto", "gojo", "zenin", "kamo", "freelance", "curseUsers"];

export const REP_LABELS = ["Hostile", "Hostile", "Distrust", "Distrust", "Wary", "Neutral", "Known", "Respected", "Respected", "Allied", "Allied"];

export const nextGrade = (g) => GRADES[Math.min(GRADES.indexOf(g) + 1, GRADES.length - 1)];
export const needsTrials = (g) => ["2", "1"].includes(nextGrade(g)) && g !== nextGrade(g);

export const MISSION_TABLES = {
  place: [
    { en: "a school closed after a string of disappearances", es: "una escuela cerrada tras varias desapariciones" },
    { en: "the last carriage of a night train that never reaches its station", es: "el último vagón de un tren nocturno que nunca llega a su estación" },
    { en: "a hospital wing sealed since a fire", es: "un ala de hospital sellada desde un incendio" },
    { en: "a shopping mall's underground parking", es: "el aparcamiento subterráneo de un centro comercial" },
    { en: "a mountain shrine nobody visits anymore", es: "un santuario de montaña al que ya nadie va" },
    { en: "an apartment block where every tenant has the same nightmare", es: "un bloque de pisos donde todos los vecinos tienen la misma pesadilla" },
    { en: "a flooded fishing village", es: "un pueblo pesquero inundado" },
    { en: "a demolished stadium under construction", es: "un estadio demolido en obras" },
    { en: "a funeral home with too many bodies", es: "una funeraria con demasiados cadáveres" },
    { en: "a love hotel where rooms rearrange at midnight", es: "un hotel donde las habitaciones cambian de sitio a medianoche" }
  ],
  curse: [
    { en: "a curse born from fear of exams that marks its victims with red ink", es: "una maldición nacida del miedo a los exámenes que marca a sus víctimas con tinta roja" },
    { en: "a swarm of small curses feeding on loneliness", es: "un enjambre de maldiciones pequeñas que se alimentan de soledad" },
    { en: "a curse shaped like a missing-person poster that repeats names", es: "una maldición con forma de cartel de desaparecido que repite nombres" },
    { en: "a curse that copies the voice of whoever it last ate", es: "una maldición que imita la voz de su última víctima" },
    { en: "a curse that only moves when nobody blinks", es: "una maldición que solo se mueve cuando nadie parpadea" },
    { en: "a vengeful spirit still wearing its school uniform", es: "un espíritu vengativo que aún lleva el uniforme escolar" },
    { en: "a curse grown from rumours on a forum", es: "una maldición surgida de rumores de un foro" },
    { en: "a cursed object someone keeps selling online", es: "un objeto maldito que alguien sigue vendiendo por internet" }
  ],
  twist: [
    { en: "the curse is stronger than the Window reported", es: "la maldición es más fuerte de lo que informó la Ventana" },
    { en: "a curse user is feeding it on purpose", es: "un usuario de maldiciones la está alimentando a propósito" },
    { en: "civilians are still inside and refuse to leave", es: "aún hay civiles dentro que se niegan a salir" },
    { en: "another sorcerer was sent to the same job", es: "han enviado a otro hechicero al mismo encargo" },
    { en: "the curtain fails halfway through", es: "la cortina falla a mitad de la misión" },
    { en: "the higher-ups want the cursed object intact", es: "los altos mandos quieren el objeto maldito intacto" },
    { en: "the victim is a relative of a clan member", es: "la víctima es pariente de un miembro de un clan" },
    { en: "it is a trap aimed at one of the sorcerers", es: "es una trampa dirigida a uno de los hechiceros" }
  ],
  victims: [
    { en: "no victims yet, only warnings", es: "aún no hay víctimas, solo avisos" },
    { en: "1 person missing", es: "1 persona desaparecida" },
    { en: "3 people in a coma", es: "3 personas en coma" },
    { en: "a whole class affected", es: "una clase entera afectada" },
    { en: "a Window injured while observing", es: "una Ventana herida mientras observaba" },
    { en: "several deaths covered up as accidents", es: "varias muertes encubiertas como accidentes" }
  ]
};
// Pay per grade from the manual's "Taking Missions" optional rule.
export const MISSION_PAY = { 4: [500, 2000], 3: [3000, 10000], 2: [10000, 25000], 1: [100000, 500000], special: [1000000, 3000000] };
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const CR_AC = (cr) => (cr < 4 ? 13 : cr < 5 ? 14 : cr < 8 ? 15 : cr < 10 ? 16 : cr < 13 ? 17 : cr < 17 ? 18 : 19);
export const CR_ATK = (cr) => (cr < 3 ? 3 : cr < 4 ? 4 : cr < 5 ? 5 : cr < 8 ? 6 : cr < 11 ? 7 : cr < 16 ? 8 : cr < 17 ? 9 : cr < 21 ? 10 : cr < 24 ? 11 : 12);
export const CR_DC = (cr) => (cr < 4 ? 13 : cr < 5 ? 14 : cr < 8 ? 15 : cr < 11 ? 16 : cr < 13 ? 17 : cr < 17 ? 18 : cr < 21 ? 19 : 20);
export const CR_PROF = (cr) => (cr < 5 ? 2 : 2 + Math.ceil((cr - 4) / 4));
export const CR_HP = (cr) => (cr < 0.2 ? 9 : cr < 0.3 ? 14 : cr < 1 ? 22 : Math.round(15 * cr + 20));
export const CR_DPR = (cr) => (cr < 0.2 ? 3 : cr < 0.3 ? 5 : cr < 1 ? 7 : cr <= 3 ? 6 * cr + 5 : Math.round(6 * cr + 6));
export const GRADE_CR = { 4: [0.125, 0.25, 0.5], 3: [1, 2, 3], 2: [4, 5, 6, 7], 1: [8, 9, 10, 11, 12, 13, 14, 15, 16], special: [17, 18, 19, 20, 21, 22] };

export const CURSE_KINDS = {
  vengeful: { name: { en: "Vengeful curse", es: "Maldición vengativa" }, dmg: "necrotic", stat: "str",
    trait: { en: "Grudge. Once per day, when reduced to 0 hit points, it drops to 1 hit point instead.",
      es: "Rencor. Una vez al día, cuando queda a 0 puntos de golpe, queda a 1 punto de golpe en su lugar." } },
  imaginary: { name: { en: "Imaginary curse", es: "Maldición imaginaria" }, dmg: "psychic", stat: "cha",
    trait: { en: "Frightful Presence (1/day). Creatures within 30 ft: [[/save wis {dc}]] or frightened for 1 minute.",
      es: "Presencia aterradora (1/día). Criaturas a 30 pies: [[/save wis {dc}]] o asustadas 1 minuto." } },
  disease: { name: { en: "Disease curse", es: "Maldición de enfermedad" }, dmg: "poison", stat: "con",
    trait: { en: "Walking Sickness (1/day). Creatures within 30 ft: [[/save con {dc}]] or poisoned for 1 minute.",
      es: "Enfermedad ambulante (1/día). Criaturas a 30 pies: [[/save con {dc}]] o envenenadas 1 minuto." } },
  womb: { name: { en: "Cursed womb", es: "Útero maldito" }, dmg: "bludgeoning", stat: "con",
    trait: { en: "Hard Shell. Its AC already includes a natural shell; it regains 5 HP at the start of its turn while above 0 HP.",
      es: "Caparazón duro. Su CA ya incluye un caparazón natural; recupera 5 PG al inicio de su turno mientras tenga más de 0." } },
  swarm: { name: { en: "Swarm of curses", es: "Enjambre de maldiciones" }, dmg: "piercing", stat: "dex",
    trait: { en: "Swarm. It can occupy another creature's space; its attacks deal half damage below half HP.",
      es: "Enjambre. Puede ocupar el espacio de otra criatura; sus ataques hacen la mitad de daño por debajo de la mitad de PG." } }
};
