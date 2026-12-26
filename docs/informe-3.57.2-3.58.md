# Informe: 3.57.1, 3.57.2 y 3.58.0

Todo se ha comprobado con pruebas de Node, con el emulador del repositorio y, para las ventanas, con Chrome. **Nada se ha probado en Foundry real.** Lo que falta por probar está en `docs/testing/prueba-en-vivo-3-57-2.md` y `docs/testing/prueba-en-vivo-3-58.md`.

En «Resultado», «corregido» quiere decir que la prueba citada fallaba antes del cambio y pasa después.

## 3.57.2

### 1. Las extremidades se trataban sin gastar acción

- **Gravedad:** alta.
- **Causa:** regenerar extremidades y curar Soul Damage cobraban EM y reserva, pero no miraban la economía de acciones de RCT.
- **Cómo reproducirlo:** en combate, gasta los usos de RCT y trata un brazo perdido, o hazlo en el turno de otra criatura.
- **Archivos:** `scripts/jjk5e.js`, `scripts/jjk5e-rct-lookup.mjs`, `scripts/jjk5e-ce-engine.mjs`, `scripts/jjk5e-operations.mjs`.
- **Solución:** todo tratamiento es un uso de RCT. `rctHow` decide qué acción toma y el DJ lo comprueba otra vez. Un uso puede tratar varias extremidades.
- **Pruebas:** `tests/rct-3-57-2.test.mjs`, `tests/emulator-3-57-2.test.mjs`.
- **Resultado:** corregido.
- **Limitaciones:** el módulo no sabe si el DJ quiere permitir una excepción. En ese caso la aplica a mano desde Cuerpo.

### 2. Se curaba a distancia cuando no se podía medir

- **Gravedad:** alta.
- **Causa:** una distancia sin valor pasaba la comprobación de contacto.
- **Cómo reproducirlo:** Support Specialist de nivel 10 cura a un aliado que no tiene ficha en la escena.
- **Archivos:** `scripts/jjk5e.js`, `scripts/jjk5e-rct-lookup.mjs`.
- **Solución:** hay tres respuestas: llega, no llega y no se sabe. Si no se sabe, decide el DJ.
- **Pruebas:** `tests/rct-3-57-2.test.mjs`, con cuadrícula, hexágonos, sin cuadrícula, pies y metros.
- **Resultado:** corregido.
- **Limitaciones:** sin DJ conectado no se cura en ese caso.

### 3. Volvía una extremidad que Soul Damage había quitado

- **Gravedad:** alta.
- **Causa:** no se guardaba qué causó cada lesión.
- **Cómo reproducirlo:** pierde una extremidad por Soul Damage y trátala con RCT.
- **Archivos:** `scripts/jjk5e.js`, `scripts/jjk5e-rct-lookup.mjs`, `scripts/jjk5e-gear.mjs`, `scripts/jjk5e-finishers.mjs`, `scripts/jjk5e-encore.mjs`, `scripts/jjk5e-vow-desk.mjs`.
- **Solución:** `flags.jjk5e.limbCauses` guarda la causa de cada extremidad. Si falta, se pregunta al DJ una vez y se puede corregir en Cuerpo.
- **Pruebas:** `tests/emulator-3-57-2.test.mjs`.
- **Resultado:** corregido.
- **Limitaciones:** los personajes anteriores no tienen causa anotada.

### 4. Una actividad sin identificador abría el dominio de quien la usaba

- **Gravedad:** alta.
- **Causa:** «sin identificador» era igual a «sin actividad de dominio».
- **Cómo reproducirlo:** otro módulo, o un golpe improvisado, usa una actividad sin `id`.
- **Archivos:** `scripts/jjk5e-hook-bus.mjs`, `scripts/jjk5e-insect-storage.mjs`.
- **Solución:** esos usos no llegan a las reglas, salvo a las que lo piden.
- **Pruebas:** `tests/emulator-nameless.test.mjs`.
- **Resultado:** corregido.

### 5. Deshacer una curación solo devolvía la energía

- **Gravedad:** media.
- **Causa:** el recibo no guardaba qué había cambiado en el cuerpo.
- **Cómo reproducirlo:** regenera un brazo y pulsa «Deshacer» en el gasto de EM.
- **Archivos:** `scripts/jjk5e.js`.
- **Solución:** vuelven los PG curados, la reserva, la lesión, su causa y la acción. El daño recibido después se queda.
- **Pruebas:** `tests/emulator-3-57-2.test.mjs`.
- **Resultado:** corregido.

### 6. Los usos gratuitos de RCT volvían al recargar

- **Gravedad:** media.
- **Causa:** el contador vivía solo en la memoria del cliente.
- **Cómo reproducirlo:** gasta el uso gratuito y pulsa F5 en el mismo turno.
- **Archivos:** `scripts/jjk5e.js`, `scripts/jjk5e-operations.mjs`.
- **Solución:** se guarda en el actor con el turno al que pertenece.
- **Pruebas:** `tests/rct-3-57-2.test.mjs`.
- **Resultado:** corregido.

### 7. Excepciones capturadas que nadie veía

- **Gravedad:** media.
- **Causa:** dos eran del módulo: leer el sentido de un daño improvisado con el dominio abierto y los detalles de una técnica preparada. Las demás venían de las simulaciones de las pruebas. Había siete bloques `catch` vacíos.
- **Cómo reproducirlo:** ejecuta la suite de la 3.57.1 y busca `jjk5e |` en la salida: 30 avisos.
- **Archivos:** `scripts/jjk5e-standing.mjs`, `scripts/jjk5e-details.mjs`, `scripts/jjk5e-technique-numbers.mjs`, `tests/harness/foundry-mock.mjs`.
- **Solución:** corregidas en su origen. Los `catch` vacíos avisan al diagnóstico. Una prueba falla si el módulo captura un error que nadie espera.
- **Pruebas:** toda la suite.
- **Resultado:** corregido. Los fallos provocados se declaran en su prueba.

## 3.58.0

### 8. Usar dos veces el mismo rasgo sumaba dos veces con Midi-QOL

- **Gravedad:** alta.
- **Causa:** Midi-QOL pasa los efectos a DAE, y DAE añade una copia nueva salvo que el efecto diga cómo se acumula. Ningún efecto de JJK lo decía, salvo dos. dnd5e solo sí los renueva.
- **Cómo reproducirlo:** con Midi-QOL y DAE, usa Harden (+4 CA) dos veces: la CA sube 8.
- **Archivos:** `scripts/jjk5e-renew.mjs`, `scripts/jjk5e-rewind.mjs`, `scripts/jjk5e.js`.
- **Solución:** el segundo uso renueva el efecto que ya está, como hace dnd5e, y no crea otro. Solo afecta a efectos que aplica una actividad de JJK y que cuentan dos veces: un número, una velocidad o algo que pasa cada turno. Los que el manual acumula están en una lista con su motivo.
- **Pruebas:** `tests/emulator-3-58.test.mjs` y un barrido de las 81 técnicas con dos usos seguidos.
- **Resultado:** corregido.
- **Limitaciones:** los efectos ligados a concentración no se renuevan, porque la anterior termina. El comportamiento de DAE se ha leído en su código (14.6.12), no ejecutado. Dos efectos de criaturas distintas con el mismo nombre siguen sumando.

### 9. Lo que daba una apertura pasaba al ataque siguiente

- **Gravedad:** media.
- **Causa:** la ventaja, el crítico y el tipo de daño se quitaban al tirar daño. Si el ataque fallaba, se quedaban dos minutos.
- **Cómo reproducirlo:** falla un ataque con ventaja por apertura y ataca otra vez con la misma arma.
- **Archivos:** `scripts/jjk5e-openings.mjs`.
- **Solución:** duran un uso de esa arma, acierte o falle.
- **Pruebas:** `tests/emulator-3-58.test.mjs`.
- **Resultado:** corregido.

### 10. La autoprueba dentro de Foundry fallaba siempre sin Quench

- **Gravedad:** media.
- **Causa:** al ejecutor propio le faltaba `assert.deepEqual`. Otra prueba usaba una constante que el emulador de Foundry 14 no tiene, y la de Light Beam exigía una animación que dibuja Automated Animations.
- **Cómo reproducirlo:** Herramientas del DJ → «Autoprueba del módulo» sin Quench.
- **Archivos:** `scripts/jjk5e-selftest.mjs`.
- **Solución:** corregidas. Hay cuatro pruebas nuevas del motor de combate y el informe dice qué había en el mundo.
- **Pruebas:** la autoprueba entera se ejecuta también en el emulador.
- **Resultado:** corregido en el emulador. Falta ejecutarla en un Foundry real.

### 11. Fallos que encontró la revisión independiente

Otro revisor leyó los cambios sin dar por hecho que funcionaban. Reprodujo estos fallos en el emulador y todos tienen prueba en `tests/emulator-3-58.test.mjs`.

| Problema | Gravedad | Causa | Archivos | Solución |
|---|---|---|---|---|
| La primera versión de la renovación borraba la copia anterior. Prime Time daba letargo, Overclock rompía el circuito, una herramienta sellada se abría y una criatura salía de la sombra. | alta | Las reglas que esperan el final del efecto se disparaban. | `scripts/jjk5e-renew.mjs` | Se actualiza el efecto y no se borra ninguno. |
| Deshacer los dos usos dejaba el efecto para siempre. | alta | El primer uso perdía su anotación. | `scripts/jjk5e-rewind.mjs` | El efecto se va con el último de los usos que lo daban. |
| Deshacer la técnica anterior quitaba dos veces lo que curó RCT. | alta | Un uso de RCT se anotaba también en la tarjeta de antes. | `scripts/jjk5e.js`, `scripts/jjk5e-rewind.mjs` | Cada uso de RCT tiene solo su registro. |
| RCT no gastaba acción si el combate en pantalla era otro. | alta | No se guardaba el turno de ese combate. | `scripts/jjk5e.js` | Se guarda en el actor, y su «Deshacer» lo devuelve. |
| Tras un golpe, la acción adicional de curar se podía repetir desde la ficha. | media | La comprobación aceptaba «reacción» para la acción adicional. | `scripts/jjk5e.js` | Solo vale en el turno propio o como uso gratuito. |
| Si la curación se rechazaba, la extremidad seguía perdida pero sin su efecto. | media | Solo se devolvía el estado. | `scripts/jjk5e.js` | Vuelven los dos. |
| La última Cursed Shot Ammunition no ofrecía su reacción. | media | dnd5e la borra al gastarla. | `scripts/jjk5e-reactions.mjs`, `scripts/jjk5e-openings.mjs` | Espera hasta el siguiente turno. Solo en combate. |
| Deshacer una reacción de RCT no la devolvía. | baja | El golpe se olvidaba. | `scripts/jjk5e.js` | Se recuerda durante su turno. |
| Una herramienta sellada se podía usar con una actividad sin identificador. | baja | La nueva regla de los usos sin identificador la saltaba. | `scripts/jjk5e-payoffs.mjs` | Esa comprobación los recibe. |
| La pregunta al DJ caducaba a los 30 segundos. | media | Mismo límite que una petición sin persona. | `scripts/jjk5e.js` | Cinco minutos. Leído en el código, sin prueba propia. |

### 12. Correcciones menores

| Problema | Gravedad | Archivos | Prueba |
|---|---|---|---|
| Cursed Shot Ammunition solo se usaba desde la ficha, aunque el manual nombra su momento. | baja | `scripts/jjk5e-reactions.mjs`, `scripts/jjk5e-openings.mjs`, `scripts/jjk5e-moments-data.mjs` | `tests/emulator-3-58.test.mjs` |
| Una Simple Domain activa se ofrecía otra vez. | baja | `scripts/jjk5e-reactions.mjs` | `tests/emulator-3-58.test.mjs` |
| Summon Dispelling no enseñaba su coste antes de usarla. | baja | `scripts/jjk5e.js` | barrido de coste mostrado y cobrado |
| El inventario de reacciones decía «undefined» en dos filas. | baja | `tools/reaction-inventory.mjs` | `node tools/reaction-inventory.mjs --check` |
| Sin Midi-QOL, las cargas de Jin y Acceleration no sumaban. | baja | `scripts/jjk5e.js` | `tests/emulator-3-58.test.mjs` |

## Revisado sin encontrar fallos

| Área | Qué se hizo |
|---|---|
| Dominios | Doble clic, dos aperturas a la vez, choques de dos y tres, cierre en pleno choque, ficha borrada, tarjetas viejas de iniciativa 20, doble clic en ellas, agotamiento y reapertura. |
| Energía | 899 usos de las 81 técnicas: coste mostrado y cobrado. Solo difería Summon Dispelling; las demás diferencias son devoluciones o usos encadenados. |
| Deshacer | 807 usos, uno por cada actividad de las 81 técnicas que se deja usar sola, y su «Deshacer». 798 vuelven exactamente al estado anterior. 8 dejan una anotación vacía o neutra en la ficha, sin efecto en las reglas. Al deshacer Trial, su dominio vuelve con una de las dos zonas que dibujaba. |
| Personajes | Seis personajes con lo que da su clase, su técnica y sus dotes a cada nivel, con Midi-QOL, con dnd5e solo, como DJ y como jugador. |
| Actualización | Seis personajes antiguos actualizados dos veces: misma ficha, mismos usos gastados y objetos de la mesa intactos. |

## Controles

| Control | Resultado |
|---|---|
| `node --test tests/*.test.mjs` | 2345 aprobadas, 0 fallidas, 0 omitidas. En la 3.57.1 eran 2284. |
| Errores que el módulo captura durante la suite | Solo los fallos provocados por sus pruebas: 13 líneas de 10 clases. |
| ESLint | 0 errores y 0 avisos. En la 3.57.1 había 20 avisos. |
| Resto de controles de `validate.yml` | Todos pasan. |
| Paquete | 951 archivos, sin errores en `tools/check-package.py`. La prueba de rollback pasa. |
| Chrome, `tools/ui-qa/run.mjs` | 183 casos, 0 hallazgos y 0 errores, con un clic en cada botón. No es Foundry. |
| Chrome, `technique-sizes.cjs` | 0 problemas en las tablas de técnica. |

## Rendimiento

Tiempos del emulador en Node, sin mapa ni red. Mediana de dos pasadas con `bench.mjs --load`: dos dominios en choque, invocaciones y un efecto en cada criatura.

| Criaturas | Turno 3.57.1 | Turno 3.58.0 | Uso 3.57.1 | Uso 3.58.0 | Escrituras de actor, antes y después |
|---|---|---|---|---|---|
| 5 | 2,1 ms | 2,1 ms | 2,3 ms | 2,3 ms | 62 y 62 |
| 10 | 2,3 ms | 2,4 ms | 2,5 ms | 2,5 ms | 93 y 93 |
| 20 | 3,0 ms | 3,3 ms | 2,4 ms | 2,6 ms | 169 y 169 |
| 40 | 4,3 ms | 3,1 ms | 3,3 ms | 2,6 ms | 169 y 169 |

Las diferencias están dentro de la variación entre pasadas. No hay más escrituras, mensajes ni avisos por turno.

## Los tres casos de la auditoría estática

- **Perfect Creations:** el módulo no puede decidir qué hacen los cadáveres. No hay más cuentas que automatizar.
- **Ember Insects:** el manual no da estadísticas del enjambre. No se han inventado.
- **Entropy (Reversal):** el alcance, el máximo de tres reglas y el asalto extra ya se cuentan. Las reglas menores las escribe la mesa.
