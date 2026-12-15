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

## Pendiente
- Los 27 selectores repetidos son sobrescrituras posteriores intencionadas; no se fusionan para no cambiar la cascada sin prueba en vivo.
- Los colores fijos de `jjk5e.css` y `jjk-fx.css` siguen sin token (efectos y paneles anteriores a Sealed Ink).
