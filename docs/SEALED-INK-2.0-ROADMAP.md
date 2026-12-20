# Sealed Ink 2.0: hoja de ruta

Rama `feature/sealed-ink-2-0`, versión 2.79.0. PR de borrador #244 contra `main`.
Base: 2.78.1 (a77f9d1). Se conservan las optimizaciones de 2.78.1: actualización por fotograma de la ficha, barras sin cambios en el rastreador y panel de dominio sin recorridos globales.

Estado: **hecho** = código, pruebas automáticas y CI; **parcial** = parte entregada y el resto pendiente; **pendiente** = sin empezar. Ninguna fase está comprobada todavía en un mundo de Foundry en vivo (ver `SEALED-INK-2.0-TESTING.md`).

| Fase | Contenido | Estado | Dónde |
|---|---|---|---|
| 1 | Auditoría estática de CSS, acciones y ciclo de vida | hecho | `tools/audit-sealed-ink.mjs`, `SEALED-INK-2.0-AUDIT.md` |
| 2 | Tokens de diseño (`--jjk-si-*`) y variantes por atributo | hecho en `sealed-ink.css`; parcial en `jjk5e.css` | `styles/sealed-ink-tokens.css` |
| 3 | Ficha compacta: franja de estado, densidad, tamaño de texto, contraste | hecho | `scripts/sealed-ink-status.mjs`, `scripts/sealed-ink-prefs.mjs` |
| 4 | Libro de técnicas 2.0: orden, lista o tarjetas, solo disponibles, recientes, favoritos, motivo de bloqueo, vista previa | hecho | `scripts/sealed-ink-spellbook2.mjs`, `scripts/sealed-ink-workspace.mjs` |
| 5 | Paneles propios por técnica | hecho en 2.86–2.94: tabla de las 81 técnicas en el panel JJK y en ventana, guía rápida y revisión de tamaños en CI | `scripts/jjk-technique-panels.mjs`, `scripts/jjk-technique-trackers.mjs`, `tools/ui-qa` |
| 6 | Vista previa en combate | parcial: vista previa en el libro y en la guía de combate (2.89, escalado y coste); no en el rastreador | `previewLines`, `scripts/jjk-technique-preview.mjs` |
| 7 | Tablas y progresión | parcial: cabecera fija, cifras tabulares y observador corregido | `sealed-ink-2.css`, `inkTables` |
| 8 | Panel del DJ 2.0 y HUD de dominio | parcial: medidor de barrera accesible | `barrierMeter` |
| 9 | Tarjetas de chat | hecho: acento por tipo de tarjeta | `chatKind` |
| 10 | Preferencias visuales locales y restablecimiento | hecho | `sealed-ink-prefs.mjs` |
| 11 | Animaciones | parcial: entrada de filas y transiciones; movimiento reducido respetado | `sealed-ink-2.css` |
| 12 | Rendimiento, compatibilidad, accesibilidad, i18n y pruebas | parcial: banco en Node, revisión en Chrome de 102 casos, pruebas, CI; falta medición en vivo | `tools/bench-sealed-ink.mjs`, `tools/ui-qa` |

## Reglas fijas
- Claves conservadas: `sheetDesign`, `sheetDesign_<categoría>`, `sheetMotion`. Las preferencias nuevas son de cliente.
- La ficha nativa de dnd5e se puede restaurar desde los ajustes.
- El restablecimiento visual no borra favoritos ni recientes.
- La vista previa es de solo lectura: no usa la actividad, no reserva ni gasta EM.
- La publicación de la release queda pendiente de la aprobación del propietario.

## Siguiente trabajo
1. Fase 5: paneles por técnica sobre la lista de recursos existente (sin datos nuevos en los actores).
2. Fase 6: llevar `previewLines` al panel de interacción de combate.
3. Pasar los colores fijos de `jjk5e.css` (207) y `jjk-fx.css` (44) a tokens.
4. Prueba en vivo con la lista de `SEALED-INK-2.0-TESTING.md`.
