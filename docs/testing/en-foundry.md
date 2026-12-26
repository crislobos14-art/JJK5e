# Pruebas dentro de Foundry

Los tests de `tests/*.test.mjs` comprueban el módulo en Node con una simulación de Foundry. Las pruebas de `scripts/jjk5e-selftest.mjs` se ejecutan dentro de un mundo real. Con ellas se comprueba lo que la simulación no cubre:

- documentos y hooks reales;
- cómo dnd5e aplica los efectos;
- el formato de datos de Foundry 14.

## Cómo ejecutarlas

Ambas formas son solo para el DJ activo. Cada prueba crea actores temporales llamados `[JJK5e test] …` y los borra al terminar.

- **Con [Quench](https://foundryvtt.com/packages/quench):** activa el módulo y abre su ventana de tests. Aparecen los lotes `JJK5e: …`.
- **Sin Quench:** usa Herramientas del DJ → «Autoprueba del módulo». También puedes ejecutar `game.modules.get("jjk5e").api.selfTest()` en la consola. El resultado llega al DJ como mensaje susurrado en el chat.

El informe dice también qué había en el mundo: DJ y jugadores conectados, combates, escenas, cuadrícula, niveles y fichas vinculadas o no. Lo que no aparezca ahí no se ha probado.

Conviene usar un mundo de pruebas. Si una ejecución se corta, la siguiente borra los actores `[JJK5e test]` que hayan quedado.

## Qué comprueban

| Lote | Pruebas |
|---|---|
| Módulo y compendios | El módulo y su API están activos. Existen todos los compendios del manifiesto. Cada actividad de técnicas, dotes, rasgos de clase y equipo apunta a efectos que existen |
| Efectos aplicados | `JJKORIGIN*` se resuelve desde `system.origin`, el formato de dnd5e 6 sin Midi. El agotamiento se acumula como niveles reales. La Corrupción Mental se acumula al aplicar dos veces el mismo efecto y se limpia al borrar el resumen. Frostbite acompaña al apresado del hielo y se va con él. El botón de limpieza reconoce el efecto |
| Motor de combate (3.58) | Dos usos de «+4 a la CA» dejan un efecto. Lo que el manual acumula sigue sumando. Fuera de combate, RCT no gasta ningún uso. Preguntar cómo se usaría no escribe nada |
| Automatización de objetos | Un arma defensiva equipada da +1 a la CA y lo pierde al quitarla. Light Beam tiene coreografía de efectos cuando Sequencer está activo |

## Añadir una prueba

Añade un `it(...)` al lote que corresponda en `BATCHES`. Sigue estas reglas:

- Usa solo `assert.ok`, `notOk`, `equal`, `isAtLeast` e `include`, que funcionan con Chai y con el ejecutor propio.
- Crea los actores con `makeActor`.
- Espera a los hooks con `waitFor`.
