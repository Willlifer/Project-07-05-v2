/* ============ hex.js — pointy-top hex grid math (odd-r offset) ============ */
"use strict";

const Hex = {
  /* offset (col,row) -> cube {x,y,z} */
  toCube(col, row) {
    const x = col - ((row - (row & 1)) / 2);
    const z = row;
    return { x, y: -x - z, z };
  },

  /* cube -> offset {col,row} */
  toOffset(c) {
    const col = c.x + ((c.z - (c.z & 1)) / 2);
    return { col, row: c.z };
  },

  distance(a, b) {          // a, b are {col,row}
    const ac = this.toCube(a.col, a.row);
    const bc = this.toCube(b.col, b.row);
    return Math.max(Math.abs(ac.x - bc.x), Math.abs(ac.y - bc.y), Math.abs(ac.z - bc.z));
  },

  neighbors(col, row) {
    const even = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
    const odd  = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
    const dirs = (row & 1) ? odd : even;
    return dirs.map(d => ({ col: col + d[0], row: row + d[1] }));
  },

  inBounds(col, row) {
    return col >= 0 && row >= 0 && col < CONFIG.MAP_COLS && row < CONFIG.MAP_ROWS;
  },

  /* hex center in world pixels */
  toPixel(col, row, size) {
    const x = size * Math.sqrt(3) * (col + 0.5 * (row & 1));
    const y = size * 1.5 * row;
    return { x, y };
  },

  /* world pixel -> nearest hex {col,row} via cube rounding */
  fromPixel(px, py, size) {
    const q = (Math.sqrt(3) / 3 * px - 1 / 3 * py) / size;
    const r = (2 / 3 * py) / size;
    return this._cubeRound(q, -q - r, r);
  },

  _cubeRound(x, y, z) {
    let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
    const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy > dz) ry = -rx - rz;
    else rz = -rx - ry;
    return this.toOffset({ x: rx, y: ry, z: rz });
  },

  /* all hexes within `radius` of center (inclusive), in bounds */
  area(center, radius) {
    const out = [];
    const cc = this.toCube(center.col, center.row);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = Math.max(-radius, -dx - radius); dy <= Math.min(radius, -dx + radius); dy++) {
        const dz = -dx - dy;
        const off = this.toOffset({ x: cc.x + dx, y: cc.y + dy, z: cc.z + dz });
        if (this.inBounds(off.col, off.row)) out.push(off);
      }
    }
    return out;
  },

  /* straight line of hexes from a to b (inclusive) — used for line of sight */
  line(a, b) {
    const N = this.distance(a, b);
    if (N === 0) return [a];
    const ac = this.toCube(a.col, a.row);
    const bc = this.toCube(b.col, b.row);
    const out = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = ac.x + (bc.x - ac.x) * t;
      const z = ac.z + (bc.z - ac.z) * t;
      out.push(this._cubeRound(x + 1e-6, -x - z - 2e-6, z + 1e-6));
    }
    return out;
  },

  key(col, row) { return col + "," + row; },
};
