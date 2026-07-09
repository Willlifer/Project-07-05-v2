/* ============ combat.js — Scene 3: tactical hex combat ============ */
"use strict";

const Combat = (() => {
  const el = document.getElementById("combat-screen");
  const canvas = document.getElementById("combat-canvas");
  const ctx = canvas.getContext("2d");

  /* ---------------- state ---------------- */
  const state = {
    units: [],
    obstacles: new Set(),      // "col,row"
    obstacleKind: {},          // key -> 'rock' | 'tree' | 'carriage' | 'wind'
    zones: [],                 // { kind, center, radius, turns, owner, hexes:Set }
    portals: null,             // { a:{col,row}, b:{col,row}, turns }
    running: false,
    queue: [], qi: 0,
    cycle: 0,
    reinforced: false,
    objective: "Defeat all bandits surrounding the carriage.",
    view: null,
    over: false,
  };

  const cam = { x: 0, y: 0, zoom: 1 };
  let rafId = null;
  let hovered = null;              // {col,row}
  let mouse = { x: 0, y: 0 };
  let phase = "idle";              // idle | move | menu | target | anim | enemy
  let current = null;              // acting unit
  let reachSet = null;             // Map key->{cost,parent}
  let targeting = null;            // { skill, kind, hexes:Set, pick2:[], magic }
  let dragInfo = null;
  let animations = [];

  const HS = () => CONFIG.HEX_SIZE * cam.zoom;

  /* ================= setup ================= */
  function generateMap() {
    state.obstacles.clear();
    state.obstacleKind = {};
    // scatter rocks and trees, avoiding the deployment corridor
    for (let r = 0; r < CONFIG.MAP_ROWS; r++) {
      for (let c = 0; c < CONFIG.MAP_COLS; c++) {
        if (Math.random() < CONFIG.OBSTACLE_DENSITY) {
          if (r >= 20 && r <= 33 && c >= 21 && c <= 29 && Math.random() < 0.7) continue;
          const k = Hex.key(c, r);
          state.obstacles.add(k);
          state.obstacleKind[k] = Math.random() < 0.55 ? "tree" : "rock";
        }
      }
    }
    // the broken carriage
    for (const [c, r] of [[25, 20], [26, 20]]) {
      const k = Hex.key(c, r);
      state.obstacles.add(k);
      state.obstacleKind[k] = "carriage";
    }
  }

  function placeUnits() {
    state.units = [];
    const players = Units.buildPlayerSquad();
    const bandits = Units.buildBandits();
    const pSpots = [[25, 30], [23, 31], [27, 31], [24, 33], [26, 33]];
    const eSpots = [[23, 21], [27, 21], [24, 23], [26, 23], [25, 18]];
    players.forEach((u, i) => { u.pos = findFree(pSpots[i][0], pSpots[i][1]); state.units.push(u); });
    bandits.forEach((u, i) => { u.pos = findFree(eSpots[i][0], eSpots[i][1]); state.units.push(u); });
  }

  function findFree(c, r) {
    if (isFree(c, r)) return { col: c, row: r };
    for (let rad = 1; rad < 6; rad++) {
      for (const h of Hex.area({ col: c, row: r }, rad)) {
        if (isFree(h.col, h.row)) return h;
      }
    }
    return { col: c, row: r };
  }

  function isFree(c, r) {
    return Hex.inBounds(c, r) && !state.obstacles.has(Hex.key(c, r)) &&
      !state.units.some(u => !u.dead && u.pos.col === c && u.pos.row === r);
  }

  function unitAt(c, r) {
    return state.units.find(u => !u.dead && u.pos.col === c && u.pos.row === r) || null;
  }

  /* ================= turn engine ================= */
  function buildQueue() {
    state.queue = state.units.filter(u => !u.dead)
      .sort((a, b) => b.speed - a.speed ||
        (a.faction === "player" ? -1 : 1) - (b.faction === "player" ? -1 : 1) ||
        a.id - b.id);
    state.qi = 0;
  }

  async function nextTurn() {
    if (!state.running || state.over) return;
    if (checkEnd()) return;

    if (state.qi >= state.queue.length) {
      state.cycle += 1;
      if (state.cycle === 1 && !state.reinforced) await arriveReinforcements();
      buildQueue();
    }
    const unit = state.queue[state.qi++];
    if (!unit || unit.dead) { nextTurn(); return; }

    current = unit;
    await startOfTurn(unit);
    if (unit.dead || checkEnd()) return;
    CombatUI.showActing(unit);
    centerOn(unit.pos);

    if (unit.faction === "enemy") {
      phase = "enemy";
      await CombatUI.wait(360);
      await EnemyAI.takeTurn(unit);
      endTurn();
    } else {
      beginPlayerTurn(unit);
    }
  }

  async function startOfTurn(unit) {
    // cooldowns tick down
    for (const k of Object.keys(unit.cooldowns)) {
      unit.cooldowns[k] = Math.max(0, unit.cooldowns[k] - 1);
    }
    unit.acted = false;
    unit.moved = false;
    unit.extraMove = 0;
    unit.augments = [];
    unit.struckThisTurn = [];
    unit.dualCast = 0;
    unit.tempHp = 0; // ice shield lasts until the caster's target's next turn start

    // statuses tick
    const keep = [];
    for (const s of unit.statuses) {
      if (s.key === "burning") {
        damage(unit, s.dmg, "burn");
        CombatUI.feed(null, unit.name + " burns for " + s.dmg + ".", true);
      }
      if (s.key === "static" && s.turns <= 1) unit.staticStacks = Math.max(0, unit.staticStacks - 1);
      s.turns -= 1;
      if (s.turns > 0) keep.push(s);
      else if (s.key === "tailwind") unit.speed -= 1;
    }
    unit.statuses = keep;

    // zones owned by this unit tick / detonate
    const keptZones = [];
    for (const z of state.zones) {
      if (z.owner !== unit.id) { keptZones.push(z); continue; }
      if (z.kind === "wildfire") {
        for (const h of Hex.area(z.center, 1)) {
          const t = unitAt(h.col, h.row);
          if (t) { damage(t, 25, "wildfire"); }
        }
        CombatUI.feed(null, "The wildfire mark detonates!", true);
        continue; // consumed
      }
      z.turns -= 1;
      if (z.turns > 0) keptZones.push(z);
    }
    state.zones = keptZones;
    if (state.portals) {
      if (state.portals.owner === unit.id) state.portals.turns -= 1;
      if (state.portals.turns <= 0) state.portals = null;
    }

    // standing in a firestorm hurts
    for (const z of state.zones) {
      if (z.kind === "firestorm" && inZone(z, unit.pos)) {
        damage(unit, z.dmg, "firestorm");
        CombatUI.feed(null, unit.name + " is scorched by the firestorm.", true);
      }
    }
  }

  function endTurn() {
    if (current) {
      if (current.usedEntrench) { current.noMoveNextTurn = true; current.usedEntrench = false; }
      current.augments = [];
    }
    phase = "idle";
    reachSet = null;
    targeting = null;
    CombatUI.hideMenu();
    CombatUI.hideTooltip();
    if (!state.over) nextTurn();
  }

  function checkEnd() {
    if (state.over) return true;
    const players = state.units.filter(u => u.faction === "player" && !u.dead);
    const enemies = state.units.filter(u => u.faction === "enemy" && !u.dead);
    const main = state.units.find(u => u.isMain);
    if (!enemies.length) { state.over = true; onVictory(); return true; }
    if (!players.length || (main && main.dead)) { state.over = true; onDefeat(); return true; }
    return false;
  }

  function onVictory() {
    CombatUI.feed(null, "Victory! The bandits are routed.", true);
    setTimeout(() => SceneManager.go("dialogue", { scene: "victory" }), 1400);
  }

  function onDefeat() {
    CombatUI.feed("Wilonah", "My bad, my bad — let's run that back.");
    setTimeout(() => SceneManager.go("dialogue", { scene: "forest_intro", label: "weapon_choice" }), 1800);
  }

  async function arriveReinforcements() {
    state.reinforced = true;
    const rein = Units.buildReinforcements();
    const spots = [[23, 36], [25, 36], [27, 36], [24, 38], [26, 38]];
    rein.forEach((u, i) => { u.pos = findFree(spots[i][0], spots[i][1]); state.units.push(u); });
    CombatUI.feed(null, "City guard reinforcements arrive from the road!", true);
    CombatUI.feed("Guard Petra", "Whoa. Whoa! That's crazy — is that MAGIC?");
    CombatUI.feed("Mina", "Eyes up, marksman coming through— wait. Wait, I know her. That's... where do I know her from?");
    CombatUI.feed("Wilonah", "Fans, everywhere I go.");
    state.objective = "Defeat all bandits. Reinforcements have arrived!";
    CombatUI.setObjective(state.objective);
    await CombatUI.wait(900);
  }

  /* ================= player turn ================= */
  function beginPlayerTurn(unit) {
    phase = "move";
    reachSet = computeReachable(unit);
  }

  function effectiveMove(unit) {
    if (unit.frozenNow()) return 0;
    if (unit.noMoveNextTurn) { unit.noMoveNextTurn = false; return 0; }
    let m = unit.move + (unit.extraMove || 0);
    for (const s of unit.statuses) {
      if (s.key === "tailwind") m += 2;
      if (s.key === "slow") m -= 2;
    }
    for (const z of state.zones) if (z.kind === "sleet" && inZone(z, unit.pos)) m -= 2;
    return Math.max(0, m);
  }

  // small helper on units
  const unitProto = {
    frozenNow() { return this.statuses.some(s => s.key === "frozen"); },
  };
  function bless(u) { return Object.setPrototypeOf(u, unitProto); }

  function computeReachable(unit) {
    bless(unit);
    const budget = effectiveMove(unit);
    const map = new Map();
    map.set(Hex.key(unit.pos.col, unit.pos.row), { cost: 0, parent: null, col: unit.pos.col, row: unit.pos.row });
    const frontier = [{ col: unit.pos.col, row: unit.pos.row, cost: 0 }];
    while (frontier.length) {
      const cur = frontier.shift();
      if (cur.cost >= budget) continue;
      for (const n of Hex.neighbors(cur.col, cur.row)) {
        if (!Hex.inBounds(n.col, n.row)) continue;
        const k = Hex.key(n.col, n.row);
        if (state.obstacles.has(k)) continue;
        if (unitAt(n.col, n.row)) continue;
        const cost = cur.cost + 1;
        if (!map.has(k) || map.get(k).cost > cost) {
          map.set(k, { cost, parent: Hex.key(cur.col, cur.row), col: n.col, row: n.row });
          frontier.push({ col: n.col, row: n.row, cost });
        }
      }
    }
    return map;
  }

  async function playerMove(unit, hex) {
    phase = "anim";
    await moveAlongPath(unit, hex);
    unit.moved = true;
    reachSet = null;
    openActionMenu(unit);
  }

  function moveAlongPath(unit, hex) {
    // reconstruct path from reachSet (or recompute for AI)
    const map = reachSet && current === unit ? reachSet : computeReachable(unit);
    let node = map.get(Hex.key(hex.col, hex.row));
    if (!node) { unit.pos = { col: hex.col, row: hex.row }; return Promise.resolve(); }
    const path = [];
    while (node) { path.unshift({ col: node.col, row: node.row }); node = node.parent ? map.get(node.parent) : null; }
    return animateMove(unit, path).then(() => {
      applyTraversalEffects(unit, path);
      applyPortal(unit);
    });
  }

  /* Timer-driven so movement resolves even if rAF is throttled/paused. */
  function animateMove(unit, path) {
    return new Promise(res => {
      const anim = { unit, path, i: 0, t: 0, pixel: null };
      animations.push(anim);
      const stepMs = 40, msPerHex = 130;
      const timer = setInterval(() => {
        anim.t += stepMs / msPerHex;
        while (anim.t >= 1 && anim.i < path.length - 1) { anim.t -= 1; anim.i += 1; }
        if (anim.i >= path.length - 1) {
          clearInterval(timer);
          unit.pos = { ...path[path.length - 1] };
          const idx = animations.indexOf(anim);
          if (idx >= 0) animations.splice(idx, 1);
          res();
        } else {
          const p0 = Hex.toPixel(path[anim.i].col, path[anim.i].row, CONFIG.HEX_SIZE);
          const p1 = Hex.toPixel(path[anim.i + 1].col, path[anim.i + 1].row, CONFIG.HEX_SIZE);
          anim.pixel = { x: p0.x + (p1.x - p0.x) * anim.t, y: p0.y + (p1.y - p0.y) * anim.t };
        }
      }, stepMs);
    });
  }

  function applyTraversalEffects(unit, path) {
    for (const z of state.zones) {
      if (z.kind !== "thundercloud") continue;
      let count = 0;
      for (let i = 1; i < path.length; i++) if (inZone(z, path[i])) count += 1;
      if (count > 0) {
        damage(unit, 2 * count, "thundercloud");
        CombatUI.feed(null, unit.name + " takes " + (2 * count) + " dmg crossing the thundercloud.", true);
      }
    }
  }

  function applyPortal(unit) {
    const p = state.portals;
    if (!p) return;
    const here = Hex.key(unit.pos.col, unit.pos.row);
    let dest = null;
    if (here === Hex.key(p.a.col, p.a.row)) dest = p.b;
    else if (here === Hex.key(p.b.col, p.b.row)) dest = p.a;
    if (dest && isFree(dest.col, dest.row)) {
      unit.pos = { col: dest.col, row: dest.row };
      CombatUI.feed(null, unit.name + " slips through the shadow portal!", true);
    }
  }

  /* ---------- action menu ---------- */
  function openActionMenu(unit) {
    phase = "menu";
    const w = WEAPONS[unit.weapon];
    const gunCd = key => unit.cooldowns[key] > 0;
    const sections = [];

    const gunItems = [{
      label: w.basic.name, sub: w.basic.desc,
      onClick: () => startTargeting(unit, { kind: "gun", key: "basic" }),
    }];
    for (const t of w.tiers) {
      gunItems.push({
        label: "T" + t.tier + " · " + t.name, sub: t.desc,
        disabled: gunCd(t.key) || unit.acted,
        onClick: () => {
          if (t.key === "dual_cast") {
            unit.dualCast = 2;
            unit.cooldowns[t.key] = 2;
            CombatUI.feed(null, unit.name + " readies a dual cast.", true);
            openActionMenu(unit);
          } else {
            startTargeting(unit, { kind: "gun", key: t.key });
          }
        },
      });
    }
    sections.push({ title: "Attack — " + w.name, items: unit.acted ? gunItems.map(i => ({ ...i, disabled: true })) : gunItems });

    if (unit.element) {
      const elem = ELEMENTS[unit.element];
      const magicItems = elem.skills.map(s => ({
        label: (s.type === "augment" ? "◈ " : "✦ ") + s.name,
        sub: s.desc,
        disabled: unit.cooldowns[s.key] > 0 || (s.type !== "augment" && unit.acted) ||
                  (s.type === "augment" && unit.augments.includes(s.key)),
        onClick: () => castMagic(unit, s),
      }));
      sections.push({ title: "Magic — " + elem.name, items: magicItems });
    }

    sections.push({
      items: [{ label: "Wait", sub: "End this unit's turn", onClick: () => { CombatUI.hideMenu(); endTurn(); } }],
    });

    const p = worldToScreen(Hex.toPixel(unit.pos.col, unit.pos.row, CONFIG.HEX_SIZE));
    CombatUI.showMenu(p.x + 30, Math.max(40, p.y - 100), sections);
  }

  /* ---------- magic ---------- */
  function castMagic(unit, skill) {
    CombatUI.hideMenu();
    if (skill.type === "augment") {
      unit.augments.push(skill.key);
      if (skill.key === "static") {
        unit.staticStacks = Math.min(5, unit.staticStacks + 1);
        unit.statuses.push({ key: "static", turns: 5, label: "Static x" + unit.staticStacks });
      }
      unit.cooldowns[skill.key] = 2;
      CombatUI.feed(null, unit.name + " weaves " + skill.name + " into the next shot.", true);
      openActionMenu(unit);
      return;
    }
    // active spells that need no target
    if (skill.self) {
      resolveActiveMagic(unit, skill, null);
      return;
    }
    // targeted active spells
    startTargeting(unit, { kind: "magic", magic: skill });
  }

  function resolveActiveMagic(unit, skill, targetHex, secondHex) {
    const casts = unit.dualCast > 0 ? 2 : 1;
    unit.dualCast = 0;
    for (let i = 0; i < casts; i++) {
      switch (skill.key) {
        case "dash":
          unit.extraMove = (unit.extraMove || 0) + 5;
          unit.moved = false;
          CombatUI.feed(null, unit.name + " rides the wind — extra movement!", true);
          break;
        case "tailwind":
          for (const a of state.units.filter(u => u.faction === unit.faction && !u.dead)) {
            a.statuses.push({ key: "tailwind", turns: 3, label: "Tailwind" });
            a.speed += 1; // removed when the status expires (see startOfTurn)
          }
          CombatUI.feed(null, "A tailwind lifts the whole squad!", true);
          break;
        case "windfall": {
          const k = Hex.key(targetHex.col, targetHex.row);
          state.obstacles.add(k);
          state.obstacleKind[k] = "wind";
          CombatUI.feed(null, "Compressed wind hardens into cover!", true);
          break;
        }
        case "sleet":
          state.zones.push(zone("sleet", targetHex, 3, 3, unit.id));
          CombatUI.feed(null, "Sleet slicks the ground — movement impaired.", true);
          break;
        case "ice_shield": {
          const t = unitAt(targetHex.col, targetHex.row);
          if (t) { t.tempHp += 20; CombatUI.feed(null, t.name + " is wrapped in an ice shield (+20 HP).", true); }
          break;
        }
        case "thundercloud":
          state.zones.push(zone("thundercloud", targetHex, 2, 3, unit.id));
          CombatUI.feed(null, "A thundercloud crackles into being.", true);
          break;
        case "wildfire":
          state.zones.push(zone("wildfire", targetHex, 1, 99, unit.id));
          CombatUI.feed(null, "A wildfire mark smolders, ready to blow.", true);
          break;
        case "shadowleak":
          state.portals = { a: targetHex, b: secondHex, turns: 3, owner: unit.id };
          CombatUI.feed(null, "Twin shadow portals yawn open.", true);
          break;
        case "enshroud": {
          const t = unitAt(targetHex.col, targetHex.row);
          if (t) { t.luck += 5; t.statuses.push({ key: "enshroud", turns: 99, label: "Enshrouded" }); CombatUI.feed(null, t.name + " melts halfway into shadow (+5 luck).", true); }
          break;
        }
        case "halo": {
          const t = unitAt(targetHex.col, targetHex.row);
          if (t) { t.maxHp += 5; t.hp += 5; CombatUI.feed(null, "A halo settles over " + t.name + " (+5 HP/max).", true); }
          break;
        }
      }
    }
    unit.cooldowns[skill.key] = 2;
    unit.acted = skill.key !== "dash"; // dash is movement, not the action
    targeting = null;
    if (skill.key === "dash") {
      reachSet = computeReachable(unit);
      phase = "move";
    } else {
      endTurn();
    }
  }

  function zone(kind, center, radius, turns, owner) {
    const z = { kind, center: { ...center }, radius, turns, owner, dmg: kind === "firestorm" ? 5 : 0 };
    return z;
  }
  function inZone(z, pos) { return Hex.distance(z.center, pos) <= z.radius; }

  /* ---------- targeting ---------- */
  function startTargeting(unit, opts) {
    CombatUI.hideMenu();
    phase = "target";
    const w = WEAPONS[unit.weapon];
    if (opts.kind === "gun") {
      let range = w.range;
      if (opts.key === "unload") range = Math.ceil(range / 2);
      targeting = { kind: "gun", key: opts.key, range, hexes: gunTargets(unit, range) };
    } else {
      const s = opts.magic;
      const range = s.range || 4;
      const hexes = new Set();
      for (const h of Hex.area(unit.pos, range)) {
        if (s.ally) {
          const t = unitAt(h.col, h.row);
          if (t && t.faction === unit.faction) hexes.add(Hex.key(h.col, h.row));
        } else if (!state.obstacles.has(Hex.key(h.col, h.row))) {
          if (hasLoS(unit.pos, h)) hexes.add(Hex.key(h.col, h.row));
        }
      }
      targeting = { kind: "magic", magic: s, range, hexes, pick2: [] };
    }
  }

  function gunTargets(unit, range) {
    const set = new Set();
    for (const t of state.units) {
      if (t.dead || t.faction === unit.faction) continue;
      if (Hex.distance(unit.pos, t.pos) <= range && hasLoS(unit.pos, t.pos)) {
        set.add(Hex.key(t.pos.col, t.pos.row));
      }
    }
    return set;
  }

  function hasLoS(a, b) {
    const line = Hex.line(a, b);
    for (let i = 1; i < line.length - 1; i++) {
      if (state.obstacles.has(Hex.key(line[i].col, line[i].row))) return false;
    }
    return true;
  }

  function hasCover(defender, attacker) {
    for (const n of Hex.neighbors(defender.pos.col, defender.pos.row)) {
      if (!state.obstacles.has(Hex.key(n.col, n.row))) continue;
      if (Hex.distance(n, attacker.pos) < Hex.distance(defender.pos, attacker.pos)) return true;
    }
    return false;
  }

  /* ---------- accuracy & damage ---------- */
  function accuracy(attacker, defender, opts = {}) {
    const w = WEAPONS[attacker.weapon];
    const dist = Hex.distance(attacker.pos, defender.pos);
    let acc = dist <= 2 ? 90 : 90 - w.falloff * (dist - 2);
    acc += attacker.acc;
    acc += opts.accBonus || 0;
    if (opts.halfAcc) acc /= 2;
    if (attacker.statuses.some(s => s.key === "rattled")) acc -= 25;
    if (hasCover(defender, attacker)) acc -= 15;
    acc -= defender.luck;
    return Math.max(5, Math.min(99, Math.round(acc)));
  }

  function damage(unit, amount, source) {
    if (unit.dead) return;
    let a = amount;
    if (unit.tempHp > 0) {
      const soak = Math.min(unit.tempHp, a);
      unit.tempHp -= soak; a -= soak;
    }
    unit.hp -= a;
    if (unit.hp <= 0) {
      unit.hp = 0; unit.dead = true;
      CombatUI.feed(null, unit.name + " goes down!", true);
    }
  }

  /* ---------- gun action resolution ---------- */
  function shotPlan(unit, key) {
    const w = WEAPONS[unit.weapon];
    const plan = { shots: w.basic.shots, dmg: w.basic.dmg, rollTwice: false, accBonus: 0, halfAcc: false, noBulletDmg: false, elemMult: 1, allHitElem: false, noCooldown: false };
    switch (key) {
      case "basic": break;
      case "precise_shot": plan.rollTwice = true; break;
      case "mozam": plan.shots = w.basic.shots * 2; break;
      case "bique": plan.shots = w.basic.shots * 3; break;
      case "mod_choke": plan.accBonus = 10; break;
      case "no_choke": plan.accBonus = -10; plan.allHitElem = true; plan.elemMult = 2; break;
      case "double_barrel": plan.shots = w.basic.shots * 2; break;
      case "full_auto": plan.shots = 10; break;
      case "elem_burst": plan.shots = 5; plan.elemMult = 2; break;
      case "unload": plan.shots = 20; plan.halfAcc = true; break;
      case "prepare": plan.prepare = true; break;
      case "amplify": plan.amplify = true; break;
      case "entrench": plan.rollTwice = true; plan.entrench = true; break;
      case "elem_call": plan.noBulletDmg = true; plan.elemMult = 2; break;
      case "thunderclap": plan.elemMult = 2; break;
    }
    return plan;
  }

  async function performGunAction(attacker, target, key) {
    phase = "anim";
    const plan = shotPlan(attacker, key);
    let shots = plan.shots;
    if (attacker.augments.includes("wind_blown")) shots = Math.ceil(shots * 1.51);
    if (attacker.nextElemDouble) { plan.elemMult *= 2; attacker.nextElemDouble = false; }

    const dist = Hex.distance(attacker.pos, target.pos);
    const events = [];
    let hits = 0, total = 0;

    for (let i = 0; i < shots; i++) {
      if (target.dead) break;
      let acc = accuracy(attacker, target, plan);
      let roll = Math.random() * 100;
      if (plan.rollTwice) roll = Math.min(roll, Math.random() * 100);
      const hit = roll < acc;
      if (!hit) { events.push({ side: "right", text: "MISS", kind: "miss" }); continue; }
      hits += 1;
      let dmg = 0;
      if (attacker.augments.includes("strike_twice")) {
        dmg = 15; // thunder damage replaces bullet damage
      } else if (!plan.noBulletDmg) {
        dmg = Math.max(1, plan.dmg + attacker.staticStacks - target.def);
      }
      total += dmg;
      if (dmg > 0) damage(target, dmg, "gun");
      events.push({ side: "right", text: dmg > 0 ? String(dmg) : "0", kind: "dmg" });
      applyOnHitRiders(attacker, target, plan);
      // conduct splash
      if (attacker.augments.includes("conduct")) {
        for (const e of state.units.filter(u => !u.dead && u.faction === target.faction && u !== target)) {
          if (Hex.distance(target.pos, e.pos) <= 3) damage(e, Math.max(1, dmg), "conduct");
        }
      }
    }

    trackStruck(attacker, target);
    const summary = hits + "/" + shots + " hit — " + total + " damage" + (target.dead ? "  ·  " + target.name + " falls!" : "");
    await CombatUI.cutIn(attacker, target, dist, events, summary);

    // pistol utility shots
    if (plan.prepare) attacker.nextElemDouble = true;
    if (plan.amplify) amplifyStatuses(attacker, target);

    // post-action elemental turn effects
    resolveTurnElementals(attacker, target, plan);

    if (key !== "basic") {
      const skipCd = attacker.augments.includes("frost_shot");
      if (!skipCd) attacker.cooldowns[key] = 2;
    }
    if (plan.entrench) attacker.usedEntrench = true;
    attacker.acted = true;
    checkEnd();
    return target.dead;
  }

  function applyOnHitRiders(attacker, target, plan) {
    const m = plan.elemMult;
    const has = k => attacker.augments.includes(k);
    if (has("napalm")) addStatus(target, { key: "burning", turns: 3, dmg: 5 * m, label: "Burning" });
    if (has("frost_shot")) { target.speed = Math.max(0, target.speed - 3); addStatus(target, { key: "slow3", turns: 2, label: "Chilled" }); }
    if (has("frostbite")) addStatus(target, { key: "frozen", turns: 2, label: "Frozen" });
    if (has("despair")) addStatus(target, { key: "rattled", turns: 2, label: "Rattled" });
    if (has("endoom")) { target.maxHp = Math.max(1, target.maxHp - 1 * m); if (target.hp > target.maxHp) target.hp = target.maxHp; }
    if (has("invoke")) target.luck -= 5 * m;
    if (has("illuminate")) {
      target.illuminateStacks = Math.min(3, target.illuminateStacks + 1);
      target.def -= 1;
      addStatus(target, { key: "illuminated", turns: 99, label: "Illuminated" });
    }
    if (has("heavens_way")) addStatus(target, { key: "drawn", turns: 2, label: "Drawn In" });
  }

  function addStatus(unit, s) {
    const existing = unit.statuses.find(x => x.key === s.key);
    if (existing) Object.assign(existing, s);
    else unit.statuses.push(s);
  }

  function amplifyStatuses(attacker, target) {
    for (const s of target.statuses) {
      if (s.dmg) s.dmg *= 2;
      if (s.turns < 90) s.turns += Math.min(s.turns, 3);
    }
    CombatUI.feed(null, "Lingering effects on " + target.name + " intensify!", true);
  }

  function trackStruck(attacker, target) {
    if (!attacker.struckThisTurn) attacker.struckThisTurn = [];
    if (!attacker.struckThisTurn.includes(target.id)) attacker.struckThisTurn.push(target.id);
    attacker.lastStruck = target;
  }

  function resolveTurnElementals(attacker, target, plan) {
    const has = k => attacker.augments.includes(k);
    const struck = attacker.struckThisTurn.length;
    if (has("short_fuse") && struck >= 2 && attacker.lastStruck) {
      const center = attacker.lastStruck.pos;
      for (const h of Hex.area(center, 2)) {
        const t = unitAt(h.col, h.row);
        if (t && t.faction !== attacker.faction) damage(t, 20 * plan.elemMult, "short_fuse");
      }
      CombatUI.feed(null, "Short Fuse detonates around " + attacker.lastStruck.name + "!", true);
    }
    if (has("firestorm") && struck >= 2) {
      const ids = attacker.struckThisTurn.slice(-2);
      const a = state.units.find(u => u.id === ids[0]);
      const b = state.units.find(u => u.id === ids[1]);
      if (a && b) {
        const mid = { col: Math.round((a.pos.col + b.pos.col) / 2), row: Math.round((a.pos.row + b.pos.row) / 2) };
        state.zones.push({ kind: "firestorm", center: mid, radius: 2, turns: 3, owner: attacker.id, dmg: 5 * plan.elemMult });
        CombatUI.feed(null, "A firestorm ignites between the targets!", true);
      }
    }
  }

  /* ================= input ================= */
  function onCanvasClick(sx, sy) {
    if (state.over || !current) return;
    const hex = screenToHex(sx, sy);
    if (!Hex.inBounds(hex.col, hex.row)) return;

    if (phase === "menu") { CombatUI.hideMenu(); phase = current.moved || current.acted ? "menu" : "move"; if (phase === "menu") openActionMenu(current); return; }

    if (phase === "target" && targeting) {
      const k = Hex.key(hex.col, hex.row);
      if (targeting.kind === "gun") {
        const t = unitAt(hex.col, hex.row);
        if (t && targeting.hexes.has(k)) {
          const key = targeting.key;
          targeting = null;
          CombatUI.hideTooltip();
          performGunAction(current, t, key).then(() => endTurn());
        } else {
          targeting = null; CombatUI.hideTooltip(); openActionMenu(current);
        }
      } else {
        if (!targeting.hexes.has(k)) { targeting = null; openActionMenu(current); return; }
        if (targeting.magic.key === "shadowleak") {
          targeting.pick2.push({ col: hex.col, row: hex.row });
          if (targeting.pick2.length === 2) {
            resolveActiveMagic(current, targeting.magic, targeting.pick2[0], targeting.pick2[1]);
          }
        } else {
          resolveActiveMagic(current, targeting.magic, { col: hex.col, row: hex.row });
        }
      }
      return;
    }

    if (phase === "move") {
      const clicked = unitAt(hex.col, hex.row);
      if (clicked === current) { openActionMenu(current); return; }
      if (clicked) { CombatUI.showHover(clicked); return; }
      const k = Hex.key(hex.col, hex.row);
      if (reachSet && reachSet.has(k) && k !== Hex.key(current.pos.col, current.pos.row)) {
        playerMove(current, hex);
      }
    }
  }

  function onHover(sx, sy) {
    mouse.x = sx; mouse.y = sy;
    const hex = screenToHex(sx, sy);
    hovered = Hex.inBounds(hex.col, hex.row) ? hex : null;
    const u = hovered ? unitAt(hovered.col, hovered.row) : null;
    CombatUI.showHover(u);

    if (phase === "target" && targeting && targeting.kind === "gun" && u &&
        targeting.hexes.has(Hex.key(u.pos.col, u.pos.row))) {
      const plan = shotPlan(current, targeting.key);
      const acc = accuracy(current, u, plan);
      const cov = hasCover(u, current) ? " (in cover)" : "";
      CombatUI.showTooltip(sx, sy, acc + "% to hit" + cov + "\n" +
        plan.shots + (plan.shots > 1 ? " shots" : " shot") + " × " + (plan.noBulletDmg ? 0 : plan.dmg) + " dmg");
    } else {
      CombatUI.hideTooltip();
    }
  }

  /* ================= camera & rendering ================= */
  function centerOn(pos) {
    const p = Hex.toPixel(pos.col, pos.row, CONFIG.HEX_SIZE);
    cam.x = p.x - canvas.width / (2 * cam.zoom);
    cam.y = p.y - canvas.height / (2 * cam.zoom);
  }

  function worldToScreen(p) { return { x: (p.x - cam.x) * cam.zoom, y: (p.y - cam.y) * cam.zoom }; }
  function screenToHex(sx, sy) {
    return Hex.fromPixel(sx / cam.zoom + cam.x, sy / cam.zoom + cam.y, CONFIG.HEX_SIZE);
  }

  function hexPath(c2d, cx, cy, size) {
    c2d.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI / 180 * (60 * i - 30);
      const x = cx + size * Math.cos(ang);
      const y = cy + size * Math.sin(ang);
      if (i === 0) c2d.moveTo(x, y); else c2d.lineTo(x, y);
    }
    c2d.closePath();
  }

  function render(dtMs) {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // background map image stretched across the full grid extent
    const mapImg = Assets.images.bg_map;
    const extent = Hex.toPixel(CONFIG.MAP_COLS, CONFIG.MAP_ROWS, CONFIG.HEX_SIZE);
    if (mapImg) {
      ctx.drawImage(mapImg,
        (0 - cam.x) * cam.zoom, (0 - cam.y) * cam.zoom,
        extent.x * cam.zoom, extent.y * cam.zoom);
    } else {
      ctx.fillStyle = "#22301f";
      ctx.fillRect(0, 0, w, h);
    }

    // visible hex range
    const tl = screenToHex(0, 0), br = screenToHex(w, h);
    const c0 = Math.max(0, tl.col - 2), r0 = Math.max(0, tl.row - 2);
    const c1 = Math.min(CONFIG.MAP_COLS - 1, br.col + 2), r1 = Math.min(CONFIG.MAP_ROWS - 1, br.row + 2);
    state.view = { c0, r0, c1, r1 };

    const size = CONFIG.HEX_SIZE;
    ctx.lineWidth = 1;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const p = worldToScreen(Hex.toPixel(c, r, size));
        const key = Hex.key(c, r);
        hexPath(ctx, p.x, p.y, HS() - 1);
        // zones tint
        let fill = null;
        for (const z of state.zones) {
          if (inZone(z, { col: c, row: r })) {
            fill = z.kind === "firestorm" ? "rgba(255,90,40,0.28)"
                 : z.kind === "thundercloud" ? "rgba(255,235,90,0.22)"
                 : z.kind === "sleet" ? "rgba(120,200,255,0.25)"
                 : z.kind === "wildfire" ? "rgba(255,150,40,0.3)" : null;
          }
        }
        if (state.portals) {
          if (key === Hex.key(state.portals.a.col, state.portals.a.row) ||
              key === Hex.key(state.portals.b.col, state.portals.b.row)) fill = "rgba(150,80,220,0.45)";
        }
        if (reachSet && phase === "move" && reachSet.has(key) &&
            key !== Hex.key(current.pos.col, current.pos.row)) fill = "rgba(110,170,255,0.30)";
        if (targeting && targeting.hexes.has(key)) fill = "rgba(255,90,80,0.32)";
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        ctx.strokeStyle = "rgba(255,255,255,0.32)"; // high-opacity grid overlay
        ctx.stroke();

        // obstacles
        if (state.obstacles.has(key)) {
          const kind = state.obstacleKind[key];
          ctx.font = (HS() * 1.1) + "px serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const glyph = kind === "tree" ? "🌲" : kind === "carriage" ? "🛖" : kind === "wind" ? "🌀" : "🪨";
          ctx.fillText(glyph, p.x, p.y);
        }
      }
    }

    // hovered hex outline
    if (hovered) {
      const p = worldToScreen(Hex.toPixel(hovered.col, hovered.row, size));
      hexPath(ctx, p.x, p.y, HS() - 1);
      ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
    }

    // units
    for (const u of state.units) {
      if (u.dead) continue;
      let pix = Hex.toPixel(u.pos.col, u.pos.row, size);
      const anim = animations.find(a => a.unit === u);
      if (anim) pix = anim.pixel || pix;
      const p = worldToScreen(pix);
      const rad = HS() * 0.62;

      if (u === current) {
        hexPath(ctx, p.x, p.y, HS() - 1);
        ctx.strokeStyle = "#ffe15c"; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1;
      }

      if (u.sprite && Assets.images[u.sprite]) {
        const img = Assets.images[u.sprite];
        const dh = HS() * 1.9, dw = dh * (img.width / img.height);
        ctx.drawImage(img, p.x - dw / 2, p.y - dh * 0.78, dw, dh);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = u.faction === "player" ? "#3a6ea8" : "#a83a36";
        ctx.fill();
        ctx.strokeStyle = u.element ? ELEMENTS[u.element].color : "#222";
        ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1;
        ctx.fillStyle = "#fff";
        ctx.font = "bold " + (HS() * 0.6) + "px Georgia";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(WEAPONS[u.weapon].name[0], p.x, p.y);
      }

      // hp bar
      const bw = HS() * 1.3;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(p.x - bw / 2, p.y + rad + 3, bw, 5);
      ctx.fillStyle = u.faction === "player" ? "#6fe06f" : "#f2685c";
      ctx.fillRect(p.x - bw / 2, p.y + rad + 3, bw * (u.hp / u.maxHp), 5);
    }

    CombatUI.drawMinimap(state);
  }

  let lastTs = 0;
  function loop(ts) {
    if (!state.running) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(ts - lastTs, 60);
    lastTs = ts;
    render(dt);
  }

  /* ================= AI-facing API ================= */
  const api = {
    players: () => state.units.filter(u => u.faction === "player" && !u.dead),
    enemies: () => state.units.filter(u => u.faction === "enemy" && !u.dead),
    reachable: unit => Array.from(computeReachable(unit).values()),
    moveTo: (unit, hex) => moveAlongPath(unit, hex),
    attack: async (unit, target) => { await performGunAction(unit, target, "basic"); },
    dist: (a, b) => Hex.distance(a.col !== undefined ? a : a.pos, b.col !== undefined ? b : b.pos),
    inRange: (unit, target) =>
      Hex.distance(unit.pos, target.pos) <= WEAPONS[unit.weapon].range && hasLoS(unit.pos, target.pos),
    isCoverHex: hex => Hex.neighbors(hex.col, hex.row).some(n => state.obstacles.has(Hex.key(n.col, n.row))),
  };

  /* free-text narration context during combat */
  function narrationContext() {
    const main = state.units.find(u => u.isMain);
    const players = api.players().length, enemies = api.enemies().length;
    return {
      situation: "Mid-battle in the forest by the broken carriage. Wilonah (" +
        (main ? main.hp + "/" + main.maxHp + " HP" : "down") + ", " +
        (GameState.element ? ELEMENTS[GameState.element].name : "no") + " magic, " +
        (GameState.weapon ? WEAPONS[GameState.weapon].name : "") + ") and " +
        (players - 1) + " allies fight " + enemies + " remaining bandits." +
        (state.reinforced ? " City guard reinforcements including Mina have arrived." : ""),
      recentLines: GameState.standoffLog,
      forceCombat: false,
    };
  }

  /* ================= events ================= */
  canvas.addEventListener("mousedown", ev => {
    dragInfo = { x: ev.clientX, y: ev.clientY, cx: cam.x, cy: cam.y, moved: false };
  });
  window.addEventListener("mousemove", ev => {
    if (SceneManager.active !== "combat") return;
    if (dragInfo && (ev.buttons & 1)) {
      const dx = ev.clientX - dragInfo.x, dy = ev.clientY - dragInfo.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) dragInfo.moved = true;
      if (dragInfo.moved) {
        cam.x = dragInfo.cx - dx / cam.zoom;
        cam.y = dragInfo.cy - dy / cam.zoom;
      }
    }
    const rect = canvas.getBoundingClientRect();
    onHover(ev.clientX - rect.left, ev.clientY - rect.top);
  });
  canvas.addEventListener("mouseup", ev => {
    const wasDrag = dragInfo && dragInfo.moved;
    dragInfo = null;
    if (wasDrag) return;
    const rect = canvas.getBoundingClientRect();
    onCanvasClick(ev.clientX - rect.left, ev.clientY - rect.top);
  });
  canvas.addEventListener("wheel", ev => {
    ev.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    const before = { x: mx / cam.zoom + cam.x, y: my / cam.zoom + cam.y };
    cam.zoom = Math.min(2.2, Math.max(0.45, cam.zoom * (ev.deltaY < 0 ? 1.12 : 0.89)));
    cam.x = before.x - mx / cam.zoom;
    cam.y = before.y - my / cam.zoom;
  }, { passive: false });

  window.addEventListener("keydown", ev => {
    if (SceneManager.active !== "combat") return;
    if (ev.target && ev.target.tagName === "INPUT") return;
    if (ev.key === "Escape") {
      if (CharScreen.visible()) return;
      if (phase === "target") { targeting = null; openActionMenu(current); return; }
      if (phase === "menu") { CombatUI.hideMenu(); phase = "move"; return; }
      if (CombatUI.scenarioVisible()) CombatUI.hideScenario();
      else CombatUI.showScenario(state);
    }
    if (ev.key === "c" || ev.key === "C") {
      const u = (hovered && unitAt(hovered.col, hovered.row)) || current || state.units.find(x => x.isMain);
      if (u) CharScreen.toggle(u);
    }
    const pan = 40 / cam.zoom;
    if (ev.key === "ArrowLeft") cam.x -= pan;
    if (ev.key === "ArrowRight") cam.x += pan;
    if (ev.key === "ArrowUp") cam.y -= pan;
    if (ev.key === "ArrowDown") cam.y += pan;
  });

  function resize() {
    canvas.width = el.clientWidth;
    canvas.height = el.clientHeight;
  }
  window.addEventListener("resize", () => { if (state.running) resize(); });

  /* ================= lifecycle ================= */
  function enter() {
    resize();
    AudioMgr.play("forest_theme");
    state.running = true;
    state.over = false;
    state.cycle = 0;
    state.reinforced = false;
    state.zones = [];
    state.portals = null;
    state.objective = "Defeat all bandits surrounding the carriage.";
    CombatUI.setObjective(state.objective);
    document.getElementById("side-feed-log").innerHTML = "";
    generateMap();
    placeUnits();
    cam.zoom = 1;
    centerOn({ col: 25, row: 26 });
    CombatUI.feed(null, "Battle start! Wilonah holds the high ground south of the carriage.", true);
    CombatUI.feed("Wilonah", "Alright. Let's see what this new arm can do.");
    buildQueue();
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
    setTimeout(nextTurn, 500);
  }

  function exit() {
    state.running = false;
    if (rafId) cancelAnimationFrame(rafId);
    CombatUI.hideMenu();
    CombatUI.hideTooltip();
    CombatUI.hideScenario();
  }

  return {
    el, enter, exit, api, narrationContext, state,
    get currentUnit() { return current; },
    debug() {
      return { phase, anims: animations.length, qi: state.qi, qlen: state.queue.length,
        cur: current ? current.name + "/" + current.faction + "/" + current.weapon : "none" };
    },
  };
})();
