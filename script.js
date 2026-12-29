/**
 * Conduit Spectroscope
 * Phase 01: Project Setup & Core Engine Skeleton
 *
 * Pure HTML5 Canvas game loop with DPR scaling, state container,
 * and input tracking ready for upcoming phases.
 */

(() => {
  "use strict";

  // ---- Configuration ----
  const CONFIG = {
    gridSize: 48,
    bgColor: "#070b12",
    gridColor: "rgba(56, 232, 255, 0.06)",
    axisColor: "rgba(56, 232, 255, 0.18)",
    accentColor: "#38e8ff",
    maxDeltaTime: 0.05, // Clamp dt (seconds) to avoid huge jumps on tab switch
  };

  // ---- Canvas Setup ----
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // ---- Game State ----
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    lastTimestamp: 0,
    running: false,
    mode: "SETUP", // SETUP | MENU | PLAYING | PAUSED | GAMEOVER
    input: {
      keys: new Set(),
      mouse: { x: 0, y: 0, down: false },
    },
  };

  // ---- Viewport & DPR Scaling ----
  function resizeCanvas() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  // ---- Input Listeners ----
  function bindInput() {
    window.addEventListener("keydown", (e) => {
      state.input.keys.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      state.input.keys.delete(e.code);
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      state.input.mouse.x = e.clientX - rect.left;
      state.input.mouse.y = e.clientY - rect.top;
    });

    canvas.addEventListener("pointerdown", () => {
      state.input.mouse.down = true;
    });

    window.addEventListener("pointerup", () => {
      state.input.mouse.down = false;
    });
  }

  // ---- Update Step ----
  function update(dt) {
    state.time += dt;
  }

  // ---- Render Helpers ----
  function drawBackgroundGrid() {
    const { width, height } = state;
    const step = CONFIG.gridSize;

    ctx.fillStyle = CONFIG.bgColor;
    ctx.fillRect(0, 0, width, height);

    // Subtle calibration grid
    ctx.strokeStyle = CONFIG.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (width / 2) % step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = (height / 2) % step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Center crosshair axes
    ctx.strokeStyle = CONFIG.axisColor;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.stroke();
  }

  function drawCalibrationReticle() {
    const cx = state.width / 2;
    const cy = state.height / 2;
    const pulse = 1 + Math.sin(state.time * 2) * 0.04;
    const radius = Math.min(state.width, state.height) * 0.16 * pulse;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer rotating ring
    ctx.strokeStyle = "rgba(56, 232, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 8]);
    ctx.rotate(state.time * 0.25);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner prism triangle
    ctx.rotate(-state.time * 0.5);
    ctx.setLineDash([]);
    ctx.strokeStyle = CONFIG.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const px = Math.cos(angle) * (radius * 0.52);
      const py = Math.sin(angle) * (radius * 0.52);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();

    // Status label
    ctx.fillStyle = "rgba(230, 242, 255, 0.8)";
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(
      "ENGINE INITIALIZED — AWAITING PHASE 02",
      cx,
      cy + Math.min(state.width, state.height) * 0.24
    );
  }

  // ---- Render Step ----
  function render() {
    drawBackgroundGrid();
    drawCalibrationReticle();
  }

  // ---- Main Loop ----
  function loop(timestamp) {
    if (!state.running) return;

    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const rawDt = (timestamp - state.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.maxDeltaTime);
    state.lastTimestamp = timestamp;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  // ---- Bootstrap ----
  function init() {
    resizeCanvas();
    bindInput();
    window.addEventListener("resize", resizeCanvas);

    state.running = true;
    requestAnimationFrame(loop);
  }

  init();
})();
