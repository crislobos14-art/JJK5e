// Creeps and Curses V.3.1, Vairocana → Chaos Table. Each line is one d100 outcome.
// https://docs.google.com/document/d/1qVSMINzxhL8WHGkR7Mp3D1XgI6o7Xnps1-t0R2NYmeY/edit
const CHAOS_RESULTS = [
  ["For 1 minute, roll again at the start of each of your turns. Ignore 1 on those rolls.", "Durante 1 minuto, vuelve a tirar al inicio de tus turnos. Ignora el 1 en esas tiradas."],
  ["A random creature within 60 ft takes Xd12 fire from a pillar of flame.", "Una criatura aleatoria a 60 pies sufre Xd12 de fuego de un pilar."],
  ["Lightning deals Xd8 to each of up to 3 creatures within 30 ft.", "Un rayo inflige Xd8 eléctricos a cada una de hasta 3 criaturas a 30 pies."],
  ["Creatures within 15 ft of you take Xd6 thunder.", "Las criaturas a 15 pies de ti sufren Xd6 de trueno."],
  ["A random 10-ft-radius patch within 30 ft lasts X rounds. Starting a turn in it deals Xd4 fire.", "Una zona aleatoria de 10 pies de radio a 30 pies dura X asaltos. Empezar turno allí inflige Xd4 de fuego."],
  ["A 5-ft sphere at a random location within 15 ft deals Xd8 cold and restrains until the end of the victim’s next turn.", "Una esfera de 5 pies en un lugar aleatorio a 15 pies inflige Xd8 de frío y deja apresado hasta el final del próximo turno de la víctima."],
  ["Until the end of your next turn, a creature that hits you in melee takes 1d8 lightning.", "Hasta el final de tu próximo turno, quien te impacte cuerpo a cuerpo sufre 1d8 eléctricos."],
  ["Creatures within 15 ft of you fall prone.", "Las criaturas a 15 pies de ti caen derribadas."],
  ["Creatures within 10 ft of you take Xd6 fire.", "Las criaturas a 10 pies de ti sufren Xd6 de fuego."],
  ["Cast Chaos Bolt at 2nd level at a random creature in range.", "Lanza Chaos Bolt de nivel 2 contra una criatura aleatoria al alcance."],
  ["A 5-ft-radius sphere in range deals Xd6 cold and becomes difficult terrain for X rounds.", "Una esfera de 5 pies de radio al alcance inflige Xd6 de frío y se vuelve terreno difícil durante X asaltos."],
  ["A 20-ft-diameter sphere at a random point within 60 ft deals Xd6 fire.", "Una esfera de 20 pies de diámetro en un punto aleatorio a 60 pies inflige Xd6 de fuego."],
  ["A random creature within 30 ft under open sky takes Xd6 lightning.", "Una criatura aleatoria a 30 pies y bajo cielo abierto sufre Xd6 eléctricos."],
  ["At a random point within 40 ft, a 10-ft-diameter blast deals Xd6 thunder and pushes creatures 20 ft away.", "En un punto aleatorio a 40 pies, una explosión de 10 pies de diámetro inflige Xd6 de trueno y empuja a las criaturas 20 pies."],
  ["The nearest creature is restrained for X rounds and takes 2d6 fire at the start of each turn. It can break free with a STR (Athletics) check as an action.", "La criatura más cercana queda apresada X asaltos y sufre 2d6 de fuego al empezar cada turno. Puede liberarse con una acción y una prueba de FUE (Atletismo)."],
  ["Pull a random creature within 60 ft 30 ft toward you.", "Atrae 30 pies hacia ti a una criatura aleatoria a 60 pies."],
  ["Push a random creature within 60 ft 30 ft away.", "Empuja 30 pies a una criatura aleatoria a 60 pies."],
  ["Creatures within 15 ft teleport 10 ft in random directions.", "Las criaturas a 15 pies se teleportan 10 pies en direcciones aleatorias."],
  ["Creatures within 60 ft rise 10 ft and can only move if they can fly. They descend safely at the end of your next turn.", "Las criaturas a 60 pies suben 10 pies y solo pueden moverse si vuelan. Bajan sin daño al final de tu próximo turno."],
  ["A random creature within 30 ft takes Xd8 force.", "Una criatura aleatoria a 30 pies sufre Xd8 de fuerza."],
  ["A random point within 60 ft pulls creatures from within 30 ft up to 15 ft toward it.", "Un punto aleatorio a 60 pies atrae hasta 15 pies a las criaturas a 30 pies de ese punto."],
  ["Creatures within 20 ft make a STR save or fall prone.", "Las criaturas a 20 pies hacen una salvación de FUE o caen derribadas."],
  ["Your speed doubles until the end of this turn.", "Tu velocidad se duplica hasta el final de este turno."],
  ["Ranged attacks in a 20-ft radius have disadvantage until the end of your next turn.", "Los ataques a distancia en un radio de 20 pies tienen desventaja hasta el final de tu próximo turno."],
  ["Teleport a random creature within 30 ft up to 60 ft away.", "Teleporta hasta 60 pies a una criatura aleatoria a 30 pies."],
  ["A random creature within 30 ft makes a WIS save or suffers Confusion for 1 round.", "Una criatura aleatoria a 30 pies hace una salvación de SAB o sufre Confusion durante 1 asalto."],
  ["A creature within 10 ft has disadvantage on its next attack.", "Una criatura a 10 pies tiene desventaja en su próximo ataque."],
  ["Up to 3 random creatures within 10 ft gain Mirror Image for X rounds.", "Hasta 3 criaturas aleatorias a 10 pies reciben Mirror Image durante X asaltos."],
  ["A random creature within 30 ft is frightened of you for X rounds.", "Una criatura aleatoria a 30 pies queda asustada de ti durante X asaltos."],
  ["Creatures within 60 ft briefly hear one another’s thoughts.", "Las criaturas a 60 pies oyen brevemente los pensamientos de las demás."],
  ["A random creature within 30 ft takes Xd6 psychic.", "Una criatura aleatoria a 30 pies sufre Xd6 psíquicos."],
  ["A random creature within 30 ft is stunned until the end of its turn.", "Una criatura aleatoria a 30 pies queda aturdida hasta el final de su turno."],
  ["Creatures within 15 ft have disadvantage on Perception checks for 1 minute.", "Las criaturas a 15 pies tienen desventaja en Percepción durante 1 minuto."],
  ["A random creature within 30 ft is charmed by you for X rounds.", "Una criatura aleatoria a 30 pies queda hechizada por ti durante X asaltos."],
  ["Up to X random creatures within 30 ft make WIS saves. On a failure they attack a random target next turn.", "Hasta X criaturas aleatorias a 30 pies hacen una salvación de SAB. Si fallan, atacan a un objetivo aleatorio en su próximo turno."],
  ["The ground within 20 ft becomes icy difficult terrain for X rounds.", "El suelo a 20 pies se congela y se vuelve terreno difícil durante X asaltos."],
  ["A random 15-ft-radius area within 60 ft is heavily obscured for X rounds.", "Una zona aleatoria de 15 pies de radio a 60 pies queda muy oscurecida durante X asaltos."],
  ["Random stone structures grant half cover within 15 ft of you.", "Aparecen estructuras de piedra al azar que dan cobertura media a 15 pies de ti."],
  ["Push creatures within 5 ft up to 15 ft away.", "Empuja hasta 15 pies a las criaturas a 5 pies de ti."],
  ["For 1 minute, at the start of your turn a random creature within 30 ft takes 2d6 lightning.", "Durante 1 minuto, al inicio de tu turno una criatura aleatoria a 30 pies sufre 2d6 eléctricos."],
  ["A random mundane object or structure within 30 ft explodes for Xd6 fire to creatures within 5 ft of it.", "Un objeto o estructura no mágica aleatoria a 30 pies explota e inflige Xd6 de fuego a las criaturas a 5 pies del objeto."],
  ["Creatures within 60 ft make a DEX save or fall prone.", "Las criaturas a 60 pies hacen una salvación de DES o caen derribadas."],
  ["Creatures within 15 ft take Xd6 radiant.", "Las criaturas a 15 pies sufren Xd6 radiantes."],
  ["You have disadvantage on attacks until the start of your next turn.", "Tienes desventaja en tus ataques hasta el inicio de tu próximo turno."],
  ["Cast Chaos Bolt. On a hit it ricochets to a second target.", "Lanza Chaos Bolt. Si impacta, rebota a un segundo objetivo."],
  ["Cast Chaos Bolt with two bolts aimed at different creatures.", "Lanza Chaos Bolt con dos proyectiles dirigidos a criaturas distintas."],
  ["Cast Chaos Bolt. It deals maximum damage on a hit.", "Lanza Chaos Bolt. Si impacta, inflige el daño máximo."],
  ["Cast Chaos Bolt. On a hit, teleport the target 20 ft in a random direction.", "Lanza Chaos Bolt. Si impacta, teleporta al objetivo 20 pies en una dirección aleatoria."],
  ["Cast Chaos Bolt. On impact it damages creatures in a 10-ft radius.", "Lanza Chaos Bolt. Al impactar daña a las criaturas en un radio de 10 pies."],
  ["Cast Chaos Bolt. A hit ricochets three times.", "Lanza Chaos Bolt. Si impacta, rebota tres veces."],
  ["Cast Chaos Bolt at half damage and stun the target for 1 round.", "Lanza Chaos Bolt con la mitad del daño y aturde al objetivo durante 1 asalto."],
  ["You are the target of your own Chaos Bolt.", "Eres el objetivo de tu propio Chaos Bolt."],
  ["Creatures within 10 ft lose reactions for X rounds.", "Las criaturas a 10 pies pierden sus reacciones durante X asaltos."],
  ["Creatures within 10 ft gain 20 ft of movement for X rounds.", "Las criaturas a 10 pies ganan 20 pies de movimiento durante X asaltos."],
  ["For X rounds a 1-HP duplicate within 5 ft acts at the end of your turn and can spend your CE.", "Durante X asaltos, un duplicado de 1 PG a 5 pies actúa al final de tu turno y puede gastar tu EM."],
  ["A random creature within 30 ft is invisible for X rounds.", "Una criatura aleatoria a 30 pies se vuelve invisible durante X asaltos."],
  ["A random creature within 30 ft gains attack advantage for 1 round.", "Una criatura aleatoria a 30 pies tiene ventaja en ataques durante 1 asalto."],
  ["Gain temporary HP equal to your level.", "Ganas PG temporales iguales a tu nivel."],
  ["A random weapon within 30 ft imposes attack disadvantage for X rounds.", "Un arma aleatoria a 30 pies sufre desventaja en ataques durante X asaltos."],
  ["A random creature within 30 ft is restrained for X rounds.", "Una criatura aleatoria a 30 pies queda apresada durante X asaltos."],
  ["A random creature within 30 ft is blinded for X rounds.", "Una criatura aleatoria a 30 pies queda cegada durante X asaltos."],
  ["Roll twice more on the Chaos Table.", "Haz dos tiradas más en la tabla de Chaos."],
  ["Creatures within 20 ft take Xd6 psychic.", "Las criaturas a 20 pies sufren Xd6 psíquicos."],
  ["Creatures within 60 ft teleport 60 ft in random directions.", "Las criaturas a 60 pies se teleportan 60 pies en direcciones aleatorias."],
  ["A 3rd-level Fireball erupts centered on you. You are immune.", "Una Fireball de nivel 3 se centra en ti. Eres inmune."],
  ["A random creature within 30 ft is banished until the end of its next turn.", "Una criatura aleatoria a 30 pies queda desterrada hasta el final de su próximo turno."],
  ["A random creature within 60 ft takes 8d6 radiant or necrotic.", "Una criatura aleatoria a 60 pies sufre 8d6 radiantes o necróticos."],
  ["Creatures with CE within 120 ft automatically fail their saves against Levitate for X rounds.", "Las criaturas con EM a 120 pies fallan automáticamente la salvación de Levitate durante X asaltos."],
  ["A random creature within 30 ft gains Haste for 1 round.", "Una criatura aleatoria a 30 pies recibe Haste durante 1 asalto."],
  ["A random creature within 30 ft is paralyzed for 1 round.", "Una criatura aleatoria a 30 pies queda paralizada durante 1 asalto."],
  ["A portal at a random point within 60 ft projects a randomly aimed 15-ft cone dealing Xd12 necrotic.", "Un portal aleatorio a 60 pies proyecta un cono de 15 pies en dirección aleatoria que inflige Xd12 necróticos."],
  ["Gain resistance to all damage for 1 round.", "Ganas resistencia a todo daño durante 1 asalto."],
  ["Damage types invert in a 30-ft aura for X rounds, such as fire to cold or necrotic to radiant.", "Los tipos de daño se invierten en un aura de 30 pies durante X asaltos, como fuego a frío o necrótico a radiante."],
  ["A 30-ft aura lasts X rounds. Creatures inside are immune to thunder and cannot speak or chant.", "Un aura de 30 pies dura X asaltos. Dentro hay inmunidad al trueno y las criaturas no pueden hablar ni recitar."],
  ["Gain a 60-ft flying speed for 1 minute.", "Ganas velocidad de vuelo de 60 pies durante 1 minuto."],
  ["A portal within 10 ft teleports creatures that enter it 500 ft straight up.", "Un portal a 10 pies teleporta a quien entre 500 pies hacia arriba."],
  ["A random creature within 30 ft takes Xd12 force and rolls a damaged limb on the Limb Damage Table.", "Una criatura aleatoria a 30 pies sufre Xd12 de fuerza y una extremidad dañada según su tabla."],
  ["An 80-ft area around you is difficult terrain. STR save or pull 15 ft closer, repeated at turn start. Starting within 5 ft deals Xd12 force.", "Una zona de 80 pies se vuelve terreno difícil. Salvación de FUE o arrastre de 15 pies hacia ti, también al iniciar turno. Empezar a 5 pies inflige Xd12 de fuerza."],
  ["Swap natural 20s and natural 1s for X rounds.", "Intercambia los 20 y 1 naturales durante X asaltos."],
  ["A random creature within 30 ft repeats the action it took last turn.", "Una criatura aleatoria a 30 pies repite la acción que usó el turno anterior."],
  ["A random creature within 30 ft regains 50 HP.", "Una criatura aleatoria a 30 pies recupera 50 PG."],
  ["A random creature within 30 ft regains 1d4 CE.", "Una criatura aleatoria a 30 pies recupera 1d4 EM."],
  ["Before your next turn, the first creature to take damage reflects it onto the attacker.", "Antes de tu próximo turno, la primera criatura que reciba daño lo refleja al atacante."],
  ["Creatures within 120 ft lose concentration and active cursed tools are deactivated for X rounds.", "Las criaturas a 120 pies pierden concentración y sus herramientas malditas activas se desactivan durante X asaltos."],
  ["A random elemental dragon with CR equal to your proficiency bonus appears in a free space within 30 ft. The GM picks the stat block and it attacks the nearest creature for X rounds.", "Un dragón elemental aleatorio con VD igual a tu competencia aparece en un espacio libre a 30 pies. El DJ elige el perfil y el dragón ataca a la criatura más cercana durante X asaltos."],
  ["Creatures within 30 ft randomly swap places.", "Las criaturas a 30 pies intercambian posiciones al azar."],
  ["Gravity shifts in a random direction for X rounds. Other creatures within 60 ft need a DEX save to grab a nearby object or fall with the new gravity.", "La gravedad cambia al azar durante X asaltos. Las demás criaturas a 60 pies hacen una salvación de DES para agarrarse a un objeto cercano o caen en la nueva dirección."],
  ["For X rounds, teleport 60 ft as a bonus action.", "Durante X asaltos, puedes teleportarte 60 pies como acción adicional."],
  ["A random creature within 30 ft spends double movement and halves its attack and technique range for X rounds.", "Una criatura aleatoria a 30 pies gasta el doble de movimiento y reduce a la mitad el alcance de sus ataques y técnicas durante X asaltos."],
  ["Gravity shifts randomly each turn for X rounds. Other creatures within 60 ft need a DEX save to grab something or fall with the new gravity.", "La gravedad cambia al azar al inicio de cada turno tuyo durante X asaltos. Las demás criaturas a 60 pies hacen una salvación de DES para agarrarse o caen en la nueva dirección."],
  ["A random 10-ft cube within 60 ft is frozen in time and cannot be affected for 1 round.", "Un cubo aleatorio de 10 pies a 60 pies queda inmóvil en el tiempo e inmune a efectos durante 1 asalto."],
  ["Ranged attacks against you automatically miss and enter your orbit.", "Los ataques a distancia contra ti fallan automáticamente y entran en tu órbita."],
  ["The next save before your next turn is a natural 20 and the target ignores the effect.", "La próxima salvación antes de tu turno es un 20 natural y el objetivo ignora el efecto."],
  ["All creatures within 10 ft roll with advantage for X rounds.", "Todas las criaturas a 10 pies tiran con ventaja durante X asaltos."],
  ["Roll three more times on the Chaos Table.", "Haz tres tiradas más en la tabla de Chaos."],
  ["Recover all spent Cursed Energy.", "Recuperas toda la Energía Maldita gastada."],
  ["Choose one effect from results 1–94.", "Elige un efecto entre los resultados 1–94."],
  ["Choose two effects from results 1–94.", "Elige dos efectos entre los resultados 1–94."],
  ["Choose three effects from results 1–94.", "Elige tres efectos entre los resultados 1–94."],
  ["The GM decides a cosmic benefit that turns the situation in your favor.", "El DJ decide un beneficio cósmico que cambia la situación a tu favor."]
];

export const CHAOS_ACTIVITY = "EVkeAwdT8A5NK2Wp";
export const MANDALA_CHAOS_ACTIVITY = "Ashcb2IIpHOPvxbs";

export function chaosEffect(number, spanish = false) {
  return Number.isInteger(number) ? CHAOS_RESULTS[number - 1]?.[spanish ? 1 : 0] ?? null : null;
}

export function chaosActivity(activity) {
  if (activity?.item?.flags?.jjk5e?.technique !== "Vairocana") return null;
  if (activity.id === CHAOS_ACTIVITY) return "roll";
  if (activity.id === MANDALA_CHAOS_ACTIVITY) return "mandala";
  return null;
}

/** Immediate damage only. Ongoing damage and compound spell effects need their own adjudication. */
const CHAOS_IMMEDIATE_DAMAGE = {
  2: [12, "fire"], 3: [8, "lightning"], 4: [6, "thunder"], 6: [8, "cold"], 9: [6, "fire"],
  11: [6, "cold"], 12: [6, "fire"], 13: [6, "lightning"], 14: [6, "thunder"], 20: [8, "force"],
  31: [6, "psychic"], 41: [6, "fire"], 43: [6, "radiant"], 63: [6, "psychic"], 71: [12, "necrotic"], 77: [12, "force"]
};

export function chaosImmediateDamage(number) {
  return CHAOS_IMMEDIATE_DAMAGE[number] ?? null;
}

/**
 * 3.3: Chaos Amplification (Creeps and Curses V.3.1) también alarga la duración. Devuelve la duración del resultado:
 * «X asaltos» (X = modificador de EM) o una duración fija de 1 asalto o 1 minuto. Null si el resultado no dura.
 */
export function chaosDuration(number) {
  const text = Number.isInteger(number) ? CHAOS_RESULTS[number - 1]?.[0] ?? "" : "";
  if (/\bX rounds\b/.test(text)) return { kind: "x" };
  if (/\b1 minute\b/.test(text)) return { kind: "fixed", value: 1, units: "minute" };
  if (/\b1 round\b/.test(text)) return { kind: "fixed", value: 1, units: "round" };
  return null;
}

/** «Aumenta la duración en tu modificador de EM; si dura 1 asalto o 1 minuto, se duplica» (pure, tested). */
export function amplifiedChaosDuration(duration, mod) {
  const m = Math.max(0, Math.trunc(Number(mod) || 0));
  if (duration?.kind === "x") return { value: 2 * m, units: "round" };
  if (duration?.kind === "fixed") return { value: duration.value * 2, units: duration.units };
  return null;
}
