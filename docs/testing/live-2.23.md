# Live check in Foundry — 2.23.x (about 15 minutes)

The automated tests use an in-memory mock. This guide covers what only a real world can show. Write each result (ok / fails + what you saw) in Issue #23.

## Before you start

You need:

- Foundry v14, dnd5e 5 or 6, and JJK5e 2.23.1.
- Two browsers or windows: the **GM**, and **player A** who owns a sorcerer.
- **Optional:** Dice So Nice, Midi-QOL, Sequencer and JB2A, each tried once on and once off.

Set up the scene:

- **Sorcerer:** player A's character, with Basic Curtain, Barrier Intruder, Glass Box and Glass Weakening (add these from the compendiums), and Black Flash enabled in the settings.
- **Second sorcerer:** an NPC with Simple Domain.
- **Map:** a scene with a stone room built from movement-blocking walls.

## 1. Black Flash and The Zone (3 min)
1. Player A attacks in melee until a critical hit lands. For quicker testing, the GM sets *Chosen by the Sparks* on an item, or rolls with the critical range at 2.
   - **Expect:** a second d20 roll. With Dice So Nice, the flash plays when the die stops.
   - **Expect:** the damage roll shows ×3 dice.
   - **Expect:** The Zone appears (×1), a ring around the token and the zone sound.
2. Attack once more without a critical.
   - **Expect:** no ×3.
3. Land a second Black Flash.
   - **Expect:** Zone ×2 and a larger ring.
   - **Expect:** the Breakthrough Manager (JJK panel) shows 2 breakthroughs and 2 history rows.
4. Reload the page (F5) and reopen the manager.
   - **Expect:** still 2. Nothing was recovered again.

## 2. Curtain (3 min)
1. Player A uses Basic Curtain and spends 2 extra CE, then chooses **My allies**.
   - **Expect:** a dark Region clipped to the map and a card with HP, AC and 12 min.
   - **Expect:** the Barrier Manager lists the Curtain.
2. Player A drags a hostile token across the Curtain's edge.
   - **Expect:** a warning, and the move does not happen.
3. Repeat with a teleport, and with the ruler (waypoints) on a long path that passes through the Curtain.
   - **Expect:** the teleport is judged by its endpoints; the path through is blocked.
4. GM, at the same time as player A: attack the Curtain from the Barrier Manager. The GM confirms player A's numbers.
   - **Expect:** HP goes down.
   - **Expect:** at 0 HP there is exactly one "destroyed" message and the Region disappears.

## 3. Barrier Intruder and Pure Barrier (2 min)
1. GM: Barrier Manager → New barrier → Pure Barrier around player A, with player A targeted.
2. Player A uses Basic Curtain inside it.
   - **Expect:** the cost is 1 CE.
   - **Expect:** an untargeted sorcerer still pays 5.
3. An NPC with Barrier Intruder outside the sealed Curtain uses it.
   - **Expect:** the GM's check roll.
   - **Expect:** on success the NPC can enter once, and the Curtain's owner is told.

## 4. Glass Box (2 min)
1. Target a creature and use Glass Box with 2 weakenings.
   - **Expect:** 4 CE charged for the weakenings.
   - **Expect:** a 20 ft cube with HP = 2 × proficiency − 2, AC = DC − 7, lasting 2 minutes.
2. Bring the cube to 0 HP.
   - **Expect:** one "shatters" card with the Shatter button.

## 5. Simple Domain (2 min)
1. The NPC with Simple Domain activates it, with two allies within 10 ft.
2. A player casts an area technique that covers all three: once with Midi-QOL, once without.
   - **Expect:** one "Simple Domain takes … damage" line per creature.
   - **Expect:** the barrier's HP drops only by the largest share.

## 6. Incomplete Domain enclosure (2 min)
1. In the stone room, open an incomplete domain.
2. GM: Barrier Manager → **Close incomplete domain with walls** → Stone.
   - **Expect:** an enclosure with AC 17 and 27 HP.
   - **Expect:** the domain shows no sure hit.
3. Close the domain.
   - **Expect:** the enclosure ends with it.

## 7. Future and Past and layout (1 min)
1. Long rest with Future and Past.
   - **Expect:** two whispered d20s, and 2 uses left.
2. Short rest.
   - **Expect:** an offer of one more roll for 1 CE.
3. Narrow the Breakthrough Manager and Barrier Manager windows to about 360 px.
   - **Expect:** nothing is cut off or overlapping.
