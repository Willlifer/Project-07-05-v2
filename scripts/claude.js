/* ============ claude.js — free-text reactive narration ============ */
"use strict";

/* Sends scene context + the player's free-text action to Claude and returns a
 * short second-person narrative reaction. Runs client-side (browser fetch to
 * the Messages API — requires the dangerous-direct-browser-access opt-in
 * header). If no API key is configured (dev panel F1 → Settings) or the call
 * fails, a local template narrator keeps the game fully playable offline. */
const Narrator = {
  MODEL: "claude-opus-4-8",

  get apiKey() { return localStorage.getItem("coe_api_key") || ""; },
  set apiKey(v) { localStorage.setItem("coe_api_key", v || ""); },

  /* context: { situation, recentLines[], forceCombat } ; playerText: string
   * Returns Promise<string> — never rejects. */
  async narrate(context, playerText) {
    if (this.apiKey) {
      try {
        return await this._callClaude(context, playerText);
      } catch (err) {
        console.warn("Claude narration failed, using local fallback:", err);
      }
    }
    return this._localNarrate(context, playerText);
  },

  async _callClaude(context, playerText) {
    const weapon = GameState.weapon ? WEAPONS[GameState.weapon].name : "a weapon";
    const element = GameState.element ? ELEMENTS[GameState.element].name : "no element yet";
    const system =
      "You are the narrator of 'Crescendo of Elements', a Fire Emblem-style tactics " +
      "game with a medieval setting where working firearms and elemental magic both exist. " +
      "The player controls Wilonah, a sharp-tongued, confident mercenary carrying a " +
      weapon + " and imbued with " + element + " magic. " +
      "Respond to the player's free-text action with a short second-person narrative " +
      "reaction of 2-4 sentences. Stay consistent with the provided scene context. " +
      "Never contradict earlier narration. Do not use markdown or headers — plain prose only." +
      (context.forceCombat
        ? " If the player's action attempts to flee or avoid the fight, narrate an " +
          "in-fiction reason it fails (the path back is blocked, a bandit spots her, etc.) " +
          "and end with combat becoming unavoidable."
        : "");

    const userMsg =
      "SCENE CONTEXT: " + context.situation + "\n" +
      (context.recentLines && context.recentLines.length
        ? "RECENT NARRATION:\n" + context.recentLines.slice(-6).join("\n") + "\n" : "") +
      "PLAYER ACTION: " + playerText;

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: this.MODEL,
        max_tokens: 300,
        system: system,
        messages: [{ role: "user", content: userMsg }],
      }),
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    if (data.stop_reason === "refusal") throw new Error("refusal");
    const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
    if (!text) throw new Error("empty response");
    return text;
  },

  /* Offline fallback: keyword-matched canned reactions. */
  _localNarrate(context, playerText) {
    const t = (playerText || "").toLowerCase();
    const el = GameState.element ? ELEMENTS[GameState.element].name.toLowerCase() : "elemental";
    let out;
    if (/run|flee|leave|escape|retreat|back away|walk away/.test(t) && context.forceCombat) {
      out = "You turn to slip back up the road — and freeze. Two more bandits have circled " +
            "behind you, cutting off the path through the trees. One of them whistles sharply. " +
            "Every head by the carriage snaps toward you. So much for the quiet option.";
    } else if (/shoot|fire|shot|attack|blast|kill/.test(t)) {
      out = "Your finger finds the trigger with the ease of long habit. The " + el +
            " power coiled along your arm hums in anticipation, eager to ride the first bullet out. " +
            "The bandits haven't noticed the higher ground working against them — yet.";
    } else if (/hide|sneak|quiet|stealth|crouch|cover/.test(t)) {
      out = "You sink lower behind a moss-slick root, breath slow, boots silent on wet leaves. " +
            "From here you count them again: five, spread sloppy around the broken carriage. " +
            "Amateurs. The woman inside shouts again, and one of them kicks the door.";
    } else if (/talk|shout|yell|call|negotiate|hey|speak/.test(t)) {
      out = "\"Gentlemen!\" Your voice carries down the slope, bright and unbothered. Five heads " +
            "turn at once. There's a pause — the particular silence of men doing arithmetic about " +
            "one woman on high ground. One of them draws steel anyway. Talk was never going to be enough.";
    } else if (/magic|marble|element|power|cast/.test(t)) {
      out = "You flex your hand and the " + el + " power answers, tracing bright veins from wrist " +
            "to elbow. It's new, and it's hungry, and it wants out. The bandits below have no idea " +
            "what just walked into their afternoon.";
    } else if (/wait|watch|observe|look|assess/.test(t)) {
      out = "You hold still and let the scene assemble itself: five bandits, one broken carriage, " +
            "one furious voice inside it, and no lookout posted uphill. Whoever runs this crew " +
            "should be fired. Preferably by you, in a few seconds, repeatedly.";
    } else {
      out = "You commit to it before doubt gets a vote — the same way you do everything. The wind " +
            "shifts through the branches overhead, the " + el + " power prickles along your arm, " +
            "and below you one of the bandits laughs at something that is about to stop being funny.";
    }
    if (context.forceCombat && !/run|flee|leave|escape|retreat/.test(t)) {
      out += " Steel scrapes leather below. There's no putting this off any longer.";
    }
    return Promise.resolve(out);
  },
};
