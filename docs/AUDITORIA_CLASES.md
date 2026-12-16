# Auditoría de rasgos de clase (2.83.0)

Se compararon las 7 clases de *JJK 5e V.6* con el módulo: Juggernaut, Scout, Strategist, Shikigami User, Support Specialist, Warrior y Heavenly Restriction. Las comprobaciones son estáticas, con pruebas de Node. La prueba en Foundry en vivo queda pendiente.

## Cobertura
| Comprobación | Resultado |
|---|---|
| Rasgos de la tabla de cada clase, por nivel | Todos presentes. Las mejoras de nivel (Brutal Blows, Weapon Specialist, Improved/Mastered Curtain y Barrier, Extra Attack ×2–×5, la velocidad de Scout y Heavenly Restriction) escalan con `levelTable`, `scaleKey` o la fórmula de usos |
| Mejoras de característica fijas (Unstoppable de Juggernaut, Supernatural Body) | Correctas en el avance de clase |
| Close Bond (Shikigami User, nivel 15) | Aparece en la tabla del manual, pero el manual no tiene texto para este rasgo |
| Coste de EM, acción, salvación, dados y bonificadores | 58 avisos automáticos revisados uno por uno |

## Corregido
| Clase · rasgo | Problema | Corrección |
|---|---|---|
| Juggernaut · Focus | Solo daba resistencia física | Ventaja en pruebas y salvaciones de Fuerza y + competencia al daño cuerpo a cuerpo |
| Juggernaut · Reckless Blows | Los ataques contra el Juggernaut no tenían ventaja | Ventaja al atacar a un objetivo con Reckless activo |
| Heavenly Restriction · Restrained Body | Faltaba Supernatural Vision | Competencia en Percepción, o pericia si ya la tenía |
| Heavenly Restriction · God of War | No aplicaba nada | +4 a Fuerza, Destreza y Constitución, competencia en todas las salvaciones, ventaja en pruebas físicas e inmunidad a daño físico no mágico |
| Fighting Style · Interception e Improved Interception | No tiraba la reducción | Tirada de 1d10 o 1d12 + competencia |

## Pendiente
- Focus suma la competencia a todo ataque cuerpo a cuerpo con arma. Con un ataque de Destreza se quita a mano. Tampoco se desactiva solo con armadura pesada.
- Great Weapon Fighting, Two-Weapon Fighting, Swift Escape, Strong Leap y la ventaja de Restrained Body contra veneno y enfermedad se aplican a mano.
- Varios rasgos narrativos no tienen estado de automatización: Pursuer, Scanning Eyes, Unfathomable Speed, Shared Technique, Perfected Bond y Permanent Techniques.
