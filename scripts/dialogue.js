/* ============ dialogue.js — visual-novel dialogue engine ============ */
"use strict";

const DialogueScene = (() => {
  const el = document.getElementById("dialogue-screen");
  const bgEl = document.getElementById("dlg-bg");
  const spritesEl = document.getElementById("dlg-sprites");
  const nameEl = document.getElementById("dlg-name");
  const textEl = document.getElementById("dlg-text");
  const advEl = document.getElementById("dlg-adv");
  const choicesEl = document.getElementById("dlg-choices");
  const freetextEl = document.getElementById("dlg-freetext");
  const ftInput = document.getElementById("dlg-freetext-input");
  const ftSend = document.getElementById("dlg-freetext-send");

  let sceneKey = null;
  let nodes = [];
  let index = 0;
  let typing = false;         // typewriter in progress
  let typeTimer = null;
  let fullText = "";
  let awaitingAdvance = false;
  let inputMode = null;       // 'choice' | 'freetext' | null
  let ftRoundsLeft = 0;
  let ftNode = null;
  let portraits = {};         // side -> { img, speaker }

  /* ------- typewriter ------- */
  let typeDone = null;
  function typeOut(text, done) {
    clearInterval(typeTimer);
    fullText = text;
    typeDone = done || null;
    textEl.textContent = "";
    advEl.classList.remove("on");
    typing = true;
    let i = 0;
    typeTimer = setInterval(() => {
      i += 1;
      textEl.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(typeTimer);
        typing = false;
        advEl.classList.add("on");
        fireTypeDone();
      }
    }, 18);
  }

  function fireTypeDone() {
    const cb = typeDone;
    typeDone = null;
    if (cb) cb();
  }

  function completeTyping() {
    clearInterval(typeTimer);
    typing = false;
    textEl.textContent = fullText;
    advEl.classList.add("on");
    fireTypeDone();
  }

  /* ------- portraits ------- */
  function showPortrait(assetKey, side, opts = {}) {
    const existing = portraits[side];
    if (existing && existing.assetKey === assetKey) {
      applyPortraitState(side, opts);
      return;
    }
    if (existing) existing.img.remove();
    const img = document.createElement("img");
    img.className = "dlg-portrait " + side + " enter-" + side;
    img.src = Assets.path(assetKey) || "";
    spritesEl.appendChild(img);
    portraits[side] = { img, assetKey };
    applyPortraitState(side, opts);
  }

  function applyPortraitState(activeSide, opts) {
    for (const side of Object.keys(portraits)) {
      const p = portraits[side];
      p.img.classList.toggle("dim", side !== activeSide);
      if (side === activeSide) p.img.classList.toggle("glow", !!opts.glow);
    }
  }

  function dimAll() {
    for (const side of Object.keys(portraits)) portraits[side].img.classList.add("dim");
  }

  function clearPortraits() {
    spritesEl.innerHTML = "";
    portraits = {};
  }

  /* ------- node execution ------- */
  function resolveText(t) { return typeof t === "function" ? t() : t; }

  function runNode() {
    const node = nodes[index];
    if (!node) return;
    inputMode = null;
    choicesEl.classList.add("hidden");
    freetextEl.classList.add("hidden");

    switch (node.type) {
      case "line": {
        nameEl.textContent = node.speaker;
        showPortrait(node.portrait, node.side || "left", { glow: node.glow });
        awaitingAdvance = true;
        typeOut(resolveText(node.text));
        break;
      }
      case "narr": {
        nameEl.textContent = "";
        dimAll();
        awaitingAdvance = true;
        typeOut(resolveText(node.text));
        break;
      }
      case "clear": {
        clearPortraits();
        advance();
        break;
      }
      case "choice": {
        nameEl.textContent = "";
        dimAll();
        awaitingAdvance = false;
        typeOut(node.prompt, () => showChoices(node));
        break;
      }
      case "freetext": {
        ftNode = node;
        ftRoundsLeft = node.rounds || 1;
        nameEl.textContent = "";
        dimAll();
        awaitingAdvance = false;
        typeOut("What do you do?", () => showFreetext());
        break;
      }
      case "combat": {
        SceneManager.go("combat");
        break;
      }
      case "title": {
        SceneManager.go("title");
        break;
      }
      default:
        advance();
    }
  }

  function advance() {
    index += 1;
    if (index < nodes.length) runNode();
  }

  /* ------- choices ------- */
  function showChoices(node) {
    inputMode = "choice";
    choicesEl.innerHTML = "";
    for (const opt of node.options) {
      const btn = document.createElement("button");
      btn.textContent = opt.label;
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (inputMode !== "choice") return; // stale menu — ignore
        if (node.apply) node.apply(opt.value);
        inputMode = null;
        choicesEl.classList.add("hidden");
        choicesEl.innerHTML = "";
        advance();
      });
      choicesEl.appendChild(btn);
    }
    choicesEl.classList.remove("hidden");
  }

  /* ------- free text ------- */
  function showFreetext() {
    inputMode = "freetext";
    ftInput.value = "";
    freetextEl.classList.remove("hidden");
    ftInput.focus();
  }

  async function submitFreetext() {
    const text = ftInput.value.trim();
    if (!text) return;
    freetextEl.classList.add("hidden");
    inputMode = null;
    GameState.standoffLog.push("Player: " + text);
    nameEl.textContent = "";
    typeOut(". . .");
    const lastRound = ftRoundsLeft <= 1;
    const reply = await Narrator.narrate({
      situation: ftNode.situation,
      recentLines: GameState.standoffLog,
      forceCombat: ftNode.forceCombat && lastRound,
    }, text);
    GameState.standoffLog.push(reply);
    ftRoundsLeft -= 1;
    awaitingAdvance = false;
    typeOut(reply, () => {
      if (ftRoundsLeft > 0 && !fledEarly(text)) {
        showFreetext();
      } else {
        awaitingAdvance = true; // click to move past the final reaction
      }
    });
  }

  /* If the player tries to flee, the narrator forces combat immediately. */
  function fledEarly(text) {
    return ftNode.forceCombat && /\b(run|flee|escape|retreat|leave)\b/i.test(text);
  }

  /* ------- click behavior -------
   * First click completes the typewriter; second click advances. */
  function onClick() {
    if (inputMode) return;
    if (typing) { completeTyping(); return; }
    if (awaitingAdvance) { awaitingAdvance = false; advance(); }
  }

  /* ------- scene lifecycle ------- */
  function enter(data) {
    data = data || {};
    sceneKey = data.scene || "forest_intro";
    const scene = DIALOGUE_SCENES[sceneKey];
    bgEl.style.backgroundImage = "url('" + scene.bg + "')";
    AudioMgr.play(scene.music);
    nodes = scene.nodes;
    clearPortraits();
    textEl.textContent = "";
    nameEl.textContent = "";
    index = 0;
    if (data.label) {
      const li = nodes.findIndex(n => n.label === data.label);
      if (li >= 0) index = li;
    }
    runNode();
  }

  function exit() {
    clearInterval(typeTimer);
    typing = false;
  }

  el.addEventListener("click", onClick);
  ftSend.addEventListener("click", ev => { ev.stopPropagation(); submitFreetext(); });
  ftInput.addEventListener("click", ev => ev.stopPropagation());
  ftInput.addEventListener("keydown", ev => {
    ev.stopPropagation();
    if (ev.key === "Enter") submitFreetext();
  });

  return { el, enter, exit };
})();
