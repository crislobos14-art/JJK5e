# Live check in Foundry — 2.24.0 (about 20 minutes)

The automated tests run against an in-memory mock of Foundry. This guide covers what only a real world can show. Write each result (ok, or fails plus what you saw) in Issue #23.

First run the 2.23 guide ([live-2.23.md](live-2.23.md)): it has never been run in a real world.

## Before you start

You need:

- Foundry v14, dnd5e 5 or 6, and JJK5e 2.24.0.
- Two windows: the **GM**, and **player A** who owns a sorcerer.
- Each block below is run once with Midi-QOL off. Where it says so, also run it once with Midi-QOL on.

## 1. Domain barrier marker (3 min)

1. Open a domain with a barrier. In the domain window, the GM presses **Create selectable barrier marker**.
   - **Expect:** one token at the edge of the domain with the barrier's HP. The button no longer says "experimental".
2. Player A targets the marker and uses **Attack the selected barrier**. Then the GM confirms.
   - **Expect:** the barrier loses HP, and so does the marker.
3. The GM applies 10 damage to the marker from a damage card.
   - **Expect:** the barrier loses 10 HP (or 20 if its outside is the vulnerable side), and the marker shows the same value.
4. The GM heals the marker.
   - **Expect:** nothing changes.
5. Close the domain.
   - **Expect:** the marker disappears.

## 2. Settings that are off by default (6 min)

**A. CE transactions with GM authority.** Turn on *Settings → CE transactions with GM authority*, then reload.

1. Player A uses a technique that costs CE.
   - **Expect:** the CE goes down once, and the GM center shows no pending transactions.
2. Repeat with Midi-QOL on.
3. Close the player's window while a technique is being used, then reopen it.
   - **Expect:** the GM's integration report lists the interrupted use, and the CE is not charged twice.

**B. Binding vows need GM approval.** Turn on *Binding vows require GM approval*.

1. Player A creates a vow.
   - **Expect:** it is "pending", and its effects do not apply.
2. The GM approves it.
   - **Expect:** the effects apply.
3. The GM revokes it.
   - **Expect:** the effects are removed.

## 3. Technique passives (10 min)

| Feature | Steps | Expect |
|---|---|---|
| Grape Choux | Granite Blast → split blast, without the feature and then with it | Without the feature, a warning and no CE spent. With it, it works. |
| Eternal Flames (level 6) | Ignition at 3 CE, then a melee weapon attack that misses by 1–2 | A roll card "Eternal Flames … half". A hit against a fire-resistant target deals full fire damage. |
| Three is a Crowd | Create a clone, then reduce it to 0 HP | The creator regains 1 CE, and only once. |
| Iron Chords | Look at Vocal cords in the JJK panel | Maximum = half your maximum HP, rounded up. |
| Splurge (in combat) | Recreation, then Recreation again in the same turn | Allowed up to your proficiency bonus, then blocked. |
| Black Box Reinforcement | Dark Cube with 3 extra CE, choosing 1 Toughness and 2 Size | A barrier of 15 ft with HP +0, AC +0 and damage −1. The Barrier Manager lists it. |
| Round of Applause | Target 4 tokens and use Boogie Woogie | They swap in pairs. If an ally and an enemy end up adjacent, your next attack has advantage. |

Repeat the Eternal Flames and Round of Applause rows with Midi-QOL on.

## 4. Release title (1 min, GitHub)

The v2.23.0 release on GitHub is still titled only "v2.23.0", and Claude's session cannot edit releases. Open the release, choose **Edit**, and set the title to **v2.23.0 - Breakthrough & Advanced Barrier Update**.

## 5. Output, Chaos and Sealed Ink after 2.24.12

The Sealed Ink workspace was tested in Chrome with simulated actor documents and the module's actual JavaScript and CSS.
Character and NPC views used 360 px and 920 px widths with reduced motion. The checks covered long names, keyboard
navigation, saved sections, native tab focus, spending and recovering CE, pending reservations and an actor without CE.

Run the following in Foundry before closing issue #23:

- Repeat the sheet checks with an existing owned PJ, an owned PNJ and a player without ownership. Open and close the
  sheet after committing one CE change and while a second change is pending.
- Use Maximum Output on a damage activity with several damage parts, and on an attack and a save. Roll from the
  usage card, cancel a roll, then finish it. Verify one combined debit and that an unrelated roll or summon is unaffected.
- Summon each Maximum Output shikigami variant from the native use dialog. Verify HP, size and typed damage or
  attack bonus on the token. Compare the underlying actor template and a later ordinary summoning.
- Use Reduced Output 8 with Simple Domain or Hollow Wicker Basket. Verify expiry and compare one token inside the
  shrunken radius with another inside the original radius only.
- Use Chaos with Tides of Chaos and Chaos Amplification. Verify the extra rolls and choices. In an active Mandala,
  resolve an initiative 20 result and repeat in the same round. Compare creatures inside, protected and outside the domain.

Repeat the damage, save and summoning scenarios with Midi-QOL and DAE enabled.

## 5. Character tools (2.26, 10 min)

| Tool | Steps | Expect |
|---|---|---|
| Quick archetype | New character → JJK creator → Quick archetype → Shikigami | CHA 15, CE ability Charisma, the Shikigami User class added with its level-1 advancement |
| Start at a higher level | Creator → Start at a higher level → 5 | One D&D 5e advancement window for levels 2–5 |
| Technique preview | Choose a technique | The confirmation lists features by level with CE costs |
| Check character | Delete the CE pool, then Check character | "No cursed energy pool" |
| Undo | Spend 3 CE, click ↶ on the chat card | CE returns; a second click does nothing |
| Group rest (GM) | JJK menu → Group rest → Long | Every player character rests, CE recovers |
| JJK table (GM) | Start a combat, open JJK table | HP/CE rows; − and + change the sheets |
| Sorcerer NPC with technique | Grade 1, random technique | NPC with technique items, multiattack, 2 breakthroughs, RCT |
| Multiattack | Target a token, use the NPC's Multiattack | One card with each roll, hits and total damage |
| Rules reference | Search "black flash" | The Black Flashes page opens |
| Import from file | Export a character, import the file on another | Flags copied |

## 6. Other modules (2.28, 10 min)

| Module | Steps | Expect |
|---|---|---|
| D&D5e Animations + Automated Animations | Use Cursed Speech, then a plain Katana attack | Cursed Speech plays the JJK effect, not the "Curse" preset. The Katana plays its sword preset. |
| Splatter | Create a curse with the generator, damage it | Violet blood. A domain barrier marker: no blood. |
| Calendaria | Group rest (long) with 3 characters | The clock advances 8 hours once. |
| Calendaria | Create a binding vow with a 1-day duration | A calendar note at its end; breaking the vow removes it. |
| Dice So Nice | Roll Cursed Strike on a weapon | Violet JJK dice. |
| Vision 5e | A character with Blind Fighting in darkness | Blindsight 10 ft shows nearby tokens. |
| Carousel | Start a combat | CE bar under the portraits. |
