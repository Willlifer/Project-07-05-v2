/* ============ combatUI.js — combat HUD: panels, minimap, cut-in, overlays ============ */
"use strict";

const CombatUI = (() => {
  const actingPanel = document.getElementById("panel-acting");
  const hoverPanel = document.getElementById("panel-hover");
  const objectiveEl = document.getElementById("objective");
  const minimap = document.getElementById("minimap");
  const feedLog = document.getElementById("side-feed-log");
  const feedInput = document.getElementById("side-feed-input");
  const feedSend = document.getElementById("side-feed-send");
  const menuEl = document.getElementById("action-menu");
  const tooltipEl = document.getElementById("acc-tooltip");
  const cutinEl = document.getElementById("cutin");
  const cutinBg = document.getElementById("cutin-bg");
  const cutinLeft = document.getElementById("cutin-left");
  const cutinRight = document.getElementById("cutin-right");
  const cutinText = document.getElementById("cutin-text");
  const overlayEl = document.getElementById("scenario-overlay");

  /* ---------- unit panels ---------- */
  function fillPanel(panel, unit) {
    if (!unit) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    panel.querySelector(".up-portrait").src = Assets.path(unit.portrait);
    panel.querySelector(".up-name").textContent = unit.name;
    panel.querySelector(".up-class").textContent =
      Units.className(unit) + "  ·  " + WEAPONS[unit.weapon].name +
      (unit.element ? " / " + ELEMENTS[unit.element].name : " / no magic");
    const st = unit.statuses.map(s => s.label).filter(Boolean).join(", ");
    panel.querySelector(".up-hp").textContent =
      "HP " + unit.hp + (unit.tempHp ? "(+" + unit.tempHp + ")" : "") + " / " + unit.maxHp +
      (st ? "   [" + st + "]" : "");
    panel.querySelector(".up-thoughts").textContent =
      unit.thoughts ? "“" + unit.thoughts + "”" : "“???”";
  }

  function showActing(unit) { fillPanel(actingPanel, unit); }
  function showHover(unit) { fillPanel(hoverPanel, unit); }

  function setObjective(text) { objectiveEl.textContent = text; }

  /* ---------- minimap ---------- */
  function drawMinimap(state) {
    const ctx = minimap.getContext("2d");
    const w = minimap.width, h = minimap.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(20,26,20,0.9)";
    ctx.fillRect(0, 0, w, h);
    const sx = w / CONFIG.MAP_COLS, sy = h / CONFIG.MAP_ROWS;
    ctx.fillStyle = "#3d4a38";
    for (const key of state.obstacles) {
      const [c, r] = key.split(",").map(Number);
      ctx.fillRect(c * sx, r * sy, Math.max(sx, 1.5), Math.max(sy, 1.5));
    }
    for (const u of state.units) {
      if (u.dead) continue;
      ctx.fillStyle = u.isMain ? "#ffe15c" : (u.faction === "player" ? "#6fb7ff" : "#ff6b5c");
      ctx.fillRect(u.pos.col * sx - 1, u.pos.row * sy - 1, 4, 4);
    }
    // camera viewport rectangle
    if (state.view) {
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.strokeRect(state.view.c0 * sx, state.view.r0 * sy,
        (state.view.c1 - state.view.c0) * sx, (state.view.r1 - state.view.r0) * sy);
    }
  }

  /* ---------- side commentary feed ---------- */
  function feed(name, text, sys) {
    const div = document.createElement("div");
    div.className = "feed-line" + (sys ? " feed-sys" : "");
    if (name) {
      const b = document.createElement("b");
      b.textContent = name + ": ";
      div.appendChild(b);
    }
    div.appendChild(document.createTextNode(text));
    feedLog.appendChild(div);
    while (feedLog.children.length > 60) feedLog.removeChild(feedLog.firstChild);
    feedLog.scrollTop = feedLog.scrollHeight;
  }

  async function submitFeed() {
    const text = feedInput.value.trim();
    if (!text) return;
    feedInput.value = "";
    feed("Wilonah", text);
    const reply = await Narrator.narrate(Combat.narrationContext(), text);
    feed(null, reply, true);
  }
  feedSend.addEventListener("click", submitFeed);
  feedInput.addEventListener("keydown", ev => {
    ev.stopPropagation();
    if (ev.key === "Enter") submitFeed();
  });

  /* ---------- action menu ---------- */
  function showMenu(x, y, sections) {
    menuEl.innerHTML = "";
    for (const sec of sections) {
      if (sec.title) {
        const t = document.createElement("div");
        t.className = "am-title";
        t.textContent = sec.title;
        menuEl.appendChild(t);
      }
      for (const item of sec.items) {
        const btn = document.createElement("button");
        btn.innerHTML = "";
        btn.appendChild(document.createTextNode(item.label));
        if (item.sub) {
          const s = document.createElement("small");
          s.textContent = item.sub;
          btn.appendChild(s);
        }
        btn.disabled = !!item.disabled;
        if (!item.disabled) btn.addEventListener("click", ev => { ev.stopPropagation(); item.onClick(); });
        menuEl.appendChild(btn);
      }
    }
    menuEl.classList.remove("hidden");
    const rect = menuEl.getBoundingClientRect();
    const px = Math.min(x, window.innerWidth - rect.width - 12);
    const py = Math.min(y, window.innerHeight - rect.height - 12);
    menuEl.style.left = Math.max(4, px) + "px";
    menuEl.style.top = Math.max(4, py) + "px";
  }
  function hideMenu() { menuEl.classList.add("hidden"); }

  /* ---------- accuracy tooltip ---------- */
  function showTooltip(x, y, text) {
    tooltipEl.textContent = text;
    tooltipEl.classList.remove("hidden");
    tooltipEl.style.left = (x + 16) + "px";
    tooltipEl.style.top = (y + 12) + "px";
  }
  function hideTooltip() { tooltipEl.classList.add("hidden"); }

  /* ---------- combat resolution cut-in ----------
   * Blurred snapshot of the live map behind two combatants whose spacing
   * scales with their real hex distance. `events` is a list of
   * { side:'left'|'right', text, kind:'dmg'|'miss'|'heal' } shown in order. */
  function unitVisual(unit, container) {
    container.innerHTML = "";
    const img = document.createElement("img");
    img.src = Assets.path(unit.sprite || unit.portrait);
    container.appendChild(img);
  }

  async function cutIn(attacker, defender, dist, events, summary) {
    const mapCanvas = document.getElementById("combat-canvas");
    cutinBg.width = mapCanvas.width;
    cutinBg.height = mapCanvas.height;
    cutinBg.getContext("2d").drawImage(mapCanvas, 0, 0);

    // spacing: 2 hexes apart => near center; 10+ => far apart (clamped)
    const t = Math.min(Math.max((dist - 2) / 10, 0), 1);
    const inset = 32 - t * 26; // % from each edge
    cutinLeft.style.left = inset + "%";
    cutinRight.style.right = inset + "%";
    unitVisual(attacker, cutinLeft);
    unitVisual(defender, cutinRight);
    cutinText.textContent = attacker.name + "  ⚔  " + defender.name;
    cutinEl.classList.remove("hidden");

    await wait(420);
    for (const ev of events) {
      const host = ev.side === "left" ? cutinLeft : cutinRight;
      const f = document.createElement("div");
      f.className = "dmg-float" + (ev.kind === "miss" ? " miss" : ev.kind === "heal" ? " heal" : "");
      f.textContent = ev.text;
      f.style.left = (30 + Math.random() * 40) + "%";
      f.style.top = (10 + Math.random() * 30) + "%";
      host.appendChild(f);
      await wait(330);
    }
    if (summary) cutinText.textContent = summary;
    await wait(700);
    cutinEl.classList.add("hidden");
    cutinLeft.innerHTML = "";
    cutinRight.innerHTML = "";
  }

  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

  /* ---------- scenario overlay (Esc) ---------- */
  function showScenario(state) {
    document.getElementById("scenario-objective").textContent = state.objective;
    const fill = (id, list) => {
      const ul = document.getElementById(id);
      ul.innerHTML = "";
      for (const u of list) {
        const li = document.createElement("li");
        li.textContent = u.name + " — " + (u.dead ? "down" : "HP " + u.hp + "/" + u.maxHp);
        if (u.dead) li.style.color = "#775";
        ul.appendChild(li);
      }
    };
    fill("scenario-allies", state.units.filter(u => u.faction === "player"));
    fill("scenario-enemies", state.units.filter(u => u.faction === "enemy"));
    const main = state.units.find(u => u.isMain);
    document.getElementById("scenario-thoughts").textContent =
      main && !main.dead ? "“" + main.thoughts + "”" : "…";
    overlayEl.classList.remove("hidden");
  }
  function hideScenario() { overlayEl.classList.add("hidden"); }
  function scenarioVisible() { return !overlayEl.classList.contains("hidden"); }
  document.getElementById("scenario-close").addEventListener("click", hideScenario);

  return {
    showActing, showHover, setObjective, drawMinimap, feed,
    showMenu, hideMenu, showTooltip, hideTooltip,
    cutIn, showScenario, hideScenario, scenarioVisible, wait,
  };
})();
