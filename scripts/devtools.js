/* ============ devtools.js — F1 developer panel ============ */
"use strict";

const DevTools = (() => {
  const el = document.getElementById("devpanel");
  const tabs = document.querySelectorAll("#devpanel-tabs button");
  const assetsTab = document.getElementById("devtab-assets");
  const dialogueTab = document.getElementById("devtab-dialogue");
  const settingsTab = document.getElementById("devtab-settings");

  function toggle() {
    if (el.classList.contains("hidden")) { render(); el.classList.remove("hidden"); }
    else el.classList.add("hidden");
  }

  function switchTab(name) {
    tabs.forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    assetsTab.classList.toggle("hidden", name !== "assets");
    dialogueTab.classList.toggle("hidden", name !== "dialogue");
    settingsTab.classList.toggle("hidden", name !== "settings");
  }

  /* ---------- Asset Viewer ---------- */
  function renderAssets() {
    let html = "<div class='asset-grid'>";
    for (const a of ASSETS) {
      html += "<div class='asset-card'>";
      if (a.kind === "audio") {
        html += "<div style='font-size:32px'>&#9835;</div>";
      } else {
        html += "<img src='" + a.path + "' alt=''>";
      }
      html += "<div>" + a.path.split("/").pop() + "</div>";
      if (a.placeholder) html += "<span class='placeholder-tag'>PLACEHOLDER: " + (a.note || "") + "</span>";
      else if (a.note) html += "<div style='color:#678'>" + a.note + "</div>";
      if (a.loadError) html += "<span class='placeholder-tag'>FAILED TO LOAD</span>";
      html += "</div>";
    }
    html += "</div>";
    assetsTab.innerHTML = html;
  }

  /* ---------- Dialogue Viewer ---------- */
  function renderDialogue() {
    dialogueTab.innerHTML = "<p style='color:#789;margin-bottom:10px'>Jump directly to a dialogue scene:</p>";
    for (const key of Object.keys(DIALOGUE_SCENES)) {
      const scene = DIALOGUE_SCENES[key];
      const labels = scene.nodes.filter(n => n.label).map(n => n.label);
      const addBtn = (label, jumpLabel) => {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.addEventListener("click", () => {
          // give defaults so mid-scene jumps don't explode on unchosen weapon/element
          if (!GameState.weapon) GameState.weapon = "rifle";
          if (!GameState.element) GameState.element = "fire";
          el.classList.add("hidden");
          SceneManager.goInstant("dialogue", { scene: key, label: jumpLabel });
        });
        dialogueTab.appendChild(btn);
      };
      addBtn("▶ " + key + " (from start)", null);
      for (const l of labels) addBtn("    ↳ " + key + " @ " + l, l);
    }
    const btn = document.createElement("button");
    btn.textContent = "▶ jump straight to combat";
    btn.addEventListener("click", () => {
      if (!GameState.weapon) GameState.weapon = "rifle";
      if (!GameState.element) GameState.element = "fire";
      el.classList.add("hidden");
      SceneManager.goInstant("combat");
    });
    dialogueTab.appendChild(btn);
  }

  /* ---------- Settings (Claude API key) ---------- */
  function renderSettings() {
    settingsTab.innerHTML = "";
    const label = document.createElement("label");
    label.textContent = "Anthropic API key (for free-text reactive narration)";
    const note = document.createElement("div");
    note.className = "note";
    note.textContent = "Stored in localStorage only. Leave blank to use the built-in offline narrator. " +
      "Calls go directly from your browser to api.anthropic.com.";
    const input = document.createElement("input");
    input.type = "password";
    input.placeholder = "sk-ant-...";
    input.value = Narrator.apiKey;
    const save = document.createElement("button");
    save.textContent = "Save key";
    save.addEventListener("click", () => {
      Narrator.apiKey = input.value.trim();
      save.textContent = "Saved ✓";
      setTimeout(() => { save.textContent = "Save key"; }, 1200);
    });
    settingsTab.append(label, note, input, save);
  }

  function render() {
    renderAssets();
    renderDialogue();
    renderSettings();
  }

  tabs.forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.getElementById("devpanel-close").addEventListener("click", () => el.classList.add("hidden"));
  window.addEventListener("keydown", ev => {
    if (ev.key === "F1") { ev.preventDefault(); toggle(); }
  });

  return { toggle };
})();
