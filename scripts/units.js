/* ============ units.js — unit factory ============ */
"use strict";

const Units = (() => {
  let nextId = 1;

  const ALLY_NAMES = ["Corren", "Beade", "Ysolde", "Tam", "Ferrin", "Odile", "Bram", "Sable"];
  const GUARD_NAMES = ["Guard Petra", "Guard Holt", "Guard Ines", "Guard Marlow", "Guard Senna"];
  const BANDIT_NAMES = ["Bandit Rusk", "Bandit Craw", "Bandit Vex", "Bandit Todd", "Bandit Mire"];

  const ALLY_THOUGHTS = [
    "Stay sharp. Watch the flanks.",
    "Never seen magic up close before today.",
    "Just don't get shot. Simple plan.",
    "That carriage owner better be grateful.",
  ];

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function pickKey(obj) { return pick(Object.keys(obj)); }

  function baseUnit(opts) {
    const w = WEAPONS[opts.weapon];
    return Object.assign({
      id: nextId++,
      name: "Unit",
      faction: "player",
      weapon: opts.weapon,
      element: opts.element || null,
      level: 2, exp: 0,
      hp: 100, maxHp: 100, tempHp: 0,
      acc: 0, speed: 5 + (w ? w.speedMod : 0),
      luck: 0, def: 0, res: 0, move: 5,
      pos: { col: 0, row: 0 },
      portrait: "ally",
      thoughts: null,
      isMain: false,
      cooldowns: {},        // skillKey -> turns remaining
      statuses: [],         // { key, turns, ... }
      augments: [],         // active augment skill keys (this turn / next shot)
      acted: false, moved: false,
      noMoveNextTurn: false,
      staticStacks: 0,
      illuminateStacks: 0,
      dead: false,
    }, opts);
  }

  function className(u) {
    if (u.weapon && u.element) return CLASS_NAMES[u.weapon][u.element];
    if (u.weapon) return WEAPONS[u.weapon].name;
    return "???";
  }

  function makeMain() {
    const u = baseUnit({
      weapon: GameState.weapon, element: GameState.element,
      name: "Wilonah", isMain: true,
      portrait: "wilonah_smug",
      thoughts: "Five of them, one of me. Seems unfair — for them.",
    });
    u.hp = u.maxHp = 105;
    u.acc = 5; u.speed = 8 + WEAPONS[u.weapon].speedMod;
    u.luck = 8; u.def = 2; u.res = 2; u.move = 5;
    u.sprite = "wilonah_sprite";
    return u;
  }

  function makeRandomAlly(name, portrait) {
    const weapon = pickKey(WEAPONS);
    const u = baseUnit({
      weapon, element: pickKey(ELEMENTS),
      name: name || pick(ALLY_NAMES),
      portrait: portrait || "ally",
      thoughts: pick(ALLY_THOUGHTS),
    });
    u.hp = u.maxHp = 105;
    u.acc = 2; u.speed = 5 + WEAPONS[weapon].speedMod;
    u.luck = 2; u.def = 0; u.res = 0; u.move = 5;
    return u;
  }

  function makeBandit(name, weapon) {
    const u = baseUnit({
      weapon, element: null,
      name, faction: "enemy",
      portrait: "bandit",
      thoughts: null, // enemies have no authored thoughts — UI falls back to "???"
    });
    u.hp = u.maxHp = 100;
    u.acc = 0; u.speed = 3 + Math.floor(Math.random() * 3) + WEAPONS[weapon].speedMod;
    u.luck = Math.floor(Math.random() * 3); u.move = 4;
    return u;
  }

  function makeMina() {
    const u = baseUnit({
      weapon: "marksman", element: "light",
      name: "Mina", portrait: "mina_happy",
      thoughts: "Whoa. Whoa. Do I know her from somewhere?",
    });
    u.hp = u.maxHp = 105;
    u.acc = 3; u.speed = 5 + WEAPONS.marksman.speedMod;
    u.luck = 3; u.def = 0; u.res = 1; u.move = 5;
    return u;
  }

  function buildPlayerSquad() {
    const squad = [makeMain()];
    const used = [];
    for (let i = 0; i < 4; i++) {
      let name;
      do { name = pick(ALLY_NAMES); } while (used.includes(name));
      used.push(name);
      squad.push(makeRandomAlly(name));
    }
    return squad;
  }

  function buildBandits() {
    const loadouts = ["shotgun", "smg", "rifle", "pistol", "marksman"];
    return loadouts.map((w, i) => makeBandit(BANDIT_NAMES[i], w));
  }

  function buildReinforcements() {
    const units = [];
    const used = [];
    for (let i = 0; i < 4; i++) {
      let name;
      do { name = pick(GUARD_NAMES); } while (used.includes(name));
      used.push(name);
      const g = makeRandomAlly(name, "guard");
      g.thoughts = pick(["Whoa, that's crazy.", "Is that MAGIC?!", "Captain never mentioned this.", "Steady... steady..."]);
      units.push(g);
    }
    units.push(makeMina());
    return units;
  }

  return { makeMain, makeRandomAlly, makeBandit, makeMina, buildPlayerSquad, buildBandits, buildReinforcements, className };
})();
