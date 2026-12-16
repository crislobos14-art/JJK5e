# Sealed Ink 2.0: auditoría

Herramienta: `node tools/audit-sealed-ink.mjs [--detail] [--check]`. Con `--check` sale con código 1 si hay selectores sin ámbito, acciones sin manejador, observadores sin cierre o contraste insuficiente. CI la ejecuta en cada cambio.

## Resultado actual
| Hoja | Reglas | Selectores repetidos | Sin ámbito | Colores fijos |
|---|---|---|---|---|
| sealed-ink-tokens.css | 8 | 0 | 0 | 4 |
| sealed-ink.css | 465 | 14 | 0 | 108 |
| sealed-ink-2.css | 71 | 0 | 0 | 0 |
| jjk5e.css | 651 | 12 | 0 | 207 |
| jjk-identity.css | 30 | 1 | 0 | 4 |
| jjk-fx.css | 102 | 0 | 0 | 44 |

- `data-action`: 79 en total, 0 sin manejador.
- Ciclo de vida: 0 observadores, temporizadores u oyentes globales sin cierre. Los que duran toda la sesión llevan el marcador `@app-lifetime`.

## Corregido
| Problema | Corrección |
|---|---|
| El observador de tablas seguía la raíz antigua tras un nuevo renderizado y no se desconectaba al cerrar | Sigue `app._jjkInkRoot`, cambia a la raíz nueva y se desconecta al cerrar la ventana |
| 49 definiciones de la paleta repetidas en 5 bloques de `sealed-ink.css` | Apuntan a los tokens |
| La clave de favoritos fallaba sin `game.world` | Valores por defecto `world` y `user` |
| El panel del libro no se redibujaba tras un uso | Los recientes forman parte de su firma |

## Revisión de interfaz (`tools/ui-qa`)
| Problema | Corrección |
|---|---|
| Una primera columna larga en una tabla de diario no se partía (`white-space: nowrap` en toda primera columna) | Solo las columnas de tiradas quedan en una línea; las de clave corta van en negrita (`jjk-ink-keyed`) |
| Filas de tarjeta 3 px más anchas que la tabla | `box-sizing: border-box` en las filas |
| Botones de acción desalineados entre filas del espacio JJK | Columnas fijas; Usar en su propia columna |
| «Abrir controles JJK» repetido junto al engranaje del medidor | Se omite cuando el engranaje existe |
| Casilla de cantidad de EM sobre el botón Gastar | Ancho con borde incluido |
| Objetivos de 16–22 px | Mínimo de 24 px |
| Tipos de objeto en inglés y abreviatura CE en textos en español | `TYPES.Item.*` de Foundry y EM en `lang/es.json` |

## Revisión 2.81.2 (iconos, botones y rendimiento)
| Problema | Corrección |
|---|---|
| 32 efectos, 10 tablas y 1 actor con icono genérico de Foundry | Icono del objeto o sello nuevo; prueba `icon-coverage` |
| Insignia de grado sin icono entre chips con icono (40 avisos de `missing-icon`) | Icono `fa-award` |
| Pestañas del panel y resúmenes de RCT, Reversals y almacenamiento sin icono | Iconos Font Awesome |
| Esquinas de redimensionado sobre el botón de cerrar | Esquinas superiores de 7 px y cabecera por encima |
| Confirmar dote seguía activo durante la aplicación | Se desactiva hasta que dnd5e responde |
| Cabecera fija de la tabla del DJ que no quedaba fija | El contenedor desplaza en ambos ejes con altura máxima |
| Fuente «Big Shoulders» no declarada | `--jjk-si-font-display` |
| Índice de Consulta y nombres de clase de dnd5e recalculados en cada dibujo | Caché; se vacía al editar un compendio |
| Observador de la pestaña de conjuros vivo tras cerrar la ficha | Se libera en `close()` |

Descartados: `refresh()` recorre todo el documento solo al cambiar un ajuste visual, y `watchFoundryUI` ya agrupa los cambios por fotograma.

## Pendiente
- Los 27 selectores repetidos son sobrescrituras posteriores intencionadas; no se fusionan para no cambiar la cascada sin prueba en vivo.
- Los colores fijos de `jjk5e.css` y `jjk-fx.css` siguen sin token (efectos y paneles anteriores a Sealed Ink).
