# Progreso de 3.54 a 3.57

Rama `feature/jjk5e-3.54-3.57-advanced-combat`, desde la 3.53.0 publicada (`0e09427b`). Un commit por versión y un solo PR. Sin publicar ni fusionar.

Línea base en 3.53.0: 2196 pruebas pasan, 0 fallan. Técnicas: 505 rasgos con mecánica, 449 automatizados, 54 parciales, 2 manuales. Dotes: 397, 311 automatizadas, 63 parciales, 2 asistidas, 21 manuales.

| Fase | Estado |
|---|---|
| 3.54.0 Estabilidad y transacciones | hecha: 2204 pruebas, 0 fallan |
| 3.55.0 Técnicas innatas | hecha: 2224 pruebas, 0 fallan |
| 3.56.0 Dotes | hecha · suite completa: 2244 pasan, 0 fallan (emulador) |
| 3.57.0 Reacciones | hecha · suite completa: 2263 pasan, 0 fallan (emulador) |
| Auditoría final | hecha · suite completa: 2277 pasan, 0 fallan (emulador) |

## Hallazgos de la 3.54.0
- Deshacer restaba diferencias. Si algo posterior había topado con 0 o con el máximo de PG, el resultado salía mal. Confirmado en el emulador.
- Deshacer un gasto de EM con su botón y después el uso entero devolvía la EM dos veces. Confirmado en el emulador (399, 400, 401).
- Un botón de chat se podía pulsar otra vez tras recargar, o a la vez desde dos clientes. Ahora pasa por `CARDS.once`.
- Borrar al lanzador dejaba la zona de su dominio en la escena.
- Barrido de costes con el emulador: 4 usos distintos de cada actividad con coste (justo, uno menos, doble y cancelado). Técnicas, dotes y rasgos de clase, con y sin Midi: ningún cobro doble, ninguna reserva negativa.
- Barrido del deshacer: 824 usos de las 81 técnicas. Los que no vuelven exactos ya eran conocidos (registro histórico de invocaciones, Trial).

## Hallazgos de la 3.55.0
- Totality, Abyss, Embodiment y las marionetas buscaban al shikigami solo por el UUID del mundo. Sin importar los actores no aparecía ninguno. Ahora `summonDoc` cae al compendio por nombre.
- `toObject()` de un actor no llevaba sus objetos en el emulador, y las hojas alteradas salían vacías solo ahí. Corregido en `tools/emulator/foundry-extra.mjs`.
- El emulador no lanzaba `preCreateRegion`. Corregido en el mismo archivo.
- Ningún shikigami del compendio tiene fórmulas de daño a medida: el cálculo de dados de Totality los cubre todos.
- Técnicas: 505 rasgos, 475 automatizados, 16 parciales, 13 asistidos, 1 manual. La razón de cada uno está en `docs/pendientes-mesa.md`.
- Los 16 parciales siguen así por fichas que el manual no da (Ryu, Ember Insects, lobo de Sgraffito), textos ambiguos (Gavel, Extreme Opposites) o datos que el mapa no tiene (techos, luz, objetos mágicos).

## Hallazgos de la 3.56.0
- `tools/emulator/feats.mjs` pone y quita las 397 dotes, con y sin usarlas. Ninguna deja rastro, ninguna crece al recalcular la ficha.
- Immense Cursed Energy sumaba 2: la mejora de dnd5e y el efecto del módulo. Venía de la 1.19.
- Las dotes repetibles no se volvían a ofrecer: ninguna tenía `prerequisites.repeatable`.
- Los +1 «hasta 20» pasaban de 20.
- Size Increase no cambiaba el tamaño ni los dados, aunque decía automática.
- Una búsqueda de dotes automáticas sin nada en el código encontró nueve que no hacían nada. Están hechas, salvo Archangel's Present (manual) y la competencia de Gunner (parcial).
- Al quitar una dote quedaban sus efectos: 70 dotes lo hacían en el emulador.
- El emulador trataba cualquier `options.ignore` como «ignora todo». Ahora distingue tipos y degradaciones, como dnd5e.
- Dotes: 397, 336 automáticas, 37 parciales, 14 asistidas, 10 manuales.

## Hallazgos de la 3.57.0
- Había cuatro sistemas separados: tarjetas de daño, una ventana con 30 segundos, ofertas de Simple Domain y las preguntas de Midi-QOL. Ahora pasan por `scripts/jjk5e-reactions.mjs`.
- Midi-QOL podía preguntar por cualquier reacción tras cualquier golpe, como devorar un cadáver.
- Ocho rasgos gastaban la reacción sin que el manual lo pida.
- Diez reducciones se aplicaban al siguiente golpe y no al que las causaba.
- La CA con fórmula (`max(...)`) contaba 0 al corregir un ataque. Venía de la 3.53.
- El emulador no lanzaba `preUpdateToken`. Corregido en `tools/emulator/foundry-extra.mjs`.
- Tiempo por uso en `tools/emulator/bench.mjs`, 60 fichas: 16,3 ms en la 3.56.0 y 17,3 ms en la 3.57.0. La diferencia está dentro de la variación entre pasadas.
- 170 actividades: 132 con momento, 38 solo desde la ficha (`docs/inventario-reacciones.md`).

## Hallazgos de la auditoría final
- Se buscaron rasgos marcados como automáticos con actividades que solo gastaban energía y ningún código que las nombrara. Salieron 126 actividades: 14 rasgos se completaron, 6 hacen su parte y 22 bajaron de categoría. El resto anuncia algo que otra pieza ya resuelve o que ocurre en la ficción.
- Foundry parte las claves con puntos de los datos de un uso. Un UUID como clave llegaba roto al DJ. Lo encontró el emulador.
- La marca `sealed` ya era de Poison Jar. La suite completa lo detectó; las herramientas selladas usan `sealedTool`.
- Deshacer no devolvía objetos creados, quemados o desgastados. Ahora sí.
- Recuento final: técnicas 455, 28, 21 y 1; dotes 335, 38, 14 y 10; rasgos de clase 110, 10, 1 y 2; equipo 73, 10, 0 y 5 (automáticas, parciales, asistidas y manuales).
- Comparación completa: `docs/comparacion-3.53-3.57.md`. Módulos: `docs/compatibilidad.md`.
