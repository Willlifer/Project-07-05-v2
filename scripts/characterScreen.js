/* ============ characterScreen.js — FE-style personal data screen ============ */
"use strict";

const CharScreen = (() => {
  const el = document.getElementById("char-screen");
  const tabsEl = document.getElementById("char-tabs");
  const bodyEl = document.getElementById("char-body");

  const TABS = ["Character Details", "Class Details / Abilities", "Relationships"];
  let tabIndex = 0;
  let unit = null;

  function visible() { return !el.classList.contains("hidden"); }

  function toggle(u) {
    if (visible()) { hide(); return; }
    unit = u;
    tabIndex = 0;
    render();
    el.classList.remove("hidden");
  }

  function hide() { el.classList.add("hidden"); }

  function cycle(dir) {
    tabIndex = (tabIndex + dir + TABS.length) % TABS.length;
    render();
  }

  function statRow(label, value, mod) {
    return "<tr><td class='stat-label'>" + label + "</td><td>" + value +
      (mod ? " <span class='stat-mod" + (mod.startsWith("-") ? " neg" : "") + "'>" + mod + "</span>" : "") +
      "</td></tr>";
  }

  function render() {
    tabsEl.innerHTML = "";
    TABS.forEach((t, i) => {
      const d = document.createElement("div");
      d.className = "ctab" + (i === tabIndex ? " active" : "");
      d.textContent = t;
      d.addEventListener("click", () => { tabIndex = i; render(); });
      tabsEl.appendChild(d);
    });

    const u = unit;
    const w = WEAPONS[u.weapon];
    const spriteSrc = Assets.path(u.sprite || u.portrait);
    const speedModTxt = w.speedMod > 0 ? "+" + w.speedMod : (w.speedMod < 0 ? String(w.speedMod) : "");
    const conditions = u.statuses.map(s => s.label).filter(Boolean).join(", ") || "Healthy";

    if (tabIndex === 0) {
      bodyEl.innerHTML =
        "<div class='char-flex'>" +
        "<img class='char-sprite' src='" + spriteSrc + "' alt=''>" +
        "<div>" +
        "<h3>" + u.name + " — " + Units.className(u) + "</h3>" +
        "<table>" +
        statRow("Level", u.level) +
        statRow("Experience", u.exp) +
        statRow("HP", u.hp + (u.tempHp ? "(+" + u.tempHp + ")" : "") + " / " + u.maxHp) +
        statRow("Accuracy", "+" + u.acc) +
        statRow("Speed", u.speed, speedModTxt ? speedModTxt + " (" + w.name + ")" : "") +
        statRow("Luck", u.luck) +
        statRow("Defense", u.def) +
        statRow("Resistance", u.res) +
        statRow("Move", u.move + " hexes/turn") +
        statRow("Weapon type", w.name) +
        statRow("Magic type", u.element ? ELEMENTS[u.element].name : "None") +
        statRow("Current condition", conditions) +
        "</table></div></div>";
    } else if (tabIndex === 1) {
      let html = "<div class='char-flex'><img class='char-sprite' src='" + spriteSrc + "' alt=''><div>";
      html += "<h3>Class: " + Units.className(u) + "</h3>";
      html += "<h3>Weapon — " + w.name + "</h3><ul>";
      html += "<li><b>" + w.basic.name + "</b> — " + w.basic.desc + "</li>";
      for (const t of w.tiers) {
        const locked = t.tier > 1;
        html += "<li class='" + (locked ? "locked" : "") + "'>Tier " + t.tier + ": <b>" + t.name + "</b> — " + t.desc +
          (locked ? " (unlocks later)" : "") + "</li>";
      }
      html += "</ul>";
      if (u.element) {
        const e = ELEMENTS[u.element];
        html += "<h3>Magic — " + e.name + "</h3><p style='font-size:13px;color:#cbb'>Focus: " + e.blurb + "</p><ul>";
        for (const s of e.skills) {
          html += "<li><b>" + s.name + "</b>" + (s.type === "augment" ? " (augment)" : "") + " — " + s.desc + "</li>";
        }
        html += "</ul>";
      } else {
        html += "<h3>Magic</h3><p>No elemental imbuement.</p>";
      }
      html += "</div></div>";
      bodyEl.innerHTML = html;
    } else {
      bodyEl.innerHTML =
        "<h3>Relationships</h3>" +
        "<p style='color:#998;line-height:1.6'>No bonds recorded yet.<br><br>" +
        "<i>(Placeholder — the relationship/support system is a future extension point. " +
        "Mina seems to think she knows " + (u.isMain ? "you" : u.name) + " from somewhere...)</i></p>";
    }
  }

  window.addEventListener("keydown", ev => {
    if (!visible()) return;
    if (ev.target && ev.target.tagName === "INPUT") return;
    if (ev.key === "q" || ev.key === "Q") cycle(-1);
    if (ev.key === "e" || ev.key === "E") cycle(1);
    if (ev.key === "Escape" || ev.key === "c" || ev.key === "C") { ev.stopImmediatePropagation(); hide(); }
  }, true);

  return { toggle, hide, visible };
})();
