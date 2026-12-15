# Sealed Ink 2.0: diseño

## Tokens
Archivo `styles/sealed-ink-tokens.css`, cargado antes que cualquier otra hoja del módulo.

| Grupo | Tokens |
|---|---|
| Superficies | `--jjk-si-bg`, `-surface`, `-raised`, `-sunken`, `-border`, `-border-strong` |
| Texto | `--jjk-si-text`, `-text-muted` |
| Significado | `-ce` (energía), `-rct` (técnica inversa), `-danger`, `-domain`, `-grade`, `-success`, `-warning`, `-seal`, más variantes `-soft` |
| Tipo | `--jjk-si-fs-title`, `-fs-heading`, `-fs-body`, `-fs-aux`, escalados por `--jjk-si-text-scale` |
| Espacio | `--jjk-si-space-1` a `-4`, `--jjk-si-control-h` (30 px) |
| Movimiento | `--jjk-si-t-hover` 100 ms, `-t-tab` 150 ms, `-t-panel` 190 ms, `-t-event` 420 ms |

El color de un estado no es la única señal: cada chip, insignia y medidor lleva icono y texto.

## Variantes por atributo del `body`
| Atributo | Valores | Preferencia |
|---|---|---|
| `data-jjk-si-density` | `compact`, `spacious` | `sheetDensity` |
| `data-jjk-si-text` | `small`, `large` | `sheetTextSize` |
| `data-jjk-si-contrast` | `high` | `sheetContrast` |
| `data-jjk-si-motion` | `off` | `sheetMotion` o `prefers-reduced-motion` |
| `data-jjk-si-costs` | `false` | `sheetShowCosts` |

## Libro de técnicas
- Una sola acción rellena por fila: **Usar**. Consultar, Vista previa y la estrella van con borde.
- Las filas bloqueadas no bajan la opacidad. El título pasa a texto secundario y la insignia dice el motivo exacto (energía, acción usada, dominio, invocación…), tomado del mismo orden de comprobaciones que el motor.
- Tarjetas: 3, 2 o 1 por fila según el ancho del contenedor (consultas de contenedor a 760 y 480 px).
- Recientes: hasta 6 por actor, guardados en el cliente. Solo cuenta un uso que llegó a ejecutarse.

## Contraste comprobado
`tools/audit-sealed-ink.mjs --check` calcula los pares de texto sobre superficie y falla por debajo de 4.5:1 (texto) o 3:1 (bordes de control). Resultado actual: todos los pares cumplen.
