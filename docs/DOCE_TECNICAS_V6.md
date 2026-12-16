# Las doce técnicas más difíciles de adaptar · JJK 5e V.6 (2.80.0)

## Selección

Elegidas por complejidad de adaptación. Los criterios son: automatización parcial, recursos o estados propios, invocaciones y número de actividades. También cuentan las reglas especiales que el módulo resuelve con código.

Ten Shadows, Idle Transfiguration, Mythical Beast Amber, Limitless, Shadow Killer, Faceless God, Dark and Light, Antigravity System, Vengeful Spirit Manipulation, Black Box, Blazing Courage y Auspicious Beast Summon.

## Método

Cada rasgo, actividad y efecto se comparó con el texto de la técnica en el compendio. Se revisaron:

- Coste base y escalado (`ceCosts`, `ceSteps`, `consumption.scaling.max`).
- Dados por nivel y por EM.
- Salvación, CD, mitad o nada al salvar.
- Alcance, área y duración.
- Estados aplicados y su expiración (DAE o el propio módulo).
- Invocaciones y sus perfiles.
- El código que resuelve las reglas especiales: multiplicadores de Shadow Strike, etapas de corrupción mental, refuerzos de Dark Cube, expiración de Reiki y Light Ridge, quemaduras de Conflagration y otros.

En dnd5e, `@scaling` vale el aumento más 1, y `consumption.scaling.max` es el valor de escalado más alto (1 equivale al coste base). Las fórmulas se evaluaron con esa regla.

## Resultado

| Técnica | Estado | Corrección |
|---|---|---|
| Limitless | Correcta | — |
| Ten Shadows | Corregida | Summon Dispelling dejaba de incapacitar la invocación al final del turno actual. Ahora dura hasta el final del siguiente turno de quien la lanza, con expiración propia del módulo. |
| Idle Transfiguration | Correcta | — |
| Mythical Beast Amber | Corregida | Lightning Armor (etapas 3 a 5) usaba el mayor modificador entre SAB y CAR. Ahora usa el modificador de la característica de EM elegida (`@jjk.cemod`). |
| Shadow Killer | Correcta | — |
| Faceless God | Corregida | Face of Wisdom duraba 120 segundos sin rondas. Ahora dura también 20 rondas en combate. |
| Dark and Light | Corregida | Laser Light Techniques permitía una EM adicional menos que el modificador. Ahora permite hasta el modificador, desde el nivel 6. |
| Antigravity System | Corregida | Lasting Field tenía el mismo error, desde el nivel 11. |
| Vengeful Spirit Manipulation | Correcta | — |
| Black Box | Correcta | — |
| Blazing Courage | Correcta | — |
| Auspicious Beast Summon | Correcta | — |

Pruebas: `tests/hardest-twelve.test.mjs`.

## Fuera del alcance, anotado

Fuera de las doce técnicas, otras actividades con «EM adicional hasta el modificador» (Missile Fist · Devastating Barrage, entre otras) pueden tener el mismo error de uno en el límite. Quedan para una revisión propia.

## Comprobación en mesa (pendiente en Foundry)

| Técnica | Procedimiento | Resultado esperado |
|---|---|---|
| Light Manipulation | En combate, usar Summon Dispelling en tu turno. El invocador falla por menos de 5. | La invocación sigue incapacitada y sin movimiento durante su turno y durante tu siguiente turno. El efecto desaparece al terminar tu siguiente turno. |
| Light Techniques | Con nivel 6 y modificador +4, usar Rain of Light. | El selector de escalado llega a 5 (3 EM base + 4 adicionales). |
| Antigravity | Con nivel 11, Boosted System y modificador +4, lanzar Antigravity. | El selector llega a 5 (3 EM + 4). El radio llega a 50 pies y dura 5 rondas. |
| Mythical Beast Amber Release | Elegir Sabiduría como característica de EM teniendo más Carisma. Llegar a la etapa 3. | La reducción de daño es el modificador de Sabiduría. |
| Face of Wisdom | Activar en combate y avanzar 20 rondas. | El efecto termina tras 20 rondas. |
