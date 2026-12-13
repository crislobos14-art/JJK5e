# JJK5e 2.69.1 · Pruebas de mesa

La actualización parte de 2.69.0. El DJ debe abrir el mundo con las automatizaciones actualizadas. Si una ficha vinculada aún muestra las actividades anteriores, ejecutar la actualización de automatizaciones y comprobar que el objeto conserva su origen de compendio.

## Jugadores

- **Ally Alteration**. Durante el descanso, marca un aliado con T y abre cualquiera de las seis variantes. Selecciona las opciones en el mismo diálogo y confirma. Si el aliado pertenece a otro jugador conectado, ese jugador recibe la petición. Al volver a aplicar el efecto, revisa todas las opciones que quieres conservar.
- **Vengeful**. La regla de mesa da ventaja en el siguiente ataque. La tarjeta de uso indica el beneficio activo. Cancela el diálogo de ataque y comprueba que la siguiente tirada aún tiene ventaja. Una vez resuelta, incluso al fallar, el siguiente ataque vuelve a la normalidad.
- **Estratega**. Las diez actividades de Creatividad usan las técnicas que posee la ficha. Selecciona primero las modificaciones aprendidas. Para las que afectan a salvaciones, marca a los afectados antes del lanzamiento. Duplicada requiere dos objetivos distintos. Prepara Potenciada o Certera antes de tirar y confirma la repetición al ver el resultado. Una segunda pulsación desactiva la preparación. Signature Move se elige a nivel 20 y el DJ puede cambiar la selección.
- **Reserva**. Al repartir, el diálogo muestra los puntos por característica. Prueba dos veces la misma distribución y compara las puntuaciones y la CA. Para recuperar el desglose de una criatura antigua se necesita acceso al original. Si falta, se conserva la reserva guardada.

## DJ

En los ajustes de JJK5e abre **Tokio · Calendario japonés**. La primera configuración ajusta el reloj al 3 de abril de 2027. La reparación de un calendario de campaña ya iniciado mantiene el reloj y recupera las notas privadas que falten. Comprueba en Calendaria los días 3 de febrero y 3 de abril. Repite la operación y verifica que no se dupliquen.

## Validación pendiente en Foundry

Probar con un DJ y un jugador en Foundry 14, D&D 5e 6.1.2 y Calendaria 1.1.3. Comprobar la aceptación por el propietario del aliado, la percepción y el movimiento con el efecto activo, la aplicación de salvaciones y repeticiones con libWrapper y Midi-QOL, el coste único de energía y la persistencia del calendario tras recargar. La respiración acuática se indica en el efecto y no simula el entorno de la escena.

## Decisiones de implementación

La compilación de compendios, la auditoría y la importación JSON usan la misma función `tableActivities`. Para actualizar las fichas vinculadas, cada cambio de estas actividades debe incrementar su revisión derivada. El coste de Creatividad se liquida con el uso de la técnica elegida o al aceptar la repetición. El calendario se configura por acción del DJ.
