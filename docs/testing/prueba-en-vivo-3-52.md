# Prueba en vivo · 3.52

Comprobado sin Foundry: emulador, pruebas de Node y Chrome con las plantillas reales de dnd5e. Falta probar en una mesa real.

| Qué | Pasos | Debe pasar |
|---|---|---|
| Deshacer un ataque | Con Midi-QOL, usa una técnica con daño y efecto. Pulsa ↶ en su tarjeta. | La ventana marca EM, PG y efecto. Al aceptar, vuelven y la tarjeta queda atenuada. |
| Sin Midi-QOL | Usa la técnica, tira daño y aplícalo desde la tarjeta. Deshaz. | Los PG aparecen marcados. |
| Daño posterior | Después de la técnica, quita 10 PG a mano. Deshaz la técnica. | Esos 10 PG siguen perdidos. |
| Jugador | Un jugador pulsa ↶ en su tarjeta. | El DJ recibe una tarjeta con "Revisar y deshacer". |
| Dominio | Abre un dominio y deshaz. | Se cierra, devuelve la EM y no hay Technique Burnout. |
| Invocación | Invoca y deshaz. | La ficha se va y vuelve la EM. |
| Acción en combate | Usa una técnica de acción en tu turno y deshaz. | Puedes volver a usar tu acción. |
| Recarga | Usa una técnica, recarga como DJ y deshaz. | Sigue disponible. |
| Ficha | Abre un PJ a 800 y a 600 píxeles de ancho. | La tarjeta JJK es corta y se ven los favoritos. |
| Personaje sin clase | Abre un PJ nuevo. | "Personaje y nivel" está desplegado, con Crear personaje destacado. |
| Módulo entero | Recarga y abre panel, HUD de dominio, votos, mesa del DJ y gestores. | Ningún error en la consola (F12). |

## 3.52.1

| Qué | Pasos | Debe pasar |
|---|---|---|
| Vista compacta | En los ajustes, elige la vista de tablas "Compacta". Abre el panel JJK y estrecha la ventana al mínimo. | La tabla se desplaza dentro de su marco. Nada sale de la ventana. |
| Vista automática | Vuelve a "Automática". Estrecha y ensancha un diario con tablas. | Pasa a tarjetas y vuelve a ser tabla. |
| Historial de EM | Abre el monitor de combate y pulsa "Historial de EM". | La ventana tiene el estilo del módulo y cambia de tamaño. |
| Get Crushed | Úsalo, aplica el daño y deshaz. | Vuelven los PG máximos y los actuales. |
| Dos concentraciones | Usa dos veces seguidas una técnica con concentración. Deshaz la primera. | La concentración de la segunda sigue. |

## 3.52.2

| Qué | Pasos | Debe pasar |
|---|---|---|
| Juicio | Abre Deadly Sentencing y haz el juicio hasta que condene con Confiscation. Deshaz el juicio. | El dominio vuelve con sus PG de barrera, su zona y su marcador. Se va la confiscación y no hay Technique Burnout. |
| Cierre posterior | Después de lo anterior, cierra el dominio a mano. | Deja Technique Burnout, como siempre. |
| EM temporal | Abre el dominio de Disaster Verdure y usa "Initiative 20". Deshaz ese uso. | La EM máxima y la actual vuelven a lo de antes. |
| Get Crushed dos veces | Úsalo dos veces sobre el mismo objetivo. Deshaz una. | Solo vuelven los PG máximos de ese uso. |
| Daño al alma | Golpea dos veces con daño al alma. Deshaz un golpe. | El otro golpe sigue contando. |
| Sfumato | Úsalo sobre alguien con 30 pies de velocidad y pasa sus turnos. | Pierde 5 pies por turno. Queda Restrained al llegar a 0, en el sexto. |

## 3.52.3

| Qué | Pasos | Debe pasar |
|---|---|---|
| Deshacer una apertura | Abre un dominio con zona y marcador de barrera. Deshaz ese uso. | Desaparecen el efecto, la zona, el marcador y el HUD. No hay Technique Burnout. |
| Choque | Abre dos dominios con el mismo refinamiento. Con un uso reciente, cierra uno y deshaz ese uso marcando "vuelve a abrirse". | El choque sigue como estaba y el rival no conserva los 100 puntos de refinamiento. |
| Dominio vencido | Abre un dominio 100 puntos más fuerte sobre otro. Deshaz su apertura y marca que el vencido vuelve a abrirse. | Se va el fuerte y vuelve el otro, sin Technique Burnout. |

## 3.52.4

| Qué | Pasos | Debe pasar |
|---|---|---|
| Contadores | Con Straw Doll Technique, clava un clavo y deshaz. | El contador de clavos vuelve a su valor. |
| Inspiración | Gasta la inspiración en una mentalidad y deshaz. | Vuelve la inspiración. |
| Quick Pose | Úsalo y deshaz. | Se va el turno extra y no queda letargo. |
| Una vez por turno | En combate, usa Marcado y deshaz. Úsalo otra vez en el mismo turno. | Se puede usar. |
| Eternal Peach | Come el melocotón y deshaz. | La EM máxima vuelve a su valor. |
