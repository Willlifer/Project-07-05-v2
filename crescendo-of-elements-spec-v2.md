# Crescendo of Elements — Vertical Slice Spec (v2)



## Technology Stack

- HTML, CSS, JavaScript, Three.js
- No build tools, no npm, no external dependencies except the Three.js CDN
- Entire game must run by opening `index.html` directly (no local server required)

## Goal

Build a 10-minute vertical slice demonstrating: title screen, dialogue system, exploration, combat, and dev tools. Architect the project so it can grow into a larger game later (i.e., favor modular scene/state management over one-off scripts).

## Folder Structure

```
/assets
    /images
    /sprites
    /portraits
    /backgrounds
    /audio
/scripts
index.html
style.css
```

## Asset Policy
- Where a named asset file doesn't exist yet, **use a placeholder** in the appropriate folder and **log it** (filename + what it's a placeholder for) in the README's "Missing Assets" section.
- Never block development waiting on real assets — placeholder first, replace later.

---

## Scene 1: Title Screen

**Assets needed:** `assets/backgrounds/mountain.webp` (pixel-art mountain, use `title.png` as style reference — generate if missing), `assets/audio/title_theme.mp3` (generate/placeholder silence-safe loop if missing).

**Behavior:**
1. On load, show the mountain background. Small (3×3 pixel) sand particles drift downward slowly and continuously, covering less than 25% of the screen at any time.
2. Every 5–10 seconds (randomized), a wind gust pushes the sand particles horizontally; alternate the gust direction (left-to-right, then right-to-left) each time it fires.
3. Title text "Crescendo of Elements" animates on in black cursive, left to right, mimicking handwriting (e.g., stroke-by-stroke reveal via SVG path animation or a clipping-mask sweep).
4. No visible button. A click anywhere on the screen triggers fade-to-black, then transitions to Scene 2.
5. Loop title_theme.mp3

---

## Scene 2: Forest Dialogue

**Assets needed:**
- `assets/backgrounds/forest.webp`
- `assets/audio/forest_theme.mp3` (placeholder if missing)
- Portraits (generate placeholders for any not supplied):
  - `assets/portraits/wilonah_smug.png`
  - `assets/portraits/wilonah_annoyed.png`
  - `assets/portraits/wilonah_alarmed.png` (for the "!!!" beat)
  - `assets/portraits/wilonah_glowing.png` (for the marble-crush beat)
  - `assets/portraits/mina_sad.png`

**Requirements:**
- Character entrance animation (e.g., fade/slide in) when a portrait first appears.
- Inactive speaker's portrait is dimmed to 50% brightness (not opacity — use a brightness filter so the art doesn't look transparent).
- Typewriter text reveal for all dialogue lines.
- Click behavior: **first click on a line instantly completes the current typewriter animation; a second click (while the line is fully revealed) advances to the next line.**
- Loop forest_theme.mp3

**Dialogue flow:**

1. Wilonah's smug portrait fades in among tree branches. She's walking, mildly annoyed, enjoying the sunlight, weapon slung at her side.
2. **Choice prompt:** "What weapon is it?" → options: Pistol / Submachine Gun / Marksman Rifle / Shotgun / Rifle. This selection sets the player's weapon type for the rest of the run.
3. Narration acknowledges the choice: "Yes, she has a [choice] at her side. Of course, she's very good with it."
4. Wilonah continues down the path, grumbling that the merchant should have arrived by now.
5. She notices shouting ahead, spots carriage tracks veering off the road, and sees a redwood-and-gold-embroidered case ~20 feet away.
6. She runs to grab it, wary of movement in the trees, and opens it. Her sprite (`wilonah_glowing.png`) glows faintly. Inside: 6 elemental marbles — crushing one imbues her with that element.
7. Offscreen screaming continues.
8. **Choice prompt:** "What is her choice?" → options: Fire / Ice / Wind / Thunder / Dark / Light.
9. Wilonah crushes the chosen marble; a color matching that element runs from wrist to elbow. She now has that element's power.
10. *She sees 5 bandits circling the broken carriage and hears a woman yelling from inside.*
11. She sees 5 bandits circling a broken carriage, and hears a woman shouting from inside. She's slightly off-road, on higher ground than the bandits, shaded by trees. The bandits have no knowledge of magic.
12. **Free-text prompt:** "What do you do?" — player types any action; send it to Claude (see Free-Text Reactive Narration below) for a narrated reaction. Allow a few back-and-forth exchanges before combat becomes unavoidable.
13. If the player's free-text action attempts to flee, narrate an in-fiction reason it fails (e.g., the path back is blocked, one of the bandits spots her) and force combat to begin regardless.
14. Combat begins (see Combat System).

### Free-Text Reactive Narration (all instances)

Any point in the doc marked "free-text reactive narration" works the same way:
- Player types a free-form action into a text field.
- The game sends the current scene context (location, active element, HP/state if in combat, recent dialogue) plus the player's text to Claude via a client-side API call.
- Claude returns a short second-person narrative reaction (a few sentences), which is appended to the dialogue/combat log with a typewriter effect.
- This is used in three places: (1) the initial bandit standoff before combat starts, (2) the merchant's voice calling for help from inside the carriage after victory, and (3) general commentary during combat's side-panel conversation feed. Each call should pass context appropriate to that moment so responses don't contradict earlier narration.

---

## Scene 3: Tactical Combat

**Map:** 50×50 hex grid, hexes overlaid at high opacity on `assets/backgrounds/map.webp` Rocks and trees occupy specific hexes, block line of sight, and grant cover.
- Loop forest_theme.mp3
**Turn structure:**
- All units (player + enemy) act in a single turn order determined by each unit's Speed stat (higher acts first); the cycle resets once every unit has acted.
- After moving automatically open action list
- Some magic spells can be used to “augment” the next attack, this does not use up an action. So an augment spell can be used the same turn as a gunfire action. 
- All attacks and magic spells  have a 1 turn cooldown besides the basic attack
- “Wait” option exists to end turn at any point. 


**Base stats (all units):** HP 100 (main character overridden below).

**Accuracy:**
- Default formula (used by Shotgun, SMG, and Pistol): 90% at 2 hexes or closer, −5% per additional hex.
- Rifle override: −2.5% per hex instead of −5%.
- Marksman Rifle override: −2% per hex instead of −5%.
- Display the computed accuracy in a tooltip near the cursor when a target is selected.

**Weapons (each has one skill tree with minor splits/dead ends):**

| Weapon | Basic Attack | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| Rifle | 10 dmg, midrange, rewards staying in cover | Precise Shot — roll accuracy twice | Mozam — two shots in one turn | Bique — three shots in one turn |
| Shotgun | 4 pellets × 7 dmg, accuracy per pellet, closes distance | Modified Choke — tightens spread | No Choke — very wide spread, full-strength elemental effect on all hit | Double Barrel — two basic attacks in one turn |
| SMG | 5 shots × 5 dmg (quarter-magazine burst), accuracy per bullet | Full Auto — discharge half magazine | Elemental Burst — discharge quarter magazine, double elemental effect | Unload — discharge full magazine at half accuracy and range |
| Pistol | 7 dmg/shot, enables magic and repositioning | Prepare — shot that doubles the next elemental effect applied | Amplify — shot that doubles an existing elemental effect | Dual Cast — cast an elemental skill twice |
| Marksman Rifle | 15 dmg/shot, long-range field control | Entrench — roll accuracy twice, but no movement next turn | Elemental Call — next shot deals no bullet damage but doubles elemental effect | Thunderclap — next shot deals bullet damage and doubles elemental effect |

**Magic (each element has 2 skill trees — only the listed abilities below are in scope for this vertical slice; full branching trees are a future extension point):**

**Fire** - focus on igniting aoe explosions, or damage over time
Fire skills:
Napalm:  augment; deals dot on targets struck this turn
Short fuse: augment, if multiple targets are struck this turn, explode 2 radius of hexes around  final target for 20 fire damage 
Firestorm: augment when hitting 2 units in a turn generate a firestorm dealing 5 damage per turn in a diameter of 5 tiles originating between the two units 
Wildfire: set a 3 radius hex to explode for 25 damage upon next time you take your turn 

**Wind** - focus on movement and repositioning, or rapid fire
Wind skills:
Wind blown: augment, Fire 51% more bullets this turn, rounding up. 
Dash: move up to 5 additional tiles this turn. 
Tailwind: grant allied units +2 move, +1 speed.
Windfall: create a cover tile within 3 hex. 

**Ice** - focus on impairing movement or defensive abilities
Ice skills: 
Sleet: affect 3 radius of a hex within vision. Reduces movement of units in area by 2. 
Ice shield: grant a temporary +20 health to a unit this turn
Frost shot: augment next gun action this turn has no cooldown, and reduces target speed by 3 on hit
Frostbite : augment, deals gun damage and freezes target(0 movement)  for 1 turn. 

**Thunder** - focus on area denial or single target burst damage
Thunder skills: 
Thundercloud: create radius 5 area centered on hex in vision. Units traveling through the area take 2 damage per hex traversed in area. 
Strike twice: augment, next gun action that hits target deals no damage but applies 15 damage. 
Static: augment, all bullets deal +1 damage for 5 turns. Up to 5 stacks. 
Conduct: augment, next bullet also deals damage to enemies within 3 hexes. 

**Dark** - focus on area denial or single target burst damage
Dark skills: 
Enshroud: Target ally gains 5 luck this combat
Shadowleak: create a portal between 2 hexes in a 6 hex radius from unit 
Endoom: augment, all bullets also reduce targets max hp by 1 this combat 
Despair: augment, next bullet rattles(-25% accuracy) the target for 1 turn

**Light** - focus on area denial or single target burst damage
Light skills: 
Halo: Target ally gains a temporary +5 hp/maxhp this combat 
Invoke: augment, next gun action that hits target reduces luck by 5 this combat
Illuminate: augment, next gun action that hits target reduces defense by 1 this combat (stacks up to 3 times)
Heaven's Way: augment, next bullet forces unit, upon movement to move in directions towards the opposing units for 1 turn


**Weapon+Element Class name when a given weapon and element are paired**

| | Fire | Wind | Ice | Thunder | Dark | Light |
|---|---|---|---|---|---|---|
| Rifle | Firestarter | Gale | Frostweaver | Stormstrike | Voidmaker | Beacon |
| Shotgun | Dragonsbreath | Downburst | Icebreaker | Arcblast | Undertaker | Daytime |
| SMG | Kindling | Wind Spirit | Ice Floe | StormChaser | Shadow | Fingers of First Light |
| Pistol | Ember | Shamanist | Frostgiver | Capacitator | Hexbringer | Lumenist |
| Marksman Rifle | Illuminator | Smoothbore | Winterhand | Fulgurbringer | Eclipse | Dawnbringer |


**Units:** 5 player-controlled units (main character + 4 allies) vs. 5 enemy units.

**Enemy AI:**
- **Shotgun units**: run toward the player unit that is currently *furthest* from them, firing at the closest target once movement ends. If cover is reachable at their furthest movement tile, move behind it first. Target priority: player unit with the lowest current HP.
- **SMG units**: run toward the player's *closest* unit, firing at the closest target — unless an enemy teammate is below 50% HP, in which case they instead target whichever player unit is closest to that teammate. Move behind cover at their furthest movement tile if available before firing.
- **Rifle and Pistol units**: advance initially but try to maintain 5 hexes of distance from player units. Target the player unit with the *highest* current HP.
- **Marksman Rifle units**: hold the back line, do not advance. Target the furthest player unit, unless any player unit is below 35% HP, in which case they target that low-HP unit instead.

**Reinforcements:** After 1 full turn cycle in this battle, city guard reinforcements arrive: 4 randomized units (random weapon/magic/background) plus 1 fixed unit, Mina — a Light-magic Marksman Rifle user. Reinforcements react in dialogue to the fight in progress (e.g., "whoa, that's crazy"). Mina recognizes Wilonah on arrival.

**UI:**
- Bottom-left panel: currently acting unit — portrait, thoughts, weapon type, magic type, name.
- Bottom-right panel: currently hovered/selected unit (any tile clicked) — portrait, thoughts, weapon type, magic type, name. (Note: enemy units may not have written "thoughts" — fall back to a generic label like "???" or a class description if none is authored.)
- Top-right: minimap and current victory condition.
- Side panels during combat: ambient commentary/conversation feed, populated in part by the free-text narration calls described above.
- Escape key: opens a scenario-detail overlay showing objective, all unit HP, and the main character's current thoughts.

**Combat resolution visual:** when two units exchange an attack, cut to a two-combatant view on a blurred, non-interactive copy of the current map as background. Distance between the two sprites on this screen should visibly scale with their actual hex distance (e.g., noticeably closer together at 2 hexes apart than at 10), though not to strict geometric scale.

**Win condition:** all enemy units defeated.
**Loss condition:** all allied units defeated, or Wilonah specifically dies.

**On defeat:** Wilonah says "My bad, my bad — let's run that back," and the game returns to the weapon-choice dialogue screen (Scene 2, step 2).

**On victory:** Mina thanks Wilonah and remarks that she recognizes her from somewhere. (Background, for writing Mina's dialogue: she joined the city guard recently, mainly for the pay, though she's come to genuinely enjoy helping people; she's a closeted lesbian, enjoys practicing magic, and has accidentally hurt people with it before. She's curious what Wilonah's magic and element is like. And is flirty. The setting is medieval-era but magic and working assault rifles both emerged early, and Mina loves talking about how that came to be.) A voice then squeaks from inside the carriage — the merchant needs help. Trigger another free-text reactive narration exchange for this beat.

---

## Character Screen

Reference: FE-style personal data screen (refer to CharSheet.png) and `Wilonah.png` as the main character's displayed sprite.

**random Character Initial stats:**
- Level 2, Experience 0, HP 105/105
- Accuracy: 2 (added to hit chance before other modifiers)
- Speed: 5 Weapon choice modifies this: Pistol +1 (displayed as a green "+1" on the sheet), Shotgun/SMG +0, Rifle/Marksman Rifle −1.
- Luck: 2 (flat reduction to incoming hit chance after other modifiers)
- Defense: 0 (flat damage reduction vs. bullets)
- Resistance: 0 (flat damage reduction vs. magic)
- Move: 5 hexes/turn (modifiable by Wind magic, etc.)
- Weapon type: randomized upon character generation
- Magic type: randomized upon character generation
- Current condition: status effects (e.g., Burning)

**Main Character Initial stats:**
- Level 2, Experience 0, HP 105/105
- Accuracy: +5 flat (added to hit chance before other modifiers)
- Speed: 8 Weapon choice modifies this: Pistol +1 (displayed as a green "+1" on the sheet), Shotgun/SMG +0, Rifle/Marksman Rifle −1.
- Luck: 8 (flat reduction to incoming hit chance after other modifiers)
- Defense: 2 (flat damage reduction vs. bullets)
- Resistance: 2 (flat damage reduction vs. magic)
- Move: 5 hexes/turn (modifiable by Wind magic, etc.)
- Weapon type: player's choice from Scene 2
- Magic type: player's choice from Scene 2
- Current condition: status effects (e.g., Burning)

**Navigation:** on the character screen, `Q` and `E` cycle between three tabs: Character Details, Class Details/Current Abilities, and Relationships (placeholder content for now, to be filled in later).

---

## Developer Tools

- `F1` opens the dev panel (not F11 — that key is reserved by browsers for native fullscreen and can't be reliably intercepted).
- **Asset Viewer:** scrollable gallery of all image assets (PNGs, portraits, sprites); any placeholder asset is labeled in red with a note on what it's standing in for.
- **Dialogue Viewer:** jump directly to any dialogue scene for testing.

---

## Deliverables

1. Working game (`index.html` + supporting files), runnable with no build step.
2. All placeholder assets referenced above, saved in their proper `/assets` subfolders.
3. `README.md` including:
   - Setup/run instructions
   - A "Missing Assets" list (every placeholder generated, and what real asset it should eventually be replaced with)
   - A "Future Extension Points" list — at minimum: full magic skill trees (2 per element, only partially specified here), relationship system content, additional dialogue scenes, additional enemy variety.
