# Crescendo of Elements — Vertical Slice (v2)

A ~10-minute Fire-Emblem-style vertical slice: title screen → visual-novel dialogue →
tactical hex combat → epilogue. Built per `crescendo-of-elements-spec-v2.md`.

## Setup / Run

No build step, no server, no npm.

1. Open `index.html` directly in a modern browser (double-click it, or drag it into Chrome/Edge/Firefox).
2. Click anywhere to unlock audio (browsers block autoplay until the first interaction).

The only external dependency is the Three.js CDN (used for the title-screen sand
particles); if you're offline the game automatically falls back to a 2D-canvas
particle renderer and everything still works.

### Controls

| Where | Input | Action |
|---|---|---|
| Title | click | Continue |
| Dialogue | click | 1st click completes the typewriter, 2nd advances |
| Combat | left-click | Select / move / target |
| Combat | left-drag | Pan the camera |
| Combat | mouse wheel | Zoom |
| Combat | arrow keys | Pan |
| Combat | `Esc` | Scenario overlay (objective, all unit HP, Wilonah's thoughts); also backs out of menus |
| Combat | `C` | Character screen for the hovered/acting unit |
| Character screen | `Q` / `E` | Cycle tabs (Details / Class & Abilities / Relationships) |
| Anywhere | `F1` | Dev panel (Asset Viewer, Dialogue Viewer, Settings) |

### Free-text reactive narration (Claude)

Three moments accept free-typed player actions (the bandit standoff, the in-combat
side-panel feed, and the post-victory merchant beat). If you enter an Anthropic API
key under `F1 → Settings`, those actions are sent client-side to Claude
(`claude-opus-4-8`) for a bespoke narrated reaction. Without a key (or offline) a
built-in keyword-based narrator responds instead, so the game is fully playable
either way. The key is stored only in your browser's localStorage.

## Project layout

```
/assets
    /images        title.png (style reference)
    /sprites       wilonah.png
    /portraits     wilonah_*, mina_*, bandit/ally/guard/merchant placeholders
    /backgrounds   mountain.webp, forest.webp, map.webp (+ alt "ini" variants)
    /audio         title_theme.mp3, forest_theme.mp3
/scripts           one module per system (see below)
index.html
style.css
```

Script modules (load order matters, plain `<script>` tags so `file://` works):
`config` (data tables) → `assets` (registry/preload) → `audio` → `sceneManager` →
`claude` (narration) → `title` → `dialogueData`/`dialogue` → `hex` (grid math) →
`units` → `ai` → `combatUI`/`combat` → `characterScreen` → `devtools` → `main`.

## Missing Assets (placeholders in use)

Every placeholder is also flagged in red inside the dev panel's Asset Viewer (`F1`).

| File | Currently | Should eventually be |
|---|---|---|
| `assets/portraits/wilonah_annoyed.png` | copy of `wilonah_smug.png` | Wilonah looking annoyed |
| `assets/portraits/wilonah_alarmed.png` | copy of `wilonah_smug.png` | Wilonah "!!!" alarmed expression |
| `assets/portraits/wilonah_glowing.png` | copy of `wilonah_smug.png` + CSS glow | Wilonah lit by the open marble case |
| `assets/portraits/bandit.png` | generated flat placeholder | real bandit portrait(s) — ideally one per bandit |
| `assets/portraits/ally.png` | generated flat placeholder | 4 distinct ally portraits |
| `assets/portraits/guard.png` | generated flat placeholder | city-guard portraits |
| `assets/portraits/merchant.png` | generated flat placeholder | the merchant's portrait |
| unit battle sprites | colored discs w/ weapon initial (Wilonah uses `wilonah.png`) | per-class map sprites |
| obstacle art | emoji glyphs (🌲 🪨 🛖) | rock/tree/carriage tile art |
| `CharSheet.png` | not present — character screen follows a generic FE layout | the referenced layout mock |

Present-and-real assets: `mountain.webp`, `forest.webp`, `map.webp`, `title.png`,
`wilonah_smug` (from `wona_smug.png`), `mina_sad/happy/mad`, `wilonah.png` sprite,
`title_theme.mp3`, `forest_theme.mp3`.

## Future Extension Points

- **Full magic skill trees** — each element is specced to have 2 branching trees; only
  the 4 listed abilities per element are implemented. `ELEMENTS[*].skills` in
  `scripts/config.js` is the extension point.
- **Weapon skill-tree progression** — Tier 2/3 weapon skills exist and work but are
  meant to be gated behind leveling (the character screen already labels them
  "unlocks later"); an XP/level-up system is stubbed via `level`/`exp` on units.
- **Relationship system** — the character screen's Relationships tab is a placeholder;
  Mina's "I know you from somewhere" is the intended hook.
- **Additional dialogue scenes** — `scripts/dialogueData.js` is data-driven; add a new
  entry to `DIALOGUE_SCENES` and it automatically appears in the dev-panel Dialogue
  Viewer.
- **Additional enemy variety** — bandits currently use the five weapon AI archetypes
  from the spec; `scripts/units.js` + `scripts/ai.js` are the extension points
  (magic-using enemies, bosses, etc.).
- **Three.js battlefield** — Three.js currently renders only the title particles; the
  combat map is 2D canvas. A 3D battlefield is a natural upgrade path.
- **Dual Cast / Amplify depth** — pistol utility interactions are implemented simply
  (flags on the unit); a fuller effect-stack system would generalize them.

## Known first-pass simplifications

- Cover is directional-lite: a defender adjacent to an obstacle that lies closer to the
  attacker gets −15% to be hit; AI "seeks cover" by preferring obstacle-adjacent hexes.
- "1 turn cooldown" = a skill used this turn is unavailable on the unit's next turn.
- Reinforcement guards are player-controlled once they arrive.
- Enemy bandits have no authored thoughts — the unit panel shows "???" per spec.
