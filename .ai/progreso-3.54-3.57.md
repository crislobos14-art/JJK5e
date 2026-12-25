# Progreso de 3.54 a 3.57

Rama `feature/jjk5e-3.54-3.57-advanced-combat`, desde la 3.53.0 publicada (`0e09427b`). Un commit por versión y un solo PR. Sin publicar ni fusionar.

Línea base en 3.53.0: 2196 pruebas pasan, 0 fallan. Técnicas: 505 rasgos con mecánica, 449 automatizados, 54 parciales, 2 manuales. Dotes: 397, 311 automatizadas, 63 parciales, 2 asistidas, 21 manuales.

| Fase | Estado |
|---|---|
| 3.54.0 Estabilidad y transacciones | hecha: 2204 pruebas, 0 fallan |
| 3.55.0 Técnicas innatas | en curso |
| 3.56.0 Dotes | pendiente |
| 3.57.0 Reacciones | pendiente |

## Hallazgos de la 3.54.0
- Deshacer restaba diferencias. Si algo posterior había topado con 0 o con el máximo de PG, el resultado salía mal. Confirmado en el emulador.
- Deshacer un gasto de EM con su botón y después el uso entero devolvía la EM dos veces. Confirmado en el emulador (399, 400, 401).
- Un botón de chat se podía pulsar otra vez tras recargar, o a la vez desde dos clientes. Ahora pasa por `CARDS.once`.
- Borrar al lanzador dejaba la zona de su dominio en la escena.
- Barrido de costes con el emulador: 4 usos distintos de cada actividad con coste (justo, uno menos, doble y cancelado). Técnicas, dotes y rasgos de clase, con y sin Midi: ningún cobro doble, ninguna reserva negativa.
- Barrido del deshacer: 824 usos de las 81 técnicas. Los que no vuelven exactos ya eran conocidos (registro histórico de invocaciones, Trial).
