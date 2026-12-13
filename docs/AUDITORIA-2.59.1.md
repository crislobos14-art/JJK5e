# Auditoría de JJK5e 2.59.1

Base de revisión 2.59.0. Entorno de pruebas automatizado de GitHub con simulación de Foundry. Los resultados de ejecución están en las acciones de la [revisión 204](https://github.com/crislobos14-art/JJK5e/pull/204).

| Área | Problema | Comprobación |
|---|---|---|
| HUD | La lista terminaba en 40 y exponía acciones de objetos ocultos | Mostrar más y volver a validar visibilidad al pulsar |
| Combate | Reacciones y dominios se podían activar fuera de su contexto | Consultar ficha o panel de dominio. Verificar que solo el uso directo ejecuta la actividad |
| Consulta | Búsqueda perdida durante la carga y resultados truncados | Escribir antes de terminar el índice, abrir la entrada 41 y repetir sin permiso |
| Midi-QOL | El filtro de barreras requería un array | Simular objetivos en Set con y sin marcador |
| dnd5e | Una salvación en formato de texto se reducía a su primera letra | Comparar texto, lista y conjunto y verificar delegación con Midi activo |
| Efectos | Un grupo vencido sin tiempo restante podía seguir activo | Probar expiración local y delegación en DAE y Times Up |
| Diagnóstico | Omitidos contados como aprobados y limpieza por nombre | Separar estados y limitar la limpieza a actores temporales de la prueba |

Se compararon las claves de los dos idiomas. Las pruebas del panel cubren las pestañas de combate, cuerpo, invocación, herramientas y GM, además de reglas opcionales. La automatización no comprueba el diseño visual de cada ventana ni todos los flujos de una partida.

## Validación pendiente en una copia del mundo

1. Con GM y dos jugadores, probar doble clic, reconexión y uso simultáneo de EM. Revisar ficha, chat e historial.
2. Repetir una salvación, una reacción y una protección de dominio con dnd5e solo y con las versiones de Midi-QOL y DAE instaladas en la mesa. Comprobar los PG, el gasto y la caducidad una vez.
3. Abrir y cerrar paneles en ventana estrecha y ultrawide, usar teclado, probar tablas y revisar efectos visuales, barras y dados con los módulos opcionales de la campaña.
4. Registrar versiones, omisiones, errores de consola y resultados por cliente. La compatibilidad de terceros queda pendiente mientras falte esta evidencia.
