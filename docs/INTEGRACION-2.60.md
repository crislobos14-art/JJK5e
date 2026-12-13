# Pruebas de integración de 2.60 y migración a 3.0

Estado pendiente. No se han ejecutado estas pruebas en un mundo de Foundry. Un resultado de Node o un módulo activo no acredita compatibilidad.

## Preparación

1. Detener el mundo y hacer un respaldo de la carpeta del mundo, las versiones de sistema y módulos y sus configuraciones. Probar la restauración en una instancia separada. No ejecutar sobre una campaña en uso.
2. Usar el código de la rama de pruebas con los packs de la misma base. Registrar versiones exactas y abrir sesiones separadas de un GM activo y dos jugadores con permisos sobre los actores de prueba.
3. Ejecutar las pruebas desde las herramientas de GM o desde la consola del GM con `await game.modules.get("jjk5e").api.selfTest()`. Guardar el informe privado sin datos personales. Verificar las omisiones y repetir los casos aplicables con Quench.
4. Recargar los tres clientes entre perfiles. Mantener las dependencias de cada módulo. Si un perfil no se puede iniciar, registrar el bloqueo.

| Perfil | Validación | Estado |
|---|---|---|
| dnd5e y JJK5e | Daño con PG temporales y resistencia, curación hasta máximo, cancelación de EM | Pendiente |
| DAE y dependencias | Añadir y retirar un efecto, comprobar la característica tras reconectar y volver a subir de nivel | Pendiente |
| Midi-QOL con sus dependencias | Repetir el mismo golpe y la misma salvación. Un solo gasto, una tarjeta de resultado y un solo cambio de PG | Pendiente |
| Configuración de la mesa | Reacción simultánea, clon compartido y recuperación según ROADMAP-3.0.md, dominio con protección, invocación copiada y cambio de escena | Pendiente |
| Interfaz | Probar a 1024×768 y 3440×1440. Abrir y cerrar 20 veces, usar teclado, cancelar el editor, exportar e importar una copia y comprobar el original | Pendiente |

Registrar por caso versiones, pasos, saldo y estado inicial, resultado esperado y observado en cada cliente, errores de consola, omisiones y enlace a evidencia anonimizada. Un fallo de preparación invalida el caso. No promover la versión con discrepancias sin investigar.

## Migración y recuperación de 3.0

- Restaurar por separado copias de 2.50.3 y de la futura 2.60 estable. Inventariar identificadores, propietarios, niveles, reservas, efectos, técnicas originales, reversals, vínculos entre invocaciones y dominios.
- Ejecutar la migración candidata dos veces en cada copia. Comparar ambas salidas y el inventario. Rechazar pérdidas, duplicados, nuevas deudas, cambios de permisos o referencias rotas. Comprobar la ficha nativa y Sealed Ink con los dos jugadores.
- Detener la copia, restaurar mundo y versiones originales y verificar los mismos valores. Conservar las copias hasta validar la reversión y las notas para GM y jugadores.
