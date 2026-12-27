/* ==========================================================================
   MITAGI — Motor de Identidad 4D «Teseracto Carmesí»
   Proyección matemática real ℝ⁴ → ℝ³ → ℝ² (16 vértices, 32 aristas, 24 caras)
   Expone window.setMitagiTesseractMode("hybrid" | "pure" | "blueprint")
   ========================================================================== */
(function () {
  "use strict";

  // 16 vértices del hipercubo (±1, ±1, ±1, ±1)
  const VERTICES_4D = [];
  for (let i = 0; i < 16; i++) {
    VERTICES_4D.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1
    ]);
  }

  // 32 aristas (pares que difieren en 1 sola coordenada)
  const EDGES_4D = [];
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const diff = i ^ j;
      if (diff && (diff & (diff - 1)) === 0) EDGES_4D.push([i, j]);
    }
  }

  // 24 caras cuadradas del hipercubo
  const FACES_4D = [];
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      const free = [a, b];
      const fixed = [0, 1, 2, 3].filter((k) => k !== a && k !== b);
      for (let s0 = 0; s0 < 2; s0++) {
        for (let s1 = 0; s1 < 2; s1++) {
          const idx = (fa, fb) => {
            let n = 0;
            n |= (s0 ? 1 : 0) << fixed[0];
            n |= (s1 ? 1 : 0) << fixed[1];
            n |= (fa ? 1 : 0) << free[0];
            n |= (fb ? 1 : 0) << free[1];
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
    xw: 0.42,
    zw: 0.28,
    xy: 0.18,
    dragX: 0.35,
    dragY: 0,
    mode: "hybrid"
  };

  let canvases = [];
  let rafId = null;
  let prevTime = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function renderOne(canvas, opts) {
    if (!canvas || canvas.offsetParent === null) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    const baseScale = opts.scale || 0.26;
    const size = Math.min(w, h) * baseScale;

    const projected = VERTICES_4D.map((raw) => {
      let v = raw;
      v = rot4D(v, 0, 3, state.xw);
      v = rot4D(v, 2, 3, state.zw);
      v = rot4D(v, 0, 1, state.xy);
      v = rot4D(v, 0, 2, state.dragX);
      v = rot4D(v, 1, 2, state.dragY + 0.55);

      const d4 = 3.15;
      const wFactor = 1 / (d4 - v[3]);
      const x3 = v[0] * wFactor;
      const y3 = v[1] * wFactor;
      const z3 = v[2] * wFactor;

      const d3 = 3.2;
      const zFactor = 1 / (d3 - z3);
      return {
        x: cx + x3 * zFactor * size * 6.4,
        y: cy + y3 * zFactor * size * 6.4,
        w: v[3],
        depth: z3 + v[3] * 0.45
      };
    });

    if (opts.glow !== false) {
      const r = Math.min(w, h) * 0.45;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      grad.addColorStop(0, "rgba(225, 29, 72, 0.28)");
      grad.addColorStop(0.55, "rgba(136, 19, 55, 0.09)");
      grad.addColorStop(1, "rgba(136, 19, 55, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (opts.faces) {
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
        const alpha = 0.04 + t * 0.1;
        ctx.fillStyle =
          avgW > 0
            ? `rgba(244, 63, 94, ${alpha.toFixed(3)})`
            : `rgba(136, 19, 55, ${(alpha * 1.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(projected[f[0]].x, projected[f[0]].y);
        ctx.lineTo(projected[f[1]].x, projected[f[1]].y);
        ctx.lineTo(projected[f[2]].x, projected[f[2]].y);
        ctx.lineTo(projected[f[3]].x, projected[f[3]].y);
        ctx.closePath();
        ctx.fill();
      }
    }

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

      if (opts.blueprint) {
        ctx.strokeStyle = `rgba(251, 113, 133, ${(0.28 + front * 0.72).toFixed(2)})`;
        ctx.lineWidth = 1.05 + front * 1.05;
      } else {
        const eg = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
        eg.addColorStop(0, p1.w > 0 ? "#fda4af" : "#e11d48");
        eg.addColorStop(1, p2.w > 0 ? "#fb7185" : "#881337");
        ctx.strokeStyle = eg;
        ctx.globalAlpha = 0.4 + front * 0.6;
        ctx.lineWidth = (opts.lineWidth || 1.55) * (0.72 + front * 0.55);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (opts.vertices !== false) {
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        const front = Math.max(0, Math.min(1, (p.w + 1.3) / 2.6));
        const r = (opts.vertexSize || 2.5) * (0.65 + front * 0.6);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = front > 0.55 ? "#ffe4e6" : "#fb7185";
        ctx.globalAlpha = 0.45 + front * 0.55;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function renderAll() {
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i];
      const kind = c.dataset.mitagiTesseract;
      if (kind === "hero") {
        renderOne(c, {
          scale: state.mode === "hybrid" ? 0.165 : 0.285,
          faces: state.mode !== "blueprint",
          blueprint: state.mode === "blueprint",
          lineWidth: state.mode === "hybrid" ? 1.4 : 1.75,
          vertexSize: state.mode === "hybrid" ? 2.2 : 2.8,
          glow: true
        });
      } else {
        renderOne(c, {
          scale: 0.31,
          faces: false,
          blueprint: false,
          lineWidth: 1.25,
          vertices: false,
          glow: false
        });
      }
    }
  }

  function tick(now) {
    if (!document.hidden) {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      if (!dragging) {
        state.xw += dt * 0.56;
        state.zw += dt * 0.32;
        state.xy += dt * 0.12;
      }
      renderAll();
    }
    prevTime = now;
    rafId = window.requestAnimationFrame(tick);
  }

  function applyModeUI(mode) {
    const valid = mode === "pure" || mode === "blueprint" || mode === "hybrid" ? mode : "hybrid";
    state.mode = valid;

    const overlay = document.getElementById("heroHybridCubeOverlay");
    if (overlay) {
      if (valid === "hybrid") {
        overlay.classList.remove("opacity-0", "scale-95");
        overlay.classList.add("opacity-100", "scale-100");
      } else {
        overlay.classList.remove("opacity-100", "scale-100");
        overlay.classList.add("opacity-0", "scale-95");
      }
    }

    const buttons = document.querySelectorAll(".mitagi-tmode-btn");
    buttons.forEach((btn) => {
      const active = btn.dataset.tmode === valid;
      btn.className = active
        ? "mitagi-tmode-btn px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#e11d48] text-white transition"
        : "mitagi-tmode-btn px-2 py-0.5 rounded-md text-[10px] font-semibold text-slate-300 hover:text-white transition";
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const hud = document.getElementById("heroTesseractModeLabel");
    if (hud) {
      hud.textContent =
        valid === "hybrid"
          ? "CUBO + 4D"
          : valid === "pure"
          ? "TESERACTO 4D"
          : "BLUEPRINT 4D";
    }

    renderAll();
  }

  function bindHeroDrag() {
    const heroCanvas = document.getElementById("heroTesseractCanvas");
    if (!heroCanvas || heroCanvas.dataset.dragBound === "1") return;
    heroCanvas.dataset.dragBound = "1";

    heroCanvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      if (heroCanvas.setPointerCapture) {
        try { heroCanvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    heroCanvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      state.dragX += (e.clientX - lastX) * 0.008;
      state.dragY += (e.clientY - lastY) * 0.008;
      lastX = e.clientX;
      lastY = e.clientY;
      if (prefersReducedMotion) renderAll();
    });
    const endDrag = () => { dragging = false; };
    heroCanvas.addEventListener("pointerup", endDrag);
    heroCanvas.addEventListener("pointercancel", endDrag);
  }

  function init() {
    canvases = Array.from(document.querySelectorAll("canvas[data-mitagi-tesseract]"));
    if (!canvases.length) return;

    bindHeroDrag();
    applyModeUI(state.mode);
    renderAll();

    if (!prefersReducedMotion && rafId === null) {
      prevTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  window.setMitagiTesseractMode = applyModeUI;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
