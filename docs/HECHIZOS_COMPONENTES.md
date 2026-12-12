# Hechizos de técnicas malditas

## Uso en la ficha

Abrir **Hechizos** con un personaje propio. **Ampliar** da más altura al índice JJK y **Reducir** recupera la vista compacta. El listado y los controles nativos de D&D permanecen debajo. Buscar por técnica, variante, criatura o material. La búsqueda admite texto sin tildes y se combina con el selector de componente.

- **V** identifica la voz, **S** el gesto y **M** un material. **C** indica concentración y se muestra por separado. «V/S/M sin indicar» reúne las actividades que carecen de esas tres marcas. En ese caso hay que consultar el texto de la habilidad para determinar los requisitos.
- Cada variante toma su propio nivel mínimo, acción, alcance, coste estimado de EM, área y salvación cuando están disponibles. El signo + señala un coste escalable. La actividad nativa y las reglas de JJK vuelven a comprobar la disponibilidad al usarla.
- Las reacciones y los usos condicionados permiten consultar la ficha. Para resolverlos se necesita su desencadenante. El botón de dominio abre el panel existente. Las habilidades por nivel se desbloquean por progresión y conservan la economía de EM.
- En **Shikigamis e invocaciones** se ven la cantidad y el nombre de los perfiles. En Diez Sombras, el ritual gratuito ofrece las criaturas pendientes de domar. Las invocaciones de pago conservan sus costes, límites y comprobaciones. El DJ conserva su excepción de gestión.

Para fichas antiguas, hacer una copia del mundo antes de ejecutar **Actualizar automatización**. La actualización conserva los componentes V/S/M añadidos por la mesa y el suministro del material. Si el director ha personalizado la técnica, comprobar el resultado en esa copia. El módulo no deduce silencios, pérdida de manos, disponibilidad de objetos o excepciones de votos a partir de la descripción.

## Creatividad del Estratega

En **Hechizos → Creatividad técnica**, marca las opciones aprendidas según el rasgo *Technique Creativity* del compendio de clase. El límite cuenta niveles de Estratega, incluso con multiclase. Se eligen dos a nivel 2, tres a nivel 10 y cuatro a nivel 17. *Enhanced Creativity* añade dos. Si el nivel baja y sobran elecciones, se conservan los datos y se suspende el uso modificado hasta revisar la selección. Los cambios de elección durante la campaña se acuerdan en la mesa.

En las actividades compatibles, **Usar** mantiene el lanzamiento normal. Los botones adicionales lanzan la variante indicada. La cifra del botón es el coste total estimado en EM antes del escalado elegido en el diálogo. Con el gasto automático activo, se deshabilita la variante que supera el saldo. Si se usa el registro manual de EM, la mesa descuenta el total una sola vez. Evitar pagar además desde la ficha genérica del rasgo.

| Opción | Aplicación automática |
|---|---|
| Sutil | Por 1 EM, omite V y S en la copia de ese lanzamiento. Respeta materiales, concentración y condiciones específicas de la técnica. Se ofrece cuando consta V o S en el conjuro o en la variante. |
| Distante | Por 1 EM, duplica el alcance numérico de al menos 5 pies o pasa de toque a 30 pies. Mantiene el área y los perfiles de invocación. En Transfiguración, se interpreta la actividad de 5 pies como toque por el alcance del conjuro. El golpe adicional y el almacenamiento siguen separados. |

Se ofrecen en actividades directas de acción o acción adicional cuyo consumo gestiona el motor de EM. Quedan fuera las reacciones, expansiones, creación de clones, fusión del Abismo y actividades sin coste de EM gestionado. Las otras ocho opciones se guardan para resolverlas a mano. La automatización actual selecciona una modificación por lanzamiento. El texto de clase permite que Potenciada y Certera acompañen a otra opción en sus respectivas tiradas.

El recargo de 1 EM se aplica una sola vez tras calcular el coste de la técnica y antes de los descuentos globales. La exención del coste de la técnica en un dominio no exime por sí sola el recargo. Esta interpretación y la equivalencia de toque se deben confirmar en mesa. D&D5e 6.1.2 conserva el control de selección y colocación de tokens. Cambiar el alcance no fuerza una distancia máxima en las herramientas que ignoran ese campo.

## Trazabilidad de las reglas

Se ha usado el texto V.6 incorporado al proyecto, capítulo 10, y las descripciones de las entradas de técnica correspondientes. Las marcas son una traducción al modelo de D&D5e para la ficha. El libro no incluye una tabla V/S/M completa. Se conservan las ocho marcas de concentración existentes.

| Técnica y entrada | Datos añadidos | Límite |
|---|---|---|
| Cursed Speech · Power of Words | V por el uso de la voz | Las cuerdas vocales siguen a cargo del contador existente |
| Shrine · Divine Flame Open | V por la recitación | Solo esta entrada de Shrine |
| Boogie Woogie · Boogie | S por la palmada | Incluye las tres variantes de acción |
| Cursed Corpse Creation | M para el núcleo maldito | El núcleo se imbuye y se conserva |
| Solo Forbidden Zone · Forbidden Zone | V y S por el canto y la danza | Solo la activación inicial |
| Straw Doll Technique · Resonance | M para el muñeco y la muestra | Preparación y tres variantes, se excluye la reacción previa |

En una ficha modificada por un voto, editar los componentes del conjuro en D&D5e. Para requisitos que afectan solo a una variante, usar el mapa `flags.jjk5e.activityComponents` con el identificador de actividad. Las marcas por variante son aditivas y las interpreta el índice de JJK. La ficha y el chat nativos siguen mostrando los componentes comunes del conjuro.

## Contrato de integración

- [Esquema de D&D5e 6.1.2](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/data/item/spell.mjs) y [propiedades](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/config.mjs). Leer `system.properties` como lista o conjunto y `system.materials` como los datos del material.
- [Uso nativo](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/activity/mixin.mjs) e [invocación](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/activity/summon.mjs). El sistema crea una copia temporal antes de `preUseActivity`. El ritual filtra esa copia y corrige la selección inicial. Se vuelven a comprobar los perfiles al consumir y al colocar. Sin permisos de creación se conserva la solicitud al DJ.
- El panel se calcula cuando la pestaña está activa. Los filtros reutilizan las filas existentes. Los datos de turno, efectos y EM se consultan de nuevo al activar la pestaña o pulsar Usar. La ficha guarda el filtro, el tamaño y las secciones abiertas por ventana.

## Pruebas

```sh
node --test tests/spellbook-components.test.mjs tests/strategist-creativity.test.mjs
node tools/audit-techniques.mjs --check
node --test tests/*.test.mjs
```

Para la prueba adicional de interfaz, instalar jsdom 26 solo en desarrollo y ejecutar `node tools/check-spellbook-dom.mjs`. Esta prueba cuenta consultas al motor, no mide FPS ni latencia de red.

En una copia de Foundry v14 con D&D5e 6.1.2 y reglas de 2014, repetir estas comprobaciones como jugador y DJ, con y sin Midi-QOL y DAE.

1. Comparar una importación nueva y una actualizada. Buscar «núcleo» sin tilde, filtrar M y revisar el material. Usar V y S para comparar la activación de Forbidden Zone con su mantenimiento.
2. Cambiar de pestaña, variar la EM y volver. Comprobar el coste actualizado, el foco del buscador, la vista ampliada y el acceso a la lista nativa en una ventana estrecha.
3. Probar uno y dos perros, cancelar la colocación y revisar la EM y los tokens en ambas pantallas. Hacer lo mismo con permisos de creación desactivados y DJ conectado. Registrar si una cancelación posterior al gasto requiere devolución.
4. Domar una criatura con el diálogo del ritual abierto y comprobar que la elección obsoleta se rechaza. Verificar los perfiles personalizados y las dos manifestaciones del espíritu vengativo antes y después de nivel 11.
5. Con un Estratega de nivel 2, elegir Sutil y Distante. Probar Transfiguración con 1 EM y con 2 EM. Cancelar antes del consumo y revisar el saldo. Verificar que la siguiente activación normal conserva el alcance original.
6. Usar Sutil en Forbidden Zone y verificar los componentes al mantenerla y al iniciar un lanzamiento nuevo. Probar una técnica con materiales y concentración añadidos. Comparar la tarjeta y el saldo con la sesión del DJ. Repetir con descuento y escalado.
7. Contrastar la regla de cada efecto con el manual en mesa. La cobertura de filas y enlaces solo demuestra qué acciones puede presentar el índice.
