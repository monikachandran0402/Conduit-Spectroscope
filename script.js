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

  // ---- Canvas & UI Setup ----
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    hudPhase: document.getElementById("hud-phase"),
    btnHudMenu: document.getElementById("btn-hud-menu"),
    mainMenu: document.getElementById("main-menu"),
    levelPanel: document.getElementById("level-select-panel"),
    instructionsPanel: document.getElementById("instructions-panel"),
    exitPanel: document.getElementById("exit-panel"),
    btnPlay: document.getElementById("btn-play"),
    btnLevels: document.getElementById("btn-levels"),
    btnInstructions: document.getElementById("btn-instructions"),
    btnExit: document.getElementById("btn-exit"),
    btnConfirmExit: document.getElementById("btn-confirm-exit"),
    backButtons: document.querySelectorAll(".btn-back"),
    levelTiles: document.querySelectorAll(".level-tile"),
  };

  // ---- Game State ----
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    lastTimestamp: 0,
    running: false,
    mode: "MENU", // MENU | LEVEL_SELECT | INSTRUCTIONS | EXIT | PLAYING
    selectedLevel: 1,
    input: {
      keys: new Set(),
      mouse: { x: 0, y: 0, down: false },
    },
  };

  // ---- Screen Management ----
  function setMode(mode, level = state.selectedLevel) {
    state.mode = mode;
    state.selectedLevel = level;

    ui.mainMenu.classList.toggle("hidden", mode !== "MENU");
    ui.levelPanel.classList.toggle("hidden", mode !== "LEVEL_SELECT");
    ui.instructionsPanel.classList.toggle("hidden", mode !== "INSTRUCTIONS");
    ui.exitPanel.classList.toggle("hidden", mode !== "EXIT");
    ui.btnHudMenu.classList.toggle("hidden", mode !== "PLAYING");

    const labels = {
      MENU: "PHASE 03 · MENU",
      LEVEL_SELECT: "PHASE 03 · LEVELS",
      INSTRUCTIONS: "PHASE 03 · BRIEFING",
      EXIT: "PHASE 03 · STANDBY",
      PLAYING: `LEVEL ${String(state.selectedLevel).padStart(2, "0")} · ACTIVE`,
    };
    ui.hudPhase.textContent = labels[mode] || "PHASE 03";

    if (mode === "PLAYING") {
      resetPlayer();
    }
  }

  function bindMenu() {
    ui.btnPlay.addEventListener("click", () => setMode("PLAYING", state.selectedLevel));
    ui.btnLevels.addEventListener("click", () => setMode("LEVEL_SELECT"));
    ui.btnInstructions.addEventListener("click", () => setMode("INSTRUCTIONS"));
    ui.btnExit.addEventListener("click", () => setMode("EXIT"));
    ui.btnHudMenu.addEventListener("click", () => setMode("MENU"));

    ui.backButtons.forEach((btn) => {
      btn.addEventListener("click", () => setMode("MENU"));
    });

    ui.levelTiles.forEach((tile) => {
      tile.addEventListener("click", () => {
        const lvl = Number(tile.dataset.level) || 1;
        setMode("PLAYING", lvl);
      });
    });

    ui.btnConfirmExit.addEventListener("click", () => {
      // Browsers may block window.close() for tabs not opened by script
      window.close();
      ui.hudPhase.textContent = "SESSION DISCONNECTED";
    });
  }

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
      if (e.code === "Escape" && state.mode !== "MENU") {
        setMode("MENU");
      }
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

  // ---- Player & Arena Entities ----
  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 18,
    accel: 1900,
    maxSpeed: 310,
    friction: 8.5,
    angle: 0,
    collisionFlash: 0,
    pulseTimer: 0,
    trail: [],
  };

  // Sample solid conduit obstacles (normalized to viewport center)
  let obstacles = [];

  function buildObstacles() {
    const cx = state.width / 2;
    const cy = state.height / 2;
    const spreadX = Math.min(260, state.width * 0.24);
    const spreadY = Math.min(160, state.height * 0.22);

    obstacles = [
      { x: cx - spreadX - 50, y: cy - spreadY - 22, w: 100, h: 44, label: "C-01" },
      { x: cx + spreadX - 50, y: cy - spreadY - 22, w: 100, h: 44, label: "C-02" },
      { x: cx - spreadX - 24, y: cy + spreadY - 40, w: 48, h: 80, label: "C-03" },
      { x: cx + spreadX - 24, y: cy + spreadY - 40, w: 48, h: 80, label: "C-04" },
      { x: cx - 36, y: cy - 36, w: 72, h: 72, label: "CORE" },
    ];
  }

  function resetPlayer() {
    player.x = state.width / 2;
    player.y = state.height / 2 + Math.min(140, state.height * 0.24);
    player.vx = 0;
    player.vy = 0;
    player.collisionFlash = 0;
    player.pulseTimer = 0;
    player.trail = [];
    buildObstacles();
  }

  function resolveCircleRect(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= circle.radius * circle.radius) return false;

    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const overlap = circle.radius - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      circle.x += nx * overlap;
      circle.y += ny * overlap;

      // Cancel velocity component going into the wall for smooth sliding
      const vn = circle.vx * nx + circle.vy * ny;
      if (vn < 0) {
        circle.vx -= vn * nx;
        circle.vy -= vn * ny;
      }
    } else {
      // Fallback if center is inside rect
      circle.y = rect.y - circle.radius;
    }
    return true;
  }

  function updatePlayer(dt) {
    // Keyboard input vector
    let ix = 0;
    let iy = 0;
    if (state.input.keys.has("KeyW") || state.input.keys.has("ArrowUp")) iy -= 1;
    if (state.input.keys.has("KeyS") || state.input.keys.has("ArrowDown")) iy += 1;
    if (state.input.keys.has("KeyA") || state.input.keys.has("ArrowLeft")) ix -= 1;
    if (state.input.keys.has("KeyD") || state.input.keys.has("ArrowRight")) ix += 1;

    // Normalize diagonal movement
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      player.vx += ix * player.accel * dt;
      player.vy += iy * player.accel * dt;
    }

    // Apply smooth friction/damping
    const damp = Math.exp(-player.friction * dt);
    player.vx *= damp;
    player.vy *= damp;

    // Clamp max speed
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > player.maxSpeed) {
      const scale = player.maxSpeed / speed;
      player.vx *= scale;
      player.vy *= scale;
    }

    // Integrate position
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Boundary collision
    const pad = player.radius + 8;
    const topPad = player.radius + 56; // keep clear of top HUD
    let hit = false;
    if (player.x < pad) {
      player.x = pad;
      player.vx = Math.max(0, player.vx);
      hit = true;
    } else if (player.x > state.width - pad) {
      player.x = state.width - pad;
      player.vx = Math.min(0, player.vx);
      hit = true;
    }
    if (player.y < topPad) {
      player.y = topPad;
      player.vy = Math.max(0, player.vy);
      hit = true;
    } else if (player.y > state.height - pad) {
      player.y = state.height - pad;
      player.vy = Math.min(0, player.vy);
      hit = true;
    }

    // Obstacle collisions
    for (const obs of obstacles) {
      if (resolveCircleRect(player, obs)) {
        hit = true;
      }
    }

    if (hit) {
      player.collisionFlash = 0.18;
    } else {
      player.collisionFlash = Math.max(0, player.collisionFlash - dt);
    }

    // Smooth mouse aim
    const targetAngle = Math.atan2(
      state.input.mouse.y - player.y,
      state.input.mouse.x - player.x
    );
    let diff = targetAngle - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.angle += diff * Math.min(1, dt * 14);

    // Mouse pulse emission
    if (state.input.mouse.down) {
      player.pulseTimer = 0.12;
    } else {
      player.pulseTimer = Math.max(0, player.pulseTimer - dt);
    }

    // Motion trail
    if (speed > 20) {
      player.trail.push({ x: player.x, y: player.y, alpha: 0.45 });
      if (player.trail.length > 14) player.trail.shift();
    }
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].alpha -= dt * 1.8;
      if (player.trail[i].alpha <= 0) player.trail.splice(i, 1);
    }
  }

  // ---- Update Step ----
  function update(dt) {
    state.time += dt;
    if (state.mode === "PLAYING") {
      updatePlayer(dt);
    }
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

    // Status label (only shown during gameplay placeholder)
    if (state.mode === "PLAYING") {
      ctx.fillStyle = "rgba(230, 242, 255, 0.85)";
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(
        `LEVEL ${String(state.selectedLevel).padStart(2, "0")} — PRESS ESC FOR MENU`,
        cx,
        cy + Math.min(state.width, state.height) * 0.24
      );
    }
  }

  function drawObstacles() {
    for (const obs of obstacles) {
      ctx.save();
      ctx.fillStyle = "rgba(14, 24, 42, 0.9)";
      ctx.strokeStyle = "rgba(56, 232, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
      ctx.fill();
      ctx.stroke();

      // Inner accent label
      ctx.fillStyle = "rgba(132, 160, 189, 0.75)";
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
      ctx.restore();
    }
  }

  function drawPlayer() {
    // Motion trail
    for (const t of player.trail) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, player.radius * 0.55 * t.alpha + 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56, 232, 255, ${t.alpha * 0.45})`;
      ctx.fill();
    }

    // Spectral aim beam on mouse press (or subtle guide)
    const beamLen = player.pulseTimer > 0 ? 340 : 110;
    const endX = player.x + Math.cos(player.angle) * beamLen;
    const endY = player.y + Math.sin(player.angle) * beamLen;

    ctx.save();
    const grad = ctx.createLinearGradient(player.x, player.y, endX, endY);
    if (player.pulseTimer > 0) {
      grad.addColorStop(0, "rgba(56, 232, 255, 0.95)");
      grad.addColorStop(0.5, "rgba(155, 109, 255, 0.65)");
      grad.addColorStop(1, "rgba(155, 109, 255, 0)");
      ctx.lineWidth = 4;
    } else {
      grad.addColorStop(0, "rgba(56, 232, 255, 0.35)");
      grad.addColorStop(1, "rgba(56, 232, 255, 0)");
      ctx.lineWidth = 1.5;
    }
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();

    // Player body
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    // Outer glow / collision flash ring
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle =
      player.collisionFlash > 0
        ? "rgba(255, 92, 124, 0.9)"
        : "rgba(56, 232, 255, 0.45)";
    ctx.lineWidth = player.collisionFlash > 0 ? 2.5 : 1.5;
    ctx.stroke();

    // Chassis circle
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#0d1a2d";
    ctx.fill();
    ctx.strokeStyle = "#38e8ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Directional visor wedge
    ctx.beginPath();
    ctx.moveTo(player.radius + 2, 0);
    ctx.lineTo(4, -8);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fillStyle = "#38e8ff";
    ctx.fill();

    // Glowing spectral core
    ctx.beginPath();
    ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = player.pulseTimer > 0 ? "#ffffff" : "#9b6dff";
    ctx.fill();

    ctx.restore();
  }

  // ---- Render Step ----
  function render() {
    drawBackgroundGrid();
    if (state.mode === "PLAYING") {
      drawObstacles();
      drawPlayer();
    } else {
      drawCalibrationReticle();
    }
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
    buildObstacles();
    bindInput();
    bindMenu();
    setMode("MENU");
    window.addEventListener("resize", () => {
      resizeCanvas();
      buildObstacles();
    });

    state.running = true;
    requestAnimationFrame(loop);
  }

  init();
})();
