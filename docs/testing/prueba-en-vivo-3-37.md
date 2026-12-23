# Prueba en vivo · 3.37

Solo se probó con el emulador y leyendo el código de los módulos. En Foundry real falta comprobar:

1. **Hexágonos:** en una escena hexagonal empuja a una criatura con Reversal Red. Cae en el centro de un hexágono.
2. **Tamaño:** empuja a un token de 3×3 contra una pared y contra una puerta cerrada. Se detiene por el borde. Con la puerta abierta, pasa.
3. **Altura y niveles:** coloca un token volando a 40 ft en la trayectoria. No detiene el empuje. Repite con otro en una planta distinta de la misma escena.
4. **Línea:** empuja a dos criaturas en fila. Las dos recorren la distancia completa.
5. **Turno completo:** deja que te empujen en tu turno y usa después una técnica de turno completo.
6. **Monk's Active Tile Triggers:** pon una trampa junto a una barrera. Intenta cruzar con un jugador sin acceso: la trampa se activa una vez como máximo y el token vuelve.
7. **Multilevel Tokens** (su última versión declara Foundry 12): empuja la copia de un token en otra planta.
8. **Point of Interest Teleporter** (declara Foundry 10): usa un punto con un dominio abierto. El dominio de la escena anterior no te sigue.
9. **Beneos, Vision 5e, Sequencer y Token Magic FX:** empuja a un token con visión especial, filtro y efecto persistente. Todo se mueve con él.
