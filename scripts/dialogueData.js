/* ============ dialogueData.js — dialogue scripts ============ */
"use strict";

/* Node types understood by dialogue.js:
 *  { type:'line',   speaker, portrait, side:'left'|'right', text, glow?, alarmed? }
 *  { type:'narr',   text }                       — unnamed narration
 *  { type:'clear' }                              — remove all portraits
 *  { type:'choice', prompt, options:[{label,value}], apply(value) }
 *  { type:'freetext', rounds, forceCombat, situation }  — reactive narration
 *  { type:'combat' }                             — hand off to combat scene
 *  { type:'title' }                              — back to title (end of slice)
 *  { label:'x' }    on any node — jump target for engine.start(scene, label)
 */

const DIALOGUE_SCENES = {

  /* ---------- Scene 2: Forest Dialogue ---------- */
  forest_intro: {
    bg: "assets/backgrounds/forest.webp",
    music: "forest_theme",
    nodes: [
      { type: "line", speaker: "Wilonah", portrait: "wilonah_smug", side: "left",
        text: "Mm. Sun's out for once. Almost makes the mud worth it." },
      { type: "narr",
        text: "Wilonah picks her way along the forest path among the low branches — walking, mildly annoyed, enjoying the sunlight, her weapon slung comfortably at her side." },

      { label: "weapon_choice",
        type: "choice", prompt: "What weapon is it?",
        options: [
          { label: "Pistol", value: "pistol" },
          { label: "Submachine Gun", value: "smg" },
          { label: "Marksman Rifle", value: "marksman" },
          { label: "Shotgun", value: "shotgun" },
          { label: "Rifle", value: "rifle" },
        ],
        apply: v => { GameState.weapon = v; } },

      { type: "narr",
        text: () => "Yes, she has a " + WEAPONS[GameState.weapon].name.toLowerCase() +
                    " at her side. Of course, she's very good with it." },

      { type: "line", speaker: "Wilonah", portrait: "wilonah_annoyed", side: "left",
        text: "That merchant swore up and down he'd be at the crossroads by midday. It is well past midday. If I hiked out here for nothing, I'm charging double." },
      { type: "narr",
        text: "She continues down the path, grumbling. Then — shouting, somewhere ahead. She slows. Carriage tracks veer sharply off the road, tearing through the underbrush." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_alarmed", side: "left",
        text: "!!!" },
      { type: "narr",
        text: "Twenty feet away, half-buried in ferns, lies a case of dark redwood embroidered with gold thread. It did not fall there gently." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_alarmed", side: "left",
        text: "...That's his. That's definitely his." },
      { type: "narr",
        text: "She runs to it, eyes flicking to every shiver of movement in the trees, and works the latches open." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_glowing", side: "left", glow: true,
        text: "Oh. Oh, that's not trade goods." },
      { type: "narr",
        text: "Six marbles rest in velvet, each one alive with slow-turning light: fire, ice, wind, thunder, dark, and light. A faint glow washes over Wilonah's face. She knows the stories — crush one, and its element becomes yours." },
      { type: "narr",
        text: "From beyond the trees, the screaming continues." },

      { type: "choice", prompt: "What is her choice?",
        options: [
          { label: "Fire", value: "fire" },
          { label: "Ice", value: "ice" },
          { label: "Wind", value: "wind" },
          { label: "Thunder", value: "thunder" },
          { label: "Dark", value: "dark" },
          { label: "Light", value: "light" },
        ],
        apply: v => { GameState.element = v; } },

      { type: "narr",
        text: () => "Wilonah closes her fist. The " + ELEMENTS[GameState.element].name.toLowerCase() +
                    " marble gives way with a sound like a struck bell — and color floods up her arm, running bright from wrist to elbow. The power settles in like it has always lived there." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_glowing", side: "left", glow: true,
        text: () => "A " + CLASS_NAMES[GameState.weapon][GameState.element] +
                    ", then. I can work with that." },
      { type: "narr",
        text: "She crests the rise. Below: five bandits circling a broken carriage, a woman shouting furiously from inside it. Wilonah is slightly off-road, on higher ground, shaded by the trees. The bandits have no knowledge of magic." },

      { type: "freetext", rounds: 3, forceCombat: true,
        situation: "Wilonah stands hidden on high ground above five bandits who are circling a broken merchant carriage; a woman is shouting from inside it. Wilonah has just crushed an elemental marble and gained her element's power. The bandits do not know magic exists. Combat is about to become unavoidable." },

      { type: "narr",
        text: "No more time to weigh options. The nearest bandit turns, squints up the slope — and shouts. Weapons come up all around the carriage." },
      { type: "combat" },
    ],
  },

  /* ---------- Post-battle: victory epilogue ---------- */
  victory: {
    bg: "assets/backgrounds/forest.webp",
    music: "forest_theme",
    nodes: [
      { type: "narr",
        text: "The last bandit drops. Smoke and elemental haze drift between the trees. The city guard reinforcements pick their way through the aftermath, wide-eyed." },
      { type: "line", speaker: "Mina", portrait: "mina_happy", side: "right",
        text: "That was — okay, that was the single most educational thing I've seen since joining the guard, and I once watched the quartermaster explain taxes for three hours." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_smug", side: "left",
        text: "You're welcome. Tell your captain the road's clear. And that someone owes me a merchant." },
      { type: "line", speaker: "Mina", portrait: "mina_happy", side: "right",
        text: "Seriously though — thank you. We'd have arrived to a much uglier scene without you. I'm Mina. Marksman rifle, Light magic, chronically underpaid." },
      { type: "line", speaker: "Mina", portrait: "mina_sad", side: "right",
        text: "Wait. Hold on. I know you from somewhere. I *know* I know you from somewhere. It's going to drive me insane all week." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_smug", side: "left",
        text: "I have one of those faces. Gorgeous and unforgettable." },
      { type: "line", speaker: "Mina", portrait: "mina_happy", side: "right",
        text: "Ha! And modest. Look — your magic. That was a fresh imbuement, wasn't it? The color's still bright on your arm. What's it *feel* like? I practice Light work every off-shift and I still singe people by accident. ...One person. Twice. He's fine." },
      { type: "line", speaker: "Mina", portrait: "mina_happy", side: "right",
        text: "You know it's a miracle any of this works at all? Marbles and muskets showing up in the same century. My theory is the first gunsmith was an elementalist who got tired of chanting. Buy me a drink sometime and I'll bore you completely breathless about it." },
      { type: "line", speaker: "Wilonah", portrait: "wilonah_smug", side: "left",
        text: "Careful, guardswoman. That almost sounded like an invitation." },
      { type: "line", speaker: "Mina", portrait: "mina_happy", side: "right",
        text: "...It almost was." },
      { type: "narr",
        text: "A small, indignant voice squeaks from inside the overturned carriage." },
      { type: "line", speaker: "???", portrait: "merchant", side: "right",
        text: "HELLO? Yes, hi, wonderful speech, very moving — THE DOOR IS STILL JAMMED and I am STILL IN THE CARRIAGE." },

      { type: "freetext", rounds: 2, forceCombat: false,
        situation: "The battle is won. Wilonah and Mina (a flirty city-guard marksman with Light magic) stand among defeated bandits. The merchant — Wilonah's actual client — is trapped inside the overturned carriage with a jammed door, calling for help. Wilonah's arm still glows with her new element." },

      { type: "line", speaker: "Wilonah", portrait: "wilonah_smug", side: "left",
        text: "Well. Marbles delivered, merchant retrieved, new admirer acquired. Not a bad afternoon's work." },
      { type: "narr",
        text: "— End of vertical slice. Thanks for playing! —" },
      { type: "title" },
    ],
  },
};
