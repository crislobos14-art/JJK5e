# Prueba en vivo 2.29.0

Rama `fix/transfiguracion-dominios-estado-en-mesa`. Hace falta un DJ y un jugador conectados. Anotad en el PR la versión de Foundry, dnd5e, Sequencer y Midi-QOL (si está activo), el commit probado y, en cada fallo, los pasos exactos.

## 1. Idle Transfiguration

1. El jugador tiene un personaje con *Transfiguration*. El DJ pone un PNJ humanoide con pocos PG.
2. El jugador usa la tirada de salvación de Transfiguration o el toque de alma, y el DJ aplica el daño necrótico hasta 0 PG.
3. Comprobad lo siguiente:
   - aparece la tarjeta «se convierte en Criatura Transfigurada»;
   - existe la carpeta *JJK: Transfigured* con la copia (tipo no muerto, Int, Sab y Car a 4, CA 10 + Des, golpe 1d6);
   - el jugador es propietario de la copia.
4. Abrid la reserva desde la ficha (botón `n/máximo`) y desde la tarjeta. Probad *Abrir ficha*, *Sacar al mapa*, *Guardar* y *Liberar*.
5. Repetid con estos casos. Ninguno debe crear una copia:
   - daño de fuego u otra técnica;
   - un PNJ de tipo Constructo;
   - aplicar dos veces el mismo daño (clic duplicado en la tarjeta);
   - la reserva llena (nivel × mod. de EM).
6. Con Midi-QOL activo, repetid el paso 2 y comprobad que solo sale una copia.
7. Usad Body Repel con una sola criatura (debe avisar) y con dos o más (debe abrir la reserva para liberar las fusionadas).

## 2. Dominios

1. Abrid un dominio junto al borde del mapa. La Región no debe verse fuera de la capa de Regiones. Con Sequencer debe verse el suelo animado bajo las fichas, y debe poder hacerse clic en las fichas.
2. Un segundo lanzador defiende con su dominio (reacción). Debe verse el choque en el punto medio y una grieta hasta resolverlo.
3. Resolved el choque por refinamiento y cerrad el dominio. El suelo, la grieta y el fondo deben desaparecer.
4. Cambiad el alcance (encoger el dominio). El suelo debe ajustarse al nuevo tamaño.
5. Cambiad de escena y volved. No deben quedar capas sueltas.
6. Cambiad *Área del dominio en el mapa* a «Visible para todos» y comprobad que los dominios abiertos se actualizan.

## 3. PG a 0

1. PNJ normal a 0 PG fuera de combate: estado Muerto con icono grande. En combate: además queda derrotado.
2. PNJ importante (casilla *Importante* en la ficha): queda inconsciente y hace tiradas de muerte.
3. Personaje: queda inconsciente. Con tres fallos de salvación de muerte, pasa a muerto. Al curarlo se quita el estado.
4. Escribid `-2` en los PG del token o de la ficha. dnd5e lo toma como «restar 2». El valor nunca debe quedar por debajo de 0.
5. Si se reproduce el «−2 PG» original, anotad cómo se aplicó el daño (tarjeta, Midi, barra del token o macro).
