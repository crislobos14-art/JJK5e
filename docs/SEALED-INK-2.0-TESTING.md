# Sealed Ink 2.0: pruebas

## Automáticas (CI `static-and-rules`)
| Prueba | Qué cubre |
|---|---|
| `tests/sealed-ink-2.test.mjs` | Preferencias y restablecimiento, contraste de tokens, orden de hojas en el manifiesto, chips de estado, motivos de bloqueo (cada comprobación del motor tiene icono y texto en/es), orden de filas, recientes, medidor de barrera, tipo de tarjeta de chat, vista previa sin efectos |
| `tests/sealed-ink-2-audit.test.mjs` | Auditoría y observador de tablas al cambiar la raíz |
| `tools/check-spellbook-dom.mjs` (jsdom) | Libro en el DOM: orden, ajuste guardado, motivo "energy", solo disponibles, limpiar, tarjetas, estrella, vista previa sin usar ni gastar EM, grupo de recientes |
| `tests/sealed-ink-sheet.test.mjs` | Registro de la ficha y franja de estado |
| `node tools/audit-sealed-ink.mjs --check` | Ámbito, acciones, ciclo de vida, contraste |

Resultado local antes del último envío: 1467 pruebas pasan, 2 omitidas, 0 fallan. eslint sin avisos.

## Capturas estáticas
Playwright con Chrome sobre un HTML de prueba con las hojas reales: lista y tarjetas a 760 px, lista a 360 px, y 360 px con contraste alto y densidad compacta. Sin recortes ni solapes tras las correcciones.

## Pendiente en Foundry en vivo (no realizado)
- [ ] Ficha de PJ y PNJ con Sealed Ink y con la ficha nativa restaurada.
- [ ] Libro: usar, bloquear por energía, recientes tras recargar, favoritos entre sesiones.
- [ ] Vista previa con objetivos seleccionados.
- [ ] Preferencias de densidad, texto y contraste en 1280×720, 1920×1080 y 2560×1440.
- [ ] HUD de dominio con lector de pantalla (medidor `role="meter"`).
- [ ] Convivencia con Midi-QOL, Tidy no aplica, BG3 HUD, Carousel y Monk's TokenBar.
