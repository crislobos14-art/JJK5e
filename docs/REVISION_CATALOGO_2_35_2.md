# Revisión del catálogo JJK5e V.6 · 2.35.2

[Seguimiento en #169](https://github.com/crislobos14-art/JJK5e/issues/169) · Base 2.35.1 · Destino de las pruebas en mesa: Foundry v14 con D&D5e 6.1.2 y reglas de 2014.

## Qué se comprobó

- El cotejo de las 1.352 entradas de siete compendios de Item compara los archivos individuales de `src/packs` con los datos agregados de `data`. Cubre identificadores, nombre, tipo, imagen, sistema, indicadores del módulo y efectos. Dos identificadores de efecto en dotes diferían entre ambas vías y se han sincronizado.
- Equipo contiene 149 fichas de juego, distribuidas en 69 de tipo `weapon`, 32 de botín, 26 consumibles y 22 de equipo. Otros cinco registros de tipo `weapon` están en rasgos de clase. El control de precio comprueba la equivalencia de los importes con `priceUSD` cuando existe ese dato. Los objetos sin precio válido quedan fuera de la venta.
- Las 81 técnicas agrupan 360 conjuros y 145 rasgos adicionales. Sus 1.014 actividades incluyen 622 de utilidad, 201 salvaciones, 69 de daño, 69 ataques, 35 curaciones, 16 invocaciones y dos pruebas. Se validan enlaces de efectos y perfiles de invocación.
- En una ficha simulada de nivel 20 se comprueba que cada actividad devuelve un estado de disponibilidad y un coste finito no negativo con escalados 0, 1 y 3. La prueba detecta fallos de cálculo y excepciones. El importe exacto, el objetivo, los efectos y las excepciones de cada regla requieren contraste individual en mesa.

## Cómo repetir la revisión

Desde la raíz del proyecto con las dependencias instaladas, ejecutar

```sh
node --test tests/catalog-integrity.test.mjs tests/catalog-career-2-35-2.test.mjs
node tools/audit-techniques.mjs --check
python3 tools/stamp-rev.py --check
python3 tools/validate-packs.py
node --test tests/*.test.mjs
python3 tests/test_rollback.py
node tools/build-packs.mjs
```

## Prioridades de prueba en una copia del mundo

1. **Economía**. Activar «Formas de ganar dinero», seleccionar el personaje y abrir Carrera → Trabajos con Alt+C. Probar 10 y 40 horas, cancelar y volver a abrir. El DJ fija la paga entre 80 y 500 dólares y controla la semana de ficción. El trabajo especial usa tantos d4 como el modificador de EM y multiplica la suma por 100. Las dos especializaciones de técnica inversa contempladas en V.6 reciben 10.000. Comprobar el saldo y el historial de 50 movimientos antes y después de recargar la ficha.
2. **Venta y misiones**. Comprobar el precio confirmado y la cantidad restante tras vender una unidad. Probar una oferta obsoleta. Según los apartados 15.1 y 15.2 del compendio de reglas, verificar dos recomendaciones de grado 1 distintas y ajenas al profesor, y tres pruebas distintas con acompañante de grado 1. El DJ valida los nombres escritos a mano. Revisar que el jugador no recibe el giro secreto de una misión nueva. Cerrar la misma misión dos veces. La cola protege al cliente local y falta probar dos DJ simultáneos.
3. **Objetos**. Tras hacer copia del mundo, comparar una importación nueva con una ficha que haya pasado por Actualizar automatización. Comprobar las cuatro curaciones del alimento de shikigami y la cantidad restante. En grado 2, cancelar una tirada y completar la siguiente para comprobar cuándo se consume la ventaja. En grado 1, avanzar un minuto. Comprobar que el detector se recarga solo al vaciarse y gasta 1 EM. La ventaja condicional del detector y la resolución de la barrera del talismán menor siguen a cargo de la mesa.
4. **Técnicas**. Repetir como DJ y jugador con y sin Midi-QOL y DAE. Comprobar Flowing Red Scale y Golden Week antes, durante y después del efecto. Probar cambios de nivel, requisitos de rasgo, cupo de Diez Sombras e invocaciones de otras técnicas. Registrar versión, actor, actividad, estado inicial, resultado y regla en el hilo del equipo.

### Casos señalados por la [auditoría de conjuros](INNATE_SPELL_AUDIT.md)

Las señales estáticas pueden corresponder a lógica en scripts. Para decidir si hay un defecto pendiente, reproducir los siguientes casos.

| Entrada | Qué verificar en mesa | Punto de partida |
|---|---|---|
| Madness Inducement | Objetivos elegibles y resultado de la salvación | `facelessActivities` |
| Theia Mania | Iniciativa 20 y penalización de las tiradas pertinentes | `applyTheiaRollPenalty` |
| Lightning God’s Realm | Cambio de tres cargas al resolver el pulso del dominio | `amberCharges` |
| Shadow Strike | Destreza y percepción del objetivo al resolver | `promptShadowAttack`, `resolveShadowAttack` |
| Teleportation | Uno o dos viajeros, distancia y círculo preparado por 5 EM. El DJ resuelve consentimiento y destino | `tests/complex-techniques-lot-2.test.mjs` |
| Mimicry | Registro de ADN, disponibilidad y elección posterior | `recordMimicryDNA`, `promptMimicry`, `tests/vengeful-spirit-2-17.test.mjs` |

## Cobertura por técnica

La última columna recoge las 62 entradas con etiqueta parcial (47 conjuros y 15 rasgos) y las tres sin clasificar, marcadas con †. Un guion indica que el catálogo etiqueta todas las entradas de esa fila como automatizadas. Estas etiquetas describen la configuración declarada y quedan pendientes de verificación en partida. La columna de rasgos excluye la ficha principal de cada técnica.

| Técnica | Conjuros | Rasgos | Actividades | Parciales o sin clasificar † |
|---|---:|---:|---:|---|
| Antigravity System | 5 | 1 | 16 | Antigravity, Antigravity Shield, Boosted System, Domain Expansion: Zero Gravity, Gravity Field |
| Auspicious Beast Summon | 5 | 1 | 12 | Auspicious Beast #1: Kaichi, Auspicious Beast #3: Kirin, Auspicious Beast #4: Ryu, Domain Expansion: Auspicious Beasts’ Realm, Inauspicious Beast Banishment |
| Black Bird Manipulation | 5 | 1 | 12 | Bird Strike, Domain Expansion: Black Mahakala, White Bird Manipulation |
| Black Box | 4 | 3 | 10 | Glass Box, Maximum: Midnight Armor, Perfect Cube |
| Blazing Courage | 4 | 3 | 19 | Domain Expansion: Fire of the Heart, Freezing Resolve, Mantle of Resolve, Maximum: Conflagration |
| Blood Manipulation | 6 | 1 | 18 | — |
| Body Manipulation | 1 | 3 | 2 | Immortality †, Skill Theft † |
| Boogie Woogie | 3 | 3 | 10 | — |
| Centipede Shroud | 4 | 2 | 10 | Insect Storage † |
| Clone | 4 | 2 | 10 | — |
| Comedian | 4 | 3 | 18 | — |
| Construction | 5 | 1 | 11 | — |
| Contractual Recreation | 4 | 2 | 20 | — |
| Cursed Cannon | 3 | 3 | 12 | — |
| Cursed Circuitry | 5 | 1 | 11 | — |
| Cursed Corpse Creation | 3 | 2 | 9 | — |
| Cursed Speech | 3 | 3 | 16 | — |
| Cursed Spirit Manipulation | 5 | 1 | 14 | — |
| Cursed Transmutation | 5 | 1 | 18 | — |
| Dark and Light | 8 | 0 | 19 | Dark Vortex (Reversal), Hyperspeed, Light Constructs, Light Techniques, Maximum: Light Speed |
| Dark Claw | 5 | 1 | 15 | — |
| Deadly Sentencing | 4 | 2 | 16 | — |
| Disaster Flames | 5 | 1 | 13 | — |
| Disaster Storms | 5 | 2 | 11 | — |
| Disaster Tides | 5 | 1 | 13 | — |
| Disaster Verdure | 5 | 1 | 14 | — |
| Disaster Vermin | 4 | 2 | 7 | — |
| Divergent Fist | 3 | 2 | 7 | — |
| Dragon Vein | 4 | 2 | 12 | — |
| Earth Manipulation | 5 | 3 | 21 | — |
| Eight Heads | 5 | 1 | 9 | — |
| Esoteric Art | 5 | 2 | 18 | — |
| Explosive Flesh | 5 | 1 | 10 | — |
| Fa Jin | 4 | 3 | 14 | — |
| Faceless God | 3 | 3 | 14 | Domain Expansion: Theia Mania, Face of Wisdom, Madness Enhancement, Madness Inducement, Maximum: Rumination, Obsession and Insanity |
| Fate | 5 | 1 | 8 | — |
| G Warstaff | 2 | 4 | 12 | — |
| Golden Hour | 5 | 2 | 10 | — |
| Hair Manipulation | 5 | 1 | 13 | — |
| Heart Catch | 4 | 2 | 10 | — |
| Ice Formation | 4 | 2 | 10 | — |
| Idle Transfiguration | 5 | 1 | 21 | — |
| Illusive Mirage | 5 | 1 | 13 | — |
| Inverse | 3 | 3 | 8 | — |
| Laplace’s Demon | 5 | 2 | 15 | — |
| Limitless | 5 | 1 | 17 | Domain Expansion: Unlimited Void, Infinity, Lapse Blue, Offensive Infinity, Reversal Red, Teleportation |
| Love Rendezvous | 3 | 3 | 12 | — |
| Miracle | 3 | 4 | 10 | — |
| Missile Fist | 5 | 1 | 13 | — |
| Moon Dregs | 4 | 3 | 10 | — |
| Mythical Beast Amber | 4 | 2 | 20 | Domain Expansion: Lightning God’s Realm, Electric Energy, Lightning Body, Lightning Discharge, Mythical Beast Amber Release, Mythical Beast Suppression |
| New Shadow Style | 4 | 1 | 8 | — |
| Pachinko Fever | 3 | 3 | 20 | — |
| Pain Killer | 4 | 3 | 9 | — |
| Paralyzing Gaze | 5 | 1 | 12 | — |
| Prayer Song | 4 | 2 | 14 | — |
| Projection Sorcery | 3 | 3 | 9 | — |
| Puppet Manipulation | 5 | 1 | 10 | — |
| Ratio | 3 | 3 | 7 | — |
| Regalia | 5 | 1 | 12 | — |
| Retrograde | 5 | 1 | 13 | — |
| Rockstar | 5 | 1 | 9 | — |
| Rot | 6 | 1 | 18 | — |
| Schrift X | 5 | 2 | 10 | — |
| Seance | 4 | 2 | 10 | — |
| Shadow Killer | 5 | 2 | 13 | Dark Binding, Domain Expansion: Zero Hour, Merciful Shadow, Shadow Release, Shadow Strike, Shadows of Mortality, Void Steps |
| Shrine | 5 | 1 | 9 | — |
| Sky Manipulation | 5 | 1 | 10 | — |
| Solo Forbidden Zone | 5 | 1 | 9 | — |
| Star Dictator | 5 | 1 | 9 | — |
| Star Rage | 3 | 3 | 6 | — |
| Starlight Symphony | 5 | 1 | 10 | — |
| Straw Doll Technique | 5 | 1 | 16 | — |
| Technique Extermination | 5 | 1 | 9 | — |
| Teleportation | 5 | 1 | 10 | — |
| Ten Shadows | 6 | 1 | 30 | Divine Dogs, Domain Expansion: Chimera Shadow Garden, Light Manipulation, Shadow Manipulation, Totality, Trial, Well’s Unknown Abyss |
| Tool Manipulation | 6 | 3 | 14 | — |
| Triple Core | 3 | 3 | 15 | — |
| Vairocana | 7 | 0 | 10 | — |
| Vengeful Spirit Manipulation | 4 | 2 | 11 | Domain Expansion: True Mutual Love, Mimicry, Partial Manifestation, Stronger Bond, Vengeful Spirit Manifestation |
| Voracity | 5 | 1 | 9 | — |
| **Total** | **360** | **145** | **1.014** | **65** |
