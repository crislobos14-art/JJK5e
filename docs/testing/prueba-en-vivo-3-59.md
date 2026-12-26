# Prueba en vivo de 3.59.0

Nada de esto se ha probado en un Foundry real. Se ha comprobado en el emulador, con Midi-QOL y con dnd5e solo, como DJ y como jugador.

Usa un mundo de pruebas, no el de la campaña. Pulsa antes **Actualizar automatizaciones** en cada personaje.

## Objetos en el mapa

| Qué | Pasos | Debe pasar |
|---|---|---|
| Soul Bound Treasure | Con Regalia de nivel 11, haz flotar la Regalia y elige un sitio a 5 pies. | Aparece una ficha con CA 12 + modificador de EM + competencia y los PG de su reserva. |
| Golpe a distancia | Marca un enemigo a 60 pies y usa «Attack from the hovering Regalia». | Pide un sitio junto al enemigo, la ficha se mueve y el ataque sale desde ahí, sin aviso de alcance de Midi-QOL. |
| Romperla | El DJ ataca la ficha hasta 0. | La ficha desaparece, el efecto termina y la reserva queda a 0. |
| Aether | Coloca el cubo, haz entrar a un enemigo y que otro lo golpee cuerpo a cuerpo. | Cada uno recibe 20d4 una vez por turno. La ficha del cubo pierde PG. |
| Mover y dividir | Usa «move» sobre un enemigo, luego «split» y «Jump». | Salvación de Destreza; dos cubos de 10d4; apareces junto al otro. El área se mueve con la ficha. |
| Wall of Flesh | Con humanos en la reserva, levanta el muro con dos. | Se gastan esos dos y el muro tiene 5 × su VD combinado en PG. |
| Human Weapon | Da forma de arma a un humano de VD 5 o más. | El arma aparece en la ficha con su bonificador. |
| Cursed Projectiles | Dispara uno y falla. Usa la acción adicional. | El proyectil queda junto al objetivo como una ficha pequeña; la acción adicional ataca con él. |
| Cursed Rope | Apresa a alguien y ataca la ficha de la cuerda. | Al llegar a 0 la criatura queda libre y la cuerda, con cantidad 0. |
| Impasto Canvas | Coloca la salida, muévela y haz que la pise una criatura dentro de la pintura. | Pierde el efecto «Inside a painting». |

## Reacciones y combate

| Qué | Pasos | Debe pasar |
|---|---|---|
| Supernova | Condensa dos orbes colocando sus áreas. Acerca a un enemigo a 10 pies. | Pagas 10 EM y 10 PG al crearlos. Sale una tarjeta; al pulsarla explotan sin más coste y gastan la reacción. |
| Orbes olvidados | Deja pasar un minuto. | Explotan solos y las áreas desaparecen. |
| Swift Escape | Recibe daño con un shikigami en el mapa y usa la reacción. | Eliges sitio y el shikigami aparece a tu lado. |
| Montura | Marca la montura, usa Mount up y ataca a la montura. | El jinete recibe una tarjeta; al usarla la montura recupera los PG y se compara la tirada con la CA del jinete. |
| Sunder | Activa «Additional Actions» y rompe un arma. | El objetivo recibe la tarjeta de ataque de oportunidad y el DJ, la ventana de dureza y PG. |
| Backup | Prepara un cadáver y deja morir al personaje. | Sale la tarjeta y despierta en el sitio del cadáver, sin equipo puesto. |

## Lo que solo se ve en Foundry

- elegir un sitio con el ratón, y cancelar con Escape o con el botón derecho;
- las fichas de medio cuadro (proyectil y cuerda);
- el muro de varias casillas, en horizontal y en vertical;
- dos DJ conectados, y un jugador sin permisos sobre las fichas de objetos;
- escenas hexagonales, sin cuadrícula y con varios niveles;
- «Deshacer» después de crear un objeto.
