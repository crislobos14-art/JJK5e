# Jujutsu Kaisen 5e (V.6) — Foundry VTT module

Unofficial, non-commercial conversion of *Jujutsu Kaisen 5e* V.6 (by I watch Anime) for the **D&D 5e** system.
Game content is in English, as in the original document; the interface and the technique tables also come in Spanish.

**[Current version](module.json)** — [release notes](CHANGELOG.md) · [latest release](https://github.com/crislobos14-art/jjk5e/releases/latest)

## What's new in 2.92–2.94: technique tables

The technique section of the JJK panel and its pop-up windows were rebuilt for the table:

- **Compact layout.** Each technique shows status chips, one status line (the long rule sits behind ⓘ), short use
  buttons and, last, reference tables. Reference tables (odds, stages, blood techniques, other abilities, automation
  notes) start folded and remember in this client whether you opened them.
- **Readable values.** Profile tables show dice already worked out for your level (Retrograde shows `2d20kh + 3`, not
  the raw formula). Missing sheet data is named in words or by its source (`STR mod.`, `Ignition d10`), never as code.
  Cost and effect share one column with a cost tag (`3 CE`).
- **Spanish at the table.** With Foundry in Spanish, all 859 technique actions and the 316 technique automation notes
  read in Spanish; proper names (techniques, abilities, shikigami) stay in English. Hit points are always *PG*.
- **Touch friendly.** ⓘ opens on tap or with the keyboard; ability names are text links at least 22 px tall.
- **Ten Shadows** lists the shikigami you can summon first and folds the untamed ones, without its own scroll bar.
- **Checked sizes.** Panel widths 260–860 px, windows 280×260 to 900×700, text at 80–160 %, tables open and closed:
  no overflow or clipped text. Every button of the 81 techniques (10 354 simulated clicks) still triggers the same
  activity as in 2.91.0. A separate GitHub job (`table-sizes`, Playwright) repeats the size check on each PR.

Live testing in Foundry is still pending: report anything that looks off (a screenshot or the F12 console error helps).

## Requirements

The 2.59.5+ table profile requires Foundry VTT 14.369 or later in the 14 series and dnd5e 6.1.x.
The [manifest](module.json) lists the minimum versions and download sources for all eleven required modules.

- Combat and HUD require Midi-QOL, DAE, BG3 Inspired HUD Core and the BG3 D&D5e adapter.
- Visuals and tokens require Sequencer, Automated Animations, Token Magic FX, FXMaster, Beneos Module and Splatter.
- New installations use Calendaria 1.1.3. Keep the dependencies of an existing newer Calendaria installation. Test changes on a copy of the world and avoid downgrading live calendars.
- JB2A remains optional. Use GM tools → *Module self-test* on a test world.

- **Times Up** has no Foundry 14 build and isn't needed.

## Module integrations and automation

What works with and without each module, and how to update: [compatibility](docs/compatibilidad.md) (Spanish).

The JJK GM integration report shows whether the modules below are active and which versions are present. Detection is separate from live compatibility testing. Since 3.4.0 it also checks that every function JJK calls in Midi-QOL, Sequencer, Token Magic FX, FXMaster, Calendaria and BG3 HUD still exists in the installed version, and names any that changed after an update. Keep JJK's native activity flow (and Midi-QOL, when active) in charge of JJK technique costs, targets, damage and effects.

| Module | JJK behavior | Live acceptance check |
|---|---|---|
| BG3 Inspired HUD – D&D5e (+ Core) | Required action HUD. It lists the actor's techniques and CE abilities as dnd5e activities, so each use goes through the JJK CE payment once. Install **BG3 Inspired HUD – Core** too. | Use one fixed-cost technique from the HUD, then cancel a second use. Verify one roll, one payment and no second debit. |
| Sheet Tailor: Character Sheet Editor (`freeform-sheets`) | JJK extends its D&D 5e adapter. Any roll button of a freeform layout can use the *Jujutsu Kaisen* group: JJK panel, spend 1 CE, regain 1 CE, short-rest CE, Maximum Output, binding vows and summons. *Data path* suggests the CE resource (`system.resources.<slot>.value` and `.max`, from the *CE resource* setting). Techniques in item lists use dnd5e's activity flow, so CE is paid as on the native sheet. JJK's strip, CE meter and level-up button stay off the freeform window; the dnd5e sheet docked inside it keeps them. | Open a character with the Freeform Sheet, add a roll button with *Spend 1 CE* and a number bound to the CE path. Click it and verify the number drops by 1 and the CE card posts once. |
| Tidy 5e Sheets | Its sheet extension calls the existing JJK header control for owned character sheets. | Open and rerender a character as owner and as observer; verify the control appears once for the owner. |
| Quick Insert | The Sealed Ink Reference tab can open Quick Insert with the current query. The JJK search remains available. | Search with both tools as a player and verify documents without permission remain unavailable. |
| Carousel Combat Tracker | Both displays can read Foundry initiative. Each portrait shows the JJK CE meter and the domain countdown. JJK does not add an alternate turn advancement handler. | Advance initiative with a domain active; verify one turn change and one JJK state update. |
| Monk's TokenBar | *Request a group save* (GM center) asks the targeted tokens through Monk's TokenBar; without it, JJK posts a chat card with the dnd5e save button. Use Midi's activity card for saves whose results must drive JJK damage or effects. | Verify an independent contested check does not apply a second JJK save or effect. |
| Monk's Enhanced Journal / Forien's Quest Log | Use companion journals with mission links. JJK does not synchronize objective or reward state into these modules. Check the supported Foundry version before enabling them. | Open a mission as GM and player; verify that each sees only the intended journal material. |
| Item Piles / Item Piles: D&D 5e | Use for ordinary loot. Actor-bound JJK resources and linked summon or storage records are not integrated with its transfers. | Transfer an ordinary consumable and verify quantity and ownership, then confirm JJK actor resources are unchanged. |

## Installation

**Manifest URL** (*Add-on Modules → Install Module*):
`https://raw.githubusercontent.com/crislobos14-art/jjk5e/main/module.json`

Back up the world first. Accept and activate the required dependencies. See the [installation guide](docs/INSTALACION_2.59.5.md).
For a manual installation, install the dependencies separately before enabling the module.

1. Download `module.zip` from the [latest release](https://github.com/crislobos14-art/jjk5e/releases/latest) and unzip
   it into your Foundry `Data/modules/` folder, so you get `Data/modules/jjk5e/module.json`.
2. Restart Foundry (or return to Setup), open your world and enable **Jujutsu Kaisen 5e (V.6) — Compendium**
   under *Game Settings → Manage Modules*.
3. The compendiums ship inside the module (Compendium tab → **JJK 5e V.6**). Nothing to import.
   On first load the GM gets the roll tables, macros and shikigami copied to the world sidebar.

**Updating from 1.18 or older:** the first time the GM loads the world after updating, the module re-links your
characters' items to the new built-in compendiums and offers to delete the old imported world copies.

**Spanish data:** with *Compendium language* set to Español, the module still builds translated world copies
(*Configure Settings → Jujutsu Kaisen 5e → Import / Update compendiums*). Built-in Spanish compendiums are planned.

## What you get

| Compendium | Content |
|---|---|
| JJK 5e: Classes | Juggernaut, Scout, Strategist, Shikigami User, Support Specialist, Warrior, Heavenly Restriction + Ideals (Prideful, Vengeful) |
| JJK 5e: Class Features | All class features (granted automatically on level-up), Cursed Energy pools, Body Improvements |
| JJK 5e: Innate Techniques | 81 techniques (incl. Dark and Light and Vairocana from Creeps and Curses, with their feats and Reversals), one folder each, features tagged with their level (1/3/6/11/18) |
| JJK 5e: Races | 11 race/subrace options with their traits |
| JJK 5e: Feats → Creeps and Curses | From *Creeps and Curses V.3.1*: 5 Heavenly Pacts, Evolutionary Constraint (+ True Rebirth), 9 Special Grade Boons, 4 Special Traits × 3 tiers (Six Eyes, Perfect Form, Cursed Lover, Living Prison), 8 example Minor/Major Cursed Techniques |
| JJK 5e: Feats | Barrier, Cursed Energy, Physical, RCT, Skill and Innate Technique feats (with prerequisites), each with its own feat category (JJK: Physical, JJK: Cursed Energy, …) for the feat browser filter and the level-up list |
| JJK 5e: Backgrounds & Mindsets | 5 backgrounds, mindsets |
| JJK 5e: Equipment & Cursed Tools | Armor, melee/ranged weapons (dollar prices converted: $100 = 1 gp), packs, cursed tools by grade |
| JJK 5e: Macros | Choose Innate Technique, Set CE Ability, Spend / Regain CE, Negative Emotion Recovery, Short Rest CE Recovery, Import / Update |
| JJK 5e: Roll Tables | **Innate Techniques (d81)**, Limb Damage, Binding Vows, Deadly Sentencing, optional-rule tables, the full CT Reversal table and the CyC draw tables |
| JJK 5e: Rules | The whole book as journals (Binding Vows, Domain Expansion, Black Flash, Limb Damage, The Zone, etc.) |

## How to build a character

0. Open the JJK panel (yin-yang button in the sheet header) and use **Point Buy** (dice button):
   every score starts at 10 and you have 27/27 points; cost table 10:0, 11:1, 12:2, 13:3, 14:5, 15:7, 16:10, 17:13, 18:17 (maximum 18). The table is editable in the module settings.
   All four numbers can be changed in the module settings. Do this before adding race, class or background.
1. Drag a **race**, a **background** (it asks for your **Mindset**) and a **class** onto the sheet. Class level-up grants HP, saves, proficiencies, skills,
   ASIs and the class features automatically.
2. At level 1 you also get **Cursed Energy (Class)**: a feature with limited uses = your CE pool.
   Maximum = class table value + the higher of WIS/CHA modifier (Support Specialist also adds proficiency).
   If your CE score is the lower one, edit the uses formula.
3. At 1st level the class asks you to choose your **Innate Technique** (or roll it on the *Innate Techniques* table
   and pick that one). The technique then grants its features through the normal level-up dialog at
   1st, 3rd, 6th, 11th and 18th level. The macro **JJK: Choose Innate Technique** still works for existing characters.
   Technique abilities you can activate are **spells** (Spells tab, section *Innate Technique*, school *Cursed Technique*):
   they use no spell slots and spend Cursed Energy from your CE bar when cast. Passive technique features stay as features.
   Dropping the technique's root feature onto a sheet also syncs the abilities for that level. Use **Sync technique**
   under **Spells** to recover missing abilities on an existing sheet. Spells also has sections for **Reverse Cursed Technique
   (RCT)** and **Reversals**, with links to their controls and the learned features.
4. At every **Ability Score Improvement** the level-up dialog also lists the JJK feats you qualify for
   (prerequisites checked); pick one and press *Take feat*, or use the system's feat browser.
   RCT feats have their own group and show the reason for a lock. Base RCT is awakened through its own progression.
   **CyC** stands for *Creeps and Curses*, the supplement. Its feats have a separate group with the same prerequisite checks.
5. Heavenly Restriction: no Cursed Energy pool; STR/DEX/CON bonuses (+2 at 1st, +1 at 5/9/13/17) and the
   unarmored AC are applied automatically; choose the Ideal (subclass) at level 3.

In the Compendium tab, open **JJK 5e V.6 → Creeps and Curses (CyC) → CyC: Creeps and Curses** to browse
the supplement by techniques, Reversals, feats and character options, or cursed tool grade. The index links
to the original entries in the module packs and shows level, recorded CE, prerequisites, or attunement where applicable.
**Rules → Cursed Technique Reversals & RCT** provides a reference table for all CT Reversals and separate tables for RCT features and feats.
**Roll Tables → Creeps and Curses (CyC)** has random draws for the two CyC techniques, CyC Reversals, feats and tools by grade.
You can also browse or draw from **Cursed Technique Reversals (All)**. Drawn results serve as references for choices that still require character prerequisites.

| Content | Folder in the original compendium |
|---|---|
| CyC techniques and their starting features | **Innate Techniques → Innate Techniques (choose at 1st level) → Creeps and Curses (CyC)** |
| All CT Reversals | **Innate Techniques → Cursed Technique Reversals**, with a **Creeps and Curses (CyC)** subfolder |
| CyC feats, Special Traits, Special Grade Boons, Heavenly Pacts, and minor/major techniques | **Feats → Feats → Creeps and Curses (CyC)** |
| CyC cursed tools | **Equipment & Cursed Tools → Creeps and Curses Tools** |
| RCT and its healing pool | **Class Features → Reverse Cursed Technique (RCT)** |
| RCT feats | **Feats → Feats → Reverse Cursed Technique (RCT) Feats** |

## Toolbar menu

One **JJK** button (yin-yang) at the bottom of the **Token controls** in the left toolbar opens a compact menu:
pick the character at the top, then panel, spend/regain CE, technique, CE ability, negative emotion, short rest,
Maximum Output, limb damage, point buy, and import (GM). Turn it off in the module settings.

The import also copies the roll tables and macros to the world sidebar (folder *JJK 5e V.6*), so tables can be
rolled directly and macros dragged to the hotbar.

## Ten Shadows shikigami

The **JJK 5e: Shikigami (Ten Shadows)** compendium has the 12 shikigami from the Ten Shadows supplement (Divine Dogs, Gama,
Nue, Great Serpent, Rabbit Escape, Mourning Tiger, Max Elephant, Round Deer, Piercing Ox, Mahoraga, Divine Dog Totality,
Chimera Agito). The import also copies them to the world (folder *JJK 5e V.6*). The Ten Shadows features *Divine Dogs*,
*Trial* and *Totality* have one summon activity per shikigami: casting it spends its CE cost and places the token with AC
and hit points scaled by your proficiency bonus. Players without permission to create tokens get them placed by the GM.

The same compendium has the other creatures the manual gives a stat block to: Ryu, Ember Insects, Polymorphic Soul Isomer, the
Yamata no Orochi of Ama ga Fuchi, Moon and Sun Dregs, Fangs and Heads of Orochi,
Yamata no Orochi, the Shikigami User companion, insect swarms and the Ootheca, the Cursed Centipede, Minor and Major Star
Shikigami, foxes and Inari, ink wolves and crows, cursed crows and the four cursed puppets. Their technique or feat has a
summon activity that spends the CE, places the tokens and gives them your proficiency bonus, hit points and save DC.

The **JJK 5e: Bestiary (Creeps and Curses)** compendium has the 22 curses and enemies of Creeps and Curses. Only the GM sees it.
Their cursed energy is spent by itself when an action of theirs has a price.

## Level up

When the XP bar is full, a **Level up!** button appears under it; it opens the normal level-up dialog (it asks which class
if you have more than one). The JJK menu also has *Level up*.

**Character tools (2.26).** In the creator: *Quick archetype* (standard array + CE ability + class), *Start at a higher level*, a technique preview and a summary with *Check character*. In the JJK menu: *Check character*, *Undo last change* (also ↶ on CE chat cards), *Rules reference* (search), and for the GM *Group rest*, *JJK table* (HP/CE/breakthroughs of the combatants) and *Sorcerer NPC with technique*. A structured multiattack rolls every attack and posts the hits and damage.

**Cursed Strike on weapons.** Characters with Cursed Strike (or Skilled / Advanced / Mastered Cursed Energy Manipulation) get a *Cursed Strike (1+ CE)* option on every melee weapon and unarmed strike: roll it after a hit and choose the CE in the scaling field (up to the proficiency bonus).

**NPC quick tools.** Under an NPC's HP: *Give cursed energy* (creates its CE pool, suggested max 3 × CR + 4), breakthroughs −/+ (GM), *RCT* (unlocks Reverse Cursed Technique) and *Multiattack* (2–8 attacks with one attack or any). Setting: *NPC quick tools*.

**Level down** (JJK strip on the sheet, or the JJK menu) removes one class level through D&D 5e's advancement manager, which undoes that level's HP, features and choices. Experience above the new level drops to its start once the change is done. A class at level 1 cannot be lowered.

## Animations

With **Sequencer** and **JB2A** active, every JJK item gets an animation theme from its technique, name and damage
type (fire, ice, lightning, water, earth, blood, shadow, void/Limitless, plants, wind, sound, stars, guns, mind,
blades, fists, barriers, healing, curses). Each theme has its own projectile, melee, impact, area (sized to the
template), cone, line and buff effect. Summons, teleports, Black Flash and Domain Expansion (a persistent aura that
ends with the domain) have their own animations. Items you set up in **Automated Animations** keep that animation instead.
Change any animation with the *Animation overrides (JSON)* setting, or turn them off per client.

## With or without Midi-QOL

| | Without Midi-QOL (native D&D 5e) | With Midi-QOL 14.7 + DAE |
|---|---|---|
| CE costs, extra CE, Maximum/Reduced Output | JJK use dialog | JJK use dialog |
| Attack, save and damage | dnd5e chat card buttons | Midi workflow (automatic) |
| Effect flags (advantage, fail, crit, DR, super saver…) | Applied by JJK to native rolls | Applied by Midi |
| Repeat saves / damage each turn | GM card at the start or end of the turn | Midi OverTime |
| Domain sure-hit | Attack bonus, no fumble; save reminder | Targets hit / fail automatically |
| Reactions | Taken from the sheet or chat | Midi reaction prompts |

The JJK health check (GM center) warns when Midi-QOL is on without DAE, when Midi 14.7 runs on dnd5e older than 6.1,
or when DAE is older than 14.6.11.

## Domain Expansion sure-hit

While your lethal domain is open, attack rolls of your innate technique features get a *Sure hit* bonus and
cannot fumble, as the rules say. Saves still show the sure-hit reminder for the GM.

## Cursed Energy automation

Technique and class features that state a fixed cost ("as an action for 3 cursed energy") have one activity per
cost (e.g. *Action (3 CE)*, *Reaction (2 CE)*). When used, the cost is deducted from the actor's Cursed Energy pool
and the use is blocked if there is not enough CE. Variable costs ("up to your CE modifier", "1d12 per extra CE") use
the scaling field of the use dialog: each step spends the extra CE and adds the dice, capped as the manual says.
Discounts from features you own (Floating Tool Improvement, Digestion, Perfected Teleport…) apply by themselves.
Anything else can be spent by hand: click the uses on the Cursed Energy feature, or run in a macro:

```js
const api = game.modules.get("jjk5e").api;
await api.spendCE(token.actor, 4, "Reinforcement");   // spend 4
await api.regainCE(token.actor, 2);                    // regain 2 (e.g. short rest hit dice)
```

Both behaviours can be switched off in the module settings.

## Updating items already on characters

Items on a character are copies: a module update fixes the compendium, not those copies.
Each compendium item carries an automation revision (`flags.jjk5e.rev`).

- After an update, the GM gets a chat message if some actors have outdated JJK items.
- **Settings → JJK 5e → Update automation** updates every actor in the world.
- The ⟳ button in a character's JJK panel updates that character only.
- Macro or console: `game.modules.get("jjk5e").api.updateAutomation(actor)`.

Kept on each item: uses spent, quantity, equipped/attuned, advancement choices, personal shikigami and the chosen CE ability.
Replaced: activities, effects, description and JJK flags.

## JJK panel and token bar

- Every character sheet gets a **JJK** button in its header (or run the macro *JJK: Open Panel*). The panel shows:
  Cursed Energy bar (−1 / +1 / spend / regain / Negative Emotion / short rest), technique and CE ability,
  Domain / Burnout / The Zone / pending Black Flash, Maximum & Reduced Output, Soul Awareness, Limb Damage and Summons.
- The CE pool is mirrored into an actor resource (tertiary by default, see settings) and used as the token's second bar
  when that bar is free. Editing the bar on the token updates the pool and vice versa.

## Automated rules

**Techniques, feats and features**
- Activities built from the text: saving throws (DC = 8 + PB + CE modifier), Cursed Energy attacks, damage,
  healing / temporary HP, area templates, range and duration.
- Damage that grows with level ("increases to 1d8 at 3rd level…") is updated automatically on level-up.
- Fixed CE costs are spent automatically; "for every CE" costs use the scaling field of the use dialog
  (base cost + 1 CE per step), e.g. *Cursed Strike*, *Kirin*, *Reverse Cursed Technique*.
- **CE ability**: the macro *Set Cursed Energy Ability* (asked automatically by *Choose Innate Technique*) fixes the
  CE pool to WIS or CHA and sets the sheet's spellcasting ability, used for CE save DCs and attacks.

**Breakthroughs and domains**
- **Black Flash**: on a melee critical hit the module rolls the d20; on success it posts the result and applies or
  stacks **The Zone** (+1 crit range per stack, Black Flash range included), removes Technique Burnout, refills the
  RCT healing pool and lowers Reduced Output by 1, once per breakthrough. Awakening RCT also grants The Zone.
- **Domain Expansion**: *Expand Domain (20 CE)* activity with the 175-ft template. Using it adds a 1-minute effect;
  delete that effect when the domain closes and **Technique Burnout** is applied (2 exhaustion, technique
  features blocked until you delete it or land a Black Flash).
- *Reverse Cursed Technique (Healing Pool)* and *Cursed Strike* / *Cursesight* (offered as optional at level 1).

**Feats (Innate Technique, Cursed Energy and the rest)**
- **Prerequisites** are checked when a feat is added: missing features, CE score, level or skill trigger a warning.
- **Modifier reminders**: using a technique feature posts in the chat the feats you own that modify it
  (e.g. *Double Up* when you use *Kaichi*).
- **Extra CE costs** ("for an additional 3 CE…") are their own *Extra (N CE)* activities: one click pays them.
- **Conditions** that techniques and feats impose (frightened, stunned, restrained, poisoned, prone…) are effects you
  can apply to the targets from the chat card.
- **Rider damage / temporary HP** ("additional fire damage equal to your proficiency bonus") get their own roll.
- **Passive bonuses** (resistances, speed, AC, senses, skills, HP, ability scores) are effects; conditional ones are
  disabled *toggle* effects you switch on when they apply.
- Cursed Energy feats: *Cursed Energy Trait / Mastery* (enable the chosen option; Rough / Elemental bonuses are added
  to Cursed Strike and Cursed Energy Slash automatically, Smooth gives AC/speed/damage reduction, Elemental riders apply
  their conditions), *Curse Enhanced Body* (AC + CE mod, halved with Unarmored Defense), *Immense* (+1 CE score and
  + CE mod to the pool), *Bottomless* (+2 CE per level), *Malevolent* (WIS save, 100-ft area, frightened + penalty),
  *Blessed by Black Sparks* (+3 Black Flash range), *Cursed Enhancement / Imbuement* (scaled CE costs).

**Character building**
- Feats with an ability increase or proficiencies (Athlete, Resilient, Skilled, Weapon Expert, Lightly Armored…) ask for
  the choice when added (dnd5e advancement).
- Backgrounds offer their feat category (e.g. *Clan Sorcerer → Innate Technique feat*) and their tool proficiency.
- Heavenly Restriction: Fighting Style (level 2) and Improved Fighting Style (level 14) are chosen from items with their
  effects (Archery +2 ranged attack, Blind Fighting blindsight, Dueling toggle…). Body Improvements check body points
  (= HR level, + Peak Form), the per-category limit (ability modifier) and their prerequisites. *Fighting Initiate* and
  *Peak Form* offer the matching choice.
- Mindsets: *Use Inspiration* activity (spends the sheet's inspiration; blocked if you have none).
- Races: Sumerian (Deskunte, Rumelian, Shaama) from Creeps and Curses; Cursed Spirit immunity to nonmagical B/P/S.

**Class features**
- *Innate Technique* opens the technique chooser. *Focus* and *Vengeful Fury* switch on all their linked effects
  (resistances, damage reduction, extra critical dice from Immense Anger / Follow Your Wrath, necrotic resistance from
  Curse Resistance) for 1 minute (Endless Focus: until ended). *Reckless Blows* gives advantage on melee attacks for the turn.
- *Brutal Blows* / *Weapon Specialist* add critical dice by level; *Steel Spirit* gives all saving throws;
  *Unstoppable* (Warrior) has 1–2 rerolls; *Quick Recovery* is a CE recovery pool; *Sorcerous Restoration* adds 4 CE on
  each short rest; *Lock In*, *Sharp Eyes*, *Unerring Blows* have their rolls / uses.

**Equipment**
- The full Creeps and Curses cursed tool compendium (79 tools by grade): weapons with their base stats and +bonus,
  potions that heal and are consumed, wearable items as equipment, activities and CE costs from their text.

**Combat extras**
- **Black Flash ×3**: after a successful Black Flash the next critical damage roll uses 3× dice automatically.
- **The Zone** gives advantage on attack rolls (setting) on top of the crit / Black Flash range.
- **Domain sure-hit**: while your domain is open, technique attacks and saves post a sure-hit reminder.
- **Maximum Output** (Sealed Ink Actions and JJK panel): select an activity or enter its highest CE cost before
  reductions, then choose one benefit. Compatible D&D5e activities apply range, duration, damage dice, attack bonus
  and save DC benefits and pay the CE cost and surcharge together. Shikigami created during the native activity use can
  gain HP, size with a necrotic die, or an attack bonus. The assisted mode covers other values, activities without native
  support and placement from an existing chat card. A second paid use in the same round, or a use while an amplified
  technique remains active, checks CE against DC 15 + 2 per Reduced Output level.
- **Reduced Output**: caps CE use before discounts, lowers formula-based CE scaling, reduces eligible damage dice,
  and shortens distances and durations in activities and scripted effects such as Curtains, Glass Box and the
  anti-domain wards. The Sealed Ink sheet shows the current penalties. Black Flash removes one level.
- **Vairocana:** Chaos resolves the original 100-entry table in chat. Mandala chooses a result up to 90 at initiative
  20 and lists eligible selected creatures. The module handles bonus rolls, table choices, immediate damage rolls and
  compatible self effects. The GM resolves outcomes that depend on terrain, random targets, spell variants or
  narrative decisions. [Chaos Table](https://docs.google.com/document/d/1qVSMINzxhL8WHGkR7Mp3D1XgI6o7Xnps1-t0R2NYmeY/edit)
- **Domain expansion blast**: from the opening card or Domain HUD, the GM targets the creatures in the opening area
  that the caster did not trap. Enter objects struck and wall pins per creature. The module applies bludgeoning damage,
  pushes tokens with a clear path to the barrier edge, and marks wall pins until shrink or closure. The GM places
  creatures where the path is obstructed and tracks suffocation.
- **Soul Awareness**: level tracker with an effect listing the unlocked abilities.
- **Limb Damage**: thresholds (CON mod × level, ×2 for torso / head) and Broken / Lost effects (half speed for legs,
  half max HP for a broken torso, unconscious / dead for the head); *Roll limb* draws the Limb Damage table.
- **Summons**: type a name (e.g. *Ink Wolf*, *Wolf*, or any actor in a world folder named "JJK Shikigami") and the
  token appears next to yours; the GM must be online. The creature is taken from your actors or from the SRD
  compendium (imported into the "JJK Summons" folder). Creatures without a stat block in the manual or the SRD (e.g. the
  Greater Ink Wolf) are yours to create in "JJK Shikigami".
- Domain, Technique Burnout and The Zone end on their own when their duration runs out (or via Times Up if active).

**Classes and races**
- Unarmed Strike per class using the class damage die (Juggernaut, Scout, Shikigami User, Warrior, HR).
- Scout speed bonus and HR Unarmored Movement follow the class table automatically.

- Race ability score increases, skill/weapon proficiencies, poison resistance/immunities.
- Unarmored Defense (10 + DEX + CON), Hard Shell (14 + CON), Integrated Armor (+1 AC), Defensive weapons (+1 AC).
- Durable Body / Strong Constitution HP per level, Powerful Build, Honed Instincts (advantage on initiative).
- Juggernaut *Focus*: a disabled effect on the feature; enable it while focused for B/P/S resistance.
- Juggernaut *Unstoppable* (+4 STR/CON at 20).

## Summoning Manager and binding vows (2.22)

**Summoning Manager.** Every summon is recorded with its summoner and its technique, whether it comes from dnd5e or from the module. Open it from the JJK panel or the sheet bar. The GM view (GM tab → Summoning Manager) shows every active summon in the world, finds broken records and repairs them.

Summons end on their own when one of these happens:
- their duration runs out;
- combat ends, if the technique says so;
- a long rest, if the technique says so;
- their summoner dies;
- they can no longer pay their CE upkeep.

dnd5e ends concentration summons. Details: `docs/design/advanced-summoning-engine.md`.

**Binding vows.**
- Each vow has a state, a history and optional rules the module watches: harming a partner, using the technique, opening a domain, a summon being destroyed, hit points, time…
- A rule never punishes on its own. It raises a possible breach that the GM confirms or dismisses in the **Vow Manager**.
- With the *Binding vows need GM approval* setting, a player's vow waits for the GM. A mutual vow then waits for the other player's acceptance.
- The approval is stored where only GMs can write, so a vow edited afterwards stops applying until it is approved again.

Details: `docs/design/advanced-binding-vow-engine.md`.

## Breakthroughs and barriers (2.23)

**Breakthrough Manager** (Sealed Ink → Progression → Breakthroughs, or JJK panel → Breakthrough Manager). It shows:
- total breakthroughs and Black Flashes;
- critical range and Black Flash range, and the chance per melee attack;
- The Zone (stacks and time left);
- RCT state and healing pool;
- Awakened Understanding tiers (acquired, eligible, locked), with what is missing;
- the full history of breakthroughs.

Every breakthrough is recorded once, with an id. A reload, a repeated hook or a double click never counts twice or repeats The Zone's recoveries.

The GM can:
- record an earlier breakthrough;
- correct the total (the correction is recorded);
- offer Awakened Understanding;
- send the near-death RCT card;
- repair a record (repairs never grant anything).

**Barrier Manager** (JJK panel → Barrier Manager):
- **Basic Curtain.** Using the activity raises the Curtain: hit points, AC, immunities, duration, and extra CE for more minutes and hit points. A Curtain bigger than the map keeps its real 2165 ft radius; only its drawing is clipped.
- **Dark Cube.** Using it creates the cube as a barrier (AC = CE save DC + 5, HP = proficiency × 2 × CE modifier, immune to psychic and poison). With Black Box Reinforcement, each extra CE is a reinforcement you split between Toughness (−1 damage taken) and Size (+5 ft per 2, up to 20 ft); the rest is Persistence (+10 HP, +1 AC per 2, +1 minute per 3).
- **Glass Box.** The cube is created the same way; with Glass Weakening you choose weakenings (2 CE each). At 0 HP it shatters once and its owner gets the Shatter button.
- **Physical barriers** are sealed by default: only their owner crosses until rules are added. Raising a Curtain asks who may cross (only you, your allies, everyone). The GM's client also checks every player move and puts back a token that crossed anyway. Rules let creatures in or keep them in or out. The check follows the whole path, the height of the dome and teleports. Zones such as Simple Domain and Hollow Wicker Basket never block movement.
- **Barrier Intruder.** From outside, it opens one entry, and the creator is told. From inside, it changes who may enter or leave. The GM rolls.
- **Attacks and damage.** The GM resolves them. Immunities apply, and a barrier is destroyed exactly once, even if two players hit it at the same moment.
- **Incomplete Domain.** "Close incomplete domain with walls" checks that the walls surround it and creates the enclosure with the material's stats.
- **GM designer.** It makes Pure Barriers (with the Pure Barrier optional rule on, an authorised creature inside casts a Curtain for 1 CE), the structure that closes an Incomplete Domain, and custom barriers, marked homebrew.
- **Binding vows** can carry barrier terms (HP, AC, radius, minutes). They apply while the vow is active and approved, and are removed when it ends.

Details and rule sources: `docs/design/breakthrough-and-barrier-engines.md`. Live check guides: `docs/testing/live-2.23.md` and `docs/testing/live-2.24.md`.

## Creeps and Curses notes

- Special Traits: add every tier you reach (Dormant 1, Stirring 6, Awakened 14); HP, ability, speed, senses and
  resistance bonuses are automated per tier.
- *Unkillable* (+50 HP) and *Unending Cursed Energy Reserves* (+20 CE max, added to your CE pool) are automated.
- Sealed Ink → Technique → Reversals lists the character's reversals and their requirements. The matching reversal items are added automatically once the character has Reverse Cursed Technique, the Cursed Technique Reversal feat and the required level. The GM can grant the feat from this window.
- The Vairocana Chaos Table is not part of V.3.1. Curse stat blocks (Chapter 2) are not included.

## Known limits

- Without Midi-QOL, sure-hit saves are a reminder: apply the failed saves from the chat card.
- Some rules need the GM's judgment and stay manual (which stolen ability Voracity takes, witnessing a miracle,
  redirecting attacks, puppets, stars and foxes as actors, Cursed Doll's shared saving throws). The
  [audit handoffs](docs/INNATE_SPELL_AUDIT_HANDOFFS.md) list them per technique.
- Cursed Doll Transformation shares damage when the GM applies the damage to the caster.
- Black Flash ignoring resistances and arm-limb disadvantage are reminders, not mechanics.
- Effects end through Foundry 14 durations, DAE or the module's own expiry (setting *Expire JJK effects*); without them,
  remove long effects by hand.
- The rules are checked with 1614 automated tests (2.94.0), not yet in a live game: report anything that looks off.
- Handguns are martial weapons: new Scouts, Strategists, Shikigami Users and Support Specialists are proficient with
  them (3.25). On characters made before, tick "Proficient" on the weapon by hand.
- Human ASI is 7 points with a cap of 2: pick +2 for one ability and +1 for each of the others.
- Prices in gp follow the book's conversion table ($1 = 1 cp, $10 = 1 sp, $100 = 1 gp).

## Languages

Interface (panel, notifications, settings, dialogs) in English and Spanish, following Foundry's language setting.

**Bilingual manual.** The *JJK 5e: Rules* compendium keeps the original English journals and adds a parallel
**Manual (Español)** folder with the general rules translated (character creation, races, classes, background &
mindset, equipment, Intricacies of Sorcery).

**Compendium language.** Setting *Compendium language* (Auto / English / Español). In Spanish, classes, races,
backgrounds and mindsets get Spanish names and descriptions; class features get Spanish names. The English name is
kept in `flags.jjk5e.originalName`, so prerequisites and automation work in either language. Changing the setting
asks to re-import. Techniques, feats, equipment and class-feature descriptions are still English (next batches).

**Technique tables (2.93–2.94).** In Spanish, technique action names and technique automation notes are translated
in the panel, the quick guide, the item sheet and chat reminders. Class-feature and feat notes, and proper effect
names such as *Nauseated (Antigravity)*, are still English.
Game content (items, journal) stays in English, as in the original book.

## License

CC BY-NC-SA 4.0 — see `LICENSE.txt`. Non-commercial use only.

The icons (`icons/`) and the creature tokens (`icons/tokens/`) are original drawings made by `tools/build-icons.mjs` and
`tools/build-tokens.mjs`; `icons/ICONS.tsv` lists each icon's family and drawing. The small glyphs of the interface come from
**Font Awesome Free** by Fonticons, Inc. (CC BY 4.0, https://fontawesome.com/license/free), included with Foundry.

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available
at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons
Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode. It covers the base
statistics of the wolf, the giant eagle and the raven used by *Ink Wolf*, *Ink Crow* and *Cursed Crow*, which were modified.


## History

Older release notes, kept for reference. The full list is in [CHANGELOG.md](CHANGELOG.md).

### Work, missions and inventory in 2.35.2

The GM can enable **Ways to Make Money** in the JJK optional rules. Select your character and open
**Sorcerer Career** (Alt+C) → **Work** to record jobs and review the balance and last 50 transactions.
The GM sets weekly pay and tracks which in-game week is being paid. Tool Maker sales use the item's
current price and remove one unit. Successful promotion trials require a grade 1 escort.

Back up your world before using **Update automation** on existing characters. Test the revised
Shikigami Feed, Curse Detector and Lesser Warding Talisman on a copy first.
For versions 3.26 and 3.27, follow the [20-minute live test (Spanish)](docs/testing/prueba-en-vivo-3-27.md).
Version 3.28 adds a [10-minute test of its techniques and tokens](docs/testing/prueba-en-vivo-3-28.md).
Version 3.29 adds a [10-minute test of pushes, rerolls and difficult terrain](docs/testing/prueba-en-vivo-3-29.md).
Version 3.30 adds a [15-minute test of turn limits, counters and feats](docs/testing/prueba-en-vivo-3-30.md).

Version 3.31 adds a [10-minute test of Reduced Output and effects that end during combat](docs/testing/prueba-en-vivo-3-31.md).

Version 3.32 adds a [10-minute multiplayer test](docs/testing/prueba-en-vivo-3-32.md): double clicks, two owners, two GMs and exact undo.

Version 3.33 adds a [15-minute test of Infinity, Light Constructs and the taming ritual](docs/testing/prueba-en-vivo-3-33.md).

Version 3.34 adds a [10-minute test of Blood Bags and shared uses](docs/testing/prueba-en-vivo-3-34.md).

Version 3.35 adds a [15-minute test of feats that use your weapon or turn themselves on](docs/testing/prueba-en-vivo-3-35.md).

Version 3.36 adds a [15-minute test of domain clashes and healing receipts](docs/testing/prueba-en-vivo-3-36.md).

Version 3.37 adds hexagons, heights, big tokens and several creatures in a line to pushes and pulls, and stops undone moves from firing the same trap twice.

Version 3.38 adds a light-visuals setting for modest computers and removes most of the screen measuring and some of the writes during combat.

Version 3.39 adds what is running, a preview of the cost and effect of each action, and the history of actions, energy and rests to the combat panel and HUD.

Version 3.40 adds an inspector for one actor with repairs that can be undone, seeded ten-round combats in the emulator and a universal audit.

Version 3.41 adds a full audit: missing Blood Manipulation texts restored, dialogs and tables that lost their layout fixed, a clearer integration report and new automatic checks for texts, dialogs and chat cards.

Version 3.42 adds the technique actions that need a state first now have their own scenarios; The Fever, extra actions, Blind Luck, Eight Heads, Teleportation and the shikigami fusions are fixed.

Version 3.43 adds Fate now works: linked creatures, all seven Fates, fate points, Destined Foe, Freedom, Destined One and Web of Fate.

Version 3.44 adds every domain announces its initiative 20 and aims for you; Construct, Projection, Bloodbath, Depletion Zone, five reactions to damage and other features are complete.

Version 3.45 adds 27 more techniques and feats are complete, among them Invert Causality, Cursed Shield, Hollow Purple, Refined Domain and two Heavenly Pacts.

Version 3.46 adds automation for Ten Shadows, Vengeful Spirit Manipulation, Limitless, Dark and Light and Maximum: Uzumaki, with live panels for shikigami and light constructs.

Version 3.47 adds automation for Puppet Manipulation, Clone, Cursed Corpse Creation, Seance, Dark Claw and 20 feats.

Version 3.48 adds rolled grapples and shoves, the shared damage of the Cursed Centipede, and automation for 8 techniques and 15 feats.

Version 3.49 adds attack rolls through the shadow, reversals that ask for their choices, and a window for whatever keeps you standing at 0 hit points.

Version 3.50 adds cursed tools and items that act by themselves, the collisions of Sky Destruction, the explosions of Living Bomb and the vibes of Emotional Melodies.

Version 3.51 adds the audit of the 81 innate techniques and their reversals: domains that act while they are open, auras, temporary cursed energy and the dice of the manual.

Version 3.52 adds a button that undoes a whole use (energy, hit points, effects, summons and domain) and a lighter JJK card on the sheet.

Version 3.53 adds corrected results after a reroll, reactions offered when their moment comes, and about 30 more automated traits.

Version 3.54 adds undo that survives later damage, rests and reloads; chat buttons that work once; no zones or effects left behind.

Version 3.55 adds a map picker for teleports and short moves, areas that hurt by themselves, a complete Ten Shadows and Limitless, borrowed bodies and spells taught by feats.

Version 3.56 adds feats that check their requirements and repetitions, pacts and constraints chosen from their tables, and nine feats that now work.

Version 3.57 adds reactions offered at their moment in one card and one window, applied to the attack, save or damage that called them. It also makes about 20 traits work whose button only spent energy.

Version 3.57.1 makes the damage rules work with Midi-QOL: ignored resistances, doubled blows, shared damage and the rest that depend on what the hit comes from.

Version 3.57.2 gives every treatment of Reverse Cursed Technique the same actions, measures the touch, and keeps what took each limb.

Version 3.58 renews the effect of a feature that is used again instead of adding a second one with Midi-QOL, offers one more reaction, and adds live tests for the combat engine.

Version 3.71.0 reviews where the area of every technique goes: points of the map, ground that stays, walls and volcanoes that you can aim, and barriers that rise where you place them. See the [live test guide](docs/testing/prueba-en-vivo-3-71.md) (Spanish).

Version 3.68.1 fixes what dnd5e 6 and Midi-QOL write in another way: enhanced weapons had no bonus, and techniques with concentration lost the numbers of their caster. See the [live test guide](docs/testing/prueba-en-vivo-3-68-1.md) (Spanish).

Version 3.68 puts the weapons that techniques make (gavel, Regalia, claws, Blood Edge and more) in the inventory, keeps count of semi-cursed tools, and draws domain clashes on the map. See the [live test guide](docs/testing/prueba-en-vivo-3-68.md) (Spanish).

Version 3.67 follows the names and rules that Midi-QOL 14.7 and dnd5e 6 really read: 50 advantages and disadvantages on saves and checks did nothing with Midi-QOL. See the [live test guide](docs/testing/prueba-en-vivo-3-67.md) (Spanish).

Version 3.66 ends every effect on the turn that the manual says. Until now, many lasted one or two rounds too many in Foundry 14. See the [live test guide](docs/testing/prueba-en-vivo-3-66.md).

Version 3.63 looks for features that say "choose one of these" and left every option on the sheet: 19 of them now ask and keep only what you chose, and Dark Claw refuses the claws that you did not choose. See the [live test guide](docs/testing/prueba-en-vivo-3-63.md).

Version 3.62 adds the 22 creatures of Creeps and Curses, the summons that the manuals print as pictures (Ryu, Ember Insects, Polymorphic Soul Isomer and the Orochi of Ama ga Fuchi), three cursed tools and a picture of your own for your domain. Version 3.61 automates more uses that ended at the table: Requiem of Retrograde, Deconstruction, the cursed corpse workshop and Cursed Lover, among others. Version 3.60.4 measures every rule in feet on maps in metres and brings back a summoned creature that was deleted. Version 3.60.3 corrects the AC of the wings of Alteration. Version 3.60.2 also updates the melee weapons of old sheets. Version 3.60.1 was read against the newest versions of the table's modules and lets a caster with a copy of Multilevel Tokens open its domain. Version 3.60 follows the order of the stars of Love Rendezvous, reverses pseudo-domains with Star Guardian, turns you into a devoured creature, shapes the companion of a Shikigami User, and plays the Jackpots of Joint Bankruptcy. Version 3.59 puts what a feature makes on the map as a token with its own armor class and hit points, and gives a result to the uses that only left a mark: escapes, mounts, sundered items, orbs and backup bodies.

See the [catalog review and Foundry checklist](docs/REVISION_CATALOGO_2_35_2.md) for coverage.

### What's new in 2.33

- **Midi-QOL and DAE are required since 2.59.5.** Native handling remains in the code for recovery and tests.
- **Verified with Foundry 14.371, dnd5e 6.1.2, Midi-QOL 14.7.2 and DAE 14.6.11.**
- **BG3 Inspired HUD – D&D5e** (with its Core) is the required action HUD, replacing Argon and Token Action HUD.
- **Sheet Tailor: Character Sheet Editor** (formerly Freeform Sheets, 0.7) is supported: its roll picker gets a
  *Jujutsu Kaisen* group and its data paths list Cursed Energy (2.33.3).
- **Technique audit.** All 81 techniques, their CT Reversals and technique feats were checked against V.6, CT Reversals
  and Creeps and Curses: CE costs, extra-CE caps (dnd5e 6.1 counts the cap as 1 + extra CE), dice by level, ranges,
  durations and action types. Rules that used to be left to the GM are now automated: Dismantle's critical range and
  advantage, week-long Teleport marks, Divebomb's straight-line damage, Fortissimo, Cursed Doll Transformation's shared
  damage, Fa Jin charges, Digestion and Perfected Teleport discounts, Maximum: Blitz and more. Details per technique:
  [audit handoffs](docs/INNATE_SPELL_AUDIT_HANDOFFS.md).

## v1.11 — Vows, career, sheet bar, hotbar

- **Binding vows** (*JJK: Binding Vows* macro, menu, sheet bar): templates from the manual (Overtime, Revealing
  One's Hand, Mind Over Matter, Immediate Activation, Favorite Enemy, Master and Servant, Taming) or custom vows.
  Optional automatic modifiers become an Active Effect (attack, damage, technique DC, AC, speed, saves, checks,
  maximum CE). Limit = proficiency bonus (warning only). Lock until long rest / GM unlock, end on combat end.
  Breaking a mutual vow applies 5 exhaustion levels or rolls the misfortune table (penalties applied automatically).
- **Sorcerer career** (*JJK: Sorcerer Career*): grade 4 → special; promotion to grade 2/1 needs two grade 1
  recommendations, semi-grade, and 3 passed trial missions. History log.
- **Mission generator** (GM): grade, team, trial flag; creates a journal in *JJK Missions*, assigns it and suggests pay.
- **Reputation** with 8 factions (−5 to +5).
- **Sheet bar**: CE with +/−, grade badge, active vows, panel, technique, short rest and hotbar buttons.
- **JJK hotbar**: one click puts technique and CE abilities on a hotbar page (default 5); optional auto-refill.
- **Turn summary**: whispers CE, active vows and forms at the start of your turn.


## v1.12 — Domains, clashes, curses, dice

- **Domain zone**: opening a domain draws a 175-ft Region (or a circle template) on the map; it disappears when the
  domain closes. Sure hit only applies to targets inside.
- **Barrier**: HP = 10 × CE modifier + refinement, AC = 10 + CE modifier + 1 per 100 refinement. Domain HUD to damage it
  (double from outside except psychic, half from inside; flipped/balanced modes at 100+ refinement), find the weak spot
  (Perception DC 30), close it. At 0 HP the domain breaks and Technique Burnout applies.
- **Domain clash**: automatic when a second domain opens on the scene. Refinement difference sets the rounds
  (table from the manual); the loser shrinks 15 ft per round and breaks; sure hit negated until it ends. Equal
  refinement: flat DC 15 at 1/3 HP.
- **Curse generator** (GM): grade + kind → NPC with stats by CR, manual traits (nonmagical physical immunity,
  radiant vulnerability and permeability at grade 3–4, technique with save/damage enrichers from grade 1).
  Missions can create their curse automatically.
- **Dice So Nice**: JJK colorsets; technique dice purple, gold inside a domain, black/red on a Black Flash.


## v1.13 — Fixes for dnd5e 6 / Foundry 14, shortcuts

- Technique Burnout now adds real exhaustion levels (dnd5e 6 ignores effect changes on exhaustion) and removes them
  when it ends.
- Foundry 14 disables expired effects instead of deleting them: JJK domain/burnout/zone effects are now deleted so
  the domain zone, burnout and clashes clean up.
- Domain zone uses the Foundry 14 `circle` region shape (ellipse on 13). Midi-QOL sure hit respects clashes and
  targets outside the domain. Dice So Nice reads the item from dnd5e 6 chat messages.
- **GM Dashboard (2.74.0)** — Press **J** and choose **GM Dashboard · JJK** to manage characters, effects, vows, domains, summons, reputation, XP, refinement training and missions. The Combat view keeps the quick table. See the [Spanish guide](docs/GM-DASHBOARD.md) for history and undo limits.
- **Keyboard shortcuts** (Configure Controls → JJK 5e): J menu, Shift+J panel, Alt+− / Alt+= spend/regain 1 CE,
  Alt+G spend amount, Alt+V vows, Alt+C career, Alt+B domain, Alt+T technique, Alt+H hotbar, Alt+M mission (GM),
  Alt+K curse (GM).
- **Token HUD**: yin-yang button with current CE — click opens the panel, right click −1 CE, Shift+right click +1 CE.

### Recommended modules (Foundry 14)
Sequencer + JB2A (animations), Dice So Nice, Visual Active Effects, Bar Brawl, BG3 Inspired HUD – D&D5e (with its Core),
Monk's TokenBar, Carousel Combat Tracker, Tidy 5e Sheets, Sheet Tailor (freeform sheets), FXMaster and Automated Animations. Midi-QOL + DAE add full combat
automation but are not required. Token Action HUD and Argon still get the JJK group and CE meter if you already use them,
but they are no longer recommended. Quench is no longer maintained: use *Module self-test* instead.

### Setup and health check (2.14)
- **Set up JJK 5e** (module settings, GM center): a three-question quick setup (automation, visuals, CE visibility) and
  every JJK setting grouped by feature.
- **JJK health check** (GM): compatibility of Midi-QOL, DAE, dnd5e and Foundry versions, stuck domains, domain leftovers,
  pending CE, outdated items and sorcerers without a CE pool, with one-click fixes where possible. At startup the GM gets
  one whispered card when a new warning appears, and a what's-new card after each update.
- **Automation seal**: the stamp button in a JJK item sheet's header says whether the item matches the compendium and
  opens the update.
- **Screen shake** (client setting): Black Flash, domain opening and domain clashes use Foundry 14's core
  `CanvasShakeEffect`, only on the scene where they happen and never with reduced motion.

## v1.23.0 audit-hardening update

This release corrects several critical V.6 / Creeps and Curses mismatches but **does not provide comprehensive automation of every feat, technique, domain or special trait**. See `CHANGELOG.md` for exact fixes and outstanding items.

**New world settings:** `strictPrereqs` enforces feat requirements for non-GM players. `playerGMRequests` is **disabled by default** because remote socket requests cannot independently authenticate the sender. When manually enabled, each supported request still requires explicit GM approval; the alleged username supplied by a client is **not verified**. For security, prefer having the GM perform privileged operations directly.

**Fractional CE:** Six Eyes discounts are tracked through a `flags.jjk5e.fractionalSpent` value on the Cursed Energy pool item, because D&D5e 6.1 uses are integer-only. Do not manually edit the item-use counter without checking the fractional flag.

**Compendium corrections:** Overgeneration, Cursed Lover (Dormant), and Partial Manifestation are synchronized in both source packs and JSON fallback. Other Creeps and Curses mechanics require additional implementation.

**Testing:** `node --test tests/*.test.mjs`. Without Foundry: `node tools/emulator/emu.mjs` (use an activity, level up, render a sheet, Midi-QOL workflows) and `node tools/emulator/audit.mjs` (full audit); see `tools/emulator/README.md`. GitHub Actions validates source JSON and rebuilds compendiums. These tests do **not** replace live tests in Foundry V14 with two player clients and optional integrations.

**Important outstanding work:** tests with Foundry and optional integrations for Maximum Output, Chaos, three-plus
domain countdowns and the expansion blast. Other bespoke technique behaviors and supplement-specific effects need
individual rule verification and may use GM adjudication.

## v1.24.0 — Auditoría de los 360 spells innatos

La [auditoría detallada por técnica y spell](docs/INNATE_SPELL_AUDIT.md) registra la cobertura mecánica observada para cada una de las 81 técnicas con spells. Para regenerarla: `node tools/audit-techniques.mjs --write`. Para verificarla: `node tools/audit-techniques.mjs --check`.

Las etiquetas del informe indican **riesgo de implementación**, no pruebas de ejecución. Un spell puede tener tirada, daño y costo configurados y aun así requerir lógica especial para ser fiel a V.6. Por ello no debe considerarse completamente automatizado solo por aparecer como `mechanics-present`.

Correcciones específicas: Flowing Red Scale y Golden Week activan bonificaciones mecánicas de CA y velocidad; Manji Kick aplica Stunned; Unrelenting Fury conecta daño y Prone a la salvación; Collective Will dispone de 8 usos y tirada de reemplazo; Cursed Centipede y Major Star Shikigami tienen sus activaciones corregidas. **No** están resueltos automáticamente el turno adicional, todas las tiradas de ventaja, la gestión completa de invocaciones ni el resto de técnicas especiales. La revisión y pruebas de cada efecto deben continuar para certificar el conjunto.

## Sealed Ink — actor workspaces (development)
Sealed Ink character and NPC sheets gain a two-column owner workspace with compact mode, local ordering, resources and shortcuts; the native form below remains the source of truth for editing, drag/drop, advancement and contextual activity use. No universal CE transfer or supernatural storage is added. Reduced-motion and per-client fallback remain available.
