/** Binding Vow presets and misfortunes (moved out of jjk5e.js). */

export const VOW_PRESETS = {
  custom: { name: { en: "Custom vow", es: "Voto personalizado" }, kind: "personal", terms: [] },
  overtime: { name: { en: "Overtime", es: "Horas extra" }, kind: "personal", lock: "week",
    restriction: { en: "9:00–17:00: maximum CE reduced by your CE modifier, technique damage die one step lower.",
      es: "De 9:00 a 17:00: EM máxima reducida en tu modificador de EM y dado de daño de técnica un nivel menor." },
    benefit: { en: "After hours: temporary CE = 2 × CE modifier and technique damage die two steps higher, for proficiency-bonus hours.",
      es: "Fuera de horario: EM temporal = 2 × mod. de EM y dado de daño de técnica dos niveles mayor durante tantas horas como tu bonificador por competencia." } },
  reveal: { name: { en: "Revealing One's Hand", es: "Revelar la propia mano" }, kind: "personal", endsOn: "combat",
    terms: [{ type: "techAtk", value: 3 }, { type: "techDmg", value: 3 }],
    restriction: { en: "You explain your technique to a creature that understands you (once per creature).",
      es: "Explicas tu técnica a una criatura que te entienda (una vez por criatura)." },
    benefit: { en: "+3 to attack and damage rolls with the revealed technique until combat ends, plus a GM bonus.",
      es: "+3 al ataque y al daño con la técnica revelada hasta el final del combate, más un bonificador del DJ." } },
  mind: { name: { en: "Mind Over Matter", es: "La mente sobre la materia" }, kind: "personal",
    terms: [{ type: "ceMax", value: 5 }],
    restriction: { en: "You give up the use of one limb (no prosthetics).", es: "Renuncias al uso de una extremidad (sin prótesis)." },
    benefit: { en: "+5 maximum CE per limb given up.", es: "+5 a la EM máxima por cada extremidad." } },
  immediate: { name: { en: "Immediate Activation", es: "Activación inmediata" }, kind: "personal",
    restriction: { en: "The technique's action cost rises one step permanently and gains an extra requirement.",
      es: "El coste de acción de la técnica sube un nivel para siempre y gana un requisito adicional." },
    benefit: { en: "Use the technique now as a reaction or free action, ignoring every requirement except CE.",
      es: "Usas la técnica ya como reacción o acción gratuita, ignorando todos los requisitos salvo la EM." } },
  favorite: { name: { en: "Favorite Enemy", es: "Enemigo predilecto" }, kind: "personal",
    restriction: { en: "Other creatures add their proficiency bonus to saves against your techniques; your attacks against them have disadvantage.",
      es: "Las demás criaturas suman su bonificador por competencia a las salvaciones contra tus técnicas y tus ataques contra ellas tienen desventaja." },
    benefit: { en: "Against the chosen creature: advantage on technique attacks, or its saves are reduced by your proficiency bonus.",
      es: "Contra la criatura elegida: ventaja en los ataques de técnica, o sus salvaciones se reducen en tu bonificador por competencia." } },
  master: { name: { en: "Master and Servant", es: "Amo y sirviente" }, kind: "mutual",
    restriction: { en: "The servant's CE, technique range or damage dice are reduced, or they cannot use barriers, until the master releases them.",
      es: "La EM, el alcance o los dados de daño de técnica del sirviente se reducen, o no puede usar barreras, hasta que el amo lo libere." },
    benefit: { en: "When released: the reduced value doubles for rounds equal to the master's proficiency bonus (once per long rest).",
      es: "Al liberarlo: el valor reducido se duplica durante tantas rondas como el bonificador por competencia del amo (una vez por descanso largo)." } },
  taming: { name: { en: "Taming", es: "Domar" }, kind: "mutual",
    // V.6: the vow breaks if you attack or harm the tamed curse — the module flags it for the GM, it never punishes alone.
    watch: [{ when: "damageDealt", if: { cmp: ["target.uuid", "==", "$partner"] }, then: "alert" }],
    restriction: { en: "The vow breaks if you attack or harm the tamed curse.", es: "El voto se rompe si atacas o dañas a la maldición domada." },
    benefit: { en: "Command the tamed cursed spirit as a bonus action.", es: "Das órdenes al espíritu maldito domado como acción adicional." } }
};

export const MISFORTUNES = [
  { en: "Death.", es: "Muerte." },
  { en: "You lose a limb.", es: "Pierdes una extremidad." },
  { en: "You lose a sense", es: "Pierdes un sentido" },
  { en: "Your ability scores are reduced by 2.", es: "Tus puntuaciones de característica se reducen en 2." },
  { en: "You cannot use Cursed Energy for 8d4 days.", es: "No puedes usar Energía Maldita durante 8d4 días." },
  { en: "Your Innate Technique is confiscated for 6d4 days.", es: "Te confiscan tu Técnica Innata durante 6d4 días." }
];
