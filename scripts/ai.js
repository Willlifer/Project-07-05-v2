/* ============ ai.js — enemy unit behaviors ============ */
"use strict";

/* Each behavior receives the acting unit and the Combat API:
 *   api.players() / api.enemies()      — living units per faction
 *   api.reachable(unit)                — [{col,row}] hexes unit can move to
 *   api.moveTo(unit, hex)              — relocate (async, animated)
 *   api.attack(unit, target)           — basic attack w/ cut-in (async)
 *   api.dist(a, b)                     — hex distance between units/hexes
 *   api.inRange(unit, target)          — weapon range check
 *   api.isCoverHex(hex)                — hex adjacent to an obstacle
 */
const EnemyAI = (() => {

  function nearest(unit, list) {
    return list.reduce((best, u) =>
      !best || Combat.api.dist(unit.pos, u.pos) < Combat.api.dist(unit.pos, best.pos) ? u : best, null);
  }
  function furthest(unit, list) {
    return list.reduce((best, u) =>
      !best || Combat.api.dist(unit.pos, u.pos) > Combat.api.dist(unit.pos, best.pos) ? u : best, null);
  }
  function lowestHp(list) {
    return list.reduce((best, u) => !best || u.hp < best.hp ? u : best, null);
  }
  function highestHp(list) {
    return list.reduce((best, u) => !best || u.hp > best.hp ? u : best, null);
  }

  /* Pick from `hexes` the one closest to `goalPos`; among near-ties prefer cover. */
  function bestApproachHex(api, hexes, goalPos, preferCover) {
    let best = null, bestScore = Infinity;
    for (const h of hexes) {
      let score = api.dist(h, goalPos) * 10;
      if (preferCover && api.isCoverHex(h)) score -= 5;
      if (score < bestScore) { bestScore = score; best = h; }
    }
    return best;
  }

  async function attackBest(api, unit, preferred) {
    const targets = api.players().filter(t => api.inRange(unit, t));
    if (!targets.length) return;
    let target = preferred && api.inRange(unit, preferred) ? preferred : nearest(unit, targets);
    await api.attack(unit, target);
  }

  async function takeTurn(unit) {
    const api = Combat.api;
    const players = api.players();
    if (!players.length) return;

    switch (unit.weapon) {
      case "shotgun": {
        // Run toward the player unit currently FURTHEST from this unit.
        const goal = furthest(unit, players);
        const hexes = api.reachable(unit);
        if (hexes.length) {
          const dest = bestApproachHex(api, hexes, goal.pos, true);
          if (dest) await api.moveTo(unit, dest);
        }
        // Fire at target priority: lowest current HP among reachable targets.
        const inRange = players.filter(t => api.inRange(unit, t));
        if (inRange.length) await api.attack(unit, lowestHp(inRange));
        break;
      }
      case "smg": {
        // Toward the closest player — unless a teammate is below 50% HP,
        // then target whichever player is closest to that teammate.
        const hurt = api.enemies().find(e => e !== unit && e.hp < e.maxHp * 0.5);
        const goal = hurt ? nearest(hurt, players) : nearest(unit, players);
        const hexes = api.reachable(unit);
        if (hexes.length) {
          const dest = bestApproachHex(api, hexes, goal.pos, true);
          if (dest) await api.moveTo(unit, dest);
        }
        await attackBest(api, unit, goal);
        break;
      }
      case "rifle":
      case "pistol": {
        // Advance, but try to maintain 5 hexes of distance from player units.
        const target = highestHp(players);
        const near = nearest(unit, players);
        const curDist = api.dist(unit.pos, near.pos);
        const hexes = api.reachable(unit);
        if (hexes.length) {
          let best = null, bestScore = Infinity;
          for (const h of hexes) {
            const d = Math.min(...players.map(p => api.dist(h, p.pos)));
            let score = Math.abs(d - 5) * 10;
            if (api.isCoverHex(h)) score -= 4;
            if (score < bestScore) { bestScore = score; best = h; }
          }
          if (best && Math.abs(curDist - 5) > 1) await api.moveTo(unit, best);
        }
        await attackBest(api, unit, target);
        break;
      }
      case "marksman": {
        // Hold the back line, do not advance.
        const low = players.find(p => p.hp < p.maxHp * 0.35);
        const target = low || furthest(unit, players);
        await attackBest(api, unit, target);
        break;
      }
      default: {
        const goal = nearest(unit, players);
        const hexes = api.reachable(unit);
        if (hexes.length) {
          const dest = bestApproachHex(api, hexes, goal.pos, false);
          if (dest) await api.moveTo(unit, dest);
        }
        await attackBest(api, unit, goal);
      }
    }
  }

  return { takeTurn };
})();
