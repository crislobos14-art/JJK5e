# Auditoría de JJK5e 3.0.1

## Referencias y alcance

Se revisó la base publicada 3.0.0 frente a JJK 5e V.6, Creeps and Curses V.3.1 y CT Reversals. No se añadieron reglas de mesa. Las comprobaciones se dividen en cotejo de los manuales, validación de datos y simulación de Foundry.

| Área | Comprobación |
|---|---|
| Clases | 140 niveles de siete clases. Coincidieron 260 valores de dados, EM y movimiento en las tablas aplicables. Se revisan los enlaces de las concesiones. |
| Técnicas y reversals | Los 505 documentos de habilidades de las 81 técnicas y las 397 dotes tuvieron coincidencias de texto con los manuales. El cotejo busca al menos tres secuencias distintas de seis palabras comunes. Identifica el origen del texto, no certifica todos sus efectos. |
| Equipo | Coincidieron los dados base y tipos de daño de 42 armas. Se comprobaron las siete CD de la tabla siguiente y los límites de EM de actividades seleccionadas. |
| Datos | El auditor revisa 1.407 documentos agregados, 1.664 actividades, 1.032 costes o pasos de EM, 672 avances, 843 enlaces, 95 reversals y 20 tablas. No incluye el texto de diarios. |
| Requisitos | Se validan 495 referencias de rasgos, prefijos, técnicas y clases. Se revisan 125 enlaces de efectos por margen, límites, niveles, escalados, contadores y componentes. |
| RCT | Pruebas de origen por despertar o Support Specialist, curación propia y por contacto, límites, gasto, devolución y automatización con Midi. V.6 establece 10 PG por EM de base y 20/30/35 para los respectivos rasgos de Support Specialist en los niveles 5/10/17. |
| Reglas opcionales | Se ejecutan las pruebas con opciones activadas y desactivadas. Se añade una regresión de Critical Saves sobre ataques independientes. |
| Interfaz e integración | Pruebas de controles, tamaños, actividades y dominios en entornos simulados, incluidos escenarios con y sin Midi y con distintos permisos. |

## Correcciones de datos

| Entrada | Fuente | Salvación | Otros cambios |
|---|---|---|---|
| Poisoner | V.6 | CON 14 | Expiración al final del siguiente turno del origen con DAE |
| Walloping Ammunition | CyC | FUE 10 | |
| Wailing Bell | CyC | CON 14 | Radio de 15 pies desde el usuario |
| Cursed Soaked Kukri | CyC | CON 13 | |
| Spiked Shield | CyC | DES 13 | |
| Poison Jar | CyC | CAR 15 | |
| Kamutoke | CyC | CON 22 | Hasta 5 objetivos, de 1 a 10 EM y parálisis con resultado de 10 o menos |

El selector de dotes distingue Shooting Star, Shadow User y Blood Production por su técnica. Para objetos antiguos sin etiqueta se mantiene el criterio conservador por nombre. La validación de EM cubre también Prayer Beads, Repelling Forces, Maculation y Shooting Star de Disaster Flames.

## Reproducción

- Ejecutar `node tools/audit-content.mjs`, `node tools/check-description-numbers.mjs`, `node tools/audit-techniques.mjs --check` y `python3 tools/stamp-rev.py --check`.
- Ejecutar `node --test tests/*.test.mjs`. Los casos nuevos están en `tests/manual-301.test.mjs` y `tests/audit-content.test.mjs`.
- El control de cifras conserva 49 diferencias anteriores y registra 8 nuevas revisadas. Cinco son costes variables y tres son salvaciones heredadas de Thin Ice Breaker y Maximum: Light Speed. Las cifras que aparecen en ejemplos no siempre son el coste base.

## Pendiente en una copia de mundo

1. Actualizar un personaje antiguo desde Diagnóstico JJK y revisar objetos personalizados. Confirmar que las CD siguen fijas con dos modificadores de EM diferentes.
2. Con un DJ y un jugador, probar Kamutoke con 5 y 6 objetivos, 10 y 11 EM, y resultados de salvación 10, 11 y 22. Verificar la duración en el turno del objetivo.
3. Seleccionar solo espíritus malditos para Wailing Bell. Comprobar manualmente los límites por VD y capacidad de Poison Jar. El módulo no arbitra todas las condiciones narrativas o de selección.
4. Verificar el final del veneno de Poisoner, los efectos temporales con DAE y las curas por contacto con y sin aplicación automática de Midi. Probar también mensajes de daño sin actividad de origen, para los que no siempre puede determinarse la tirada asociada.
