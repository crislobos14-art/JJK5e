# Compatibilidad

Qué hace JJK 5e con cada módulo y qué pasa sin él. **Solo se ha probado sin Foundry**: con el emulador del repositorio, que imita dnd5e y Midi-QOL, y con pruebas de Node. Una mesa real puede dar otro resultado.

| Módulo | Con él | Sin él | Probado con |
|---|---|---|---|
| Midi-QOL (se instala con JJK) | Infinity, los márgenes de salvación, la garra de Mimicry y las ventajas se resuelven solos. | Tarjetas normales de dnd5e. El módulo pregunta el resultado o lo aplica la mesa. | Emulador con y sin Midi |
| DAE (se instala con JJK) | Aplica y transfiere efectos. | Efectos nativos de Foundry. | Datos y pruebas de Node |
| libWrapper | Cobra la EM dentro del consumo de dnd5e y ajusta algunas tiradas sin chocar con otros módulos. | El cobro usa los avisos normales de dnd5e. Algunos ajustes de tiradas no actúan. | Emulador, con él |
| socketlib | JJK no lo usa. Las peticiones al DJ van por las consultas de Foundry. | Nada cambia. | Emulador con jugador y DJ |
| Sequencer (se instala con JJK), JB2A | Animaciones de cada técnica. | Sin animación. La mecánica es la misma. | Pruebas de Node |
| Automated Animations (se instala con JJK) | JJK no anima dos veces lo que ya anima él. | Nada cambia. | Pruebas de Node |
| Token Magic FX (se instala con JJK) | Auras de efectos. Desde la 3.46.0 se quitan aunque el efecto caduque sin borrarse. | Sin auras. | Pruebas de Node |
| Dice So Nice | Muestra las tiradas del chat. | Nada cambia. | Sin prueba propia |
| BG3 Inspired HUD (se instala con JJK) | Lista las técnicas como actividades de dnd5e, con su pago. | Se usan desde la ficha o el panel JJK. | Pruebas de Node |
| Monk's TokenBar | Salvaciones de grupo del DJ. | Tarjeta de chat con el botón de dnd5e. | Pruebas de Node |
| Sheet Tailor | Botones JJK en fichas libres. | Ficha normal. | Sin prueba propia |
| Carousel Combat Tracker | Medidor de EM en cada retrato. | Rastreador de Foundry. | Pruebas de Node |
| Bar Brawl | Puede leer el recurso de EM. | Barras de Foundry. | Sin prueba propia |
| Visual Active Effects | Muestra efectos JJK, con botones para cerrar el dominio o abrir los votos. | Lista de efectos de la ficha. | Sin prueba propia |
| Vision 5e | Usa los sentidos JJK (visión ciega, verdadera, en la oscuridad). | Visión de Foundry. | Pruebas de Node |
| Multilevel Tokens | Las copias de una ficha no cuentan dos veces. | Nada cambia. | Pruebas de Node |

El informe de integración del DJ dice qué módulos están activos y si falta alguna función que JJK necesita.

## Migrar a 3.51.1

1. Haz una copia del mundo.
2. Instala la versión y recarga con F5 en todos los navegadores.
3. Abre el asistente JJK de cada personaje y pulsa **Actualizar automatizaciones**. Conserva usos, EM, shikigami domados y Totalities ya hechas. Repetirlo no cambia nada.
   Hazlo aunque ya lo hicieras con la 3.51.0: esa versión se saltaba los rasgos de los que se había retirado algo.
   Quien use Dark Claw debe elegir sus opciones de garra una vez: el interruptor antiguo valía para cualquier arma y se quita al elegir.
   Quien ya tenga una Cursewrought Armor, Gradient Armor o Floating Armor debe quitarla y añadirla otra vez para elegir su armadura.
4. Las criaturas invocadas antes de actualizar siguen con su registro anterior. Si una da problemas, devuélvela y vuelve a invocarla.

No hay cambio de datos del mundo: se puede volver a la 3.51.0 con `rollback-v3.51.0.zip`.
