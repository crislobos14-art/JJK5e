# Instalar JJK5e 2.59.5 en Foundry 14

Esta guía actualiza los requisitos de instalación del README para la versión 2.59.5. El conjunto de la mesa requiere **Foundry 14.369 o superior dentro de la serie 14 y D&D 5e 6.1.x**. El flujo nativo sigue disponible en el código para recuperación y pruebas. Si tu servidor usa una versión anterior, conserva la [versión 2.59.4](https://github.com/crislobos14-art/JJK5e/releases/tag/v2.59.4) hasta preparar la actualización.

## Instalación desde el manifiesto

1. Haz una copia de seguridad del mundo. En la pantalla de configuración de Foundry, abre **Módulos complementarios → Instalar módulo**.
2. Una vez publicada la versión, usa [el manifiesto de JJK5e](https://raw.githubusercontent.com/crislobos14-art/JJK5e/main/module.json). Comprueba que Foundry ofrece 2.59.5 o una versión posterior.
3. Acepta la instalación de las dependencias. Si actualizas un servidor existente, comprueba los avisos de paquetes pendientes antes de abrir el mundo. Extraer un ZIP manualmente omite el instalador de dependencias.
4. Abre el mundo de prueba. En **Administrar módulos**, activa JJK5e y sus requisitos. Guarda los cambios.
5. En **Diagnóstico JJK**, comprueba los grupos de módulos obligatorios y opcionales. **Configurar mesa JJK** es una acción independiente del DJ. La primera aplicación configura el reloj del calendario para el 3 de abril de 2027.

| Grupo | Módulos obligatorios |
|---|---|
| Combate | Midi-QOL y DAE |
| Interfaz | BG3 Inspired HUD Core y su adaptador D&D5e |
| Efectos | Automated Animations, Sequencer, Token Magic FX y FXMaster |
| Tokens | Beneos Module y Splatter |
| Calendario | Calendaria |

Los requisitos de estos paquetes añaden bibliotecas y utilidades. JB2A queda a elección de la mesa para que pueda usar su edición gratuita o Patreon.

## Calendario japonés

El manifiesto para instalaciones nuevas apunta a [Calendaria 1.1.3](https://github.com/Sayshal/Calendaria/releases/download/release-1.1.3/module.json). Esa versión incluye las funciones del calendario de Tokio sin Atlas. Calendaria 1.4.12 exige Atlas. Comprueba las dependencias antes de actualizar Calendaria por separado.

JJK5e conserva los módulos y datos existentes. Si tu mundo ya usa la versión posterior, mantén sus requisitos mientras la utilices. Evita bajar de versión sobre el mundo original. Prueba la compatibilidad de las notas y el calendario en una copia antes de hacer cambios.

## Validación pendiente en Foundry

Probar la instalación limpia y la actualización desde 2.59.4. Comprobar la lista de paquetes propuesta, los permisos del DJ, los meses y días japoneses y las dos notas privadas. Volver a aplicar el perfil y verificar que el reloj conserva la fecha alcanzada en partida. Probar una acción del HUD con un único consumo de energía y los efectos sobre tokens nuevos.
