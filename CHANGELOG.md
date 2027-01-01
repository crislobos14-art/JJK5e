# Changelog
## 3.71.0 - Where every area goes

A review of the areas of all the techniques, feats, class features and tools, after the cones of 3.70.0.

**Fixed**
- **Areas at a point of the map got tied to tokens.** Crimson Rain, Blood Geyser, Frost Calm, Lapse Blue, Flash Flood, Flower Field, Sky Destruction, Divine Flame, Jacob's Ladder, Darkness, Silence, Sleep, Divine Storm Sovereign, the thrown parts of Self-Destruction, Supernova and others were emanations for dnd5e 6. Placed over a token, they stayed tied to it and moved with it, and they were larger than the manual says. Now they are spheres at the point that you choose.
- **Ground that changes now stays where it was made**: Areal Transmute, Collapse, Hellscape, Ground Control, Illusive Terrain, Curtain and Barrier Technique. It walked with its user.
- **Glass Box, Dark Cube, Perfect Cube and the Lesser Warding Talisman rise where you place their area.** The module ignored it: the barrier went to the marked creature, or to its maker. The leftover area goes away.
- Curtain, Basic Curtain and Barrier Technique no longer ask you to place a second area.
- The difficult terrain of Impasto Canvas could only be placed around its user. The manual says anywhere in the painting.
- Several orbs of Supernova, volcanoes or stone cubes are an area for each one. dnd5e joined the loose ones in a single area, so several orbs made a single explosion. Erupting Volcanoes, Excavation and Mass Disintegration also place as many as you pay for.
- Wall of Roots pointed out of its user like a ray since 3.70.0. It is a wall again.
- Malevolent Cursed Energy is centred on its user.

**New**
- **Hold Alt to turn an area that does not start at you** (Love Train, Wall of Stone, the walls of Tsunami, the boulder…): it stays where it is and turns towards the mouse. The wheel still works.
- **Erupting Volcanoes**: the line starts at the volcano nearest to the mouse, and that volcano disappears.
- **Cursed Fog and Dark Fog** ask if the fog follows you, as the manual says.
- The JB2A animation of a cone or a line goes where you aimed it, not towards the first target.

**Left for the table**
- The manual does not say if the areas of Gravity System, Storm Creation, Forbidden Zone, Ritual Dance, Smooth Jazz and Cosmic Genesis move with their user. They still move, as dnd5e does.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-71.md`.
## 3.70.0 - Aim cones and lines with the mouse

**New**
- **Cones and lines that come from you start at the edge of your token and turn towards the pointer**: Rain of Light, Reversal Red, Cursed Wave, Cursed Energy Slash, Piercing Blood, Maximum: Uzumaki and every other one. Move the mouse to aim, click to place the area, and right-click to cancel it. The angle goes in steps of 5 degrees; hold Shift to turn it freely. Before, the area always pointed to the right, and only the mouse wheel turned it.
- It works with and without Midi-QOL, whatever its option «Constrain Template Placement» says. Its live targeting stays.
- Six areas do not start at their user, and they still go where you point and turn with the wheel: the train of Maximum: Love Train, the volcanoes of Erupting Volcanoes, the tool of Wind Scythe, the trap of Impasto Canvas, the vehicle of Contractual Control, and Air Shatter.
- Each player can turn it off in the setting «Aim the cones and lines with the mouse».

**Limits**
- It needs Foundry 14 with dnd5e 6. In older versions the area still turns with the wheel.
- Once it is placed, the area does not turn. Cancel it or place it again from the card.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-70.md`.
## 3.69.0 - Gravity System, objects of the map, and Vengeful Love

**New**
- **Gravity System.** Its area stays on the map until your next turn starts, and then it goes by itself. While it is there:
  - A ranged attack made inside it, or whose projectile enters it, fails when its total is under twice your DC. Thrown weapons count. An attack that hits for sure still hits.
  - Whoever leaves the area is free of Crushed and Heavy Gravity.
  - The damage of Dexterity and Constitution saves is lower for everyone inside, except thunder and psychic damage. The manual says «your damage die», and it does not say if that is all the dice or one. **The GM chooses it in the new world setting «Gravity System».** Until then, the module only reminds the GM.
- **Objects of the map.** The Regalia, the walls, the cubes of Aether, the structures and the other things that the module puts on the map now take what the manual gives to objects, by themselves, like vehicles did:
  - **Stone Cutting Style**: double damage from unarmed strikes and melee weapon attacks, and the maximum from techniques. With nothing targeted, the chat says how much an object would take.
  - **Cursewrought Weapon**: every hit is critical. Weapons made before this version count too.
  - Gravity System deals double, and the maximum techniques that say so deal their maximum.
- **Cursed Lover (Stirring): Vengeful Love.** When the bound spirit uses Grudge, it gains +1 to critical range for a minute against whoever brought it down, and it adds up. If it is killed, you gain +2 against its killer for a minute.

**Fixed**
- **The areas around a token did not exist for the module.** dnd5e 6 places every «radius» area as an emanation, a shape that the module did not read. In those areas, Lapse Blue at Maximum Output did not hurt whoever started its turn inside, its sphere could not be moved, Delayed Purple was not centred on it, pulls did not go towards its centre, and the areas of Hellscape and Supernova reached nobody.
- **Grudge did not save the Vengeful Spirit.** It stayed at 1 hit point, but the module had already counted it as dead and you could not summon it for 1d4 long rests. Now it counts as killed only when it does not get up.

**After updating**
- The sheets update by themselves when the GM enters. If that setting is off, use «Update items on actors».
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-69.md`.
## 3.68.2 - Triple Core, falls onto an enemy, and a test table with real owners

**Fixed**
- **First Core: Defensive Form** and **Core Reversal: Offensive Form** used an operator (`||`) that Foundry's dice do not have. The temporary hit points could not be rolled, and with Offensive Form on, neither could the damage of a melee weapon. Both now read your current CE.
- **Falling onto an enemy** from a player's account: the player took their half, and then the button stopped with an error, because a player cannot write on somebody else's creature. The GM's client now gives the enemy its half and leaves it prone.

**Emulator**
- A player's client owns only its own creatures: a write of the module on somebody else's is refused, as in Foundry. What Midi-QOL sends to the GM runs on the GM's client, and the GM has their own targets.
- An enemy can be an unlinked token, with a creature of its own.
- A formula that Foundry's dice cannot read is an error. Before, only its dice were rolled, and that hid these two.

**Checked, with nothing to fix**
- The 1859 activities were used twice each and compared: GM and player, linked and unlinked enemy, linked and unlinked user, English and Spanish, and GM and player through two rounds of combat. Apart from what only the GM may do, the results were the same.

**After updating**
- The sheets update by themselves when the GM enters. If that setting is off, use «Update items on actors».
- An Offensive Form that is already active keeps the old formula: end it and use it again.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-68-2.md`.

## 3.68.1 - Enhanced weapons and techniques with concentration

The test emulator was compared with the code of dnd5e 6.1.2, Midi-QOL 14.7 and DAE 14.6. It was kinder than they are in three places, and it hid these faults.

**Fixed**
- **Cursed Enhancement, Tool Manipulation and semi-cursed tools gave no bonus.** dnd5e 6 ignores an enchantment that is not marked to transfer, and ours were not. The ones already on your weapons are repaired when the GM enters. Updating the items on actors no longer removes them.
- **Techniques with concentration lost the numbers of their caster.** Midi-QOL says that such an effect comes from the concentration, and the module looked for a feature there. Escaping **Lapse Blue: Maximum Output** had DC 10 for everybody, and **Maximum: Paralyzing Gaze** lowered the AC by 1. Now both use the caster's numbers.
- The same search now works everywhere that the module asks where an effect came from: Technique Burnout, Grappler, Black Rope, the inspectors, ending an effect from the panel, and more.
- **Rock Burst** with extra CE did no damage to whoever made the save when the damage was applied from the card: without Midi-QOL, or when the GM calculates it again. Now it does half, as the manual says. (Corrected in 3.69.0: this line said that it failed for every player. With Midi-QOL the first calculation was already right.)

**Fixed, only without Midi-QOL**
- «Fails the save by 5 or more», the outcomes of a save and forced movement counted once for each creature until the page was reloaded. Now they count in every use.
- The extra CE of a use was read as 0 from its damage card, in the receipt of the Reverse Cursed Technique and in the damage for healing somebody who cannot be healed.
- Lightning Discharge and Idle Transfiguration did not read the targets of a dnd5e 6 card.
- The excess damage of a clash reaction has its button to apply it.

**Emulator**
- Applied effects, enchantments and chat cards have the shape that dnd5e 6, Midi-QOL and DAE give them, and whatever depends on a concentration ends with it.
- `tests/real-engines-3-68-1.test.mjs` fails with 3.68.0 and passes with this version.

**After updating**
- An effect that is already on a creature keeps its old numbers until it is used again.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-68-1.md`.

## 3.68.0 - Technique weapons you can hold, semi-cursed tools and domain clashes on the map

Another Jujutsu Kaisen module for D&D 5e was read to see what was missing here. Three ideas were worth having. The code, the numbers and the art are this module's own, and every number was read again in V.6.

**New: the weapon that a technique makes appears in your inventory**
- It worked only for Dark and Light. Now **Claw, Judge's Gavel, Warstaff, Regalia, Blood Edge, Iceshape** and **Maximum: Clock Hand** also give you an equipped weapon with its own dice, reach, properties and bonus. It leaves when its time ends, and deleting it ends the technique.
- **Regalia, Blood Edge and Iceshape** ask which weapon of V.6 you make. With **Tool Versatility**, so does the gavel.
- **Change the form of the gavel** (new action) and **Regalia Versatility** change the weapon that you already hold. It keeps its enchantments.
- As a shield, the Regalia adds its bonus to your AC. As a bow, it needs no ammunition.
- **Enlarge, slam and Weight of Judgment** read the gavel in your hand and no longer ask for its form.

**Fixed**
- **Regalia** gave its bonus to every melee weapon that you used. Only the Regalia has it now. An effect that is already on a sheet is corrected when the GM enters.
- **Iceshape** added its cold damage to any weapon. Now only to the weapon of ice.
- **Blood Edge** grows one damage tier for every 2 CE, and one more for each charge of Convergence.
- The strikes of the gavel, the staff and the clock hand could be used without summoning them.

**New: semi-cursed tools**
- A conventional weapon counts the CE that you spend on it with Cursed Strike and Cursed Imbuement, and the days that you attack with it in combat under Cursed Enhancement.
- At 50, 100, 200 and 300 CE (or 50, 100, 150 and 300 days) it becomes a Semi Grade 4, 3, 2 and 1 cursed tool: magical, and then +1, +2 and +3. Tool Makers need half.
- Without cursed energy for a week, plus one for each grade above 4th, it works as one grade less until you imbue it again.
- **JJK panel > Tools > Semi-cursed tools** shows what each weapon needs, imbues it outside combat, and lets the GM adjust the count.
- The variant rule «Technique Imbued Cursed Tools» is left to the GM: the manual says that its effect varies with each technique.

**New: a domain clash is drawn on the map**
- The backdrops of two clashing domains used to lie one over the other. Now each one shows on its side of the front, halfway between both casters.
- The loser's ground closes in on its caster by 15 ft each round, as the manual says, and the other domain fills what it leaves. When the clash ends, the winner's backdrop is whole again.
- It works with the pictures that you choose for your domain. With three or more domains nothing changes.
- **Outside a combat** a clash did not move, because nobody turned the rounds. Now the clock of the world does it: one round every 6 seconds.
- **A domain is a separate space** (new GM setting, off by default): while a domain with a barrier is open, the walls and doors inside it neither block nor hide anything. They come back as they were when it closes. Nothing is deleted.
- Reactions to a domain, the rules of the clash, equal domains, the non-lethal ones, Domain Superiority and the domain of each technique were already here and follow V.6, so nothing was taken for them.

**After updating**
- The sheets update by themselves when the GM enters. If that setting is off, use «Update items on actors» in the module settings.
- A weapon that was already out appears in the inventory when the GM enters.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-68.md`.

## 3.67.0 - What Midi-QOL and dnd5e really read

An audit of the module against the source code of dnd5e, DAE and Midi-QOL. The emulator accepted several things that the real modules ignore, so the tests passed and the table did not get the effect.

**Fixed: advantages and disadvantages that did nothing with Midi-QOL**
- Midi-QOL changed the names of advantage and disadvantage on saves and checks, and it ignores the old ones without a warning. 50 changes in 24 techniques, feats and features used them: Flowing Red Scale, Golden Week, Prayer, Crescendo, Cursed Illusion, Materialization, Size Change, Living Fog, Virtual Mass, Major Precognition, Corpse Tactics and more. They work now, and so do Body Improvements and the effects that the module writes itself.
- Copies that are already on a sheet or in play are written with the new names when they are created or updated.

**Fixed: effects that lasted longer or shorter than one use**
- **Swift Dodge** ignored every attack until the round ended. Midi-QOL does not end «the next damage» when the damage is 0. It now ends with that attack, and so does any shield or reduction that stops all the damage.
- **Cursed Soaked Kukri:** Midi-QOL removed the poison before the module could ask for the save, so the coated blade never poisoned anyone.
- **Unblockable Blows:** taking damage before your next melee hit lost the CE you had paid.
- **Hair Spray** and **Maximize Output** were not used up by a technique that is a feature of the sheet.
- **The Fever** (+10 to a save or check), **Subtle Constructs** and the reflexes of Body Improvements also end with a check or a skill, not only with a save or an attack.
- **Improved Cursed Energy Output, Savage Attacker and Unerring Blows:** «once per turn» also covers an attack on the turn of another creature. The extra damage of Improved Cursed Energy Output is offered only with attacks.

**Fixed: rules that had no effect**
- **Kirin** and the **Auspicious Beasts' Realm:** «you ignore exhaustion» changed a field that dnd5e 6 writes again. You keep your levels and they do nothing. Kirin's ends with its temporary hit points.
- **Curse Resistance:** Midi-QOL counts only spells and magic items as magic. It now covers techniques that are features too. Rainbow Dragon and Yamata no Orochi have it on their sheets.
- Four repeated saves used a retired option of Midi-QOL that wrote a warning every turn.

**After updating**
- The sheets update by themselves when the GM enters. If that setting is off, use «Update items on actors» in the module settings.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-67.md`.

## 3.66.0 - Turns, rounds and minutes as the manual says

In D&D a round is 6 seconds and one minute is 10 rounds. The minutes were right. What ended with a turn was not: it lasted one or two rounds too many.

**The cause**
- Foundry 14 ends an effect when its time has passed **and** its event arrives. DAE turns «end of its turn» into that event and keeps the rounds, so the effect first waited one or two whole rounds and then the turn.
- «Stunned until the end of its next turn» used in round 1 ended after its turn in round 3. Now it ends after its next turn.

**Fixed**
- 156 effects of techniques, feats, class features, tools, races, shikigami and curses now say which turn ends them: the rest of this turn, its next turn or yours, at the start or at the end.
- More than 20 of them had no turn at all, such as Beguiling Tactics, Wu Gong, Defensive Surge, Crippling Neurotoxin and Peripheral Vision.
- Effects with an invented limit no longer have it. The ice of Ice Formation, Binding Plants, 1000 Needles, the snare of Impasto Canvas and the bleeding of Barbed Claws last until the creature breaks free or is treated. Prone lasts until it stands up, and a grapple until it escapes.
- Water Defensive Ring and Cursed Immutation last as long as their temporary hit points, not 1 hour.
- White Abyss: the ice held for one round. It now holds until the creature breaks out.
- Get Twisted and Die: their effects had a duration of 0 rounds, which Foundry 14 ends at once.
- Distorting Disguise lasts as many hours as your CE modifier, not always 1.
- The Zone: a new Black Flash that keeps the time left turned 7 rounds into 2.
- Focus, Fury, Reckless Blows and other effects that are switched on again start over, also after they ran out.
- An effect in its last round, or that ends with this turn, was read as finished by the panels and some rules.
- Elemental Mastery with the Ultimate trait: penalties «until a long rest» no longer end with the next turn.

**After updating**
- The sheets update by themselves when the GM enters. If that setting is off, use «Update items on actors» in the module settings. A sheet that has not been updated also loses the extra rounds.
- Prone, grappled and restrained with no time in the manual stay until somebody removes them.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-66.md`.

## 3.65.0 - Soul Awareness as features

The ten abilities of Soul Awareness were only text in an effect. They had nothing to press and did nothing.

**New: raising Soul Awareness puts its abilities on the sheet, and lowering it takes them away**
- **Soul Harming:** ready it, and your next melee hit of the turn spends 5 CE and one use, and ignores resistances. A miss spends nothing.
- **Greater Soul Harming** takes its place at level 9: any attack, and it also ignores immunities, temporary hit points and what would reduce the damage.
- **Lesser and Greater Soul Guard:** the card of a hit with Soul Damage offers them. You choose the CE, and it gives back 5 or 10 hit points for each, and the same maximum hit points. It does not spend your reaction.
- **Minor Soul Perception:** your next melee attack reaches the soul. **Major Soul Perception** does it with all your attacks. A hit of that kind cuts the threads of Fate.
- **Soul Knowledge:** the Arcana check against its DC, which goes down with your level, and the month of waiting after a failure.
- **Soul Anchoring:** +4 to the next save against possession or against something that changes or moves your soul.
- Medium Soul Perception and Soul Removal are on the sheet with their text. The table resolves them.

**After updating**
- Characters that already have Soul Awareness receive their features when the GM enters.
- The checks that raise the level (Soul Interaction, Spiritual Teaching and Two Souls) stay with the GM, who changes it in the JJK panel.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-65.md`.

## 3.64.0 - Bars of light and darkness as weapons

**New**
- **Light Constructs** and **Dark Constructs:** forming the bar puts a weapon in your inventory, equipped and ready. It is finesse, light and thrown (20/60), returns to your hand, and attacks with the best of your CE modifier, Dexterity and Strength.
- Light Beam and the 10-ft teleport of Hyperspeed work from the weapon. The JJK panel uses it too.
- The weapon leaves when its minute ends. Deleting it from the inventory ends the technique.
- When the bar fades, the chat says why: its 10 rounds passed, or the world clock moved.

**Fixed**
- The bar lasts 1 minute, which is 10 rounds of combat. If Calendaria is set to keep its clock running during combat, that clock no longer shortens it, nor any other effect of the module that is counted in rounds.
- Dark Construct could attack without forming the bar and paying its 4 CE.

**After updating**
- Characters receive the change with the automatic update. A bar that was already formed becomes a weapon when the GM enters.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-64.md`.

## 3.63.0 - Choose N of these

The same error that Cursed Energy Trait had was looked for in the whole module: a text that says "choose one of these" while the sheet keeps every option.

**Fixed: these now ask when you gain them, and your sheet keeps only what you chose**
- **Feats:** Refined Domain, Pyrokinesis, Aerokinesis, Hydrokinesis, Chlorokinesis, Shadow User (both), Additional Formulae (2 of 4), Transfiguration Adept (2 of 4), Alternate Movement, Alternate Movement Improvement and Curse Weapon.
- **Innate techniques:** First Core (three cores with Triple Threat), Upgraded Form (only among your cores), Rot Techniques (4, 6 and 8) and Blood Techniques (3, 5 and 7).
- **Class features:** Resistant (1, 2 and 3) and Evasion (its second save at level 15).
- **Equipment:** the grade of Cursed Tattoo.
- **Claws Modifications and Ultimate Claws:** Absorbing and Barbed could be used without having chosen them. Now they are refused, and the window opens when you gain the feature.
- **Rot Techniques** had a level written on each technique that V.6 does not give. It is gone: only the number that you know grows with your level.
- **Transfiguration Adept** can be taken again, as its text says, to get the other two.

**Fixed: dice whose number is a formula**
- Severe Danification and Improved Technique of Refined Domain broke the damage of techniques such as Cleave, whose number of dice is "proficiency bonus + CE": they wrote a roll that Foundry cannot read. They now add the dice inside the count.
- The effects that give maximum damage had the same problem with those techniques.

**New**
- *Choose your options* on each of these features changes the choice. A level that gives one more asks again.

**After updating**
- A character that had options on keeps them, and the rest leave with the automatic update.
- A character without a choice is asked when its player enters. Until then nothing is blocked. The GM sees who is missing.
- Creatures of the GM are not asked.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-63.md`.

## 3.62.1 - Cursed Energy Trait: one of the three

**Fixed**
- **Cursed Energy Trait** asks for Rough, Smooth or Elemental as soon as you gain it, and your sheet has only that one. Before, the three stayed on the feat, two of them could be on at once, and everybody had the reaction of Smooth.
- **Cursed Energy Trait Mastery** and **Ultimate Cursed Energy Trait** follow the trait by themselves and keep only their part of it.
- **Rough** never added its +1 to an attack. It now goes to the attacks that can carry your Cursed Strike: melee weapons and unarmed strikes.

**After updating**
- A character with one trait on keeps it, and the other two leave with the automatic update.
- A character without a trait, or with several on, is asked when its player enters. The GM sees who is missing.
- *Choose your trait* on the feat changes it.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-62-1.md`.

## 3.62.0 - The creatures that the manuals print as pictures

Another Foundry module for the same manuals was reviewed to see what ours lacked. V.6 and Creeps and Curses print some stat blocks as pictures, and no text search finds them. Each one was read again from the manual before it was added.

**New**
- **A bestiary for the GM:** the 22 creatures of Creeps and Curses, from Fly Head to Smallpox Deity, in a compendium of their own. They have their attacks, saves, cursed energy, legendary actions and domains, and a token drawn for each one.
- **Auspicious Beast #4: Ryu** and **Ember Insects** summon the creature of the manual, with your proficiency bonus.
- **Polymorphic Soul Isomer** uses the sheet of the manual and grows with every two more souls. Before, it copied the strongest fused creature.
- **Domain Expansion: Ama ga Fuchi** places its Yamata no Orochi, which leaves when the domain closes.
- **Three cursed tools** of the CyC list: Honoyagi, Rumelian Blade and Ring of Lost Love. The Rumelian Blade offers its reaction when a melee weapon hits you, and a roll that is equal or higher makes the attack miss.
- **Your own picture for your domain:** *Domain backdrop* takes an image file and its opacity.
- **Simple Domain and Hollow Wicker Basket show their reach** with a ring under the token (needs Sequencer).

**Fixed**
- **Ama ga Fuchi:** the bite of the Orochi was a provisional 4d10. The manual says 4d6 + 12 piercing and 6d6 poison.
- **Fuko:** its description ended with a sentence of another tool.

**For who develops**
- `tools/bestiary.py` writes the new creatures, and a test compares every attack bonus with the printed one.
- The full audit of the emulator (`tools/emulator/audit.mjs`) stopped halfway since 3.59. It runs again: 1833 activities with and without Midi-QOL, no errors.

**After updating**
- Reload with F5. The four new summons are added to the world by themselves when the GM enters.
- Characters that already have Ryu, Ember Insects, Ama ga Fuchi or Soul Multiplicity keep their copy until you update it from the compendium.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-62.md`.

## 3.61.0 - What still ended at the table

The 87 features marked partial or manual were read again against the manuals. The ones with a clear rule got it; the rest stay with the GM.

**New**
- **Requiem of Retrograde:** the first movement of the chosen creature goes back by itself, and its first action or bonus action has no effect and is spent.
- **Heavenly Pact: Limited Physical Potential:** choose the techniques that get 30 ft more of range for each limitation.
- **Cursed Corpse Creation:** a workshop with the cost, the time and the capacity of each core and body. Expert Maker takes its third there, and the money can be paid if the world uses the money rules.
- **Deconstruction:** choose a magical item or a cursed tool: the module rolls the CE check, destroys it and gives back its energy.
- **White Bird Manipulation:** a dove turns off what charms or frightens a creature, and lets it resume.
- **Cursed Lover:** the action summons the Vengeful Spirit that you bind to you, with the AC of Mutual Union, and counts the long rests after its death.
- **Blazing Courage, the example of Creeps and Curses:** Ignition adds its fire to every hit, its mantle burns by itself whoever enters, and Burning Rend attacks at 30 ft.
- **Worshipper of Kalyan:** only you are told when a curse dies within a mile.
- **Super Gag:** Costume Switch marks its targets for the right time.

**Fixed**
- **Inverted Spear of Heaven:** Infinity stopped it, and techniques were offered against it.
- **Shears of Three Fates:** a cursed technique could heal whoever had died of them.

**For who develops**
- The emulator has roll tables, macros, world compendiums and the part of Calendaria that the module uses. The 20 tables, the 19 macros, the whole import and the Tokyo calendar are tested in it.

**After updating**
- Reload with F5. The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-61.md`.

## 3.60.4 - Maps in metres, and what nobody had pressed yet

**Fixed**
- **Distances on maps in metres.** The manual counts in feet, and several rules compared those feet with the metres of the map: «within 5 feet» reached 5 metres. The same squares now give the same result on both. It affected the disadvantage of the Lance, flanking, the riposte of a clash, Rumination, Summon Dispelling, swarms that merge, rerolls within 30 feet, the leash of the Love Hands, Piercing Burst, Glass Box, and the heights of Antigravity, the wings, slow fall and the crash of a star.
- **Summons whose creature is missing.** If someone deleted a shikigami or a puppet from the sidebar, its summon charged Cursed Energy and then failed. Now the creature comes back from the module first, and only then is the summon paid. If it was a creature of your own, a warning says so and nothing is charged.
- **True Mutual Love** without Midi-QOL: the button of its card failed on Foundry 14.
- **Personal shikigami:** the copy you customize answers every activity of its technique. Before, «Summon 2 Divine Dogs» still brought the original ones.

**Checked in the emulator**
- 175 windows drawn and every button pressed, as the GM and as a player: the panel, vows, breakthroughs, career, barriers, domain, setup, health, GM Dashboard, and the table and guide of each technique.
- Contractual Recreation: its eight activities, their costs and its range match V.6.

**After updating**
- Reload with F5. The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-60-4.md`.

## 3.60.3 - What the first session reported, used from start to finish

**Fixed**
- **Wings of Alteration** give their +2 AC from 15 feet of height. 3.24.2 said so, but on Foundry 14 the module asked for a constant that no longer exists: an error appeared and the AC did not change. That test only read the code; the new one takes off and lands.
- **Cursed Strike by itself:** an unlinked token that keeps its own copy of a weapon gets the correction too. Before, only the actors of the sidebar did.
- Body Reflex, Interception and the proficiency of some summons write their effects the way Foundry 14 stores them.
- A worn puppet passes on the traits that replace a value, not only those that add.

**Checked again**, with sheets made with 3.14 and then updated: death marks when entering a scene, attacks that do not roll Cursed Strike, Perfect Form in its three stages, the hands of Heart Catch and Recreation.

**After updating**
- Reload with F5. The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-60-3.md`.

## 3.60.2 - Worlds that come from an old version

**Fixed**
- Melee weapons of a sorcerer with Cursed Strike kept the automation of the version they were added with. The module puts Cursed Strike on them itself, and its updater took that for something of your table. Now they are updated and keep Cursed Strike and its cost. It affects 38 weapons in worlds from 3.14 and 10 in worlds from 3.46.
- The automatic update tries again with an item that something else changed while it was writing, instead of leaving it for the next version.

**Checked**
- The 1326 items of 3.0, 3.14, 3.30, 3.46, 3.57 and 3.59 reach the current automation in the emulator.
- The table's exact module versions, next to the newest ones: every function and hook that JJK uses exists in both.

**After updating**
- Reload with F5. The active GM's browser updates the sheets a few seconds later, if «Update automation» is on in the settings. Do it outside combat and with a backup.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-60-2.md`.

## 3.60.1 - The table's modules in their newest versions

Read and compared: Midi-QOL 14.7.5, DAE 14.6.14, Automated Animations 8.0.10, FXMaster 8.6.0, Calendaria 1.5.0, Combat Tracker Dock 5.1.1 and Multilevel Tokens 14.1.7. Every function and hook that JJK uses is still there.

**Fixed**
- Multilevel Tokens: a caster with a copy of its token on another floor can open its domain again. The module saw two tokens and refused to choose an origin.
- Multilevel Tokens: a copy no longer triggers what watches a movement (the stars, zones, the edge of a Simple Domain, barriers), and it is not another creature inside an area. Distances are measured from the original.
- Multilevel Tokens: the copy of a summon or a clone is not another summon. Removing it no longer touches the original.
- Calendaria 1.5: if the Tokyo calendar exists but is not ready yet, the module no longer leaves a second one behind.

**New**
- The health panel warns when Multilevel Tokens targets a creature and its copy at once, because an attack then counts it twice. It also says which Foundry your Midi-QOL needs: 14.7.4 and newer need 14.371.
- A new installation gets the versions above. If you already have those modules, Foundry updates them as always.

**After updating**
- Reload with F5. There is nothing to update on the sheets.
- The live test in Foundry is pending: `docs/testing/prueba-en-vivo-3-60-1.md`.

## 3.60.0 - Rules that the table still applied by hand

**Combat**
- Love Rendezvous: the module follows the order of the stars. When a marked creature moves towards the wrong star, a card lets you attract them. It restrains that creature, throws the ones with the same star at the one with the most cursed energy, and rolls the crash by size and distance. A creature keeps one star, and each star has its limit.
- Hate Separation: the order runs backwards. Whoever breaks it goes back to where it began, the crash is against the one with the least energy, and the stars touched in order disappear. An attack with cursed energy out of order can be sent to another marked creature.
- Star Guardian reverses the area of one of your pseudo-domains. Inside it nothing hits for sure and no save fails for sure. Whoever hits an orbiting star takes the 1d12.
- Weapon Breaker against an unarmed strike rolls the limb and the critical damage of your weapon, and breaks the limb if it is enough. Before, it destroyed the unarmed strike of the sheet.
- Joint Bankruptcy rolls the event, the multiplier and the Jackpot dice of everybody inside the domain.
- Coordinated Blow gives a card to your companion, with its attack.

**Movement**
- Vermin Techniques: Grasping Hand offers to pull the creature into the swarm. Transport Via Bugs links two Large swarms, and its card takes you from one to the other.
- Hellscape has a new action that moves the lava 10 ft.
- Additional Limbs has a button for the Dash: 5 ft more for each leg.

**Sheet**
- Maximum: Body of the Devourer turns you into a creature you have devoured. It charges twice its CR, gives you its body, its features and its hit points as temporary ones, and takes everything back at the end.
- Shikigami Improvement and Advanced Shikigami: a window chooses the size or the weapon form and shares out the 4 points. The companion on the map changes too.
- Ideal, Trained Cursed Energy and Innate Cursed Technique are chosen from a window.
- Refined Domain has a window for its benefit. Mantle of Courage turns on its resistances for a minute.
- Martial Adept keeps the names of your two maneuvers and says their DC. Their effect stays at the table: the manuals of the module do not bring it.

**Rituals and surprise**
- Perfect Ritual lasts 3 rounds. When a ritual ends, a card offers Seance. The effect of the ritual is now always on whoever performs it.
- Honed Instincts: if you are surprised, a card offers your focus at the start of your first turn, and entering it takes the surprise off.
- Bestial Seance says what the costume costs and counts its damage.
- Flash Regress raises the DC of Regression when you spend more than 1 CE.

**After updating**
- Press **Update automations** on each character: these features have new actions.
- Creatures devoured before this version may not appear in the window of Body of the Devourer if their token is gone. Target the body, or devour it again.

**Tests**
- 24 new tests, with Midi-QOL, with dnd5e alone, as GM and as player.

## 3.59.0 - What the last partial features left to the table

**Things on the map.** Some features make an object with armor class and hit points. Now it is a token that anybody can attack. At 0 hit points it breaks. It is never a creature: it takes no conditions, no domain strikes it and no reaction protects it.
- Soul Bound Treasure: the Regalia hovers with the hit points of its pool. Its attack asks where it moves, up to 100 ft, and strikes from there with your weapon's damage. After its line it stays at the end. When the minute is up it comes back, or falls 100 ft closer. Inside your domain nothing hurts it.
- Transmute Aether: the cube has 100 hit points. A melee hit against it hurts whoever made it. New actions move it onto a creature, split it in two, and jump from one cube to another.
- Transfiguration Adept: Wall of Flesh, Human Weapon and Remote Transfiguration are new actions that spend the transfigured humans of your reserve.
- Cursed Projectiles: a new action shoots one with the range and the damage of your weapon. A miss stays in the air as a target with 1 hit point, and the bonus action attacks with each one that is there.
- Cursed Rope: while it holds somebody its token can be attacked. It keeps its wounds and mends 1 hit point every 5 minutes.
- Impasto Canvas: the Exit Painting has its place and moves up to 80 ft. The difficult terrain slows by itself. Each section of a structure has its hit points.

**Supernova**
- A new action condenses up to your proficiency bonus in orbs. They wait on the map for a minute, explode by themselves at its end, or give you a card when a foe comes within 10 ft.
- Its 5 hit points for each orb are now paid. Before, only the energy was.

**What was only marked**
- Swift Escape: after the reaction you choose where you appear, within the speed of your companion, and it goes with you.
- Mounted Combatant: the module knows your mount. It dodges areas while you can act, and a card lets you take an attack aimed at it with your own armor class.
- Sunder: you choose the item and make the attack. The GM sees a window with its hardness and hit points. At half it is broken (−3), and under 0 it is destroyed or left with 1.
- Maximum: Backup: when you die, a card wakes you up in the body you had prepared.
- Diptych: you mark where your physical paintings hang, and come out of one of them for 4 CE.
- Living Prison: it lowers the DC to consume a cursed object, adds its bonus against possession, and Dash is an effect until the end of the turn.
- Air Brush: when it makes an attack miss, your sheet keeps which one it stored. The manual does not say how it comes out, so the GM decides.
- Liquid Metal already changed the reach and the die of the chosen weapon. Its note said that it did not.

**After updating**
- Press **Update automations** on each character: these features have new actions. A sheet that is not updated keeps the old ones.

**Tests**
- 25 new tests, with Midi-QOL, with dnd5e alone, as GM and as player. The emulator now keeps the other flags of a token when one of them changes, and finds the areas of a scene by their uuid, as Foundry does.

## 3.58.0 - Combat engine: effects that renew, domains, reactions and live tests

**Effects**
- The same feature used again renews its effect. With Midi-QOL and DAE it added a second copy: two uses of a +4 AC formula gave +8, a slowed creature was slowed twice, and a repeated condition asked for two saves each turn. dnd5e alone already renewed them.
- What the manual makes cumulative still adds up: Laplace Threshold, Elemental Mastery, Acceleration, Jin charges, Negative Jin, twisted limbs and Judgeman's penalty. Charges and Acceleration now add up without Midi-QOL too.
- Renewing is not ending: nothing that waits for the end of the effect happens. The effect goes when every use that gave it is undone.

**Reverse Cursed Technique**
- A hit opens the reaction of RCT, and no longer lets the bonus action be used again and again from the sheet.
- A use of RCT also takes its action when the fight on screen is another one.
- Undoing the technique used just before no longer takes back the healing twice. Undoing a reaction of RCT lets it be used again.
- If the healing is refused, a limb that was going to grow back keeps its effect too.
- The GM has five minutes to answer a question about touch or about what took a limb. It was 30 seconds.

**Reactions**
- Cursed Shot Ammunition is offered when an attack with it misses. The attack is made again against a creature within 15 ft of the target, with the same piece of ammunition, also when it was the last one. 133 reactions now have their moment.
- A Simple Domain or Hollow Wicker Basket that is already up is not offered again.
- The advantage or critical that an opening gives belongs to that attack. After a miss it stayed for the next one.

**Corrections**
- A sealed tool cannot be used through an activity without an id.
- Summon Dispelling shows the energy that it is going to take from the selected summon.
- The self-test works without Quench again: two of its tests always failed there. It gains four tests of the combat engine, and its report says what the world let it see.

**Reviewed without changes**
- Domains: double click, two that open at once, two and three in a clash, closing in a clash, old initiative 20 cards and burnout. Shown and charged energy of the 81 techniques. Undo of every activity of the 81 techniques.

**Tests**
- Six characters are played with what a real sheet has at each level: with Midi-QOL, with dnd5e alone, as GM and as player. A test updates old characters twice. `bench.mjs --load` measures combats of 5, 10, 20 and 40 creatures with two domains in a clash.

## 3.57.2 - Reverse Cursed Technique: actions, touch and injuries

**Reverse Cursed Technique**
- Limbs and Soul Damage follow the same rules as hit points. Each treatment is a use of RCT: the bonus action of your turn, a free use, or the reaction to a hit of this turn. Before, a limb could grow back out of turn and after every use was spent.
- One use can treat several limbs, and hit points with them, up to your Cursed Energy modifier. It takes one action.
- If a write fails, the energy, the pool, the limbs, their causes and the action all come back.
- Undoing the energy of a use of RCT takes back the whole use: its healing, its pool and its action. Damage taken since stays. Before, only the energy came back.
- Free uses of RCT stay spent after a reload.
- Healing by touch needs a measured distance. If Midi-QOL has none, the shapes on the scene decide, with squares, hexagons, no grid, feet or metres. If nothing can be measured, or the healer has no token, the GM is asked. Before, that healed without asking.
- The receipt also says where the RCT comes from, what action it took and what the pool lost.

**Injuries**
- Each limb keeps what broke or took it. A limb that Soul Damage took never grows back, whatever your Soul Awareness; level 6 only gives back maximum hit points (V.6, Soul Damage).
- For a limb of an older character the GM is asked once, and can correct the answer in the Body tab.

**Corrections**
- An activity without an id no longer starts rules that its item does not have. In the worst case it opened the user's domain.
- An improvised damage roll no longer fails while a domain is open or a technique is primed.
- Seven errors that were hidden now reach the module's diagnostics.

**Tests**
- A test file now fails when the module catches an error that nobody expected, even if every assertion passes.

## 3.57.1 - Damage rules work with Midi-QOL, and Chanting helps one use

**Damage with Midi-QOL**
- Midi-QOL calculates a hit before it says which activity it comes from. Every rule that asks where the damage comes from did nothing: Unblockable Blows, Crippling Strikes, Chanting against resistances, Elemental Adept, Poisoner, Scarlet Rot, Eternal Flames, the claws of Dark Claw, Musical Climax, Uzumaki, Cleave, Cursed Energy Trait Mastery, quenched flames, damage that only hits the ground, structures, God of War, Power Inversion, healing that hurts and damage that a success avoids. The module now reads the card of the use. This was also missing in earlier versions.
- What a rule leaves for later now reaches the GM's client when a player attacks: the share of Linked Suffering, the hit that Maximum: Antithesis gives back, and Take the Hit, Weapon Clash and Critical Saves, which are used up once.
- Killer Pain is added once to a hit when Midi-QOL calculates each kind of damage on its own.
- The rules for objects read the damage dice and never the attack roll of the same card.

**Corrections**
- Linked Suffering halves the damage in dnd5e's own cards too. The other end took its half, but the one hurt lost all of it.
- Chanting helps the first use only. A second use within three minutes also passed the resistances.
- Chanting a technique that needs concentration no longer charges its cursed energy twice.

**Tests**
- The emulator calculates and applies damage as Midi-QOL 14.7 and dnd5e 6.1 do. Eight tests that passed before failed with it, and pass again with these corrections.

## 3.57.0 - Reactions: offered at their moment, in one place, and applied to what called them

**One place for reactions**
- When something happens that a creature can answer, its owner and the GM get one card with every option for that moment: name, technique, cost, target, effect and conditions, with Use, Ignore and the full description.
- A window gathers the open cards. It keeps its size and place, and closes by itself when nothing is left. The attacks opened by a Simple Domain are there too.
- Only what can be done is offered: the module checks the reaction, cursed energy, uses, distance, sight, burnout, concentration, domains, once-a-turn limits and the effects that each feature needs.
- There is no timer. An offer lasts until the next turn of its owner, and is gone if its attack is undone or no longer deals damage. The old window that closed after 30 seconds is gone.

**When**
- 132 reactions have their moment: an attack declared, a hit, a miss, a save asked or made, damage, a fall to 0 hit points, cursed energy, a domain, the start of a turn, movement, a teleport or lost concentration. Another 38 are used from the sheet, because the manual names no moment or the map cannot tell. `docs/inventario-reacciones.md` lists them all.

**What they change**
- Disadvantage rolls the second d20 for the attack that is already on the table: Protection, Major Precognition, Dazzling Glare, Shadow Ridge, Antigravity Shield.
- Cadence and Y-Axis Block make that attack miss. Damage already applied goes back.
- Interception, Analgesic and Titan's Grasp reduce the damage of the ally. Several creatures never give back more than the hit took.
- Swift Dodge, Improved Cursed Energy Output, Leg Aegis, Blood Shield, Water Defensive Ring, Ley Line, Blind Luck and Deadly Miracle apply to the hit that calls them, and not to the next one.
- Cursed Shield, Curse Enhanced Body and Celestial Raiment correct the save. Soft Beats Hard compares its attack with the damage. Sorcerer Killer and Sorcerer Hunter make their attack.

**Corrections**
- Eight features used the reaction although the manual never asks for it: Gag dodge, Deadly Miracle, Reactive Eye Movement, Deadpan, Y-Axis Block, Blocking Blows and Kirin's Flames, and the free Analgesic of Medical Clinic.
- Midi-QOL no longer asks for these reactions after any hit. It still asks for those of other modules.
- An effect that is only for one attack no longer waits for the next one when that attack was already rolled.
- Armor Class bonuses with a formula, such as Smooth or Gradient, are counted against the attack.

**Buttons that only spent energy**
- A last audit looked for traits marked as automated whose button did nothing else. These now do what the manual says: Chanting, Unblockable Blows and Crippling Strikes, Improved Extinguishment, Riches to Rags, Quick Spender, Jacked Audio, Parthenogenesis, Regression, Additional Formulae, Long Lasting Medicine, Drill Claws, Drink of Pugilism, Cursed Soaked Kukri, and the extra minutes of Aircraft Hair, Inversion and Power Inversion.
- Others do their part and say what is left for the table: Sky Shape Improvement, Dustify, Weapon Breaker, Contractual Transformation, Joint Bankruptcy and Entropy.
- 22 traits lose the word automated because the table still does something: 20 of innate techniques, Weapon Breaker and Cursed Bond. Their note says what. `docs/comparacion-3.53-3.57.md` lists every change.
- Undoing a use also gives back the items that it made, burned or wore down, and the attunement that it broke.

**Settings**
- For the table: offer reactions, group them. For each screen: cards in the chat, window, remember its place, highlight.

## 3.56.0 - Feats: requirements, repetitions, tables of choices and feats that did nothing

**Taking and removing feats**
- A feat that the manual lets you take once is refused the second time. The 17 that can be repeated are offered again, with their limits: once for every 3 levels, up to four times, or 2 Profane Points more each time.
- When the GM gives a feat whose requirements are not met, a notice says what is missing. The feat stays, with its costs and limits.
- Removing a feat takes away what it put on its owner and what it gave: the feats of a pact or of an understanding, languages, its container if it is empty.
- The Reverse Cursed Energy pact makes its owner ineligible for the feats that the manual forbids.

**Fixed numbers**
- Immense Cursed Energy added 2 to the score instead of 1. Old characters are not touched twice.
- The feats that give +1 to a score never take it over 20.
- Size Increase now changes the size, the token and the dice of unarmed strikes.

**Tables of choices**
- Heavenly Pact: Limited Cursed Energy, Limited Physical Potential and Evolutionary Constraint open a window with the table of the manual. The module applies points, hit points, CE maximum, speed, size, AC and what can no longer be used.
- Linguist chooses its languages. General, Cursed Energy and Technique Understanding give their feat. Greater Affinity replaces the old affinity.

**Feats that said automatic and were not**
- Pachinko Manifest, Beginner's Luck, Blessing of Fortune, Comet Reactions, Musical Climax, Disassembly, Hands of Madness and Minimum: Uzumaki now do what the manual says. Effective Marking has its additional reactions.
- Combat IQ gives the reaction back, and Iceshape adds its cold once a turn.
- Archangel's Present is marked as manual and Gunner as partial.

**Other feats**
- Alert ignores surprise and unseen attackers. Actor, Keen Mind, Tool Maker, Dual Wielder, Closed Circuit, Retrograde Station and Communication Puppets finish on their own.
- The simpler Simple Domain, Infinity, Voracity and Falling Blossom Emotion of Creeps and Curses use the engines of the full ones.
- `docs/inventario-dotes.md` lists the 397 feats with type, source, requirements, cost, activation, duration, frequency and state.

## 3.55.0 - Innate techniques: places on the map, areas that stay, Ten Shadows and Limitless complete

**On the map**
- Teleportation asks for the destination with a click. A ring shows how far your CE goes, the cost follows the distance and Escape spends nothing. It takes a willing ally that you do not own, works on any grid and keeps your prepared circles, one for each binding vow.
- The same picker serves Shadow Skulker, Squall, Flying Nimbus and Conga Line.
- Areas that hurt whoever enters them, starts its turn in them or walks through them do it by themselves: Hellscape, Heavenly Star of Darkness, Transmute Aether and People Spikes.
- After a roll that hurts objects more, the chat says how much objects and structures take.

**Ten Shadows**
- Trial: a berserk shikigami names its nearest creature each turn. With more people in the ritual you make no death saves until all of them fall.
- Shadow Manipulation: the trap reads darkness, veils and your domain. The creature counts for your carrying capacity, runs out of air and comes out prone beside you.
- Well's Unknown Abyss: one button makes, places and registers the altered shikigami. Chimerafication adds a second alteration.
- The technique table has a GM window that corrects the roster, calls off rituals and removes a Totality.
- Shikigami that were never imported into the world now appear in Totality, Abyss, Embodiment and the puppets.

**Limitless, Dark and Light, Vengeful Spirit**
- Offensive Infinity looks for the wall, ends beyond 10 ft and offers to keep crushing after Maximum Output.
- Lapse Blue deals its maximum on a failure by 5 without Midi-QOL too. Delayed Purple checks the reach of the Red.
- Light Speed counts creatures and walls on its line. Dark Vortex offers to maintain it, cancels an attack that it absorbs whole and breaks weapons under Grade 1 once the GM agrees.
- True Mutual Love can cast copies that last, not only instantaneous ones.

**Other techniques and feats**
- Graverobber wears a corpse and Skill Theft keeps features of past bodies. Possession and Soul Swap change who plays each sheet and give it back.
- Spells that a feat teaches are chosen in the compendium browser and cost their level in CE. Puppets with magic get theirs.
- Points for a summon: Earthquake, Shikigami Specialist and Shikigami Master.
- Faceless God offers its aura, Paranoia and Madness Enhancement at their moment.
- Heat Extinguishment, Contractual Control, Megaphone, Double Time, Conga Line, Gravity Field and Amber Release finish on their own.
- `docs/pendientes-mesa.md` lists what every other feature leaves to the table, and why.

## 3.54.0 - Combat stability: undoing in any order, buttons that work once and no leftovers

**Undo**
- Hit points come back as if the use had never happened: every later hit, heal and temporary hit point counts again on the new total. Before, a heal that reached the maximum or damage at 0 hit points gave a wrong number.
- A use cannot be undone twice: not with two clicks, two windows, a reload in the middle, or after undoing its energy with its own button. That last case gave the energy back twice.
- If one part cannot go back, the rest does, the GM reads what is missing and can try again.
- The window offers the reactions that answered the use, to undo both together.
- After a rest, what the rest already recovered is not given back again.

**Chat buttons**
- Damage reactions, attacks that a moment opens and repeated damage work once for each card, whoever clicks first, also after a reload.
- A damage reaction no longer answers an attack that the GM took back.

**Leftovers**
- Deleting the caster of an open domain removes its zone.
- When concentration ends, effects of that activity put by hand end too.
- The Technique Inspector lists what is left in the scenes and repairs what is safe. It never deletes a token, an actor or an effect.

## 3.53.0 - Results that change after the roll, reactions on time and 30 more traits automated

**New results replace old ones.** When a reroll changes an attack, a save or a damage roll, the module gives back what the first result did and offers the new one:
- **Reversion**, **Enhanced Reversion**, **Caesura**, **Miraculous Outcome** and **Omniscient Reader's Viewpoint**.
- **Ratio** on a 3 or 7 takes back the damage and offers the critical one.
- Reactions that raise AC count against the attack they answer: **Sky Shape**, **Digestion**, **Cursed Energy Trait** and its Mastery, **Defensive Duelist**, **Blood Crystallization**, **Gradient** and **Air Brush**.

**Reactions on time.** A card appears when the moment comes:
- **Instantaneous Attack** and **Evening Moon Sword Drawing** when an enemy crosses the edge of your Simple Domain by itself.
- **Falling Blossom Emotion** when someone attacks you with the offensive form ready.
- **Instant Manifestation** on the damage card, with its Dark Cube.

**Techniques**
- **Cursed Doll Transformation** shares your saving throws and ends when either of you falls to 0 HP.
- **Perfect Shadow Style** moves its domain with you and reaches 60 ft for one turn.
- **Circuit**, **High Performance Circuit**, **Layered Grid** and **Overclock**: more damage and healing for each CE, more output, a limit of circuits, circuits on items and overheating.
- **Mandala of Dependant Origination** has Harden, Slick and Shell for willing creatures. **Luck of the Draw** lets you choose between 20 CE and the roll when you answer a domain.

**Feats and class features**
- Cheaper steps of the turn: **Perfect Form** and **Swift Techniques**. Free and at its maximum: **One In A Billion**. Once per turn: **Highest Output Alive**.
- **Bites the Dust** goes off by itself at the end of your next turn. **Repelling Forces** and **Destructive Release** move tokens.
- **Cursed Tactician**, **Cursed Tracking**, **Tools of the Craft**, **Tsukumogami**, **Ground Control**, **Incarnation**, **Cannibalism**, **Necrophage** and **Cursed Inventory**.
- **Ultimate Puppet** (materials and spells stay at the table) and **Shoal** (the GM places the creatures).
- **Combat Prowess**, **Martial Arts** and **Quick Strikes** use the class die when it is better and roll the grapple or the bonus strike.
- **Demigod's Figure** counts half the levels of exhaustion for the penalties.
- **Ultimate Cursed Energy Trait**: the Elemental penalties last until a long rest.
- The mastiff of **Repurposed Cursed Corpse** gets its Intelligence, blindsight and language.

**Fixed**
- A second **Circuit** on the same creature stayed beside the first one with Midi-QOL.

## 3.52.4 - Undo gives back counters, inspiration and once-per-turn abilities

**Undo a whole use** now also gives back:
- **Counters and marks**: nails, charges, blood bags, volcanoes, the chosen element, a marked quarry and the like. What was added later stays.
- **Inspiration** spent on a mindset.
- **Exhaustion** that the use caused, except the one of Technique Burnout, which goes with it.
- **Eternal Peach**: the permanent maximum cursed energy.
- **Items that rest** after their use, such as Repurposed Cursed Corpse.
- **Marcado** and **Blood Burst**, which stayed blocked for the rest of the turn.

**Fixed**
- Undoing **Quick Pose**, **Prime Time** or **Professional** left their lethargy behind.
- Undoing **Honorable Death** brought the character back with half its hit points and offered the return as a cursed spirit. Now it is as if it had not happened.
- **Marcado** and **Blood Burst** could be used again in the same turn after reloading the page.

## 3.52.3 - Undoing a domain leaves nothing behind

**Undo a whole use**
- Undoing the opening of a domain also removes its zone and its barrier marker. Since 3.52.0 only its effect went away: the domain stayed on the scene until the next reload.
- A rival no longer gains Domain Superiority, with its 100 refinement points, from a domain whose opening is undone.
- A domain that opens again goes on with the **clash** it was in, with its roles and rounds, while the other domains are still open. Whoever had won by its closing gives back that refinement.
- Undoing the opening of a stronger domain offers to open again the domain that it had beaten.

## 3.52.2 - Undo now covers closed domains, lent energy and added losses

**Undo a whole use**
- **Domains that a use closed** open again as they were: barrier, refinement, time left and barrier marker, without the Technique Burnout that the closing brought. The trial of **Deadly Sentencing** comes ticked. When a domain only closed at the same moment, the GM decides.
- Undoing a death sentence no longer leaves the judge spared from Technique Burnout.
- **Temporary cursed energy** lent by a domain, such as Disaster Verdure's, goes back. It is lent again if the domain opens again.
- **Get Crushed** and **soul damage** add up in one effect. Undoing one use takes back only what that use added.
- Undoing the first of several uses no longer removes what the later ones took.

**Techniques**
- **Sfumato** takes 5 ft each turn, as the manual says. It counted the feet already lost twice, so the target was Restrained too soon: on its fourth turn instead of its sixth with 30 ft.

## 3.52.1 - Tables that fit every window, and a more exact undo

**Tables and windows**
- With the table view set to **Comfortable** or **Compact**, tables no longer leave a narrow window. They scroll sideways inside their own box.
- In the narrowest windows, two-column tables break their long words instead of being cut off.
- The cursed energy history opened from the combat monitor now has the look of the other windows.

**Undo a whole use**
- The concentration of a second use of the same technique belongs to that use. Undoing the first one no longer offers to end it.
- **Get Crushed**: undoing it also gives back the current hit points lost with the maximum, and its effect comes ticked.

## 3.52.0 - Undo a whole use, and a lighter sheet

**Undo a whole use**
- Every usage card has an undo button, also in its right-click menu and under **Undo last change** in the JJK menu.
- The GM sees what the use changed: cursed energy, uses and costs, hit points, effects, summons, areas and the domain it opened. In combat it also gives back the action, the reaction, the limits and the counters.
- What the card, the item or the effect names comes ticked. What only changed at the same time is listed apart and unticked.
- Hit points go back by what the use changed, so later damage and healing stay. A domain closed this way leaves no Technique Burnout.
- A player's button asks the GM, who gets a card to review it.
- Rolls, movement and turns already played stay as they are. The last 12 uses can be undone, while the GM keeps the page open or reloads it.

**Sheet**
- The JJK card in the sidebar went from ten buttons to what you look at: grade, vows, breakthroughs, states and the short rest. Creation, technique, level and hotbar are folded under **Character and level**, and stay as you leave them. Favorites are in sight again.
- The card no longer repeats the button that opens the panel when the cursed energy meter already has it.
- **Grant from compendium (GM)** no longer fills the whole width of the Features tab.
- In narrow sheets the sections of the JJK tab take three rows instead of five, the labels of initiative, speed and proficiency break by syllables, and the death saves tray no longer shows on both sides of the card.

**Inside the module**
- 10,000 lines of `jjk5e.js` moved to 15 files by subject. Nothing works differently.

## 3.51.1 - Bugs found by going over the whole module again

**Update your characters after installing this version.** Until now, "Update automations" skipped, without saying so, every feature from which a version had removed an activity or an effect. Most domains corrected in 3.51.0 were among them.

- **Update automations** now reaches those features too. It only asks about what your table added.
- **Update automations** keeps what happened to an item at the table: sealed spirits, days of rest, the chosen element, its own animation, and the mark of a stolen ability. It leaves imbued, transformed and constructed items alone until they are themselves again.
- **Turns**: stepping back a turn, starting a combat or changing an initiative no longer triggers damage, saves, upkeep or counters of the start or the end of a turn.
- **Soul awareness**: its effect has the right name and no longer shows "{total}".
- **Domains**: effects and temporary cursed energy left behind by a domain that closed with no GM connected are removed when the scene loads.

## 3.51.0 - Every innate technique and its reversal, read again against the manual

All 81 innate techniques and their reversals were compared with the manual, feature by feature, and used in the emulator. 86 features of 51 techniques changed, many of them marked as automated without doing everything they say.

**Domains that now act while they are open**
- **Heaven and Earth**, **Hallowed Zone**, **Tsukumogami Spirit World**, **Event Horizon**, **Mind Palace of Corrupted Ego**, **Golden Ratio**, **Dance Dance Revolution**, **Of Primordial World**, **Deus ex Machina**, **Reverse Transcendence**, **Auspicious Beasts' Realm**, **Chimera Shadow Garden** and **Divine Sight** put their effect on whoever is inside. It leaves with them, or with the domain.
- **Silken Strand Execution Ground**, **Lunar Palace Womb of Time**, **Of Primordial World** and **Heaven's Gate** deal their own damage for moving, acting, flying or falling.
- **Divine Sight**, **Hallowed Zone** and the domains with summons have their sure hits. **Heavenly Throne of the Raging Tempest** aims at everyone inside.
- **Synesthesia**, **Stand Up Comedy**, **Mandala of Dependant Origination**, **Star Crossed Lovers**, **Divine Mandate**, **Ama ga Fuchi**, **Oomukade Banzai**, **Hall of Divine Bagua**, **Ceremonial Sea of Light**, **Garden of Eden** and **Wara Ningyo** roll and apply what the manual says at initiative 20.

**Techniques**
- **Decay** hurts at the start of your turn, not of the target's, and lowers the maximum from 6th level. **Scarlet Rot** poisons whoever fails.
- **Ritual Dance** gives your allies the damage and the temporary cursed energy. **Critical Mark** needs one hit before the critical.
- **Ice Formation**: the ice goes when you are poisoned or incapacitated, and **Extreme Cold** exhausts whoever is in it.
- **Mantle of Courage** and **Maximum: Epic Solo** act on whoever comes near. **Paralyzing Gaze** hurts your eyes by the rolls against it.
- **Comedy** can be deconstructed. **Digestion** has its five benefits. **Quick Inversion** has its additional reactions.
- **Fa Jin**, **Corpse Tactics**, **Unrelenting Fury**, **Lightning**, **Regalia**, **Enlarged Gavel** and the collision of **Love Rendezvous** roll the dice of the manual.
- **Predictable Strikes** only works with G Warstaff. **Thin Ice Breaker**, **Golden Week**, **Water Defensive Ring**, **Root Bundle**, **Stone Arms**, **Intangibility**, **Living Fog** and **Blasting Off** follow their text.

**Reversals**
- **Mantle of Resolve** and **Sfumato** act by themselves. **Materialization** breaks concentration. **Dove ward** protects and stabilizes.
- **Living Bomb**, **Dustify**, **Hypothermic Touch**, **Core Reversal** and **Virtual Mass Decrease** have the cost, level, range or text of the manual.

## 3.50.0 - Cursed tools that act by themselves, vibes, explosions and collisions

**Cursed tools and items**
- **Cursewrought Armor**, **Gradient Armor** and **Floating Armor** ask which of your armors they are, and work while you wear it.
- **Black Rope** is charged before the attack: each hit turns off the cursed energy of the target and wears the rope out. **Dragon Bone** remembers its last cut and adds a third of it where you choose.
- **Seki** takes cursed energy on a critical hit. **Dragonfly Knuckles** add their die, their second attack and their disadvantage. **Sword of Extermination** rolls the save of the cursed spirit.
- **Cursed Tanto** adds its die to your AC, and has Honorable Death. **Chain of 1000 Miles** gains its 60 ft.
- **Poison Jar** seals cursed spirits by their CR and gives them back when it breaks. **Cursed Rope** frees its target. **Cursed Zipper** holds a lost arm or leg.
- **Lesser Warding Talisman** puts its barrier on the map. **Basic Cursed Tool Knife** cuts a hole in a Curtain.
- **Repurposed Cursed Corpses** and **Staff of the Python** respect their days or hours of rest. **Whistling Bullets** can be loaded. **Cursed Seal Stamp** opens your binding vows.

**Techniques**
- **Sky Destruction**: each creature takes damage for every other one in the area, by its size.
- **Living Bomb**: when the save fails, a window shows who is near and rolls their save. An arm or a leg can be lost.
- **Excavation**, **Wall of Stone**, **Stone Arms** and **Basic Transmutation** say the AC and the hit points of what they create, with **Density Manipulation** and **Amplified Transmute**.

**Feats and class features**
- **Emotional Melodies** asks for the vibe, and each Sound Blast rolls the save. It all ends with your concentration.
- **Quick Pose** ends its extra turn and gives Golden Week as a bonus action. **Regalia Versatility** changes between melee, ranged and shield.
- **Additional Limbs** asks how many are arms and legs, and counts in grapples, shoves and saves.
- **Cursed Projectiles** are spent only when they hit. **Master of Receipts** counts the uses of each creation.
- **You Lost to a Monkey**: with Midi-QOL, it offers the critical after the hit.

## 3.49.0 - Attacks through the shadow, reversals that ask, and what keeps you standing at 0 hit points

**Techniques**
- **Shadow Killer**: **Shadow Strike**, **Dark Binding**, **Shadows of Mortality**, **Merciful Shadow** and **Zero Hour** roll the attack themselves. The module knows who has noticed you, and your weapon can stay in the shadow. **Shadow Release** breaks those bindings.
- **Antigravity System**: **Zero Gravity**, **Levitation System** and **Antigravity** lift the token, and the fall deals its damage. **Antigravity Shield** reduces damage.

**Reversals**
- **Freezing Resolve** freezes one weapon and asks which. **Lifeblood** rolls the save and doubles the healing.
- **Face of Wisdom** asks who sees you. **Midnight Armor** asks how you split the reinforcements, and breaks when its hit points are gone.
- **Glass Box** throws its shards when it breaks, with the damage of **Glass Weakening**. The box asks for the weakenings, so that button left the sheet.
- **Light Manipulation**: Light Ridge loses the attack of whoever fails.

**At 0 hit points**
- **Lock In**, **God of War**, **Grudge**, **Cling to Life**, **Healing Incompatibility** and **Squall** ask whether you hold on. If you have several, one window lets you choose.
- **Focus** only adds its bonus to melee damage that uses Strength, gives nothing in heavy armor and ends if you fall unconscious.

**Class features**
- **Curtain** and **Barrier Technique** of the Support Specialist go on the map with their hit points. **Permanent Techniques** removes their time limit.
- **Coup de Grace** rolls its save. **Sorcerer Hunter** hinders concentration. **You Lost to a Monkey** and the **Blood Spear** give their temporary hit points by themselves.

**Feats**
- **Parfait Singulier**, **1000 Needles**, **Cursed Lotus**, **2000 IQ**, **Shield Master**, **Judgeman Release**, **Gnarled Fist**, **Curse Enhanced Body**, **Partial Manifestation Versatility** and **Maximum: Antithesis** apply their rules.
- **Cursed Energy Trait** asks for your trait and your element. **Insect Cloak** gives you the hit points of a swarm in your space.

**New world settings**
- **Extreme Opposites** and **Inverted Field** have rules that the manual leaves open. The GM decides once in the settings. Until then, nothing changes.

**Fixed**
- **Heavenly Pact: Reverse Cursed Energy Generation** did not charge its strike.
- The windows that only ask for a choice no longer keep an empty line at the bottom.

## 3.48.0 - Grapples that are rolled, a centipede that shares the damage and 23 traits that act by themselves

**Techniques**
- **Cursed Centipede** keeps its hit points between shroud and token. When one of you takes damage, a card lets the other take it.
- **Hands of Love**: the hands stay within reach and follow you. Grapples and shoves are rolled.
- **Slicing and Severing**: Dismantle as a bonus action or a reaction opens the attack. Cleave with 10 CE asks for a limb.
- **Fire of the Heart** lights your best Ignition while the domain is open. **Maximum: Conflagration** asks for a melee weapon.
- **Boosted System** stuns whoever fails Disorienting Gravity. **Technique Ignition** holds back the CE recovery of its aftermath.

**Contests**
- Grapple, knock prone and push are rolled by both sides: **Close Combat Specialist**, **Tavern Brawler**, **Black Belt**, **Vermin Techniques** and the Love Hands.
- The claw hurts whoever it holds at the start of each turn.
- **Beguiling Tactics**: the fake clap wastes the next attack.

**Feats**
- **Maximum: Best Friend**, **Piercing Burst**, **GG True Warstaff**, **Wing King Improvement**, **Reinforced Vermin**, **Ley Line Extension**, **Prime Time** and **Last Nail in the Coffin** apply their rules.
- **Cursed Energy Trait Mastery**: fire, force, lightning and the three physical riders work, with their cap.
- **Cursed Imbuement** rolls the check of a natural 1. **Malevolent Cursed Energy** gives its day of immunity.

**Windows**
- The windows of Seance, puppets, claws, corpse mutations, contests, imbued objects and limbs share one Sealed Ink design. A line says what the choice costs or what is missing.
- Contest cards show both totals. The centipede card shows the HP of both before and after, and works once.

**Fixed**
- **Cleave** did not ignore the resistances of a creature that had failed its save.
- **Improved Resonance**: the seal now asks for the Charisma save before each feature that costs CE.

## 3.47.0 - Puppets, clones, claws, seances and 35 traits that act by themselves

**Summons and bodies**
- **Puppet Manipulation**: the module asks how you split the points and which traits the puppet has, and builds its sheet. **Puppet Armor** puts it on you and gives it back.
- **Clone**: **Four is a Party**, **Meant to be Expendable** and **Unstoppable Legion** move, create and flank by themselves.
- **Cursed Corpse Creation**: mutations are applied to the corpse. **Maximum: Prized Creation** and **Mutate Specialist** too.
- Orochi's fangs and both jellyfish count the time before you can summon them again.

**Seance**
- A window asks who is dead, who receives it, and whether it brings body, soul or both. It copies scores, proficiencies and features, and removes them at the end.
- Each turn it takes 1 CE and rolls the save against the soul. **Cling to Life**, **Perfect Ritual**, **Bestial Seance** and the overload of **Black Seance** count.

**Damage and saves**
- **Dark Claw**: you choose your claw options once, and they act on the claws only.
- **Crippling Neurotoxin** and **Blackened Blood** follow the result of the save.
- **Innate Luck**, **Gravity**, **Offensive Shunt**, **Fog of Exorcism**, **Rock Burst**, **Dense Antigravity Shield**, **Shatter**, **Panacea**, **Kamikaze**, **Bird Strike**, **Black Mahakala**, **Insectoid Armor**, **Gourmand** and **Sancrosanct** apply their own rules. A damaged limb is rolled and announced; the GM applies the loss.
- **Armored Missile Fist**: +2 AC only with bare hands, and your unarmed strikes become Missile Fists.

**G Warstaff**
- **Greater Foresight** also gives the enemy its third die.
- **Omniscient Reader's Viewpoint** rolls and keeps your d20 each turn, and puts it in the last roll of the creature.

**Fixed**
- With Midi-QOL, a save without a number no longer counts as failed by 5 or more.

## 3.46.0 - Ten Shadows, Vengeful Spirit, Limitless, Dark and Light and Uzumaki

**Fixed**
- The initiative 20 card of a domain works once, in its own round, combat and opening of the domain. Two clicks, or the GM and a player at once, get one use.
- Undoing a repair in the inspector checks that Foundry put it back. If not, the copy stays.
- A bonus to the next damage roll is no longer lost when you close the damage window.
- Infinity rests while its bearer wears Domain Amplification.
- A negative modifier no longer lowers the scores of a Totality.
- The windows for NPC multiattacks, Tool Maker sales and object transfiguration keep the item you choose.

**Ten Shadows**
- A finished Totality ritual adds the summon to your sheet. **Chimerafication** joins several shikigami.
- **Embodiment**, **Shadow Storage** and the **Shadow Clones** of the domain work by themselves.
- **Summon Dispelling** inverts or removes the summon and blocks it for some rounds.
- New panel: state, cost and Summon button of each shikigami.

**Vengeful Spirit Manipulation**
- The spirit comes out on a failed save, obeys for its rounds, then goes berserk and gets a target. You can calm it once a round.
- With Midi-QOL, Mimicry rolls the spirit's Claw. **Technique Storage** keeps the extra copies inside it.

**Limitless**
- **Lapse Blue** at Maximum Output saves whoever starts its turn in reach.
- **Infinity** covers an ally within reach while you dodge. Six Eyes counts the successes that make it free.
- **Unlimited Void** repeats its save each minute. **Delayed Purple** forms on your Blue.

**Dark and Light**
- The **panel of light** is a barrier with its own hit points. The Light cantrip lights your token.
- **Light Speed** takes you to the end of the line. **Dark of Dawn** ends magical darkness near by.
- New panel of constructs, with their remaining time and an End button.

**Cursed Spirit Manipulation**
- **Maximum: Uzumaki** lets you keep actions of the spirits it spends. You pay each one and use it once.

## 3.45.0 - Twenty-seven more techniques and feats work by themselves

**Techniques**
- **Invert Causality** gives back the damage and lets you strike first with your own weapon, without missing.
- **Cursed Shield** asks how much CE comes at you, rolls the save and gives you that CE.
- **Inauspicious Beast Banishment** removes from the map everything the creature had summoned.
- **Luck of the Draw** rolls its 2d20 CE and its minutes. A Miracle can make the next attack hit.
- **Cursed Wave** and **X-Axis Shot** read the damage of the weapon you hold.
- **Sunshine** adds its bonus inside your Sunny Day, **Kirin** ignores exhaustion, and **Pain Breaker** asks which condition ends.
- **Heat Extinguishment** appears on the card when you take fire damage. **Break the Strong** changes your saves with Midi-QOL.

**Feats**
- **Refined Domain:** its benefits work while your domain is open.
- **Tides of Harmony**, **Calculate Scenario** and **Clockwork Amulet** change one roll and are then spent.
- **Cursed Energy Slash**, **Cursed Projectiles** and **Opportunistic Blow** use your weapon.
- **Hollow Purple** and **Delayed Purple**, **Festering Life Sword**, **Veil of the Faceless God**, **Eye Drops**, **Centipede Festival**, **Megaphone**, **Destructive Release** and **Levitation System** have their rules applied.
- Also Rock Squad, Exploding Fighting Spirit, Hyper-Intellect, Zero Friction, Prime Time, Handy Dandy, Star Crossed, Love Train, Air Shatter and One In A Billion.

**Heavenly Pacts**
- **Overgeneration** gives CE every hour and lets you spend hit dice for it.
- **Healing Incompatibility** turns the healing you receive into damage.

## 3.44.0 - Initiative 20 and other rules the table had to remember

First delivery of the advanced technique project. Tracking by technique: `docs/advanced-technique-automation.md`.

**Domains**
- **Initiative 20:** each open domain gets a card when the turn order reaches initiative 20. Its button marks the creatures inside, lets you remove any, and uses the effect. Until now somebody had to remember it, find the action and select every target. It covers the 60 domains that have one.
- **Chimera Shadow Garden**, **Womb Profusion** and the domain of **Ice Formation** act by themselves when a creature starts or ends its turn inside.
- **Bloodbath:** choose the creature whose blood pays for your techniques.
- **Threefold Affliction:** weapons made inside it deal two more dice, cannot miss and disappear with it.

**Techniques**
- **Construct** adds the chosen weapon to your sheet, and can mix two.
- **Projection** asks where your next turn ends and applies the missed frame. **Acceleration** measures the straight line of its momentum strike. So does **Virtual Mass Decrease** for unarmed strikes.
- **Depletion Zone** drains at the start of your turns, with the CE you paid.
- **Highlighted Panels**, **Precognition** (G Warstaff), **Cursed Eyes of Fate** and **Tool Versatility** work.
- **Lightning Discharge** rolls the Limb Damage table from 11th level.
- **Zero Virtual Mass** has its own action. **Perfect Gravity** and **Sky Destruction** compare the Strength score with your DC.

**Reactions to damage**
- The card now offers Divine Protection, Gravity System, Chainsaw Dismantle, Defensive Summoning and the sacrifice of a cursed spirit. When one needs a choice, it asks before you pay.

**Checks**
- Insectoid Armor already rolled its extra dice; only its note was wrong. The same goes for the recall of a fallen shikigami in Divine Dogs.

## 3.43.0 - Fate, thread by thread

Review of the Fate technique against the manual. Its numbers were right, but six of its seven Fates were a name on the sheet with no effect, and the feature was labelled "automated".

**Fate Manipulation**
- Target both creatures and choose the Fates. Each thread now knows who is on the other end and counts only while they are within 30 ft of each other.
- **Promised Time** and **Destined Death** ask for advantage or disadvantage and apply it to attacks and saves between the bound creatures, and to nobody else.
- **Mirrored:** a natural 20 or 1 on a creature's own turn makes the other's next d20 the opposite.
- **Magnetic:** pulls 10 ft at the start of each turn. Within 5 ft both are tangled and prone.
- **Shared Strengths** asks for the trait and gives it to whoever lacks it.
- **Linked Suffering** splits the damage between both.
- Damage to the soul cuts the threads. A creature without cursed energy, or too far away, is refused before you pay.

**Rest of the technique**
- **Fate Control** turns on its points: 3 each turn, and unused ones are lost (they piled up). A new action spends one for −5 to the next roll. Strong Destiny deals twice its dice meanwhile.
- **Strong Destiny** needs a target under one of your Fates.
- **Road of Karma:** all your attacks hit the Destined Foe inside your domain, and only it. It used to give advantage, and the guaranteed hit reached everyone.
- **Freedom** had no effect. It now blocks your cursed energy, wards off sure hits and removes disadvantage.
- **Destined One:** choose the creature. The bonus also works on a save, and you have advantage against being charmed or frightened near it.
- **Web of Fate:** the binding reaches 1 + proficiency creatures.

## 3.42.0 - Techniques that need a state first

The combat check left 81 different technique actions unused because they need something first: an open domain, a creature at 0 HP, a stored Miracle. Each one now has its own scenario, played as the GM, as a player and without Midi-QOL.

**Fixed**
- **The Fever (Pachinko Fever):** the options spent the uses of the item, which started full and never came back, while the fever points you gained went to a counter nothing could spend. They now need and spend a fever point.
- **Extra actions:** Fighter's Drive and the additional action of The Fever did not give an action to the module's turn control, so a second technique could be refused. Flowing Red Scale, Golden Week and Maximum: Sakuga now give their limited action each turn, Flowing Red Scale: Stack a whole action and a reaction, and Energizing Gaze a bonus action.
- **Blind Luck:** the basic version adds your proficiency bonus again, as V.6 says. 3.15 had removed it by mistake.
- **Eight Heads:** the lives and revivals of the panel follow Eight Lives. They stayed full after you came back.
- **Teleportation:** the marks of the panel follow the Mark action.
- **Well's Unknown Abyss and the other fusions:** the window proposed the same shikigami twice, so accepting it as it came always failed.
- Fighter's Drive can be used only once per turn.

**Checks**
- New: `tools/emulator/scenarios.mjs`, with 69 scenarios.
- The emulator can run the GM's client next to the player's, so what a player starts and the GM finishes (domains, summons) is checked too.

## 3.41.0 - Full audit: texts, windows and tables

A top to bottom review of the module: every window, dialog, chat card, table and button, and every number in the compendiums against V.6, Creeps and Curses V.3.1 and CT Reversals.

**Fixed**
- Blood Manipulation: the notices for stored blood and for a target that is too large showed their internal key since 3.34.0. The texts are back in both languages.
- Dialogs that wrapped their content in a second form lost their styles, so the select and number pairs of a new vow were stacked. They are in one row again.
- Eleven dialogs opened without the style of the module.
- The direction dialogs (3 x 3 compass) used arrows that only exist in Font Awesome Pro and their footer overflowed. They use free, rotated arrows.
- Tables broke words in half in narrow columns ("VALO/R"). They wrap between words.
- "Diagnóstico de integración": inactive optional modules looked like errors, and a report with nothing to confirm asked Yes or No. Only required modules are marked and the report has a Close button.
- A critical or Black Flash range of 20 read "20–20".
- "3 actor(es)", "1 ronda(s)" and similar texts now agree with the number.
- The self-heal receipt in Spanish reads "se cura".
- A cost of zero no longer reads "−0".

**Improved**
- Choices that were a bare list now have a label (Commit to the Bit, Interjection, the gavel, weapon, timing and luck).
- Long effect lists use columns and drop the words that every option repeats.
- "Modificado por tus dotes" is a fold in the chat card instead of a cut paragraph.
- The economy tiles of the panel appear only in combat.
- Spanish texts use "DJ" and "coste" throughout.
- Deleting a domain profile asks a real question with the name of the profile.

**Checks**
- New: `tools/emulator/surfaces.mjs` collects every dialog and chat card the activities open, and the Chrome check draws them at several widths.
- `tools/audit-universal.mjs` also finds missing short keys, repeated keys, forms inside dialogs and dialogs without the style of the module.

## 3.40.0 - inspector del actor, Emulador 2.0 y auditoría final

### Inspector del actor (solo DJ)
- En **Herramientas → Inspector → Inspeccionar un actor**: recursos, estadísticas, de dónde sale cada modificador, acciones bloqueadas y su motivo, EM pendiente, invocaciones, dominio, versiones, funciones que faltan en otros módulos y errores de la sesión.
- **Reparaciones una a una:** efectos huérfanos, repetidos o caducados, estados de caído con PG y costes que apuntan a acciones que ya no existen.
- Antes de reparar se ve qué cambia y se pide confirmación. Se guarda una copia en el actor y se puede deshacer. No toca contenido que no sea del módulo.

### Emulador 2.0
- Combates de diez rondas con semilla, para las 81 técnicas, las siete clases, las dos subclases y nueve niveles.
- La misma semilla da siempre el mismo combate, así que un fallo se puede repetir.

### Auditoría universal
- `tools/audit-universal.mjs` revisa archivos, enlaces, macros, textos en los dos idiomas, ajustes y ventanas. Forma parte de la validación de cada cambio.

## 3.39.0 - panel de combate, vista previa e historial

### Panel de combate y Combat HUD
- **Estado del turno:** pies movidos y velocidad, reacciones extra por rasgo, concentración, reserva de RCT, Burnout, Reduced Output, Zone y dominio.
- **Efectos activos:** cada uno con lo que le queda y su mantenimiento. Los que te has puesto tú se pueden terminar desde ahí, con dos clics.
- **Invocaciones:** PG, botón para encontrarlas en la escena y acceso a su ficha.
- **Historial:** todas las acciones del personaje que siguen en el chat, y la energía gastada y recuperada.
- **Descansos:** qué cambió en el último descanso corto o largo.

### Vista previa
- «Qué cuesta y qué hace», en cada acción: coste base, escalado, descuentos, incrementos, coste final, EM restante, usos, objetivos, daño, CD, duración, avisos y motivo de bloqueo.
- Se puede subir y bajar la energía antes de usarla. La vista previa nunca gasta nada.

### Tamaños
- En fichas estrechas los botones y la energía pasan a otra línea en vez de partir palabras.

## 3.38.0 - rendimiento y efectos ligeros

- **Interfaz en combate:** el botón flotante de Sealed Ink solo se redibuja y mide la pantalla cuando cambia algo suyo. Antes lo hacía tras cada cambio de cualquier actor.
- **Mover tokens** ya no redibuja el panel de Sealed Ink.
- **Estadísticas de sesión:** la EM gastada se escribe al terminar el combate, al abrir la tabla o cada 30 segundos. Antes, una vez por uso.
- **Efectos ligeros en este equipo:** ajuste nuevo por cliente. Quita los bucles, el temblor de cámara y las animaciones por capas. No cambia reglas, sonidos ni lo que ven los demás.
- **Medidas repetibles:** `tools/emulator/bench.mjs` compara dos versiones del módulo.

## 3.37.0 - movimiento forzado y módulos de movimiento

- **Empujar y atraer:** la criatura cae en el centro de un hexágono, choca solo con criaturas a su altura y, si es grande, se detiene por el borde del token y no por el centro.
- **Varios objetivos:** se mueve primero quien va delante, así que dos criaturas en línea recorren toda la distancia sin chocar entre sí.
- **Turno:** ser empujado en tu turno ya no cuenta como tu movimiento ni bloquea las técnicas de turno completo.
- **Monk's Active Tile Triggers:** deshacer un cruce de barrera o rebobinar una escena no vuelve a activar la trampa. Las trampas siguen activas en los movimientos normales, los empujes y los intercambios.
- **Multilevel Tokens:** si empujas la copia de un token en otra planta, se mueve el token original.
- **Boogie Woogie:** el intercambio se envía como teletransporte.

## 3.36.0 - Dominios probados de principio a fin y recibo de RCT

### Dominios
- En un combate que no está vinculado a una escena, el choque de dominios ahora avanza: el perdedor encoge 15 pies por ronda y cae cuando toca. Antes se quedaba abierto hasta agotar su minuto.
- **0.2 Second Expansion** termina con el turno de quien la usa también sin DAE.
- Si quien mantiene un dominio cae inconsciente o muere, el DJ recibe un botón para cerrarlo. El manual no dice si termina, así que el módulo no decide.

### RCT
- Cada curación dice quién curó, a quién, cuántos puntos de golpe, cuánta EM costó y cuánto queda en la reserva. Vale para curarte y para curar por toque.

## 3.35.0 - Dotes con regla clara

### Ataques con tu arma
- **Great Weapon Master**, **Charger**, **First Strike**, **Sentinel** y **Opportunistic Blow** atacan con el arma cuerpo a cuerpo que llevas equipada: su daño, su característica y su bonificador mágico. Con varias armas preguntan cuál. Charger pregunta si te moviste 10 pies en línea recta.
- **Bloodlust** solo mejora los ataques contra la criatura marcada, y suma el dado de daño.

### Se encienden solos
- **Combat IQ**, **Dowsing Vibrations**, **Flying Nimbus**, **Squall**, **Dueling** e **Improved Dueling** se activan mientras se cumple su condición.
- **Combat IQ** suma además la competencia a todas las salvaciones y ofrece la Inteligencia al daño una vez por ronda.

### Más automatización
- **Sapping Roots** roba 1 EM por cada criatura que dañas. **Judgeman Release** penaliza cada ataque contra ti y retira las penalizaciones al terminar.
- **Laugh Track** da desventaja contra tus técnicas a 30 pies. **Scorpion Tactics** suma tu modificador y tiene su reacción y su agarre.
- **Improved Cursed Energy Output** permite 1, 2 o 3 EM extra en todo rasgo que admite EM adicional.
- **Healer** suma los Dados de Golpe del objetivo, una vez por descanso. **Dragon Pulse** da los puntos de golpe temporales por criatura.
- **Instant Manifestation** y **Meant to be Expendable** devuelven todo el daño desde la tarjeta. **Overclock** reduce el daño.
- **Lasting Laughs** y **Shrine of The Gods** alargan su efecto. **Cloak of Invisibility** incluye Sky Armor desde el nivel 3.
- **Bites the Dust**, **Absolute Perspective** y, contra espíritus malditos, **Fog of Exorcism** piden la salvación con desventaja.

## 3.34.0 - Bolsas de sangre, Blood Production y Technique Storage

### Bolsas de sangre (Blood Manipulation y Rot)
- Cada bolsa guarda su sangre, cuándo se llenó, el tiempo fuera de la nevera y si está en una. A los cinco días fuera se estropea y el módulo la retira.
- Al terminar un descanso largo, el módulo ofrece llenar una: $100 y puntos de golpe hasta tu bonificador de competencia, si te queda sitio.
- «Ver cada bolsa», en la tabla de la técnica, las enumera y permite refrigerarlas o tirarlas.
- La sangre que ya tenías se conserva sin fecha. No caduca hasta que elijas contar sus cinco días.
- **Rot** también paga con bolsas. Antes solo podía Blood Manipulation.
- **Blood Production** guarda sus 10 PG de sangre y paga antes que las bolsas.

### Otras técnicas
- **Crimson Rain** derriba si tienes Convergence.
- **Piercing Blood** se rechaza mientras Wing King Imitation está activo.
- **Contagious Luck** gasta tu uso de Great Luck.
- **Technique Storage**: con el espíritu invocado, cada copia tiene tantos usos adicionales como tu modificador de EM.

## 3.33.0 - Infinity, Light Constructs y rituales

### Limitless
- **Infinity** tira su d6 sola contra cada ataque que impacta y cada salvación, y quita a quien la lleva de lo que detiene (con Midi-QOL). Usa 4, 3 o 2 según el nivel, y ventaja al esquivar.
- Deja pasar los golpes seguros, los ataques cuerpo a cuerpo de Domain Amplification y, antes del nivel 6, el veneno y a los atacantes que no ves. El ajuste «Tirar Infinity automáticamente» lo desactiva.
- **Spatial Skirmishing** se usa una vez por turno y atrae al objetivo.

### Dark and Light
- **Hyperspeed** ofrece su teletransporte de 10 pies tras un impacto cuerpo a cuerpo con el Light Construct.
- **Maximum: Light Speed** pregunta cuántas cosas atravesaste, tira una salvación por cada una y aplica el daño. Con Light Speed Versatility son 10 en vez de 20.
- Con Maximum Output, Light Speed hace fallar a las criaturas con menos Constitución que tu puntuación de EM, y **Dark Vortex** tira la tabla de extremidades por cada criatura a 5 pies que falla.
- **Dazzling Glare** aplica la desventaja al ataque.

### Ten Shadows
- Cuando cae el shikigami de un ritual, el DJ recibe una tarjeta con quién le hizo daño y quién estuvo a 50 pies, y un botón para marcarlo como domado.

## 3.32.0 - Una operación, un gasto

### Doble clic y peticiones repetidas
- Dos clics seguidos en la misma actividad gastan y se ejecutan una sola vez. También dos acciones distintas pulsadas a la vez en el mismo turno.
- El límite por turno se comprueba otra vez al confirmar el diálogo, por si se gastó mientras estaba abierto.
- Dos jugadores con el mismo personaje comparten la acción, la acción adicional y los ataques del turno. Una recarga en mitad del turno los conserva.
- Con dos DJ conectados, lo que pide el que no es el activo llega al activo. Antes, empujar o sellar desde el segundo DJ no hacía nada.

### Deshacer
- Deshacer el gasto de EM devuelve lo que gastó **ese** uso: la acción o la reacción, su límite, su reacción extra y su contador. Lo que hiciste después se queda.
- Antes se restauraba una copia completa de los límites, y eso devolvía también usos posteriores.

### Economía de acciones
- Diez actividades que «reemplazan un ataque» gastan un ataque y no quedan libres: aguijón de Scorpion Hair, Drill Hair, Helicopter Hair, Croquembouche, Drill Claws, Air Brush, Shooting Star, Vermin Techniques, Divine Storm Sovereign y Contractual Control.
- Siete límites nuevos: Savage Attacker, Unerring Blows, Croquembouche, Drill Claws, Air Brush, los cubos de Transmute Aether y las tres líneas de Wing King Imitation.

## 3.31.0 - Reduced Output por origen

### Reduced Output
- Cada causa guarda sus propios niveles: sobreuso de Maximum Output, Sealing Cube, Soul Punch, burnout y ajuste del DJ. El efecto muestra de dónde viene cada nivel y cuándo termina.
- Pasar minutos sin gastar EM recupera solo el sobreuso. Antes también borraba los seis niveles de Sealing Cube.
- **Sealing Cube** pregunta si sellas el output de la criatura atrapada. Al terminar el cubo se van sus niveles y quedan los demás.
- **Maximum: Soul Punch** aplica un nivel por golpe que hace daño, hasta tu modificador de EM en cada objetivo, hasta un descanso.
- Los personajes que ya tenían Reduced Output conservan su total.

### Efectos que caducan durante el combate
- DAE marca los efectos caducados y los conserva hasta que acaba el combate. El módulo ahora los termina en su momento: dominios, agotamiento del burnout, venenos y puntos de golpe temporales de técnicas.
- Un descanso termina los efectos del módulo que duran menos que él, aunque no avances el reloj.

### Reglas
- **Beguiling Tactics** sigue el texto actual de V.6: la salvación cuenta una vez por ronda para cada criatura.

## 3.30.0 - Límites por turno, contadores y dotes de combate

### Una vez por turno o ronda
- En combate, el módulo rechaza el segundo uso de 69 actividades que las reglas limitan por turno o ronda, antes de cobrar EM. Entre ellas: Kaichi, Rotten Blood, Divergent Flow, Barbed Claws, Living Bomb, Martial Prowess, Crusher, Slasher y Curse Restoration.
- Las opciones de un mismo rasgo comparten el límite. Evening Moon Sword Drawing lo cuenta por criatura. Earth Dragon Soul permite dos.
- Deshacer el gasto de EM devuelve también el uso. El ajuste «Limitar los usos por turno y ronda» lo desactiva.
- Electric Energy ya tenía su límite: su nota decía por error que lo revisaba la mesa.

### Contadores
- **Black Bird Manipulation** cuenta cuervos y palomas: imbuir, domar, convertir, curar con una paloma, Bird Strike y Black Mahakala cambian la cuenta.
- **Nyoi Staff** cuenta sus cargas, y el rayo tira 1d12 por cada una y las gasta.
- **Boogie Down** y **Tool Mastery** usan primero sus reacciones extra, así que la reacción normal queda libre.
- **Poisoner** guarda las dosis como usos del objeto. Una actividad nueva prepara la tanda. Empieza sin dosis.
- **Shears of Three Fates** tira la salvación de muerte al empezar el turno del objetivo, cuenta éxitos y fallos, suma el agotamiento y aplica la muerte o la inmunidad de 3 días.

### Dotes
- **Sharpshooter** ignora la cobertura y el alcance largo, y **Gunner** la desventaja a 5 pies (con Midi-QOL).
- **Piercer** ofrece repetir el dado más bajo una vez por turno. **Durable** aplica el mínimo de los Dados de Golpe.
- **Grappler** tira la prueba para inmovilizar, apresa a ambos y los libera cuando termina el agarre.

### Valores que se escribían a mano
- **Combat Tool Improvement** pregunta el tamaño de la herramienta y calcula la CA o los dados, con los bonificadores de la herramienta y Tool Mastery.
- **Maximum: Black Seance** toma los PG de la criatura muerta. **Lifeblood** convierte en curación la siguiente técnica de Rot y suma su curación extra.
- **Evening Moon Sword Drawing** usa el dado del arma con la que atacaste. **Faster Throws** elige solo la acción que te queda. Con Midi-QOL, lanzar con la acción adicional gastaba la acción: corregido.

### Mapa
- **Lapse Blue: Maximum Output** mueve su esfera hasta 30 pies con las criaturas atrapadas. Desde el nivel 11, fallar por 5 o más también apresa.
- **Ryu** inicia sus diez minutos al invocarlo, de uno en uno, y termina si caes a 0 PG. El manual no trae su bloque de estadísticas, así que el DJ sigue colocando el token.

### Interno
- Las reglas nuevas están en `jjk5e-limit-rules.mjs` y `jjk5e-limit-wiring.mjs`. Dos bloques salieron de `jjk5e.js`: `jjk5e-sheet-wiring.mjs` y `jjk5e-save-margins.mjs`.

## 3.29.0 - Empujones, repetición de tiradas y terreno difícil

### Empujar y atraer
- Cuando una técnica empuja o atrae a una criatura, el módulo mueve su token. Tiene en cuenta la EM gastada, el nivel y la mitad de distancia si supera la salvación.
- El movimiento se detiene en los muros, en el borde de la escena y antes de un espacio ocupado. Si choca, la tarjeta ofrece al DJ un botón con el daño del choque y derribado.
- Lo usan 26 actividades: Reversal Red, Lapse Blue, Offensive Infinity, Dark Vortex, Blast Away, Wind Scythe, Flash Flood, Sound Blast, Gnarled Fist y otras. Hundred Leg Catastrophe y United Front preguntan si empujan o atraen.
- **Ground Control** suma sus opciones de terreno difícil y ola de tierra. **Massive Push** suma su empuje.
- El ajuste «Mover a las criaturas empujadas o atraídas» lo desactiva.

### Repetir tiradas
- **Reversion** y **Caesura** ofrecen las últimas tiradas que pueden repetir y tiran de nuevo. Reversion suma su bonificador. El DJ recibe en privado si el nuevo resultado impacta o supera la salvación.
- **Enhanced Reversion** cobra su 1 EM y se detiene en tu bonificador de competencia por ronda. «Repetir con ventaja» se aplica a la próxima Reversion.
- **Prograde:** Certain Defeat impide ganar ventaja y repetir tiradas. Certain Victory quita la desventaja y tira tres d20 con ventaja.
- **One In A Billion**, **Cutting Edge** y **Pyrokinesis** repiten solos los dados bajos de daño.

### Terreno difícil
- Collapse, Erupting Volcanoes, Storm Creation, Mass Disintegration, Spiderweb, Typhoon y otras áreas quedan marcadas como terreno difícil en el mapa. También cuatro dominios.

### Fallar por 5 o más
- **Stillbirth Colony** aplica el colapso del cuerpo. Heat Extinguishment y Dehydration ya lo hacían: su nota decía por error que era tarea del DJ.

### Notas
- Electric Energy, Lightning Body, Divine Dogs, Sunder y Coup de Grace explican qué hace el módulo y qué queda a la mesa.

### Al actualizar
- Actualiza los objetos de los personajes con el botón del chat.

### Pendiente de comprobar en Foundry
- Todo se probó en el emulador. La guía está en `docs/testing/prueba-en-vivo-3-29.md`.
## 3.28.0 - Técnicas sin cálculos a mano y tokens propios

### Técnicas que se hacían a mano
- **Guided Control** pide el arma, la armadura o el escudo que imbuyes. El +2 al ataque, el dado mayor y el +1 por EM de Combat Tool Improvement van solo en esa arma; una armadura gana +1 CA. Antes el +2 se sumaba a todas las armas.
- **Technique Ignition** sube un grado los dados de daño de técnica y suma el modificador de EM de quien la lanza. Si dura el minuto completo, aplica Extinguishment y baja el máximo de EM hasta un descanso largo.
- **Strong Destiny** tiene la actividad «Reforzar el próximo Fate»: cada EM alarga los próximos Fates 1 minuto, o 1 hora desde nivel 11.
- **Almighty Swarm** une los enjambres a 5 pies: suma puntos de golpe y dados, y aumenta el tamaño. Los demás quedan ocultos y siguen contando para el máximo.
- **Voracity** abre una ventana con las habilidades de la criatura muerta. La elegida se añade a tu ficha y se quita sola al terminar. **Regurgitation** ofrece las que ya robaste. Los límites se comprueban antes de cobrar.
- **Seance** usa la CD del humanoide muerto. **Leg Aegis** y **Pain Killer** retiran sus puntos de golpe temporales al terminar. **Pain Killer** quita el daño continuo.
- **Critical Focus** y los demás rasgos de Ratio suman sus dados de crítico a todos los ataques, no solo a los de arma cuerpo a cuerpo.
- **Love Rendezvous** ajusta el dado de la colisión al tamaño del objetivo.

### Tokens
- 22 criaturas que compartían el icono de su técnica tienen un token propio, dibujado para el módulo: Kitsune, Inari, Ink Wolf, las marionetas, las criaturas de Orochi, los Dregs y otras.
- En un mundo existente cambia solo la imagen que venía con el módulo. Las que haya puesto la mesa se quedan. Los tokens ya colocados en una escena no cambian.

### Iconos
- Todos los iconos de técnicas, dominios, objetos, clases, shikigamis, macros y estados propios se dibujaron de nuevo con el estilo de los tokens: 486 en total. Cada arma muestra su forma y cada técnica su propia imagen.
- Los dominios llevan un anillo cerrado con ocho puertas. Los objetos que solo cambian de grado muestran de uno a cuatro puntos, o una estrella si son de grado especial.
- Los yenes usan el mismo trazo. Los estados de D&D (derribado, aturdido y demás) conservan el icono del sistema.
- Los archivos conservan su nombre, así que los mundos existentes los muestran al actualizar.

### Emulador
- Aplica los encantamientos al objeto y a sus actividades, los efectos sobre la CA y sobre listas de resistencias, el daño base del arma y los bonificadores de ataque y daño del personaje.

### Código
- Unas 800 líneas de `scripts/jjk5e.js` pasan a cinco módulos: ayudas comunes, RCT, áreas, dotes y números de técnicas. No cambia su comportamiento.

### Al actualizar
- Actualiza los objetos de los personajes con el botón del chat. Si alguien tenía activo el efecto antiguo «Imbued tool», bórralo y vuelve a usar Guided Control.

### Pendiente de comprobar en Foundry
- Todo se probó en el emulador. La guía está en `docs/testing/prueba-en-vivo-3-28.md`.
## 3.27.0 - Dotes automáticas, armas malditas y prueba en vivo

### Dotes y rasgos que se hacían a mano
- **Daño:** Elemental Adept, Offensive Output, Blessing of Combat, Technique Release, Elemental Bomb y Condensed Decay se suman solos a la tirada. Kamikaze, Rock Squad, Massive Push y Double Up tienen su actividad.
- **Resistencias:** Elemental Adept, Scarlet Rot (a nivel 18, la inmunidad cuenta como resistencia) y Poisoner las ignoran al aplicar el daño.
- **Ventaja:** Greater Foresight tira 3d20, Mounted Combatant compara tamaños y Shifting Form cuenta contra agarrado y apresado. This Body Is Mine y Worshipper of Kalyan dan ventaja en la próxima tirada.
- **Defensa y costes:** Extreme Inverse, True New Shadow Style, Reduced Harm, Sealing Cube, Medium Armor Master, Bulk Buyer, Highest Output Alive, Quick Tongue y Technique Storage.
- **Cleansing of Purity:** los Moon Dregs invocados suman tu modificador de EM a la CA, la Fuerza, la Destreza y la Constitución.
- **Cursesight** suma el +5 de Cursed Energy Perception y el bonificador de Greater Cursesight.
- **Piercer** añade su dado en los críticos.

### Armas malditas
- Basic, +1, +2, +3, Cursewrought, Saturated y Returning Weapon piden elegir un arma de la ficha al recibirlas y la convierten.
- **Cursed Enhancement** pide el arma y le da el bonificador durante 1 hora. Antes solo gastaba la EM.

### Dotes clasificadas
- Las 153 dotes sin clasificar indican si son automáticas, parciales o manuales, y qué hace la mesa.

### Español
- 633 nombres de actividades de dotes, clases, equipo, razas e invocaciones se muestran en español en la ventana para elegir actividad.

### Compatibilidad
- Midi-QOL 14.7.4 figura como versión verificada en el emulador. Se dejan de leer dos campos antiguos de Midi.

### Emulador
- Ahora lanza los hooks V2 de ataque y daño, como dnd5e 6. Antes no lo hacía, así que esas reglas del módulo solo tenían pruebas sueltas. Con el cambio no apareció ningún error.

### Al actualizar
- Actualiza los objetos de los personajes con el botón del chat. Las armas malditas que ya estén en una ficha se convierten al volver a añadirlas.

### Pendiente de comprobar en Foundry
- Todo se probó en el emulador. La guía de 20 minutos está en `docs/testing/prueba-en-vivo-3-27.md`.
## 3.26.0 - Invocaciones del manual, equipo y salvaciones según su causa

### Invocaciones
- 20 criaturas nuevas con las estadísticas del manual: Moon Dregs, Sun Dregs, Fang y Head of Orochi, Yamata no Orochi, el compañero de Shikigami User, enjambre de insectos, ooteca, Cursed Centipede, Minor y Major Star Shikigami, Kitsune, Inari, Ink Wolf, Ink Crow, Cursed Crow y las cuatro marionetas.
- Su técnica o dote las coloca en el mapa, cobra la EM y les da tu bonificador de competencia, tus puntos de golpe y tu CD. Antes había que crear cada criatura a mano.
- El límite de criaturas a la vez puede ser una fórmula y se comprueba antes de cobrar.
- Tyrant Shikigami, Domineering Shikigami, Enduring Shikigami, Fang Versatility y las mejoras del compañero cambian la criatura invocada.

### Shikigami de Ten Shadows
- **Round Deer y Chimera Agito** curan a un aliado o a sí mismos. Con Midi-QOL y un enemigo seleccionado, curaban al enemigo.
- Los rasgos que solo eran texto tienen su actividad o su efecto: derribos tras una carga, cobertura, regeneración, Lingering Hatred, Flood y Mourning Roar, entre otros.
- Las copias que ya están en el mundo se actualizan solas una vez. Las que editaste a mano se respetan.

### Salvaciones con ventaja o desventaja según su causa
- **Prayer Beads** (asustado y hechizado), **Necklace of Adaptation**, **Restrained Body**, **Rotten Blood** y **Spiritual Nature** (envenenado): la ventaja solo cuenta contra esas condiciones.
- **Sorcerer Killer** (15 pies) y **Sorcerer Hunter** (10 pies): ventaja contra técnicas usadas cerca.
- **Malevolent Cursed Energy:** ventaja o desventaja según el nivel o VD de la criatura, y desventaja contra tus salvaciones si elegiste ese perjuicio.
- **Flower Field y Bouquet:** desventaja en las demás salvaciones de la criatura hechizada.
- **Warstaff:** se añade Foresight 2 s, con ventaja en salvaciones contra esa criatura.

### Equipo, clases y razas
- Se revisaron los 45 objetos, 56 rasgos de clase, 20 de raza y 16 trasfondos que quedaban sin clasificar. Ya no queda ninguno: cada uno indica si es automático, parcial o manual, y qué hace la mesa.
- Reciben actividades o efectos, entre otros, Cursed Battery, Eternal Peach, Kamutoke, las figurillas, Staff of the Python, los collares, las armas con efecto al impactar y las reacciones que reducen daño.
- **Paper Fan:** la velocidad 0 de Retribution ahora se aplica.

### Nombres
- 294 actividades que se llamaban solo «Action», «Special» o «Reaction (2 CE)» dicen qué hacen: «Action (4 CE): DEX save, 6d8 cold, restrained». El coste sigue en el nombre y las de técnica están traducidas.

### Al actualizar
- Los mundos que ya usaban el módulo reciben las criaturas nuevas y los rasgos corregidos la primera vez que entra el DJ. Tablas y macros no se tocan.
- Cursed Battery y Perfume of Bewitching cambian de tipo de objeto. Quien ya los tenga debe volver a añadirlos desde el compendio.

### Pendiente de comprobar en Foundry
- Todo se probó en el emulador, no en una mesa. Falta ver en vivo la colocación de las invocaciones por un jugador sin permisos, la curación de Round Deer con Midi-QOL y las salvaciones con ventaja en su ventana.
## 3.25.3 - RCT y dotes según el manual

Lectura de las 397 dotes y de los rasgos de RCT contra V.6 y Creeps and Curses, y uso de cada actividad en el emulador.

### Con un enemigo seleccionado (Midi-QOL)
- **RCT:** Heal de la reserva cura a quien lo usa. Antes, con el enemigo aún seleccionado, la curación iba al enemigo y la EM y la reserva se gastaban igual. Desde nivel 10 sigue curando por toque a un aliado seleccionado.
- **Reacciones y mejoras propias:** Defensive Duelist, el escudo de Improved Cursed Energy Output, Swift Dodge, Major Precognition, All Things I can Handle, Sharp Eyes, Tunnel Fighter, Great Luck, Scavenger, You Lost to a Monkey, Quick Inversion, Divine Protection, Blood Spear y Spiritual Nature se aplican a quien las usa y no al enemigo.

### Elegir una opción
- Blessing of the Hydra, el efecto elemental de Cursed Energy Trait Mastery, Malevolent Cursed Energy, Fate Manipulation, Get Twisted y Crippling Mark preguntan qué efecto aplicar. Antes Midi-QOL los aplicaba todos a la vez (22 en Hydra, 7 en Fate).
- Fate Manipulation cobra 2 EM más por cada Destino adicional elegido. Cerrar la ventana no gasta nada.

### RCT
- El daño radiante de Reverse Technique Understanding y Mastered Reverse Technique cobra 1 EM por cada 10 PG que saca de la reserva. Antes solo cobraba la primera.

### Efectos equivocados
- **Soul Alteration:** curarse como reacción ya no te deja incapacitado.
- **All Seeing** da vista ciega en lugar de cegar. **Athlete** ya no derriba. **Maximum: Shatter** rompe una extremidad en lugar de apresar. **Arms of the Giant** reduce la velocidad a la mitad.
- **Wing King Imitation y Maximum: Wing King:** la velocidad de vuelo es la mitad de la de andar ya cuadruplicada. Antes era el doble.
- **Fighting Words:** la desventaja solo cuenta contra criaturas distintas de quien usó la palabra.

### Partes que faltaban
- Pressurization, Antigravitational Flight y Air Brush aplican su vuelo o su CA. Smooth (rasgo, maestría y versión definitiva) suma la CA de la reacción.
- Bouquet pide la salvación de Flower Field y hechiza. Cursed Seal Expert tiene Crippling Mark. Emotional Melodies separa el inicio (5 EM, concentración) de la salvación de cada ambiente.
- GG True Warstaff, Croquembouche y Gnarled Fist tienen su ataque. Judgeman Release acumula la penalización. Maximum: Panacea deja a la criatura en 10 PG. Tides of Harmony tiene su uso gratuito por descanso largo.
- **Healing Incompatibility:** 1, 2 o 4 usos según el nivel y ventaja en salvaciones de muerte.
- **Ultimate Cursed Energy Trait:** un efecto por rasgo. Rough y Elemental suman la puntuación de EM al daño, Smooth reduce daño por esa puntuación, y ninguno se acumula con la versión anterior.
- **Survivor** se activa solo al bajar a la mitad de los PG.
- Maximum: Deadly Ratio tira la extremidad perdida.

### Números, áreas y tiempos
- Block Strike suma el modificador de EM. Immortal Jellyfish da 10 PG temporales por EM desde nivel 11. Inspiring Leader suma Carisma. Imbued Weapon suma un dado por carga. Cursed Energy Slash usa tantos dados como tu modificador de EM y tiene su línea de 30 pies.
- Maximum: Love Train (línea de 200 × 20 pies), Dragon Pulse (radio de 120 pies, como acción) y Cursed Lotus (radio de 10 pies) usan su área.
- Los aturdimientos de Dragon Pulse y Sword of Retrograde duran hasta el final de tu siguiente turno.
- Soul Punch, Wu Gong, Parfait Singulier, Poisonous Weapon, la garra maldita y Unstoppable Legion ya no gastan la acción. La garra solo cuesta EM si el sangrado es necrótico.
- Charger, Great Weapon Master, Sentinel, First Strike y Opportunistic Blow son ataques con arma, no de técnica maldita.

### Pruebas
- `tests/emulator-3-25-3.test.mjs` cubre RCT en niveles 5, 10, 17 y 20 con y sin Midi-QOL, las elecciones, los objetivos y los datos corregidos.
- El emulador aplica ahora el escalado al tirar daño y curación, igual que dnd5e. Antes todas las tiradas salían sin escalar.

## 3.25.2 - Técnicas innatas según el manual

Lectura completa de los 505 rasgos de las 81 técnicas e inversiones contra el texto de V.6, Creeps and Curses y Reversals.

### Opciones que faltaban
- **Explosive Flesh:** Guerilla Tactics permite explotar cualquiera de las cuatro partes del cuerpo, con su coste de EM y PG y el derribo. Antes solo estaba la pequeña y no cobraba PG. Living Bomb añade diente/dedo, oreja/nariz y brazo/pierna.
- **Star Rage:** Virtual Mass Decrease también se activa como reacción. Desde 6 reducciones da Evasión, ventaja en Destreza, CA y el cambio en Fuerza. Amplía el crítico cuerpo a cuerpo.
- **Rot:** Blood Soak tiene su golpe sin armas de 2d6 + mod. de EM de ácido.
- **Centipede Shroud:** el segundo ciempiés del nivel 11 suma +3 CA.
- **Fate:** Fate Control (8 EM, 1 minuto) y el ritual de una semana, que no cuesta EM, son actividades distintas.

### Efectos incompletos
- **Paralyzing Gaze:** el dominio también resta a las tiradas de ataque.
- **Straw Doll Technique:** el dominio aplica el sello de Improved Resonance.
- **Solo Forbidden Zone:** Hallowed Zone suma el daño de Ritual Zone al máximo de EM.
- **Disaster Storms:** Divine Storm Sovereign incluye los efectos de Storm Creation. El bono de EM va solo al daño de relámpago o trueno contra una criatura dentro de la tormenta.
- **Fa Jin:** la línea de Fist of Absorbing Power también da Jin negativo, que ahora resta en ataques a distancia.
- **Illusive Mirage:** Cursed Illusion da desventaja en salvaciones de INT, SAB y CAR desde el nivel 6.
- **Black Box:** Perfect Cube ciega a quien queda dentro, como Dark Cube.
- **Idle Transfiguration:** el dominio y Soul Splitting Weapon reducen también los PG máximos.

### Efectos que hacían de más
- **G Warstaff y Fate:** Foresight, Storyboard Dominion y Destined Foe solo cuentan entre quien los usa y la criatura marcada. Antes toda la mesa ganaba ventaja.
- **Cursed Transmutation:** Immutable ya no da ventaja en todas las salvaciones.
- **Cursed Corpse Creation:** Cooperative Tactics vale para un ataque o una salvación.
- **Duraciones:** Blurring e Inverse Ratio duran tantas rondas como tu mod. de EM.
- **Maximum: Sacrifice, Storm Creation, Depletion Zone y Comedic Foil:** superar una salvación ya no termina el efecto.

### Reglas corregidas
- **New Shadow Style:** Interception no gasta la reacción.
- **Heart Catch:** la salvación repetida de Fine Line es de Destreza.
- **Tool Manipulation y Disaster Verdure:** Creature Manipulation repite la salvación al recibir daño y no cada turno. Flower Field la repite al recibir daño en vez de terminar sin más.
- **Dark and Light y G Warstaff:** la barra de luz, la de oscuridad y el Warstaff atacan como armas cuerpo a cuerpo y usan Ataque adicional.

### Para la mesa
- En personajes ya creados hay que pulsar **Actualizar automatización**.

## 3.25.1 - Técnicas innatas en combate

Auditoría de las 81 técnicas e inversiones con su lista completa de rasgos, usados en orden dentro de un combate del emulador. Salieron fallos que no se ven al probar cada rasgo por separado.

### Corregido
- **New Shadow Style:** su Simple Domain de nivel 1 solo ponía un icono. Ahora crea la barrera real de 15 pies, gratis, con sus PG, y permite Interception.
- **Comedian:** Deadpan no se podía usar nunca, porque Straight Man no llegaba a quien lo lanzaba. Ahora lo recibe y lo pierde al terminar la concentración.
- **Shadow Killer:** Pass Without Trace también te afecta a ti.
- **Blazing Courage y Cursed Cannon:** repetir Ignition, Freezing Resolve o Dessert Deluge con otra cantidad de EM sustituye el efecto anterior. Antes se sumaban.
- **Aviso equivocado:** con Intangibility activa, el módulo decía que habías roto un voto. Ahora nombra el estado que bloquea la acción.

### Para la mesa
- En personajes ya creados hay que pulsar **Actualizar automatización** para recibir los cambios de New Shadow Style, Comedian y Shadow Killer.

### Emulador
- `tools/emulator/kits.mjs` juega cada técnica entera en combate, con fichas, diálogos y descansos.
- El emulador devuelve las acciones de Midi-QOL al empezar el turno, aplica los efectos activos a los datos, hace pasar el tiempo y respeta los hooks previos a la creación.

## 3.25.0 - Strategist, manos de Heart Catch y yenes japoneses

### Strategist
- **Technique Creativity vale para todas las técnicas.** Antes solo aceptaba las que Foundry guarda como hechizo: las inversiones, las dotes de técnica, las reacciones y los lanzamientos al golpear quedaban fuera. Se suman 362 combinaciones comprobadas de técnica y modificación.
- **Las diez opciones están en la barra del grimorio.** Cada una abre la lista de técnicas compatibles con su coste.
- **Twinned, Careful y Heightened preguntan a quién afectan** cuando los objetivos marcados no lo aclaran. Careful ya puede protegerte a ti, como permite V.6.
- **Quickened con Midi-QOL** gasta la acción adicional y respeta si ya la usaste. **Subtle** evita el bloqueo de Midi por silencio o por no poder gesticular.
- **Extended** alarga también el efecto aplicado desde la tarjeta sin Midi y los que crea el módulo (Flowing Red Scale, Golden Week, Storm Creation y Sunny Day).
- **Distant** cuenta en las distancias que mide el módulo (Cursed Spirit Absorption, Rumination, Summon Dispelling, Light Fall y Antigravity Shield).

### Heart Catch
- **Las Love Hands son criaturas con su token.** Al crearlas aparecen dos constructos medianos con la CA y los PG de V.6, que se pueden seleccionar y atacar. Recibes una décima parte de su daño. Una mano a 0 PG desaparece y, cuando caen las dos, termina el efecto. Usarlo otra vez sustituye la pareja. Depende del ajuste de invocaciones.
- Los golpes usan tu dado de artes marciales y llegan 5 pies más allá de las manos: 20 pies, o 35 desde el nivel 3.
- Handy pasa de «yo mismo» a 35 pies y Hand Shield de 15 a 35.

### Idle Transfiguration
- Long Arms alarga también Transfigure, que V.6 mide con tu alcance cuerpo a cuerpo.

### Clases
- Scout, Strategist, Shikigami User y Support Specialist son competentes con pistolas, como dice V.6.

### Yenes

- **Yenes en lugar de monedas de D&D** (ajuste del mundo «Yenes japoneses en lugar de monedas de D&D», activo por defecto): las cinco monedas de dnd5e pasan a ser monedas de ¥1, ¥10 y ¥100 y billetes de ¥1.000 y ¥10.000, con sus propios iconos. Las cantidades guardadas no cambian.
- **Con Currency Manager (DnD5e):** JJK5e pone su perfil Custom con los valores del yen (1, 10, 100, 1.000 y 10.000) y deja que ese módulo haga las conversiones. JJK5e solo cambia los nombres y los iconos. Sin Currency Manager, JJK5e hace también la conversión.

### Para la mesa
- En personajes ya creados hay que pulsar **Actualizar automatización** para recibir los alcances nuevos. La competencia con pistolas se marca a mano en el arma de los personajes existentes.
- El emulador usa copias de los objetos, como dnd5e y Midi-QOL. Antes daba por fallidos todos los lanzamientos modificados.
- Prueba en Foundry en vivo pendiente.

## 3.24.2 - Arreglos de la primera sesión

- **Cursed Strike ya no se tira solo.** Midi-QOL emparejaba cada ataque con arma con la única otra acción compatible del objeto, que era Cursed Strike. Ahora está marcada como no compatible y las armas existentes se actualizan al cargar el mundo.
- **PNJ y PJ muertos al cambiar de escena:** al entrar en una escena, el GM quita los estados de muerto o inconsciente que puso el módulo a quien tiene PG por encima de 0. Antes solo se revisaba al crear un token. Cada estado guarda ahora por qué se puso (PG antes y después), y el Inspector avisa de las marcas sobrantes, también en PNJ sin rasgos de JJK5e.
- **Alas de Alteration:** suman +2 a la CA mientras el token está a 15 pies de altura o más (4,5 m), como dice V.6.
- **Perfect Form:** el golpe desarmado de armas naturales usa Fuerza y suma su modificador (antes usaba la característica de lanzamiento y no sumaba nada). Stirring (1d12) y Awakened (2d8) tienen por fin su ataque. Los tres pasan a parciales con una nota de lo que queda a mano.
- Prueba en Foundry en vivo pendiente.

## 3.24.1 - Compatibilidad con módulos de Foundry 14

- Calendaria actualiza la privacidad de las notas de pactos aunque la fecha no cambie y conserva la referencia si falla la eliminación.
- Token Magic FX sincroniza las auras en orden y descarta efectos vencidos o suprimidos. Sequencer conserva las capas vigentes del dominio.
- Monk's TokenBar evita solicitudes duplicadas para el mismo objetivo y rechaza datos inválidos.
- El diagnóstico del GM incluye los módulos activos, admite la API alternativa de FXMaster y aísla errores al consultar integraciones.
- Arranque probado con un perfil simulado de 28 módulos. Pendiente validar los complementos reales en una partida multijugador.

## 3.24.0 - Auditoría con emulador: workflows de Midi, reserva de RCT y avisos

- **Midi-QOL:** los workflows vuelven a terminar. El enlace de la tarjeta de EM devolvía `false` en `midi-qol.postCleanup` cuando no había EM comprometida, y Midi repetía el final del workflow hasta su límite de 250 transiciones. Ahora se lanzan las actividades encadenadas (Maximum: Railgun, Hundred Leg Catastrophe, Maximum: Granita Lusso, Bird Strike y otras 15), `RollComplete` se dispara una vez y Midi ya no registra el error «exceeded 250 iterations».
- **Support Specialist:** al bajar de nivel 5, o al perder Reverse Cursed Technique, desaparece la reserva de curación que el módulo concedió. Se conserva si el RCT viene de un breakthrough, del Heavenly Pact o de un avance.
- **Acciones adicionales:** Distract, Sunder, Coup de Grace y Charge avisan de que la regla opcional está desactivada, en vez de culpar al estado del personaje.
- **Avisos:** diez avisos con texto fijo pasan a `lang/en.json` y `lang/es.json` y explican qué falta (Interjection, Run Away, Crescendo, Mass Impact, Gavel Improvements y otros).
- **Emulador** (`tools/emulator`): Foundry 14 + dnd5e 6.1.2 + Midi-QOL 14.7.4 en Node para probar el módulo sin abrir Foundry: uso de actividades, subidas de nivel, fichas, descansos y combate. `node tools/emulator/audit.mjs` repite la auditoría completa.
- Prueba en Foundry en vivo pendiente: con Midi-QOL, un ataque de Maximum: Railgun que impacte debe lanzar su salvación.

## 3.23.0 - Combate, energía maldita y selector de técnicas

- El motor de EM conserva los recibos duplicados para revisión y evita reembolsos ambiguos.
- Blood Manipulation permite priorizar bolsas si cubren el coste completo. Convergence exige otro turno para la segunda carga.
- Pachinko Fever inicia la resolución al vencer el evento o cerrar el dominio. Se revisan Totality, constructos de luz, copias, garras, choques de dominio y objetivos de RCT.
- El selector muestra costes, saldo previsto y automatización. Mejora la búsqueda, el historial de EM y la restauración de ventanas.
- Las bolsas se contabilizan en conjunto. Queda pendiente la comprobación multijugador en Foundry con Midi-QOL y DAE.

## 3.22.0 - Pulido y estabilidad: CI, matriz de automatización e Inspector

- **Publicación más segura:** la release espera a que la validación completa pase en el mismo commit y comprueba que el zip contenga todos los archivos que pide el manifiesto. La validación de cada PR también construye y comprueba el paquete.
- **Matriz de automatización** (`docs/matriz-automatizacion.md`): por compendio y por técnica innata, cuánto está automatizado, es nativo de dnd5e, parcial, asistido, manual o pendiente de clasificar. La CI la mantiene al día.
- **Inspector de técnicas** (menú JJK, solo GM): revisa todos los actores sin cambiar nada y exporta el informe en JSON. Detecta costes rotos, orígenes perdidos, versiones antiguas, duplicados, efectos huérfanos y técnicas sin rasgos, y dice cómo arreglar cada cosa.
- Informe completo en `docs/pulido-3-22.md`.
- Prueba en Foundry en vivo pendiente: abrir el Inspector en un mundo con varios actores y exportar el informe.

## 3.21.0 - Estabilidad en combate y selector de técnicas

- Contadores sincronizados, protección de pagos de EM y curaciones RCT simultáneas.
- Correcciones en técnicas, copias, invocaciones y cierre de dominios.
- Búsqueda, favoritos, recientes, costes, motivos de bloqueo e historial de EM en el selector.
- Pendiente validar con GM y jugador en Foundry con Midi-QOL y DAE.

## 3.20.0 - Auditoría completa del módulo

- Se revisó el módulo entero con todas las herramientas del repositorio y con comprobaciones nuevas en todos los compendios: escalado por EM, salvaciones, costes, áreas, alcances, claves de efecto y notas de automatización. La interfaz se probó en Chromium (102 casos, sin hallazgos). El detalle está en `docs/auditoria-tandas.md`.
- **Spatial Skirmishing:** el golpe suma el daño de Lapse Blue (2d8 + 1d8 por EM). Nueva acción «Red on the fist» con el daño de Reversal Red.
- **Hands of Madness:** la mano izquierda hace 1d6 psíquico al impactar; la salvación solo asusta.
- Diez rasgos cuya nota pide hacer algo a mano pasan a parciales.
- Prueba en Foundry en vivo pendiente.

## 3.19.0 - Contadores de técnica en el selector

- Las 22 técnicas con contadores propios los muestran arriba del selector, con botones que funcionan: Expectativa y puntos de fiebre (Pachinko Fever), cargas de Jin (Fa Jin), Milagros, cuervos, clavos, estrellas, núcleos y los demás. Al cambiar un contador, la tabla se vuelve a calcular sin cerrar la ventana.
- Pachinko Fever: pasos rápidos de expectativa (−10, +10, +25 y +50 %), que actualizan al momento la probabilidad de la apuesta y del jackpot. Con un evento activo aparece el botón «Jackpot: tirar 3dN» con los dados de ese evento.
- Los pasos rápidos también aparecen en el panel JJK y en las ventanas de tabla.
- Prueba en Foundry en vivo pendiente.

## 3.18.0 - Selector de técnicas más claro

- Una línea al principio explica cómo usarlo: elige una acción y pasa el ratón por encima para ver sus detalles.
- Las tablas de consulta abren plegadas y recuerdan cómo las dejaste, igual que en el panel y en las ventanas de tabla.
- Los efectos que el módulo tira o aplica solo se agrupan al final en «Se aplican solos», plegado.
- Las filas de una tabla que se pueden usar parecen botones (▶).
- La ventana se puede redimensionar desde la esquina y vuelve a abrirse con el tamaño que le diste.
- Incluye el botón de minimizar de las ventanas de tabla (3.17.1).
- Prueba en Foundry en vivo pendiente.

## 3.17.1 - Botón de minimizar en las tablas

- La ventana de la tabla de técnica tiene un botón de minimizar junto al de cerrar. Al pulsarlo otra vez, la ventana vuelve a abrirse. El doble clic en el título sigue funcionando.
- Prueba en Foundry en vivo pendiente.

## 3.17.0 - Tablas en las técnicas inversas

- Al elegir una actividad de una técnica inversa (Dark Fog y las demás), el selector de D&D5e muestra la tabla de sus usos, igual que en la técnica innata.
- El botón de tabla junto al nombre también aparece en las técnicas inversas.
- Prueba en Foundry en vivo pendiente.

## 3.16.2 - Botones de técnicas innatas

- Las acciones bloqueadas en la tabla permanecen deshabilitadas en el selector, incluso al completar la lista con la guía rápida.
- El selector descarta el segundo clic de un doble clic y comprueba los permisos, la técnica y la actividad antes de aceptar la selección.
- Se probaron los cambios de estado de Fa Jin y Pachinko Fever y los botones de las 81 técnicas en Chromium.

## 3.16.1 - Tablas de técnica en ventanas pequeñas

- El selector se ajusta al ancho disponible y vuelve a la pantalla al reducir la ventana.
- Los nombres largos, los costes y los usos restantes se adaptan al espacio de cada botón.
- El acceso a la tabla conserva los atajos de teclado de la ficha y evita activar la habilidad al abrir la tabla.
- Se ampliaron las pruebas en Chromium para comprobar los botones, los desplegables y el zoom de las 81 técnicas.

## 3.16.0 - Tablas de las 81 técnicas en Hechizos

- Al elegir una actividad de la técnica innata principal, la tabla aparece en el selector de D&D5e. Las opciones usan la selección nativa y conservan los usos del objeto.
- Un botón de tabla junto al nombre permite consultarla también en rasgos pasivos o con una sola actividad, sin activar la habilidad. El panel JJK conserva los contadores.
- Se comprueban en Chromium los accesos a las tablas y la correspondencia entre filas y actividades del compendio. Pendiente de prueba dentro de Foundry con Midi-QOL.

## 3.15.0 - Auditoría técnica por técnica

- Se revisaron una a una, contra V.6 y CT Reversals, las 72 técnicas que faltaban, en nueve tandas. El detalle está en `docs/auditoria-tandas.md`.
- **Dados por EM que no escalaban:** en dnd5e 6.1.2, una parte de daño o curación sin modo de escalado no suma dados al gastar EM extra. Treinta y una actividades (Army of the Dictator, Divine Mandate, Granite Blast, Light Techniques, entre otras) tiraban siempre el dado base. Ahora escalan.
- **Cursed Immutation:** la curación usa los PG por EM de tu RCT (nuevo dato `@jjk.rctper`).
- **Heat Extinguishment:** añade la versión como acción (2 EM) además de la reacción.
- **Stronger Explosions:** las secuelas ya no piden una salvación de DES que el manual no tiene.
- **Blind Luck (Milagro):** la reducción básica es mod. de EM d4, sin bono de competencia.
- **Dark Fog:** el máximo de EM llega a 5× el mod. a nivel 11.
- **Creature Manipulation:** desde el nivel 11 afecta a mod. de EM criaturas (mínimo 2).
- Sesenta rasgos que decían estar automatizados dejaban una parte a mano y pasan a parciales, con notas nuevas en inglés y español.
- Prueba en Foundry en vivo pendiente; la lista de comprobaciones está en `docs/auditoria-tandas.md`.

## 3.14.0 - Revisión de técnicas y choque de dominios

- **Star Rage · Mass Impact:** la velocidad del objetivo no bajaba a la mitad (3 de masa) ni a 0 (4 de masa), porque el efecto usaba una clave que dnd5e 6 no lee. Ahora usa el multiplicador de movimiento.
- Revisión rasgo por rasgo contra V.6 de Ten Shadows, Limitless, Cursed Spirit Manipulation, Idle Transfiguration y Projection Sorcery, y del choque de dominios. Las cifras coinciden con el manual. El detalle está en `docs/auditoria-3-14.md`.
- Diecinueve rasgos que decían estar automatizados dejaban una parte al DJ o a la mesa y pasan a parciales. La prueba de coherencia reconoce más formas de decirlo.
- La nota de Teleportation describe el destino, el cobro y el movimiento automáticos en cuadrícula cuadrada.
- Prueba en Foundry en vivo pendiente.

## 3.13.0 - Auditoría de estabilización

- Se contrastaron con V.6, Creeps and Curses V.3.1 y CT Reversals los dados, el escalado, las áreas y el daño en salvaciones superadas de todo el compendio, y las 77 expansiones de dominio. No hubo discrepancias. El detalle y la matriz de las 81 técnicas están en `docs/auditoria-3-13.md`.
- Revisión individual de Vengeful Spirit Manipulation, Dark and Light, Star Rage, Blood Manipulation (Convergence), RCT y los antidominios. Las mecánicas coinciden con el manual.
- Clasificación corregida: ocho rasgos decían estar automatizados y dejaban una parte a mano. Ahora son parciales: Claws Modifications, Ultimate Claws, Flower Field, Pain Killer, Critical Focus, Master of Receipts, Focus y Enhanced Creativity.
- Partial Manifestation explica lo que el módulo ya hace: cuenta las garras por turno, cobra solo la primera y las bloquea con el espíritu manifestado.
- Skill Theft (manual) e Insect Storage (parcial) declaran su estado con notas del manual.
- Pruebas nuevas impiden un rasgo «automated» con partes a mano, un rasgo de técnica sin estado y una salvación que no aplique la mitad indicada en el texto.
- Prueba en Foundry en vivo pendiente.

## 3.12.1 - Correcciones de técnicas, RCT y Simple Domain

- Se vuelven a comprobar el nivel y los rasgos al pagar una actividad. Proyección evita cobrar dos veces el mantenimiento del turno.
- Mimicry limita las copias a su forma base y comprueba los usos restantes y las otras técnicas copiadas activas.
- RCT evita cambiar de autocuración a otro objetivo durante el uso. El DJ puede confirmar una lesión física por cada 10 PG recuperados cuando el módulo identifica la curación de RCT.
- Simple Domain conserva la absorción del mismo daño de área para los ocupantes originales aunque el primer impacto destruya la barrera.
- Se añadieron seis pruebas de regresión. Queda pendiente la comprobación en una partida con Foundry, Midi-QOL y DAE.

## 3.12.0 - Acciones, técnicas innatas, RCT y dominios

Actualización conjunta de los cuatro bloques previstos para 3.9 a 3.12.

- **Acciones.** La guía y Sealed Ink indican el motivo de bloqueo, los pagos pendientes y las restricciones de energía. Los avisos de alcance y objetivos permiten ajustar la selección en el diálogo nativo. Se vuelven a comprobar los efectos antes del consumo.
- **Técnicas.** La guía muestra el grado de automatización, las notas de mesa y los rasgos pasivos pendientes de decisión. Se corrige Convergence rápida (1/2/3 EM adicionales), el control del constructo de luz, el límite por turno de Electric Energy y los límites con modificador de EM.
- **RCT.** La autocuración muestra el origen, la acción, la curación efectiva, el coste y la reserva restante. Se comprueba el destinatario al pagar. Se corrige la curación de lesiones con poca reserva y se serializan los descuentos de salida radiante.
- **Dominios.** Simple Domain absorbe golpes directos contra su creador y mantiene la absorción compartida de área. Se limpian protecciones al borrar el token de origen. Las armas imbuidas de Fire of the Heart respetan las defensas contra impacto garantizado.
- Se incluye una auditoría de 81 técnicas en el repositorio y pruebas de regresión. Queda pendiente la prueba en vivo con Foundry, Midi-QOL y DAE.

## 3.8.1 - Correcciones de RCT, combate y avisos
- Las actividades de daño radiante de Reverse Technique Understanding y Mastered Reverse Technique reconocen el pacto de energía inversa y la restricción de espíritus malditos. Se mantiene el gasto de la reserva de curación.
- Grappler solo concede ventaja automática si el origen del agarre identifica al atacante. Sin ese dato, la mesa decide la ventaja.
- Great Weapon Fighting verifica las propiedades del arma y el modo de ataque.
- Tunnel Fighter conserva las reacciones gastadas previamente. Cuando Midi-QOL registra el gasto en un ataque cuerpo a cuerpo fuera del turno, pide confirmar si fue de oportunidad antes de devolver la reacción.
- Los avisos temporales ya no sobrescriben los permanentes.
- Se añadieron seis pruebas de regresión. Queda pendiente la prueba en vivo en Foundry con Midi-QOL y DAE.

## 3.8.0 - Auditoría general contra los manuales
- Se contrastó todo el módulo con V.6, Creeps and Curses V.3.1 y CT Reversals. Se revisó el texto de 1345 objetos, el daño y su escalado por nivel, las áreas, los costes de EM, los prerrequisitos y los usos por descanso. También las 79 técnicas inversas (108 rasgos, todos presentes), las reglas de RCT y las tablas de las 7 clases.
- **Fallos reales corregidos:**
  - **Unparalleled Movement (Scout):** la velocidad extra se quedaba en +10. Ahora sigue la tabla: +15 a nivel 5, +20 a nivel 9, +25 a nivel 13, +30 a nivel 17 y +35 a nivel 20.
  - **Brutal Blows (Juggernaut):** siempre daba 1 dado extra en críticos cuerpo a cuerpo. Ahora da 2 a nivel 13 y 3 a nivel 17.
  - **Calamity (Miracle Reversal):** la tabla de marcas se veía como una lista con las celdas partidas. Ahora es una tabla.
- **Gavel Improvements** pasa a parcial: tira 4d8 + el doble de FUE, pero con el martillo de asta agrandado corresponde 2d12. El manual no dice cómo suben de tier el martillo ligero y el mazo.
- **Sin cambios, verificado:** RCT (reserva 5 × nivel × modificador de EM; 10, 20, 30 y 35 PG por EM; reserva × modificador a nivel 10 y × 2 a nivel 17; Reverse Cursed Master × 2; 10 PG cada dos rondas; usos libres), las tablas de EM, dado, velocidad y movimiento de las clases, y el daño escalado por nivel de todas las técnicas.
- Una prueba nueva fija las tablas de clase del manual para que una regresión salte en CI.
- Prueba en Foundry en vivo pendiente.
## 3.7.0 - Auditoría de técnicas, dotes y RCT
- La auditoría de rasgos inertes ahora también cubre las 586 técnicas. Una auditoría nueva, `tools/audit-wiring.py --check`, busca conexiones rotas en técnicas, dotes, rasgos y equipo. Revisa efectos que ninguna actividad aplica, actividades de daño, curación o salvación sin fórmula, `@scale` y `@jjk` inexistentes, usos sin recuperación y consumos sin usos. Las dos corren en CI.
- **Fallos reales corregidos:**
  - **Shining Stars (Love Rendezvous 11):** el contador de estrellas nunca pasaba de tu modificador de EM. Ahora permite 2 × modificador.
  - **RCT:** Reverse Technique Understanding (10) y Mastered Reverse Technique (17) tienen su actividad de daño radiante, que gasta 10 PG por EM del contador de curación; Mastered hace 20 por EM, como vulnerable. Antes se aplicaba a mano.
  - **Reverse Scale · Mortal:** la criatura ya no puede recuperar puntos de golpe.
  - **Resounding Voice (Cursed Speech 11):** coloca el cono de 35 pies y cobra los 3 EM extra.
  - **Predictable Strikes (G Warstaff 6):** Midi-QOL ofrece convertir el impacto en crítico una vez por turno.
  - **Auspicious Beasts' Realm:** el lanzador recibe la marca del dominio al expandirlo.
  - **Prograde:** se quita un «Certain Victory» duplicado que nada aplicaba.
- **Estado honesto:** 16 técnicas decían estar automatizadas sin hacer nada. Se corrigieron o se marcaron como parciales o manuales con su nota: Immortality, Maximum: Prized Creation, Cleansing of Purity, Highlighted Panels, Extreme Opposites, Break the Strong, Gravity y Fated for Fortune. Grape Choux, Iron Chords, Improved Duration y Triple Threat sí estaban automatizados en sus contadores y ahora lo declaran. Heavenly Pact: Reverse Cursed Energy Generation pasa a parcial.
- Prueba en Foundry en vivo pendiente.
## 3.6.0 - Auditoría: rasgos y dotes que no hacían nada
- Una auditoría de los 585 rasgos de clase, dotes y rasgos de raza y trasfondo encontró 51 sin efecto en Foundry: no tenían efectos, ni actividades útiles, ni código que los usara. La causa: nada comprobaba que un rasgo con mecánica hiciera algo. Ahora `tools/audit-inert.py --check` corre en CI y falla si un rasgo inerte no se declara manual o parcial con nota, o si dice estar automatizado sin hacer nada.
- **Ahora funcionan:**
  - **Movimiento y reacciones:** Swift Movement (Dash, Disengage y Hide como acción adicional); Tactical Retreat; Unfathomable Speed (tu movimiento no provoca ataques de oportunidad); Record Breaker (salto ×2).
  - **Defensa:** Swift Dodge (usos de ½ BC, ignora el daño del golpe); Protection y su versión mejorada (desventaja al atacante); Interception y su versión mejorada (el aliado ignora el daño que tiras); Defensive Duelist (+BC a la CA); All Things I can Handle (ventaja en la salvación o desventaja al ataque).
  - **Ataque:** Sharp Eyes (prueba de Perspicacia y ventaja ese turno); Unerring Blows (repetir el ataque fallado una vez por turno); Great Weapon Fighting y su versión mejorada (repite 1–2 o 1–3 a dos manos); Two-Weapon Fighting y su versión mejorada (+modificador a la otra mano); Savage Attacker (repetir el daño una vez por turno y quedarte con el mayor); Grappler (ventaja contra quien agarras).
  - **Otros:** Tunnel Fighter y su versión mejorada (con la postura, los ataques de oportunidad no gastan la reacción); Improved Cursed Energy Output (+modificador de EM al daño una vez por turno; reacción de 1 EM que reduce el daño en 3 × modificador).
- Las elecciones, los encabezados de reglas, los ejemplos de Creeps and Curses y las reglas de mesa se marcan como manuales o parciales y explican qué hacer. Refined Domain ya no dice estar automatizado entero: solo Cost Reduction lo está.
- Prueba en Foundry en vivo pendiente.
## 3.5.0 - Body Improvements de Heavenly Restriction automatizadas
- **Superhuman, Monstrous y Godly Might:** cuentas como 1, 2 o 3 tamaños más para la carga (y el módulo lo guarda para presas y empujones). El dado de artes marciales sube un paso con Monstrous y otro con Godly, después de los aumentos de nivel. Un ajuste de mundo permite que el paso sea un dado más en lugar de un tamaño más. Godly Might hace el doble de daño a barreras y marcadores de barrera.
- **Destructive Force:** al impactar con un ataque de arma o sin armas de FUE, eliges entre las criaturas a 20 pies del objetivo a las que también alcanza la tirada. Reciben la mitad del daño, redondeada hacia abajo.
- **Strong Leap:** el salto se triplica.
- **Strength Technique:** solo se puede tomar en los niveles 2, 5, 11 y 17 de Heavenly Restriction. Al añadirla, el chat recuerda elegir una dote física.
- **Sight Speed:** los ataques de reacción contra ti tienen desventaja. **Light Speed:** en tu turno, solo quien tenga vista ciega puede atacarte como reacción.
- **Supersonic Reflexes y Lighting Reflexes:** Midi-QOL permite 2 y 3 reacciones por asalto. La reacción da ventaja en tu próxima prueba de DES (Supersonic) o de la característica que eliges una vez entre INT, SAB y CAR (Lighting).
- **Adamantine Skin:** la reducción de 3 de Iron Skin también se aplica al daño mágico.
- **Minor Precognition:** si la única ventaja de un atacante es que no lo ves, la pierde. **Precognition:** se quita la desventaja de iniciativa por sorpresa mientras no estés cegado, ensordecido ni incapacitado. **Major Precognition:** la reacción da desventaja a los atacantes hasta tu próximo turno, y una vez por asalto puedes darte ventaja en una salvación.
- **Enhanced Senses:** la vista ciega se suma (10, +20, +60), como dice V.6, y el sentido sísmico llega a 30 y 60 pies.
- Prueba en Foundry en vivo pendiente.
## 3.4.0 - Compatibilidad comprobada con los módulos requeridos
- Se comprobó el código de Midi-QOL 14.7.3, DAE 14.6.12, Sequencer 4.3.2, Automated Animations 8.0.8, Token Magic FX 0.8.4, FXMaster 8.5.1, Beneos 14.4.13, BG3 HUD 0.8.0, Splatter 7.1.2 y Calendaria 1.1.3. Todo lo que JJK usa de esos módulos (hooks, funciones, ajustes y flags) existe en esas versiones.
- El diagnóstico del DJ comprueba durante la partida que esas funciones sigan en la versión instalada. Si una actualización de Midi-QOL, Sequencer, Token Magic FX, FXMaster, Calendaria o BG3 HUD cambia su API, el diagnóstico marca el módulo y nombra lo que falta.
- La hoja de ruta de Sealed Ink 2.0 marca como hechos los paneles por técnica (2.86–2.94).
- Los issues #212, #176, #169 y #23 ya estaban entregados en versiones anteriores. Solo queda su prueba en vivo.
- Prueba en Foundry en vivo pendiente.
## 3.3.0 - Contraste con los manuales: Output, Chaos y Creatividad
- Se contrastaron Maximum Output, Reduced Output, la Chaos Table, Mandala of Mutual Paradox, Tides of Chaos, Balance, Chaos Control y Creatividad del Estratega con JJK 5e V.6 y Creeps and Curses V.3.1. Las 100 entradas de la Chaos Table, los costes, los límites y los cálculos coinciden.
- Chaos Amplification también alarga la duración, como dice Creeps and Curses. Un efecto de X asaltos suma tu modificador de EM y uno de 1 asalto o 1 minuto se duplica. Si el resultado tiene daño y duración (5 y 11), eliges una de las dos. Con el resultado 1 amplificado, las tiradas al inicio de tus turnos duran 2 minutos.
- Reduced Output de nivel 7 o más ya no deja medios asaltos. La duración se reduce a la mitad hacia abajo, con un mínimo de 1 asalto, también con Maximum Output, dominios y efectos con duración del módulo.
- Prueba en Foundry en vivo pendiente.
## 3.2.0 - Ventanas para cualquier pantalla, de 15" a ultrawide
- Toda ventana y diálogo del módulo que no quepa al abrirse vuelve dentro de la pantalla. Por ejemplo, una ficha Sealed Ink de 1120×800 en un portátil de 15" con escala (1280×720 útiles), o una tabla con la posición guardada en un monitor ultrawide. Solo se mueve, y se encoge solo si es más grande que la pantalla.
- El ajuste también se aplica a los diálogos y a las ventanas que no se pueden redimensionar, y se repite al cambiar el tamaño del navegador. Funciona aunque «Ventanas fluidas» esté desactivado.
- Ninguna ventana del módulo supera el ancho ni el alto de la pantalla. El contenido se desplaza dentro.
- El creador de personaje limita su lista al alto disponible.
- En ventanas muy anchas, los párrafos no superan unas 80 letras por línea.
- Revisado con capturas a 1280×720 y 3440×1440. Prueba en Foundry en vivo pendiente, sobre todo con las fichas Sealed Ink en un portátil.
## 3.1.0 - Avisos agrupados, Deshacer EM visible y guía más clara
- Un mismo aviso de JJK que se repite en pocos segundos ya no abre otra notificación. Si Foundry lo permite, la notificación visible suma la repetición («(×3)»). Los avisos distintos y los permanentes se muestran siempre.
- La tarjeta de EM del chat muestra «Deshacer» con texto en lugar de solo un icono. Su descripción aclara que devuelve la EM y que el daño, los efectos y las tiradas no cambian.
- La barra de EM de la ficha tiene un botón para deshacer el último cambio cuando está disponible. Usa las mismas reglas que la tarjeta: solo el último cambio, sin operaciones pendientes y, con EM transaccional, solo el DJ.
- Guía rápida: el nombre de cada acción ya no repite el coste que muestra su etiqueta («Invocar a Gama» · «Acción · 1 EM»). El nombre completo sigue en la descripción emergente y en la búsqueda.
- Las acciones que el módulo tira o aplica solo («se tira por ti», «automático») llevan la etiqueta «Automático» y un borde discontinuo. Siguen pudiendo usarse a mano.
- La etiqueta de coste ya no salta de línea en paneles anchos, y en los estrechos no parte «2 EM».
- Prueba en Foundry en vivo pendiente.
## 3.0.1 - Auditoría de reglas, dotes y herramientas malditas
- Poisoner, Walloping Ammunition, Wailing Bell, Cursed Soaked Kukri, Spiked Shield, Poison Jar y Kamutoke usan las CD fijas de los manuales. Poisoner termina al final del siguiente turno del origen con DAE. Wailing Bell usa un radio de 15 pies. Selecciona solo espíritus malditos en el área.
- Kamutoke permite hasta 5 objetivos y 10 EM. La parálisis se aplica con 10 o menos en la salvación de CON contra CD 22. Antes se aplicaba al fallar por cualquier margen.
- También se validan los límites de Prayer Beads, Repelling Forces, Maculation y Shooting Star de Disaster Flames al consumir EM.
- Los selectores distinguen las dotes homónimas de distintas técnicas. Critical Saves deja de modificar el daño de ataques independientes identificados sin salvación.
- Se amplía el control de requisitos, actividades, efectos por margen de fallo, costes, salvaciones y escalados. Consulta docs/auditoria-3.0.1.md para el alcance.
- Para objetos antiguos revisa Diagnóstico JJK → Revisión de fichas. Conserva una copia de seguridad antes de actualizar.
## 3.0.0 - Revisión de fichas y actualización asistida
- En el diagnóstico del módulo, «Revisión de fichas · 3.0» busca automatizaciones pendientes en personajes, PNJ y tokens no vinculados de todas las escenas. Identifica orígenes locales para que el DJ pueda inspeccionarlos. El análisis no escribe datos.
- «Revisar cambios» abre la vista previa existente para una ficha. Vuelve a comprobar la revisión de cada objeto antes de abrirla. Se bloquea en combate, si hay operaciones de EM pendientes o si otro DJ tiene la autoridad.
- Antes de actualizar, crea una copia de seguridad del mundo. El historial del tablero permite deshacer el último lote disponible en la sesión si los objetos no cambiaron. La opción de actualización automática al inicio sigue siendo independiente.
- Las pruebas cubren cancelación, conservación de usos, repetición, reversión, fichas ilegibles, bloqueo por permisos y cambios simultáneos.
## 2.99.0 - Supervisión del combate para el DJ
- En el diagnóstico del módulo, «Supervisión del combate» muestra PG, EM, acciones usadas, concentración y efectos. Sin combatientes muestra los personajes con propietario jugador.
- El filtro de incidencias destaca 0 PG, EM pendiente y fichas que no pudieron leerse. Permite abrir el historial de EM y el tablero existente. Los eventos se agrupan mientras la ventana esté abierta.
- Pruebas simuladas con 10, 20 y 30 combatientes y ráfagas de 600 avisos.
## 2.98.0 - Búsqueda en Sealed Ink y notas en español
- La pestaña Buscar permite localizar objetos de la ficha de PJ y PNJ por nombre, tipo, actividad o técnica. Acepta varias palabras en cualquier orden y omite las tildes. Consultar abre el documento original.
- Combate y Técnica cuentan los resultados y permiten limpiar los filtros sin borrar los favoritos guardados. Escape borra el texto de búsqueda. Los botones Usar y Consultar identifican su destino al usar un lector de pantalla.
- Se traducen 167 notas distintas de automatización de rasgos de clase, dotes, equipo, linajes e invocaciones. Una prueba coteja sus cifras con el texto original.
## 2.97.0 - Auditoría de contenido
- La validación de GitHub comprueba los documentos de juego en data, incluidas actividades de invocaciones, costes y escalado de EM, efectos vinculados, referencias de progresión y tablas, niveles y técnicas de las reversals.
- Es una verificación estructural. No cambia requisitos, costes, tiradas ni reglas.
## 2.96.0 - Consumo de EM y sincronización en combate
- Dos llamadas simultáneas de una misma actividad con la misma configuración de uso ya no solicitan dos reservas de EM durante la preparación. Los usos independientes conservan su propio coste.
- Midi-QOL comparte la vinculación pendiente de una tarjeta entre dos eventos del flujo, permite reintentarla después y evita registrar los mismos eventos dos veces.
- BG3 HUD sincroniza los filtros al editar efectos activos y omite cambios de organización del actor.
- El GM procesa en serie los barridos locales de efectos vencidos. Se mantiene la delegación a DAE y Times Up.
## 2.95.0 - Rendimiento de fichas y ventanas de técnica
- Mover u ordenar actores en carpetas evita trabajo innecesario en Sealed Ink y las ventanas de técnica. Las actualizaciones mixtas siguen procesándose.
- Al desconectarse una ficha se libera también el observador de Hechizos. Las ventanas de técnica procesan el lote sin copiarlo ni buscar Expectation en cada cambio.
## 2.94.0 - Tablas de técnica en español y más claras
- Las 316 notas de automatización de las técnicas se leen en español en el panel, la guía, la ficha del objeto y los recordatorios del chat. Las notas de rasgos de clase y dotes siguen en inglés.
- «Todas las habilidades» pasa a ser «Otras habilidades» y ya no repite las filas de la tabla principal.
- Los títulos plegados de una sola palabra tienen un título corto propio (p. ej. «Guardia con herramienta (reacción)», «Pruebas y Persuasión»).
- La guía rápida ya no muestra «Especial»: solo el coste. El filtro por tipo de acción lo sigue reconociendo.
- Las filas sin tirada ni alcance indican su objetivo y el efecto que aplican («Criatura · Aplica Derribado (…)»). Los estados se nombran en español y las salvaciones usan FUE, DES, CON, INT, SAB y CAR.
- Un número de dados que depende de un dato de la ficha nombra su origen («Ignition d10», «Resolve d8») en vez de «Xd10».
- Los nombres de habilidad de las tablas de perfil son enlaces de texto en vez de botones con borde.
- Diez Sombras pliega los shikigami sin domar debajo de los que puedes invocar y recuerda si dejaste la lista abierta.
- La revisión de tamaños de las tablas se ejecuta en GitHub en un trabajo aparte (`table-sizes`) con Playwright.
## 2.93.0 - Pulido de las tablas de técnica
- Las tablas de perfil muestran los dados ya calculados para tu nivel. Por ejemplo, Retrograde muestra `2d20kh + 3` en vez de la fórmula completa. Los dados con caras entre paréntesis se reducen (`2d8`). Si falta un dato, se muestra en palabras («mod. FUE», «Persuasión», «PG máx.»), no como código.
- Las 859 acciones de técnica tienen nombre en español en las tablas y en la guía rápida. Los nombres propios de técnicas y habilidades se conservan. La guía mantiene su interruptor de idioma.
- Las tablas de perfil unen coste y efecto en una columna, con el coste como etiqueta («3 EM»). Ya no aparecen «—» en una columna de EM vacía ni «Especial» solo. Las unidades salen en español (pies, minutos, asaltos) y los puntos de golpe se escriben siempre «PG».
- Los títulos largos de las tablas plegadas se acortan; el resto del texto aparece como nota al abrir la tabla.
- La lista de shikigami de Diez Sombras ya no tiene su propia barra de desplazamiento dentro del panel.
- La marca ⓘ se abre al tocarla o con el teclado y muestra la regla debajo, también en tabletas. Con ratón sigue mostrando la descripción emergente.
- Nuevas comprobaciones en `tools/ui-qa/`: `technique-tables.mjs` (todos los botones, valores sin fórmulas y nombres en español; se ejecuta en CI) y `technique-sizes.cjs` (tamaños del panel y de las ventanas con Playwright).
## 2.92.0 - Tablas de técnica compactas
- Las tablas de técnica muestran primero el estado en fichas pequeñas, después una línea de estado y los botones de uso. Las reglas largas pasan a una marca de información con descripción emergente.
- Las tablas de consulta (probabilidades, etapas, técnicas de sangre, todas las habilidades, notas de automatización) empiezan plegadas y recuerdan en este cliente si las abriste.
- Blood Manipulation muestra un botón por técnica conocida. Las técnicas por aprender quedan en «Aprender una técnica» mientras queden elecciones. Su panel pasa de unos 890 px a unos 180 px de alto a 480 px de ancho.
- Pachinko Fever, Fa Jin, Mythical Beast Amber y Deadly Sentencing usan etiquetas de botón cortas; el coste y el efecto completos están en la descripción emergente. Las técnicas con perfil muestran solo las filas clave y pliegan el resto.
- Los botones son más pequeños y se adaptan al ancho. Se revisaron el panel (260–860 px) y las ventanas emergentes (280×260 a 900×700) con texto al 80, 100, 130 y 160 % y las tablas abiertas y cerradas: sin desbordes, solapes ni texto cortado.
- Diez Sombras: en paneles estrechos el nombre y el coste quedan a la izquierda y el botón de estado a la derecha, sin partir la fila. Love Rendezvous: los contadores de estrellas ya no salen del panel con el texto grande.
- La flecha de las tablas plegadas se dibuja con CSS y no depende de la fuente de iconos. Al pulsar el título de una tabla plegada se usa solo el estado guardado, sin doble apertura.
- Todos los botones de las 81 técnicas (panel y ventanas, 10 354 pulsaciones simuladas) siguen usando la misma actividad y el mismo estado activado o desactivado que en 2.91.0.
## 2.91.0 - Rendimiento de combate y modo compacto de Sealed Ink
- Esta publicación reúne las mejoras previstas para 2.90 y 2.91. Agrupa los cambios de combate, fichas e invocaciones durante 50 ms para actualizar las ventanas afectadas en una sola pasada.
- Las guías y tablas plegadas se construyen al abrirlas. La búsqueda reutiliza el texto normalizado y los paneles consultan actividades en memoria solo durante el dibujado.
- En los ajustes del módulo, activa «Sealed Ink: modo compacto» para reducir el espacio entre filas en tu dispositivo. Se conserva el aspecto anterior por defecto.
- Las ventanas de tablas mantienen las cabeceras y recuperan la posición al actualizar la misma pestaña. Mejoras de alineación, foco de teclado, ayudas de uso, avisos de EM insuficiente y movimiento reducido.
- La guía y las tablas comparten una protección contra activaciones simultáneas de la misma habilidad. Se liberan los controles de teclado al plegar la guía y se omiten efectos suprimidos en las tablas afectadas.

## 2.89.0 - Guía de combate y paneles para las 81 técnicas
- La guía de combate permite buscar por nombre, coste base o tipo de acción, ordenar favoritos y consultar las cinco últimas habilidades distintas de cada personaje.
- La vista previa interactiva muestra el escalado y el coste de las actividades compatibles antes de usarlas. Desde la tabla puedes abrir una habilidad en la guía sin lanzarla.
- Las 81 técnicas tienen panel propio. Se mantienen las tablas especializadas y se añaden datos de usos, efectos y recursos del personaje.
- La ventana emergente permite fijar la cabecera y elegir entre tres densidades. Las preferencias se guardan en el navegador por mundo, usuario y personaje.
- Se mantienen las correcciones de RCT, dominios, combate y compatibilidad de la versión 2.88.1.

## 2.88.1 - Correcciones de combate, RCT, dominios y compatibilidad
- **RCT y energía maldita**. Dos curas simultáneas ya no comparten el mismo uso gratuito. Si se bloquea la autocuración desde Cuerpo, se devuelven la EM y la reserva. RCT Output comprueba la reserva antes del cobro y las tarjetas repetidas de dotes con coste de EM no vuelven a cobrar.
- **Dominios**. Con EM transaccional, Deadly Sentencing, Horizon of Captivating Skhanda e Idle Death Gamble descuentan el uso gratuito una sola vez al confirmar la expansión. Se respetan las cancelaciones y las revisiones del DJ.
- **Técnicas y reacciones**. Disaster Flames respeta el límite de volcanes. Clash reconoce el daño psíquico y conserva el daño recibido después del golpe original.
- **Equipo y efectos**. Defensive concede un único +1 a la CA. El módulo recalcula las dotes al cambiar el equipo e ignora efectos de combate suprimidos o caducados.
- **Interfaz**. Cada token no vinculado abre su propia tabla de técnica. BG3 HUD descarta los contadores de acciones de Midi-QOL cuando está desactivado.
- **Compatibilidad**. Se reconocen los objetivos de Midi-QOL en colecciones de documentos. Sin Midi-QOL, se distinguen los tipos de ataque y se excluyen las curas y los PG temporales de los críticos y del daño máximo.

## 2.88.0 - Revisión de feats
- **Tough** funciona: suma 2 PG por nivel mediante el bonificador por nivel de dnd5e. Si el máximo de PG del personaje está escrito a mano, dnd5e ignora ese bonificador y cualquier otro. Ahora el módulo avisa al añadir un objeto que aumenta los PG máximos y explica cómo vaciar el máximo para que se calcule según la clase.
- **Curse Enhanced Body**: la CA extra (modificador de EM, la mitad con Unarmored Defense) ya no se aplica con armadura ligera, media o pesada equipada.
- **Dual Wielder**: el +1 a la CA se activa solo al equipar dos armas cuerpo a cuerpo de una mano y se desactiva al quitarlas. Antes había que activarlo a mano.
- Las armas equipadas o quitadas también actualizan estos efectos, igual que las armaduras.
- **Linguist** da a elegir tres idiomas, **Chef** da utensilios de cocinero y **Poisoner** da el kit de envenenador, como dice el manual.
- **Grounded Charge** (Mythical Beast Amber): al desactivar Release se aplican las secuelas de la etapa anterior y la etapa 1 no tiene secuelas. La tabla de Amber lo muestra.
- **Master of Receipts** (Contractual Recreation): materializar desde un recibo cuesta la mitad de EM, redondeando hacia arriba.
- **Cursed Inventory**: la capacidad de carga aumenta 3 × nivel.
- Los 38 feats de técnica y de espíritu maldito que no tenían ninguna nota ahora indican qué automatiza el módulo y qué se resuelve a mano. Se revisaron los feats de barrera, energía maldita, físicos, de habilidad y de TMI contra el manual V.6.
- Prueba en Foundry en vivo pendiente.
## 2.87.1 - Correcciones de tablas de técnica y BG3 HUD
- Los botones de la guía admiten nombres largos en varias líneas y las tablas estrechas apilan las etiquetas sobre los valores.
- Mover dos ventanas y cambiar el zoom rápidamente conserva el tamaño y la posición de ambas.
- BG3 HUD aplica la ventaja o desventaja de un solo uso a una sola tirada aunque el borrado tarde en completarse.
- Los filtros de acción adicional y reacción siguen funcionando si Foundry rechaza la consulta a Midi-QOL.

## 2.87.0 - Tamaño de las tablas de técnica
- Las ventanas emergentes de las tablas se pueden redimensionar y mover. Cada tipo de tabla (técnica, guía, Expectativa, Jin) se vuelve a abrir con el tamaño y la posición que dejaste. Una tabla larga se abre como máximo al 85 % del alto de la pantalla y se desplaza por dentro.
- Botones de tamaño de texto (del 80 % al 160 %) en el panel JJK y en cada ventana, más un botón para volver al tamaño normal y otro para restablecer el tamaño de la ventana. Solo afectan a tu cliente.
- La tabla de la técnica y la guía rápida se pueden plegar en el panel JJK. Se recuerda si las dejaste abiertas.
- Las tablas se adaptan al ancho: por debajo de 420 píxeles las de cuatro o más columnas se ven como fichas, y por debajo de 260 píxeles todas. Las tablas de Pachinko Fever y Fa Jin usan el mismo formato. La lista de Diez Sombras se ajusta en paneles estrechos.
- Revisión: 81 técnicas en 6 niveles, sin desbordes a 300, 340 y 480 píxeles, también con el texto al 160 %.
- Prueba en Foundry en vivo pendiente.
## 2.86.0 - Tablas de técnica
- **Pachinko Fever**: la Expectativa del panel JJK muestra una tabla con el bonificador actual, la probabilidad de cada evento de la apuesta (Transport Gate, Seat Argument, Tight Squeeze y Last Train, con sus dados de jackpot), la de cada multiplicador y la probabilidad de jackpot de cada evento. Tiene en cuenta On a Roll y Luckiest Sorcerer Alive.
- La tabla muestra el evento en curso, los asaltos que le quedan o el aviso para tirar el multiplicador, y si el JACKPOT está activo.
- Botones rápidos: expandir el dominio, los tres ataques Pachinko, Apostar (bloqueado durante un evento) y Multiplicador (activo cuando hay un evento).
- **Dominio gratis**: Expand Domain detecta el uso gratis por descanso largo (y el que devuelve un jackpot) y no cobra 20 EM mientras quede. La entrada aparte «Free expansion», que gastaba el uso sin abrir el dominio, se ha quitado.
- Las 14 entradas de Idle Death Gamble pasan a ser 13, con nombres y orden de juego: dominio, ataques, salvación de la puerta, apuesta, duración, multiplicador, dados de jackpot y JACKPOT. Las automáticas lo indican. La apuesta y el multiplicador llevan sus tablas en la tarjeta de chat.
- **Fa Jin**: el contador de cargas de Jin lee y escribe los usos de Store and Release, los mismos que gastan Instantaneous Movement y Fist of Explosive Power. Antes eran dos contadores distintos. Los valores antiguos se trasladan al cargar el mundo.
- La tabla de Jin muestra las cargas, el límite por ataque, el daño de Fist of Explosive Power con las cargas actuales (cono y línea, con Maximize Potential Energy) y botones para ganar y gastar cargas.
- Ventana emergente: el botón de cada tabla la abre aparte. Se abre sola la primera vez que cambia la Expectativa o las cargas de Jin. Ajuste de cliente «Tablas emergentes», activo por defecto.
- **Tablas de técnica** en el panel JJK (y en ventana emergente con su botón), cada una con los datos y botones de su técnica:
  - **Mythical Beast Amber**: dados de Electric Energy según nivel, límite de cargas positivas, etapa actual de Amber Release con rondas hasta la siguiente y hasta la muerte, tabla de las 5 etapas (características, velocidad, acciones extra, lo que gana el cuerpo, CD y agotamiento al desactivar) y botones de Release, Acelerar, Loud Blast, Cursed Beam, Desactivar de la etapa actual, Supresión y rayo de descarga. Se abre sola al empezar la transformación o subir de etapa.
  - **Blood Manipulation**: técnicas de sangre conocidas (3/5/7) con coste en EM y PG, uso, efecto, mejora de Convergence y de EM extra; estado de Convergence cargada; Flowing Red Scale activo; botones de cada técnica, constructo, cargar Convergence, Flowing Red Scale y Piercing Blood. Nuevo contador «Sangre en bolsas (PG)».
  - **Deadly Sentencing**: expansiones gratis restantes, tabla de pruebas con la probabilidad de cada veredicto (con Better Evidence), condenas, formas del mazo con daño normal, agrandado y golpe en área, y botones de dominio, juicio, pruebas, Espada del Verdugo, mazo y golpe.
  - Tablas del manual calculadas para el personaje: Explosive Flesh (coste en PG y daño), Straw Doll (Resonance), Faceless God (corrupción hasta tu límite), G Warstaff (segundos de previsión), Fate (destinos por nivel), Contractual Recreation, Illusive Mirage, Love Rendezvous, Tool Manipulation, Dark Claw, Cursed Spirit Manipulation (Uzumaki), Disaster Tides (Death Swarm y dominio gratis), Ten Shadows, Idle Transfiguration (alteraciones) y Miracle.
- **Guía rápida** para todas las técnicas: cada uso de la técnica agrupado por rasgo y nivel, con su tipo de acción y coste en EM, y un botón para usarlo.
- **Disaster Tides**: Horizon of Captivating Skhanda tenía el mismo fallo que Idle Death Gamble. Ahora Expand Domain cuenta las 2 expansiones gratis por descanso largo y se quita la entrada aparte.
- Revisión de las tablas: se generaron las 81 técnicas en los niveles 1, 3, 6, 11, 18 y 20, más estados especiales (etapa 5 de Amber, jackpot, Convergence ×2, mazo agrandado). Los 5199 botones apuntan a una actividad existente y la usan. Ninguna tabla se sale de su contenedor a 340 o a 480 píxeles de ancho.
- Tablas anchas: en paneles estrechos (menos de 420 píxeles) las tablas de cuatro o más columnas se muestran como fichas con la etiqueta de cada dato, en lugar de cortar las palabras. Los botones y las celdas ya no ensanchan el panel. La ventana emergente se limita al 85 % de la altura de la pantalla y se desplaza por dentro.
- Prueba en Foundry en vivo pendiente.
## 2.85.0 - Puente con BG3 Inspired HUD
- En Foundry 14 con D&D 5e 6, BG3 Inspired HUD 0.8.0 desactiva dos funciones propias: sus botones de ventaja y desventaja dejan de afectar las tiradas, y sus filtros de acción adicional y reacción dejan de marcarse como usados. JJK5e las vuelve a hacer funcionar mientras el HUD tenga su camino desactivado.
- Ventaja y desventaja: el estado del HUD se aplica a las tiradas de ataque, salvación, habilidad, característica, concentración, muerte y herramienta del actor que muestra el HUD, con o sin Midi-QOL. El modo «una vez» se borra tras la tirada.
- Filtros: los de acción adicional y reacción se marcan como usados según el control de turno de JJK5e (y el de Midi-QOL), y se limpian en el siguiente turno.
- Los filtros también leen los contadores de acciones de Midi-QOL 14.7 (`flags.midi-qol.actions`) y se actualizan cuando Midi-QOL los cambia.
- Si los archivos del HUD tienen el parche local «BG3-Midi», el puente se desactiva solo para no duplicar el trabajo.
- Ajuste de cliente «BG3 HUD: VEN/DES y filtros de acción», activo por defecto. La integración con CPR del HUD sigue desactivada, porque JJK5e no la usa.
- Prueba en Foundry en vivo pendiente.
## 2.84.0 - Reacción de Choque (Clash)
- Nueva reacción **Clash** (Rasgos de clase), con usos iguales al bonificador de competencia por descanso largo. Los personajes con una clase de JJK la reciben solos (ajuste «Reacción de Choque», activo por defecto).
- Tras recibir daño, el aviso de reacciones la ofrece junto a las de RCT. Tira el daño de un arma cuerpo a cuerpo equipada o del golpe sin armas y devuelve los PG que evita.
- Si el choque supera el daño de una tirada de ataque, el atacante recibe el resto cuando está al alcance del arma. Se aplica directamente si controlas al atacante; si no, sale una tarjeta de daño para el DJ.
- El daño psíquico no se puede chocar sin un rasgo que haga daño psíquico; en un golpe mixto solo se reduce la parte no psíquica.
- Usada desde la hoja sin un golpe reciente, solo tira el daño e indica cuánto reducir.
- Cuenta el golpe completo, aunque te deje a 0 PG: se puede chocar un golpe que te tumba, y si el choque no alcanza sigues recibiendo el resto.
- Valen las armas cuerpo a cuerpo equipadas, el golpe sin armas y las armas naturales de los PNJ. La tirada del arma sale en el chat con el título «Clash».
- Prueba en Foundry en vivo pendiente, con y sin Midi-QOL.
## 2.83.0 - Auditoría de rasgos de clase
- Revisión de las 7 clases de JJK 5e V.6: todos los rasgos existen en su nivel, y las mejoras por nivel escalan. Resultado en `docs/AUDITORIA_CLASES.md`.
- Focus (Juggernaut) da ventaja en pruebas y salvaciones de Fuerza y suma la competencia al daño cuerpo a cuerpo.
- Reckless Blows da ventaja a los ataques contra el Juggernaut temerario.
- Restrained Body da competencia en Percepción, o pericia si ya la tenía.
- God of War aplica +4 a Fuerza, Destreza y Constitución, competencia en todas las salvaciones, ventaja en pruebas físicas e inmunidad a daño físico no mágico.
- Interception e Improved Interception tiran la reducción de daño.
- Actualiza la automatización de los objetos ya importados para recibir los cambios. Prueba en Foundry en vivo pendiente.
## 2.82.2 - RCT: usos libres y RCT Output
- Reverse Technique Understanding y el feat Reverse Technique Prodigy dan un uso libre de RCT por turno, y Mastered Reverse Technique dos. «Curarme con RCT» y la curación de la reserva los gastan antes de la acción adicional. Desde 2.82.1 se exigía siempre la acción adicional.
- Reverse Cursed Technique Output descuenta de la reserva de RCT 10 PG por cada EM del daño radiante, y no se puede usar si la reserva no alcanza.
- Los objetos de RCT muestran su estado de automatización y qué se aplica a mano.
- Prueba en Foundry en vivo pendiente, con y sin Midi-QOL.
## 2.82.1 - Corrección de la curación automática con RCT
- En Cuerpo, el botón «Curarme con RCT» aplica la curación, descuenta la energía y la reserva, y respeta el turno y la acción adicional. La reacción al recibir daño conserva su propia actividad.
- La ficha distingue el despertar por Breakthrough de la progresión de Support Specialist. Si el personaje tiene ambos, conserva una sola reserva y usa la potencia que corresponde a su clase.
- La actividad de curación propia aplica los PG después del pago cuando la automatización está activa. Evita repetir la cura desde el chat o cuando Midi-QOL ya gestiona su aplicación.
- Se corrige la competencia en Medicina para que solo se aplique con el rasgo de Support Specialist a partir de nivel 5.

## 2.82.0 - Auditoría de técnicas innatas
- Revisión de las 79 técnicas innatas de JJK 5e V.6 y sus 249 feats de técnica: todos los rasgos y feats existen, con su nivel y requisito. Resultado y pendientes en `docs/AUDITORIA_TECNICAS_INNATAS.md`.
- Circuit y High Performance Circuit sobre una criatura voluntaria usan una acción adicional.
- Offensive Creations: Block Strike hace (competencia)d4 + mod. de EM necrótico; Crushing Cube y Dark Press tienen plantilla.
- Wing King Imitation aplica la velocidad ×4 y el vuelo, y sus líneas de sangre suman el mod. de EM.
- Maximum: Overclock da +2d12 necrótico a los ataques con arma durante 1 minuto. Maximum: Fog of Exorcism hace (2 × mod. de EM + 6)d10.
- Centipede Festival da PG temporales al ciempiés. Flying Nimbus tiene un efecto conmutable de vuelo.
- Actualiza la automatización de los objetos ya importados para recibir los cambios. Prueba en Foundry en vivo pendiente.
## 2.81.2 - Revisión de Sealed Ink 2.0
- Los 32 efectos que mostraban un icono genérico de Foundry usan el icono de su objeto. Las 10 tablas de tiradas y la criatura transfigurada base tienen sello propio.
- La insignia de grado de la ficha, las pestañas del panel (Avisos, Combat HUD, DJ, Consulta) y las secciones de RCT, Reversals y almacenamiento del libro llevan icono.
- Las esquinas superiores de redimensionado ya no tapan el botón de cerrar ni los botones de la cabecera.
- Confirmar dote se bloquea mientras dnd5e aplica la dote, para no tomarla dos veces con un doble clic.
- La tabla del DJ tiene altura máxima y su cabecera queda fija al desplazar.
- Los números de creación y de recursos de combate usan la fuente del módulo (antes caían a Arial Narrow).
- Gastar y Recuperar EM del espacio JJK usan el color de energía en la animación.
- Menos trabajo por renderizado: la búsqueda de Consulta reutiliza el índice de compendios y la clasificación de ventanas guarda los nombres de clase de dnd5e. El observador de la pestaña de conjuros se libera al cerrar la ficha.
- `tools/ui-qa` detecta botones sin icono en grupos con icono. Nueva prueba: ningún efecto, tabla o actor del compendio usa un icono genérico, y todo icono referenciado existe. Prueba en Foundry en vivo pendiente.
## 2.81.1 - Cotejo con los manuales
- Cotejo de los compendios con JJK 5e V.6, Creeps and Curses V.3.1 y CT Reversals: texto de las descripciones, cobertura de entradas y mecánicas en todo el compendio. Resultado y pendientes en `docs/COTEJO_MANUALES.md`.
- Nuevo `+3 Cursed Weapon` de Creeps and Curses (1st Grade), que completa la serie de armas malditas.
- Technique Burnout de Maximum: Granita Lusso y Frame missed de Projection duran hasta el final de tu siguiente turno, como dice el manual. Antes terminaban al final del turno actual.
- Actualiza la automatización de los objetos ya importados para recibir los cambios. Prueba en Foundry en vivo pendiente.
## 2.81.0 - Rendimiento de Sealed Ink, compendios y dominios
- El buscador de acciones reutiliza las filas y los botones al filtrar. Se ajustan las etiquetas largas y se reducen las animaciones en el modo Performance.
- El selector de feats consulta el índice del compendio y recupera por separado los documentos que no tienen los datos necesarios. Al confirmar, vuelve a comprobar los requisitos del personaje.
- Las tablas se ajustan por separado cuando cambian sus filas o encabezados. Las ventanas de dominio omiten las altas y bajas de tokens de otras escenas.
- Las actualizaciones simultáneas de la barra de energía maldita se agrupan por personaje. Los gastos y reembolsos mantienen sus propias transacciones.
- El diagnóstico del DJ muestra contadores locales desde la última recarga y señala posibles efectos JJK repetidos. No elimina efectos ni modifica las reglas de acumulación.

## 2.80.1 - Trasfondos y selección de feats de técnica
- Clan Sorcerer reconoce la técnica base aunque la ficha importada aún no tenga la selección guardada. Los requisitos de técnica usan el mismo criterio.
- Al cambiar de técnica, las opciones compatibles vuelven a aparecer. La selección puede recuperarse si un documento falla al cargar y descarta referencias antiguas al reimportar compendios del mundo.
- Pruebas de referencias de progresión, carpetas, tablas y compatibilidad de feats para las 81 técnicas.

## 2.80.0 - Las doce técnicas más difíciles
- Revisión contra el texto de la técnica de Ten Shadows, Idle Transfiguration, Mythical Beast Amber, Limitless, Shadow Killer, Faceless God, Dark and Light, Antigravity System, Vengeful Spirit Manipulation, Black Box, Blazing Courage y Auspicious Beast Summon: costes, escalado, dados, salvaciones, áreas, duraciones, estados e invocaciones. Detalle en `docs/DOCE_TECNICAS_V6.md`.
- Summon Dispelling (Light Manipulation) mantiene la invocación incapacitada hasta el final del siguiente turno de quien la lanza. Antes terminaba al final del turno actual.
- Laser Light Techniques (Dark and Light) y Lasting Field (Antigravity System) permiten gastar EM adicional hasta el modificador de EM. Antes el límite era una menos.
- Lightning Armor (Mythical Beast Amber) reduce el daño según el modificador de la característica de EM elegida.
- Face of Wisdom (Faceless God) dura 20 rondas en combate además de 2 minutos de tiempo.
- Actualiza la automatización de los objetos ya importados para recibir los cambios. Prueba en Foundry en vivo pendiente.
## 2.79.1 - Sealed Ink · Botones, íconos y tablas adaptativas
- En ventanas de hasta 520 px, las acciones de Hechizos se agrupan debajo de la descripción. Se centran los controles de energía maldita, favoritos y orden.
- Las tablas que aparecen después de abrir un diario se ajustan al ancho disponible. Se actualiza su formato cuando cambian las filas y se corrigen las etiquetas entre grupos de filas.
- Mantener Enter o Espacio presionado en los controles personalizados ya no repite la acción. Se respetan los campos editables y los controles deshabilitados.
- Nueva prueba en Chrome a cinco anchos de ventana y corrección del auditor de Sealed Ink en Windows.

## 2.79.0 - Sealed Ink 2.0
- Tokens de diseño en `styles/sealed-ink-tokens.css`. La paleta repetida de Sealed Ink apunta a ellos. Preferencias locales de densidad, tamaño de texto, contraste alto, costes visibles, técnicas bloqueadas, retrato y descripciones, con un botón para restablecer el aspecto sin perder favoritos.
- La ficha muestra una franja de estado: grado, técnica, EM pendiente o reservada, reserva de curación, rendimiento reducido, zona, agotamiento y dominio. Cada chip lleva icono, texto y descripción.
- Libro de técnicas: orden por nivel, nombre, coste, acción o personalizado; vista de lista o tarjetas; solo disponibles; grupo de usadas recientemente; favoritos con estrella. Cada técnica bloqueada dice el motivo exacto (energía, acción usada, dominio, invocación…). La vista previa muestra coste, escalado, tipo de daño, salvación, alcance, área y objetivos sin usar nada ni gastar EM.
- Medidor de integridad de la barrera accesible en el HUD de dominio. Las tarjetas de chat llevan un acento según su tipo (voto, invocación, dominio, técnica inversa, Black Flash, técnica).
- El observador de tablas sigue la raíz nueva tras un renderizado y se desconecta al cerrar la ventana. Las filas bloqueadas ya no pierden contraste.
- Revisión de interfaz en Chrome real (`tools/ui-qa`) de fichas, espacio JJK, 21 ventanas y diálogos, tarjetas de chat y las 101 tablas de los diarios y técnicas del módulo, a varios anchos y en español e inglés. Corregido:
  - Espacio JJK: botones en columnas fijas por fila, Usar destacado, motivo de bloqueo bajo el título y órdenes de sección en una barra que se ajusta al ancho.
  - Libro de técnicas: los botones de cada fila pasan juntos bajo el texto en ventanas estrechas; el buscador no recorta su texto.
  - Tablas de diarios: una primera columna larga ya no queda en una sola línea (una tabla medía 2039 px en una ventana de 640). En la vista de tarjetas las filas ya no se salen 3 px. Las tablas de atajos tienen cabecera.
  - El panel de PNJ no repite «Abrir controles JJK». La casilla de cantidad del panel de EM no tapa Gastar. La tira de la ficha sin barra lateral ocupa todo el ancho.
  - Objetivos de al menos 24 px en la cabecera del libro, pasos del medidor de EM, chips de PNJ, extremidades y deshacer EM.
  - Nombres accesibles con contexto («−1 · Fuerza», «Gastar 1 EM»), tipos de objeto traducidos y la abreviatura EM en todas las cadenas en español.
- Herramientas: `tools/audit-sealed-ink.mjs` (ámbito, acciones, ciclo de vida, contraste), `tools/bench-sealed-ink.mjs` y `tools/ui-qa`. Documentación en `docs/SEALED-INK-2.0-*.md`. Prueba en Foundry en vivo pendiente.
## 2.78.1 - Rendimiento de fichas, dominios y combate
- Sealed Ink agrupa las actualizaciones de la ficha por fotograma. El rastreador conserva las barras sin cambios y actualiza los contadores de duración al avanzar el turno.
- El panel de dominio localiza las fuentes de protección una vez por renderizado. Al cerrar el panel se libera su referencia. Los movimientos con avisos desactivados dejan de recorrer el mundo para actualizar el panel.
- Los choques y el administrador de barreras consultan los actores de la escena correspondiente, sin recorrer tokens de las demás escenas.

## 2.78.0 - Dominios y mantenimiento del DJ
- Versión acumulativa desde 2.75.6. Incluye la recuperación de EM y efectos de 2.76.0 y las mejoras de doce técnicas de 2.77.0.
- Recupera regiones y marcadores de dominios activos al reconectar. Actualiza la geometría de los choques múltiples. Los avisos de entrada y salida se activan desde los ajustes.
- El panel del dominio muestra la disponibilidad del impacto garantizado y la protección de Simple Domain. Se comprueba el token que recibe el daño cuando hay varias copias de un actor.
- El panel de salud permite revisar un personaje, recuperar dominios, limpiar áreas, restablecer vínculos de invocaciones, revisar EM y ejecutar pruebas. Incluye el registro local de los últimos 40 errores capturados por el módulo.

## 2.77.0 - Automatización avanzada de técnicas
- Deadly Sentencing bloquea las actividades de los objetos confiscados hasta que termina el efecto. Los beneficios pasivos quedan bajo revisión del DJ.
- Ten Shadows y Vengeful Spirit Manipulation descartan referencias a tokens que ya no están en la escena. Las garras se cuentan en orden.
- Cursed Spirit Manipulation e Idle Transfiguration vuelven a verificar las reservas antes del despliegue.
- Jackpot y Mythical Beast Amber protegen los avances de turno contra eventos repetidos. Projection Sorcery deja de aplicar beneficios suprimidos.
- Limitless revisa la posición antes del traslado. Dark and Light conserva Light Fall renovado. Construction valida Liquid Metal y Comedian consume una sola evasión por efecto.

## 2.76.0 - Estabilidad y recuperación
- Las cancelaciones confirmadas de Midi-QOL solo retiran áreas instantáneas vinculadas a la misma actividad y tarjeta. Se respetan la concentración y el temporizador del mundo.
- La revisión de salud del DJ permite seleccionar efectos JJK vencidos. Los efectos sin objeto de origen se muestran como aviso y se conservan.
- Las reconexiones simultáneas comparten la revisión de reservas de energía. Los gastos inciertos siguen pendientes de decisión del DJ.
- Carousel agrupa cambios del mismo fotograma y actualiza los contadores con el turno. El rastreador libera su historial de energía al terminar el combate.
- Nueva prueba de efectos en Quench y en el autodiagnóstico integrado.

## 2.75.6 - Áreas de técnica y controles de la ficha
- Midi-QOL espera al final de la tirada. La limpieza nativa y Midi usan el mismo ajuste de segundos. El valor cero detiene las retiradas automáticas, incluso las pendientes.
- Se conservan las áreas persistentes, las vinculadas a concentración y las que no se pueden identificar.
- Sheet Tailor abre los votos del personaje en lugar de la administración global.

- Carousel actualiza la barra al crear o quitar la reserva de energía, modificar efectos o avanzar de turno. Los contadores usan las rondas transcurridas cuando falta el tiempo restante.
- El rastreador reconoce cambios de energía enviados como rutas con puntos y omite efectos suprimidos o marcados como caducados.

## 2.75.5 - Revisión de 2.75.2 a 2.75.4, compatibilidad con módulos y limpieza de áreas
- **Áreas de técnica:** el área que deja una técnica en la escena se quita 5 segundos después de usarla. Se mantienen las áreas de concentración, las que siguen haciendo algo mientras estás dentro y las del módulo (dominios, barreras). Ajuste «Quitar las áreas de técnica tras (segundos)»; 0 las deja todas.
- **Midi-QOL 14.7:** la ventaja de Omen contra un objetivo asustado, Twice the Fun, Round of Applause y las mentalidades ya llega a la tirada (Midi reiniciaba la ventaja dada antes). El golpe seguro del dominio cuenta como impacto completo también con Challenge Mode Armor. Careful marca el éxito automático en la tarjeta. El lanzador ya no aparece en la confirmación de objetivos de área.
- **Sequencer:** la animación de levantar una barrera ya no falla (el color de la región se pasa como texto). La limpieza de dominios ya no borra el suelo de un dominio abierto en la escena que estás viendo al limpiar otra escena.
- **Automated Animations:** con «Animaciones JJK primero» desactivado, se respeta el nombre de la actividad y las actividades apagadas en AA, como hace AA.
- **Calendario de Tokio:** si Calendaria rechaza la fecha, aparece el aviso en vez de un error en la consola.
- **Clones de combate:** ya no escriben los modos de detección como lista (Foundry 14 los guarda como objeto).
- **Prisa:** si el personaje sale del combate a mitad de ronda, el letargo ya no termina al instante; dura hasta el final de su siguiente turno según la posición registrada.
- **PG compartidos y Honor:** si una actualización de daño de dnd5e trae otros campos además de los PG, el módulo la deja pasar sin interceptarla para no perderlos.
- **Calendario de Tokio:** las notas de Calendaria se reconocen también con la fecha guardada en el formato interno (mes y día desde cero), así no se crean páginas duplicadas.

## 2.75.4 - Controles de EM y tablas de campaña
- El panel del GM, el menú y el chat consultan el cambio guardado en la reserva. Un diálogo antiguo no revierte un gasto posterior y la ficha permite volver a intentar tras un error.
- Combate muestra PG máximos efectivos y estados por nombre. Las tablas de revisión mantienen visibles los encabezados y resaltan la fila seleccionada.
- La ficha permite limpiar búsqueda y componentes con un botón. Las tablas con encabezados agrupados conservan las etiquetas al reducir la ventana.
- Las pestañas del GM omiten consultas de otras secciones. Se conserva el trabajo de 2.75.2 y 2.75.3.

## 2.75.1 - Revisión de 2.75.0
- **Deshacer EM:** el botón del historial ya no aparece a un jugador cuando la EM la gestiona solo el DJ (antes aparecía y avisaba al pulsarlo).
- **Cola del DJ:** las acciones en espera se quitan del personaje después de hacerse, no antes; si algo interrumpe al DJ a mitad, no se pierden.
- **Errores:** si varias partes del módulo fallan en el mismo evento, ahora se registran todas en la consola, no solo la primera.
- **Controles en GitHub:** las 1470 actividades se prueban también como jugador, con y sin DJ conectado.

## 2.75.0 - Deshacer EM desde la ficha, acciones en espera del DJ y controles automáticos
- **Historial de EM:** el panel de historial muestra un botón para deshacer el último cambio de EM, con su etiqueta y cantidad. El registro se guarda en la reserva, así que también funciona después de recargar y para cualquier dueño del personaje. Se oculta si el saldo ya cambió.
- **Sin DJ conectado:** desplegar, guardar o liberar almas transfiguradas y espíritus malditos ya no falla; queda en espera en el personaje y se hace en cuanto se conecta un DJ. Si al final no se puede, se devuelve la EM que costó. Ajuste nuevo «Guardar acciones de reserva hasta que se conecte el DJ» (activo por defecto). Las técnicas que se usan en el momento (clones, intercambios, absorber, fusión) siguen bloqueándose antes de cobrar.
- **Orden de comprobaciones:** las comprobaciones que cancelan un uso (corrupción, áreas de Midi-QOL y técnicas que necesitan al DJ) se ejecutan ahora antes que cualquier otra parte del módulo, así nada se cobra antes de cancelar.
- **Pruebas en Foundry (Quench):** lote nuevo «checks that need a real Foundry world»: Object Transfiguration sobre un arma real, sentidos que lee Vision 5e, bloqueo de Rain of Light sin DJ, tamaño del dominio en las unidades de la escena y reparto de Body Repel.
- **Controles en GitHub:** cada PR ejecuta las 1470 actividades (con y sin Midi-QOL) y los 78 dominios, y compara CE, dados y salvaciones de cada actividad con el texto del manual.
- **Código:** primeros módulos separados de `jjk5e.js` y un bus de hooks con un registro por evento. El auditor de técnicas reconoce las mecánicas hechas en código.

## 2.74.4 - Auditoría general sin cambios de juego
- Auditoría completa del código y los compendios contra el manual V.6, Creeps and Curses V.3.1 y CT Reversals. No se encontraron fallos ni diferencias con el manual; esta versión no cambia el comportamiento del módulo.
- Revisado: 1343 tests, eslint (también con reglas más estrictas), auditor de técnicas, validación de compendios, prueba de las 1470 actividades y de los 78 dominios con y sin Midi-QOL, costes de EM, daño y salvaciones, efectos repetidos por turno (72), traducciones en/es (2280 claves), dados de golpe y salvaciones de las 7 clases, y el orden de los avisos sin DJ.

## 2.74.3 - Técnicas que necesitan al DJ, sin DJ conectado
- Mismo tipo de fallo que Rain of Light: varias técnicas cobraban la EM y luego no hacían nada si ningún DJ estaba conectado, porque su resultado lo crea el cliente del DJ. Ahora se detienen antes de cobrar con un aviso: clones (Clone, Body Clone y similares), intercambios de Boogie Woogie, Soul Multiplicity (Body Repel e Isómero), absorber un espíritu (Cursed Spirit Manipulation) y Four is a Party.
- El arreglo de 2.74.2 cubre las 126 actividades del módulo con un radio centrado en el lanzador (dominios, Earthquake, Collapse, Storm Creation, Rain of Light…), no solo Rain of Light.

## 2.74.2 - Áreas alrededor del lanzador sin DJ conectado (Midi-QOL)
- **Rain of Light (radio) y otras áreas centradas en ti:** con Midi-QOL y sin DJ conectado, el uso fallaba a mitad con «Could not execute handler 'setupRegion' () as GM». Midi-QOL coloca ese radio y necesita un DJ para engancharlo a tu token. Ahora el módulo lo detiene antes de cobrar nada y explica qué hacer (que el DJ se conecte, o usar la versión en cono o por objetivos). Con un DJ conectado no cambia nada.

## 2.74.1 - Limpieza de áreas instantáneas
- Retira las regiones y plantillas instantáneas de JJK al terminar la tirada de Midi-QOL o tras el plazo de tirada nativa. Reconoce colecciones, objetos de escena y referencias de la tarjeta.
- El GM puede seleccionar restos de tiradas terminadas en J → Limpiar áreas instantáneas. Se excluyen dominios, choques, barreras y efectos persistentes.

## 2.74.0 - GM Dashboard
- La pestaña de hechizos abre con una barra compacta. Técnicas despliega filtros y grupos. RCT, Reversals y Avances quedan a mano sin secciones vacías.
- Panel de campaña para el GM con búsqueda, filtros, vista de combate y diez secciones. Acceso con J → Panel del GM · JJK y la API openGMDashboard().
- Recursos, efectos, votos, dominios, invocaciones, reputación, grados, EXP, entrenamiento de refinamiento y misiones.
- Historial por personaje y deshacer limitado a EM, Breakthroughs y actualizaciones de automatización compatibles.

## 2.69.0 - Restricción Celestial y revisión de doce técnicas
- Actualiza los topes físicos de todas las fuentes en orden por personaje y conserva las excepciones del GM.
- Alinea los controles de Comedian y Pachinko Fever con sus requisitos. Limita Liquid Metal a 4 EM y valida el contador de garras.
- Incluye las mejoras de 2.64 a 2.68 en técnicas, dominios, invocaciones, votos y tratamiento de lesiones.
- Pruebas de ficha y energía sobre 175 actividades. Ver docs/ACTUALIZACION-2.69.md para las comprobaciones pendientes en Foundry.

## 2.68.0 - Cuerpo y alma
- Exige conciencia del alma válida, descarta reservas RCT corruptas y revierte el estado del miembro si falla la retirada del efecto.
- Revalida los tokens en la escena antes de reparar registros de invocación.

## 2.67.0 - Votos vinculantes y condiciones compuestas
- Un objetivo ausente, una referencia sin resolver o PG desconocidos no activan consecuencias por negación. Se validan grupos, comparaciones y eventos antes de aplicar las reglas del voto.

## 2.66.0 - Fusiones y registro de invocaciones
- Totality admite tres formatos de salvación y evita repetir rasgos heredados con nombre alternativo. Abyss valida vida, tamaño y coste. La reparación vuelve a comprobar la identidad antes de retirar tokens o registros.

## 2.65.0 - Choques y protecciones de dominio
- Descarta participantes repetidos y estados incompletos. Una ronda en cola no reduce una apertura nueva. Hollow Wicker Basket busca el origen y objetivo correctos entre varias protecciones.

## 2.64.0 - Técnicas y escalado
- Auditoría por técnica de las referencias de actividades y progresión. Elimina la escala sobrante de Binding Plants y conserva el daño de Piercing Roots. La ficha comprueba la reserva de fusión antes de habilitar su uso.

## 2.63.0 - Reservas y recuperación de energía maldita
- El diagnóstico agrupa los recursos compartidos y muestra el lanzador original. Identifica las reservas sin truncar el listado a 100.
- Revalida cada decisión del DJ dentro de la cola. Los registros duplicados o sin fecha pasan a revisión. Se respeta el vencimiento de cada reserva.
- Incluye las mejoras acumuladas desde 2.59.6. Falta validar la instalación en una copia de Foundry con dos jugadores.

## 2.62.0 - Daño, defensas y curación
- Unifica el máximo efectivo de PG para daño al alma, descanso, recuperación y ajustes de ficha. Respeta un límite de cero.
- Las defensas opcionales actualizan el total de daño y omiten cambios de máximo, curación y PG temporales. No consumen efectos reemplazados o inactivos.

## 2.61.0 - Economía de combate
- El panel y los reemplazos de ataque comparten el cálculo de ataques disponibles. Se excluyen efectos vencidos, desactivados o suprimidos.
- Las reacciones se comprueban por ciclo del combatiente. Si falla la consulta a Midi, se evita conceder una reacción adicional.

## 2.60.0 - Diagnóstico multijugador
- El autodiagnóstico del DJ comprueba respuestas y coincidencia de versiones con los clientes conectados. Menos de dos jugadores no acredita la prueba multijugador. No se usan respuestas para autorizar acciones.
- El informe incluye las dependencias obligatorias. La comprobación de mesa real sigue pendiente.

## 2.59.6 - Diagnóstico y estabilidad de mesa
- Incluye las correcciones de #211 para requisitos obligatorios, recuperación del calendario, configuración de mesa y umbrales de Resonancia.

## 2.59.5 - Instalación de módulos de mesa
- Foundry puede resolver once módulos obligatorios y sus dependencias al instalar desde el manifiesto. El conjunto elegido requiere Foundry 14.369 o superior y D&D 5e 6.1.x.
- Las instalaciones nuevas usan Calendaria 1.1.3 para el calendario japonés sin Atlas. JJK conserva las instalaciones previas. Versiones posteriores de Calendaria pueden volver a solicitar Atlas.
- El diagnóstico separa los módulos obligatorios de los opcionales y muestra los requisitos pendientes.

## 2.59.4 - Transfiguración y selección de tokens vinculados
- La reserva cuenta una sola vez los tokens vinculados al mismo actor cuando se seleccionan a 0 PG. Si se seleccionan actores distintos, se mantiene la protección contra una elección ambigua.
- Los objetivos marcados conservan la prioridad. Los PG desconocidos, vacíos o booleanos ya no se interpretan como cero al seleccionar.
- No cambia la configuración de la regla opcional de 0 PG. Las pruebas en un mundo multijugador siguen pendientes.

## 2.59.3 - Estratega y reserva de Transfiguración
- Transmutada cambia el tipo elemental por lanzamiento en actividades compatibles y conserva la elección en la tarjeta. Cuesta 1 EM adicional.
- El DJ puede gestionar desde la reserva la regla opcional de Transfiguración a 0 PG. Se mantiene la configuración del mundo.

## 2.59.2 - Compatibilidad de animaciones y HUD
- Respeta la configuración de Automated Animations por actividad al decidir los efectos y el audio de JJK5e. Unifica la identificación de impactos de Midi-QOL entre tokens y documentos.
- Detecta BG3 Core sin su adaptador D&D5e y amplía el informe de integraciones del GM.
- Pruebas con perfiles simulados. Sin certificación en un mundo real ni cambios en los módulos externos.

## 2.59.1 - Auditoría del HUD e integraciones
- Consulta conserva la búsqueda durante la carga y permite mostrar todos los resultados. El HUD permite mostrar más de 40 actividades, excluye objetos ocultos y dirige dominios y reacciones al panel o ficha correspondiente. Distingue la EM inversa.
- Midi-QOL admite conjuntos de documentos. Las salvaciones nativas leen la característica completa y delegan en Midi cuando está activo. Se respeta la caducidad explícita sin interferir con DAE y Times Up.
- El autodiagnóstico distingue omisiones, informa versiones y evita borrar actores por nombre. Incluye las correcciones de diagnóstico de #203. Las pruebas multijugador reales siguen pendientes.

## 2.59.0 - Editor de técnicas originales
- Permite revisar, editar y copiar JSON de una técnica antes de guardarla. Para reimportar, pega el JSON y pulsa Revisar. Usa otro nombre para crear una variante sin reemplazar la original.
- Valida costes, alcance, dados, salvaciones, niveles y referencias visuales. Rechaza duplicados antes de escribir.

## 2.58.0 - Sealed Ink con navegación por teclado
- Flechas, Inicio y Fin navegan los controles disponibles. El panel conserva los atajos del navegador y evita restaurar el foco sobre una vista reemplazada.
- Omite redibujos del HUD durante la edición.

## 2.57.0 - Progresión de Restricción Celestial y rasgos de EM
- Sincroniza límites físicos al cambiar de clase y nivel. Al retirar la clase pausa solo los efectos de límite gestionados y conserva las desactivaciones manuales.
- Actualiza los bonos de característica de EM al cambiar su magnitud y retira los que quedan obsoletos.

## 2.56.0 - Choques, regiones e impacto garantizado
- Los marcadores de barrera quedan fuera del impacto garantizado nativo y de Midi-QOL. Las regiones de choque se agrupan por nivel y reconocen vínculos de un solo sentido. Las salvaciones de Midi conservan sus colecciones y documentos fuera del lienzo.

## 2.55.0 - Identidad de invocaciones y copias
- El registro de invocaciones comprueba la identidad del token antes de retirarlo, destruirlo o restaurarlo. Las copias con identidad repetida se muestran en el diagnóstico sin borrarlas automáticamente. Se evita reactivar una fusión retirada durante una actualización de vida.

## 2.54.0 - Escalado de técnicas y reversals
- Al actualizar automatizaciones se conserva el escalado de todas las tablas de daño. La progresión de Laser Light por EM solo se aplica a las actividades que la admiten. Las tarjetas de mantenimiento de Dark Vortex vuelven a comprobar la concentración al tirar daño.

## 2.53.0 - Resolución de daño, defensas y curación
- Unifica la lectura de PG, PG temporales y curación para actualizaciones planas y anidadas. Gag Dodge cancela el daño y la pérdida de máximo sin ofrecer una reacción. El daño no letal no revive a un actor caído. Una salvación de curación pendiente conserva los cambios de PG intermedios.

## 2.52.0 - Economía de combate y reacciones
- Las reacciones de actividad y las de reducción de daño comparten un registro en la ficha. La renovación ocurre al comenzar el turno del actor si figura en la iniciativa.
- Las tarjetas nuevas comprueban su vigencia antes de gastar EM y notifican el uso a Midi-QOL cuando está activo.
- Las palabras usadas como reacción o acción adicional no ocupan un ataque, incluidas las variantes de reacción de dnd5e.

## 2.51.0 - Estabilidad de transacciones y recuperación de EM
- El creador y sus clones de combate serializan los cambios de la reserva compartida. Body Clone mantiene su independencia. Las referencias circulares interrumpen la búsqueda de reserva.
- Deshacer comprueba de nuevo el saldo y las reservas pendientes dentro de la cola. Las solicitudes de jugadores caducadas en espera dejan de cobrarse.
- Recuperación por reserva compartida, sin adelantar el vencimiento ni devolver costes negativos o inválidos. Las operaciones dudosas requieren revisión del GM.
- Se incorpora el plan de pruebas y entregas en docs/ROADMAP-3.0.md.

## 2.50.3 - Compatibilidad con Splatter, Vision 5e, Dice So Nice, D&D5e Animations, Carousel y Calendaria
- **Sentidos:** visión en la oscuridad, vista ciega, sentido de vibraciones y visión verdadera de técnicas, dotes y rasgos usan la ruta actual de dnd5e (`senses.ranges.*`). La antigua dejaba de funcionar tras dnd5e 6.1 y Vision 5e perdía esos sentidos. Las fichas se actualizan solas con *Actualizar automatización*.
- Revisado contra el código de Vision 5e 3.2.3, Carousel Combat Tracker 5.0.5, D&D5e Animations 3.3.0 (y Automated Animations), Splatter 7.1.2 y Calendaria 1.4.11: los enlaces del módulo usan sus API actuales. Dice So Nice 6.4.5 se revisó solo desde el lado del módulo.

## 2.50.1 - Correcciones de simulación y daño periódico
- Se serializa el mantenimiento de efectos y se registra el turno pagado para evitar cobros y aceleraciones repetidos de Projection. Los botones de efectos vencidos quedan inactivos al renderizarse.
- El simulador ofrece solo combinaciones de actividad y nivel con dados compatibles. Se incorporan las tres fórmulas de Resonance y se respeta el daño completo en salvaciones exitosas cuando corresponde.
- Una tirada de daño periódico inválida deja la tarjeta disponible. El fallo al publicar el mensaje de chat no interrumpe la aplicación del daño validado.
- Nuevas pruebas de apertura del panel del GM, selección de actividad, presupuesto, reintentos y duplicados.

## 2.50.0 - Control de fichas y estabilidad en combate
- El GM activo arbitra las tarjetas periódicas de inicio y fin de turno con consultas de Foundry. El efecto conserva las últimas 64 resoluciones para impedir repeticiones.
- Mesa del GM. El estetoscopio abre el control por personaje con alertas de referencias rotas, efectos vencidos o posiblemente repetidos, invocaciones, saldo e historial de EM. Incluye acceso a deshacer, revisar actualizaciones, Breakthroughs, Reversals e integraciones.
- Simulador de práctica sin modificar la ficha, con presupuesto de EM, salvaciones y dados por nivel. La simulación automatizada cubre 360 entradas y 808 actividades en seis niveles. El cotejo textual está en docs/REVISION-2.50.md.
- Faster Throws permite elegir acción o acción adicional. Se validan los valores de Maximum Output y se evitan tiradas periódicas simultáneas en el mismo cliente.
- El GM comprueba el dominio vigente antes de cerrar un choque. Se registra el turno de mantenimiento de las invocaciones y se protegen efectos durante operaciones de EM pendientes.
- Se limita el historial temporal en memoria. Los controles y pruebas son asistidos. La validación en vivo de varios clientes, Midi-QOL y DAE sigue pendiente.

## 2.41.0 - Pestañas, tablas y controles de reacción
- Las pestañas usan el foco de su propia ventana y omiten botones ocultos o deshabilitados. Las tablas conservan las etiquetas correctas con filas combinadas. Una reacción fallida recupera solo los controles que estaban disponibles.

## 2.40.0 - Dominios y shikigamis
- Se reconocen pulsos de iniciativa 20 en español y controles renombrados de Amber, Theia y Zero Hour. Chimera Shadow Garden revalida la escena y las posiciones antes del cobro. Abyss excluye copias del jardín, pruebas rituales y grupos de escenas distintas.

## 2.39.0 - Efectos temporales e integración con Midi-QOL
- Finalizan los pulsos de Unlimited Void y la supresión de Amber cuando expira el efecto. Sweeping Gravity distingue documentos y fichas del mismo objetivo sin duplicar salvaciones fallidas.

## 2.38.0 - Consumo de EM y reacciones de daño
- Se impiden activaciones simultáneas por actor en un mismo cliente y se rechazan tarjetas de rondas anteriores. La tirada se valida antes de cobrar EM. La reacción y la recuperación de vida se registran juntas.

## 2.37.0 - Estabilidad de técnicas, EM y combate
- Dark Vortex comprueba la concentración al reutilizar el vórtice o absorber daño desde la tarjeta. Reconoce tanto el objeto como su actividad de origen.
- Partial Manifestation registra 1, 2 o 3 ataques en combate y cobra solo el primero por turno. El panel indica el contador. Infinity aplica el 6 sostenido hasta el turno siguiente con el efecto activo.
- Teleportation permite elegir el destino antes del gasto en cuadrículas cuadradas y vuelve a validar el alcance al consumir. El modo manual se conserva para otras cuadrículas, círculos y fichas sin permisos.
- Pachinko respeta la duración de los eventos nuevos mientras siga abierto el dominio. Void Steps evita duplicar invisibilidad activa.
- Se deduplican usos con mensaje fuera del motor transaccional y borradores simultáneos de Totality. Se renuevan duraciones de efectos temporales en el flujo alternativo sin Midi.
- Se admiten colecciones de documentos de Midi en la protección antidominio y se evita procesar dos veces el mismo conjunto en Sweeping Gravity.
- Pruebas de costes, accesos y referencias para 113 actividades de 41 entradas a cuatro niveles. La ejecución en una mesa con varios clientes y módulos externos requiere verificación en Foundry.

## 2.36.1 - Seis técnicas con resolución asistida
- Teleportation comprueba alcance y viajeros. Después del gasto permite desplazar fichas propias en cuadrículas cuadradas. El GM verifica consentimiento, espacio disponible y círculos preparados.
- Madness Inducement comprueba los 60 pies del aura con fichas en escena. Theia Mania limita el pulso fuera de combate por tiempo de mundo. Lightning God’s Realm evita contar dos veces al mismo actor vinculado.
- Shadow Strike permite indicar impacto automático o tirar DES para objetivos que controlas y usar el resultado contra CA si tienen éxito. La mesa confirma visibilidad y conocimiento de la técnica.
- Mimicry vuelve a comprobar el objetivo al confirmar ADN y rechaza escalado inválido en copias.

## 2.36.0 - Técnicas rituales del manual V.6
- Se integran las revisiones de Mythical Beast Amber, Ten Shadows, Projection Sorcery, Mimicry y las reservas de espíritus y Uzumaki.
- Cursed Speech, Prayer Song, Ratio, Star Rage y Straw Doll incorporan ajustes de ataques, escalado y seguimiento de turnos. Interjection evita abrir dos selectores al hacer doble clic.
- Se actualizan Blood Manipulation, Construction, Comedian, Idle Transfiguration y Deadly Sentencing con controles de selección, coste y daño.
- Pachinko Fever requiere una apuesta antes del multiplicador. El jugador tira el multiplicador cuando termina el evento. Los dados de Jackpot se resuelven automáticamente y el GM conserva los controles manuales. A nivel 18 se puede elegir el resultado de Luckiest Sorcerer Alive. Si se cierra el selector se mantiene el mayor.
- Se comprueban las referencias de costes, efectos y salvaciones del compendio. Las decisiones narrativas y la adjudicación de objetivos siguen en manos del GM.

## 2.35.4 - Accesos de técnicas y controles de combate
- Los paneles de combate, RCT y reversals omiten objetos ocultos. Al pulsar Usar o Consultar se vuelve a comprobar la visibilidad del objeto.
- El libro conserva la abreviatura completa de una salvación recibida como texto y muestra las pasivas sin colección de actividades sin añadirles un botón de uso.
- Pruebas de regresión para accesos obsoletos, visibilidad, pasivas y salvaciones. La revisión estática y las simulaciones no certifican una partida real de Foundry.

## 2.35.3 - Auditoría de 2.34.0 a 2.35.2
- **Object Transfiguration:** con el cobro automático de EM desactivado, cancelar ya no regala EM y los cambios se aplican (antes siempre decía que costaban más de lo pagado). Si no sostienes ningún objeto, la EM cobrada se devuelve.
- Auditoría de los PR #163–#173: pruebas, humo de las 1469 actividades con y sin Midi, 156 aperturas de dominio, sintaxis de todos los scripts y claves de traducción (sin claves que falten ni marcadores distintos entre inglés y español). Detalle en `docs/INNATE_SPELL_AUDIT_HANDOFFS.md`.

## 2.35.2 - Trabajos, misiones y catálogo
- **Trabajos** en Carrera (Alt+C) con «Formas de ganar dinero». Registra horas, empleo especial y los últimos 50 movimientos. Tool Maker convierte el precio actual y vende una sola unidad tras confirmar.
- **Ascensos y misiones**. Se descartan recomendaciones duplicadas y del profesor. Las pruebas de semigrado requieren acompañante de grado 1 para aprobar. Una resolución guarda el pago y el resultado juntos. El giro secreto queda fuera de las fichas en misiones nuevas.
- **Objetos**. Los cuatro alimentos de shikigami tienen curación nativa. El detector gasta EM al recargar y el talismán menor muestra su área de 5 pies.
- **Técnicas**. La ficha comprueba más requisitos de uso. Flowing Red Scale y Golden Week aplican ventajas y se revisan los límites de invocación. [Cobertura por técnica y pruebas pendientes](docs/REVISION_CATALOGO_2_35_2.md).

## 2.35.1 - Integración del PR #167 (Codex)
- **Hechizos:** los accesos de Codex sustituyen al grupo de invocaciones de 2.35.0: *Shikigamis e invocaciones* y *Habilidades por nivel*, con nivel, tipo de acción, alcance, coste y botón *Usar* (o *No disponible*). Iconos propios del módulo.
- **Vista previa del dominio:** eliges el token de origen, se dibuja el círculo en el mapa mientras decides y la modalidad *sin barrera* se elige antes de pagar. El radio y las casillas siguen la escala de la escena (175 pies = 52,5 m = 35 casillas de 1,5 m), y la ficha del dominio muestra el radio en las unidades de la escena.
- **Configuración rápida:** comprueba si Sequencer, Token Magic FX y FXMaster están activos. El perfil de automatización completa desactiva la confirmación del jugador para transfigurar.
- **Soul Multiplicity:** las criaturas elegidas se vuelven a comprobar justo antes de cobrar. Si la fusión no puede gastarlas, se devuelve la EM una sola vez. El Isómero sigue usando la ficha de la criatura fusionada más fuerte; el ajuste de PNJ de Codex no se incluye.

## 2.35.0 - Reserva fiable, Isómero, Object Transfiguration e invocaciones en Hechizos
- **Idle Transfiguration:** con 32/33 y dos víctimas a la vez solo entra una; la otra avisa de reserva llena. El botón manual y la oferta solo convierten a una criatura que cayó por daño de tu Idle (antes valía cualquier PNJ a 0 PG).
- **Panel:** la línea *Criaturas transfiguradas* muestra la reserva real (n/cupo) y abre la reserva; ya no tiene +/− que solo cambiaban la cifra. Si el contador antiguo no coincidía, se muestra como aviso.
- **Soul Multiplicity:** la fusión gasta las criaturas elegidas solo después de pagar la EM. *Polymorphic Soul Isomer* crea un actor y su token junto a ti durante 1 minuto (se retira solo); si no se puede crear, conservas las criaturas y recuperas la EM. Body Repel reparte sus d8 entre ataques con botones en el chat.
- **Object Transfiguration (inversión):** al usarla eliges objeto, propiedades, pasos de tamaño y Special; máximo 2 × competencia; la EM sobrante se devuelve y *Deshacer* restaura solo lo que cambió.
- **Hechizos:** nuevo grupo *Habilidades de slot e invocaciones* con activación, alcance, coste y disponibilidad (cupo de Ten Shadows). Divine Dogs muestra 1 EM por perro.
- **Dominios:** en escenas en metros, 175 pies son 52,5 m (35 casillas de 1,5 m) en la vista previa, la región y la pertenencia. La vista previa dice turno completo, acción (refinamiento 200) o acción adicional (1000). La limpieza ya no retira las capas del suelo de un dominio abierto.
- **Compendio:** ficha base *Transfigured Creature (base)* en el compendio de shikigamis.

## 2.34.1 - Deadly Sentencing, estados a 0 PG y Sincronizar técnica
- **Deadly Sentencing:** la expansión es gratuita una vez por descanso largo (tantas veces como tu mod. de EM desde nivel 18, Unstopping Justice); después cuesta 20 EM. Los usos gratuitos se ven en el propio rasgo.
- **Estados a 0 PG:** *Inconsciente* (y el *Derribado* que dnd5e le añade) solo se aplica cuando un cambio lleva a la criatura de más de 0 PG a 0. Una ficha que ya estaba a 0 PG, como un personaje nuevo sin PG rellenados, ya no queda inconsciente y derribada al editar sus PG. Al curarse se quitan los dos estados.
- **Sincronizar técnica:** añade los rasgos que faltan para tu nivel, actualiza los existentes desde el compendio y siempre avisa del resultado (antes no decía nada si no había rasgos nuevos).

## 2.34.0 - Transformaciones sin Midi, Idle Transfiguration y dominio en el mapa
- **Idle Transfiguration:** el botón *Transfigurar a la criatura seleccionada* ignora tu propio token (antes decía «Player Character no está a 0 PG» con el PNJ marcado) y la actividad de reserva ya no te marca como objetivo. Si no se crea nada, el jugador ve el motivo: constructo, no está a 0 PG, reserva llena, sin permiso o sin la técnica. Un reintento completa una creación a medias sin duplicarla, y la reserva reconoce criaturas guardadas con el id de mundo del lanzador.
- Solo la acción de Transfiguration (salvación de CON) reduce los PG máximos hasta el descanso largo; el +1d6 del toque ya no.
- **Repartir puntos:** desde la reserva, el jugador reparte entre FUE, DES y CON los puntos quitados a las características mentales; la CA sigue a la Destreza.
- **Soul Multiplicity:** antes de pagar eliges cuántas criaturas fusionas (dos o más). Tras el pago se liberan, y Body Repel suma 1d8 por cada criatura a partir de la tercera.
- Soul Splitting Weapon (Object Transfiguration) se desbloquea a nivel 6.
- **Expansión de dominio:** ya no pide colocar una plantilla. Antes de pagar muestra centro, radio, casillas de la escena, diámetro, perímetro y coste, con *Expandir* y *Cancelar* (ajuste *Vista previa al abrir un dominio*).
- **Sin Midi-QOL, las técnicas que afectan a su usuario se aplican al usarlas:** Mythical Beast Amber Release (Stage 1 y siguientes), Ignition, Infinity, Alteration, armaduras, posturas y el resto de las 185 actividades de este tipo ya no esperan a *Aplicar* en la tarjeta del chat. Ajuste *Aplicar efectos propios sin Midi-QOL*.
- Intangibility y las técnicas que se bloquean a sí mismas cobran su EM antes de aplicar el efecto.
- Un uso no permitido (por ejemplo Mantle of Courage sin Ignition) avisa en vez de no hacer nada; las actividades de dominio con el dominio cerrado dicen por qué.
- **Dominio en el mapa:** el radio sigue en 175 pies, pero el sigilo y la onda se centran en el lanzador y ocupan como máximo 16 y 11 casillas; el anillo del muro solo aparece si la barrera cabe en el mapa; el fondo no enmarca el mapa y su opacidad por defecto baja a 0,25.

## 2.33.5 - Rules of Thumb y Optional Rules
- **Tough Trials:** el GM elige cualquiera de los cuatro aumentos y +2 a entre una y tres características.
- **Cursed Upon Death:** la dote nueva es de energía maldita o de técnica innata.
- **Six Eyes Dependency:** el sostén de Infinity con 6 automáticos cuesta 4 EM.
- **RCT Weakness:** el RCT tampoco cura a maldiciones PNJ (generadas o de tipo Cursed/Vengeful Spirit).
- **Heavenly Restriction:** botón para localizar una maldición (Percepción CD 18 − VD).
- **Caída:** caer sobre una criatura objetivo pide su salvación de Destreza (CD 15 +2 por tamaño mayor) y reparte el daño si falla.

## 2.33.4 - Auditoría de dotes generales y RCT
- **RCT del Support Specialist:** a nivel 5 recibe la reserva de curación y cura 20 PG por EM; 30 PG y reserva × mod. de EM con Reverse Technique Understanding; 35 PG y reserva doble con Mastered Reverse Technique. **Reverse Cursed Master** duplica reserva y curación por EM. La regeneración de miembros y de daño de alma usa esa curación por EM.
- Un RCT despertado por otras vías ya no da la competencia en Medicina del Support Specialist.
- **Dotes:** Tough y Gunner activos por defecto; Cursed Energy Perception da pericia; Darkvision (1 PP) 120 pies a nivel 8; Increased Speed +10 a nivel 10; Alternate Movement Improvement excava 15 pies a nivel 10; Poisonous Weapon escala a 3d4 y 4d4; Fangs y Gnarled Fist usan CD 8 + BC + FUE; Greater Flight Improvement da vuelo 30 con levitar; Heavy Armor Master reduce 3 el daño no mágico con armadura pesada; Perfect Form sube el máximo de FUE, DES y CON y añade Extra Eyes.
- Errata en la tabla de Hate Separation.

## 2.33.3 - Compatibilidad con Sheet Tailor (Freeform Sheets)
- **Sheet Tailor: Character Sheet Editor** (módulo `freeform-sheets`, antes Freeform Sheets) 0.7.0 recomendado y compatible. JJK amplía su adaptador de D&D 5e sin reemplazarlo: las páginas, tiradas y listas de dnd5e siguen igual.
- Grupo de tiradas **Jujutsu Kaisen** para cualquier botón de una hoja libre: panel JJK, gastar 1 EM, recuperar 1 EM, EM de descanso corto, Maximum Output, votos vinculantes e invocaciones.
- *Ruta de datos* sugiere la energía maldita (`system.resources.<ranura>.value` y `.max`, según el ajuste *Recurso de EM*).
- La franja JJK, el medidor de EM, la fila rápida de PNJ y el botón de subir de nivel no se insertan en la ventana de la hoja libre; la hoja dnd5e acoplada dentro los conserva. Las técnicas de las listas de objetos usan el flujo de actividades de dnd5e, así que la EM se paga igual que en la hoja nativa.
- Si una versión futura de Sheet Tailor mueve su adaptador de D&D 5e, JJK no registra nada y la hoja libre funciona con su propio adaptador.

## 2.33.2 - Auditoría de los spells de técnica
- Revisión de las 505 entradas de técnicas y dotes (1288 actividades) contra el manual: salvaciones, tipo de daño, plantillas, ataques, condiciones, usos y curaciones. Todas calculan su coste y sus fórmulas sin errores.
- **Technique Ignition:** salvación de EM para una criatura no dispuesta, repetida al inicio de su turno.
- **Spatial Skirmishing:** salvación de FUE con Red en el puño. **Slow Dance:** la repetición es salvación de EM.
- **Nail Volley:** el cono crece 10 pies por clavo. **Impasto Canvas:** plantilla de terreno difícil de 15 pies.
- **Ascetic Void:** curación de 2 × mod. de EM al inicio del turno volando. **Dragon Pulse:** 5 PG temporales por criatura que falla.
- **README** actualizado con las novedades de 2.33, la tabla con y sin Midi-QOL y los límites actuales.

## 2.33.1 - Sin Midi-QOL completo y reglas que quedaban al DJ
- **Todas las banderas de Midi funcionan sin Midi-QOL.** superSaver, magicResistance, grants.disadvantage.save, max.damage e ignoreCover tienen ahora equivalente nativo. La reducción de daño (`DR.all`) ajusta también el total que dnd5e 6.1 aplica a los PG.
- **Dismantle:** rango crítico 19/18/17/16 en 3.º/6.º/11.º/18.º y ventaja contra un objetivo que no ve la técnica.
- **Teleportation:** las marcas duran una semana desde el 6.º; marcar es acción gratuita desde el 11.º.
- **Divebomb:** +1d4 por cada 15 pies en línea recta. **Fortissimo:** el siguiente daño sale al máximo.
- **Cursed Doll Transformation:** la criatura vinculada recibe ¼ del daño que recibes, ignorando resistencias e inmunidades.
- **Revisión final de técnicas.** Las 1284 actividades de técnicas y dotes calculan su coste sin errores (con y sin escalado). Todas las fórmulas de daño, curación, topes y efectos se pueden evaluar, y ningún efecto aplicado a otra criatura lee los datos del objetivo en vez de los del lanzador.

## 2.33.0 - Midi-QOL opcional, Foundry 14.371 y BG3 Inspired HUD
- **Midi-QOL y DAE pasan a ser opcionales.** El módulo funciona con D&D 5e nativo. Sin Midi-QOL, las banderas de Midi de los efectos JJK se aplican a las tiradas nativas: ventaja y desventaja (incluidas las que el objetivo concede), fallo automático, crítico contra un objetivo y reducción de daño. Lo controla el ajuste *Banderas de efectos sin Midi-QOL*. Siguen siendo solo de Midi: superSaver, magicResistance, max.damage, ignoreCover y grants.disadvantage.save. Al arrancar y en la revisión de salud ya no se exige Midi-QOL; DAE solo se pide si Midi-QOL está activo.
- **Midi-QOL 14.7.2 (verificado) y DAE 14.6.11.** La distancia de Midi trata -1 (muros) como fuera de alcance e Infinity (no medible) como medida de rejilla. La opción de daño usa `options` en lugar del alias obsoleto `calcDamageOptions`. La revisión de salud avisa si Midi 14.7 corre sin dnd5e 6.1 o con DAE anterior a 14.6.11.
- **Foundry 14.371 (verificado) y dnd5e 6.1.2.** Marcar a una criatura como derribada o muerta ya no repite un id de efecto existente, que Foundry 14.371 rechaza con `keepId`.
- **HUD.** Se recomienda BG3 Inspired HUD – D&D5e (con su Core) en lugar de Argon y Token Action HUD. Los puentes de Argon y Token Action HUD siguen activos para quien ya los use. Quench recomendado en 0.10.0.
- **Auditoría global de técnicas, lotes 4 y 5.** En dnd5e 6.1 el tope de escalado es el valor (1 + EM extra): se corrigieron 15 topes (Lapse Blue, Offensive Infinity, Reversal Red, Shadow Clones, Repelling Forces, Brutal Bombardment, Sunny Day, Replay, Earthen Insect Trance, Liquid Metal, Rock Burst, Cursed Painting, Glass Weakening) y Reduced/Maximum Output. Rock Burst es una reacción gratuita. Cursed Spirit Absorption y Annihilation se pueden usar como acción o reacción. Shooting Star (Disaster Flames) es una acción adicional que da vuelo de 60 pies durante mod. de EM asaltos por EM.
- **Auditoría de código.** Claves de idioma, ajustes y hooks de dnd5e revisados sin fallos. El vuelo de los borradores de Abyss usa `movement.speeds` de dnd5e 6.

## 2.32.2 - Revisión de la auditoría de técnicas
- **Inverse y Power Inversion.** El daño recalculado se aplica a los PG usando la característica de EM elegida. Los componentes de curación, PG temporales y máximo de PG se conservan.
- **Fate, Star Rage y Cursed Circuitry.** Strong Destiny, Virtual Mass y Circuit Breaker actualizan la duración con los campos de Foundry 14. Los efectos caducados dejan de contar como requisitos o bloqueos para las actividades.
- Se recuperaron los [relevos de auditoría de Claude](https://github.com/crislobos14-art/JJK5e/blob/v2.32.2/docs/INNATE_SPELL_AUDIT_HANDOFFS.md) y sus casos pendientes de prueba en Foundry.

## 2.32.1 - Correcciones de técnicas y dominios
- **Black Box.** Dark Cube, Perfect Cube y Midnight Armor permiten elegir todos los refuerzos válidos. Si el DJ rechaza la colocación de un cubo por alcance, el módulo devuelve la EM gastada. Perfect Cube registra sus cinco refuerzos iniciales y la resistencia al daño. Primordial Gap mejora los Dark Cubes creados dentro de su apertura.
- **Blazing Courage.** Se comprueban el tope de Ignition y el requisito de activación de Mantle of Courage. Las quemaduras de Conflagration usan la competencia del lanzador y se retiran al acabar el descanso largo de la víctima. Freezing Resolve respeta su límite de EM y Mantle of Resolve conserva los dados de frío al activarse.
- **Fire of the Heart.** El DJ aplica una sola tirada de fuego a las criaturas elegidas del dominio. Si falla la creación de la tarjeta, se puede volver a intentar. El pulso se detiene al avanzar de asalto. El impacto garantizado de armas cuerpo a cuerpo equipadas exige un dominio completo.
- **Auditoría desde v2.32.0.** Incluye las correcciones ya integradas de Esoteric Art a Voracity y tres lotes de ajustes globales de dados, alcances, duraciones y escalado. La [auditoría](docs/INNATE_SPELL_AUDIT.md) identifica las comprobaciones que quedan pendientes en Foundry.

## 2.32.0 - Overhaul de técnicas: Blood Manipulation a Eight Heads
- **Blood Manipulation:** Convergence cargada suma dados de competencia, sube el dado un paso y +30 pies (×2 si se carga otro turno). Crimson Binding solo apresa hasta tamaño Grande. Blood Puppet impide usar la técnica.
- **Body Manipulation:** con Brain Manipulation, el objetivo tira CON antes de cada rasgo de técnica; si falla, pierde la EM.
- **Centipede Shroud:** un solo shroud a la vez (ciempiés y milpiés juntos desde nivel 11) y +1d10 también en golpes cuerpo a cuerpo de EM. Earthquake como acción adicional exige el ciempiés invocado.
- **Comedian:** los gags exigen Comedy activa, el esquive anula un solo golpe y Powerful Punchline no mata. Straight Man y Comedy no se pueden combinar.
- **Construction:** Insectoid Armor da inmunidad desde el nivel 18.
- **Contractual Recreation y Construction:** Black Friday y Threefold Affliction hacen gratis sus rasgos con el dominio abierto.
- **Cursed Cannon:** Granita Lusso deja en Technique Burnout; tras Il Gran Dolce se puede seguir usando Granite Blast.
- **Cursed Circuitry:** Open Circuit hace daño por cada EM gastada; con Circuit Breaker los circuitos duran 8 horas.
- **Cursed Corpse Creation:** Imbuement pasa la EM del creador al núcleo del cadáver.
- **Cursed Transmutation:** Shell da 5 PG temporales por EM; todas las opciones de Areal Transmute cuestan 6 EM y la detonación exige preparar el terreno.
- **Dark Claw:** el golpe exige la garra formada, Brutal suma un dado del tamaño actual y Absorbing Claws cura sola.
- **Disaster Flames, Storms, Tides, Verdure y Vermin:** las erupciones gastan volcanes; Sunny Day y las tormentas se excluyen; el anillo de agua no se renueva activo; Cursed Buds quita PG y roba EM; Stillbirth Colony exige salvación para curarse.
- **Divergent Fist:** Divergent Flow repite el daño como necrótico al inicio del turno del objetivo (con Extreme, salvación o Disoriented).
- **Dragon Vein:** World Anchor da PG temporales al empezar el turno en el suelo.
- **Earth Manipulation y Dehydration:** límites de escalado corregidos.
- **Eight Heads:** Eight Lives cuenta 8 vidas (vuelve una cada 8 días) y limpia condiciones salvo el agotamiento.
- Detalle, fuentes y pruebas pendientes en Foundry: [auditoría técnica](docs/INNATE_SPELL_AUDIT.md).

## 2.31.6 - Auditoría de técnicas malditas complejas
- **Dark and Light, Faceless God y Shadow Killer:** correcciones en duración, corrupción, pulsos de dominio y resolución de ataques desde sus actividades nativas.
- **Vengeful Spirit Manipulation y Mimicry:** manifestación involuntaria, límites de copia y de invocación, última utilización de una copia y lanzamiento desde True Mutual Love.
- **Limitless, Ten Shadows y Mythical Beast Amber:** salvaciones de Unlimited Void, escalado, rituales, copias de shikigamis, cargas por objetivo y reversión.
- **Antigravity System:** correcciones para Lasting Field, Zero Gravity, Antigravity Shield, Sweeping Gravity y Light Fall.
- **Auspicious Beast Summon, Black Bird Manipulation y Black Box:** correcciones de tiempos, CD de EM, contadores, costes de reversión y límites de refuerzo y tamaño de las barreras.
- La [auditoría técnica](docs/INNATE_SPELL_AUDIT.md) registra las reglas contrastadas, las comprobaciones simuladas y los casos pendientes en Foundry con dnd5e, Midi-QOL y DAE.

## 2.31.5 - Revisión de la 2.31
- **Mimicry:** al pulsar «Actualizar todos», una técnica copiada ya no se convertía en técnica propia y permanente: ahora conserva su marca de copia y sus usos.
- **Cursed Spirit Manipulation:** absorber un espíritu ya no borra del mapa otras copias del mismo PNJ; solo desaparece la ficha absorbida.
- **Transfiguración con Midi-QOL:** cuando el jugador hace la tirada, ahora también recibe el aviso «Transfigurar / Dejarlo». Antes se transformaba sin preguntar. Si el DJ y el jugador detectan la misma muerte, el aviso sale una sola vez.
- **Clone:** la penalización por clon muerto también termina al pasar un minuto real, porque fuera de combate el tiempo de juego no avanza.
- **Get Crushed:** si el DJ retrocede un turno, ya no vuelve a quitar PG máximos.
## 2.31.4 - Aviso emergente de transfiguración y almacenamiento solo en la técnica
- **Aviso emergente:** cuando una criatura cae a 0 PG por Idle Transfiguration, al jugador conectado que controla al lanzador le aparece un aviso en pantalla, «Transfigurar» / «Dejarlo». Si no hay ningún jugador conectado (o el lanzador es un PNJ), el aviso le aparece al DJ. La tarjeta del chat solo se usa si no se puede mostrar el aviso.
- **Almacenamiento:** se quitaron del panel JJK los botones de criaturas transfiguradas y de espíritus. El almacenamiento está solo en la pestaña de conjuros de la técnica, para quien la tiene.
## 2.31.3 - La transfiguración la decide el jugador
- **Decisión del jugador:** cuando una criatura cae a 0 PG por daño necrótico de Idle Transfiguration, el jugador del lanzador recibe una tarjeta privada con el botón «Transfigurar». El DJ ya no tiene que aprobar nada; el módulo solo comprueba la técnica, los 0 PG, que no sea un constructo y que quede espacio. El ajuste «Preguntar antes de transfigurar» (activado por defecto) permite volver a la transfiguración inmediata.
- **Almacenamiento en la pestaña de conjuros:** la sección de la técnica muestra «Criaturas transfiguradas · N / máx.» con el botón «Abrir almacenamiento». Los espíritus malditos de Cursed Spirit Manipulation también aparecen ahí.
- **Liberar una criatura** ya no pide la aprobación del DJ.
## 2.31.2 - Panel de características y tokens sin estados heredados
- **Panel para subir características:**
  - dnd5e 6 coloca cada característica en una cuadrícula con áreas propias. Por eso el nombre quedaba arriba, separado de sus controles, y cada fila ocupaba mucho alto.
  - Ahora cada característica es una tarjeta compacta (nombre | − | valor | +), con el modificador debajo, en 3 columnas (1 en ventanas estrechas).
  - El contador de puntos ya no sale repetido.
- **Tokens nuevos:**
  - Un token que se crea con PG por encima de 0 ya no arrastra los estados automáticos de 0 PG (derribado, inconsciente, muerto) que el actor tenía de una pelea anterior.
  - Los clones no heredan las condiciones de su creador.
  - Los espíritus absorbidos se guardan sin esos estados.
  - Una hoja sin PG máximos todavía no cuenta como «a 0 PG».
## 2.31.1 - Clones más ligeros y criaturas transfiguradas
- **Rendimiento de Clone y Body Clone:**
  - Los clones de combate ya no tienen visión, luz ni modos de detección propios. Cada token con visión obligaba a Foundry a recalcular muros y niebla para su dueño.
  - Los clones tampoco reciben los brillos de Token Magic FX de su creador.
  - Body Clone conserva su visión, porque ves a través de sus sentidos.
- **Criaturas transfiguradas:**
  - Una criatura que llega a 0 PG por daño necrótico de Idle Transfiguration se transforma también cuando la tirada se hizo en el cliente de un jugador (Midi-QOL): el DJ recibe el aviso y crea la criatura.
  - Una misma muerte ya no puede crear dos copias.
- **Almacenamiento:** nueva actividad «Transfigured creatures (storage)» en Transfiguration. Abre tu reserva para sacar, guardar o liberar a las criaturas. También está en el panel JJK.
## 2.31.0 - Técnicas complejas, lote 3
- **Copy (Mimicry):**
  - Al ordenar al espíritu con una criatura seleccionada, el módulo guarda su ADN.
  - Replicate deja elegir una técnica vista y hace la prueba de EM (CD del usuario + 2, sin tirada si ya la copiaste antes). Añade la copia con tantos usos como tu competencia, el doble si tienes una extremidad del usuario.
  - Puedes tener tantas copias como tu modificador de EM; si te pasas, se pierde la más antigua.
  - Las copias solo se usan en su forma base y desaparecen al gastar los usos.
- **Cursed Spirit Manipulation:** nueva reserva de espíritus malditos en el panel JJK.
  - **Absorber:** a 0 PG o con VD menor que tu competencia. Por encima de tu nivel hay que superar una salvación de CON; si fallas, recibes 2 niveles de agotamiento y daño necrótico.
  - **Comer muchos:** cada 10 espíritus (20 con Perfect Control) haces una salvación de SAB.
  - **Invocar:** cuesta EM igual a su VD; Perfect Control lo reduce y en Womb Profusion es gratis. También se pueden retirar y exorcizar. Si un espíritu llega a 0 PG, se pierde.
  - **Curse Infused Spirits:** mejora los atributos de tus espíritus, les da inmunidades y les devuelve los PG al descansar.
  - **Uzumaki:** gasta 2 o más espíritus y aumenta su área y su daño.
- **Cursed Speech:**
  - +1 CD por cada EM extra en Return, Run Away, Get Twisted y Die. Sleep, Blast Away y Explode escalan con la EM extra.
  - Don't Move y Die solo funcionan si el objetivo no supera su límite de PG.
  - Get Twisted rompe un brazo o una pierna y quita PG.
  - Get Crushed reduce los PG máximos y vuelve a hacerlo al inicio de cada turno del objetivo.
- **Boogie Woogie:**
  - El DJ mueve las fichas, así que ya puedes intercambiarte con criaturas que no son tuyas.
  - Antes de Woogie solo se intercambian criaturas dispuestas. Con Woogie, dos criaturas pueden intercambiarse entre sí y las enemigas pierden la reacción.
- **Projection Sorcery:**
  - El mantenimiento de 1 EM por turno se cobra solo, y la técnica da un ataque adicional.
  - Acceleration suma velocidad cada turno seguido, y Fastest Sorcerer Alive se activa con Projection.
- **Clone:** solo cuentan los clones vivos, y cada clon muerto resta 1 al límite durante 1 minuto.
- **Private Pure Love Train (Pachinko Fever):**
  - La apuesta elige el evento y su duración. El multiplicador repite solo los dados del jackpot, y el arcoíris da jackpot directo.
  - El Jackpot cura al inicio de cada turno, devuelve un uso gratis del dominio y lo cierra sin quemadura.
- **Deadly Sentencing:**
  - Better Evidence tira 2 pruebas (3 a nivel 18) y se queda con la mejor.
  - La confiscación quita primero los objetos mágicos (los retira el DJ). Si no hay, bloquea la técnica innata, y si tampoco hay técnica, la EM.
- **Blood Manipulation:** Quick Convergence se paga con EM extra al usar Blood Techniques, solo si tienes Convergence.
- **Idle Transfiguration:** se aplican las restricciones de Self-Alteration, y Size Change no se acumula.
## 2.30.2 - Correcciones de técnicas malditas complejas

- **Dark and Light.** Se documentó la revisión de costes, áreas, escalado y dominio contra Creeps and Curses V.3.1.
- **Vengeful Spirit Manipulation.** Partial Manifestation inflige 1d12. Mimicry remite a la Garra del espíritu. Stronger Bond concede al token invocado la mitad de los PG actuales del invocador como PG temporales.
- **Limitless.** Infinity separa la reacción del mantenimiento. Lapse Blue escala su área y su daño. Offensive Infinity y Unlimited Void ajustan la selección de objetivos.
- **Ten Shadows.** Las actividades de sombras usan Acrobacias y el escape del dominio usa Atletismo. Light Manipulation incorpora el destello de nivel 11.
- **Mythical Beast Amber.** Release consume un uso vitalicio. Las actividades respetan su etapa y Cursed Beam escala hasta 4 EM adicionales. Suppression requiere Release activo y concentración.
- Se actualizaron la auditoría de reglas y los casos de prueba. La verificación en una mesa real de Foundry con Midi-QOL y DAE queda pendiente.

## 2.30.1 - Correcciones de la automatización de mesa
- **«Falla por 5 o más»:**
  - El resultado extra ya no se aplica dos veces si se repite la salvación o la tarjeta.
  - Sin Midi se usa la CD real de la salvación.
  - Con Midi se reconoce al objetivo aunque Midi lo guarde como ficha o como documento.
  - Funciona con varios DJ conectados.
- **Efectos de cada turno sin Midi:**
  - Cada tarjeta se resuelve una sola vez, aunque otro dueño la pulse o la página se recargue. Si se cancela la tirada, el botón sigue disponible.
  - Si el DJ vuelve atrás un turno, ya no se repiten las tarjetas.
  - Después de recargar se avisa también del final del turno anterior.
  - Las fórmulas con datos que un PNJ no tiene cuentan como 0 en lugar de fallar.
  - El robo de EM de Cursed Bud ya no quita PG.
  - Ya no salen tarjetas de solo recordatorio (Jackpot y Corrupción ya se gestionan aparte).
- **Corrupción Mental:** bajar no pasa del mínimo (0, o 25 % por encima de 25 %), así que al volver a subir se nota de inmediato.
- **Reacciones contra el daño:**
  - Se devuelven primero los PG y después los PG temporales que absorbió el golpe, respetando el máximo efectivo.
  - Absorb de Dark Vortex solo se ofrece mientras se mantiene la concentración en el vórtice.
  - Flow aplica además su bono de daño residual.
- **Sonidos:** una técnica que alcanza a varios objetivos hace sonar cada sonido una sola vez.
## 2.30.0 - Automatización de mesa: márgenes, turnos sin Midi, reacciones y sonidos
- **«Si falla por 5 o más» automático:** el módulo resta la tirada de la CD y aplica el resultado extra. Funciona con Midi-QOL y con las salvaciones nativas de la tarjeta. Afecta a:
  - Gravity System y Dehydration: 1 nivel de agotamiento.
  - Cursed Spirit Absorption: +1 nivel al fallar por 5 o más y otro +1 al fallar por 10 o más.
  - Sky Destruction: aturdido.
  - Maximum: Conflagration: quemaduras graves.
  - Heat Extinguishment: velocidad 0 hasta el final de su turno. Es nuevo y también tiene botón manual.
- **Efectos de cada turno sin Midi-QOL** (ajuste «Efectos por turno sin Midi-QOL»):
  - Al inicio o al final del turno, el DJ publica una tarjeta con los efectos que repiten salvación o hacen daño, como el apresado por hielo, Rain of Light, Irradiated Light, el sangrado o 1000 Needles.
  - El dueño o el DJ pulsan «Tirar»: el módulo tira la salvación o la prueba, aplica el daño según el resultado y termina el efecto si la salvación se supera.
- **Corrupción Mental en el panel JJK:** muestra el porcentaje con botones −5 y +5. Bajarla a 0 la limpia. El efecto resumen ya sale traducido.
- **Reacciones contra el daño** (ajuste «Reacciones contra el daño»):
  - Al recibir daño, su dueño ve una tarjeta para usar la reacción: Defensive Form, Absorb de Dark Vortex, Kinetic Absorption (solo contundente, perforante o cortante), White Space o Flow.
  - El botón gasta la EM, tira la reducción y devuelve los PG. Solo se puede una vez por asalto.
- **Sonidos por momento de la animación**, generados por código: rayo, lluvia, estela, destello y oscuridad. Suenan junto a las animaciones de Dark and Light, para el mismo público.
- **Dotes automatizadas:**
  - Blessing of the Hydra: una resistencia o inmunidad a elegir durante 1 hora.
  - Maximum: Fortress: PG temporales = 4 × EM actual, con resistencia contundente, perforante y cortante que se quita sola al acabarse esos PG.
  - Maximum: Absolute Perspective: salvación de EM, engañado 1 minuto y (competencia)d6 psíquico.
  - Super Gag, Written on your Face: desventaja en los ataques.
  - Cursed Weapon: Tail: tirada para sumar a la CA, con y sin EM.
  - Tides of Harmony: la reacción de 1d6.
  - Maximum: Antithesis: daño de fuerza o necrótico igual a 2 × mod. EM.
## 2.29.23 - Verificación de los últimos cambios
Revisión de las versiones 2.29.13 a 2.29.22, con pruebas de punta a punta que crean y borran efectos y objetos y disparan los hooks reales:
- La Corrupción Mental se acumula y se limpia.
- El agotamiento suma niveles reales y se detiene en 6.
- Solo escribe el DJ activo.
- Un PNJ hechicero recibe su barra de EM al añadirle una técnica.
- Frostbite aparece y desaparece con el apresado.

También se comprobó:
- **Bloqueos de técnica:** se liberan siempre, también si algo falla, así que ninguna técnica se queda trabada.
- **Botones y pestañas:** todos los botones y pestañas del panel JJK y de las ventanas tienen su acción.

Se corrige:
- **Frostbite:** no se activaba si el estado llegaba como lista en vez de conjunto.
- **Black Flash:** un fallo en sus efectos posteriores dejaba un error sin capturar en la consola.
## 2.29.22 - Auditoría general del código
Revisión de todo el módulo:
- **Hooks:** que solo escriba un cliente, por propietario o DJ activo, y sin `pre*` asíncronos.
- **Efectos creados por código:** todos usan el formato de Foundry 14 (`fxData`, `effChanges`).
- **Compendios:**
  - salvaciones sin habilidad o sin CD;
  - daño vacío o sin tipo;
  - curaciones vacías;
  - plantillas sin tamaño;
  - fórmulas con paréntesis rotos;
  - claves de efecto vacías;
  - modos inválidos.
- **Interfaz:** variables CSS sin definir, macros que llaman a funciones de la API que no existen y textos sin escapar.

Se corrige:
- **Animaciones de área con Foundry 14:** en las Regions de dnd5e 6, el origen es el token y la actividad va aparte. Por eso la lluvia de Rain of Light, el remolino de Dark Vortex y los demás efectos de área no se reproducían al colocar la plantilla. Ahora se leen bien, y la animación sale desde el token del lanzador.
- **Charger y Unstoppable Legion:** su daño extra no tenía tipo. Ahora deja elegir contundente, perforante o cortante, como el arma.
## 2.29.21 - Revisión de errores y colisiones
Revisión de las versiones 2.29.13 a 2.29.20:
- análisis estático con reglas de errores, variables sin definir y claves duplicadas;
- ajustes, menús, atajos y herramientas registrados dos veces;
- IDs de compendio, actividades y efectos duplicados;
- choques entre los hooks nuevos de efectos (Corrupción Mental, agotamiento, Frostbite y agotamiento temporal).

Se corrigen dos fallos de la 2.29.20:
- **Tokens no vinculados:** al poner un token de un PNJ hechicero sin EM, la barra podía crearse dos veces: una en el token y otra en su actor base. Ahora se crea solo en el actor base y el token la hereda.
- **Compendios:** editar un PNJ dentro de un compendio ya no intenta crearle la reserva de EM.
## 2.29.20 - Barra de EM en todos los PNJ hechiceros y shikigami
- **Shikigami del compendio:** los 12 de Ten Shadows traen ya su reserva de energía maldita, de 3 × VD + 4 (mínimo 4): Divine Dogs 5, Nue 7, Mahoraga 79, etc. Vengeful Spirit ya tenía la suya.
- **Barra automática:** el DJ activo da la barra de EM a todo PNJ que la use y no la tenga:
  - shikigami;
  - hechiceros generados;
  - PNJ con una técnica JJK o con una clase JJK;
  - PNJ con habilidad de EM elegida.
  
  Ocurre al crear el PNJ, al añadirle una técnica o al poner un token suyo no vinculado en la escena.
- **PNJ que ya estaban en el mundo:** reciben la barra al cargar esta versión, y también con «Actualizar automatización de todos los actores».
- **Sin cambios:** las maldiciones generadas, que usan técnicas de recarga, y los monstruos normales. A esos se les puede dar la barra con «Dar energía maldita» en la cabecera de su hoja.
## 2.29.19 - Actualizar todas las hojas desde la barra del DJ
- Botón nuevo en Herramientas del DJ: «Actualizar automatización de todos los actores». Trae a todas las hojas los cambios de técnicas, dotes, rasgos y equipo del compendio. Antes enseña qué actores están desactualizados y pide confirmación. Conserva usos gastados, equipo, elecciones y la habilidad de EM.
- Sigue estando en el panel JJK de cada hoja, para un solo actor; en la sección del DJ del panel, para todos; y en los ajustes del módulo. Al cambiar de versión se ejecuta solo, salvo que lo desactives en los ajustes.
## 2.29.18 - Dark and Light revisado contra Creeps and Curses
Revisión de todas las actividades de Dark and Light y sus dotes. Daño, escalado, salvaciones, estados, costes, ventaja y Laser Light estaban bien. Se corrige:
- **Defensive Constructs:** el escudo de luz no daba el +2 a la CA. Ahora la actividad lo aplica durante 1 minuto.
- **Dark Vortex (Absorb):** la reacción tira el daño del vórtice (6d10, 10d10, 14d10 o 18d10 según nivel) para saber cuánto daño se reduce.
- **Animaciones:** Dazzling Glare, el escudo y el panel de luz y el Light Speed como acción adicional tienen ya su propia animación.
## 2.29.17 - Pruebas dentro de Foundry
- **Autoprueba del módulo (DJ):** está en Herramientas del DJ → «Autoprueba del módulo». Ejecuta pruebas dentro del mundo con actores temporales, que se borran al terminar, y envía el resultado al DJ por el chat. Comprueba:
  - los compendios;
  - los efectos aplicados sin Midi-QOL;
  - el agotamiento acumulable;
  - la Corrupción Mental;
  - Frostbite;
  - el botón de limpieza;
  - las armas defensivas;
  - las coreografías de Dark and Light.
- **Quench:** si el módulo [Quench](https://foundryvtt.com/packages/quench) está activo, las mismas pruebas aparecen en su ventana como tres lotes `JJK5e: …`. Queda como módulo recomendado.
- La guía está en `docs/testing/en-foundry.md`.
## 2.29.16 - Auditoría del código para Foundry 14 y dnd5e 6
Revisión completa del módulo: manifiesto, compendios (enlaces, actividades, efectos y costes), traducciones, ajustes, plantillas y recursos. Todo está en orden. Se corrigieron estos fallos:
- **Efectos aplicados desde la tarjeta sin Midi-QOL:** dnd5e 6 en Foundry 14 guarda el origen en `system.origin`, y el módulo solo miraba `origin`. Se arregla:
  - la CD, el modificador de EM y el nivel del lanzador en los efectos (por ejemplo, Immobilizing Eyes no restaba nada);
  - el botón de limpiar efectos de técnica;
  - el fin de los efectos de técnica con el Technique Burnout;
  - Frostbite y True Mania.
- **Efectos creados por el módulo en Foundry 14:** Máxima potencia sostenida, el Jackpot de Pachinko, el +1 de CA de las armas defensivas, la Corrupción Mental y Frostbite usan ya el formato de Foundry 14. Antes podían no caducar o no aplicar el cambio.
- **Agotamiento que se acumula:** dnd5e y Midi-QOL refrescan un efecto que ya está, así que aplicar dos veces «+1 agotamiento» solo contaba uno. Ahora estos resultados suman niveles reales de agotamiento, que se recuperan con el descanso. Afecta a Gravity System, Dehydration, Heat Dissociation, Cursed Spirit Absorption, Hollow Purple, Star Crossed, Shears of Three Fates y Blackened Blood.
- **Corrupción Mental que se acumula:** por la misma razón, el +5 % repetido no sumaba. Ahora cada aplicación se anota en la criatura. Borrar el efecto «Mental Corruption» la limpia.
- **Improved Body:** +4 a FUE, DES y CON, competencia en salvaciones de DES, inmunidad a envenenado y enfermedad, como dice el manual. Si alguien ya lo había sumado a mano, conviene quitarlo.
- **Living Prison (Stirring):** resistencia a veneno.
## 2.29.15 - Dotes revisadas contra el manual V.6
Revisión de las 397 dotes contra el manual: condiciones, salvaciones, daño y agotamiento. Se corrige lo que faltaba:
- **Condiciones:** Parfait Singulier y Maximum: Dragon Pulse también aturden. Beguiling Tactics tiene su salvación de INT o aturdido. 1000 Needles apresa, con prueba de Atletismo y 1d8 perforante en cada fallo. Cloak of Invisibility vuelve invisible durante 1 hora.
- **Maximum: Crippling Neurotoxin:** tres resultados, según la salvación de Noxious Poison:
  - **Fallo:** aturdido y envenenado 8 horas.
  - **Éxito:** envenenado 1 minuto.
  - **Fallo por 5 o más:** paralizado y envenenado 24 horas.
  
  El veneno cuenta como 3 niveles de agotamiento mientras dura. Antes paralizaba siempre.
- **Daño que no se tiraba:** Wu Gong (competencia d6 de veneno), Air Shatter (mod. EM d10 de fuerza), Maximum: Bites the Dust (mod. EM × usos d12), Offensive Shunt (competencia d6 de fuerza, con el dado que sube por EM), Exploding Fighting Spirit (onda de trueno) y Parfait Singulier (necrótico igual a la puntuación de EM).
- **Agotamiento:** Maximum: Hollow Purple y Maximum: Star Crossed dan 1 nivel con la salvación fallada. Maximum: Shears of Three Fates marca al objetivo y da 1 nivel por cada salvación de muerte fallada.
- **True Mania:** la Corrupción Mental da 1 nivel de agotamiento temporal al 50 % y 2 al 100 %.
- **Frostbite:** mientras tu hielo apresa a alguien, tiene 1 nivel de agotamiento temporal y −2 a los ataques y pruebas de característica. Se quita al soltarse.
- **Otros:** Snake Scales (CA mínima 14 + competencia y resistencia a veneno y cortante durante 1 hora), Combat IQ (INT a la iniciativa), Cursed Weapon: Claw (salvación de CON y sangrado), Maximum: Sancrosanct (Intangibility con resistencia a todo menos psíquico).
- Nuevo atajo de fórmula `@jjk.cescore`: la puntuación de Energía Maldita.
## 2.29.14 - Técnicas revisadas contra el manual V.6
Revisión de los 360 hechizos de técnica contra el manual V.6: condiciones que imponen, tiradas de salvación, tipos de daño y daño a la mitad. Se corrige lo que faltaba:
- **Faceless God — Madness Inducement:** la Corrupción Mental ahora se acumula y aplica la tabla del manual: −1/−2/−4 a la CA y a las salvaciones, −4 a la Percepción pasiva, desventaja en habilidades y hechizado al 70 %. Un efecto «Mental Corruption N %» resume el total y lista lo que toca tirar. Por encima del 25 % no baja de ese mínimo. Hay una actividad nueva para reducirla un 5 % tras superar la salvación.
- **Cursed Spirit Absorption:** comerse una maldición de nivel superior es una salvación de CON propia (CD 5 + su VD). Si falla, recibe 2 niveles de agotamiento y Xd12 necrótico. Cada 10 espíritus comidos, salvación de SAB CD 10, con 1, 2 o 3 niveles de agotamiento según por cuánto falle.
- **Gravity System y Dehydration:** fallar la salvación por 5 o más da un nivel de agotamiento real.
- **Love Rendezvous:** romper el orden de las estrellas deja apresado hasta el inicio de su siguiente turno.
- **Fate — Magnetic:** quedar a 5 pies deja enredado y derribado, con salvación de FUE para soltarse.
- **Peripheral Vision:** la mirada sobre varias criaturas pide la salvación de DES y aplica los efectos de Immobilizing Eyes.
- **Shadow Strike:** salvación de DES para la criatura que conoce tu técnica.
- **Ley Line Command:** a nivel 11, inmunidad a agarrado, apresado y derribado mientras dura.
- **Commit to the Bit — Powerful Punchline:** media daño con la salvación superada, como en el ejemplo del manual.
- **Claws of Calamity:** con las garras equipadas, el daño necesario para arrancar un brazo sube en 40.
- **Textos actualizados a la última revisión del manual:** Object Distortion (Inteligencia (Investigación)), Demonic Intellect, la tabla de partes del cuerpo de Resonance, Dragon Bone, Claws of Calamity, One In A Billion, Chanting y Maximum: Soul Swap.
## 2.29.13 - Efectos visuales de Dark and Light
- **Cada actividad de Dark and Light tiene su propia animación.** Las técnicas de luz usan tinta dorada y las de oscuridad, violeta oscuro.
  - **Light Construct (golpe o lanzamiento):** corte, destello y estrellas al acertar. Si falla, una estela pasa de largo.
  - **Light Beam** (Light Constructs y Hyperspeed): un rayo va del lanzador al objetivo y estalla en un destello. Si falla, el rayo se desvía.
  - **Rain of Light:** lluvia de luz sobre la plantilla y un anillo en el suelo, y un destello en cada objetivo.
  - **Dark of Dawn:** un destello que ciega alrededor del lanzador y, después, oscuridad sobre los objetivos.
  - **Dark Construct:** el mismo golpe en tinta oscura, con humo al acertar. **Dark Vortex:** remolino oscuro en el área y grietas en los objetivos. Mantener y Absorb tienen su propio remolino.
  - **Maximum: Light Speed y Reverse Transcendence:** estelas de luz del lanzador a cada objetivo, con impacto. **Darkness:** humo oscuro en el área. **Irradiated Light:** brillo amarillo enfermizo sobre el objetivo.
- Cuatro efectos nuevos generados con código, sin recursos de terceros: rayo, lluvia, estela y destello.
- Funciona con Midi-QOL y con la resolución nativa. Las animaciones de JB2A no se duplican en estas actividades. Las animaciones de un lanzador oculto solo las ve el DJ, y se respetan el ajuste de efectos de técnica, el de animaciones y la preferencia de movimiento reducido.
## 2.29.12 - Propiedades de armas de V.6
- **Defensiva:** mientras empuñas un arma defensiva tienes +1 a la CA, y solo cuenta un arma aunque equipes dos. La ficha lo aplica sola al equipar o quitar el arma. Armas: Tonfa, War Fan y Paper Fan, Gauntlets y los guanteletes malditos (Claws of Calamity, Gauntlets of Oni Power, Gauntlets of Life Catching).
- **Puño:** el arma cuenta como golpe sin armas y como arma. Recibe Martial Arts, Quick Strikes, Cursed Imbuement y Curse Enhanced Body. Armas: Knuckle Dusters, Dragonfly Knuckles y todos los guanteletes.
- **Tipos de arma de V.6 en dnd5e:** katana, tonfa, abanico de guerra, guanteletes, nudilleras, bastón de tres secciones, cadena con peso, cuchillos arrojadizos, rifle, pistola y revólver aparecen como armas base. Las herramientas malditas usan su tipo (Soul Split Katana y Fuko son katanas; Playful Cloud, bastón de tres secciones; Chain of 1000 Miles y Chains of Heaven, cadenas).
- Ideas tomadas de jjk5e v1.0.0 (CC BY-NC-SA 4.0) e implementadas con código propio. La Greatclub ya estaba; la Warhammer no aparece en la tabla de armas de V.6.
## 2.29.11 - Heavenly Restriction y atajos de fórmula
Ideas tomadas de otra conversión del manual (jjk5e v1.0.0, CC BY-NC-SA 4.0), implementadas con código propio.
- **Restrained Body:** el límite de Fuerza, Destreza y Constitución ya no queda fijo en 25: sube 1 por nivel a partir del 1.º, hasta 40, como dice V.6. Se actualiza al subir de nivel.
- **Unarmored Movement:** la velocidad extra se desactiva sola al equipar armadura o escudo y vuelve al quitarlos. Ya no hay que apagarla a mano. La cifra sigue la tabla de Heavenly Restriction, igual que la de Unparalleled Movement del Scout.
- **Atajos de fórmula:** `@jjk.cemod`, `@jjk.cedc`, `@jjk.ceattack`, `@jjk.ce`, `@jjk.cemax` y `@jjk.ability` en cualquier tirada, macro u objeto casero. Sustituyen a `max(@abilities.wis.mod, @abilities.cha.mod)`.
## 2.29.10 - Recuperación de Cursed Speech
- La curación aplicada recupera cuerdas vocales en la misma cantidad de PG que recibe el personaje, hasta el máximo del contador. A 0 cuerdas, la Técnica Maldita Inversa permite recuperar la voz y retira el agotamiento que añadió perderla. La curación ordinaria solo recupera cuerdas mientras quede voz. Funciona con tarjetas de dnd5e y con Midi-QOL.

## 2.29.9 - Ninguna área centrada en ti te afecta
- La protección de la 2.29.8 se amplía a todas las áreas centradas en el lanzador de objetos JJK, no solo a las técnicas. Cubre 72 actividades, entre ellas dotes de técnica como Maximum: Hurricane, Veil of the Faceless God, Transmute Aether y Spiderweb, y rasgos de clase. Funciona con Midi-QOL y con la resolución nativa.
- Las cortinas, barreras y curaciones o mejoras de aliados no cambian: siguen sus propias reglas. Una utilidad dirigida a enemigos tampoco afecta al lanzador.
## 2.29.8 - Las áreas de Dark and Light no afectan al lanzador con Midi-QOL
- **Rain of Light, Dark of Dawn y demás técnicas centradas en ti.** Con Midi-QOL, el lanzador aparecía en la lista de salvaciones y recibía daño y efectos. Midi añade los tokens del área al colocar la plantilla, después del primer filtro del módulo. Ahora el lanzador se quita de los objetivos, salvaciones, impactos y efectos en cada paso del flujo de Midi, y también de la selección de objetivos. Las técnicas de área que dicen «hostiles» solo afectan a enemigos, y las de aliados, solo a aliados.
## 2.29.7 - Técnicas en mesa y choque de dominios
- **Fichas existentes y compendios en español.** La actualización incluye los tokens desvinculados de todas las escenas. Si una copia traducida se quedó atrás, las fichas reciben la automatización del módulo con la traducción disponible. También se usa al conceder una técnica desde esa copia.
- **Clone y Body Clone.** El DJ crea los clones en la escena del lanzador, en casillas distintas y dentro del mapa. Un intento fallido devuelve la EM que la actividad hubiera cobrado. Body Clone reparte PG y EM cuando aparece el token.
- **Clone en combate (V.6).** Los clones gastan la EM y los usos de rasgos de su creador. En combate solo actúan en su turno (las reacciones quedan libres) y hacen un único ataque por turno, aunque tengas Ataque adicional. Los Body Clone conservan su propia EM y sus PG.
- **Four is a Party.** El intercambio (acción adicional, 1 EM) cambia la posición y los PG actuales con el clon seleccionado, o con el único clon de la escena. Si caes a 0 PG con un clon activo, recibes una tarjeta para pasar a uno de ellos, que te da sus PG actuales y desaparece. Desde el nivel 11, un clon puede crear clones desde su casilla con tu EM, y cuentan contra tu límite.
- **Cursed Speech.** Power of Words resta de las cuerdas vocales la EM gastada, incluidos el escalado y los descuentos. A 0 PG de cuerdas, bloquea el uso de palabras y añade un nivel de agotamiento hasta recuperar la voz. Al aplicar el efecto de Return tras fallar la salvación, el DJ retira la invocación.
- **Barreras y dominios.** Las capas animadas quedan bajo los tokens y se recortan al área del dominio. En un choque, se ven los colores de ambos lanzadores y un impacto con sonido. La animación termina por sí sola.

## 2.29.6 - Los arreglos llegan a las fichas existentes
- **Causa de que Undaunted siguiera sin curar:** los arreglos de un rasgo solo llegaban a una ficha al pulsar *Actualizar automatización*, así que el Undaunted del Warrior seguía siendo el antiguo, sin curación. Ahora, al entrar el DJ tras actualizar el módulo, se actualiza una vez y en silencio la automatización JJK de todas las fichas (solo los objetos sin añadidos locales). Ajuste *Actualizar la automatización de las fichas al actualizar el módulo*.
- **Idle Transfiguration:**
  - La ventana para detectar la muerte pasa de 30 s a 2 minutos, porque entre la salvación, el daño y su aplicación puede pasar más tiempo.
  - Si otro módulo escribe los PG sin el valor anterior, solo cuenta una tarjeta que nombre a esa criatura.
  - Nueva vía manual en la reserva: *Transfigurar a la criatura seleccionada (0 PG)*. Selecciona al PNJ caído como objetivo y pulsa el botón. El DJ lo crea sin diálogo, tras comprobar que es un PNJ, que no es un Constructo y que queda hueco en la reserva.
  - Si el DJ rechaza una transfiguración, avisa del motivo.
## 2.29.5 - Pachinko Fever
- **Expectativa automática.** Las bolas verdes (+10 %), la vara roja (+25 %) y la puerta del tren dorado (+50 %) suben la expectativa sola, hasta 190 %. Se ve en el contador de la técnica. La tirada de apuesta y la de multiplicador suman +1 por cada 10 % sin pedirte el escalado, y la de multiplicador gasta la expectativa. Un 20 avisa del arcoíris.
- **Jackpot.** Los dados de jackpot detectan el triple y aplican *Jackpot*: la EM se rellena al empezar cada turno y no puedes bajar de 1 PG. Dura 4 rondas, o tu mod. de EM en minutos con Luckiest Sorcerer Alive. On a Roll da ventaja en la siguiente apuesta o multiplicador. The Fever suma un punto de fiebre la primera vez por ronda que el Jackpot te deja en 1 PG.
- **Errores de Sequencer «stretchTo… distance of 0».** Una animación de técnica sobre ti mismo, o entre tokens apilados, se reproduce sobre el objetivo en vez de estirarse 0 píxeles.
## 2.29.4 - Transfiguración, Body Clone, Undaunted y choque de dominios
- **Idle Transfiguration funciona aunque tire el jugador o use Midi-QOL.** Antes la copia se pedía desde el cliente del jugador y necesitaba el ajuste de peticiones al DJ y su aprobación, así que no pasaba nada. Ahora el DJ lo detecta solo. Ve la tarjeta de la técnica con daño necrótico y, si un PNJ objetivo baja a 0 PG en los 30 s siguientes, crea el transfigurado. Un PNJ que muere por otra causa no se transfigura.
- **Body Clone automatizado.** Por 6 EM, el DJ coloca el clon junto a ti con la mitad de tus PG actuales y máximos y la mitad de tu EM, que pierdes mientras exista. Solo puede haber uno, y solo puede usar Self-Alteration. La tarjeta tiene *Reunirse con el clon*, que te devuelve los PG máximos y su EM restante. Si el clon muere o se borra, recuperas los PG máximos. Los clones (también los de Clone) ya no fallan cuando el jugador no puede crear tokens: los crea el DJ.
- **Undaunted cura.** Ahora es una curación de 1d10 + nivel de Warrior, con un uso por descanso (dos desde el nivel 10). Sin Midi-QOL, las curaciones JJK sobre ti mismo se aplican al tirarlas. Ajuste *Aplicar curaciones propias JJK*.
- **Choque de dominios.** Se quitó la grieta persistente y los arcos estirados, que se quedaban en el mapa pequeños y temblando. El choque se reproduce una vez, sin dejar restos, y se limpian los que dejaron las versiones 2.29.0–2.29.3.
- **Tabla de subida de características.** Todas las casillas tienen la misma rejilla (nombre, −, valor, +). Ya no se descolocan según el ancho del nombre.
- **Midi-QOL más ágil.** Tras un Black Flash, el ataque ya no espera a la animación de Dice So Nice ni a The Zone (el ×3 sigue listo antes del daño). Además, la característica de ataque guarda en caché los rasgos del actor, y la franja de la ficha calcula los efectos una sola vez.
## 2.29.3 - Revisión del código de la 2.29
- **Transfiguración:** si dnd5e y Midi-QOL avisaban del mismo golpe a la vez, se podían crear dos copias. Ahora solo se crea una. Sacar una criatura al mapa con las invocaciones desactivadas avisa del motivo, en lugar de no hacer nada.
- **Estado a 0 PG:** curar a un personaje o PNJ importante muerto ya no le quita el estado Muerto; solo despierta al inconsciente. Un PNJ normal marcado como muerto sí vuelve al curarlo.
- **Suelo del dominio:** al cambiar el tamaño del dominio, el suelo nuevo podía borrarse junto con el viejo. Ahora se espera a que termine el viejo.
## 2.29.2 - Limpiar efectos de técnicas
- **Botón *Limpiar efectos de técnicas*** (escoba) en el menú JJK y en la franja de la ficha (aparece cuando hay efectos, con su número). Quita los efectos que dejaron las técnicas, dotes y rasgos JJK (Restrained de Rain of Light, escudos, Maximum Output, condiciones de dominio, etc.). Antes de quitarlos, enseña la lista para confirmar.
  - **Jugador:** limpia su personaje y sus invocaciones.
  - **DJ:** elige entre toda la escena (todos los tokens y los combatientes) o solo un personaje.
  - **Se conservan** los votos y sus castigos, el daño al alma, el agotamiento (burnout), las mejoras de puntuación de EM, el estado a 0 PG y los efectos que no son de JJK.
- Al terminar un combate, el DJ recibe una tarjeta privada con el botón, si quedan efectos de técnicas. Ajuste *Ofrecer limpiar efectos al terminar el combate*.
## 2.29.1 - Fuerza o Destreza según la clase
- **Ataques con el mejor modificador permitido.** dnd5e usaba Fuerza en las armas cuerpo a cuerpo aunque un rasgo permitiera otra característica. Ahora elige el modificador más alto que permitan tus rasgos, tanto para el ataque como para el daño:
  - **Martial Arts (Heavenly Restriction):** Destreza en los golpes sin armas y las armas marciales.
  - **Martial Arts (Shikigami User)** y **Quick Strikes (Scout):** Destreza en los golpes sin armas, las espadas cortas y las armas sencillas cuerpo a cuerpo sin las propiedades a dos manos ni pesada.
  - **Cursed Imbuement:** tu característica de EM en los golpes sin armas y en las armas con las que eres competente.
  - **Curse Enhanced Body:** tu característica de EM en los golpes sin armas.
  - Los golpes sin armas de **Warrior** y **Juggernaut** siguen usando Fuerza, como dice su rasgo. Los de Heavenly Restriction, Shikigami User y Scout ya usaban Fuerza o Destreza.
- Ajuste *Característica de ataque según rasgos* (activado por defecto).
## 2.29.0 - Transfigurados, suelo de dominio y estado a 0 PG
Rama compartida `fix/transfiguracion-dominios-estado-en-mesa`. Falta la prueba en vivo con DJ y jugador (guía en `docs/testing/live-2.29.md`).
- **Dark and Light: Light Beam en el Light Construct.** La construcción de luz tiene ahora la opción *Light Beam* (1 EM, desde el nivel 6 y con Hyperspeed): ataque de conjuro a distancia con ventaja a 60 pies. Laser Light Techniques ya funcionaba: al usar Light Techniques desde nivel 6, el campo de escalado del diálogo gasta EM extra (hasta tu mod. de EM) y añade 1 dado por EM (2 en el nivel 11 y 3 en el 18).
- **Técnicas de área alrededor de ti.** Rain of Light, Dark of Dawn y las demás técnicas JJK centradas en el lanzador ya no lo afectan. Al colocar el área se apuntan las criaturas dentro (solo enemigos si la técnica dice «hostiles») y nunca el lanzador. Antes, sin objetivos, dnd5e aplicaba el efecto (por ejemplo, Restrained) al token del lanzador. Con Midi-QOL se quita al lanzador de los objetivos. Ajuste *Las técnicas de área no afectan al lanzador*.
- **Irradiated Light en Conjuros.** La dote pasa a la pestaña de Conjuros (Técnica innata) con la etiqueta *Dote de técnica · Dark and Light*. Conserva su id, su opción de 1 EM y su efecto. Las fichas que ya la tenían se convierten al cargar el mundo. Ajuste *Dotes de técnica en Conjuros*.
- **Idle Transfiguration crea Criaturas Transfiguradas.** Cuando el daño necrótico de una aptitud de Idle Transfiguration deja a 0 PG a un PNJ, el DJ crea su copia transfigurada en la carpeta *JJK: Transfigured*. La copia es no muerta, con Int, Sab y Car a 4 (los puntos pasan a Fue, Con y Des), CA 10 + Des, sin técnicas ni competencias, y con un golpe de 1d6. Es propiedad de los jugadores del lanzador. No funciona con Constructos, ni con daño de otro tipo o de otra técnica. El máximo es nivel × mod. de EM. El mismo golpe no crea dos copias, aunque llegue por dnd5e y por Midi-QOL.
- **Reserva de transfigurados.** Botón en la ficha (`n/máximo`) y en la tarjeta de chat. Desde ahí se abre la ficha de cada criatura, se saca al mapa (como invocación), se guarda (retira su token) o se libera (borra ficha y tokens). El contador de Soul Multiplicity sigue a la reserva, y Body Repel y Polymorphic Soul Isomer piden al menos dos criaturas.
- **Estado a 0 PG.** dnd5e solo marca muerto o inconsciente en combate y con un ajuste oculto que viene desactivado. Por eso un token a 0 PG seguía sin estado. Ahora el módulo lo marca también fuera de combate: los PNJ normales mueren (y quedan derrotados en el combate), y los PNJ importantes y los personajes caen inconscientes y hacen tiradas de muerte (mueren con tres fallos). Curar quita el estado. Si algún módulo escribe PG negativos, se suben a 0. Ajuste *Marcar fichas a 0 PG*.
- **Área del dominio oculta.** La Región del dominio y la del choque solo se ven con la capa de Regiones abierta, para que no tapen el mapa ni las fichas. Ajuste *Área del dominio en el mapa*, que también actualiza los dominios ya abiertos.
- **Suelo animado del dominio** (con Sequencer). Bajo las fichas: el sello de la técnica gira, el muro respira en el borde y una onda recorre el interior, con el color de la técnica. El fondo dibujado baja de opacidad (35 % por defecto, ajustable). Si el DJ está en otra escena, se dibuja al abrirla.
- **Choque de dominios animado.** Al empezar un choque, cada dominio surge desde su lanzador con su color, ambos chocan en el punto medio con un destello y queda una grieta temblando hasta que el choque se resuelve.
## 2.28.1 - Revisión de la compatibilidad
Segunda revisión contra el código de Automated Animations 4, Calendaria, Splatter y Carousel 5.
- **Calendaria:** las notas de votos se creaban visibles para todos los jugadores, incluso las de votos privados (solo para el DJ). Ahora esos votos tienen notas solo para el DJ, y los votos públicos siguen visibles.
- **Descanso de grupo:** sin Calendaria, la 2.28.0 hacía que dnd5e avanzara 8 horas el reloj. Ahora el primer descanso se comporta como siempre (Calendaria lo avanza si está configurado así; dnd5e solo, no), y el resto no lo avanza.
- **Automated Animations:**
  - Los efectos activos de rasgos JJK (por ejemplo, los aplicados por Cursed Buds) también usan los efectos del módulo, en lugar de las coincidencias de D&D5e Animations como «Curse».
  - Una animación personalizada solo cuenta si Automated Animations la usaría: activada, no desactivada y con su esquema actual (versión 5).
- **Splatter:** las invocaciones de técnicas JJK también sangran tinta.
## 2.28.0 - Compatibilidad con otros módulos
Revisado contra el código de cada módulo, en las versiones que usa la mesa.
- **D&D5e Animations 3.3.0 / Automated Animations.** Los presets de D&D5e Animations reconocen partes de nombres (por ejemplo «Curse», «Lash», «Lance» o «Bless») y alcanzaban **416 rasgos JJK**. Esos rasgos tomaban una animación equivocada y se quedaban sin la del módulo. Ahora los objetos JJK usan los efectos de energía maldita del módulo, salvo que les hayas personalizado la animación en Automated Animations. Las armas normales (como una katana) siguen con su preset; solo la opción Golpe maldito usa el efecto JJK. Se puede desactivar en el ajuste *Animaciones JJK antes que los presets de Automated Animations*.
- **Splatter 7.1.2.** En los tokens nuevos, las maldiciones sangran violeta, los shikigami e invocaciones sangran tinta y los marcadores de barrera no sangran. Un color puesto a mano en el token siempre manda. Ajuste: *Splatter: colores de sangre JJK*.
- **Calendaria 1.4.11.** El *Descanso de grupo* avanzaba el reloj una vez por personaje (con 4 personajes, un descanso largo eran 32 horas). Ahora lo avanza una sola vez. Además, aparece una nota en el calendario cuando termina un voto vinculante con duración y cuando termina el agotamiento del voto mutuo; si el voto termina antes, la nota se quita. Ajuste: *Calendaria: notas JJK*.
- **Dice So Nice 6.4.5.** Los dados de Golpe maldito y de la EM bruta también usan los colores JJK.
- **Vision 5e 3.2.3.** No hacía falta cambiar nada: los sentidos JJK (vista ciega, visión verdadera y visión en la oscuridad) pasan por la compatibilidad de D&D 5e y Vision 5e los lee.
- **Carousel Combat Tracker 5.0.5.** No hacía falta cambiar nada: la barra de EM en los retratos sigue funcionando con la versión 5.
- Los seis módulos aparecen como recomendados (nunca obligatorios) en `module.json`, con la versión comprobada.
## 2.27.0 - Golpe maldito en las armas
- **Cursed Strike en Armas.** Cada arma cuerpo a cuerpo y golpe sin armas de un personaje con Cursed Strike tiene la opción **Golpe maldito (1+ EM)**. Aparece en la lista de armas, al lado de su ataque. Gasta 1 EM por dado, hasta tu bonificador de competencia (campo de escalado), y hace daño necrótico. Usa el mejor nivel que tengas: d6 (Cursed Strike), d8 (Skilled), d12 (Advanced) o 2d8 (Mastered Cursed Energy Manipulation). La opción se añade, se actualiza o se quita sola al ganar o perder estos rasgos o armas. Las armas a distancia no la reciben.
- Los rasgos de EM bruta (por ejemplo, el rasgo de EM «rough») se aplican solo a esa opción, no al ataque normal del arma.
## 2.26.2 - Dark and Light (CyC) revisada
Revisión contra *Creeps and Curses: 5e Expansion V.3.1*.
- **Light Beam (Hyperspeed):** el ataque se tira con ventaja. Antes aplicaba un efecto que daba ventaja al **objetivo**.
- **Irradiated Light:** ya no pide una salvación nueva para aplicarse. Se usa después de que la criatura falle una salvación, no gasta acción y cuesta 1 EM. Envenena, hace daño radiante igual a tu modificador de EM al inicio de cada turno de la criatura y permite una salvación de Constitución al final para terminarlo. Dura tantas rondas como tu modificador de EM. El daño y la salvación se automatizan con Midi-QOL.
- **Dazzling Glare:** sin daño antes del nivel 6. Desde el 6 hay una opción con daño: 2d8, y 4d8 desde el 11.
- **Dark Constructs:** un impacto reduce a la mitad la velocidad del objetivo hasta el final de su siguiente turno, sin acumularse. El arma también tiene su efecto de 1 minuto.
- **Dark of Dawn:** la ceguera dura hasta el final del turno del objetivo.
- **████ and Dark:** Oscuridad requiere concentración.
- **Construcciones de luz y oscuridad:** el alcance arrojadizo es 20/60.
- **Dark Vortex:** nueva reacción *Absorber*, que tira el daño del vórtice para reducir el daño recibido.
- **Light Speed Versatility:** Light Speed como acción adicional, con la mitad de longitud y 9d10. Opción de 10 de daño al desgarrarse el cuerpo.
- **Defensive Constructs:** el escudo de luz da +2 a la CA de forma automática. Opción para el panel de luz.
- **Notas en los objetos:** dicen qué falta hacer a mano. Por ejemplo: el truco *Luz*, disipar la oscuridad mágica, el teletransporte de 10 pies, la atracción del vórtice y los efectos de Maximum Output.
## 2.26.1 - Revisión de las herramientas nuevas
- **Deshacer EM:** el botón ↶ de una tarjeta antigua deshacía el último cambio, no el de esa tarjeta. Ahora cada tarjeta deshace solo su propio cambio, y el botón desaparece cuando ya no es el último cambio o cuando no eres el dueño.
- **Deshacer avance:** al pulsarlo dos veces se revertía dos veces el mismo avance. Ahora cada avance se deshace una sola vez.
- **Bajar de nivel:** si se cerraba el gestor sin terminar, la siguiente subida de nivel podía bajar la experiencia. Ahora solo se ajusta cuando el nivel bajó de verdad.
- **Subir hasta nivel:** con varias clases, pregunta cuál subir.
- **Revisar personaje:** ya no avisa de rasgos genéricos repetidos (como la Mejora de característica). El nivel de los rasgos de técnica se compara con el nivel de técnica, y las reversiones con su propio nivel.
- **Referencia de reglas y Mesa JJK:** las páginas y las fichas se abren con la forma de `render` de Foundry v14.
- **Ataque múltiple:** usa un icono que viene con Foundry.
## 2.26.0 - Creación de personajes y calidad de vida
**Creación de personajes (asistente JJK)**
- **Arquetipo rápido.** Siete arquetipos (cuerpo a cuerpo, tanque, ágil, táctico, apoyo, shikigami y Restricción Celestial). Cada uno pone las características con el conjunto estándar, la característica de EM y la clase en un clic.
- **Empezar a más nivel.** Sube la clase hasta el nivel elegido en un solo paso del gestor de avances de D&D 5e.
- **Vista previa de técnica.** Antes de confirmar una técnica muestra sus rasgos por nivel y sus costes de EM.
- **Resumen y revisión.** El asistente muestra un resumen del personaje (clase, técnica, especie, trasfondo, PG, EM, habilidades y rasgos). El botón **Revisar personaje** (también en el menú JJK) avisa de lo que falta o está mal: sin clase, técnica o reserva de EM, características por defecto, rasgos duplicados, rasgos de nivel superior o de otra técnica.

**En partida**
- **PNJ hechicero con técnica (DJ).** Según su grado, crea un hechicero con los rasgos de una técnica hasta el nivel de su VD, ataque múltiple estructurado, avances y RCT (grado 1 y especial).
- **Descanso de grupo (DJ).** Aplica el descanso corto o largo de D&D 5e a todos los personajes de jugadores.
- **Mesa JJK (DJ).** Una ventana con PG, EM, avances y estados de los combatientes (o del grupo fuera de combate), con − y + y acceso a cada ficha.
- **El ataque múltiple tira solo.** Al usar el rasgo, tira cada ataque contra la CA del objetivo, tira el daño de los impactos y publica un resumen.
- **Exportar e importar.** Ahora se puede importar desde un archivo `.json`. La exportación incluye también la escuela.
- **Referencia de reglas.** Busca en el compendio de reglas del módulo en tu idioma y abre la página.
- **Deshacer.** Botón ↶ en la tarjeta de cada cambio de EM y opción en el menú JJK. Solo deshace si el valor no ha cambiado desde entonces. El DJ también puede deshacer el último avance.
## 2.25.0 - Herramientas rápidas de PNJ
- **Energía maldita en cualquier PNJ.** Las fichas de PNJ sin reserva de EM muestran el botón **Dar energía maldita** bajo los PG. Crea la reserva con un máximo sugerido según el VD (3 × VD + 4, como mínimo 4), que puedes cambiar. Después aparece el medidor de EM normal.
- **Fila rápida en la ficha de PNJ:**
  - **Avances:** el DJ los suma o resta con − y +. Quedan en el registro de avances.
  - **RCT:** desbloquea la Técnica Maldita Inversa con un clic.
  - **Ataque múltiple:** elige cuántos ataques (de 2 a 8) y con qué arma o rasgo, o con cualquiera de sus ataques. Crea o actualiza un único rasgo *Ataque múltiple*.
- **Ajuste nuevo:** *Herramientas rápidas de PNJ* (activado por defecto). API: `addNpcCE`, `setNpcMultiattack` y `addNpcQuick`.
## 2.24.15 - Bajar de nivel
- **Bajar de nivel.** Nuevo botón en la franja JJK de la ficha y en el menú JJK. Pregunta qué clase baja (si hay varias) y pide confirmación. Después usa el gestor de avances de D&D 5e para quitar un nivel y deshacer sus PG, rasgos y elecciones. Al terminar, la experiencia que sobra baja al inicio del nuevo nivel. Si cierras el gestor sin terminar, no cambia nada. Una clase en nivel 1 no se puede bajar, porque se borraría la clase. API: `game.modules.get("jjk5e").api.levelDown(actor)`.
## 2.24.14 - Correcciones de Output, Chaos y Sealed Ink
- Maximum Output reconoce el uso al tirar desde el botón nativo de la tarjeta e impide amplificar dos veces la misma tirada.
- Un uso pagado de Chaos sigue resolviéndose aunque Mandala se cierre mientras se elige el resultado. La opción de iniciativa 20 sigue requiriendo una apertura válida.
- La ficha Sealed Ink actualiza el indicador cuando cambia el nivel de Output.
- Las pruebas automatizadas cubren las regresiones de Maximum Output y Chaos. Queda pendiente la prueba en Foundry con Midi-QOL y DAE.

## 2.24.13 - Maximum Output, Chaos y fichas Sealed Ink
- Maximum Output aplica dados de daño, bonificador de ataque, CD y beneficios de shikigami en actividades compatibles. Reduced Output también ajusta protecciones y barreras que calculan su alcance y duración durante el uso.
- Chaos consulta los 100 resultados de la tabla de Creeps and Curses. Mandala of Mutual Paradox permite elegir entre los resultados 1 a 90 en iniciativa 20. Los efectos que dependen de la escena o de una decisión narrativa quedan para el DJ.
- Las fichas Sealed Ink de PJ y PNJ permiten gastar y recuperar EM, muestran las reservas pendientes y conservan la sección al reabrir. Las flechas permiten recorrer los controles de navegación.
- Pasaron las pruebas automatizadas y las comprobaciones de las fichas en Chrome con actores simulados. Quedan pendientes las pruebas en Foundry con Midi-QOL y DAE.

## 2.24.12 - Almacén del ciempiés, Output y apertura de dominios
- Insect Storage permite guardar y retirar un objeto por interacción desde Invocaciones o desde la ficha Sealed Ink. El ciempiés debe estar invocado. La capacidad es el doble de la puntuación de EM por el bonificador de competencia, en libras.
- El objeto conserva su ID y sus usos al entrar en el almacén. Al disipar el Manto queda guardado. Al morir el invocador, regresa al inventario y el chat lista los objetos expulsados para que el DJ decida dónde colocarlos.
- Quien guarda el objeto confirma el límite de tamaño de un escudo o un arma de asta. Para guardar objetos equipados o apilados, primero se desequipan o se separan.
- Maximum Output aplica alcance o duración en actividades compatibles y cobra la técnica y el recargo juntos. El asistente de Sealed Ink calcula los demás beneficios para aplicarlos en mesa.
- Reduced Output muestra el estado en las fichas de PJ y PNJ y aplica los límites de EM, escalado, dados, alcance, áreas y duración cuando están definidos en la actividad.
- En una barrera cerrada, el DJ puede resolver el daño de apertura y los choques. Las criaturas con trayectoria libre se desplazan al borde. Si quedan contra un muro, se marca la contención de la respiración hasta que el dominio se encoja o cierre.
- La verificación de esta versión es automatizada. Quedan pendientes las pruebas en mesa con Foundry, Midi-QOL y DAE.

## 2.24.11 - Actualización segura de técnicas existentes
- Actualizar automatización JJK incluye las técnicas guardadas como conjuros y conserva sus usos y las concesiones del DJ. Si falta la entrada de origen, el actualizador comprueba la referencia alternativa registrada.
- Dark and Light aparece una sola vez aunque haya un compendio traducido con el nombre anterior. Se impide abrir dos selectores para el mismo actor y se descartan confirmaciones si cambió la ficha.
- El validador de compendios lee los archivos JSON UTF-8 correctamente en Windows.

## 2.24.10 - Correcciones de Dark and Light y Vairocana
- Las dos formas de Rain of Light y Dark of Dawn añaden 1, 2 o 3 dados por punto adicional de EM desde los niveles 6, 11 y 18. El motor comprueba el nivel y el límite del modificador de EM elegido.
- La progresión reconoce el nombre anterior de Dark and Light para conservar los rasgos y requisitos de personajes existentes.
- Cosmic Genesis calcula la duración al aplicar el efecto, con el doble del modificador de EM del lanzador y un mínimo de dos asaltos. El DJ elige y valida la regla de realidad.
- El selector del daño de Reverse Transcendence en iniciativa 20 admite criaturas de cualquier bando. La actividad de dominio conserva su ejecución desde el HUD.
- La resolución de la tabla d100 de Caos y el inventario vinculado de Insect Storage siguen pendientes. La validación de esta versión es automatizada.

## 2.24.9 - Concesiones del DJ y secciones en la ficha
- El DJ puede conceder dotes, técnicas, Reversals y otros objetos de los compendios JJK desde la ficha, sin requisitos de adquisición. Una inversión concedida por el DJ conserva su permiso de uso al pasar el turno al jugador.
- Cursed Strike aparece en **Inventario → Weapons**. Los Reversals aparecen en **Hechizos → Innate Technique**, incluidos los que se guardaron como rasgos en fichas anteriores.

## 2.24.8 - Tablas de CyC, Reversals y RCT
- Las 16 secciones del catálogo de CyC tienen tablas con enlaces y datos de consulta como nivel, coste de EM registrado, requisitos y sintonización.
- **Rules → Cursed Technique Reversals & RCT** reúne los 95 Reversals y los rasgos y dotes de RCT.
- **Roll Tables** añade 10 tablas de tirada para CyC y el catálogo completo de Reversals. Cada resultado enlaza a su entrada del compendio.
- Se corrigen los pesos de Deadly Sentencing, Finding a Cursed Spirit y Cursed Upon Death para conservar sus rangos al normalizar en Foundry.

## 2.24.7 - Compendios de CyC y Reversals
- El compendio **CyC: Creeps and Curses** reúne las técnicas, sus Reversals, las dotes y opciones de personaje y las herramientas malditas del suplemento. Sus enlaces abren las entradas originales.
- Los 95 Reversals se encuentran en **Innate Techniques → Cursed Technique Reversals**. Los cinco de CyC tienen su propia carpeta. Las técnicas y dotes de CyC, y los rasgos y dotes de RCT, también quedan agrupados.
- Al arrastrar el rasgo de una técnica, se añaden sus habilidades hasta el nivel actual. **Hechizos → Sincronizar técnica** permite reparar fichas existentes. La pestaña también muestra las secciones de RCT y Reversals.
- La mejora de característica agrupa las dotes de RCT y CyC y muestra los requisitos pendientes.


## 2.24.6 - Reversals y Breakthroughs en Sealed Ink

- Técnica → Reversals muestra las inversiones del personaje y sus requisitos. Se añaden al cumplir el nivel requerido y tener RCT y la dote Cursed Technique Reversal, que el DJ puede conceder desde esa ventana.
- La sincronización recupera las inversiones que faltan en compendios traducidos anteriores y evita duplicados mediante el DJ activo.
- Progresión → Avances muestra el total y abre el historial. El DJ puede registrar avances manuales desde la ficha.

## 2.24.5 - Atributos de los golpes sin armas

- Los golpes sin armas de Scout, Shikigami User y Heavenly Restriction permiten elegir Fuerza o Destreza. Juggernaut y Warrior usan Fuerza.
- El daño suma al dado de clase el mismo modificador que se usó para atacar. Midi-QOL conserva la elección al pasar de la tirada de ataque a la de daño.

## 2.24.4 - Limpieza de plantillas de área

- Cursed Energy Beam del Espíritu Vengativo y los demás ataques de área instantáneos compatibles retiran su plantilla seis segundos después de resolverse con Midi-QOL. En el flujo nativo, la plantilla creada al usar la habilidad se retira a los veinte segundos.
- La limpieza verifica el origen de cada plantilla y conserva las áreas persistentes, las barreras y los dominios.

## 2.24.3 - Avisos de reacción al recibir daño

- Reverse Cursed Technique (Healing Pool), Increased Affinity y Soul Alteration muestran un aviso al recibir daño si la reacción está disponible. El jugador que controla al personaje, o el DJ, puede usarla u omitirla.
- El aviso verifica los recursos y el estado del personaje al aceptar. Midi-QOL delega estos tres avisos a JJK5e para evitar duplicados.
- La curación reactiva de la reserva de RCT apunta al propio personaje.

## 2.24.2 - Espíritu Vengativo y avances del DJ

- El Espíritu Vengativo usa la competencia de su invocador al aparecer. Su CA es 13 + competencia, sus PG son 80 + 10 × competencia y su EM es 10 × competencia.
- El DJ puede añadir varios avances manuales con una nota desde el gestor o las herramientas de escena. Se registran en el historial sin activar The Zone.

## 2.24.1 - Carrera y reputación

- El DJ puede ascender al personaje al grado siguiente por decisión propia. El ascenso pide confirmación y queda registrado en el historial.
- El DJ puede añadir y quitar grupos de reputación para el mundo. Cada personaje conserva sus puntuaciones y volver a añadir un grupo con el mismo nombre las restaura.

## 2.24.0 - Rasgos pasivos de técnicas

- **Ocho rasgos pasivos de técnicas, automatizados:**
  - **Grape Choux:** el disparo dividido de Granite Blast solo se puede usar si tienes el rasgo.
  - **Eternal Flames:** con Ignition a 3 EM o más, un ataque cuerpo a cuerpo con arma que falla por 2 o menos (3 a nivel 11, 4 a nivel 18) tira y publica la mitad del daño de Ignition. Además, el daño de fuego del arma ignora la resistencia al fuego. El +10 pies de alcance sigue siendo manual.
  - **Three is a Crowd:** cuando un clon cae a 0 PG, su creador recupera 1 EM, una sola vez por clon.
  - **Iron Chords:** las cuerdas vocales tienen la mitad de tus PG máximos en vez de un tercio.
  - **Splurge:** en combate sin Midi-QOL, la misma acción permite usar Recreation tantas veces como tu bonificador de competencia.
  - **Black Box Reinforcement:** la EM extra del Cubo oscuro se convierte en refuerzos. Tú eliges cuántos van a Dureza y a Tamaño, y el resto va a Persistencia. El Cubo oscuro es ahora una barrera del Gestor de Barreras, con PG, CA, duración, tamaño y reducción de daño.
  - **Round of Applause:** selecciona 2 o 4 criaturas para intercambiarlas por parejas. Si el intercambio deja a un aliado y a un enemigo cuerpo a cuerpo (o saca de ahí a un aliado), tu siguiente ataque tiene ventaja.
  - **Tool Improvement:** es solo un encabezado; sus mejoras están en Combat Tool Improvement y Floating Tool Improvement.
- **Marcador de barrera de dominio:** ya no es experimental. El daño que recibe el marcador se aplica a la barrera del dominio, que después actualiza los PG del marcador. Curar el marcador no hace nada.
- **Pruebas más fieles.** La simulación de Foundry de las pruebas ahora suma los bonos fijos, entiende `kh`/`kl` y las fórmulas con `floor()`, y encuentra efectos activos por su UUID. Con eso aparecieron dos pruebas que daban por buenos números incorrectos; ya están corregidas.
- **Primer paso para dividir `jjk5e.js`:** las tablas de misiones y los números de los generadores de maldiciones pasan a `scripts/jjk5e-generators.mjs`, y las reglas de los rasgos pasivos están en `scripts/jjk5e-technique-passives.mjs`.

## 2.23.4 - Revisión con la guía de desarrollo de Foundry v14

- **Copia de seguridad antes de migrar.** La migración del mundo que reenlaza objetos con los compendios del módulo es irreversible. Ahora pide antes al DJ que haga una copia del mundo; si la rechaza, no escribe nada y lo vuelve a preguntar la próxima vez.
- **Visibilidad de las tiradas.** Las tiradas de Future and Past usan `messageMode: "gm"`. `rollMode` está obsoleto en v14.
- **Revisado sin cambios:**
  - Ningún código escribe claves `-=` o `==`; solo se leen al detectar borrados.
  - La plantilla medida (MeasuredTemplate) es solo un respaldo para núcleos antiguos.
  - El manifiesto no fija `compatibility.maximum`.
  - Las consultas del DJ comprueban al usuario que pregunta.
  - Los efectos se siguen creando con `changes` y `mode`; el núcleo v14 los migra al cargarlos.

## 2.23.3 - Reglas opcionales verificadas

- **Pruebas de comportamiento** para las 16 reglas opcionales que solo tenían revisión de código: Flanking, Clash, Execution Evasion, Soul Checks, Increased Hit Points, Increased Affinity, Tough Trials, Fight for your Life, Totality Alternative, Mythical Beast Accuracy, Techniqueless, Finding a Cursed Spirit, Cursed Upon Death, Yearly Progression, Ways to Make Money y Additional Actions.
- **Corregido: Distract (Additional Actions).** El aumento de CD nunca se aplicaba, porque contaba efectos que el módulo no creaba. Ahora cada distracción añade +1 a la CD de concentración (como −1 a la salvación), hasta +3, hasta el inicio del turno de quien distrae.
- **Corregido: Cursed Upon Death.** No aplicaba la regla de que la Fisiología Maldita sustituye al avance de la Técnica Maldita Inversa. Ahora el avance de RCT del registro pasa a Fisiología Maldita, con el mismo total.
- **Clash:** lee las actividades del arma de forma segura.

## 2.23.2 - Pure Barrier (regla opcional)

- **Barrera Pura.** Es una regla opcional de V.6 y ahora respeta el ajuste *Reglas opcionales → Pure Barrier*: sin él, la Cortina cuesta 5 EM también dentro de una Barrera Pura del Gestor de Barreras. Antes 2.23 aplicaba el descuento siempre.
- **Permiso de Barrera Pura.** El permiso de escena del panel JJK no funcionaba con la dote del compendio, porque solo reconocía el nombre «Curtain» y la dote se llama «Basic Curtain». Ahora reconoce los dos nombres.

## 2.23.1 - Breakthrough & Advanced Barrier Update

Cierra los pendientes de 2.23.0.

- **Simple Domain contra cualquier técnica de área.** Cualquier técnica maldita de área (nativa o con Midi-QOL) golpea primero la barrera, una vez por efecto y por la mayor parte, y solo el resto llega a cada criatura. Antes solo valía para el daño propio de los dominios.
- **El DJ vigila el movimiento.** Si un jugador cruza una barrera que se lo impide (cliente modificado o macro), su ficha vuelve a la última posición aceptada y se avisa.
- **Acceso a la Cortina.** Al levantarla eliges quién la cruza: solo tú, tus aliados (misma actitud) o todos.
- **Glass Weakening automático.** Al crear la Glass Box eliges los debilitamientos. Cada uno cuesta 2 EM (lo cobra el DJ, hasta tu modificador de EM) y da −1 PG, −1 CA y +5 pies; cada dos suman +1 minuto. La tarjeta indica el daño extra del estallido.
- **Cierre de un Dominio Incompleto con muros.** El DJ detecta si los muros que bloquean el movimiento rodean el dominio y crea el cierre con la CA y los PG del material (madera, piedra, hierro, cristal). El dominio sigue siendo incompleto y el cierre termina cuando el dominio se cierra.
- **Efectos.**
  - Cada nueva acumulación de The Zone muestra un anillo y suena; el despertar de la RCT muestra un destello dorado.
  - Levantar una barrera también tiene su efecto.
  - Los sonidos suenan en cada cliente y la imagen la reproduce el DJ. Nunca se repiten tras recargar ni controlan la mecánica.
- **Invocaciones.**
  - Una invocación detenida por una barrera explica que necesita su propio acceso (regla «Invocaciones de»).
  - Ajuste nuevo *Las invocaciones pueden hacer Black Flash*, desactivado por defecto (V.6 lo da a los hechiceros).
- **Energía maldita.**
  - Un uso que dnd5e enlaza con su origen (`cause.activity`, actividades reenviadas o enlazadas) paga su propio coste vinculado al pago del origen, aunque dnd5e clone la configuración de uso.
  - Un jugador que gasta EM de su propio actor ya no espera la aprobación del DJ. Lo que devuelve o da EM sí la necesita.
- **Future and Past.** Tras un descanso largo, el módulo tira los dos d20 de presagio (quedan anotados en el objeto y se susurran) y deja 2 usos. Tras uno corto ofrece otra tirada por 1 EM, solo una a la vez.
- **Rendimiento.** El cruce de barreras descarta antes los caminos que no se acercan (200 barreras × 300 movimientos en la prueba).
- **Novedades.** 2.23.1 aparece en la tarjeta de novedades.
- **Título de la release.** A partir de ahora el flujo de release toma el título del encabezado del CHANGELOG.
- **Prueba en vivo.** Guion de 15 minutos en `docs/testing/live-2.23.md`.

## 2.23.0 - Breakthrough & Advanced Barrier Update

### Breakthrough Engine
- **Fuente única de los avances.** Los avances tienen un registro en el actor (`flags.jjk5e.breakthroughLog`) con un id por evento. El número `flags.jjk5e.breakthroughs` es solo su reflejo. El primer avance migra el número antiguo como una entrada "legacy" y el total no cambia.
- **Black Flash.** Cada ataque nuevo anula el Black Flash pendiente anterior, así que el ×3 ya no puede pasar a otro crítico. El avance se registra con el id del mensaje de la tirada y nunca se cuenta dos veces.
- **The Zone.** Las recuperaciones (Technique Burnout, reserva de RCT y −1 de Reduced Output) se aplican una sola vez por evento. El despertar de RCT también concede The Zone, como dice V.6 ("after achieving a breakthrough"). El ajuste nuevo *The Zone se reinicia en cada avance* resuelve la ambigüedad de la duración.
- **RCT.** El despertar cuenta como avance una sola vez por actor. El DJ puede rechazar el momento cercano a la muerte, y los intentos y rechazos quedan registrados.
- **Gestor de Avances (Sealed Ink).** Muestra el total, los Black Flashes, el rango de crítico y de Black Flash, la probabilidad por ataque, The Zone, la RCT y su reserva, los niveles de Comprensión despertada con lo que falta, y el historial. El DJ puede registrar, corregir, ofrecer, abrir la tarjeta de RCT y reparar.
- Las correcciones del DJ (−/+ en el panel) quedan como entradas de corrección y no conceden The Zone.

### Advanced Barrier Engine
- **Registro de barreras por escena** (`flags.jjk5e.barriers`). Solo lo escribe el DJ, mediante la consulta `jjk5e.barrier`, y todos los valores se validan. Las reglas de acceso son datos (selectores) y nunca código.
- **Basic Curtain** según V.6: 5 EM, radio de 2165 pies, 10 min, PG = mod. de EM × nivel, CA = CD de EM, inmune a veneno y psíquico, falla las salvaciones. Cada EM extra suma 1 min y +10 PG (la actividad ahora escala). Si es más grande que el mapa, el dibujo se recorta y el radio se conserva.
- **Barrera Pura** (regla opcional): una criatura autorizada lanza la Cortina dentro por 1 EM.
- **Glass Box:** CA = CD de EM − 5, PG = 2 × competencia, cubo de 10 pies. Estalla una vez a 0 PG y su dueño recibe el botón de Estallido.
- **Movimiento.** Una barrera física sin reglas está sellada: solo la cruza su dueño, como dice V.6 ("prevent entry/exit"); así una Caja de Cristal atrapa de verdad. Las reglas de acceso abren o cierran el paso. La comprobación sigue la trayectoria y la altura de la cúpula, y un teletransporte se juzga por sus extremos. Las zonas (Simple Domain, Hollow Wicker Basket) nunca bloquean. Una invocación se juzga por sí misma.
- **Barrier Intruder:** el DJ tira la prueba contra la CD del creador. Desde fuera da una entrada y avisa al creador; desde dentro cambia quién entra o sale.
- **Daño a barreras.** Lo resuelve el DJ con inmunidades, resistencias y vulnerabilidades. La destrucción ocurre una sola vez aunque dos jugadores ataquen a la vez.
- **Simple Domain.** Si un efecto de área de dominio alcanza a varias criaturas dentro del mismo Simple Domain, la barrera recibe el daño una sola vez. Antes se descontaba una vez por criatura.
- **Votos.** Los términos de barrera (PG, CA, radio, minutos) se aplican mientras el voto está activo y aprobado, y se retiran exactamente al terminar.
- **Seguridad.** El DJ solo crea una barrera a partir de un uso real de la dote o técnica (objeto del actor y tarjeta de uso reciente, una vez) y limita la EM extra al máximo de la actividad. El ataque de un jugador contra una barrera lo confirma el DJ. Si el DJ rechaza la barrera o no hay DJ, se devuelve la EM pagada.
- **Gestor de Barreras** con modo de inspección y diseñador para el DJ: Barrera Pura, cierre de Dominio Incompleto y barrera personalizada (marcada como casera). Las barreras de dominio aparecen solo para consulta.
- Diagnóstico: las comprobaciones de salud detectan registros de avances desincronizados o sin migrar y barreras destruidas o caducadas que siguen activas, sin dibujo o sin propietario. Las reparaciones son seguras: no conceden nada ni cierran barreras vivas.

## 2.22.1 - Iconos originales

- 252 documentos de los compendios usaban iconos genéricos de Foundry (`icons/svg/*`): armas, armaduras, equipo, herramientas malditas, objetos mágicos, dotes, rasgos y ataques de shikigami, macros y tablas. Ahora cada uno tiene un sello propio en `icons/items/`, con el color de su familia de identidad y un glifo de Font Awesome Free (CC BY 4.0).
- `tools/build-icons.mjs --generic` genera esos sellos a partir de `tools/item-icons.json` (nombre → familia y glifo) y avisa de los documentos genéricos que no tienen entrada.
- Los resultados de tabla y los efectos conservan su icono de Foundry.

## 2.22.0 - Advanced Summoning & Binding Vow Update

### Motor de invocaciones (Advanced Summoning Engine)
- Cada invocación lleva una identidad única desde que se crea su token: invocador, objeto, actividad, perfil y técnica. Vale para dnd5e y para la invocación del propio módulo. El registro está en el invocador (`flags.jjk5e.summonRegistry`, v1), es idempotente y se escribe en orden.
- **Ciclo de vida automático:**
  - Se registra por qué termina cada invocación: desinvocada, destruida a 0 PG, expirada o perdida.
  - La duración se cuenta en rondas, o en tiempo del mundo si se invocó fuera de combate.
  - Terminan con el combate o con el descanso largo, si la técnica lo declara, y con la muerte del invocador.
  - dnd5e sigue gestionando la concentración.
  - El mantenimiento en EM se cobra al inicio del turno del invocador.
- **Reglas por técnica como datos** (`summonRules`: límite, única, mantenimiento, duración, finales). No hay límites universales. Vengeful Spirit a voluntad dura 1 minuto, solo puede haber uno y termina con el descanso largo.
- **Gestor de invocaciones** (panel JJK, barra de la ficha y pestaña DJ): retrato, PG, CA, EM, duración restante, condiciones, técnica, abrir ficha, seleccionar token y desinvocar. La vista del DJ muestra todas las invocaciones del mundo y repara registros huérfanos. También aparece en la comprobación de estado.
- **Seguridad:** nunca se borra un token que no lleve su propio registro, los datos se sanean y escapan, y solo se registran los tokens creados por un DJ o por un dueño del invocador. Las peticiones de jugadores (`dismiss`, `rest`) pasan por el DJ.

### Motor de votos vinculantes (Advanced Binding Vow Engine)
- **Estados:** borrador, pendiente, esperando al compañero, activo, suspendido, cumplido, incumplido, expirado y revocado. Cada voto guarda su historial. Los votos antiguos se migran solos (v2) y conservan su significado.
- **Aprobación del DJ (ajuste opcional):**
  - El voto de un jugador queda pendiente, y en los mutuos el otro jugador también tiene que aceptarlo.
  - La aprobación se guarda donde solo el DJ escribe, ligada a la mecánica del voto: un voto editado o falsificado no aplica efectos hasta que se vuelve a aprobar.
  - Los votos que ya existían cuando se activa el ajuste se registran una vez.
- **Reglas vigiladas como datos** (sin código):
  - Eventos: turno, combate, técnica, reacción, arma, daño causado y recibido, condición, PG, EM, dominio, invocación, descanso y tiempo.
  - Se combinan con Y, O, NO y comparaciones.
  - Un incumplimiento nunca se castiga solo: el DJ lo confirma o lo descarta.
- **Duración** en rondas u horas, desde que el voto se activa.
- **Gestor de votos** (por actor y vista del DJ): aprobar, rechazar, aceptar, revocar, restaurar, marcar cumplido, confirmar o descartar alertas, e historial.
- Taming vigila que no dañes a la maldición domada. Revealing One's Hand se suspende al terminar el combate, como antes.

### Integración
- Los votos reciben los eventos de invocación (`jjk5e.summoned` / `jjk5e.summonEnded`).
- La comprobación de estado avisa de registros de invocación desincronizados y de votos pendientes.

**Validación:** pruebas automatizadas y simuladas (harness) en verde, más dos auditorías independientes de los dos motores, ya corregidas. Falta la prueba real en Foundry con varios jugadores. Documentación en `docs/design/advanced-summoning-engine.md` y `docs/design/advanced-binding-vow-engine.md`.
## 2.21.1 - Auditoría completa: correcciones
Cinco revisiones independientes: energía maldita, dominios, contadores, interfaz y compendios. El detalle está en `docs/audits/AUDIT_2.21.1.md`.

**Energía maldita**
- Antes de reservar EM se comprueba lo que dnd5e o el módulo van a rechazar: sin usos o espacios, reglas de dominio, límite de clones, intercambio sin selección. Así la EM ya no se queda bloqueada en revisión.
- Una aprobación del DJ que llega después de que la petición del jugador caducó ya no gasta EM.

**Dominios**
- Dos cierres simultáneos aplican el desgaste una sola vez.
- Un dominio cuyo efecto caducó sin DJ conectado se cierra al reconectar.
- Un choque de dominios reinicia su cuenta en un combate nuevo cuando el anterior ya no existe.

**Contadores**
- Los descansos los reinicia el cliente que descansa (DJ o cualquier dueño).
- Fa Jin reconoce las tarjetas de ataque de dnd5e 6.
- Crescendo añade sus niveles 4+ y 5+ (ventaja en salvaciones, +competencia al daño).
- Luck of the Draw supera los 6 Milagros.
- La ventaja de Deadly Miracle arranca apagada si no tienes Milagros.

**Compendios**
- Id de actividad inválida en Boogie.
- CD fija de Heavenly Pact: Overgeneration.
- Salvación de Lock In.
- Raven's Eye: nuevo contador de cuervos.
- Core Reversal: cobra 2 EM por turno y usa la EM actual sin depender de la ranura de recurso.
- 19 actividades de nivel alto quedan bloqueadas por nivel de personaje. dnd5e comparaba con el nivel del conjuro.
- Recuentos del manifiesto.

**Interfaz**
- Pass/Fail de las misiones se pueden usar con el teclado.
- El panel Sealed Ink conserva el foco y el desplazamiento al redibujarse.
- Las ventanas de tokens no vinculados ya no chocan entre sí.
- Configuración, Salud y Reglas opcionales no se abren dos veces.

**Validador:** comprueba también ids de actividades y efectos, `dc.calculation` y rutas de datos de tirada que son objetos o que dependen de la ranura de recurso.

**Para revisión del equipo:**
- Cómo se vinculan los pagos anidados de EM, porque dnd5e clona la configuración de uso.
- Si los cambios automáticos de EM hechos desde el cliente de un jugador deben pedir aprobación al DJ.
- Usos de Future and Past.
## 2.21.0 - Energía maldita, cuerpo y alma
- La ficha, el consumo habitual y el motor transaccional comparten el cálculo de escalado, descuentos, votos y restricciones.
- El pacto de generación inversa concede sus rasgos y cobra un punto de energía inversa por cada dos puntos de EM de las actividades elegibles.
- El daño al alma se registra al aplicar la pérdida real de PG. Los PG temporales no reducen el máximo y el descanso largo conserva solo las heridas persistentes.
- Las heridas de una actividad con daño de extremidad pueden aplicar fractura o pérdida según el umbral. RCT permite tratar brazos y piernas desde la ficha, con sus costes de EM y reserva.
- Los bloqueos de curación impiden la recuperación de PG. Mortal termina al completar un descanso largo.

## 2.20.0 - Inversiones de técnica y economía de combate
- Desbloquea inversiones al cumplir sus requisitos, incluidas las de técnicas copiadas mediante Duplicated Reversal.
- Dark Vortex respeta la concentración y el daño por nivel. Reversal Red separa el derribo por colisión del ataque inicial. Sunshine requiere el Sunny Day del propio lanzador y consume un ataque disponible.
- Registra reacciones hasta el turno propio y comprueba acción, acción adicional, movimiento y condiciones al usar técnicas. Cursed Silence interrumpe una acción en Midi-QOL cuando falla la salvación.
- Evita el doble cobro al procesar una actividad repetida y libera reservas interrumpidas antes de iniciar el consumo. La tarjeta original conserva sus controles de recursos nativos.

## 2.19.0 - Motor transaccional de energía maldita
- Cada técnica encadenada registra su propio coste. Los dobles clics y reintentos de confirmación conservan un solo cobro por uso.
- Midi-QOL puede continuar una actividad desde su tarjeta original verificada tras recargar.
- Los cargos interrumpidos con resultado incierto quedan disponibles para revisión del DJ. Las actividades sin adaptador mantienen el gasto habitual.

## 2.18.2 — Estabilidad del motor de dominios
- Recupera el estado del dominio cuando se conecta el GM o lo cierra con el desgaste correspondiente si su efecto ya desapareció.
- El ajuste de mundo «Crear el marcador de barrera al abrir un dominio» permite colocarlo automáticamente. El marcador respeta los bordes del mapa y acompaña los cambios de radio.
- La barrera se rompe al llegar a 0 PG aunque falle el chat o la sincronización del marcador.
- Los choques descuentan las rondas transcurridas entre actualizaciones consecutivas del mismo combate.
- Los dominios sin barrera usan la salvación de Constitución de la ficha cuando el golpe alcanza el umbral de un tercio de los PG máximos. El resultado se aplica al dominio que originó la tirada.

## 2.18.1 — Correcciones de compatibilidad y automatización
Revisado contra el código de dnd5e 6.1.1.
- **Invocaciones de dnd5e (Vengeful Spirit):** dnd5e guarda el origen de la invocación (el objeto) en el actor invocado, no en el token. El espíritu no encontraba a su invocador y el rayo usaba un modificador de EM 0. Ahora lee el actor.
- **Ficha de PNJ invocado:** el botón «Abrir controles JJK» aparece también en las invocaciones de dnd5e que no tienen reserva de EM.
- **Orden de los dados:** el número de dados de los contadores (cargas, Hair Pin, Tsunami) se fija antes de que los críticos contundentes, Black Flash y la potencia del dominio lean la tirada.
- **Maximum: Tsunami:** ahora pide concentración (hasta 6 rondas). Si pierdes la concentración, la cuenta se detiene. Cuando el muro llega a 0 pies, también termina la concentración.
- **Crescendo:** recupera sus tres actividades, que ahora corrigen el ritmo a mano. Así «Actualizar automatización» ya no lo marca como cambio arriesgado ni lo salta en la actualización masiva.
- **Luck of the Draw:** «Initiative 20» ya no se bloquea con 6 Milagros, porque dentro del dominio no hay tope.
- **Milagros y Marcas de Calamidad** guardados en el panel antes de 2.18 pasan a los usos del objeto al cargar el mundo.
- **Prayer Song:** los cambios rápidos de ritmo ya no pueden duplicar el efecto del turno.
- `tools/validate-packs.py` comprueba también las unidades de duración, la concentración en actividades instantáneas y los flags de actividad que apuntan a actividades que no existen.
## 2.18.0 — Contadores automáticos de técnicas
Los contadores nuevos están en la sección de la técnica del panel JJK. Las actividades los mueven solas, y una actividad sin recursos suficientes avisa y no se usa.
- **Lightning Discharge (Mythical Beast Amber):** «Positive charge» suma una carga, hasta el doble de tu modificador de EM. El rayo tira 1d12 por carga y las gasta todas. Las cargas se borran al terminar el combate o con un descanso largo.
- **Maximum: Tsunami (Disaster Tides):** lanzarlo empieza la cuenta. Al empezar tu turno, el muro pierde 50 pies de alto y 1d10 de daño. La actividad nueva «Wall moves» tira los dados que quedan. El conjuro termina solo a 0 pies.
- **Little Miracles (Miracle):** el panel y los usos del objeto muestran la misma cuenta. Blind Luck y Miraculous Outcome gastan 1 Milagro; Deadly Miracle gasta 2. «Initiative 20» de Luck of the Draw suma 3. La ventaja en salvaciones de muerte de Deadly Miracle se apaga cuando no quedan Milagros. Las Marcas de Calamidad usan los usos de Calamity.
- **Blood Constructs (Blood Manipulation):** cada uso añade un constructo al panel con PG = nivel × EM gastada. Desde ahí se le hace daño y se rompe a 0 PG.
- **Straw Doll Technique:** empiezas con 24 clavos. Cada ataque de Nail Projectile y cada clavo de Hair Pin gasta uno. Clavar suma 1d8 (+1d8 por EM extra) a la detonación, y detonar tira todos los dados y los vacía.
- **Samsara Rewind (Golden Hour):** en combate, el módulo guarda posiciones, PG y EM al empezar cada uno de tus turnos. Usar la técnica publica una tarjeta: el DJ pulsa «Retroceder» y las criaturas a 100 pies vuelven al inicio de tu turno anterior. Las 8 EM del retroceso siguen gastadas.
- **Prayer Song:** el ritmo aplica solo el efecto del turno en curso y quita el anterior. Termina si quedas aturdido, paralizado, agarrado, apresado o derribado. Con **Crescendo** (nivel 11), el ritmo llega a 10 y aplica sus niveles 1+, 3+ y 9+. Las actividades sueltas de Crescendo se quitaron.
- Los personajes que ya tienen estas técnicas necesitan **Actualizar automatización**.
## 2.17.0 — Invocar al Espíritu Vengativo
- **Vengeful Spirit Manipulation:** ahora invoca al **Vengeful Spirit**.
  - Es un actor nuevo en el compendio de shikigami, con su bloque de V.6: Grande, no muerto, CA 13 + BC, PG 80 + 10 × BC, 90 pies de velocidad y de vuelo.
  - Tiene FUE 30, DES 22, CON 25 y CAR 30, e inmunidad a hechizado, agotamiento y asustado.
  - Su reserva de EM es de 10 × BC.
  - Rasgos: Magic Weapons, Lingering Hatred y Cursed Storage.
  - Ataques: Multiattack, Claw (2d12 + FUE) y Cursed Energy Beam (Recarga 5–6). El rayo es una línea de 100 pies y hace (BC + mod. de EM)d6 necróticos, con salvación de DES. Suma +1d6 por cada EM gastada, hasta 10.
- **Vengeful Spirit Manifestation:**
  - «Manifest (failed save)» invoca al espíritu descontrolado: está hechizado por ti y se queda a menos de 200 pies.
  - Desde el nivel 11, «Manifest at will» lo invoca como acción adicional durante 1 minuto. Se puede usar la mitad de tu modificador de EM (redondeando hacia arriba) por descanso largo.
  - CA, PG y bonificador de competencia escalan con los del usuario. Al aparecer, el espíritu toma el modificador de EM de su usuario para la CD y el daño del rayo.
- El mundo importa el nuevo actor al cargar (`DATA_VERSION` 1.25.0). Los actores de shikigami que ya existen no se tocan.
## 2.16.0 — Motor de dominios, etapas de Amber, juicio de Deadly Sentencing e íconos
- **Cerrar dominio funciona siempre:**
  - El botón del HUD de dominio usaba la acción interna `close` de la ventana. Por eso la X de la ventana intentaba cerrar el dominio, fallaba y la ventana no se cerraba.
  - El panel, Token Action HUD y Visual Active Effects cierran ahora por el mismo camino del motor: efecto y estado terminan juntos. Si el efecto ya no existe o no coincide con la apertura registrada, el dominio se cierra igual.
  - Un paso de limpieza que falla ya no deja el dominio a medio cerrar.
  - Una tarea de dominio atascada más de 15 s ya no bloquea las siguientes.
- **Sin residuos:**
  - Al cerrar, también se borran los fondos de dominio (Drawings) cuyo dominio ya no está abierto, en la escena registrada y en la escena actual del lanzador.
  - Un fondo escrito justo cuando su zona se borraba se elimina al momento.
- **Mythical Beast Amber:**
  - Las etapas avanzan solas al empezar tu turno, una cada 5 rondas, y Expedite suma 1 ronda por cada 2 EM.
  - Solo hay una etapa activa a la vez y el chat muestra los extras de cada etapa.
  - Desactivar quita la forma; tras 5 rondas en la Etapa 5, el usuario muere.
- **Deadly Sentencing:**
  - «Trial» saca la prueba de la tabla del compendio y tira la Persuasión enfrentada, con ventaja si la prueba es muy buena.
  - Dicta el veredicto, aplica la Confiscación y cierra el dominio.
  - Con Pena de muerte, la Espada del Verdugo queda disponible.
  - Una condena con Confiscación o Pena de muerte evita el Technique Burnout.
- **Dotes de técnica:**
  - Las que desbloquea un rasgo posterior de tu técnica aparecen bloqueadas, con el rasgo y el nivel de técnica que piden. Por ejemplo, Mythical Beast Amber muestra Defensive Surge, más Imbued Weapon e Grounded Charge bloqueadas.
  - Las dotes «Dormant» ya no se marcan como «tu clase».
- **Íconos:** los 194 íconos de letras («Cf», «ST», «Tr»…) son ahora sellos con símbolo, en el color de su familia. Cada técnica tiene su símbolo y su dominio va en un sello de doble anillo. Los glifos son de Font Awesome Free (CC BY 4.0).
## 2.15.0 — Auditoría de botones, pestañas y tablas
- **Revisión completa:** cada botón del módulo tiene una acción que lo atiende, cada ventana y diálogo se puede redimensionar, y todas las claves de texto existen en español e inglés. Lo comprueba una prueba automática nueva.
- **Tablas:**
  - En ventanas estrechas, las celdas de la vista en tarjetas ya no se salen por la derecha.
  - Las tablas con campos de formulario se desplazan de lado dentro de su recuadro, en vez de desbordar la ventana.
  - Los botones de fila (Extremidades: OK / Rota / Perdida; Reputación: − / +) quedan juntos en una línea de la tarjeta.
  - La barra de reputación queda alineada con su valor.
- **Pestañas del panel:** en un panel muy estrecho las pestañas pasan a dos filas, en vez de cortar sus nombres.
- **Pestaña GM:**
  - «Terminar efectos» muestra solo los efectos que el personaje tiene y, si no hay ninguno, lo dice.
  - La nueva sección «Mundo» reúne Diagnóstico JJK, Configurar JJK 5e, Pedir salvación de grupo y Actualizar automatización de todos los actores. Antes esa actualización aparecía dentro de «Terminar efectos».
- **Foundry 14:** se quitó el gancho obsoleto `renderChatMessage`, que habría añadido un aviso de compatibilidad en cada mensaje.
- El diálogo de salvación de grupo se puede redimensionar.
## 2.14.0 — Configuración, diagnóstico e integraciones
- **Configurar JJK 5e:** configuración rápida en tres preguntas (automatización, efectos, quién ve la EM) y todos los ajustes del módulo agrupados por función. Está en los ajustes del módulo y en el centro del DJ.
- **Diagnóstico JJK (DJ):**
  - Revisa las versiones de Midi-QOL, DAE, dnd5e y Foundry según lo que exige cada módulo.
  - Detecta dominios atascados, restos de dominios en las escenas, EM pendiente, objetos desactualizados y hechiceros sin reserva de EM.
  - Arregla con un clic lo que se puede arreglar. Al cargar el mundo, el DJ recibe un aviso solo cuando aparece un problema nuevo, y una tarjeta de novedades tras cada actualización.
- **Integraciones:**
  - Token Action HUD tiene un grupo JJK: panel con la EM actual, Maximum Output, quitar Reduced Output, HUD y cierre del dominio, y salvación de grupo para el DJ.
  - Argon Combat HUD y Carousel Combat Tracker muestran la barra de EM.
  - La salvación de grupo usa Monk's TokenBar si está activo; si no, publica en el chat el botón de salvación de dnd5e.
  - Visual Active Effects tiene un botón para quitar Reduced Output.
- **Combate:**
  - El registro de combate muestra las rondas que le quedan al dominio, en rojo en la última.
  - Black Flash, la apertura de un dominio y los choques sacuden la cámara con el temblor nativo de Foundry 14. Es un ajuste del navegador y se omite si el sistema pide reducir el movimiento.
  - Con Dice So Nice, el Black Flash espera a que el dado se detenga.
  - Las salvaciones de los perfiles de dominio se tiran sin un diálogo por criatura.
- **Sello de automatización:** un botón en la cabecera de cada objeto JJK dice si coincide con el compendio y abre la actualización.
- **Corregido:**
  - El sonido y la animación del Black Flash no se reproducían cuando el daño extra estaba activo.
  - En Foundry 14 el dominio ya no intenta crear una plantilla medida, que ya no existe.
  - Los sellos e impactos de las técnicas se dibujan solo en el nivel del token.
## 2.13.0 — Las expansiones de dominio vuelven a abrirse
- **Corregido:**
  - Con la opción «EM transaccional» activa y sin libWrapper, que es lo habitual en Foundry 14, toda técnica o dominio con coste de EM se cancelaba en silencio: salía la tarjeta, pero el dominio no se abría y no se gastaba la EM.
  - Ahora la EM transaccional solo se usa donde libWrapper puede aplicarla. En los demás casos, el módulo cobra la EM de la forma normal.
- Si la EM transaccional está activa pero no puede funcionar, el DJ recibe un aviso al cargar el mundo.
## 2.12.0 — Auditoría de efectos y sonidos
- **Fichas ocultas:** si el lanzador o el objetivo está oculto, los sellos e impactos solo los ve el DJ, así que ya no revelan su posición.
- **Midi-QOL:** el sonido de impacto y la carga de Jin de Fa Jin funcionan aunque Midi junte las tiradas en una sola tarjeta. El sonido llega a cada jugador a su propio volumen.
- **Técnicas propias:** las técnicas creadas con el constructor usan el sonido y el efecto de una técnica parecida según su tema. El constructor también permite elegir cuál («Sonido y efecto de»).
- **Dominio:** al abrirlo ya no suenan a la vez la técnica y la apertura; solo suena la apertura.
- **Automated Animations:** si un objeto tiene animación propia en Automated Animations, el módulo no dibuja la suya encima, y tampoco suena si Automated Animations tiene un sonido configurado.
- **Colores:** las animaciones de JB2A usan el color de la técnica, aclarado, igual que su sello de tinta.
- **Armas:** las armas y herramientas malditas suenan según su daño: corte, bala, golpe contundente o elemento.
- **Rasgos con coste de EM** (Simple Domain, Falling Blossom…): suenan y dibujan el sello de su familia. Los rasgos pasivos siguen en silencio.
- **Fondos de dominio:**
  - En Foundry 14 el fondo queda en el mismo nivel que la barrera.
  - Si la barrera se dibuja como plantilla, también tiene fondo.
- **Burnout:** su sonido espera a que termine el de cierre del dominio.
- **Ajustes:** los seis ajustes nuevos usan los archivos de idioma.
## 2.11.0 — Sonido, tinta y combate
- **Barra de EM en el registro de combate:**
  - Una línea fina bajo cada nombre, que se actualiza sola.
  - Al gastar, lo perdido queda un instante en rojo sello y luego se vacía.
  - La EM reservada aparece rayada, la EM baja en rojo y la reserva vacía con borde discontinuo.
  - Etiquetas pequeñas de Reduced Output, burnout y The Zone.
  - El DJ elige quién ve la EM de quién: por defecto, los personajes jugadores para todos.
- **Sonidos propios para cada técnica:**
  - Las 81 técnicas tienen su sonido al usarse.
  - Los impactos tienen sonido por familia, y hay sonidos propios de apertura y cierre de dominio, choque, Black Flash, The Zone, burnout y máxima potencia.
  - Todos se sintetizan desde código, sin audio de terceros, con el mismo volumen percibido.
  - Cada jugador tiene su interruptor y su volumen, y las tiradas ocultas no suenan para quien no las ve.
- **Efectos de tinta por técnica:**
  - Catorce efectos propios (sello, corte, estallido, vórtice, llamas, grietas, rayos…) con borde de tinta, que Sequencer tiñe con el color de cada técnica.
  - Modo automático: sello en cada uso, e impactos propios si no hay JB2A.
- **Fondos de dominio:**
  - Doce fondos propios que encajan sin costuras y rellenan la barrera del dominio, recortada al mapa.
  - Cada técnica tiene su fondo, y el dueño puede cambiarlo o quitarlo desde el panel.
  - Se borran solos al cerrar el dominio.
- **Recursos de técnica en el panel:**
  - Cargas de Jin, cuerdas vocales, ojos, Milagros y Marcas de Calamidad, puntos de fiebre y de destino, marcas de teletransporte, estrellas de Love Rendezvous, refuerzos del cubo y shikigami de Star Dictator.
  - También la lista de las Diez Sombras, vidas de Eight Heads, ritmo de Prayer Song, aceleración de Projection, espíritus absorbidos, almas de Idle Transfiguration y núcleos de Triple Core.
  - Los descansos, el fin del combate, el inicio de turno y los fallos cuerpo a cuerpo de Fa Jin se aplican solos.
## 2.10.0 — Calidad: idiomas, accesibilidad y rendimiento
- **Idiomas:** se revisaron todos los avisos y tarjetas. Las 700 claves existen en español e inglés y no quedan textos solo en español en el código. Se añadió la etiqueta «Descender» a la carrera.
- **Contraste de los sellos:**
  - El dibujo de tinta de las familias claras (Corte, Rayo, Estrella, Equipo…) se oscurece lo justo para que el icono tenga al menos 3:1 sobre el sello (WCAG 1.4.11).
  - Las familias oscuras no cambian.
  - El borde de cada fila toma el color de su familia y se oscurece en el tema claro.
- **Lectores de pantalla:**
  - Cada sello dice su familia («Fuego», «Vacío»…).
  - Los botones con solo icono («×» para terminar, borrar voto, descender) tienen nombre accesible.
  - Los enlaces que actúan como botones responden a Intro y a Espacio.
- **Rendimiento con 50 o más fichas:**
  - El mantenimiento de cada turno ya no recorre dos veces a los actores vinculados.
  - Salta los objetos que no tienen efectos.
  - Una prueba con 60 fichas y 10 rondas comprueba que no se escribe nada si no hay cambios y que termina en menos de medio segundo.
- **Estadísticas de sesión:** cada apertura de dominio se cuenta una sola vez, aunque se recargue la página.
## 2.9.0 — Exportar, generar y medir
- **Exportar / Importar JJK** (panel del personaje):
  - Guarda en un archivo el refinamiento, los avances, la característica de EM, los votos, el diario, el perfil de dominio, la carrera, el alma y las extremidades.
  - Al importar se valida todo: el refinamiento se limita a 1000 y se descartan los datos mal formados.
- **Generar hechicero PNJ** (herramientas de escena del DJ):
  - Elige un grado; los grados tienen las mismas bandas de VD que las maldiciones.
  - Crea un PNJ con reserva de EM y un refinamiento según el grado, sin los rasgos espirituales de las maldiciones.
- **Animaciones con el color de su familia:** las animaciones de técnica se tiñen con un tono claro del color de su sello. Es una opción de cada jugador y viene activada.
- **Estadísticas de sesión** (DJ): EM gastada, Black Flashes, dominios abiertos y choques ganados por personaje, con un botón «Nueva sesión» para ponerlas a cero.
## 2.8.0 — Menos reglas a mano
- **Total Mastery (1000):** mientras tu dominio está abierto, tus técnicas de acción pasan a acción adicional y las de acción adicional pasan a gratuitas. Al cerrarse el dominio se restauran.
- **Barrera duradera (800):**
  - El marcador de la barrera es inmune al daño contundente, perforante y cortante no mágico.
  - El diálogo «Atacar la barrera» tiene la casilla «Daño no mágico», que se anula contra una barrera duradera.
- **Tabla de desgracias de los votos:**
  - Perder una extremidad (1d4: piernas o brazos) se aplica con el sistema de extremidades.
  - Perder un sentido crea un efecto permanente; perder la vista deja cegado.
  - Las desgracias 4, 5 y 6 ya se aplicaban.
- **Reduced Output:** al usar máxima potencia, el módulo pregunta si la técnica sigue activa. Si sigue, otra máxima potencia mientras dure pide la tirada de Reduced Output.
## 2.7.0 — Pulido
- **Avanzar 1 minuto** (botón del DJ): hace pasar 60 s de tiempo del mundo. Así baja el Reduced Output de quien no gastó EM y caducan los efectos por tiempo, también fuera de combate.
- **Punto débil:** quien abre el hueco recibe un efecto de concentración. Si lo pierde o lo quita, el hueco se cierra y sale un aviso en el chat. Al cerrar el dominio también desaparece.
- **Expansión de 0,2 s:** el botón vale solo para el turno en que se activa (fuera de combate, durante 1 minuto). Ya no queda activo para siempre.
- **Más iconos por familia** (energía maldita, vacío, sombra, sangre, tierra, físico, maldición, mente, sonido, estrella, curación, naturaleza): ahora se repiten menos en fichas con muchas técnicas.
## 2.6.0 — Auditoría de 2.1–2.5
Revisión completa:
- Los 80 botones del panel JJK tienen acción y ninguno lanza errores.
- Las 691 claves de texto existen en español y en inglés.
- Las ventanas del módulo no tienen botones sin respuesta.
- Las pruebas de avisos, pestaña JJK y solapes en Chrome pasan.

Correcciones:
- **Comprimir dominio** pasa por el DJ activo, como el resto de cambios de dominio. Antes un jugador escribía el estado del dominio directamente y podía chocar con una escritura del DJ.
- **Potencia aumentada** ya no añade dados a las curaciones de técnica, solo al daño.
- **Superioridad de dominio (+100):** ya no se concede si el rival que se cierra iba ganando el choque (por ejemplo, porque se le acabó el tiempo). Solo cuenta cuando su dominio cae.
- La tarjeta de apertura indica que el golpe de expansión es un botón del DJ, no algo que se aplique a mano.
## 2.5.0 — Guía del módulo y tutorial
- **Guía del módulo JJK5e** en el compendio de reglas, en español y en inglés. Sus 11 páginas cubren:
  - inicio rápido para jugadores y DJ;
  - ficha y pestaña JJK;
  - energía maldita, dominios, choques y refinamiento (con una tabla de cada nivel);
  - votos y avisos;
  - qué se aplica a mano;
  - una sección para el DJ.
- **Tutorial guiado:** la primera vez que cada usuario entra aparece una tarjeta Sealed Ink de 5 pasos.
  - Se maneja con los botones, con las flechas del teclado y con Escape.
  - El último paso abre la guía.
  - Para volver a verlo: `game.modules.get("jjk5e").api.showTutorial()`.
- Las interpretaciones de reglas de dominio quedan anotadas en `.ai/decisiones.md`.
## 2.4.0 — Asistente de dominio, diario de refinamiento y sellos exclusivos
- **Asistente de dominio propio** (antes «Editar dominio personalizado», solo DJ):
  - Además del efecto ambiental, guarda el entorno del dominio y la mejora de técnica. Ambos aparecen en la tarjeta de apertura.
  - En un dominio incompleto, el efecto se aplica según el V.6: pide una salvación (CON si no se elige otra), hace la mitad del daño si se falla y nada si se supera, y la condición dura la mitad.
  - A partir de refinamiento 300, el daño del dominio suma tantos dados como el modificador de EM.
- **Diario de refinamiento:** botón en el panel JJK con el historial de entrenamientos, víctimas, choques ganados y ajustes del DJ. Muestra día y hora de juego, cambio y total.
- **Sellos de forma propia:**
  - Dominios: redondos, con doble anillo y halo.
  - Votos: en rombo.
  - Heavenly Restriction (clase, subclases y rasgos): octágono.
- Los votos vinculantes ya tenían el límite de tu BC y la tabla de desgracias al romperlos.
## 2.3.0 — Dominio: menos trabajo manual
- **Golpe de expansión:** la tarjeta de apertura tiene un botón para el DJ. Se marcan como objetivo las criaturas que la expansión no atrapó y se pulsa:
  - tira Xd6 contundente (X = modificador de EM) y aplica el daño;
  - empuja a cada una hasta el borde de la barrera, sin salir del mapa;
  - solo se puede usar una vez por dominio.
- **Abrir punto débil:** botón en el panel JJK. Selecciona tu token y marca como objetivo el marcador de la barrera.
  - Solo funciona desde fuera y cuando la barrera ya ha perdido 1/3 de sus PG.
  - Tiras una salvación de FUE, CAR o SAB contra la CD de EM del lanzador.
  - Si la superas, se abre un hueco de 10 × 10 ft.
- **Desventajas automáticas:**
  - Los ataques desde fuera contra un dominio comprimido (refinamiento 900) se tiran con desventaja.
  - Contra una expansión de 0,2 s solo pueden reaccionar las criaturas con más Destreza que la puntuación de EM del lanzador.
- **Tipo de acción para expandir:** el dominio se abre con un turno completo, con una acción a partir de refinamiento 200 y con una acción adicional a partir de 1000. Se actualiza solo al cambiar el refinamiento y al iniciar la partida.
## 2.2.0 — Arreglos: panel de avisos, área de choque y código limpio
- Panel de avisos: el nombre del actor va en su propia línea y ya no se corta («MALDICIÓN DE GRAD…»). El tipo de aviso y la hora quedan arriba.
- Área de choque de dominios: mientras dura un choque, el mapa muestra en rojo el área compartida del V.6 (350 ft para dos dominios y 175 ft más por cada dominio extra). Está centrada entre los lanzadores y no sale del mapa. Se borra sola cuando el choque termina. Es solo visual: las reglas siguen usando el radio de cada dominio.
- Revisión de código sin avisos: las 4 funciones que aparecían como «sin uso» sí se usan dentro de sus motores; ahora consta así en el código.
## 2.1.0 — Refinamiento de dominio completo y Reduced Output
Auditoría de las reglas del motor de dominio y del de energía maldita frente al manual V.6. Se añade lo que faltaba:
- **Potencia aumentada (refinamiento 300):** dentro de tu dominio completo, el daño de tus técnicas innatas suma tantos dados como tu modificador de EM, del mismo tipo que el primer dado de la técnica.
- **Expansión de 0,2 s (400):** botón «Expansión de 0,2 s» en el panel JJK.
  - La siguiente expansión cuesta la mitad y dura hasta el final de tu turno.
  - La nota del dominio recuerda que afecta a todas las criaturas.
  - La restricción de reacción (Destreza mayor que tu puntuación de EM) se aplica a mano.
- **Compresión (900):** botón «Comprimir dominio» (5 EM) con el dominio abierto. La desventaja de los ataques desde fuera se aplica a mano.
- **Formas de ganar refinamiento:**
  - Entrenar: una vez al día, gastas EM hasta tu modificador y cada punto suma 1 de refinamiento.
  - Víctimas: +20 por cada criatura que cae a 0 PG dentro de tu dominio, si su VD es al menos la mitad de tu nivel.
  - Superioridad: +100 al ganar un choque, una vez al mes y nunca dos veces contra la misma criatura.
  - El refinamiento no pasa de 1000.
- **Reduced Output:** baja 1 nivel por cada minuto de tiempo de juego sin gastar EM.
## 2.0.1 — Correcciones de Sealed Ink, energía maldita y dominios

- El HUD de combate comprueba la actividad vigente al pulsarla. El control JJK del HUD del token admite teclado.
- El descanso largo recupera toda la energía maldita, incluida la parte fraccionaria, mediante la actualización nativa de D&D5e. Si hay un pago pendiente, el descanso sigue bloqueado.
- Los avisos de energía maldita indican si falta un DJ activo, hay otro pago pendiente o el pago no se pudo autorizar.
- La expansión sin barrera abre un solo diálogo y vuelve a comprobar los requisitos al confirmar. Los dominios activos se limpian al cerrar aunque se haya desactivado el seguimiento.
- Los fallos de chat, marcadores y zonas visuales no interrumpen la resolución de un choque de dominios.

La publicación pasa la suite automatizada de 251 pruebas, con 8 regresiones nuevas, y la auditoría estática de 360 hechizos. Queda pendiente la prueba multijugador en Foundry real.

## 2.0.0 — Dominios y energía maldita en multijugador

- Los controles de cierre apuntan a la apertura que los generó. Una petición antigua no puede cerrar un dominio posterior.
- Las animaciones de expansión y choque usan la escena del dominio aunque el DJ esté en otro mapa. El agotamiento de técnica busca y libera las invocaciones del mapa de origen.
- El cierre limpia la escena afectada. Al iniciar el mundo o usar la herramienta de limpieza manual, el módulo revisa todas las escenas.
- El ciclo de dominios, las transacciones de EM y los adaptadores de Midi-QOL y DAE tienen módulos propios. Las macros y la API mantienen sus puntos de entrada.
- Las pruebas simuladas cubren cierres tardíos, efectos entre escenas, bordes del mapa y traspaso de autoridad del DJ durante una reserva de EM. La publicación se valida con CI y simulaciones. Sigue pendiente la comprobación en una mesa de Foundry conectada.

## 1.104.0 — Sellos sin iconos repetidos
- Ningún icono se comparte entre familias. Antes el puño, la espada y el birrete se repetían en Golpe, Físico, Warrior, Corte, Arma maldita, Pericia y Rasgo de clase.
- Cada familia tiene su propio juego de 3 a 8 iconos. En una misma ficha, las técnicas y los objetos de la misma familia reciben iconos distintos mientras queden libres; por ejemplo, Blue, Red, Hollow Purple, Infinity y Unlimited Void ya no comparten icono. El reparto sigue el orden alfabético, así que todos los jugadores ven lo mismo.
## 1.103.0 — Sellos JJK para todo
- Las 7 clases tienen sello propio, cada una con su color y su icono: Juggernaut (escudo rojo), Scout (corredor verde), Strategist (caballo azul), Shikigami User (perro violeta), Support Specialist (mano sanadora turquesa), Warrior (puño naranja) y Heavenly Restriction (cadena rota dorada). Las subclases y los rasgos de clase llevan el color de su clase.
- Familias nuevas:
  - Raza (también sus rasgos), Trasfondo, Mentalidad y Hechizo.
  - Arma maldita, Equipo, Consumible, Objeto y Contenedor.
  - Pericia, Pacto celestial, Bendición de grado especial, Rasgo especial y Acción adicional.
  - Las dotes de barrera, energía maldita, físicas y de RCT toman su categoría.
- Las técnicas y los dominios conservan su familia. Solo 5 de los 1279 objetos JJK siguen con el sello genérico «Rasgo».
## 1.102.0 — Dominio dentro del mapa, sin capa oscura e identidad JJK
- La barrera dibujada cabe en el mapa. El alcance de las reglas sigue en pies (175 ft; 655 ft sin barrera): cuando el círculo se sale del mapa, se dibuja solo la parte que queda dentro, sin invadir el borde. La zona se vuelve a ajustar cuando encoge en un choque. Si Foundry usa una plantilla en lugar de una región, la plantilla se reduce hasta caber, con un mínimo de una casilla.
- Ya no aparece el rectángulo oscuro: el ambiente de dominio de FXMaster ya no tiñe el mapa de morado oscuro (en mapas oscuros parecía negro). Ahora solo baja un poco la saturación y sube el contraste. La zona del dominio usa un violeta más claro.
- Tarjetas de dominio más cortas, con lo importante primero:
  - Apertura: PG, CA, refinamiento y alcance en pies en una sola línea.
  - Choque: quién gana y por cuánto, en cuántas rondas se rompe el perdedor (o «se rompe ya»), y que el impacto garantizado queda suspendido en ambos hasta resolver el choque.
  - Empate: se resume en una línea.
  - Reacción: una frase.
- Sello JJK por técnica y objeto: cada técnica, dominio, herramienta maldita, voto o rasgo JJK lleva un sello en la ficha, en su hoja y en el chat.
  - El color y el icono indican la familia: fuego, vacío, sombra, sangre, dominio, herramienta…
  - El patrón, el giro y los anillos salen del nombre, así que dos técnicas de la misma familia se distinguen.
  - Es el mismo en todos los clientes y no modifica ningún documento.
## 1.101.0 — Avisos sin solapes
- Los avisos emergentes de Sealed Ink ya no quedan debajo de los avisos de Foundry. Antes empezaban siempre a 65 px y Foundry los cubría. Ahora se colocan justo debajo de los avisos de Foundry y de la barra de escenas.
- El botón de avisos y su panel ya no tapan las tarjetas de chat de Foundry (las que aparecen junto a la barra lateral), la barra de accesos rápidos ni la lista de jugadores. Se colocan encima de ellas y se recolocan solos cuando esas tarjetas aparecen o desaparecen.
- El panel ajusta su altura al espacio libre, así que en pantallas de 768 px o menos ya no se monta sobre los avisos. Mientras está abierto, los avisos emergentes se ocultan, porque el panel ya los lista todos.
- Tarjeta de choque de dominios: el refinamiento y el estado de cada participante quedan alineados aunque los nombres tengan distinta longitud.
- Auditoría en Chrome con una maqueta de la interfaz de Foundry: barra lateral abierta y plegada, en 1920×1080, 1366×768, 1100×700 y 800×600. Antes de la corrección había 8 combinaciones con solapes; ahora ninguna.
## 1.100.0 — Motores de dominio y EM
- Choque múltiple: si se cierra uno de los dominios de un choque entre 3 o más, el choque se vuelve a resolver entre los que siguen abiertos. Antes los demás conservaban el papel calculado contra el dominio que ya no estaba. Por ejemplo, dos dominios con el mismo refinamiento, perdedores ante un tercero, seguían encogiéndose y se rompían en la ronda 6. Ahora quedan empatados, como dicta su refinamiento.
- Technique Burnout: ya no se puede abrir un dominio nuevo, completo o incompleto, mientras dura. Antes Incomplete Domain (dote) y la apertura desde el panel o una macro lo permitían.
- Auditoría simulada sin fallos:
  - 5 ciclos seguidos de abrir y cerrar no dejan restos.
  - Un doble clic en abrir crea un solo efecto.
  - El dominio caduca por rondas.
  - La barrera rechaza daño negativo o NaN y, al llegar a 0, cierra el dominio y aplica el burnout.
  - Borrar al actor con el dominio abierto no da error.
  - En la EM, 10 gastos simultáneos de 3 sobre 20 aprueban exactamente 6, y la recuperación y las fracciones son correctas.
## 1.99.0 — Rendimiento
- Ventanas JJK más fluidas: el panel JJK, Dominio, Carrera, Votos y el creador ya no se redibujan varias veces seguidas. Cuando un gasto de EM actualiza a la vez el objeto, el actor y sus efectos, cada ventana abierta se redibuja una sola vez por fotograma.
- Menos tirones cada 30 s: la recuperación periódica de reservas de EM ya no recorre todos los tokens de todas las escenas. Antes eso obligaba a Foundry a preparar los actores de escenas que nadie miraba. Ahora solo revisa los actores del mundo y los tokens de las escenas activas o abiertas, y solo procesa los que tienen una reserva pendiente antigua. Al iniciar la partida se sigue revisando todo.
- Subir de nivel: el selector de dotes de la Mejora de característica ya no vuelve a cargar todo el compendio de dotes cada vez que cambia cualquier objeto del mundo, como al gastar EM. Ahora solo lo recarga si se edita el compendio.
- HUD de combate y centro de avisos: arrastrar un token ya no los redibuja en cada paso del movimiento, solo una vez por fotograma.
- El botón de subir de nivel parpadea 3 veces en lugar de hacerlo sin parar. Con «reducir movimiento» del sistema, no parpadea.
## 1.98.0 — Motor de dominios y Sealed Ink
- Rectángulo negro o morado que no desaparecía tras cerrar un dominio: era el tinte de escena de FXMaster. Antes se guardaba con un id aleatorio en memoria del DJ. Al recargar o cerrar con otro DJ, ese id se perdía y el tinte quedaba en la escena para siempre. Ahora usa un id fijo, hay un solo tinte por escena y se quita solo al cerrarse el último dominio abierto en esa escena. Se quita también aunque se desactive la opción de FXMaster mientras el dominio está abierto.
- Limpieza automática: al iniciar la partida (DJ) y al cerrar cualquier dominio, se borran los restos de dominios ya cerrados: el tinte (incluido el que dejaron versiones anteriores), las zonas, los marcadores de barrera y las animaciones de Sequencer. Macro manual: `game.modules.get("jjk5e").api.cleanupDomains()`.
- Las animaciones de apertura ya no dejan una capa negra persistente (`jb2a.darkness.black` sin duración): todas las capas terminan solas y se limpian al cerrar.
- Sealed Ink ajusta la cabecera, agrupa los recursos en su tarjeta nativa y permite leer los accesos JJK completos en fichas estrechas. La pestaña JJK reorganiza sus secciones según el espacio disponible.
- El choque muestra el refinamiento y el estado de cada participante en el chat. Las animaciones de apertura y choque respetan el área de la escena y no modifican el alcance ni el resultado de las reglas.
## 1.97.0 — Dotes de técnica en la Mejora de característica
- El grupo «Tu técnica: <técnica>» del selector de dotes ya no incluye las 8 dotes generales de Técnica maldita (Cursed Lotus, Flow Technique, Stone Cutting Style, Infinity y Voracity (Minor Innate Technique), Simple Domain (Minor Cursed Technique), Falling Blossom Emotion (Major Cursed Technique)). Estas dotes las puede tomar cualquier hechicero y ahora aparecen en su categoría. Pasaba con todas las técnicas.
- Un trasfondo que concede una técnica (por ejemplo, Clan Sorcerer) ya no hace que las dotes que lo piden como requisito cuenten como dotes de técnica.
- Prueba nueva: para cada una de las técnicas con dotes propias, el grupo de técnica solo contiene dotes de esa técnica.
## 1.96.0 — Auditoría de automatizaciones para dnd5e 6.1
- Velocidad: 19 efectos de técnicas y dotes (Blue Hour, Golden Week, Extreme Cold, Illusive Terrain, Immobilizing Eyes, Indigestion, Energizing Gaze, Event Horizon, Reverse Transcendence, Aerokinesis, piernas inmovilizadas, Flowing Red Scale…) usaban `system.attributes.movement.all`. dnd5e 6 guarda las velocidades en `movement.speeds`, así que los que la multiplicaban (×0,5, ×2, ×3, ×¼) no hacían nada. Ahora se traducen al multiplicador nativo de movimiento de dnd5e, y los que la fijan a 0 (Grounding, X-Axis Shot, Stance of the Sparks, Projection, Majestic Pose, Light Manipulation) usan el mismo multiplicador en lugar de depender de DAE.
- Resistencias e inmunidades totales: `dr.all` y `di.all` (Analgesic, Core Reversal, Intangibility, Inverse Ratio, World Anchor, Medical Clinic, Comedy) se escriben como el tipo de daño nativo «ALL» de dnd5e, sin depender del mapeo de DAE.
- Agotamiento temporal: dnd5e 6 recalcula el agotamiento desde su propio efecto después de aplicar los demás, así que 10 efectos que sumaban niveles (Blackened Blood, Improved Bindings, Extreme Cold, Heat Dissociation, las 5 fases de Amber Release, Noxious Poison) no daban agotamiento. Ahora suman niveles reales mientras dura el efecto y, al terminar o desactivarse, quitan exactamente los que añadieron (máximo 6).
- Las tres correcciones se aplican al crear el efecto, así que también arreglan los objetos ya importados en los mundos, sin volver a importarlos Funcionan tanto con cambios de efecto en formato `mode` como en el formato `type` de Foundry 14.
- Robustez sin escena activa: invocaciones de respaldo, clones y la comprobación de aliados adyacentes ya no lanzan error cuando no hay lienzo o escena.
- Limpieza: se elimina del repositorio un `module.zip` antiguo (v1.22.2) que seguía en la raíz y podía confundirse con la versión publicada.
- Verificación: un barrido simulado ejecuta las 1688 actividades de las 469 técnicas, con y sin la autoridad de EM del DJ. Las 1202 con coste cobran exactamente lo previsto, sin errores. Solo se bloquean, como corresponde, las sub-acciones de dominio sin un dominio abierto.
## 1.95.1 - Intercambios, efectos de técnicas y controles de ficha

- Boogie usa el token del lanzador y conserva el objetivo elegido al pagar. Clap Back aplica el descuento y amplía el alcance a 45 pies. Round of Applause lo amplía a 60 pies.
- Standing Ovation permite repetir Boogie gratis durante el turno del lanzador si ambos tokens están dentro de su dominio.
- Golden Week aplica una sola vez la bonificación de CA y velocidad. Detener el tiempo vuelve a estar disponible al terminar el efecto. En personajes existentes, usa la actualización de automatizaciones del módulo para aplicar los nuevos datos de compendio.
- Los efectos conservan sus prioridades y operadores al migrar a dnd5e. Activar de nuevo una sección de Sealed Ink mantiene el foco del teclado.
- Cada nueva release incluye un archivo de recuperación con el manifiesto, el módulo instalable y las sumas SHA-256 de la versión publicada anterior.

## 1.95.0 — Ficha Sealed Ink con pestaña JJK integrada
- Ficha Sealed Ink integrada (#23): la cabecera duplicada desaparece. La ficha abre en su propia pestaña de D&D 5e, con retrato, CA, iniciativa, movimiento, PG, Dados de Golpe y EM en su sitio nativo. Las herramientas JJK son una pestaña más de la barra derecha («Jujutsu (JJK)», solo para propietarios): lista de secciones a la izquierda (9 en PJ, 7 en PNJ) y contenido a la derecha, en una columna si la ventana es estrecha. «Volver a la ficha» y Escape regresan a la última pestaña nativa usada. La sección elegida se recuerda por actor.

## 1.94.0 — Actividades Sealed Ink, historial de EM y ajustes de avisos y medidor
- Avisos Sealed Ink en ventanas estrechas (Issue #19, punto 4): por debajo de 700 px de ancho, los avisos, el botón «Controles JJK» y su panel se pegaban a 12 px del borde y quedaban bajo la barra lateral. Ahora mantienen la separación de la barra y se encogen.
- Altura del medidor de EM (Issue #19, punto 5): el relleno y el campo de edición fijan su propia altura, así que una regla de un tema como `.meter .progress { height: 12px }` o `.meter { display: block }` ya no los recorta.
- Sealed Ink: las pestañas Combate y Técnica permiten buscar y ejecutar actividades compatibles, ordenar sus botones y compartir favoritos con el HUD. Muestran coste base estimado y alcance cuando está disponible.
- Historial de EM en Combate: muestra los ajustes registrados, reservas, confirmaciones y devoluciones, con acceso a la tarjeta de chat cuando está vinculada.

## 1.93.0 — Energía maldita en la ficha y espacio de trabajo Sealed Ink
- Espacio de trabajo Sealed Ink (PR #13): las fichas «Sealed Ink — Personaje» y «Sealed Ink — PNJ / Invocación» suman un panel de trabajo con pestañas Combate, Técnica, Progresión, Cuerpo y alma, Inventario, Votos, Invocaciones, Dominio y Efectos; cada botón abre la herramienta JJK correspondiente. Solo aparece en esas fichas, no en la ficha estándar de D&D, y oculta la franja de resumen para no repetir botones.
- Modo compacto e inversión de columnas del espacio de trabajo (PR #13): se puede plegar a la cabecera con PG, EM y CA, o invertir sus dos columnas; recuerda la pestaña y el estado por actor. Se baja bajo la barra de título de la ventana y la pestaña Cuerpo muestra las extremidades traducidas.
- Energía maldita en el formato de la ficha: la EM ya no vive solo en la tarjeta JJK. Es un medidor como los de PG y Dados de Golpe: en personajes va bajo los Dados de Golpe; en PNJ, bajo los PG de la cabecera. Al hacer clic se escribe el valor (15 fija, +3 recupera, -2 gasta) usando las mismas reglas y autoridad del DJ que el resto de la EM; − / + y el engranaje (controles JJK) quedan junto al título. La EM reservada pendiente se ve rayada con un candado y bloquea la edición con un aviso; con la EM baja (umbral Sealed Ink) el borde pasa a rojo. En Sealed Ink el medidor es violeta de energía y los Dados de Golpe pasan a gris hueso para no confundirse. La fila de EM de la tarjeta JJK y la casilla del resumen se ocultan cuando el medidor está visible. Ajuste de cliente «Medidor de energía maldita en las fichas».
- Avisos Sealed Ink: los avisos, el botón «Controles JJK» y el panel no detectaban la barra lateral de Foundry cuando usa posición fija y quedaban debajo de ella. Ahora miden su posición real, abierta o plegada.
- Medidor de EM robusto: ocupa toda su altura aunque otro módulo cambie el estilo base de los medidores. Verificado en navegador real (Chrome) con 41 comprobaciones de interacción (medidor de EM, teclado, tablas adaptables, ventanas fluidas) y 19 del centro de avisos.

## 1.92.0 — Sealed Ink, herramientas de mesa y compatibilidad opcional
- Tidy 5e Sheets: acceso al panel JJK desde las fichas de personaje compatibles. Quick Insert: abre la búsqueda externa con la consulta escrita en Sealed Ink.
- El diagnóstico del GM detecta los módulos opcionales y muestra sus versiones.
- Item Piles: cancela transferencias que incluyan reservas de EM o RCT u objetos JJK vinculados a una invocación del mundo. El botín ordinario sigue su flujo habitual.
- La validación conjunta en una partida real de Foundry sigue pendiente.
- Centro del GM: versiones, dependencias, estado de ajustes, actores con automatizaciones desactualizadas y acceso al diagnóstico de recursos pendientes.
- Actualización de fichas: vista previa por objeto, selección de cambios y reversión durante la sesión para objetos que no hayan cambiado desde la actualización.
- HUD: favoritos por mundo, usuario y actor; filtro de favoritos, tipo de acción, coste de EM y alcance cuando están disponibles.
- Invocaciones: recursos y enlaces a la ficha y los controles existentes desde el HUD. El invocador sigue resolviendo el coste de las órdenes según su técnica.
- Consulta de técnicas y reglas por nombre en los compendios disponibles, incluidos los nombres originales cuando existen.
- Avisos: filtro por tipo, acceso al actor o dominio y sonido local urgente opcional.

- Auditoría de botones y pestañas: se revisaron todos los botones del panel (5 pestañas, como DJ y como jugador), de votos, carrera, HUD de dominio, menú JJK, atajos, tarjeta de la ficha, tarjetas de chat, ajustes y reglas opcionales; todos tienen acción y textos en inglés y español. Correcciones: «Emoción negativa» ya no queda en silencio con la EM llena o sin reserva de EM; «Descanso corto» avisa si falta la reserva, hay reservas de EM pendientes o un voto lo bloquea. El botón de descanso no disponible ya no está desactivado (eso ocultaba su explicación): se ve atenuado, muestra el motivo al pasar el cursor y al pulsarlo. Las filas y fichas clicables (misiones, alumnos y profesores, cerrar estados con «×») se activan con Tab y Enter/Espacio. La ayuda de atajos muestra 1–5 para el DJ.
- Ventanas fluidas: las ventanas JJK y las fichas Sealed Ink de personaje y PNJ se redimensionan desde cualquier borde o esquina, no solo desde la esquina inferior derecha. Recuerdan su último tamaño por tipo de ventana (ficha de personaje, de PNJ, panel, carrera…) y vuelven a la pantalla si se achica el navegador. Las fichas bajan a 560 px (personaje) y 460 px (PNJ) de ancho, y las ventanas JJK a 300 px. Por debajo de 700 px y de 560 px, la columna lateral se estrecha, las características pasan a dos filas de tres y los detalles a una columna; el inventario de D&D 5e oculta sus columnas por prioridad. Se puede desactivar con el ajuste de cliente «Ventanas fluidas». En fichas estrechas, las etiquetas de la tarjeta JJK (grado, escuela, votos) pasan a otra línea en vez de encimarse.
- Tablas adaptables: cada tabla del módulo (ventanas JJK, fichas y superficies Sealed Ink, tablas de tirada, diarios con tablas de tinta y tarjetas de chat) se ajusta al ancho de su ventana. Ancha: más espacio. Media: compacta. Estrecha: una tarjeta por fila con el nombre de la columna junto a cada valor; las tablas de dos columnas y las que tienen campos editables conservan sus columnas. Nuevo ajuste de cliente «Vista de tablas»: Automática, Amplia, Compacta, Tarjetas o Desplazamiento horizontal (primera columna fija). Nunca se modifica una tabla mientras se edita su texto.

## 1.91.0 — Sealed Ink 2: fichas, tablas, animaciones y avisos
- Ficha de personaje: D&D 5e define su tema oscuro con `@scope`, que ganaba a los colores de Sealed Ink. Por eso aparecían textos azul grisáceo, dorados y fondos «denim». Ahora Sealed Ink sustituye los tokens del sistema en la propia ficha: fondos tinta, cabeceras de tarjeta con el rojo del sello, texto hueso, PG en rojo y Dados de Golpe en violeta de EM. La cabecera, la tarjeta lateral, las pestañas verticales, las características y las tiradas de salvación siguen la misma estructura sin bordes redondeados.
- Ficha de PNJ: cabecera compacta, retrato enmarcado con sombra de sello, tarjeta lateral con borde rojo y la misma paleta que la ficha de personaje. Sin el estandarte del sistema, que no encajaba con Sealed Ink.
- Tablas: inventario, rasgos, conjuros y efectos usan la misma tabla tinta, con cabecera roja, filas alternas, número tabular y marca roja al pasar el cursor. Las tablas del módulo, del chat, de diarios y de compendios comparten cabecera fija al desplazarse y alineación numérica. Las tablas de papel (`jjk-ink-table`) conservan su diseño, con sombra de sello y cabecera fija.
- Animaciones y correcciones: la transición de pestaña solo se reproduce al cambiar de pestaña, no en cada actualización de la ficha, y el resumen aparece con animación una sola vez. Al cambiar PG o EM, la barra muestra un breve anillo rojo, hueso o violeta. Todo respeta «Movimiento» y «reducir movimiento». El resumen ya no repite PG, CA, características ni EM, que ya muestran la ficha nativa y la tarjeta JJK; solo deja lo que falta: Dominio y los objetos de almacenamiento (y los controles JJK en PNJ). Bajo 620 px de ancho, la tarjeta lateral se apila sobre el contenido.
- Avisos: las notificaciones Sealed Ink muestran icono y tipo (crítico, energía maldita, estado), una barra con el tiempo restante que se pausa al pasar el cursor o con el foco, y una salida animada. Al hacer clic se abre el historial. El botón «Controles JJK» muestra un contador de no leídos. El panel se cierra con Escape, devuelve el foco y muestra un estado vacío. Los avisos, el botón y el panel siguen el ancho real de la barra lateral de Foundry (abierta o plegada) en lugar de un margen fijo de 325 px que los tapaba o los dejaba flotando.
- Validación: 175 pruebas, sintaxis y ESLint sin avisos. Sin prueba visual dentro de Foundry; conviene revisar las fichas abiertas y plegar la barra lateral.

## 1.90.0 — Auditoría de Sealed Ink 1.89
- Hoja Sealed Ink: corrección en este mismo release; el botón «Carrera» ya estaba disponible (se retiró una clave duplicada en la API).
- Hoja Sealed Ink: los botones del resumen (Controles JJK, Dominio, Votos, Carrera y almacenamiento) usan el actor actual de la ficha; con tokens no vinculados ya no actúan sobre una copia vieja.
- Cursed Inventory, Technique Storage, Insect Storage y Cursed Battery se detectan también por nombre, así que el acceso rápido aparece con copias del mundo, compendios importados u objetos traducidos.
- El resumen de recursos (PG, CA, características y EM) ya no se muestra a quien solo tiene permiso limitado sobre el actor.
- Contraste: las ventanas con Sealed Ink activan el tema oscuro de Foundry y D&D 5e, para que las partes nativas de la hoja no queden con texto claro sobre fondo claro; al desactivar Sealed Ink se restaura el tema original.

## 1.89.0 — Interfaz unificada Sealed Ink
- Sealed Ink es el diseño predeterminado para quienes todavía no han guardado una preferencia. Se amplía a herramientas JJK, chat, ajustes, editores y compendios con controles de animación por cliente.
- Registro independiente de las fichas de personaje y PNJ. Las fichas seleccionables añaden un resumen de recursos y accesos a herramientas JJK según los permisos del actor.
- Acceso desde la ficha a Cursed Inventory, Insect Storage, Technique Storage y Cursed Battery cuando el actor posee el recurso correspondiente.
- Quedan pendientes las plantillas completas de Sealed Ink 2.1–2.8, la minihoja, el reordenamiento de acciones y rasgos, y la automatización del almacenamiento y la transferencia de EM. Validación visual y multijugador en Foundry pendiente.

## 1.88.0 — Cierre de dominio, dotes por técnica/raza/clase y ventanas redimensionables
- Cerrar dominio: el HUD usaba una copia vieja del actor (pasa con tokens no vinculados), así que el botón no cerraba nada. Ahora siempre lee el actor actual, el cierre funciona aunque el HUD tenga un id de apertura viejo, avisa si no se pudo y cierra la ventana.
- Recuadro negro: la animación de oscuridad al abrir el dominio (jb2a.darkness) ahora dura 2,5 s con desvanecido y tiene nombre, así que también se elimina al cerrar el dominio.
- Dotes al subir de nivel y en la creación: agrupadas primero por «Tu técnica», «Tu raza» y «Tu clase», y luego por categoría JJK. El filtro de Sealed Ink respeta ese orden.
- Todas las ventanas JJK (panel, menú, votos, carrera, HUD de dominio, creación, reglas opcionales y diálogos) y la ventana de avances de D&D 5e se pueden redimensionar; el contenido se desplaza en vez de cortarse.
- Sealed Ink, aumento de característica: el contador de puntos ocupa toda la fila en lugar de una casilla de la cuadrícula.

## 1.87.0 — Motores Sealed Ink de creación y combate
- Character Creation Engine: añade una revisión visual, no destructiva, de los avances nativos, atributos, clase, raza, trasfondo, técnica, atributo de EM y mentalidad, con avisos de duplicados o recursos vinculados ausentes.
- La compra de puntos ya no sobrescribe silenciosamente bonificaciones de avances existentes: cuando el personaje ya tiene clase, raza o trasfondo, el creador pide revisar y confirmar los atributos en la hoja nativa.
- Combat Interaction Engine: muestra PG, EM y economía de acciones, permite buscar y filtrar actividades propias y delega su uso una sola vez al flujo nativo de D&D 5e/JJK5e.
- Las reacciones, actividades de dominio, objetivos, disparadores, costes variables y acciones adicionales permanecen bajo sus motores nativos; el panel no duplica tiradas, pagos ni registros de turno.
- Auditoría automatizada: 165 pruebas, sintaxis, ESLint sin advertencias del repositorio, JSON, revisión de técnicas y compendios, y construcción de los 11 packs. No se realizó una prueba de ejecución dentro de Foundry.

## 1.86.0 — Correcciones de automatización y compatibilidad
- Emoción negativa: el jugador ya no se queda bloqueado; su botón envía la petición al GM, que confirma el desencadenante y concede la EM (requiere «Peticiones de jugadores al GM»).
- Intercambio de dados de golpe por EM: el botón del panel se desactiva y explica por qué cuando no hay un descanso corto completado, hay combate o el intercambio espera la conciliación del GM.
- Traducidos los 21 textos de 1.84 que solo existían en inglés y español dentro del código (descanso, conciliación, shikigami a 0 PG, avances, mentalidad, dote adicional); ahora están en los archivos de idioma.
- Sealed Ink: la sección de invocaciones vinculadas solo se redibuja en las hojas afectadas por el cambio, en lugar de en todas las hojas abiertas cada vez que cambia cualquier actor.
- Sealed Ink: cada renderizado se procesa una sola vez (antes, hasta tres veces por los ganchos de la cadena de clases).

## 1.85.0 — Historial de Sealed Ink y correcciones
- Opción para conservar el historial de avisos y su estado de lectura entre sesiones en el mismo navegador, por mundo y usuario. Está desactivada por defecto y vuelve a comprobar los permisos al restaurar los avisos.
- El HUD conserva el filtro de búsqueda y comprueba que el actor y la actividad sigan disponibles antes de iniciar la acción nativa de D&D 5e.
- Los controles de invocaciones vuelven a comprobar la escena, el vínculo y los permisos antes de actuar.
- El despertar de RCT se puede reintentar si faltó conceder la reserva de curación, sin duplicar el avance.
- Sigue pendiente la validación multijugador en Foundry con Midi-QOL y DAE.

## 1.84.0 — Sealed Ink y mejoras de automatización
- Amplía Sealed Ink a progresión, dotes, combate y descansos, editores, compendios y herramientas JJK, con preferencias por categoría y por usuario.
- Añade un centro de avisos y un HUD de combate opcionales. Muestra recursos y estados del actor, abre actividades nativas y presenta cambios con animaciones locales que respetan la preferencia de movimiento reducido.
- Mejora la creación y progresión de personajes con selección de mindset, controles de requisitos y confirmación para dotes.
- Refuerza las comprobaciones de descansos y energía maldita, economía de acciones, invocaciones, Simple Domain, Falling Blossom Emotion, RCT, daño al alma y requisitos de reversión de técnicas.
- Sealed Ink sigue en desarrollo. Quedan pendientes los diseños completos de las hojas y las pruebas de integración en una partida multijugador real de Foundry con Midi-QOL y DAE.

## 1.83.0 — Hoja Sealed Ink (vista preliminar)
- Añade Sealed Ink como opción visual para personajes y PNJ. El diseño nativo de D&D 5e sigue siendo el predeterminado. Cada usuario puede elegir el diseño en los ajustes del módulo y también se puede seleccionar la hoja Sealed Ink desde la configuración del actor.
- Conserva las tiradas, actividades, inventario y permisos de las hojas nativas. Para los dueños del personaje, muestra las invocaciones vinculadas visibles de la escena actual y permite abrir sus fichas.
- Añade ventanas redimensionables y cuatro modos de animación que respetan la preferencia de movimiento reducido.
- Recuperación por emoción negativa requiere confirmación del GM. Buscar un espíritu maldito, Maldito al morir y Percepción del alma de objetos quedan desactivadas en mundos que todavía no hayan elegido un valor.
- La hoja es una vista preliminar sobre el diseño nativo. La validación multijugador en Foundry con Midi-QOL y DAE sigue pendiente.

## 1.82.1 — Auditoría de los motores de dominio y EM
Auditoría del motor de dominios y del motor de transacciones de EM. Puntos débiles: desde dentro del dominio la barrera solo se puede dañar si el atacante encontró su punto débil (Percepción CD 30), como dice el manual; antes el punto débil se guardaba pero no se usaba. Traducidos los textos que seguían en inglés: tarjeta de choque múltiple de dominios, descripciones de Falling Blossom Emotion (ofensiva) y Simple Domain, y nombre del marcador de barrera. La revisión periódica de ventanas de reacción solo recorre las escenas activas o vistas por algún jugador (menos carga en mundos grandes). Limpieza de 27 avisos del lint. Sin errores encontrados en el motor de EM.

## 1.82.0 — Escuela de jujutsu
Nuevo apartado Escuela de jujutsu. Cada personaje puede ser alumno (1.º, 2.º o 3.º año) o profesor de Tokio o Kioto, y el alumno elige a su profesor. La ficha de personaje muestra una etiqueta con el año o el rol (clic para editar). En la pestaña Herramientas del panel aparece el apartado con el profesor del alumno o la lista de alumnos del profesor (clic para abrir su ficha). El GM puede pasar de año al alumno; tras 3.º se gradúa, y con la regla opcional Progresión anual se ofrece también la mejora. Un profesor no puede recomendar a sus propios alumnos para ascender de grado.

## 1.81.0 — Reglas generales, reglas opcionales y avances
Nuevos diarios 15.1 Reglas generales (Rules of Thumb) y 15.2 Reglas opcionales, en inglés y español; faltaban en el compendio. Technique Burnout: terminan las formas y efectos mágicos de la técnica y sus invocaciones quedan inertes (aturdidas; derribadas si volaban) hasta que acaba. Recuperar Burnout: la CD baja 5 por cada minuto transcurrido. Dominio incompleto: las criaturas dentro tiran con desventaja las salvaciones contra la Técnica Innata. Acción de turno completo: la Expansión de Dominio no se puede usar si ya gastaste la acción o la acción adicional en tu turno, y con Midi-QOL marca ambas como usadas. Nueva herramienta de daño por caída según el tamaño. Daño al alma: con 6+ niveles de Soul Awareness y RCT se puede sanar gastando de la reserva. Avances: al alcanzar 1, 4 u 8 el GM recibe una tarjeta para conceder la Comprensión despertada. Espíritus malditos: despiertan la Fisiología maldita en lugar de la RCT. Restricción Celestial no puede tomar dotes que usan energía maldita. Solo un Pacto Celestial por criatura. Requisitos verificables en 10 dotes más. Los 12 shikigami del compendio son inmunes al daño no mágico.

## 1.80.1 — Tablas y pestañas Sealed Ink
Ventana Carrera del hechicero en Sealed Ink: pestañas Grado/Misiones/Reputación como botones (contador de misiones activas, flechas, Inicio/Fin, foco conservado). Reputación como tabla con encabezados, valor, barra −5…+5 y botones −/+ que se desactivan en los límites. Las misiones con diario se abren con clic o Enter. Pestañas del panel accesibles y navegables con flechas. Tablas de diarios de reglas, descripciones de objetos y tablas de tirada del módulo en tinta sobre papel (cabecera negra con línea roja, filas alternas, resaltado al pasar el ratón, columna de tirada en rojo); solo afecta a documentos del módulo. Diagnóstico de integración JJK traducido y presentado como tabla Sealed Ink; botones y avisos del marcador de barrera traducidos.

## 1.80.0 — Engine hardening: recuperación de CE, diagnóstico y antidominio
- Identidad de transacción por actor, objeto y actividad; autorización de inicio persistente, confirmación idempotente y recuperación periódica de reservas.
- Reembolso automático limitado a reservas expiradas que nunca recibieron autorización de ejecución; operaciones inciertas quedan en revisión del GM. Asociación de tarjetas Midi-QOL para auditoría, no para repetir flujos.
- JJK Integration Diagnostics: dependencias, versiones, adaptadores, autoridad de expiración y resolución explícita de transacciones pendientes.
- Marcador de barrera seleccionable experimental, creación desde HUD, ataque mediante el sistema de barreras de JJK5e, sincronización de PG y limpieza al cerrar el dominio.
- Simple Domain: PG independientes, absorción y daño sobrante, invalidación al mover el token y protección compartida en perfiles de dominio compatibles; compendio migrado.
- Falling Blossom Emotion: acción defensiva por 5 CE y preparación ofensiva por 4 CE, de un solo uso.
- Domain Amplification: función de comparación de refinamiento frente a Maximum Output.
- Validación: 117/117 pruebas superadas (GitHub Actions 45459063536 y 45459137995); sintaxis, ESLint, revisiones, JSON, auditorías y construcción de compendios. 939 objetos, 1557 actividades, 78 aperturas de dominio.
- Limitaciones: motor transaccional desactivado por defecto; marcador de barrera experimental y no equivalente a pared física ni daño nativo Midi-QOL. Reanudación de actividades, absorción de ataques ordinarios mediante Midi-QOL, contraataque completo de Falling Blossom, neutralización automática de Domain Amplification y aceptación real multicliente pendientes. Consultar docs/design/engine-hardening-roadmap.md.

## 1.76.1 — Auditoría 1.74–1.76
Auditoría de las versiones 1.74.0–1.76.0. Se tradujeron al español los textos que estaban en inglés: aviso de Quick Recovery, aviso de reservas de EM antes de descansar, descripciones de Falling Blossom Emotion, Hollow Wicker Basket y Domain Amplification, opciones del editor de perfil de dominio y estados de respuesta a la reacción. Los 13 diálogos nuevos ahora usan el estilo Sealed Ink. El HUD de dominio y los diálogos de ataque a barrera y perfil personalizado tienen estilos propios. La ventana de reacción de choque de dominios usa la hora del servidor, así que el desfase del reloj de un jugador ya no la cierra antes de tiempo. El jugador que abre un dominio vuelve a ver el HUD automáticamente.

## 1.76.0 — Cursed Energy Transaction Engine (experimental) y compatibilidad Midi-QOL / DAE
- Corrige restricciones de actividades de dominio, apertura repetida, limpieza de reacciones, expiración entre escenas y revalidación espacial.
- Unifica cálculo y pago de CE, validación de escalado y Reduced Output, descuentos de un solo uso, CE fraccionario, ajustes exactos del GM y recuperación.
- Corrige Quick Recovery: reserva propia del Strategist y recuperación mediante consumo nativo verificado.
- Motor transaccional experimental (desactivado por defecto): autoridad del GM activo, reserva persistente, permisos, identificador por operación y resolución manual de transacciones inciertas.
- Adaptador de consumo mediante libWrapper y comprobaciones del flujo Midi-QOL para ataque, daño, salvaciones, utilidad, teleportación y aplicación de efectos; no reutiliza el pago de otra actividad.
- Evita repetir determinadas comprobaciones de Black Flash y acciones posteriores; conserva objetivos aliados de curación.
- DAE V14/Times Up administran expiración cuando corresponda; JJK5e conserva limpieza de ciclo de vida y excluye efectos suprimidos o expirados.
- Diagnóstico de adaptadores, dependencias y transacciones; documentación técnica en docs/design/ce-transaction-engine.md.
- Validación: 110/110 pruebas superadas (GitHub Actions 45455954596), sintaxis, ESLint, revisiones, JSON, auditoría de compendios y construcción de packs. Inventario CE: 939 objetos, 1556 actividades y 78 aperturas de dominio.
- Limitaciones: el modo experimental requiere libWrapper funcional y pruebas reales multicliente con Foundry, Midi-QOL y DAE antes de activarse en producción. Persistencia de flujos tras reconexión, actividades enlazadas, concentración, invocaciones y duraciones especiales pendientes de validación integral. No certifica todos los costes semánticos ni la automatización individual de cada dominio.

## 1.75.0 — Advanced Domain Engine (ampliación incremental)
- Autoridad del GM activo para el ciclo de vida de dominios, regiones, cambios de barrera y respuestas; validación de permisos y cola secuencial.
- Geometría por escena, token y nivel; ataques a barreras con alcance, CA, tirada de daño, lado interior/exterior y deduplicación.
- Ventanas de reacción persistentes por expansión, reclamación exclusiva, resolución agrupada y caducidad.
- Protección por objetivo frente a golpes garantizados: Hollow Wicker Basket selectivo, Falling Blossom Emotion defensivo, Celestial Body y Domain Amplification.
- Domain Amplification: activación, CE, desactivación, reanudación y bloqueo del uso de técnica innata.
- HUD ampliado con estado, duración, participantes visibles, respuestas y actividades del objeto de dominio activo.
- Editor homebrew del GM: formulario, importación/exportación JSON validada, salvación, daño, condiciones, ejecución manual sobre objetivos elegibles y limpieza.
- Inventario estático de 77 entradas de dominio para QA individual.
- 87 pruebas automatizadas superadas en GitHub Actions (run 45451017664, código de esta ampliación).
- Límites: todavía faltan absorción compartida completa de Simple Domain, ofensiva de Falling Blossom, interacciones de Maximum Output, integración de ataques contra barreras con actividades Midi-QOL, ejecución automática individual en iniciativa 20 y pruebas reales de Foundry multijugador. La caducidad de 120 segundos/cambio de turno es una política provisional. No es una certificación de automatización total.

## 1.74.0 — Advanced Domain Engine (fase inicial)
- Sure-hit: exige coordenadas válidas y que el objetivo pertenezca a la escena del dominio.
- Detección de choques según la escena real de la expansión, incluidos actores sintéticos de tokens.
- Identificador por expansión: las reacciones del chat y los avisos se revalidan; se evita la duplicación local y las reacciones asociadas a expansiones anteriores.
- Las decisiones de PNJ se envían solo al GM activo.
- Barrera equilibrada: exige pagar CE antes de activarla y no cobra de nuevo al seleccionar el mismo modo.
- El avance de los choques queda limitado al combate correspondiente y no se repite al actualizar o retroceder una ronda.
- Seis nuevas pruebas de regresión (78 en total en la validación del código de la rama).
- Fase inicial: faltan la autoridad distribuida, el HUD avanzado, las barreras atacables y las interacciones específicas de técnicas antidominio. La validación automatizada no sustituye las pruebas multijugador reales de Foundry.

## 1.73.1 — Revisión de textos de reglas (EN/ES)
- Las 30 reglas opcionales están reescritas en inglés y en español siguiendo el texto del manual. Se añadieron condiciones que faltaban:
  - Recibir el golpe: alcance de movimiento.
  - Choque: el excedente lo recibe el atacante; daño psíquico solo con un rasgo psíquico.
  - Sin técnica: el reparto exacto por nivel.
  - Ventaja acumulada: pruebas de habilidad y la acción Ayudar.
  - Evasión de la ejecución: la criatura debe conocer la Espada del Verdugo.
  - Percepción del alma de objetos: cómo se sube de nivel.
- Mismo vocabulario que el resto del módulo en español: Cortina (no «Velo»), Technique Burnout, Reduced Output, Soul Awareness, Espíritu maldito (vengativo), Creatividad técnica, distancias en pies.
- Nombres de técnicas como en los compendios: Rot, Blood Manipulation, Infinity, Lapse Blue, Reversal Red, Hollow Purple.
- Comprensión de Juggernaut: se quitó «en lugar de 5», que no está en el manual. Maestro de la energía positiva: traducción más fiel.

## 1.73.0 — Choque de dominios como reacción
- Cuando alguien expande su dominio, cada criatura de la escena que tenga Expansión de Dominio y pueda responder recibe la oferta de **expandir el suyo como reacción** e iniciar un choque de dominios, según la regla *Domain Clashes* del manual.
  - Se avisa a los jugadores dueños del personaje. Para los PNJ se avisa al GM.
  - El aviso llega como ventana emergente y también como tarjeta privada en el chat con el botón *Expandir dominio (reacción)*.
- El panel JJK (pestaña Combate) muestra el mismo botón mientras haya un dominio rival abierto en la escena.
- No se ofrece la reacción si el personaje:
  - ya tiene un dominio abierto;
  - está en burnout;
  - no tiene EM suficiente;
  - ya gastó su reacción (si usas Midi-QOL);
  - tiene un dominio letal y el rival es no letal (regla de dominios no letales).
- Al reaccionar se usa la actividad de dominio del personaje: se aplican como siempre el costo de EM, el burnout y el choque por refinamiento. Con Midi-QOL se marca la reacción como usada.
- 1 prueba nueva (72 en total).

## 1.72.1 — Reglas opcionales: desplazamiento
- La ventana de reglas opcionales ahora tiene barra de desplazamiento: la lista de 30 reglas se puede recorrer con la rueda o la barra, y *Guardar* queda siempre visible abajo.

## 1.72.0 — Dotes al subir de nivel y automatización completa con Midi
- **Dotes al subir de nivel**: elegir una dote JJK en la lista de la mejora de característica ya funciona. Antes, al elegirla el formulario del sistema se volvía a dibujar y la lista volvía a «—» antes de pulsar *Tomar dote*. Ahora la dote se toma al elegirla, se comprueban sus requisitos y sale un aviso de confirmación.
- **Automatización completa con Midi (JJK)**: nuevo botón en la pestaña GM del panel, en la ventana de reglas opcionales y en el menú JJK. Configura Midi-QOL para que al usar una técnica se tire el ataque, se compruebe si impacta, se tire el daño al impactar, se tiren las salvaciones de los objetivos (también las de los jugadores) y se apliquen daño y efectos. Antes de cambiar nada muestra la lista de cambios y guarda los valores anteriores; *Deshacer automatización de Midi* los restaura. Solo cambia opciones que existan en tu versión de Midi y que sean del mismo tipo.
- 1 prueba nueva (71 en total).

## 1.71.0 — Pestañas, ficha de creación, compra de puntos y hoja de personaje
- **Pestañas del panel JJK y de Carrera**: vuelven a funcionar. Foundry tiene su propia acción `tab`, que pisaba la del módulo.
- **Ficha de creación de personaje** (botón *Crear personaje* en la hoja, menú JJK o **Alt+W**): una sola ventana con todos los pasos y su estado, en el orden que quieras: características (compra de puntos), clase, técnica innata, característica de EM, raza, trasfondo, dote adicional y barra JJK. Indica el progreso y el siguiente paso.
- **Compra de puntos** (**Alt+P**): botones −/+, columna de modificador, contador grande de puntos libres y botón Reiniciar. Si te pasas del presupuesto, *Aplicar* se desactiva y se explica por qué.
- **Elegir dotes**: en las reglas modernas de dnd5e ya no se oculta el selector propio del sistema (mejora de característica o dote). El selector de dotes JJK muestra solo las que cumples, agrupadas por categoría.
- **Hoja de personaje**: nueva tarjeta JJK con estilo Sealed Ink: EM con barra y −/+, grado, votos, avances, Salida reducida y Burnout, y accesos a Crear personaje, Compra de puntos, Técnica, Subir nivel, Descanso de EM y Barra JJK.
- **Atajos nuevos**: Alt+P (compra de puntos), Alt+W (ficha de creación), Alt+E (subir de nivel) y Alt+O (reglas opcionales, GM).

## 1.70.0 — Claves de efecto al día y más dotes automatizadas
- Claves de efecto: en dnd5e 6.x, los efectos nuevos o editados se guardan con las claves actuales del sistema (velocidades, sentidos, bonos de tiradas, bonos de característica y habilidad). Para traducirlas se usa la propia tabla de compatibilidad de dnd5e. En dnd5e 5.3 no cambia nada, así que sigue siendo compatible.
- 6 dotes manuales pasan a automatizadas o parciales:
  - *Judicial Amputation* tira en la tabla de extremidades para el objetivo.
  - *Blackened Blood* aplica +1 de agotamiento.
  - *Subtle Constructs* tiene prueba de Juego de manos y ventaja en el primer uso.
  - *Cursed Tactician* y *Flash Regress* gastan EM escalable.
  - *Spatial Skirmishing* tiene un ataque desarmado con modificador de EM.
- 1 prueba nueva (70 en total).

## 1.69.1 — Corrección de 21 errores de la auditoría
- Six Eyes (Dormida / Despertando): *Perfect CE Manipulation* vuelve a aplicar el descuento de CE ÷10.
- Percepción del alma y Daño al alma ya no se pisan: cada una tiene su propio efecto. Los efectos que ya tenías se separan solos.
- Cancelar *Fijar CE* o *Dinero* ya no deja el valor en 0.
- Reglas opcionales:
  - Recibir el golpe, Choque y Salvación crítica se usan una sola vez, en el cliente que aplica el daño.
  - Las salvaciones de concentración y de muerte ya no cuentan como Salvación crítica.
  - Mejora con dote solo da dote por las mejoras de característica de clase.
- Invocaciones: una petición de jugador ya no puede darle la propiedad de un personaje ni de un actor ajeno. El GM ve qué criatura se pide.
- Choque de dominios contra un PNJ: ahora lo resuelve el GM, así que funciona también cuando el dominio lo abre un jugador.
- Totalidad: también detecta y bloquea los shikigami invocados con la actividad de dnd5e.
- Black Flash: el ×3 se aplica también cuando el crítico se elige en el diálogo de daño (igual con Críticos contundentes), y ya no se pisa con Agotamiento de salida.
- Disparo dirigido:
  - ya no se gasta si se cancela el ataque;
  - solo afecta a los objetivos elegidos;
  - funciona sin Midi.
- Pruebas duras: al quitarlas ya no quedan PG de más.
- Texto de votos y del creador de técnicas: ahora se escapa (sin HTML inyectado). El creador de técnicas respeta un costo 0 de dominio.
- Animaciones y escrituras ya no se repiten en cada cliente.
- 5 pruebas nuevas (69 en total).

## 1.69.0 — Auditoría: traducción, automatización y aspecto
- 17 avisos y diálogos que salían siempre en inglés ahora están traducidos (votos, clon, intercambio de tokens, dados de golpe, Salida máxima, petición al GM, cambio de técnica).
- 15 dotes que no tenían nada automatizado ahora lo están, total o parcialmente: Observer, Cutting Edge, Dull Pain, Long Lasting Medicine, Spiderweb, Perfect Ritual, Maximum: Sakuga, Slasher, Crusher, Tool Versatility, Blessing of Resilience, Resilient, Reverse Cursed Technique Output, Flow Technique y Boogie Down.
- Otras 24 dotes y rasgos que dependen del juicio del GM quedan marcados como *manual*, con instrucciones.
- La hoja de cada objeto JJK muestra si está automatizado, en parte o es manual. Al usar un rasgo parcial o manual llega al usuario un recordatorio privado de lo que debe aplicar a mano.
- Ventana de reglas opcionales: el control queda a la derecha de cada regla y el desplegable ya no se sale.
- Percepción del alma de objetos usa ahora la misma maquetación que Percepción del alma.

## 1.68.1 — Revisión de las reglas opcionales
- Previsualizar el daño (bandeja de daño del chat o tarjeta de Midi) ya no gasta Recibir el golpe, Choque ni Salvación crítica. Ahora se gastan solo cuando el daño se aplica de verdad, y el aviso sale una vez.
- Salvaciones críticas: las salvaciones de concentración ya no cuentan. El 1 o el 20 natural también funciona cuando el GM aplica el daño desde otro cliente.
- Ventaja acumulada: ahora suma también las fuentes de JJK cuando hay Midi-QOL, y no da bonificador si el ataque además tiene desventaja.
- Flanquear: si Midi-QOL ya tiene su propio Flanquear activo, el de JJK no se aplica (para que no cuente dos veces), y se avisa al guardar.
- Despertar de la TMI: el jugador solo tira cuando el GM lo permite (tarjeta de casi muerte → *Permitir la tirada d100*). El GM puede tirar u otorgarla siempre. Los botones no aparecen para Restricción Celestial.
- Sin técnica / Mejora con dote: elegir una dote ya no reabre la pregunta de subida de nivel.
- Maldito al morir: solo las dotes cuentan para los Puntos Profanos (no los rasgos de clase) y se quitan los rasgos que daba la raza anterior.
- Menos sangre: funciona aunque la actividad no tenga actor directo.

## 1.68.0 — Reglas opcionales del manual, despertar de la TMI y comprensiones de clase
- **Reglas opcionales**: nueva ventana *Reglas opcionales* (Ajustes del módulo, menú JJK o pestaña GM). Las 30 reglas del manual están desactivadas por defecto y se activan una a una. Las activas se automatizan: Alternativa a la Totalidad, Menos sangre, Conversión de sangre, Precisión de la Bestia Mítica, Ventaja acumulada, Críticos contundentes, Salvaciones críticas, Disparo dirigido, Luchar por tu vida, Recibir el golpe, Choque, Flanquear, Sin técnica, Habilidades repetidas, Mejora con dote, Barrera pura, Evasión de la ejecución, Pruebas de alma, Agotamiento de salida, Afinidad aumentada, Dependencia de los Seis Ojos, PG aumentados, Pruebas duras, Acciones adicionales (Distraer, Romper objeto, Golpe de gracia, Carga), Formas de ganar dinero, Progresión anual, Encontrar un espíritu maldito, Maldito al morir y Percepción del alma de objetos.
- **Despertar de la TMI**: si la tirada d100 saca 90 o más, se añaden los rasgos de Técnica Maldita Inversa y +1 avance. Cuando un personaje pasa de PG máximos a 0 de un golpe, o saca un 20 natural tras dos salvaciones de muerte falladas, el GM recibe una tarjeta para otorgarla o pedir la tirada. Nuevos botones *Tirar por la TMI* y *Otorgar TMI*.
- **Comprensiones específicas de clase**: 6 rasgos nuevos, uno por clase, automatizados. Requieren 2 avances y solo se puede tener una. Cada clase los muestra en su descripción.
- Totalidad: un shikigami muerto ya no se puede volver a invocar. Con la regla alternativa vuelve tras un descanso largo.
- 15 pruebas nuevas (64 en total).

## 1.67.0 — Tema visual Sealed Ink (estilo Jujutsu Kaisen)
- Nuevo tema *Sealed Ink* inspirado en la serie: tinta sumi, papel de talismán, un único rojo de sello y energía maldita en violeta; dorado solo para el GM. El marco de las ventanas de Foundry no se toca: solo cambia el contenido.
- Cabecera con sello 呪 y nombre en tipografía condensada (Big Shoulders, OFL, incluida en el módulo); marca de agua 呪 muy tenue.
- Pestañas como tiras de talismán: la activa es papel con banda roja; la del GM, dorada.
- Medidor de CE con número grande y barra con marcas cada 10 %; se vuelve roja con 25 % o menos.
- Estados como etiquetas de papel con banda de color (rojo peligro, dorado Zone/Black Flash, violeta energía).
- Extremidades con banda lateral naranja (rota) o roja tachada (perdida); botones OK/Rota/Perdida como control segmentado.
- El panel se adapta al ancho de la ventana (pestañas y gasto rápido compactos en ventanas estrechas).
- Guía de diseño en `docs/design/`.

## 1.66.0 — Rediseño visual de la interfaz
- Nuevo tema visual *cursed ink* para el panel JJK, el menú, los votos, la carrera, el HUD de dominio, el creador de técnicas y la ayuda de atajos: fondo oscuro, energía maldita en violeta, rojo para lo peligroso y dorado para el GM y la Zone.
- Medidor de CE grande: valor, máximo y porcentaje; se pone rojo con 25 % o menos.
- Pestañas como control segmentado; botones con estados de foco, pulsado y desactivado consistentes.
- Estados con color según su tipo: Burnout y daño al alma en rojo; Zone y Black Flash en dorado; extremidades rotas en naranja y perdidas en rojo (también en la vista del jugador).
- Pestaña GM reordenada: valores, breakthroughs con contador y efectos a terminar.
- Textos de botones más cortos (Gastar / Recuperar).

## 1.65.0 — Vista de jugador y vista de GM
- **Panel según el rol**: el jugador ve su personaje y lo que puede usar; los ajustes manuales (terminar Burnout, Zone o Black Flash, subir o bajar Reduced Output y Soul Awareness, marcar extremidades, aplicar o quitar daño al alma) quedan solo para el GM. Etiqueta *Jugador* o *GM* en la cabecera.
- **Pestaña GM** (solo la ve el GM): fijar CE, refinamiento de dominio, breakthroughs, daño al alma, terminar efectos, cerrar dominio y actualizar la automatización de todos los actores. Atajo 5.
- Las acciones del GM se rechazan aunque un jugador intente llamarlas.
- **Mensajes de CE privados** (ajuste de mundo, activo por defecto): las líneas de CE gastado o recuperado solo las ven los dueños del personaje y el GM.
- **HUD de dominio ajeno**: un jugador que mira el dominio de otro solo ve el porcentaje de la barrera, sin PG, CA ni refinamiento exactos. Editar el refinamiento es solo del GM.
- Votos y carrera solo se abren para personajes propios.

## 1.64.0 — Panel JJK más rápido, con pestañas y atajos
- **Panel JJK rediseñado** en 4 pestañas: Combate, Cuerpo, Invocaciones y Herramientas. La pestaña Combate muestra un contador de estados activos (dominio, Burnout, Zone, Black Flash, daño al alma, Reduced Output).
- **Gasto rápido de CE**: −5, −1, +1 y +5, más un campo de cantidad con Gastar y Recuperar directos, sin ventana emergente. La barra se pone roja con 25 % o menos.
- **Atajos dentro del panel**: − y + (1 CE), Shift + − y + (5 CE), M Maximum Output, R descanso corto, N emoción negativa, L extremidad, 1–4 pestañas y ? ayuda.
- **Atajos globales nuevos**: Alt+R descanso corto, Alt+X Maximum Output, Alt+N emoción negativa, Alt+L extremidad, Alt+I creador de técnicas, Alt+U actualizar automatización y Alt+/ ayuda. Todos se pueden cambiar en *Configurar controles*.
- Todos los botones tienen descripción emergente con su atajo. El panel ignora clics repetidos mientras una acción está en curso, para evitar gastos dobles.
- Los errores ahora se muestran con un mensaje claro de qué acción falló.
- Corregido: invocar o descartar sin una escena abierta daba error; ahora avisa. También se corrigieron la tirada de extremidad de respaldo y los textos en inglés del HUD de dominio.
- Pruebas nuevas: cada botón del panel, del menú, de los votos, de la carrera y del HUD de dominio, y cada atajo, se ejecutan en la CI (48 pruebas).

## 1.63.0 — Soul Damage, creador de técnicas, tablas y efectos pasivos
- **Soul Damage**: reduce los PG máximos (no lo cura RCT ni la regeneración). Automático con Midi-QOL para Transfiguration, Soul Split Katana, Maximum: Instrumentalization, Heat Dissociation, Soulfire y Maximum: Soul Punch; termina en descanso largo salvo que la fuente diga lo contrario. Botón de GM en el panel y tarjeta para el GM cuando el objetivo no es del jugador.
- **Creador de técnicas propias** (macro *JJK: Technique Builder* y botón en el panel), según las pautas del manual: nivel 1 Lapse, 3 Lapse/Extension, 6 Extension, 11 Maximum, 18 Domain Expansion (opción de dominio a nivel 3). Crea los objetos en la carpeta *JJK: Custom Techniques* y se eligen como cualquier técnica.
- **Tablas nuevas**: Finding a Cursed Spirit, Mission Rewards, Employment Pay, Cursed Tool Sale Value, Average Cursed Energy y Cursed Upon Death.
- **Efectos pasivos**: Evasion, Resistant, Celestial Body (inmune al sure-hit), Sorcerous Restoration, Superhuman Might; razas: Skills, Warrior Training, Savage Attacks, Refined Study, Life Experience, Tool Proficiency, Tailored Appearance; feats: Curse Resistance, Cursed Armor, Multiple Eyes, Focused Attacks, Flight, Alternate Movement, Size Increase, Powerful Build, Survivor, Bottomless/Unending/Immense Cursed Energy, Blessed by Black Sparks, Pact Maker; Chosen by the Sparks (todo crítico es Black Flash).
- **Herramientas malditas**: Prayer Beads (Amplify Technique), Clockwork Amulet, Cursed Tattoo (CA por grado), Crystal Bracelet (3 usos). Nuevos objetos separados: Mind Sharpener Ring y Cursed Shot Ammunition (estaban dentro de otras descripciones).
- 7 pruebas nuevas (45 en total).

## 1.62.0 — Multiclase V.6
- Requisitos de multiclase: 13 en la característica de la clase actual y de la nueva (Warrior FUE, Scout DES, Juggernaut CON, Strategist INT, Support Specialist SAB, Shikigami User CAR). Aviso al añadir la clase; con *prerrequisitos estrictos* se bloquea para jugadores.
- Heavenly Restriction (Pure Body) no puede hacer multiclase.
- Cursed Energy: una sola reserva, la de la clase de mayor nivel, escalada con el nivel total del personaje (antes cada clase añadía su propia reserva con su propio nivel).
- Innate Technique, Cursed Strike, Cursesight, Unarmored Defense y Extra Attack no se duplican al subir en otra clase.
- 2 pruebas de ejecución nuevas (39 en total).

## 1.61.0 — Reglas del manual: Awakened Understanding, Cursed Physiology, dominios
- Awakened Understanding: Skilled añade Cursed Strike 1d8 y Cursed Reinforcement como PG temporales; Advanced: Reinforcement hasta mod CE + competencia como acción, acción adicional o reacción; Mastered: Cursed Strike 2d8 por CE y +CE al ataque.
- Efficiency (Advanced −1, Mastered −2): el coste base de las técnicas innatas baja automáticamente (mínimo 1).
- Cursed Physiology: Darkvision (60 ft, 120 ft a nivel 8), Increased Speed (+5/+10 ft), Ability Improvement, Horrifying Form, Ambush Predator y Curse Weapon (1d6/1d8/1d10) automatizados.
- Cursed Energy Affinity cura 5 PG por CE. Nuevo feat opcional Increased Affinity (10 PG por CE, acción adicional o reacción).
- Incomplete Domain: abre un dominio de 100 ft sin barrera ni sure-hit, con ventaja en ataques de técnica; Burnout de 5 rondas.
- Barrierless Domain (refinamiento 1000 + breakthrough): sin barrera ni límite de tiempo, 655 ft; recibir 1/3 de los PG máximos de un golpe pide salvación de CON (CD 15 + la mitad del daño).
- Burnout Recovery (RCT + refinamiento 750): botón en el panel; 4 CE y salvación de CON CD 5 (+5 por éxito, se reinicia en descanso largo); al fallar 8d6 psíquico.
- 4 pruebas de ejecución nuevas (37 en total).

## 1.60.0 — Pruebas de ejecución de reglas y dominios
- Nuevo banco de pruebas: `tests/harness/foundry-mock.mjs` ejecuta `scripts/jjk5e.js` sobre un Foundry simulado en memoria; `tests/runtime.test.mjs` (20 pruebas) cubre Black Flash, The Zone, dominios, choques, barrera, CE, RCT, Maximum/Reduced Output, descanso corto y bloqueos de uso. Corre en la CI.
- The Zone: +1 al rango de crítico sobre el rango propio del personaje (Improved Critical 19 → 18), antes se fijaba en 19 sin importar el rango previo.
- Anti-Domain Clash: un dominio no letal se destruye al instante contra un dominio con más refinamiento (y viceversa).

## 1.59.0 — Actualizador de automatización e infraestructura
Mejoras tomadas de módulos de referencia (Cauldron of Plentiful Resources, Gambit's Premades, Automated Conditions 5e):
- **Actualizador de automatización**: los objetos JJK que ya están en los personajes se pueden actualizar a la versión del compendio. Botón ⟳ en el panel JJK, menú *Actualizar automatización* en los ajustes y aviso al GM tras cada actualización del módulo. Conserva usos gastados, cantidad, equipado, elecciones de avance, shikigami personales y la habilidad de CE.
- Cada objeto del compendio lleva `flags.jjk5e.rev` (hash de su automatización); `tools/stamp-rev.py` lo genera y la CI lo verifica.
- Peticiones de jugador al GM con `CONFIG.queries` (Foundry 13+): el jugador recibe la respuesta y un aviso si el GM la rechaza. El socket queda como respaldo.
- API: `updateAutomation(actor)`, `updateAllAutomation()`, `outdatedItems(actor)`.
- Desarrollo: `hotReload` para estilos e idiomas, `eslint.config.mjs` en el repo y lint en la CI.

## 1.58.0 — Revisión de feats
- Auditados los 317 feats del manual contra su automatización; corregidos 49.
- Variantes de activación que faltaban: Hollow Wicker Basket (acción/reacción), Simple Domain (acción), Supernova (acción), Curse Restoration (acción/reacción), Minimum: Uzumaki (acción), Incarnation, Perfect Sphere (mover/embestir).
- Simple Domain: los PG de la barrera se aplican como PG temporales (prof × 2 × mod CE).
- Curaciones por CE: Curse Restoration y Soul Alteration (5 PG por CE), Healer (1d6 + 4), Chef (+1d8).
- Daño por nivel: Additional Formulae, Drill Claws, Adorable Poison Jar, Destructive Gaze, Chainsaw Dismantle.
- Hydrokinesis: ataque de CE 2d10 frío + 2d6 perforante; al impactar, salvación de CON o derribado y daño otra vez.
- Hands of Madness: ataques de Mano Derecha (1d12 psíquico) y Mano Izquierda (1d6 + miedo).
- Maximum: Clock Hand: invocación, ataque 1d10, Hour Hand +3d8 y Minute Hand (congelado).
- Nuevas reacciones con efecto: Blood Crystallization (+5 CA y resistencias), Gradient, Celestial Raiment, Destined One.
- Refined Domain: efectos por beneficio; Cost Reduction reduce a la mitad el coste de técnicas con el dominio abierto.
- Free Spirit: 1/día recupera CE igual a tu nivel. Repelling Forces: máximo 3 CE.
- Notas de automatización en feats puramente descriptivos.

## 1.57.0 — Reglas de refinamiento de dominio
- Revisadas las reglas de *Intricacies of Sorcery* frente al código: Black Flash, The Zone, RCT, recuperación de CE, Maximum/Reduced Output, Binding Vows, Limb Damage, Soul Awareness y choques de dominio.
- Domain Refinement 500/1000: el dominio dura 2/3 minutos (antes siempre 1).
- Refinement 700: coste −mod CE y Technique Burnout da 1 nivel de agotamiento (antes 2). Refinement 1000: coste −bono de competencia.
- Refinement 800 (Durable Barrier): el refinamiento cuenta doble en los PG de la barrera.
- RCT (Healing Pool): nueva actividad de reacción al recibir daño (1/ronda).

## 1.56.0 — Armas del manual
- Revisadas las 43 armas de la tabla del manual: todas presentes con daño, tipo, precio y propiedades correctos.
- Spear: ahora arrojadiza (20/60) además de alcance.
- Claws of Calamity: daño base 1d12 contundente, cortante o perforante (antes 1d6 + actividad aparte).
- Weighted Chain, Chain of 1000 Miles y Chains of Heaven: al impactar aplican Restrained (libera CD 14 FUE).
- Lance: desventaja automática contra objetivos a 5 ft o menos.
- Rifle, Handgun y Revolver: munición de recarga (30/15/6) como usos del arma y acción Reload.
- Defensive (Tonfa, War Fan, Gauntlets): solo un arma equipada da +1 CA.
- Festering Life Sword: la salvación de CON se lanza sola al impactar (Midi-QOL).
- Armas con propiedad Fist marcadas (flags.jjk5e.fist).
- Nuevo objeto Energy Tag (Explorer's Pack): romperlo devuelve 3 CE.
- Corregido aviso de lint de Token Magic FX.

## 1.55.0 — Reversals
- Verificados los 78 reversals de *CT Reversals*: todos presentes en el compendio de técnicas, con texto completo y automatización.
- Entropy (Reversal) de Vairocana ahora requiere nivel 6 para añadirse automáticamente.

## 1.54.1 — Compatibilidad con Foundry 14.368
- **Foundry 14.368**: el módulo ahora se puede activar desde 14.368 (antes exigía 14.369).
- En 14.368 hay que usar **dnd5e 5.3.x + Midi-QOL 14.0.20 + DAE 14.0.22** (las versiones del navegador de paquetes): todas las versiones de Midi para dnd5e 6.0.6+ piden Foundry 14.369, y dnd5e 6.0.0–6.0.5 eran pre-lanzamientos.
- Requisitos del manifiesto: dnd5e ≥ 5.3.0 (verificado 6.1.1), Midi-QOL ≥ 14.0.19 (verificado 14.7.1), DAE ≥ 14.0.19 (verificado 14.6.10). Se quitaron los enlaces de manifiesto forzados a la rama dnd6, que en 14.368 instalaban una versión incompatible.
- Comprobado contra el código de dnd5e 5.3.3: todos los hooks y campos que usa el módulo existen (preActivityConsumption, postUseActivity, preUseActivity, rollAttack, preCalculateDamage, advancementManagerComplete, restCompleted, ajuste allowSummoning, CA mínima, umbrales de crítico). Las claves `flags.midi-qol.*` de los compendios son las nativas de Midi 14.0.
- README con la tabla Foundry / dnd5e / Midi / DAE.
- Sin probar en Foundry real.

## 1.54.0 — Revisión técnica por técnica contra el manual
Revisé las 81 técnicas rasgo por rasgo contra el manual (salvaciones, tipos de daño, condiciones, áreas, alcances, acción/acción adicional/reacción, ataques, CE y dados). Corregido:
- **Antigravity**: faltaba Disorienting Gravity (CON: desventaja en ataques, sin concentración) y Nauseating Gravity (aturdido hasta el final de su siguiente turno).
- **Blood Manipulation**: Crimson Rain con Convergence derriba.
- **Comedian**: Powerful Punchline ahora tiene sus tres formas (esfera de 30 pies a 80, línea de 60, cono de 30); Comedic Foil tenía la salvación de EM sin automatizar (aura por turno).
- **Cursed Speech**: cono de 35 pies (+3 CE) a 11.º.
- **Esoteric Art**: Impasto Canvas solo tenía una trampa; ahora Pit (2d6 + derribo), Spike (2d10 perforante + derribo), Snare (apresado con escape) y Boulder (línea de 30, 4d10 + derribo).
- **Faceless God**: salvación de SAB para reducir la corrupción sin línea de visión.
- **G Warstaff**: la previsión también como reacción.
- **Idle Transfiguration**: Wings costaba 2 CE y daba vuelo = andar; el manual dice 4 CE y 60 pies. Añadidas Horse Hooves, Spiked Skin (reacción, 4× comp. perforante) y Size Change (agrandar/reducir).
- **Paralyzing Gaze**: mantener es acción adicional.
- **Straw Doll**: Hair Pin detona también por reacción.
- **Technique Extermination**: el ataque de 6 CE de Jacob’s Ladder no hace daño, destruye objetos/barreras a 30 pies; añadida la versión con Maximum Output (círculo de 30).
- **Ten Shadows**: Divine Dogs aparecen a 10 pies (no 30); el dominio permite cambiar de sitio con un clon de sombra por reacción.
- **Tool Manipulation**: reacción para dar ventaja con tu herramienta imbuida.
- **Vengeful Spirit**: tirada de Persuasión CD 20 para calmar al espíritu.
- Herramienta: elimina referencias de efecto duplicadas.
- Sin probar en Foundry real.

## 1.53.1 — Compatibilidad con los módulos que usa JJK 5e
- **Midi-QOL / DAE**: el navegador de paquetes de Foundry solo ofrece midi 14.0.x y DAE 14.0.x, que **no funcionan con dnd5e 6**. El manifiesto ahora enlaza las versiones para dnd5e 6 (`latest-dnd6`), y el README explica cuál usar: dnd5e 6.1 → Midi 14.7.0 + DAE 14.6.10; dnd5e 6.0 → Midi 14.6.x. Mínimos: Midi 14.6.5, DAE 14.6.4.
- **Foundry/dnd5e**: mínimo real Foundry 14.369 y dnd5e 6.0.6 (lo que exige Midi para dnd5e 6); antes decía Foundry 13 y dnd5e 5.3, que no pueden cargar las dependencias obligatorias.
- **Midi 14.7 (tokens como TokenDocument)**: la ventaja de Twice the Fun ya no depende de `MidiQOL.computeDistance` (mide con la cuadrícula si no existe) y las animaciones convierten documentos en tokens.
- **FXMaster 8**: el tinte de dominio se quitaba con un id que FXMaster no reconoce; ahora se guarda el id que devuelve `play()` y se detiene con `filters.stop()`.
- Versiones verificadas en el manifiesto: Sequencer 4.3.0, JB2A 0.9.4, Automated Animations 8.0.7, Token Magic FX 0.8.4, FXMaster 8.4.2, Dice So Nice 6.4.5, Visual Active Effects 14.0.3, Bar Brawl 1.9.4, Token Action HUD D&D 5e 2.2.0.
- Times Up no existe para Foundry 14; el módulo no lo necesita.
- Las claves `flags.midi-qol.fail/max.*` siguen funcionando: DAE 14.6.3+ las migra a los campos de tirada de dnd5e.

## 1.53.0 — Análisis profundo: manual V.6 vs módulo
Comparé el manual (V.6 + Creeps & Curses) con todos los compendios y revisé el código con ESLint.

- **Cobertura**: las 79 técnicas del manual (+ Vairocana y Dark and Light de C&C) y sus rasgos están en el módulo; los 317 dotes del manual existen; textos de técnicas y dotes coinciden ≥85–90 % con el manual. Clases: dados de golpe, salvaciones, ASI y nivel de cada rasgo coinciden con las tablas. Armas: daño, tipo, propiedades y precio ($100 = 1 po) correctos; armaduras: CA, DES máx. y desventaja en Sigilo correctas.
- **Dotes de técnica arreglados (43)**: salvaciones sin resultado (Aerokinesis, Air Bomber, Black Belt, Fox Fire, Funny Faces, Imbued Weapon, Improved Bindings, Black Hole, Hurricane, World Cutting Slash, Nail Volley, Shooting Star, Veil, Weapon Breaker, Weight of Judgment, Surprise Present, Shield Master…), ataques sin daño (Cadence, Block Strike, Elbow Blades, Minimum: Uzumaki, Sword of Michael, Spatial Shatter, Polearm Master, Charger, Sentinel, GWM con −5/+10…) y costes de CE del manual que faltaban (Flowing Red Scale: Stack 6/3, Crippling Neurotoxin +8, Immobilized Limbs +1, Tyrant Shikigami 1/2/4, Crippling Strikes +1, Blessing of Fortune 1, Maculation, Typhoon +2).
- **Pure Energy Efficiency**: ahora también se aplica a quien recibe tu Circuit (antes solo al lanzador).
- Equipo y rasgos de clase entran en la revisión automática: Comprehensive Monocle, Poison Jar, Cursed Tanto, Chains of Heaven, Fighting Style y Technique Creativity corregidos.
- `tools/technique-fixes.py` ya no reescribe campos vacíos ni cambia el fin de línea de los archivos.
- ESLint (no-undef y errores comunes): sin errores en el código.
- Sin probar en Foundry real.

## 1.52.1 — Revisión de errores de la automatización
- **@scaling corregido**: en dnd5e vale 1 + CE extra. Arreglados Dismantle (daba 1 dado de más), Cleave (1 dado de más), Ratio (1d10 de más antes de 11.º), tiradas de Idle Death Gamble/Luckiest y nivel de Chaos Bolt (ahora 1.º/3.º/5.º/8.º).
- **Efectos con CE escalable** (Virtual Mass, Earthen Armor, Epic Solo, Ritual Dance, Divebomb, Evening Moon, Mass Decrease, Store and Release): los efectos no pueden leer @scaling; ahora usan `JJKSCALING`, que el módulo sustituye por el escalado del último uso del objeto.
- **Salvaciones de EM en OverTime**: `saveAbility=wis|cha` no es válido en Midi; ahora `JJKCESAVE` usa la mejor salvación (SAB/CAR) del objetivo. También `JJKBEST_a_b` (Shadow Manipulation: FUE/DES).
- **Claves inválidas**: `system.traits.dm.amount.all` → `flags.midi-qol.DR.all` (Ley Line, Inverse Ratio, Amber, dominio de Dragon Vein); `critical.range` → umbral de crítico de dnd5e (Crescendo, DDR); quitadas `max.attack` (Five Clawed Dragon) e inmunidad a «healing» (Reverse Scale); Y-Axis Block usa `fail.attack.all` sobre el atacante.
- **@mod** en daños/curaciones sin ataque (Zero Hour, Merciful Shadow, etc.) → mejor de FUE/DES.
- Escalado por conteo (estrellas, cargas, pies, espíritus) habilitado sin coste de CE en 17 actividades; no se habilitó en las que escalarían gratis.
- Los marcadores `JJK…` solo se resuelven en efectos aplicados a actores (no se pierden en la plantilla del objeto).
- Nuevo `tools/validate-packs.py` en CI: tipos de actividad/daño/curación, plantillas, efectos referenciados, fórmulas, claves Midi y disparadores.
- Sin probar en Foundry real.

## 1.52.0 — Técnica por técnica: últimas 12 — 360/360
- **Star Rage**: Virtual Mass Increase (CE = masa, +1 daño por masa, impacto con derribo), mejoras, Mass Decrease, dominio Event Horizon (velocidad ¼, derribo con salvación).
- **Starlight Symphony**: Cursed Fog y Dark Fog (desventaja en Percepción/Investigación), reacción de niebla, zorros, Living Fog (vuelo, resistencias, asfixia Xd8), Inari, dominio con ceguera y 5d10.
- **Straw Doll Technique**: Nail Projectile (2 clavos), Resonance con tabla de 3 partes (desventaja, sin reacciones, aturdido), Hair Pin, Improved Resonance y dominio (Xd12), Cursed Doll Transformation.
- **Technique Extermination**: Extinguishment (2d12→5d12, sin CE con salvación por turno), Angel’s Blessing, Jacob’s Ladder (10d12), Garden of Eden, Technique Ignition.
- **Teleportation**: marcas como usos (2× mod. EM), teleporte con alcance escalable y por reacción, Mastered Teleport, dominio, Grounding.
- **Ten Shadows**: Shadow Storage y prisión de sombra, Light Manipulation (ceguera, Light Ridge, Summon Dispelling), dominio Chimera Shadow Garden, Well’s Unknown Abyss. Las invocaciones de shikigami no se tocaron.
- **Tool Manipulation**: imbuir herramienta (+2 ataque), Floating Tool, guardia de herramienta, Wind Scythe (3d10→6d10), dominio (armas ajenas fallan), Creature Manipulation.
- **Triple Core**: Unblockable Blows, Energy Blast (2d6/CE), Defensive Form y Offensive Form (según CE actual, recurso terciario), Divebomb, mejoras, Core Exhaustion, Core Reversal.
- **Vairocana**, **Vengeful Spirit Manipulation**, **Voracity**, **Dark and Light**: Chaos Bolt escalable y tabla d100; garras del espíritu y Mimicry; devorar/regurgitar con efecto editable, Body of the Devourer, Indigestion; Light Constructs, Rain of Light (3d10→10d10), Dark of Dawn, Light Beam, Light Speed, dominio y reversiones oscuras.
- Repaso final: 19 salvaciones/ataques sin efecto ahora tienen efecto descriptivo o daño del arma.
- **Automatizados a mano: 360/360.** Sin probar en Foundry real.

## 1.51.0 — Técnica por técnica: Retrograde → Star Dictator (10)
- **Retrograde**: Reversion (+2→+5) por reacción y sobre otros, Regression con bloqueo, usos sin reacción por ronda, Invert Causality, dominio, Prograde (Certain Defeat/Victory).
- **Rockstar**: Sound Blast (2d10→6d10) con empuje automático; ráfagas extra; Resonating Music en cono; Epic Solo (+2d10 trueno, aura); dominio; Smooth Jazz.
- **Rot**: Rotten Blood (resistencias, +1d8→4d8); 8 técnicas de sangre con coste de CE y PG automático + Blood Shield; Decay con OverTime; Scarlet Rot (inmunidades, envenenado); Wing King; dominio; Lifeblood.
- **Schrift X**: Piercing Schrift (ignorar cobertura, mod. EM a distancia), X-Axis Shot (2d6→7d6), Critical/Multi-Mark, Intangibility, dominio, Schrift Y, Y-Axis Block.
- **Seance**: Seance con PG temp y salvación de alma, Blessing, ritual, Black Seance, dominio, Possession.
- **Shadow Killer**: Shadow Strike (×1→×4 mod. EM), Dark Binding (apresado), Void Steps (Pass Without Trace, invisible), Shadows of Mortality, dominio, Merciful Shadow, Shadow Release.
- **Shrine**: Dismantle (dados base 1→4 + 1d12/CE, 120/250 pies), Cleave (comp. + CE en d10) con adaptación, Divine Flame Open, dominio con Dismantle y Cleave máximos, Assemble.
- **Sky Manipulation**: Sky Shape (+4 CA) con redirección, Sky Armor (CA 11 + EM + comp., vuelo), Thin Ice Breaker, Heaven's Gate, Sky Destruction.
- **Solo Forbidden Zone**: Forbidden Zone (ventaja a aliados), Bless, Ritual Dance (+5 daño/CE), Maximize Output (daño máximo), Hallowed Zone, Depletion Zone.
- **Star Dictator**: estrellas menores, pseudodominio escalable (d6→d10), estrella mayor, dominio, Star Guardian.
- Automatizados a mano: 285/360. Sin probar en Foundry real.

## 1.50.0 — Técnica por técnica: Pain Killer → Regalia (7)
- **Pain Killer**: PG temp (mod. EM + nivel), versión en área, Medicina competente/pericia, Analgesic (mitad del daño por reacción), dominio, Killer Pain y Pain Maker.
- **Paralyzing Gaze**: Immobilizing Eyes (mitad de velocidad, −mod. EM a CA y ataques) con mantenimiento y PG de ojos como usos; Peripheral Vision; Reactive Eye Movement; paralizar con salvación de FUE por turno; dominio; Energizing Gaze.
- **Prayer Song**: Prayer por turnos (1–5) con beneficios acumulados; Marcado; Caesura; Crescendo (turnos 1, 3, 9); dominio con los 10 turnos; Sad Song.
- **Projection Sorcery**: Projection (+10 pies, mantenimiento), Acceleration acumulable y carga, 24 Frame Rule (aturdido, el siguiente golpe es crítico), Fastest Sorcerer, dominio 8d10, Replay Sorcery.
- **Puppet Manipulation**: imbuir y 3 niveles de marioneta, Energy Cannon/Volley con recarga 5–6, Deflect Missiles, dominio, Severed Strings.
- **Ratio**: +1 rango de crítico, tirada de Ratio (3 o 7 = crítico, escalable a 11.º), Collapse, dominio de críticos, Inverse Ratio.
- **Regalia**: manifestar con +1→+4, necrótico al impactar (1d8→6d8), Cursed Wave, reserva de PG de Divine Protection como usos, Soul Bound Treasure, dominio 8d10, Riches to Rags.
- Automatizados a mano: 239/360. Sin probar en Foundry real.

## 1.49.0 — Técnica por técnica: Love Rendezvous → Pachinko Fever (7)
- **Love Rendezvous**: marcas de las 5 estrellas (1 CE) como efectos, colisión escalable, dominio, Hate Separation.
- **Miracle**: Miracles y Calamity Marks como usos del objeto (máx. 6); Blind Luck (reducción como PG temp), Miraculous Outcome (d6→d10), Deadly Miracle (ventaja en salvaciones de muerte), dominio con coste 2d20.
- **Missile Fist**: puño a distancia que escala en alcance (20→90 pies) y dado (1d8→4d8); puños extra; agarrar/apresar con salvación de FUE; Unrelenting Fury; Brutal Bombardment con salpicadura; dominio 8d8 + derribo; Leg Aegis (10 PG temp por CE).
- **Moon Dregs**: invocación (gratis 1/descanso), veneno al impactar (2d6→6d10, sin crítico), Noxious Poison con agotamiento, dominio 8d6, Sun Dregs y +4d6 radiante.
- **Mythical Beast Amber**: Electric Energy (1d10→6d10), +mod. EM a iniciativa, cargas y descarga (1d12 por carga), Release con 5 etapas (FUE/DES/CON, velocidad, inmunidad, reducción, visión verdadera) y desactivación con CD 10–30 y agotamiento, Loud Blast, Cursed Beam, dominio.
- **New Shadow Style**: Simple Domain con usos = comp., Batto contra varios objetivos, intercepción de Evening Moon, Moonlight Veil (+mod. EM), Perfect Shadow Style.
- **Pachinko Fever**: Idle Death Gamble (1 gratis/descanso) con los 3 ataques, tiradas de evento, duración, multiplicador y jackpot (3dX); Jackpot; Great Luck; The Fever (puntos como usos); Luckiest Sorcerer; Joint Bankruptcy.
- Automatizados a mano: 210/360. Sin probar en Foundry real.

## 1.48.0 — Técnica por técnica: Heart Catch → Limitless (7)
- **Heart Catch**: Love Hands (golpe con alcance 15/30 pies, agarre con ventaja), restricción de Handy, Hand Shield (+5 CA), Cutie Honey al impactar, dominio (apresado + encantado), Fine Line.
- **Ice Formation**: cono de hielo (1d10→6d10) con apresado y salvación de FUE cada turno; Extreme Cold (agotamiento/velocidad); Frost Calm; Ice Fall (ataque + púas DES 6d8+6d8, tú derribado); White Abyss; Heat Dissociation con agotamiento. Eliminada una actividad suelta con veneno.
- **Idle Transfiguration**: Transfiguration (1d10→5d10) y +1d6 al tocar; 5 autoalteraciones (2 CE); Soul Multiplicity (Body Repel escalable, Isomer); dominio 10d10; Object Transfiguration y Soul Splitting Weapon.
- **Illusive Mirage**: Cursed Illusion con rastreo y confusión; Phase Fist, Blurring y Disguise; Object Distortion; Illusive Terrain; House of Mirrors (redirección); Materialization.
- **Inverse**: activar/extender (cálculo de umbral y límite a mano), reacción rápida, Synesthesia (d4 de sentido), Power Inversion.
- **Laplace’s Demon**: Demonic Intellect (+INT a CA y DES), tiradas de presagio con usos, Overload, Imaginary Demon Brain, Laplace Threshold (−2 acumulable), Butterfly Effect, Chaos Theory.
- **Limitless**: Infinity con tirada d6 por reacción; Lapse Blue escalable con agarre; Teleportation; Offensive Infinity (repulsión y aplastamiento); Unlimited Void (INT/SAB/CAR = 1, inconsciente); Reversal Red escalable.
- Herramienta: limpia costes de CE de actividades borradas.
- Automatizados a mano: 184/360. Sin probar en Foundry real.

## 1.47.0 — Técnica por técnica: Explosive Flesh → Hair Manipulation (7)
- **Explosive Flesh**: 4 tamaños de parte del cuerpo con coste de CE + PG automático, radio, dado y derribo; explosión instantánea por reacción; ensordecido/cegado con OverTime; Living Bomb; dominio.
- **Fa Jin**: cargas de Jin como usos del objeto (máx. comp. + nivel), gastar cargas para +2 ataque o +1 dado; movimiento instantáneo; Explosive Power cono/línea escalable; Negative Jin (−3d6 al siguiente daño); Absorbing Power; dominio.
- **Faceless God**: aura de Madness Inducement, efectos de Mental Corruption (+5/10/25%) con tabla, tirada de paranoia, Madness Enhancement al impactar, Rumination escalable, dominio, Face of Wisdom.
- **Fate**: unir dos criaturas con 7 Fates elegibles (Bonds +2 CA, etc.); Cursed Eyes; Strong Destiny (Xd8 + derribo); Road of Karma; Freedom.
- **G Warstaff**: invocar y golpear con alcance; marcas de tinta al impactar; previsión de 1 s (desventaja contra ti) y 3 s (ventaja tuya); crítico de Predictable Strikes; dominio.
- **Golden Hour**: detener el tiempo (ventaja, enemigos fallan FUE/DES), Majestic Pose con turnos extra y tensión, Golden Week, Samsara Rewind, The World, Blue Hour (lentitud con OverTime), Leisure Time.
- **Hair Manipulation**: Scorpion Hair (+1→+4), Drill Hair y explosión (3d6→10d6), Helicopter/Jet con aspas (6d8→10d8) y embestida, Hair Spray, dominio, Doll Hairs.
- Automatizados a mano: 154/360. Sin probar en Foundry real.

## 1.46.0 — Técnica por técnica: Vermin, Divergent Fist, Dragon Vein, Earth, Eight Heads, Esoteric Art
- **Disaster Vermin**: enjambres e insectos con bolsa, fusión, huevo de Parthenogenesis, dominio (3 objetivos, 6d10), aura de Stillbirth Colony.
- **Divergent Fist**: Divergent Flow al impactar (daño diferido), desorientación con CON, Manji Kick (CD propia, aturdido hasta su turno), One-Two, Weave como reacción de esquivar, Stance of the Sparks.
- **Dragon Vein**: +comp. al daño cuerpo a cuerpo en el suelo; Ley Line (−comp. al daño recibido) y resistencia por reacción; Earth Dragon Soul (1d8→3d8); World Anchor (PG temp y resistencia total); Ascetic Void (vuelo, curación por turno, súper salvación DES a 11.º); dominio.
- **Earth Manipulation**: cubos de piedra, Rock Blast, Earthen Armor (+CA por CE), Tremor (3d10→6d10), Wall of Stone, Stone Arms con aplastamiento, dominio con grieta y púas, Disintegration/Mass Disintegration/Dustify.
- **Eight Heads**: Eight Lives con usos por descanso (3/4/8) y revivir a mitad de PG; Collective Will (8 usos); Fangs; barrera de Sacrifice con OverTime 10d4; dominio; Reverse Scale.
- **Esoteric Art**: Cursed Painting con mantenimiento, Impasto Canvas, Sgraffito (Ink Wave, lobo mayor, cuervo), Panoramic Composition, dominio, Artistic Vandalism (50 + 25/CE), Sfumato (desventaja mutua y 2×nivel necrótico por turno).
- Nuevo marcador `JJKORIGINLEVEL` (nivel del lanzador) en efectos.
- Automatizados a mano: 125/360. Sin probar en Foundry real.

## 1.45.0 — Técnica por técnica: Disaster Flames, Storms, Tides y Verdure
- **Disaster Flames**: cono de 15 pies (2d8→5d8); volcanes (2 CE c/u) y erupción en línea con Xd10 = competencia y apresado con salvación de FUE; Meteor 120 pies (10d4 + 10d6, derribo) con vuelo; dominio 10d8; Heat Extinguishment (reducción 6d8) e Hypothermic Touch encadenado.
- **Disaster Storms**: cono cortante/trueno; Lightning (3d6→8d6) con salto a 10 pies; Storm Creation con derribo OverTime y desventaja a distancia; Divine Storm Sovereign 3d10 por turno; dominio 6d12; Sunny Day (resistencia a fuego y PG temporales) y Sunshine (6d6→12d6).
- **Disaster Tides**: ataque de agua (2d8→5d8); 2 dominios gratis y Death Swarm; Water Defensive Ring (15×mod PG temp, inmunidad a frío, resistencia física) también como reacción; Flash Flood; Tsunami; Dehydration.
- **Disaster Verdure**: Binding Plants, Piercing Roots (1d12→4d12), Wall of Roots como reacción; Root Bundle con vuelo; Flower Field (encantado, ventaja contra él, termina al recibir daño); Cursed Buds con drenaje automático; dominio; Decay y Withering Plant encadenado.
- Nuevo marcador `JJKORIGINCEMOD` en OverTime: se sustituye por el mod. de EM del lanzador.
- Automatizados a mano: 102/360. Sin probar en Foundry real.

## 1.44.0 — Técnica por técnica: Dark Claw y Deadly Sentencing
- **Dark Claw**: formar garra (1 hora) y ataque de garra con EM y dado por nivel (1d6→2d8); Absorbing y Barbed Claws al impactar (sangrado OverTime 1d6/2d6); Brutal como efecto activable; Zenith (3–10 CE); dominio con golpe crítico en iniciativa 20 y garras que siempre impactan; Soft Beats Hard con parada (+2/+3/+4) y repetición por 2 CE.
- **Deadly Sentencing**: tres formas del mazo como ataques; dominio con tirada de Evidencia, Persuasión enfrentada, Confiscación, Espada del Verdugo y bloqueo de ataques; mazo agrandado y golpe de área; Better Evidence (mejor de 2/3); usos gratis de Unstopping Justice; Proven Innocence 20 CE.
- Automatizados a mano: 83/360. Sin probar en Foundry real.

## 1.43.0 — Técnica por técnica: Cursed Spirit Manipulation y Cursed Transmutation
- **Cursed Spirit Manipulation**: absorción a 120 pies, sacrificio de espíritu como reacción al recibir daño (Xd20), invocación como acción adicional, Uzumaki en cono 30 pies con +1d12 por espíritu extra, Womb Profusion sin coste de absorción, Annihilation con estado muerto.
- **Cursed Transmutation**: transmutación básica en cubos con CE escalable; Transmute Explosion al impactar (2d6→6d6); Harden/Shell/Slick como reacciones; Areal Transmute (resbaladizo, explosivo 4d6→8d6, púas); Railgun con empuje y derribo automático al impactar, impacto y línea de 4d12; dominio con resbaladizo global; Cursed Immutation con PG temporales.
- Automatizados a mano: 75/360. Sin probar en Foundry real.

## 1.42.0 — Técnica por técnica: Cursed Corpse Creation
- **Cursed Corpse Creation**: acción de imbuir núcleo a un objetivo.
- **Corpse Tactics**: 5 tácticas como actividades sin coste (ventaja, +1 dado de daño, esquivar, retirada, carrera) hasta tu siguiente turno.
- **Cursed Corpse Mutation**: tiradas d20 y d12 de la tabla; quitado el efecto +3 CA suelto.
- **Perfect Creations / Prized Creation**: comando global y nota de aplicación.
- Automatizados a mano: 67/360. Sin probar en Foundry real.

## 1.41.0 — Técnica por técnica: Cursed Circuitry
- **Circuit / High Performance Circuit**: el módulo ahora rebaja el coste de CE del resto de rasgos mientras el circuito está activo (−1 o −3, mínimo 1); con **Pure Energy Efficiency** además se ahorra 1 CE por cada 5.
- Circuito en objetos: +2d4 necrótico (alto rendimiento: +2d6/2d10 y +3/+5 CA).
- **Circuit Breaker**: el siguiente golpe hace +5d10 necrótico.
- **Deus ex Machina**: circuito permanente en el dominio y drenaje de CE en iniciativa 20.
- **Open Circuit**: salvación de EM; 1 hora de daño por CE gastado.
- Automatizados a mano: 64/360. Sin probar en Foundry real.

## 1.40.0 — Técnica por técnica: Cursed Cannon
- **Granite Blast**: CE extra limitado a tu mod. de EM; disparo dividido de Grape Choux (+1 CE).
- **Dessert Deluge**: acciones +1 a +5 al siguiente ataque de EM (1–5 CE).
- **Granita Lusso**: línea de 60×10 pies, doble daño de Granite Blast (10d10/12d12 + 2×mod.), mitad al salvar, y Burnout automático hasta tu siguiente turno.
- **Il Gran Dolce**: Granite Blast gratis contra 3 objetivos en iniciativa 20.
- **Cursed Shield**: reacción ofrecida por Midi al ser atacado o al salvar (CD 10 + mitad del CE entrante).
- Automatizados a mano: 59/360. Sin probar en Foundry real.

## 1.39.0 — Técnica por técnica: Contractual Recreation
- **Recreation**: una acción por tamaño de recibo (2/4/6/8/10/20 CE) con el daño al caer sobre una criatura (2d6 por tamaño sobre Diminuto; derribado y apresado si es Enorme o mayor), reserva (4 CE) y estructura (20 CE).
- **Contractual Control**: carga de vehículo en línea de 60 pies, arma telequinética (5/7/10 dados por nivel) y mover objetos.
- **Black Friday**: recibo aleatorio (d4) en iniciativa 20.
- **Contractual Transformation**: acciones por tamaño.
- Automatizados a mano: 56/360. Sin probar en Foundry real.

## 1.38.0 — Técnica por técnica: Construction
- **Construct** y **Cursed Creation**: CE extra escalable (propiedades/tamaño; +2 por grado).
- **Liquid Metal**: 1–4 CE extra, alcance y dado mayor durante 1 minuto.
- **Insectoid Armor**: +4 FUE/DES/CA, resistencia física no mágica, vuelo = velocidad a pie, 1 hora.
- **Threefold Affliction**: crear objetos gratis en el dominio.
- **Deconstruction**: acciones por tamaño (1/2/4/8 CE) y prueba de EM para objetos mágicos (10 CE).
- Automatizados a mano: 52/360. Sin probar en Foundry real.

## 1.37.0 — Técnica por técnica: Comedian
- **Comedy**: activar (concentración, Interpretación); reacción *Gag dodge* (1 CE) al recibir daño anula ese golpe; recuperar el control con SAB CD 15.
- **Commit to the Bit**: Blasting Off, Props y Powerful Punchline ((competencia + mod. EM)d8 con salvación y tipo a elegir).
- **Peak Comedy**: efecto de 1 minuto, dados extra de Punchline (2 CE) y Cutaway (SAB).
- **Stand Up Comedy**: cutaway en iniciativa 20, abucheo 8d8 psíquico y chiste (Persuasión).
- **Straight Man**: inmunidad a asustado y hechizado en 20 pies; **Deadpan**: reacción 2d8 psíquico con salvación de EM.
- Automatizados a mano: 47/360. Sin probar en Foundry real.

## 1.36.0 — Técnica por técnica: Clone
- **Divide and Conquer**: el clon gratis (acción adicional) y el clon extra de iniciativa 20 crean tokens reales como One Man Army.
- **Four is a Party**: intercambio de cuerpo con un clon (1 CE).
- **Object Cloning**: cuatro acciones según el objeto (4/6/8/10 CE; +2 CE por tamaño sobre Mediano).
- One Man Army y Twice the Fun ya creaban clones (sin cambios).
- Automatizados a mano: 44/360. Sin probar en Foundry real.

## 1.35.0 — Técnica por técnica: Body Manipulation y Centipede Shroud
- **Graverobber**: transferencia durante descanso largo (1 CE), prueba de Perspicacia CD 30 para descubrirte.
- **Brain Manipulation**: 8d8 psíquico y disrupción neural 1 minuto con CON repetida al final de su turno.
- **Cursed Centipede**: el escudo da +1d10 en golpes cuerpo a cuerpo y +competencia a la CA.
- **Earthquake**: radio de 30 pies, mitad al salvar, escala 6d6/10d6/14d6; versión acción adicional con el ciempiés invocado.
- **Hundred Leg Catastrophe**: ahora son ataques a distancia (hasta 3) de 8d10; al impactar Midi tira la FUE para empujar/atraer y derribar.
- **Oomukade Banzai**: apresados con prueba de FUE al inicio de su turno.
- **Millipede Spear**: invocar da +2d10 en golpes y −competencia a la CA.
- Automatizados a mano: 40/360. Sin probar en Foundry real.

## 1.34.0 — Técnica por técnica: Blazing Courage
- **Ignition**: acciones de 1 a 6 CE; el arma cuerpo a cuerpo hace +N dados de fuego (d6/d8/d10/d12 por nivel) durante 1 minuto.
- **Mantle of Courage**: resistencia a fuego y frío; *burn* aplica a enemigos la salvación de CON con los dados de Ignition.
- **Conflagration**: cono de 30 pies, mitad al salvar, quemaduras severas (+competencia al daño de fuego) si fallan por 5+.
- **Fire of the Heart**: en iniciativa 20 el daño del Mantle a quien elijas.
- **Freezing Resolve / Mantle of Resolve**: versión de hielo (frío, velocidad 0 al fallar).
- Automatizados a mano: 35/360. Sin probar en Foundry real.

## 1.33.0 — Técnica por técnica: Cursed Speech
- **Power of Words**: cada palabra es su propia acción con su CE y CE extra: Sleep, Return, Run Away, Blast Away (6d8 +1d8/CE), Plummet ((mod)d10, derribado 1 min con FUE), Get Twisted, Get Crushed (paralizado, FUE), Don't Move (aturdido, CON), Explode (3d8 fuerza + (mod)d6 fuego en 5 pies) y Die.
- **Echo Chamber**: en iniciativa 20 una palabra gratis a todos.
- **Cursed Silence**: Silence (2 CE) y Cursed Silence (8 CE, concentración).
- Automatizados a mano: 31/360. Sin probar en Foundry real.

## 1.32.0 — Técnica por técnica: Boogie Woogie
- **Boogie**: alcance 30 pies, 1 objetivo (el intercambio lo hace el módulo).
- **Woogie**: acción para que el enemigo intercambiado pierda su reacción hasta tu turno.
- **Clap Back**: Boogie como acción libre por 1 CE a 45 pies (intercambio real).
- **Standing Ovation**: Boogie gratis e ilimitado a 175 pies dentro del dominio.
- **Slow Dance**: aturdidos (tú y dos más) hasta tu siguiente turno, salvación de EM al final de sus turnos; variantes acción adicional y reacción.
- Automatizados a mano: 28/360 spells. Sin probar en Foundry real.

## 1.31.0 — Técnica por técnica: Blood Manipulation
- Las técnicas de sangre ahora descuentan también sus **PG** (se puede desmarcar en el diálogo si usas otra
  fuente de sangre).
- **Blood Techniques**: cada técnica es su propia acción con su coste: Crimson Binding (apresado, repite FUE al
  inicio de su turno), Slicing Exorcism (ataque 1d10 + mod.), Blood Edge, Crimson Rain (3d10, 15 pies), Blood Burst
  (4d6 al impactar), Blood Meteorite (ataque 4d4 + mod.) y Blood Geyser (5d10). Antes Crimson Binding hacía el daño
  de Slicing Exorcism y Crimson Rain derribaba siempre.
- **Flowing Red Scale**: ventaja en salvaciones de DES y pruebas de FUE; se quitó el viejo efecto manual que
  duplicaba el +2 CA.
- **Convergence**: cargar da con Midi un bono opcional de +competencia dados de daño en tu siguiente técnica;
  versión rápida con CE.
- **Piercing Blood**: línea de 100 pies (5 PG) y barrido en cono de 130 pies.
- **Bloodbath**: 4d12 necrótico en iniciativa 20 a las criaturas que elijas.
- **Blood Puppet**: incapacitado mientras dure tu concentración, repite CON al inicio de su turno; orden como
  acción adicional.
- Automatizados a mano: 25/360 spells. Sin probar en Foundry real con Midi-QOL.

## 1.30.0 — Técnica por técnica: Black Box
- **Dark Cube**: cubo de 10 pies a 30 pies; salvación de DES o queda atrapado (cegado sin luz). El CE extra son
  los refuerzos (hasta tu mod. de EM). La descripción del efecto da CA/PG del cubo.
- **Perfect Cube**: nota de reglas (el cubo resiste todo daño; cuenta como 5 refuerzos).
- **Midnight Armor**: ya no es una tirada de daño. Da PG temporales = competencia × 2 × mod. EM (+10 por CE extra),
  CA = CD de EM + 5 durante 1 minuto, y un golpe desarmado 3d8 + mod. necrótico.
- **Primordial Gap**: en iniciativa 20 atrapa hasta 3 criaturas en Perfect Cubes (salvación de DES).
- **Glass Box**: acción (4 CE) o reacción (6 CE) atrapa con salvación de DES; nueva acción *Shatter*:
  (mod. EM + competencia)d8 cortante en 5 pies, mitad al salvar.
- **Glass Weakening**: estaba roto (daño vacío); ahora suma mod. de EM cortante por cada debilitamiento (2 CE).
- Automatizados a mano: 19/360 spells. Sin probar en Foundry real con Midi-QOL.

## 1.29.0 — Técnica por técnica: Auspicious Beast Summon y Black Bird Manipulation
- **Kaichi**: invocar cuesta 1 CE (1 minuto) y el cuerno ataca gratis como ataque extra (1d6 → 3d6 por nivel).
- **Reiki**: acción adicional duplica tu movimiento; reacción +5 CA al ser impactado (Midi la ofrece).
- **Kirin**: 5 PG temporales por CE y movimiento 0 hasta tu siguiente turno.
- **Ryu**: 8d10 perforante (FUE) a una criatura a 30 pies y efecto de Ryu invocado (10 minutos).
- **Auspicious Beasts' Realm**: en iniciativa 20 Kirin se recarga (5 × mod. EM PG temporales).
- **Inauspicious Beast Banishment**: salvación de EM en 60 pies; al fallar, sus invocaciones se deshacen.
- **Cursed Crows**: ver a través de un cuervo te deja cegado hasta que lo terminas.
- **Omen of Death**: asustado 1 minuto con salvación repetida (Midi) y ventaja en ataques contra asustados.
- **Raven's Eye**: +1 a Percepción pasiva por cuervo (flag `jjk5e.crows`).
- **Bird Strike**: mitad al salvar; al fallar, Midi tira el d6 de la extremidad dañada.
- **Black Mahakala**: en iniciativa 20, Bird Strike gratis a hasta 3 objetivos.
- **White Bird Manipulation**: sacrificar paloma cura 1d8 por CE (hasta 2 × mod. EM); protección de paloma.
- Automatizados a mano: 15/360 spells. Sin probar en Foundry real con Midi-QOL.

## 1.28.0 — Técnica por técnica: Antigravity System
- **Antigravity**: salvación de DES en cilindro de 10 pies (eliges a quién excluir, Focused System). Al fallar
  aplica *Lifted* hasta el inicio de tu siguiente turno. Con Midi-QOL, si tienes **Gravity Field** los afectados
  tiran automáticamente la salvación de CON de *Disorienting Gravity* (desventaja en ataques). Si además tienes
  **Boosted System**, fallarla también los aturde hasta el final de su siguiente turno (*Nauseating Gravity*).
  Nueva acción *Fall damage* que escala con el nivel (3d6 → 5d8 → 5d10 → 10d12 → 20d12).
- **Gravity Field**: *Light Fall* como reacción (1 CE) para ti y hasta tu bonificador de competencia en criaturas.
- **Antigravity Shield**: reacción al ser atacado (Midi la ofrece). Desventaja a los atacantes y reduce el daño no
  psíquico en tu mod. de EM + nivel hasta tu siguiente turno.
- **Boosted System**: *Lasting Field* gasta EM extra (+10 pies y +1 asalto por EM).
- **Zero Gravity**: en iniciativa 20 aplica Antigravity a las criaturas que elijas y fallan sus salvaciones.
- **Gravity System** (reversión): derribado y apresado al fallar, sus ataques cuerpo a cuerpo fallan; desventaja
  cuerpo a cuerpo dentro del área; daño escala 10d10 → 25d10; reacción ofrecida por Midi.
- Herramienta `tools/technique-fixes.py` para automatizar técnica por técnica; la auditoría cuenta las técnicas
  automatizadas a mano (5/360 spells).
- Sin probar en Foundry real con Midi-QOL.

## 1.27.0 — Hoja de personaje y técnicas innatas
- Reorganiza el panel JJK de la hoja y separa el contador de energía maldita.
- One Man Army y Twice the Fun crean copias en escena. Twice the Fun permite gastar 3 CE por copia e incorpora la ventaja de ataque cuerpo a cuerpo junto a un clon mediante Midi-QOL.
- Piercing Blood incorpora el daño del barrido de Convergence. Divine Flame Open incorpora el área y el daño por CE. Resonating Music incorpora daño y sordera, y Blood Spit incorpora ceguera.
- Validación local de sintaxis, reglas e integridad del compendio. La cobertura de los 360 spells es parcial. El uso en una sesión real de Foundry con Midi-QOL y el aspecto de la hoja siguen pendientes de validación.

## 1.26.0 — Combat dependencies and table usability
- Foundry now declares Midi-QOL and DAE as required combat dependencies. Visual integrations remain recommended. The GM receives an activation warning if either combat module is inactive.
- Check Boogie's target, ownership and horizontal range before charging CE. A GM can perform swaps involving other players' tokens.
- Domain detection considers overlapping barriers in the same scene, including already engaged opponents. Closing a domain removes its references from surviving participants.
- Release builds run syntax, regression and compendium audit checks before packaging.
- Verification covers automated checks. Live multiplayer play, interrupted swaps, and redistribution of clash roles after a leader leaves remain unverified.

## 1.25.0 — Multi-domain clashes and executable Boogie Woogie
- Replaced the former three-or-more-domain GM-only warning with deterministic V.6 clash tracking for every participating domain. Tied leaders remain tied; each weaker domain receives its own countdown and shrinks each round while sure-hit effects remain disabled.
- Added a pure multi-domain resolver and regression coverage for unique and tied leaders.
- Boogie Woogie now exposes its action, bonus-action and reaction variants at the documented CE costs (1/1/3) and executes a real same-scene token-position swap after a successful use.
- Token swaps use the privileged-operation gate, validate the source token against the actor and never let a player move a token they do not own without explicit GM approval.
- Extended the per-spell audit so declarative runtime mechanics such as swaps count as configured mechanics while remaining explicitly unverified in live Foundry.

### Validation boundary
- Static JSON/source parity, JavaScript syntax and Node regression tests pass locally.
- The official Foundry pack compiler is exercised by GitHub Actions; it could not be run locally because npm is unavailable in this workstation image.
- No claim is made that all 360 spells have been functionally tested in Foundry V14. The audit still distinguishes native/declarative mechanics from unresolved utility, save, attack and domain behavior.

## 1.24.1 — Review of 1.23/1.24
- Fixed: while a domain was open, every activity of the domain item was blocked, including the domain's own in-domain activities. Only the "Expand Domain" activity is blocked now.
- Fixed: strict feat prerequisites blocked feats gained during level-up when their prerequisite feature arrived in the same level. Advancement now only warns.
- Fixed: a Black Flash pending from an older version (no linked activity) was never applied.

## 1.24.0 — Innate spell coverage audit and first mechanical corrections
- Audited the full library (586 innate-technique records; 360 spells in 81 named technique groups) with a reproducible static audit script and a [per-spell inventory](docs/INNATE_SPELL_AUDIT.md).
- Added source vs fallback consistency checks, activity/effect/CE reference validation and a CI gate to catch stale spell coverage reports.
- Corrected a core issue: Cursed Energy is now charged before activating domain side effects or tagged self-buffs. An unaffordable activity cannot apply these benefits.
- Added explicit mechanical ActiveEffects for the AC bonus and walking-speed multiplier of **Flowing Red Scale** and **Golden Week** (with expiration). Their extra-action and conditional advantage restrictions remain GM-managed; they are NOT fully automated.
- Fixed the action economy of **Cursed Centipede** (bonus-action summon) and **Major Star Shikigami** (action summon); note these skills still require a valid summon actor/profile and manual shikigami management.
- **Collective Will** now tracks eight long-rest uses, costs 1 CE and provides a d20 replacement roll. Applying the replacement to the triggering roll remains a player/GM action.
- **Manji Kick** now attaches the Stunned condition on a failed save. Multiplying its originating unarmed strike damage still requires manual adjudication.
- **Unrelenting Fury** now rolls the base saving-throw damage and applies Prone on failure; extra attacks and optional CE-powered damage require selection and review by the GM.
- Added regression tests for these high-confidence rule mappings and the 360-spell inventory.

### Coverage and remaining work (NOT a full certification)
- 124 spells have a mechanical activity configuration and no obvious static warning, but gameplay correctness is **not verified**.
- 114 utility-only spells have no embedded effects and need individual design reviews (some may be passive or narrative rather than broken).
- 18 utility-only spells include effects that require activation verification.
- 57 domain spells use generic domain behavior whose unique effects are not fully automated.
- 35 spells have a save with no configured damage or effect; 12 have attack activities with no own damage.
- A full verification still needs manual-by-manual semantic checks and live Foundry V14, D&D5e 6.1 and optional Midi-QOL testing of each of the 360 spells. This release does not claim that all spells work automatically.


## 1.23.0 — V6 audit hardening (partial remediation)
- Security: player-sent privileged GM socket operations disabled by default. Optional GM approval with action allowlist; client-reported identity remains untrusted.
- CE: reject unaffordable costs; validate scaling before activity consumption; serialize same-client CE updates; prevent vow-prohibited spending.
- Six Eyes: implement the next-CE 90% discount and permanent Awakened discount. Store fractional CE separately because D&D5e 6.1 item-use counters require integers.
- Black Flash: use the second d20's natural face; link pending triple-critical dice to the originating activity; restore the RCT healing pool when The Zone is gained.
- Short rests: recover 1 CE per actually expended class Hit Die (maximum half total hit dice). Manual confirmation required.
- Binding vows: block CE and innate-technique activities while the corresponding penalty applies; track and expire the ten-day exhaustion punishment on world-time updates.
- Domains: constrain sure-hit to inside eligible targets with Midi-QOL; permit lethal/non-lethal status via domain HUD; avoid falsely resolving 3+ domain clashes as a two-person duel.
- Requirements: configurable strict feat prerequisite enforcement for players; confirm a change of innate technique and remove old technique items.
- Maximum Output: enforce CE score >= 20 and reject unaffordable bonus costs (benefit modifiers still require manual handling).
- Content corrections (also synced to JSON fallback data): Creeps and Curses Overgeneration fixed DC 20 / 60 ft charm without incapacitation; Cursed Lover Dormant summoning is an action; Vengeful Spirit Partial Manifestation uses an additional attack in the Attack action.
- Quality: a pure mechanics helper module, Node regression tests, GitHub Actions JSON/syntax validation, and compendium build smoke test.

IMPORTANT — KNOWN LIMITATIONS IN 1.23.0
- This release is a limited, auditable corrective update, NOT a full-rule automation or validation of all 1,401 compendium entries.
- Full Maximum Output benefits, Reduced Output die/area/duration effects, GM-guided outside-domain displacement, 3+ domain clash automation, all unique cursed techniques, and remaining Creeps and Curses special rules are still pending.
- The safe multi-clash behavior is to stop automatic resolution and ask the GM; it is not automated yet.
- Per-client CE serialization is not cross-client atomicity. Multiplayer concurrency and Foundry UI integration still require in-world tests.
- Foundry 14 / D&D5e 6.1 / Midi-QOL actual gameplay testing has not been performed in this CI environment.
- With D&D5e's integer UsesField, the item-use UI may display rounded CE; the module tracks fractional spending in flags and its own CE display.
- The module still uses a prototype override for spell-slot behavior and has not been fully refactored.


## 1.22.2
- Fixed: techniques that spend extra Cursed Energy ("1+ CE") asked for spell slots instead of the extra CE, so the
  extra damage could not be chosen. Technique spells no longer use spell slots at all.
- Fixed: 186 technique and feat activities that target other creatures had range "self" (Midi-QOL targeted the
  caster); their range now comes from the text.
- Fixed techniques: Granite Blast (damage was missing), Tides of Disaster, Nail Projectile and Dismantle (now attack
  rolls), Lapse Blue (damage, area and CE cost), Wing King lines of blood, Railgun, Sound Amplification, Rotten Blood
  Beam and Cleave (attack roll first, then the save; with Midi-QOL the save follows the hit automatically),
  Aircraft Hair, Hypothermic Touch, Wing King Imitation, Cursed Strike.
- Added missing rolls: Unrelenting Ring of Spirit and Cursed Soul Armory initiative 20 damage, Manji Kick save,
  Womb Profusion absorb save.

## 1.22.1
- Fixed: technique feats with the same name in two techniques (Blood Production, Shooting Star, Shadow User) were
  shown for the wrong technique.
- Fixed: duplicated feats (Tavern Brawler) appeared twice in the level-up feat list.
- Fixed: with several GMs connected, world automation (effect expiry, domain clashes, RCT pool regeneration, vows at
  the end of combat, first-load setup) ran once per GM.
- Fixed: an effect deleted by two clients or modules at once (Foundry 14 expiry, DAE, Midi) raised a permanent
  error popup.
- Midi-QOL: domain sure-hit is now decided inside Midi's per-target hit check, so the hit card and reactions agree.
- Default shortcuts changed to avoid browser menus: spend CE Alt+G (was Alt+E), domain HUD Alt+B (was Alt+D).

## 1.22.0
- Recommended modules updated for Foundry 14 / dnd5e 6.1: Midi-QOL 14.7.0+, DAE 14.6.0+, Sequencer 4+, JB2A,
  Automated Animations, Token Magic FX, FXMaster 8+, Dice So Nice, Visual Active Effects, Bar Brawl, Token Action HUD.
- Token Magic FX: red glow while in the Zone (Black Flash), purple glow while your domain is open (setting).
- FXMaster: the scene is tinted purple while a domain expansion is open, removed when it closes (setting).
- Visual Active Effects: buttons on JJK effects (close domain, domain HUD, binding vows, short rest CE).
- Automated Animations: JJK animations are skipped for items that Automated Animations recognises by name, so the
  same use is never animated twice.
- OverTime save DC placeholder made safe with DAE's value evaluation.

## 1.21.0
- Midi-QOL integration (optional, Midi-QOL 14.7.0+ for dnd5e 6.1):
  - Black Flash is checked inside Midi's workflow, after the attack roll and before damage, so its triple-dice
    damage and resistance bypass apply with Midi's automatic damage.
  - JJK reaction abilities have Midi reaction conditions: those used when you take damage, are attacked, are hit or
    make/fail a saving throw are offered automatically; the rest stay manual.
  - Conditions from techniques that allow a repeat saving throw (frightened, charmed, blinded, restrained…) get a Midi
    OverTime save at the end of each turn, with the caster's save DC.

## 1.20.0
- Character sheet: the JJK bar (CE, grade, vows, tools) moved into the sidebar card and its buttons now work in play mode.
- New character creation guide (button on sheets without a class, macro and JJK menu): ability scores → class and
  Innate Technique → race → background.
- Level-up Ability Score Improvement: explicit choice between *Improve ability scores* and *Take a feat*.
- Technique feats only show those of your Innate Technique (background feat choice and level-up feat list).
- Human (Superhuman): the racial bonus (+2 and +1/+1) can go to any ability.
- Human (Jujutsu Sorcerer): *Trained Cursed Energy* now lets you choose a Cursed Energy feat.
- Shikigami: *Customize shikigami* (macro and JJK menu) makes your own editable copy that your technique summons.
  Module updates no longer overwrite the shikigami actors in the world.

## 1.19.0
- Compendiums now ship inside the module (`packs/`), built from JSON sources with the official Foundry CLI.
  No more world import for English data; they load instantly and update with the module.
- Packs declare their dnd5e item types and the **JJK5e** source book, grouped in a *JJK 5e V.6* compendium folder.
- Updating from older versions: characters are re-linked from the old world compendiums to the module ones, and the
  GM is offered to delete the old copies.
- Spanish data still uses translated world copies (built-in translation planned).
- Versioned GitHub releases with this changelog.

## 1.18.1
- Bug fixes after an error sweep against dnd5e 6.1.

## 1.18.0
- Cursed Technique Reversals (granted automatically with the feat) and Mahoraga adaptation examples.

## 1.17.0
- Full manual review: breakthroughs, RCT awakening and pools, Black Flash ignores resistance, missing feats and rules.

## 1.16.0
- Feat audit: prerequisites, refinement and profane-point budgets.

## 1.15.0
- Innate Technique audit: levels, costs and effects for all techniques.

## 1.14.0
- Class and race audit; Heavenly Restriction ability maximums.

## 1.13.0
- Fixes for dnd5e 6 / Foundry 14; keybindings and token HUD button; recommended modules.

## 1.12.0
- Domain expansions with scene regions, barriers, clashes and the Domain HUD; curse generator; Dice So Nice colours.

## 1.11.0
- Binding vows, sorcerer career and grade promotion, missions, sheet strip, hotbar and turn summary.

## 1.10.0
- Bilingual rules manual (English + Spanish) and Spanish compendium names and descriptions.
