# Sealed Ink 2.0: rendimiento

## Método
`node tools/bench-sealed-ink.mjs [otraCopiaDelRepo]` mide en Node el código puro que corre en cada renderizado. Actor de prueba: nivel 20, 80 técnicas del compendio, 195 actividades. 30 repeticiones (200 en las funciones pequeñas) tras un calentamiento. Mediana y percentil 90.

No mide maquetación, pintado, FPS ni memoria en Foundry. Eso requiere un cliente en vivo.

## Resultados (Node v22, 2 núcleos, 15-12-2026)
| Medida | 2.79.0 mediana / p90 (ms) | 2.78.1 mediana / p90 (ms) |
|---|---|---|
| combatRows (195 actividades) | 8.2 / 10.1 | 8.3–9.7 / 11.7 |
| techniqueShortcuts | 7.3–7.6 / 7.7 | 7.5–7.7 / 8.3 |
| statusChips | 0.012 / 0.016 | no existe |
| sortRows nivel / nombre / coste / personalizado | 0.02 / 0.02 / 0.06 / 0.08 | no existe |

Tres ejecuciones alternas dieron diferencias dentro del ruido de la máquina (una ejecución de cada versión subió a 9–12 ms). No hay regresión medible en las partes puras.

## Decisiones
- La vista previa se construye al abrirla y se rehace en cada apertura; no se calcula para todas las filas.
- Reordenar solo ocurre al cambiar el orden o en el primer dibujo; filtrar no mueve nodos.
- Las preferencias visuales son atributos del `body`: cambiarlas no vuelve a renderizar las fichas.
