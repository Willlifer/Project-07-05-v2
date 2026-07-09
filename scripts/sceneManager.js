/* ============ sceneManager.js — scene registry + fade transitions ============ */
"use strict";

const SceneManager = {
  scenes: {},          // name -> { el, enter(data), exit() }
  active: null,

  register(name, def) {
    this.scenes[name] = def;
  },

  /* Fade to black, swap scenes, fade back in. */
  go(name, data) {
    const overlay = document.getElementById("fade-overlay");
    overlay.classList.add("active");
    setTimeout(() => {
      this._swap(name, data);
      setTimeout(() => overlay.classList.remove("active"), 80);
    }, 620);
  },

  /* Immediate swap, no fade (used by dev tools). */
  goInstant(name, data) {
    this._swap(name, data);
  },

  _swap(name, data) {
    if (this.active) {
      const old = this.scenes[this.active];
      if (old) {
        if (old.exit) old.exit();
        old.el.classList.add("hidden");
      }
    }
    const next = this.scenes[name];
    if (!next) { console.error("Unknown scene:", name); return; }
    next.el.classList.remove("hidden");
    this.active = name;
    if (next.enter) next.enter(data);
  },
};
