# Sealed Ink 2.0: pruebas

## Automáticas (CI `static-and-rules`)
| Prueba | Qué cubre |
|---|---|
| `tests/sealed-ink-2.test.mjs` | Preferencias y restablecimiento, contraste de tokens, orden de hojas en el manifiesto, chips de estado, motivos de bloqueo (cada comprobación del motor tiene icono y texto en/es), orden de filas, recientes, medidor de barrera, tipo de tarjeta de chat, vista previa sin efectos |
| `tests/sealed-ink-2-audit.test.mjs` | Auditoría y observador de tablas al cambiar la raíz |
| `tools/check-spellbook-dom.mjs` (jsdom) | Libro en el DOM: orden, ajuste guardado, motivo "energy", solo disponibles, limpiar, tarjetas, estrella, vista previa sin usar ni gastar EM, grupo de recientes |
| `tests/sealed-ink-sheet.test.mjs` | Registro de la ficha y franja de estado |
| `node tools/audit-sealed-ink.mjs --check` | Ámbito, acciones, ciclo de vida, contraste |

Resultado local antes del último envío: 1468 pruebas pasan, 2 omitidas, 0 fallan. eslint sin avisos.

## Capturas estáticas
Playwright con Chrome sobre un HTML de prueba con las hojas reales: lista y tarjetas a 760 px, lista a 360 px, y 360 px con contraste alto y densidad compacta. Sin recortes ni solapes tras las correcciones.

## Revisión de interfaz en Chrome (`tools/ui-qa`)
`node tools/ui-qa/build.mjs && node tools/ui-qa/run.mjs [--shots] [--only=sc,app]`. Necesita esbuild, Playwright y Chrome locales; no corre en CI.

El arnés de pruebas se empaqueta para el navegador y los scripts reales del módulo dibujan en el DOM de Chrome con las hojas reales. Sin estilos del núcleo de Foundry ni de dnd5e: la geometría revisada es la del módulo.

`node tools/ui-qa/resize.mjs [--view=compact] [--only=openPanel] [--system=dnd5e.css]` abre cada ventana y la cambia de tamaño diez veces sin cerrarla, de 1500×900 a 300×300 y de vuelta. Comprueba que nada quede fuera de alcance, que los botones sigan dentro y que la tabla recupere su forma. `--view` fuerza una de las cinco vistas de tabla.

| Superficie | Casos |
|---|---|
| Ficha nativa de PJ y PNJ con Sealed Ink | 4 pestañas × 420, 560, 800 y 1180 px |
| Espacio JJK de PJ (9 secciones) y PNJ (7) | 560 y 1120 / 850 px |
| Ventanas y diálogos del módulo | 21 métodos de la API, más el panel en 4 pestañas |
| Tarjetas de chat | 300 y 420 px |
| Tablas de diarios y descripciones de técnicas (101) | 380 y 640 px |
| Preferencias de densidad, texto y contraste | 4 combinaciones |
| Inglés | 5 casos |

Comprobaciones: desbordes sin desplazamiento ni elipsis, elementos fuera de la ventana, solapes entre controles, texto de botón recortado, contenido descentrado, objetivos de menos de 24 px, botones sin nombre o repetidos en la misma fila, tablas más anchas que su contenedor o sin cabecera, y una pulsación de cada botón visible (hasta 80 por caso) sin errores ni avisos en consola.

Resultado: 102 casos, 0 hallazgos, 0 errores. Quedan fuera cuatro ventanas que necesitan datos de compendio, una invocación de Insect Storage o el AdvancementManager de dnd5e (`chooseTechnique`, `configureMaximumOutput`, `openInsectStorage`, `levelUp`): se paran en su propia comprobación.

## Pendiente en Foundry en vivo (no realizado)
- [ ] Ficha de PJ y PNJ con Sealed Ink y con la ficha nativa restaurada.
- [ ] Libro: usar, bloquear por energía, recientes tras recargar, favoritos entre sesiones.
- [ ] Vista previa con objetivos seleccionados.
- [ ] Preferencias de densidad, texto y contraste en 1280×720, 1920×1080 y 2560×1440.
- [ ] HUD de dominio con lector de pantalla (medidor `role="meter"`).
- [ ] Convivencia con Midi-QOL, Tidy no aplica, BG3 HUD, Carousel y Monk's TokenBar.
