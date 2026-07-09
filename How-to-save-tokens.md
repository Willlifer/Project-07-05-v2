1. Start fresh sessions and be specific. This conversation is now very long; every message I send re-reads it. For new edits, /clear first, then ask in
  one message with the file named — e.g. "In scripts/config.js, change the SMG burst to 6 shots and buff Napalm to 8 dmg/turn." I just saved a memory note
  with the full architecture map, so a fresh session will know where everything lives without re-exploring the codebase.

  2. Batch changes. One message with five tweaks costs far less than five messages with one tweak each, because each round-trip re-reads the conversation.

  3. Know which file owns what — many edits you can even make yourself in a text editor:
  - scripts/config.js — all the numbers: weapon damage/range, skill descriptions and effects' magnitudes, map size, class names
  - scripts/dialogueData.js — every line of dialogue and story beat (plain data, very safe to hand-edit)
  - scripts/combat.js — combat rules; ai.js — enemy behavior; combatUI.js — HUD look
  - style.css — all visuals/layout outside the canvas

  4. Skip the automated testing loop. The big token sink in this build was the headless-browser verification harness. For small edits, just open index.html
  yourself, press F12, and if something breaks, paste me the exact console error — that's a one-line fix request instead of a test-infrastructure run.
  (The smoke_*.html files in the folder are leftover test harnesses; you can delete them or keep them for when you want me to re-verify a big change.)

  5. Don't paste whole files back at me. Reference the function or feature by name ("the accuracy formula", "Mina's victory dialogue") — I can find and
  edit it surgically with search tools.

  Rule of thumb: small, specific, batched requests in fresh sessions ≈ a few thousand tokens each. Vague requests ("improve the combat") or "rebuild X"
  style asks are what get expensive.