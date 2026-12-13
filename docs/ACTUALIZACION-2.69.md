# JJK5e 2.69.0 · validación en mesa

La actualización reúne 2.64–2.69. Las pruebas de Node comprueban referencias de las 81 familias y ejecutan consultas de ficha y energía para 175 actividades de 56 hechizos en las doce familias prioritarias. No ejecutan cada animación, diálogo, tirada ni interacción entre clientes.

## Pruebas pendientes en Foundry

Usar una copia de mundo y dos clientes, GM y jugador. Probar primero con las dependencias del módulo y repetir con Midi-QOL y DAE activos. Anotar versión, actor, nivel, EM inicial y final, efectos y mensajes de consola. Cancelar y volver a intentar cada gasto. Confirmar que solo se aplica una vez.

| Técnica | Prueba y resultado esperado |
| --- | --- |
| Ten Shadows | Ritual de domesticación gratuito, invocación pagada tras domar, fusión sin duplicar herencia. Reparar un registro perdido sin borrar otro token. |
| Limitless | Comparar Blue al límite y por encima. Revisar alcance de Teleportation y mantenimiento de Infinity al cambiar de turno. |
| Idle Death Gamble (Pachinko Fever) | Con evento en curso se bloquea una segunda apuesta. El jugador no puede forzar el Jackpot. Verificar su expiración. |
| Deadly Sentencing | Consumir la apertura gratuita y revisar el precio siguiente, la evidencia y el retorno de lo confiscado. |
| Cursed Spirit Manipulation | Comparar absorción como acción y reacción. Confirmar la reserva y el consumo de espíritus seleccionados en Uzumaki. |
| Vengeful Spirit Manipulation | Probar 1, 2 y 3 garras a niveles 5, 6 y 11. El coste se paga una vez. Comprobar bloqueo con espíritu manifestado. |
| Idle Transfiguration | Con menos de dos reservas no se permite fusión. Con dos, comprobar el gasto y la creación del clon en escena. |
| Dark and Light | Probar Light Beam antes y después de obtener Hyperspeed a nivel 6. Revisar ventaja y escalado de Rain of Light. |
| Projection Sorcery | Mantener dos turnos, revisar el aumento de velocidad y terminar Projection. |
| Construction | Liquid Metal admite de 1 a 4 EM. Repetir dentro de Threefold Affliction. |
| Mythical Beast Amber | Revisar etapas, supresión y desactivación. Cursed Beam solo debe estar disponible en etapa 5. |
| Comedian | Comparar gags con Comedy activo e inactivo. Revisar una esquiva y el límite de daño no letal. |

## Pruebas transversales

- Hacer chocar tres dominios y reabrir uno antes de procesar la ronda. Verificar protecciones de distintos lanzadores.
- Probar un voto con objetivo ausente y luego con objetivo válido. La ausencia no debe disparar la consecuencia por negación.
- Verificar tratamiento del alma a rangos 5 y 6 y persistencia de una lesión tras descanso.
- Subir y bajar Restricción Celestial, retirar la clase y restaurarla. Revisar topes y efectos desactivados manualmente.

Algunas acciones conservan intervención del GM. Consultar las notas de automatización del objeto, en especial para objetivos, desplazamientos, decisiones de juicio y efectos narrativos.
