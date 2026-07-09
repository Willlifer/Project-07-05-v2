/* ============ assets.js — asset registry + placeholder tracking ============ */
"use strict";

/* Every art/audio asset the game references. `placeholder: true` entries are
 * logged in the dev panel Asset Viewer (in red) and in README "Missing Assets". */
const ASSETS = [
  // backgrounds
  { key: "bg_mountain", path: "assets/backgrounds/mountain.webp", kind: "background" },
  { key: "bg_forest",   path: "assets/backgrounds/forest.webp",   kind: "background" },
  { key: "bg_map",      path: "assets/backgrounds/map.webp",      kind: "background" },
  { key: "bg_mountainini", path: "assets/backgrounds/mountainini.webp", kind: "background", note: "alt mountain art" },
  { key: "bg_forestini",   path: "assets/backgrounds/forestini.webp",   kind: "background", note: "alt forest art" },
  { key: "img_title",   path: "assets/images/title.png", kind: "image", note: "title style reference" },

  // portraits
  { key: "wilonah_smug",    path: "assets/portraits/wilonah_smug.png",    kind: "portrait" },
  { key: "wilonah_annoyed", path: "assets/portraits/wilonah_annoyed.png", kind: "portrait",
    placeholder: true, note: "copy of wilonah_smug — needs real 'annoyed' art" },
  { key: "wilonah_alarmed", path: "assets/portraits/wilonah_alarmed.png", kind: "portrait",
    placeholder: true, note: "copy of wilonah_smug — needs real '!!!' art" },
  { key: "wilonah_glowing", path: "assets/portraits/wilonah_glowing.png", kind: "portrait",
    placeholder: true, note: "copy of wilonah_smug + CSS glow — needs real glowing art" },
  { key: "mina_sad",   path: "assets/portraits/mina_sad.png",   kind: "portrait" },
  { key: "mina_happy", path: "assets/portraits/mina_happy.png", kind: "portrait" },
  { key: "mina_mad",   path: "assets/portraits/mina_mad.png",   kind: "portrait" },
  { key: "bandit",   path: "assets/portraits/bandit.png",   kind: "portrait",
    placeholder: true, note: "generated placeholder — needs real bandit portrait" },
  { key: "ally",     path: "assets/portraits/ally.png",     kind: "portrait",
    placeholder: true, note: "generated placeholder — needs real ally portraits (x4)" },
  { key: "guard",    path: "assets/portraits/guard.png",    kind: "portrait",
    placeholder: true, note: "generated placeholder — needs real city-guard portraits" },
  { key: "merchant", path: "assets/portraits/merchant.png", kind: "portrait",
    placeholder: true, note: "generated placeholder — needs real merchant portrait" },

  // sprites
  { key: "wilonah_sprite", path: "assets/sprites/wilonah.png", kind: "sprite" },

  // audio
  { key: "title_theme",  path: "assets/audio/title_theme.mp3",  kind: "audio" },
  { key: "forest_theme", path: "assets/audio/forest_theme.mp3", kind: "audio" },
];

const Assets = {
  images: {},

  get(key) { return ASSETS.find(a => a.key === key); },
  path(key) { const a = this.get(key); return a ? a.path : ""; },

  /* Preload all image assets; resolves even if some fail (they get flagged). */
  preload() {
    const jobs = ASSETS.filter(a => a.kind !== "audio").map(a => new Promise(res => {
      const img = new Image();
      img.onload = () => { Assets.images[a.key] = img; res(); };
      img.onerror = () => { a.loadError = true; res(); };
      img.src = a.path;
    }));
    return Promise.all(jobs);
  },
};
