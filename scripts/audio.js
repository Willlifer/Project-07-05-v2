/* ============ audio.js — looping music manager ============ */
"use strict";

/* Browsers block autoplay until the user interacts. We queue the requested
 * track and start it on the first pointerdown/keydown anywhere. */
const AudioMgr = {
  current: null,
  currentKey: null,
  unlocked: false,
  pending: null,

  init() {
    const unlock = () => {
      this.unlocked = true;
      if (this.pending) { const k = this.pending; this.pending = null; this.play(k); }
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  },

  play(assetKey) {
    if (assetKey === this.currentKey && this.current && !this.current.paused) return;
    if (!this.unlocked) { this.pending = assetKey; return; }
    this.stop();
    const path = Assets.path(assetKey);
    if (!path) return;
    const el = new Audio(path);
    el.loop = true;
    el.volume = 0.55;
    el.play().catch(() => { /* file missing or blocked — silence-safe */ });
    this.current = el;
    this.currentKey = assetKey;
  },

  stop() {
    if (this.current) {
      this.current.pause();
      this.current = null;
      this.currentKey = null;
    }
  },
};
