/* ============ title.js — Scene 1: title screen ============ */
"use strict";

/* Mountain background, drifting 3x3 sand particles (Three.js, with a 2D-canvas
 * fallback if the CDN is unreachable), alternating wind gusts every 5-10s,
 * handwriting-style title reveal, click anywhere to continue. */
const TitleScene = (() => {
  const el = document.getElementById("title-screen");
  const canvas = document.getElementById("sand-canvas");
  const wordClip = document.getElementById("title-word-clip");
  const word = document.getElementById("title-word");
  const penDot = document.getElementById("pen-dot");

  let running = false;
  let rafId = null;
  let particles = [];        // { x, y, vy }
  let gustVel = 0;           // current horizontal push (px/s)
  let gustDir = 1;           // alternates each gust
  let nextGustAt = 0;
  let three = null;          // { renderer, scene, camera, points, positions }
  let clickable = false;

  const COUNT = 220;         // sparse — well under 25% coverage at 3px each

  function spawnParticles(w, h) {
    particles = [];
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: 12 + Math.random() * 20,          // slow downward drift, px/s
        jitter: Math.random() * Math.PI * 2,
      });
    }
  }

  function initThree(w, h) {
    if (typeof THREE === "undefined") return null;
    try {
      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(0, w, 0, h, -1, 1);
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(COUNT * 3);
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({ color: 0xe8d5a0, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85 });
      const points = new THREE.Points(geo, mat);
      scene.add(points);
      return { renderer, scene, camera, points, positions, geo };
    } catch (e) {
      console.warn("Three.js init failed, using 2D fallback", e);
      return null;
    }
  }

  let last = 0;
  function tick(now) {
    if (!running) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const w = canvas.width, h = canvas.height;

    // wind gusts: every 5-10s, alternate direction, decay over ~1.5s
    if (now >= nextGustAt) {
      gustDir = -gustDir;
      gustVel = gustDir * (160 + Math.random() * 120);
      nextGustAt = now + 5000 + Math.random() * 5000;
    }
    gustVel *= Math.pow(0.25, dt); // exponential decay

    for (const p of particles) {
      p.jitter += dt * 2;
      p.x += (gustVel + Math.sin(p.jitter) * 6) * dt;
      p.y += p.vy * dt;
      if (p.y > h + 4) { p.y = -4; p.x = Math.random() * w; }
      if (p.x > w + 4) p.x = -4;
      if (p.x < -4) p.x = w + 4;
    }

    if (three) {
      for (let i = 0; i < COUNT; i++) {
        three.positions[i * 3] = particles[i].x;
        three.positions[i * 3 + 1] = particles[i].y;
        three.positions[i * 3 + 2] = 0;
      }
      three.geo.attributes.position.needsUpdate = true;
      three.renderer.render(three.scene, three.camera);
    } else {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(232,213,160,0.85)";
      for (const p of particles) ctx.fillRect(p.x | 0, p.y | 0, 3, 3);
    }
  }

  /* Handwriting reveal: sweep the clip width left→right while a "pen" dot
   * rides the leading edge, wobbling like a nib forming letters. */
  function animateTitle() {
    wordClip.style.width = "0px";
    penDot.style.opacity = "0";
    const fullW = word.offsetWidth;
    const dur = 3400;
    const start = performance.now();
    penDot.style.opacity = "1";
    function step(now) {
      if (!running) return;
      const t = Math.min((now - start) / dur, 1);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = eased * fullW;
      wordClip.style.width = x + "px";
      penDot.style.left = x + "px";
      // nib wobble: rise and fall as if drawing strokes
      penDot.style.top = (46 + Math.sin(t * 46) * 26) + "%";
      if (t < 1) requestAnimationFrame(step);
      else {
        penDot.style.opacity = "0";
        clickable = true;
      }
    }
    requestAnimationFrame(step);
  }

  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    canvas.width = w; canvas.height = h;
    if (three) {
      three.renderer.setSize(w, h, false);
      three.camera.right = w; three.camera.bottom = h;
      three.camera.updateProjectionMatrix();
    }
  }

  function onClick() {
    if (!clickable && !running) return;
    clickable = false;
    running = false;
    SceneManager.go("dialogue", { scene: "forest_intro" });
  }

  function enter() {
    running = true;
    clickable = false;
    AudioMgr.play("title_theme");
    resize();
    spawnParticles(canvas.width, canvas.height);
    if (!three) three = initThree(canvas.width, canvas.height);
    last = performance.now();
    nextGustAt = last + 3000 + Math.random() * 4000;
    rafId = requestAnimationFrame(tick);
    setTimeout(animateTitle, 700);
    // allow skipping in even before the writing finishes
    setTimeout(() => { clickable = true; }, 1500);
  }

  function exit() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
  }

  el.addEventListener("click", onClick);
  window.addEventListener("resize", () => { if (running) resize(); });

  return { el, enter, exit };
})();
