# JJK5e · Reparto e inspiraciones

## Reserva de transfigurados

Al aceptar una transfiguración desde la reserva, la pregunta de la técnica o su tarjeta, se abre el reparto para quien la aceptó. La criatura se conserva aunque se cierre el diálogo. Si el cliente aún está recibiendo el PNJ, vuelve a abrir el reparto con el botón de la pesa en la reserva. El modo opcional para cualquier PJ o PNJ a 0 PG se activa desde la reserva del DJ.

Los números editables son los puntos que se añaden a la base. El saldo disminuye al subir un valor y aumenta al bajarlo. El botón de doble flecha coloca todo el saldo restante en esa característica. Se puede escribir a mano. El botón de guardar solo se habilita con tres cantidades enteras, positivas o cero, y un saldo exacto de cero.

| Ejemplo | FUE | DES | CON | Disponibles | CA |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base de la criatura | 12 | 12 | 10 | 24 | 11 |
| Añadir 16 a FUE | 28 | 12 | 10 | 8 | 11 |
| Añadir 4 a DES | 28 | 16 | 10 | 4 | 13 |
| Poner el resto en CON | 28 | 16 | 14 | 0 | 13 |

**Devolver todos** permite repartir de nuevo. **Recuperar reparto** restaura el último reparto guardado o la propuesta provisional. Cerrar el editor descarta únicamente lo que se estaba editando. Al guardar se registra la distribución junto a las puntuaciones y la CA. El total histórico sigue disponible para editar sin volver a sumar puntos a los que ya se aplicaron.

## Estratega e inspiraciones

En Hechizos, Potenciada y Certera se pueden preparar y desactivar si se conocen. Solo se cobra la repetición al aceptarla. Duplicada también reconoce lanzamientos gratuitos de un único objetivo. Selecciona los dos objetivos con T.

| Mentalidad | Qué comprobar en partida |
| --- | --- |
| Vengeful | Cerrar el diálogo conserva la ventaja del ataque siguiente. |
| Rush | Comprobar los aumentos al impactar y recibir daño identificado. Un mismo flujo de Midi-QOL se cuenta una vez por criatura. |
| Just | Marca hasta cinco enemigos. Comprueba la ventaja del lanzador y de aliados con la misma disposición en la escena. El primer descenso a cero mientras está activo deja al lanzador en 1 PG. |
| Reserved | Comprobar Concentración, Persuasión e Intimidación. Otras pruebas de comunicación se deciden en mesa. |
| Earnest | Al resolver el d20 se puede elegir un 10 conservando modificadores. |
| Free | El módulo comparte una sola elección por turno entre acción adicional y reacción extra. Verificar los bloqueos externos de Midi-QOL por separado. |
| Professional | Durante un minuto, comprobar la CA, la velocidad, las salvaciones de Destreza y una acción limitada por turno. Al terminar aparece el letargo. |
| Reliable | El DJ puede aplicar los PG temporales a dos aliados seleccionados sin reemplazar una cantidad superior. |
| Disgraced One | Comprobar el alcance desde el token y las inmunidades a asustado. El DJ debe tener acceso a la escena. |
| Exceptional | Marca con T un aliado de la misma disposición. El DJ enlaza las fichas durante una hora. En Combate aparecen los PG compartidos. |
| Honor | Durante un minuto, quien controla al protector puede aceptar o rechazar cada interposición a 10 pies o menos. La inspiración se gasta al activar la mentalidad. |

## Comprobaciones de mesa desde 2.75.2

El panel de combate permite usar las 16 mentalidades. La actividad sigue el flujo nativo de D&D. Si falta inspiración, el botón de uso se desactiva.

- **Exceptional.** Empieza con 12/15 y 9/20 PG. El total debe ser 21/35. Con 4 PG temporales en la primera ficha, aplícale 19 de daño. Deben quedar 1 y 5 PG. Cura 25 en la segunda y comprueba que quedan 11 y 20. Borra un efecto y verifica que se retiran los dos sin cambiar los valores. Si falla el enlace inicial se conserva la inspiración.
- **Honor.** Aplica 11 de daño a un aliado a 10 pies. Al aceptar, el protector recibe 5 y el aliado conserva sus PG. Prueba también rechazar, cambiar de nivel, pasar de 10 pies y mover al aliado mientras se decide. Comprueba el aviso desde el cliente del propietario. Esta automatización traslada el daño resuelto. Las condiciones y otros efectos que dependan del objetivo original deben revisarse en mesa.
- **Professional.** Usa Correr y una acción normal en cualquier orden. Prueba cancelar el diálogo, un ataque adicional y un segundo conjuro. La acción de Prisa admite un solo ataque de arma o sin armas, Correr, Destrabarse, Esconderse o Usar un objeto. Para acciones personalizadas, comprueba los identificadores de actividad con el DJ. Cuando caduque, verifica el bloqueo de acciones y movimiento voluntario hasta terminar el siguiente turno del personaje. El DJ conserva el control del movimiento forzado. Fuera de combate el módulo usa seis segundos.
- **Balanced.** Comprueba que se retiran las desventajas y que al cumplirse un minuto vuelven a aplicarse aunque el gestor de efectos aún no haya borrado el icono.

### Criterios de reparto y compatibilidad

El manual establece una única reserva para Exceptional. Para representarla en Foundry se conserva la suma de PG reales y los máximos de cada ficha. El cambio empieza por la ficha afectada. El exceso pasa a la otra y se procura dejar al menos 1 PG en ambas mientras queden 2 o más. Con un solo punto se mantiene en una sola ficha. Los PG temporales son individuales.

El DJ activo gestiona los cambios entre fichas. Si el daño o la curación parten de un jugador sin control sobre la otra ficha, el DJ debe confirmar el traslado de PG a esa ficha. Las modificaciones manuales de la ficha y las vistas previas de una tarjeta no disparan una interposición. Para las pruebas usa la aplicación de daño de D&D y las actualizaciones de PG identificadas por Midi-QOL. Si una tarjeta ya ha recortado el daño a cero PG, el excedente puede requerir ajuste. Revisa las dos fichas si se interrumpe la conexión o se usa deshacer en otro módulo.

### Repetir las pruebas

Con Node y jsdom instalados, ejecuta `node --test tests/inspiration-212.test.mjs tests/mindsets-212.test.mjs tests/mesa-212.test.mjs tests/transfig-pool.test.mjs` para las comprobaciones rápidas. `node --test tests/smoke-all.test.mjs` recorre las actividades declaradas en los compendios de objetos y comprueba la apertura y el cierre de dominios. Estas pruebas usan fichas simuladas. El recuento incluye las actividades cuyo uso se debe cancelar por falta de objetivos, permisos o requisitos.

## Validación en un mundo de prueba

1. Ejecuta el autodiagnóstico del módulo como DJ. Las nuevas comprobaciones leen las actividades del compendio y aplican un reparto dos veces a un PNJ temporal de prueba.
2. Prueba con DJ y jugador, con libWrapper y Midi-QOL activos, el lanzamiento cancelado, el gasto de EM, la recepción de los cambios en el otro cliente y la recogida de un token herido.
3. Cierra un dominio durante su animación y vuelve a entrar en la escena. Comprueba que se conserven los efectos de otros dominios y módulos.
4. Si se ha perdido el formato japonés, abre «Tokio · Calendario japonés» en los ajustes de JJK5e. La reparación vuelve a aplicar el formato y conserva la fecha de una campaña iniciada. Comprueba las notas privadas del 3 de febrero y del 3 de abril de 2027.

## Mantenimiento

La vista previa y la actualización de la ficha comparten la misma validación. La cola de efectos se separa por escena y zona. Los diagnósticos del compendio comprueban que D&D 5e mantiene los identificadores de actividad al cargar los documentos.

### Calendario de Tokio y Técnica Distante en 2.75.3

Desde los ajustes de JJK5e o el diagnóstico del DJ, abre **Tokio · Calendario japonés**. En una partida nueva elige **Iniciar el 3 de abril** para situar el reloj a medianoche del 3 de abril de 2027. Para una campaña en curso elige **Conservar la fecha**. Comprueba las notas privadas del miércoles 3 de febrero y del sábado 3 de abril. Al volver a entrar, solo se revisa el calendario de Tokio si ya se configuró y sigue activo. Se puede desactivar esta comprobación en **Mantener el calendario japonés de Tokio**.

En la ficha de un Estratega, elige Técnica Distante y una actividad que herede 25 pies del hechizo. El selector y el lanzamiento deben indicar 50 pies. Al terminar, el alcance base de la ficha debe seguir en 25 pies. Prueba también el alcance de toque de Transfiguración, que pasa a 30 pies. La variante métrica usa una casilla de 1,5 m.

### Consultas breves de desarrollo

Ejecuta estos comandos desde el repositorio con Node y las dependencias de las pruebas disponibles.

- `node tools/jjk-review.mjs estado` resume compendios, módulos y actividades.
- `node tools/jjk-review.mjs buscar "Ally Alteration"` muestra las seis variantes. Acepta también un ID de actividad. V, S, M y C indican las propiedades declaradas de voz, gestos, materiales y concentración. Un campo vacío no descarta requisitos narrativos.
- `node tools/jjk-review.mjs probar calendario` resume el resultado y conserva el código de salida. También admite `mesa`, `tecnicas`, `recorrido` y `todo`. Para investigar un error con el registro completo, usa `node --test` con el archivo de prueba correspondiente.

El alias opcional `git config --local alias.jjk '!node tools/jjk-review.mjs'` habilita, por ejemplo, `git jjk probar mesa` solo en esa copia. Las consultas son locales. El recorrido incluye las actividades generadas al construir los compendios. Comprueba que se puedan procesar o rechazar sin errores en las simulaciones. La validación en mundo sigue siendo necesaria.
