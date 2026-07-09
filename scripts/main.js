/* ============ main.js — boot ============ */
"use strict";

window.addEventListener("DOMContentLoaded", async () => {
  AudioMgr.init();

  SceneManager.register("title", TitleScene);
  SceneManager.register("dialogue", DialogueScene);
  SceneManager.register("combat", Combat);

  await Assets.preload();

  SceneManager.goInstant("title");
});
