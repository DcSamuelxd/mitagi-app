/* ==========================================================================
   MITAGI — Consultorio Matemático · Teseracto 4D Optimizado
   Proyección ℝ⁴ → ℝ³ → ℝ² · IntersectionObserver · Inercia táctil/mouse
   Expone window.setMitagiTesseractMode("volume" | "wire")
   ========================================================================== */
(function () {
  "use strict";

  const VERTICES_4D = [];
  for (let i = 0; i < 16; i++) {
    VERTICES_4D.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1
    ]);
  }

  const EDGES_4D = [];
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const diff = i ^ j;
      if (diff && (diff & (diff - 1)) === 0) EDGES_4D.push([i, j]);
    }
  }

  const FACES_4D = [];
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      const fixed = [0, 1, 2, 3].filter((k) => k !== a && k !== b);
      for (let s0 = 0; s0 < 2; s0++) {
        for (let s1 = 0; s1 < 2; s1++) {
          const idx = (fa, fb) => {
            let n = 0;
            n |= (s0 ? 1 : 0) << fixed[0];
            n |= (s1 ? 1 : 0) << fixed[1];
            n |= (fa ? 1 : 0) << a;
            n |= (fb ? 1 : 0) << b;
            return n;
          };
          FACES_4D.push([idx(0, 0), idx(1, 0), idx(1, 1), idx(0, 1)]);
        }
      }
    }
  }

  function rot4D(v, a, b, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const out = v.slice();
    out[a] = v[a] * c - v[b] * s;
    out[b] = v[a] * s + v[b] * c;
    return out;
  }

  const state = {
    xw: 0.45,
    zw: 0.3,
    xy: 0.16,
    dragX: 0.38,
    dragY: 0,
    velX: 0,
    velY: 0,
    mode: "volume"
  };

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let prevTime = 0;
  let inView = true;
  let userPaused = false;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function draw() {
    if (!canvas || !ctx || canvas.offsetParent === null) return;

    const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;

    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const size = Math.min(w, h) * 0.285;

    const projected = VERTICES_4D.map((raw) => {
      let v = raw;
      v = rot4D(v, 0, 3, state.xw);
      v = rot4D(v, 2, 3, state.zw);
      v = rot4D(v, 0, 1, state.xy);
      v = rot4D(v, 0, 2, state.dragX);
      v = rot4D(v, 1, 2, state.dragY + 0.55);

      const wFactor = 1 / (3.15 - v[3]);
      const x3 = v[0] * wFactor;
      const y3 = v[1] * wFactor;
      const z3 = v[2] * wFactor;

      const zFactor = 1 / (3.2 - z3);
      return {
        x: cx + x3 * zFactor * size * 6.4,
        y: cy + y3 * zFactor * size * 6.4,
        w: v[3],
        depth: z3 + v[3] * 0.45
      };
    });

    // Aura radial sobria
    const r = Math.min(w, h) * 0.44;
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    aura.addColorStop(0, "rgba(200, 30, 58, 0.20)");
    aura.addColorStop(0.6, "rgba(136, 19, 55, 0.06)");
    aura.addColorStop(1, "rgba(136, 19, 55, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Caras translúcidas (modo Volumétrico)
    if (state.mode === "volume") {
      const sortedFaces = FACES_4D.map((f) => ({
        f,
        avg:
          (projected[f[0]].depth +
            projected[f[1]].depth +
            projected[f[2]].depth +
            projected[f[3]].depth) /
          4,
        avgW:
          (projected[f[0]].w +
            projected[f[1]].w +
            projected[f[2]].w +
            projected[f[3]].w) /
          4
      })).sort((a, b) => a.avg - b.avg);

      for (let i = 0; i < sortedFaces.length; i++) {
        const { f, avgW } = sortedFaces[i];
        const t = Math.max(0, Math.min(1, (avgW + 1.4) / 2.8));
        const alpha = 0.03 + t * 0.09;
        ctx.fillStyle =
          avgW > 0
            ? `rgba(225, 29, 72, ${alpha.toFixed(3)})`
            : `rgba(136, 19, 55, ${(alpha * 1.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(projected[f[0]].x, projected[f[0]].y);
        ctx.lineTo(projected[f[1]].x, projected[f[1]].y);
        ctx.lineTo(projected[f[2]].x, projected[f[2]].y);
        ctx.lineTo(projected[f[3]].x, projected[f[3]].y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Aristas ordenadas por profundidad
    const sortedEdges = EDGES_4D.map(([a, b]) => ({
      a,
      b,
      avg: (projected[a].depth + projected[b].depth) / 2,
      wAvg: (projected[a].w + projected[b].w) / 2
    })).sort((e1, e2) => e1.avg - e2.avg);

    for (let i = 0; i < sortedEdges.length; i++) {
      const { a, b, wAvg } = sortedEdges[i];
      const p1 = projected[a];
      const p2 = projected[b];
      const front = Math.max(0, Math.min(1, (wAvg + 1.3) / 2.6));

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineCap = "round";

      if (state.mode === "wire") {
        ctx.strokeStyle = `rgba(251, 113, 133, ${(0.28 + front * 0.68).toFixed(2)})`;
        ctx.lineWidth = 1.0 + front * 0.95;
      } else {
        const eg = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
        eg.addColorStop(0, p1.w > 0 ? "#fda4af" : "#e11d48");
        eg.addColorStop(1, p2.w > 0 ? "#fb7185" : "#881337");
        ctx.strokeStyle = eg;
        ctx.globalAlpha = 0.4 + front * 0.6;
        ctx.lineWidth = 1.3 + front * 0.8;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Vértices sutiles
    for (let i = 0; i < projected.length; i++) {
      const p = projected[i];
      const front = Math.max(0, Math.min(1, (p.w + 1.3) / 2.6));
      const vr = (state.mode === "wire" ? 1.8 : 2.3) + front * 1.1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, vr, 0, Math.PI * 2);
      ctx.fillStyle = front > 0.55 ? "#ffe4e6" : "#fb7185";
      ctx.globalAlpha = 0.4 + front * 0.55;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    rafId = null;
    if (document.hidden || !inView || userPaused) return;

    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (!dragging) {
      // Inercia suave tras soltar el arrastre
      if (Math.abs(state.velX) > 0.0001 || Math.abs(state.velY) > 0.0001) {
        state.dragX += state.velX;
        state.dragY += state.velY;
        state.velX *= 0.93;
        state.velY *= 0.93;
      }
      state.xw += dt * 0.5;
      state.zw += dt * 0.28;
      state.xy += dt * 0.1;
    }

    draw();
    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (prefersReducedMotion || userPaused || rafId !== null || document.hidden || !inView) return;
    prevTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  function togglePlay() {
    userPaused = !userPaused;
    const btn = document.getElementById("heroTesseractPlayBtn");
    if (btn) {
      btn.setAttribute("aria-pressed", userPaused ? "true" : "false");
      btn.setAttribute("aria-label", userPaused ? "Reanudar animación 4D" : "Pausar animación 4D");
      const ic = btn.querySelector("i");
      if (ic) ic.className = userPaused ? "fa-solid fa-play" : "fa-solid fa-pause";
    }
    if (userPaused) stopLoop();
    else startLoop();
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setMode(mode) {
    const valid = mode === "wire" ? "wire" : "volume";
    state.mode = valid;

    document.querySelectorAll(".mitagi-tmode-btn").forEach((btn) => {
      const active = btn.dataset.tmode === valid;
      btn.className = active
        ? "mitagi-tmode-btn px-2.5 py-1 rounded-md text-[10px] font-semibold bg-[#c81e3a] text-white transition"
        : "mitagi-tmode-btn px-2.5 py-1 rounded-md text-[10px] font-semibold text-slate-300 hover:text-white transition";
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    draw();
  }

  function bindEvents() {
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      state.velX = 0;
      state.velY = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = (e.clientX - lastX) * 0.008;
      const dy = (e.clientY - lastY) * 0.008;
      state.dragX += dx;
      state.dragY += dy;
      state.velX = dx * 0.85;
      state.velY = dy * 0.85;
      lastX = e.clientX;
      lastY = e.clientY;
      if (prefersReducedMotion) draw();
    });

    const endDrag = () => { dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopLoop();
      else startLoop();
    });

    if (typeof window.IntersectionObserver === "function") {
      const observer = new IntersectionObserver(
        (entries) => {
          inView = entries.some((entry) => entry.isIntersecting);
          if (inView) startLoop();
          else stopLoop();
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }
  }

  function init() {
    canvas = document.getElementById("heroTesseractCanvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    if (!ctx) return;

    bindEvents();
    setMode(state.mode);
    draw();
    startLoop();
  }

  window.setMitagiTesseractMode = setMode;
  window.toggleMitagiTesseractPlay = togglePlay;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
