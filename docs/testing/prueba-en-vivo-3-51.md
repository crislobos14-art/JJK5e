# Prueba en vivo · 3.51

Comprobado sin Foundry: emulador (DJ y jugador, con y sin Midi-QOL) y suite de pruebas. Falta probar en una mesa real. Los personajes que ya existen necesitan "Actualizar automatizaciones".

Los pasos por rasgo están en `docs/testing/advanced-techniques-live.md`, sección 3.51.0. Empieza por un dominio con un jugador como dueño, el DJ conectado y tres criaturas: una dentro, una que entra y una que sale.

## 3.51.1

| Qué | Pasos | Debe pasar |
|---|---|---|
| Actualizar personajes | Abre el asistente JJK de un personaje anterior y pulsa "Actualizar automatizaciones". | Cambian también sus dominios. Al repetir, no queda nada pendiente. |
| Estado conservado | Haz lo mismo con un objeto con espíritus sellados o con un arma imbuida. | Los espíritus siguen. El arma no cambia. |
| Turno anterior | Con Decay sobre alguien, retrocede un turno y vuelve a avanzar. | Retroceder no hace daño. |
| Iniciativa | Cambia la iniciativa de quien tiene el turno. | No se cobra ni se tira nada. |
| Dominio sin DJ | Cierra un dominio sin DJ conectado. Después entra el DJ y carga la escena. | Desaparecen los efectos del dominio. |
