/* ============ config.js — static game data ============ */
"use strict";

const CONFIG = {
  MAP_COLS: 50,
  MAP_ROWS: 50,
  HEX_SIZE: 26,          // pixel radius of a hex at zoom 1
  OBSTACLE_DENSITY: 0.085,
  BASE_HP: 100,
};

/* Weapons.
 * accuracy: 90% at <=2 hexes, minus falloff per hex beyond 2.
 * shots/pellets resolve accuracy individually where noted. */
const WEAPONS = {
  rifle: {
    key: "rifle", name: "Rifle", range: 8, falloff: 2.5, speedMod: -1,
    basic: { name: "Rifle Shot", shots: 1, dmg: 10, desc: "10 dmg, midrange, rewards staying in cover" },
    tiers: [
      { key: "precise_shot", name: "Precise Shot", tier: 1, desc: "Roll accuracy twice, take the better roll", cd: 1 },
      { key: "mozam", name: "Mozam", tier: 2, desc: "Two shots in one turn", cd: 1 },
      { key: "bique", name: "Bique", tier: 3, desc: "Three shots in one turn", cd: 1 },
    ],
  },
  shotgun: {
    key: "shotgun", name: "Shotgun", range: 4, falloff: 5, speedMod: 0,
    basic: { name: "Buckshot", shots: 4, dmg: 7, desc: "4 pellets x 7 dmg, accuracy per pellet, closes distance" },
    tiers: [
      { key: "mod_choke", name: "Modified Choke", tier: 1, desc: "Tightens spread: +10% pellet accuracy this shot", cd: 1 },
      { key: "no_choke", name: "No Choke", tier: 2, desc: "Very wide spread, full-strength elemental effect on all hit", cd: 1 },
      { key: "double_barrel", name: "Double Barrel", tier: 3, desc: "Two basic attacks in one turn", cd: 1 },
    ],
  },
  smg: {
    key: "smg", name: "Submachine Gun", range: 5, falloff: 5, speedMod: 0,
    basic: { name: "Burst Fire", shots: 5, dmg: 5, desc: "5 shots x 5 dmg (quarter-magazine burst), accuracy per bullet" },
    tiers: [
      { key: "full_auto", name: "Full Auto", tier: 1, desc: "Discharge half magazine (10 shots)", cd: 1 },
      { key: "elem_burst", name: "Elemental Burst", tier: 2, desc: "Quarter magazine, double elemental effect", cd: 1 },
      { key: "unload", name: "Unload", tier: 3, desc: "Full magazine (20 shots) at half accuracy and range", cd: 1 },
    ],
  },
  pistol: {
    key: "pistol", name: "Pistol", range: 4, falloff: 5, speedMod: 1,
    basic: { name: "Pistol Shot", shots: 1, dmg: 7, desc: "7 dmg/shot, enables magic and repositioning" },
    tiers: [
      { key: "prepare", name: "Prepare", tier: 1, desc: "Shot that doubles the next elemental effect applied", cd: 1 },
      { key: "amplify", name: "Amplify", tier: 2, desc: "Shot that doubles an existing elemental effect on the target", cd: 1 },
      { key: "dual_cast", name: "Dual Cast", tier: 3, desc: "Cast an elemental skill twice", cd: 1 },
    ],
  },
  marksman: {
    key: "marksman", name: "Marksman Rifle", range: 12, falloff: 2, speedMod: -1,
    basic: { name: "Marksman Shot", shots: 1, dmg: 15, desc: "15 dmg/shot, long-range field control" },
    tiers: [
      { key: "entrench", name: "Entrench", tier: 1, desc: "Roll accuracy twice, but no movement next turn", cd: 1 },
      { key: "elem_call", name: "Elemental Call", tier: 2, desc: "Next shot: no bullet damage, double elemental effect", cd: 1 },
      { key: "thunderclap", name: "Thunderclap", tier: 3, desc: "Next shot: bullet damage AND double elemental effect", cd: 1 },
    ],
  },
};

/* Elements. type: 'augment' skills don't consume the action.
 * Everything has a 1-turn cooldown except basic attacks. */
const ELEMENTS = {
  fire: {
    key: "fire", name: "Fire", color: "#ff6b3d",
    blurb: "igniting AoE explosions, or damage over time",
    skills: [
      { key: "napalm", name: "Napalm", type: "augment", cd: 1,
        desc: "Augment: targets struck this turn burn for 5 dmg/turn (3 turns)" },
      { key: "short_fuse", name: "Short Fuse", type: "augment", cd: 1,
        desc: "Augment: if 2+ targets struck this turn, explode 2 hexes around final target for 20 fire dmg" },
      { key: "firestorm", name: "Firestorm", type: "augment", cd: 1,
        desc: "Augment: hitting 2 units this turn spawns a firestorm (5 dmg/turn, diameter 5) between them" },
      { key: "wildfire", name: "Wildfire", type: "active", cd: 1, range: 3,
        desc: "Mark a hex within 3: it explodes for 25 dmg at the start of your next turn" },
    ],
  },
  wind: {
    key: "wind", name: "Wind", color: "#7de8a0",
    blurb: "movement and repositioning, or rapid fire",
    skills: [
      { key: "wind_blown", name: "Wind Blown", type: "augment", cd: 1,
        desc: "Augment: fire 51% more bullets this turn, rounding up" },
      { key: "dash", name: "Dash", type: "active", cd: 1, self: true,
        desc: "Move up to 5 additional tiles this turn" },
      { key: "tailwind", name: "Tailwind", type: "active", cd: 1, self: true,
        desc: "Allied units gain +2 move, +1 speed (3 turns)" },
      { key: "windfall", name: "Windfall", type: "active", cd: 1, range: 3,
        desc: "Create a cover tile within 3 hexes" },
    ],
  },
  ice: {
    key: "ice", name: "Ice", color: "#7dc8ff",
    blurb: "impairing movement, or defensive abilities",
    skills: [
      { key: "sleet", name: "Sleet", type: "active", cd: 1, range: 8, radius: 3,
        desc: "3-radius area in vision: units inside lose 2 movement (3 turns)" },
      { key: "ice_shield", name: "Ice Shield", type: "active", cd: 1, range: 4, ally: true,
        desc: "Grant a unit +20 temporary HP this turn" },
      { key: "frost_shot", name: "Frost Shot", type: "augment", cd: 1,
        desc: "Augment: next gun action has no cooldown; targets hit lose 3 speed" },
      { key: "frostbite", name: "Frostbite", type: "augment", cd: 1,
        desc: "Augment: gun damage also freezes target (0 movement) for 1 turn" },
    ],
  },
  thunder: {
    key: "thunder", name: "Thunder", color: "#ffe15c",
    blurb: "area denial, or single-target burst damage",
    skills: [
      { key: "thundercloud", name: "Thundercloud", type: "active", cd: 1, range: 8, radius: 2,
        desc: "Create a storm area in vision: units take 2 dmg per hex traversed inside (3 turns)" },
      { key: "strike_twice", name: "Strike Twice", type: "augment", cd: 1,
        desc: "Augment: next gun hit deals no bullet damage but applies 15 thunder dmg" },
      { key: "static", name: "Static", type: "augment", cd: 1,
        desc: "Augment: all bullets +1 dmg for 5 turns (stacks up to 5)" },
      { key: "conduct", name: "Conduct", type: "augment", cd: 1,
        desc: "Augment: next bullet also damages enemies within 3 hexes of the target" },
    ],
  },
  dark: {
    key: "dark", name: "Dark", color: "#b07de8",
    blurb: "curses and battlefield trickery",
    skills: [
      { key: "enshroud", name: "Enshroud", type: "active", cd: 1, range: 4, ally: true,
        desc: "Target ally gains 5 luck this combat" },
      { key: "shadowleak", name: "Shadowleak", type: "active", cd: 1, range: 6,
        desc: "Create a portal pair between 2 hexes within 6 of you (3 turns)" },
      { key: "endoom", name: "Endoom", type: "augment", cd: 1,
        desc: "Augment: bullets also reduce targets' max HP by 1 this combat" },
      { key: "despair", name: "Despair", type: "augment", cd: 1,
        desc: "Augment: next bullet rattles the target (-25% accuracy) for 1 turn" },
    ],
  },
  light: {
    key: "light", name: "Light", color: "#fff3c2",
    blurb: "blessings and exposing the enemy",
    skills: [
      { key: "halo", name: "Halo", type: "active", cd: 1, range: 4, ally: true,
        desc: "Target ally gains +5 HP / max HP this combat" },
      { key: "invoke", name: "Invoke", type: "augment", cd: 1,
        desc: "Augment: next gun hit reduces the target's luck by 5 this combat" },
      { key: "illuminate", name: "Illuminate", type: "augment", cd: 1,
        desc: "Augment: next gun hit reduces target defense by 1 (stacks up to 3)" },
      { key: "heavens_way", name: "Heaven's Way", type: "augment", cd: 1,
        desc: "Augment: next bullet forces target to move toward opposing units for 1 turn" },
    ],
  },
};

/* Class name when a weapon and element are paired. [weapon][element] */
const CLASS_NAMES = {
  rifle:    { fire: "Firestarter",  wind: "Gale",        ice: "Frostweaver", thunder: "Stormstrike",   dark: "Voidmaker",  light: "Beacon" },
  shotgun:  { fire: "Dragonsbreath",wind: "Downburst",   ice: "Icebreaker",  thunder: "Arcblast",      dark: "Undertaker", light: "Daytime" },
  smg:      { fire: "Kindling",     wind: "Wind Spirit", ice: "Ice Floe",    thunder: "StormChaser",   dark: "Shadow",     light: "Fingers of First Light" },
  pistol:   { fire: "Ember",        wind: "Shamanist",   ice: "Frostgiver",  thunder: "Capacitator",   dark: "Hexbringer", light: "Lumenist" },
  marksman: { fire: "Illuminator",  wind: "Smoothbore",  ice: "Winterhand",  thunder: "Fulgurbringer", dark: "Eclipse",    light: "Dawnbringer" },
};

/* Global mutable game state shared across scenes */
const GameState = {
  weapon: null,       // key into WEAPONS, chosen in Scene 2
  element: null,      // key into ELEMENTS, chosen in Scene 2
  standoffLog: [],    // free-text exchanges before combat, for narration context
};
