# Auditoría de técnicas innatas y feats de técnica (2.82.0)

Se compararon las técnicas innatas y sus feats de técnica con el texto de *JJK 5e V.6*. La descripción de cada objeto reproduce el manual, así que se usó como referencia para revisar las actividades, los efectos y la automatización del módulo. Las comprobaciones son estáticas, con pruebas de Node. La prueba en Foundry en vivo queda pendiente.

## Cobertura
| Comprobación | Resultado |
|---|---|
| Técnicas del manual (79) presentes en el módulo | 79/79, más Dark and Light y Vairocana de otros libros |
| Rasgos de cada técnica (nombre y nivel) | Todos presentes, con el nivel correcto |
| Feats de técnica del manual (249) presentes | 249/249 |
| Requisitos de los feats | Coinciden con el texto (rasgo, técnica u opción) |
| Coste de EM, tipo de acción, salvación, dados y tipo de daño | 117 avisos automáticos revisados uno por uno |

## Corregido
| Técnica · objeto | Problema | Corrección |
|---|---|---|
| Cursed Circuitry · Circuit y High Performance Circuit | Aplicar el circuito a una criatura voluntaria costaba una acción | Acción adicional, como el uso sobre uno mismo |
| Black Box · Offensive Creations | Block Strike hacía 2d8 + mod. de EM contundente | (bonificador de competencia)d4 + mod. de EM necrótico |
| Black Box · Offensive Creations | Crushing Cube y Dark Press no tenían plantilla | Columna de 10 × 30 pies y línea de 60 × 10 pies desde ti |
| Blood Manipulation · Wing King Imitation | No aplicaba la velocidad ni el vuelo; las líneas de sangre sumaban `@mod` | Velocidad a pie ×4 y vuelo igual a la mitad durante 1 minuto; las líneas suman el mod. de EM |
| Cursed Circuitry · Maximum: Overclock | Solo había una tirada de 2d12 suelta | Efecto de 1 minuto con +2d12 necrótico en ataques con arma |
| Starlight Symphony · Maximum: Fog of Exorcism | Solo tiraba 6d10 | (2 × mod. de EM + 6)d10 de frío |
| Centipede Shroud · Centipede Festival | La acción adicional de 1 EM no daba PG temporales | El ciempiés recibe el doble de tu nivel en PG temporales |
| Disaster Storms · Flying Nimbus | Sin automatización | Efecto conmutable de vuelo igual a la velocidad a pie y vuelo estacionario |
| Disaster Flames · Shooting Star | Sin aviso de duración | Nota: el vuelo dura mod. de EM asaltos por cada EM |

Los objetos corregidos indican en su banner qué partes se resuelven a mano.

## Avisos descartados
Muchos avisos automáticos no eran errores:
- Varios costes de EM eran variables («hasta N EM») y se escalan con la tirada.
- «Comandar como acción adicional» describe una orden a la invocación, no una actividad.
- Otras partes se aplican desde código o desde otro rasgo: la CA y la velocidad de Flowing Red Scale y Golden Week (`selfBuffs`), Pure Energy Efficiency, Faster Throws y la escala de daño de Star Dictator por nivel.
- Los feats pasivos que modifican su rasgo requisito se recuerdan en el chat al usar ese rasgo (`modifiersFor`).

## Pendiente
- 144 de los 249 feats de técnica no tienen estado de automatización (`automation`). Funcionan como recordatorio de su rasgo requisito, pero no muestran banner ni nota de lo que es manual.
- Hundred Leg Catastrophe con dos ciempiés da 3 + competencia a la CA en lugar de sumar dos mantos; se ajusta a mano.
- Combat Tool Improvement (+1 por EM al ataque y al daño) y la mejora de dado de Guided Control se aplican a mano.
- La duración variable de Shooting Star se amplía a mano.
- Prueba en Foundry en vivo de los objetos corregidos, con dnd5e y con Midi-QOL y DAE.
