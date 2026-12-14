# Panel del GM · 2.74.0

Como GM, pulsa **J** y selecciona **Panel del GM · JJK**. También puedes abrirlo desde una macro con `game.modules.get("jjk5e").api.openGMDashboard()`.

## Durante la sesión

La vista de campaña reúne los PJ y PNJ del mundo, las fichas independientes de la escena activa y los actores del combate actual. Busca por nombre o técnica, incluso sin tildes. Activa **Solo PJ** para excluir PNJ. La búsqueda y el filtro se conservan al cambiar de sección salvo en **Combate**, que usa su propia lista.

| Sección | Uso |
| --- | --- |
| Personajes | Abre la ficha, revisa alertas o concede contenido. Cada página contiene hasta 24 fichas. |
| Combate | Usa la mesa rápida de combatientes o del grupo si no hay combatientes. |
| Recursos y efectos | Ajusta PG y EM de uno en uno. Consulta efectos vigentes, reservas y estados. |
| Votos | Revisa los acuerdos y abre la cola de aprobación del GM. |
| Dominios | Consulta escena, radio y refinamiento. Si el efecto y la apertura discrepan, revisa el control del dominio. |
| Invocaciones | Localiza invocaciones registradas y abre el administrador del invocador. |
| Grados y reputación | Consulta reputación por facción y gestiona ascensos desde Carrera. |
| EXP y entrenamiento | Escribe una variación entera de EXP de D&D 5e, por ejemplo +25 o −10. Entrenar usa EM y el límite diario de refinamiento. |
| Misiones | Crea una misión o confirma éxito o fracaso para el personaje de la tarjeta. |
| Historial y deshacer | Consulta hasta 30 entradas recientes por actor y las reversiones disponibles. |

## Alcance del historial

Se combinan registros existentes de carrera, trabajos, EM y Breakthroughs con eventos recibidos por el cliente del GM durante la sesión. Al recargar se pierden los eventos locales de PG, EXP, nivel, objetos y efectos. El panel no guarda una segunda copia de los personajes.

- EM permite revertir el último cambio guardado en la reserva, incluso después de recargar. El saldo debe coincidir y no debe haber operaciones pendientes. Con autoridad de EM del GM, solo el GM activo puede revertirlo.
- BT añade una corrección al último avance elegible del registro. No borra el evento original.
- Revertir actualización usa el último lote local de objetos automatizados y omite objetos editados después.
- Las reversiones no restauran una ronda completa, misiones, votos, tokens eliminados ni daños asociados a la actividad.

## Prueba pendiente en Foundry

En una copia del mundo, abrir GM y jugador. Comprobar acceso, búsqueda, navegación por teclado, redimensionado y desplazamiento. Cambiar una reserva desde el segundo cliente mientras se confirma una corrección. Probar un token no vinculado, una misión de grupo, un dominio y una invocación con Midi-QOL y DAE activos. Recargar para verificar el límite entre registros persistentes y eventos de sesión.
