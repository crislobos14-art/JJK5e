# Cotejo con los manuales (2.81.1)

Comparación local de JJK 5e V.6, Creeps and Curses V.3.1 y CT Reversals con los compendios del módulo. Los manuales no se guardan en el repositorio.

## Resultado
- Se indexaron 1799 entradas de los manuales y se emparejaron 1442 objetos del módulo por nombre.
- En 1083 parejas, la descripción contiene las mismas frases del manual. Las 30 con baja coincidencia tienen explicación:
  - Rasgos por etapas repartidos en varios objetos (Six Eyes, Perfect Form, Cursed Lover, Living Prison, Sumerian).
  - Homónimos entre manuales (Falling Blossom Emotion, Precognition, Festering Life Sword).
  - Requisitos guardados en `system.requirements`.
- JJK 5e V.6 y CT Reversals: cada entrada con mecánicas tiene su objeto.
- Revisión mecánica de todo el compendio: tipo de acción, característica de salvación, mitad de daño, límite de EM adicional y duraciones «hasta el final de tu siguiente turno».

## Corregido en 2.81.1
| Hallazgo | Corrección |
|---|---|
| Faltaba `+3 Cursed Weapon` (Creeps and Curses, 1st Grade) | Añadido junto a Basic, +1 y +2, con su icono |
| Technique Burnout de Maximum: Granita Lusso terminaba al final del turno actual | Dura hasta el final de tu siguiente turno (`flags.jjk5e.originTurnEnd`) |
| Frame missed de Projection, igual | Igual |

Pruebas: `tests/manual-crosscheck.test.mjs`.

## Pendiente, a decisión del propietario
- Bestiario de Creeps and Curses: 22 maldiciones con ficha y entrada de diario. Las fichas son imágenes en el PDF.
- Rasgos para crear maldiciones: Incorporeal, Invisibility, Famous Name, Fearmonger, Grudge, Plague, Awakening, Cursed Strike y la técnica de ejemplo Synovia Manipulation.
- Herramientas de Modulo: Rumelian Blade, Honoyagi y Ring of Lost Love.
- Pose strain de Majestic Pose: el mismo error de duración que Granita Lusso.
- Guía para que el DJ diseñe maldiciones y hechiceros.
