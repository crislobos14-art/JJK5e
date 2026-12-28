# Compatibilidad

Qué hace JJK 5e con cada módulo y qué pasa sin él. **Nada de esto se ha probado en Foundry real.** Ningún módulo de la lista es obligatorio para las reglas: los que se instalan con JJK son una comodidad de la mesa.

**Cómo leer la última columna**

- **Emulador**: un escenario del repositorio imita ese módulo y pasa.
- **Prueba de Node**: una prueba comprueba la función de JJK que habla con él.
- **Código leído**: se ha leído la versión indicada para comprobar qué avisos y campos usa. No se ha ejecutado.
- **Pendiente**: JJK no tiene código para él, o no se ha podido leer. Hay que mirarlo en la mesa.

| Módulo | Con él | Sin él | Comprobado |
|---|---|---|---|
| libWrapper | Cobra la EM dentro del consumo de dnd5e y ajusta algunas tiradas sin chocar con otros módulos. | El cobro usa los avisos normales de dnd5e. Algunos ajustes de tiradas no actúan. | Emulador, con él |
| Midi-QOL | Infinity, márgenes de salvación, ventajas y golpes se resuelven solos. Desde la 3.57 no pregunta por las reacciones de JJK, solo por las demás. | Tarjetas de dnd5e. El módulo lee la tirada de la tarjeta o la aplica la mesa. | Emulador, con él y sin él. Código leído (14.7.5) |
| Monk's Active Tile Triggers | JJK no lo usa. Una casilla activa salta también cuando JJK mueve una ficha. Mientras teletransporta una ficha, descarta los demás movimientos, también los de JJK. | Nada cambia. | Código leído (14.01). Pendiente |
| Monk's Enhanced Journal | JJK no lo usa. El compendio de reglas son diarios normales. | Nada cambia. | Pendiente |
| Monk's TokenBar | Salvaciones de grupo del DJ. | Tarjeta de chat con el botón de dnd5e. | Prueba de Node |
| Multilevel Tokens | Las copias de una ficha no cuentan como otra criatura: ni en un dominio, ni en un área, ni al moverse, ni como invocación. Las distancias salen de la original. | Nada cambia. | Emulador. Código leído (14.1.7) |
| Point of Interest Teleporter | JJK no lo usa. Cambia de escena desde una nota del mapa. | Nada cambia. | Código leído (14.4.0) |
| Sequencer | Animaciones de cada técnica. | Sin animación. La mecánica es la misma. | Prueba de Node. Código leído (10.0.0) |
| Sheet Tailor | Botones JJK en fichas libres. | Ficha normal. | Pendiente |
| socketlib | JJK no lo usa. Las peticiones al DJ van por las consultas de Foundry. | Nada cambia. | Emulador, con jugador y DJ |
| Splatter | Color de sangre por criatura. Deshacer un daño cura, y eso no salpica. | Sin sangre. | Prueba de Node. Código leído (0.1) |
| TheRipper93's System Abstraction | Biblioteca de otros módulos. JJK no la usa. | Nada cambia. | Pendiente |
| Token Magic FX | Auras de efectos. Se quitan aunque el efecto caduque sin borrarse. | Sin auras. | Prueba de Node. Código leído (0.8.4) |
| Vision 5e | Usa los sentidos JJK: visión ciega, verdadera y en la oscuridad. | Visión de Foundry. | Prueba de Node. Código leído (3.2.3) |
| Visual Active Effects | Muestra efectos JJK, con botones para cerrar el dominio o abrir los votos. | Lista de efectos de la ficha. | Pendiente |
| 3DS: ATLAS | JJK no escribe efectos de luz para él. | Nada cambia. | Pendiente |
| Automated Animations | JJK no anima dos veces lo que ya anima él. | Nada cambia. | Prueba de Node. Código leído (8.0.10) |
| Bar Brawl | Puede leer el recurso de EM. | Barras de Foundry. | Pendiente |
| Beneos Module | JJK no cambia sus criaturas. Se les puede dar EM desde su ficha. | Nada cambia. | Código leído (14.4.13). Pendiente |
| BG3 Inspired HUD Core | Lee de JJK si quedan acción, acción adicional y reacción. | Se usa la ficha o el panel JJK. | Prueba de Node. Código leído (0.8.0) |
| BG3 Inspired HUD D&D5e | Lista las técnicas como actividades de dnd5e, con su pago. | Se usa la ficha o el panel JJK. | Prueba de Node. Código leído (0.8.0) |
| Calendaria | Avanza el reloj una vez en un descanso de grupo y guarda notas de los votos con fecha. | El tiempo de Foundry. | Prueba de Node. Código leído (1.5.0) |
| Carousel Combat Tracker | Medidor de EM en cada retrato. | Rastreador de Foundry. | Prueba de Node. Código leído (5.1.1) |
| D&D5e Animations | JJK no tiene código para él. | Nada cambia. | Pendiente |
| Dice So Nice | Muestra las tiradas del chat, también los dados que tiran las reacciones. | Nada cambia. | Pendiente |
| DAE | Aplica y transfiere efectos, y los caduca. | Efectos nativos de Foundry, que JJK caduca. | Prueba de Node. Código leído (14.6.14) |
| Gambit's FXMaster | JJK para sus propios efectos de clima al cerrar un dominio. | Sin clima. | Prueba de Node. Código leído (8.6.0) |
| JB2A Free Content | Vídeos de las animaciones. | Sequencer sin esos archivos no dibuja esas animaciones. | Prueba de Node |

El informe de integración del DJ dice qué módulos están activos y si falta alguna función que JJK necesita.

**Qué cambió en la 3.60.1**

Versiones publicadas el 27-12-2026. La última fila son los que no han publicado nada nuevo.

| Módulo | Versión | Qué supone para JJK |
|---|---|---|
| Midi-QOL | 14.7.5 | Exige Foundry 14.371. Los avisos y funciones que usa JJK siguen igual. |
| DAE | 14.6.14 | Exige Foundry 14.371. Nada cambia para JJK. |
| Automated Animations | 8.0.10 | Nada cambia. |
| FXMaster | 8.6.0 | Nada cambia en lo que usa JJK. |
| Calendaria | 1.5.0 | Pide 3DS: ATLAS. Con un identificador ocupado crea otro calendario; JJK borra ese duplicado. |
| Carousel Combat Tracker | 5.1.1 | Nada cambia. |
| JB2A, 3DS: ATLAS | 0.9.5, 1.8.1 | Actualizados. JJK no llama a su código. |
| Dice So Nice | 6.4.6 | Actualizado. No se ha podido leer su código. JJK le pide los colores de los dados y espera a que caigan; si esa función falta, sigue sin esperar. |
| Multilevel Tokens | 14.1.7 | La copia comparte el actor y sus marcas. JJK la distingue de la original. |
| Sequencer, Token Magic FX, BG3 HUD, Splatter, Vision 5e, Beneos, Visual Active Effects, Bar Brawl, Sheet Tailor, D&D5e Animations, libWrapper, socketlib, Monk's TokenBar, Monk's Active Tile Triggers, Monk's Enhanced Journal, Quench | 4.3.2, 0.8.4, 0.8.0, 7.1.2, 3.2.3, 14.4.13, 14.0.3, 1.9.4, 0.7.0, 3.3.0, 1.13.5.1, 1.1.4, 14.01, 14.01, 14.02, 0.10.0 | Sin versión nueva desde la última revisión. |

- Multilevel Tokens trae activado «Sincronizar automáticamente objetivos». Si la original y su copia están en la misma escena, un ataque apunta a las dos y la criatura recibe el daño dos veces. JJK no cambia ajustes ajenos: el panel de salud avisa.
- JJK sigue aceptando Foundry 14.369. En ese caso quédate en Midi-QOL 14.7.3 y DAE 14.6.12; el panel de salud avisa si no encajan.

**Qué cambió en la 3.58.0**

- DAE añade otra copia de un efecto cada vez que se aplica, salvo que el efecto diga cómo se acumula. JJK renueva el efecto que ya está y no deja crear la copia, como hace dnd5e, cuando las dos contarían dos veces. Si un efecto trae su propia opción de DAE («stackable»), JJK la respeta.
- Los efectos ligados a concentración no se renuevan: la anterior termina al empezar la nueva.
- JJK no toca los efectos de otros módulos ni los que añade la mesa.

| Estado de la comprobación | Módulos |
|---|---|
| Verificada en Foundry real | Ninguno |
| Simulada en el emulador o con pruebas de Node | libWrapper, Midi-QOL, DAE, Monk's TokenBar, Multilevel Tokens, Sequencer, socketlib, Splatter, Token Magic FX, Vision 5e, Automated Animations, BG3 Inspired HUD (Core y D&D5e), Calendaria, Carousel Combat Tracker, FXMaster, JB2A |
| Revisión del código, sin ejecutar | Monk's Active Tile Triggers, Point of Interest Teleporter, Beneos |
| Pendiente | Monk's Enhanced Journal, Sheet Tailor, System Abstraction, Visual Active Effects, 3DS: ATLAS, Bar Brawl, D&D5e Animations, Dice So Nice |

## Migrar a 3.61

Recarga con F5. Los pasos son los de la 3.60.2. Las fichas reciben las acciones nuevas con «Actualizar automatizaciones», o solas unos segundos después de entrar el DJ. En *Blazing Courage (Major Innate Technique)* cambian las tres acciones; conservan su coste.

## Migrar a 3.60.4

Recarga con F5. Los pasos son los de la 3.60.2; ninguna ficha necesita nada más. En mapas en metros, algunas reglas alcanzan menos casillas que antes: ahora son las del manual.

## Migrar a 3.60.3

Recarga con F5. Los pasos son los de la 3.60.2; ninguna ficha necesita nada más.

## Migrar a 3.60.2

Vale también si vienes directamente de la 3.14 o posterior. Haz una copia del mundo y actualiza fuera de combate. Unos segundos después de entrar el DJ, las fichas reciben la automatización nueva y un aviso dice cuántos objetos cambiaron. Se conservan los usos gastados, lo equipado, las cantidades y las elecciones. Si un objeto tiene una acción o un efecto que añadió tu mesa, espera a que lo confirmes con «Actualizar automatizaciones».

Los módulos de la mesa sirven en la versión que tenías (Midi-QOL 14.7.4, DAE 14.6.13, Calendaria 1.4.13, FXMaster 8.5.1, Carousel Combat Tracker 5.1.0) y en la nueva: lo que usa JJK está en las dos.

## Migrar a 3.60.1

Haz una copia del mundo, actualiza Foundry a la 14.371 si aún no la tienes, luego los demás módulos y por último JJK. Recarga con F5. Ninguna ficha necesita actualizarse y se puede volver a la 3.60.0 sin más pasos.

## Migrar a 3.60.0

1. Haz una copia del mundo.
2. Instala la versión y recarga con F5 en todos los navegadores.
3. Abre el asistente JJK de cada personaje y pulsa **Actualizar automatizaciones**. Hay acciones nuevas en Hate Separation, Hellscape, Additional Limbs, Shikigami Improvement, Advanced Shikigami, Ideal, Trained Cursed Energy, Innate Cursed Technique y Refined Domain.
4. El compañero de un Shikigami User conserva su tamaño hasta que elijas una forma. Al elegirla, sus características vuelven a las de su hoja original más los puntos repartidos.
5. Una criatura devorada antes de esta versión solo aparece en Body of the Devourer si su ficha sigue en la escena. Si no, marca su cuerpo como objetivo.

No hay cambio de datos del mundo: se puede volver a la 3.59.0 con `rollback-v3.59.0.zip`. Antes, borra el efecto de Body of the Devourer de quien esté transformado: esa versión no sabe devolverle su cuerpo.

## Migrar a 3.59.0

1. Haz una copia del mundo.
2. Instala la versión y recarga con F5 en todos los navegadores.
3. Abre el asistente JJK de cada personaje y pulsa **Actualizar automatizaciones**: estos rasgos traen acciones nuevas. Una ficha sin actualizar conserva las de antes.
4. La primera vez que un rasgo crea un objeto en el mapa, el módulo hace un actor en la carpeta «JJK: Objects». Es la plantilla de esas fichas: no lo borres mientras haya alguna en una escena.

No hay cambio de datos del mundo: se puede volver a la 3.58.0 con `rollback-v3.58.0.zip`. Borra antes las fichas de objetos que queden en el mapa: esa versión las trata como criaturas.

## Migrar a 3.58.0

1. Haz una copia del mundo.
2. Instala la versión y recarga con F5 en todos los navegadores.
3. Abre el asistente JJK de cada personaje y pulsa **Actualizar automatizaciones**. Repetirlo no cambia nada: una prueba lo hace dos veces con seis personajes.
4. Si una criatura lleva dos copias del mismo efecto de una sesión anterior, borra una a mano. El siguiente uso deja solo la última.
5. Una extremidad perdida antes de la 3.57.2 no tiene causa anotada. Al tratarla, el DJ recibe la pregunta una vez.

No hay cambio de datos del mundo: se puede volver a la 3.57.1 con `rollback-v3.57.1.zip`. Esa versión ignora las causas anotadas.

## Migrar a 3.57.0

1. Haz una copia del mundo.
2. Instala la versión y recarga con F5 en todos los navegadores.
3. Abre el asistente JJK de cada personaje y pulsa **Actualizar automatizaciones**. Conserva usos, EM, shikigami domados y Totalities ya hechas. Repetirlo no cambia nada.
   Hazlo aunque ya lo hicieras con la 3.51.0: esa versión se saltaba los rasgos de los que se había retirado algo.
   Quien use Dark Claw debe elegir sus opciones de garra una vez: el interruptor antiguo valía para cualquier arma y se quita al elegir.
   Quien ya tenga una Cursewrought Armor, Gradient Armor o Floating Armor debe quitarla y añadirla otra vez para elegir su armadura.
4. Las criaturas invocadas antes de actualizar siguen con su registro anterior. Si una da problemas, devuélvela y vuelve a invocarla.

No hay cambio de datos del mundo: se puede volver a la 3.56.0 con `rollback-v3.56.0.zip`.
