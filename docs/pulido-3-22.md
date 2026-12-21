# JJK5e 3.22.0 · Pulido y estabilidad

Informe de la actualización pedida como «Definitive Polish & Stability Update». Sigue el orden de entrega del encargo. Distingue lo comprobado de lo que solo se puede comprobar en un mundo de Foundry.

## 1. Auditoría inicial y problemas encontrados

Punto de partida: `main` en 3.21.0 (PR #303 de Codex, ya fusionado), sin PR abiertos. Issues abiertos de alcance propio, sin tocar: #212, #176, #174, #172, #169, #98, #23 y #19.

El encargo pide muchos sistemas que ya existen y funcionan. No se reconstruyeron:

| Pide el encargo | Ya existe en el módulo |
|---|---|
| Motor de combate y transacciones de EM | `jjk5e-ce-engine.mjs`, `jjk-combat-ce.mjs`, cola por actor del GM y confirmación de pago (3.21) |
| Dominios, inversiones, Body, vínculos, invocaciones | `jjk5e-domain-lifecycle.mjs`, `jjk5e-body.mjs`, `jjk5e-vow-engine.mjs`, `jjk5e-summon-engine.mjs`, `jjk5e-breakthrough-engine.mjs`, `jjk5e-barrier-engine.mjs` |
| Sealed Ink | `sealed-ink*.mjs`, con su auditoría y pruebas propias (`docs/SEALED-INK-2.0-*`) |
| Previsualización antes de gastar | Selector de técnicas con aviso de coste y bloqueos (3.21), `jjk-technique-preview.mjs` |
| Centro de control del GM | Menú JJK (herramientas del GM), Revisión del actor, monitor de combate (`jjk-monitor.mjs`), diagnóstico de integraciones y EM |
| Excepción de requisitos del GM | El GM ignora los requisitos al añadir rasgos; una inversión sin requisitos queda marcada `gmGranted` |
| Pruebas dentro de Foundry | `jjk5e-selftest.mjs` con Quench, o sin él desde «Autoprueba del módulo» |
| Migraciones | Actualización de automatización por `rev` con deshacer, y migraciones por motor (vínculos, Breakthroughs, contadores) |

Problemas reales encontrados:

1. **La release no esperaba la validación completa.** `release.yml` solo repetía la sintaxis, las pruebas en Node y la auditoría de técnicas. Un commit en `main` con fallos de lint, de compendios o de interfaz podía publicarse.
2. **Nadie comprobaba el zip.** Un archivo del manifiesto que faltara en el paquete llegaba a la release.
3. **No había una matriz de automatización.** No se podía saber qué parte de cada compendio está automatizada, ni distinguirla de lo que nadie ha clasificado.
4. **No había un diagnóstico del mundo entero.** La Revisión del actor mira un actor; no había forma de revisar todos ni de exportar un informe.
5. **Hay muchos rasgos con mecánica sin clasificar:** 161 dotes, 56 rasgos de clase, 45 objetos, 20 orígenes y 16 trasfondos (ver la matriz). No se dan por automatizados.

## 2. Problemas corregidos

- La release espera a que «Validate JJK V6» termine con éxito en el mismo commit. Si falla o no termina en 40 minutos, no se publica.
- `tools/check-package.py` comprueba que el zip contenga todos los esmodules, estilos, idiomas y compendios del manifiesto, y que su `module.json` coincida con el del repositorio. Corre en cada PR y antes de publicar.

## 3. Funcionalidades nuevas o perfeccionadas

- **Matriz de automatización** (`docs/matriz-automatizacion.md`, generada por `tools/coverage-matrix.mjs`). La CI la mantiene al día.
- **Inspector de técnicas** (menú JJK → Inspector de técnicas, solo GM). Revisa todos los actores, no cambia nada y exporta el informe en JSON. Detecta:
  - costes de EM que apuntan a acciones inexistentes o no son válidos;
  - rasgos cuyo origen ya no está en el compendio;
  - versiones antiguas y duplicados;
  - efectos huérfanos;
  - técnica innata sin rasgos y rasgos de otra técnica.

  Cada hallazgo dice con qué herramienta existente se arregla.

## 4. Archivos modificados

- `.github/workflows/release.yml`, `.github/workflows/validate.yml`
- `tools/check-package.py`, `tools/coverage-matrix.mjs` (nuevos)
- `scripts/jjk-inspector.mjs` (nuevo), `scripts/jjk5e.js` (entrada del menú), `module.json`, `lang/en.json`, `lang/es.json`, `styles/jjk-fx.css`
- `tests/inspector-3-22.test.mjs` (nuevo)
- `docs/matriz-automatizacion.md`, `docs/pulido-3-22.md`, `CHANGELOG.md`, `.ai/decisiones.md`

## 5. Matriz de automatización

Ver `docs/matriz-automatizacion.md`. Resumen:

| Compendio | Automatizado + nativo | Con ayuda (parcial o asistido) | Pendiente de clasificar |
|---|---|---|---|
| Técnicas innatas | 69 % | 99 % | 0 |
| Dotes | 32 % | 42 % | 161 |
| Rasgos de clase | 44 % | 51 % | 56 |
| Equipo | 55 % | 58 % | 45 |

Las 72 técnicas de la auditoría 3.15 y las de 3.13–3.14 se contrastaron una a una con V.6, Creeps and Curses V.3.1 y CT Reversals (`docs/auditoria-tandas.md`). La RCT se auditó en 3.13 (`docs/auditoria-3-13.md`) y la estabilidad de su curación se reforzó en 3.21.

## 6. Resultados de pruebas (ejecutadas)

- `node --test tests/*.test.mjs`: 1759 pruebas, 1759 superadas, 0 omitidas (incluidas las 6 nuevas del Inspector).
- eslint 9, `validate-packs.py`, `audit-inert.py`, `audit-wiring.py`, `audit-content.mjs`, `audit-techniques.mjs --check`, `coverage-matrix.mjs --check`, `check-description-numbers.mjs`, `stamp-rev.py --check` y `test_rollback.py`: sin errores.
- Paquete: compendios construidos con `build-packs.mjs` y zip comprobado (811 archivos, 37 rutas del manifiesto, sin errores).

## 7. Rendimiento (medido en este contenedor)

| Medida | Antes (3.21.0) | Después | Nota |
|---|---|---|---|
| Pruebas en Node | 1 min 52 s | 1 min 55 s | 6 pruebas más; la diferencia está dentro de la variación entre ejecuciones |
| Tablas de las 81 técnicas (`technique-tables.mjs`) | 0,87 s | 0,76–1,04 s | Sin cambios en ese código |
| Inspector: 60 actores × 40 rasgos | — | 19 ms | Solo corre cuando el GM lo abre |

El Inspector no añade hooks ni trabajo durante la partida. Hay muchos manejadores registrados en algunos eventos (28 en `renderChatMessageHTML`, 22 en `updateCombat`). No se tocaron: medir su coste exige un mundo de Foundry, y unificarlos a ciegas sería una refactorización grande sin pruebas que la respalden.

## 8. Compatibilidad comprobada

- Comprobado: Foundry v14 y dnd5e 6.1.2 en las pruebas de Node, que reproducen sus formas de datos y el código de escalado de dnd5e, y la interfaz en Chromium.
- No comprobado aquí: un mundo real con Midi-QOL 14.7.3, DAE 14.6.12 y Quench. El módulo ya degrada sin ellos (`jjk5e-integrations.mjs`, `jjk5e-compat.mjs`), pero eso se prueba en vivo.

## 9. Limitaciones pendientes

- Clasificar los rasgos pendientes de la matriz, uno a uno contra el manual.
- Medir los hooks de chat y combate en una sesión larga real antes de unificarlos.
- Prueba en Foundry del Inspector: abrirlo como GM en un mundo con varios actores y exportar el informe.
- Las pruebas en vivo pendientes de 3.15–3.21 (ver el CHANGELOG de cada versión).
- Issues abiertos sin tocar: #212, #176, #174, #172, #169, #98 y #23.

## 10. Changelog

Ver la entrada 3.22.0 de `CHANGELOG.md`.

## 11. Pull request

Abierto para revisión, sin fusionar ni publicar.
