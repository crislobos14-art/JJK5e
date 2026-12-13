# JJK5e · Ruta hacia 3.0

Base 2.50.3. Mantener Foundry y D&D 5e. Cada entrega se valida sobre el cambio integrado, con ZIP, manifiesto y paquete de recuperación. Los resultados de Node se registran por separado de las pruebas en un mundo de Foundry.

| Entrega | Trabajo | Criterio de aceptación |
|---|---|---|
| 2.51.0 | Transacciones y recuperación | Clon y creador comparten la cola. Dos reintentos devuelven EM una sola vez. Las reservas ambiguas quedan para el GM. |
| 2.52.0 | Combate | En niveles 1, 6, 11 y 18 alternar ataques normales, reemplazos, reacciones y acciones adicionales. Cancelar no consume acciones. |
| 2.53.0 | Daño y curación | Unificar la resolución de defensas, daño temporal, resistencias, curación y límites. Comparar el mismo golpe con y sin Midi. |
| 2.54.0 | Técnicas y reversals | Para cada excepción del inventario comparar el efecto con V.6, CyC o CT Reversals. Verificar el nivel anterior y posterior a cada umbral. |
| 2.55.0 | Invocaciones | Registrar, fusionar, copiar y retirar. Reconectar en otra escena y comprobar reservas, propietario y ausencia de duplicados. |
| 2.56.0 | Dominios | Dos respuestas al mismo choque, salida de región, barrera rota y protección antidominio. Nunca aplicar impacto garantizado a un objetivo protegido. |
| 2.57.0 | Rasgos y restricciones | Subir y bajar nivel, retirar el rasgo y volver a añadirlo. Conservar concesiones del GM y evitar duplicar efectos. |
| 2.58.0 | Sealed Ink | Navegar con teclado, probar ventanas pequeñas y ultrawide, abrir y cerrar 20 veces sin duplicar acciones o listeners. |
| 2.59.0 | Editor homebrew | Crear, editar, cancelar, exportar y reimportar. Validar costes, salvaciones, alcance y referencias sin sobrescribir originales. |
| 2.60.0 | Integraciones | En una copia del mundo con GM y dos clientes registrar versiones y probar dnd5e solo, Midi, DAE y el conjunto de módulos de la mesa. |
| 3.0.0 | Consolidación | Migración repetible desde 2.50.3 y 2.60, copia restaurada con éxito, documentación para GM y jugadores, regresión completa y registro de excepciones. |

## Prueba multijugador de 2.51

1. En un mundo de prueba crea un hechicero y un clon de combate. Comparte el control con dos jugadores y anota la EM inicial.
2. Gasta EM desde ambas fichas al mismo tiempo. Verifica en el historial que cada uso confirmado figure una vez y que el saldo coincida con la suma.
3. Repite con una reserva cancelada antes del consumo y otra interrumpida tras comenzar el consumo. Reconecta al GM y ejecuta la recuperación dos veces.
4. Comprueba que solo se reembolsa automáticamente la reserva sin iniciar vencida. Resuelve el otro caso desde el diagnóstico tras revisar la tarjeta y la ficha.
5. Repite con un Body Clone y confirma que conserva su propia reserva. Registra versiones, resultado por cliente y errores de consola sin datos personales.
