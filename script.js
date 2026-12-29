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
    btnHudRestart: document.getElementById("btn-hud-restart"),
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
    highestUnlocked: Math.max(1, Number(localStorage.getItem("conduit_unlocked_level")) || 1),
    input: {
      keys: new Set(),
      mouse: { x: 0, y: 0, down: false },
    },
  };

  // ---- Level Unlocking Helpers ----
  function refreshLevelTiles() {
    ui.levelTiles.forEach((tile) => {
      const lvl = Number(tile.dataset.level) || 1;
      const locked = lvl > state.highestUnlocked;
      tile.classList.toggle("locked", locked);
      tile.disabled = locked;
      tile.title = locked ? `Complete Level ${lvl - 1} to unlock` : `Play Level ${lvl}`;
    });
  }

  function unlockNextLevel(completedLevel) {
    if (completedLevel >= state.highestUnlocked && completedLevel < 6) {
      state.highestUnlocked = completedLevel + 1;
      localStorage.setItem("conduit_unlocked_level", String(state.highestUnlocked));
      refreshLevelTiles();
    }
  }

  // ---- Synthesized Web Audio SFX ----
  let audioCtx = null;

  function playSfx(type) {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === "click") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === "lock") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (type === "hit") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.16);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (type === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.46);
      }
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  // ---- Screen Management ----
  function setMode(mode, level = state.selectedLevel) {
    state.mode = mode;
    state.selectedLevel = level;

    ui.mainMenu.classList.toggle("hidden", mode !== "MENU");
    ui.levelPanel.classList.toggle("hidden", mode !== "LEVEL_SELECT");
    ui.instructionsPanel.classList.toggle("hidden", mode !== "INSTRUCTIONS");
    ui.exitPanel.classList.toggle("hidden", mode !== "EXIT");
    ui.btnHudMenu.classList.toggle("hidden", mode !== "PLAYING");
    ui.btnHudRestart.classList.toggle("hidden", mode !== "PLAYING");

    if (mode === "LEVEL_SELECT") {
      refreshLevelTiles();
    }

    const labels = {
      MENU: "CONDUIT · v1.0",
      LEVEL_SELECT: "SECTOR SELECT",
      INSTRUCTIONS: "BRIEFING",
      EXIT: "STANDBY",
      PLAYING: `LEVEL ${String(state.selectedLevel).padStart(2, "0")} · ${
        state.selectedLevel === 1
          ? "TUTORIAL"
          : state.selectedLevel === 2
          ? "SPLIT LANES"
          : state.selectedLevel === 3
          ? "PLASMA NETWORK"
          : state.selectedLevel === 4
          ? "REACTOR OVERLOAD"
          : "ACTIVE"
      }`,
    };
    ui.hudPhase.textContent = labels[mode] || "CONDUIT · v1.0";

    if (mode === "PLAYING") {
      resetPlayer();
      initSpectroscope(state.selectedLevel);
      initPolarityBlocks();
      initElementalLock();
      initVoltageSurges();
      initMovingHazards();
      showFeedback(
        state.selectedLevel === 2
          ? "LEVEL 02: DODGE MOVING HAZARDS · FAST SURGES · TIGHT ALIGNMENT"
          : "AVOID ACTIVE VOLTAGE SURGES · PAIR + AND − BLOCKS",
        "#38e8ff",
        4.0
      );
    }
  }

  function bindMenu() {
    ui.btnPlay.addEventListener("click", () => { playSfx("click"); setMode("PLAYING", state.selectedLevel); });
    ui.btnLevels.addEventListener("click", () => { playSfx("click"); setMode("LEVEL_SELECT"); });
    ui.btnInstructions.addEventListener("click", () => { playSfx("click"); setMode("INSTRUCTIONS"); });
    ui.btnExit.addEventListener("click", () => { playSfx("click"); setMode("EXIT"); });
    ui.btnHudMenu.addEventListener("click", () => { playSfx("click"); setMode("MENU"); });
    ui.btnHudRestart.addEventListener("click", () => { playSfx("click"); setMode("PLAYING", state.selectedLevel); });

    ui.backButtons.forEach((btn) => {
      btn.addEventListener("click", () => setMode("MENU"));
    });

    ui.levelTiles.forEach((tile) => {
      tile.addEventListener("click", () => {
        const lvl = Number(tile.dataset.level) || 1;
        if (lvl > state.highestUnlocked) return;
        setMode("PLAYING", lvl);
      });
    });

    refreshLevelTiles();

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
      if (state.mode === "PLAYING") {
        if (e.code === "Digit1") spectro.activeBand = 0;
        if (e.code === "Digit2") spectro.activeBand = 1;
        if (e.code === "Digit3") spectro.activeBand = 2;
        if (e.code === "Tab" && state.selectedLevel >= 3) {
          e.preventDefault();
          selectSpectroTarget((spectro.activeTargetIdx + 1) % 3);
        }
        if (e.code === "KeyR") {
          setMode("PLAYING", state.selectedLevel);
        }
        if (e.code === "KeyN" && levelState.complete) {
          const next = state.selectedLevel < 6 ? state.selectedLevel + 1 : 1;
          setMode("PLAYING", next);
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      state.input.keys.delete(e.code);
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      state.input.mouse.x = e.clientX - rect.left;
      state.input.mouse.y = e.clientY - rect.top;

      if (state.mode === "PLAYING") {
        if (spectro.dragging) {
          dragSpectroBand(state.input.mouse.x);
        } else if (draggedBlock) {
          draggedBlock.x = state.input.mouse.x;
          draggedBlock.y = state.input.mouse.y;
          clampPolarityBlock(draggedBlock);
        }
      }
    });

    canvas.addEventListener("pointerdown", () => {
      state.input.mouse.down = true;
      if (state.mode === "PLAYING") {
        // Click a target lock in Level 3 to tune its absorption pattern
        if (state.selectedLevel === 3) {
          for (let i = 0; i < levelState.targets.length; i++) {
            const tgt = levelState.targets[i];
            if (Math.hypot(state.input.mouse.x - tgt.x, state.input.mouse.y - tgt.y) <= tgt.radius + 8) {
              selectSpectroTarget(i);
              return;
            }
          }
        }
        tryStartSpectroDrag(state.input.mouse.x, state.input.mouse.y);
        if (!spectro.dragging) {
          tryStartBlockDrag(state.input.mouse.x, state.input.mouse.y);
        }
      }
    });

    window.addEventListener("pointerup", () => {
      state.input.mouse.down = false;
      spectro.dragging = false;
      draggedBlock = null;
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

    if (state.selectedLevel === 2) {
      // Split conduit lanes with central divider wall
      obstacles = [
        { x: cx - 18, y: cy - spreadY - 12, w: 36, h: 120, label: "LANE" },
        { x: cx - 18, y: cy + 28, w: 36, h: 100, label: "WALL" },
        { x: cx - spreadX - 40, y: cy - 22, w: 80, h: 44, label: "L-01" },
        { x: cx + spreadX - 40, y: cy - 22, w: 80, h: 44, label: "R-02" },
      ];
    } else if (state.selectedLevel === 3) {
      // Plasma Network substation layout
      obstacles = [
        { x: cx - 44, y: cy - 22, w: 88, h: 44, label: "HUB" },
        { x: cx - spreadX - 36, y: cy - 44, w: 72, h: 36, label: "SUB-W" },
        { x: cx + spreadX - 36, y: cy - 44, w: 72, h: 36, label: "SUB-E" },
        { x: cx - spreadX - 24, y: cy + spreadY - 60, w: 48, h: 48, label: "N-01" },
        { x: cx + spreadX - 24, y: cy + spreadY - 60, w: 48, h: 48, label: "N-02" },
      ];
    } else if (state.selectedLevel === 4) {
      // Reactor Overload chamber with multiple spectroscope assemblies
      obstacles = [
        { x: cx - 52, y: cy - 34, w: 104, h: 68, label: "REACTOR" },
        { x: cx - spreadX - 42, y: cy - 38, w: 84, h: 44, label: "COIL-W" },
        { x: cx + spreadX - 42, y: cy - 38, w: 84, h: 44, label: "COIL-E" },
        { x: cx - 110, y: cy + spreadY - 58, w: 76, h: 34, label: "SPEC-1" },
        { x: cx + 34, y: cy + spreadY - 58, w: 76, h: 34, label: "SPEC-2" },
      ];
    } else {
      obstacles = [
        { x: cx - spreadX - 50, y: cy - spreadY - 22, w: 100, h: 44, label: "C-01" },
        { x: cx + spreadX - 50, y: cy - spreadY - 22, w: 100, h: 44, label: "C-02" },
        { x: cx - spreadX - 24, y: cy + spreadY - 40, w: 48, h: 80, label: "C-03" },
        { x: cx + spreadX - 24, y: cy + spreadY - 40, w: 48, h: 80, label: "C-04" },
        { x: cx - 36, y: cy - 36, w: 72, h: 72, label: "CORE" },
      ];
    }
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

  // ---- Plasma Spectroscope ----
  const spectro = {
    activeBand: 0,
    activeTargetIdx: 0,
    dragging: false,
    tolerance: 0.028,
    matchScore: 0,
    locked: false,
    bands: [],
    rect: { x: 0, y: 0, w: 0, h: 0 },
  };

  const TARGET_PATTERNS = [
    [0.16, 0.44, 0.72], // LOCK A-01 / SPEC-A
    [0.28, 0.56, 0.84], // LOCK B-02 / SPEC-B
    [0.12, 0.62, 0.90], // LOCK C-03 / SPEC-C
  ];

  // Independent band positions per assembly for Level 4+
  let savedAssemblyBands = [
    [0.1, 0.35, 0.65],
    [0.15, 0.4, 0.7],
    [0.08, 0.5, 0.8],
  ];

  function selectSpectroTarget(idx) {
    if (state.selectedLevel < 3) return;
    // Save current band positions before switching
    if (spectro.bands.length === 3) {
      savedAssemblyBands[spectro.activeTargetIdx] = spectro.bands.map((b) => b.value);
    }
    spectro.activeTargetIdx = idx % TARGET_PATTERNS.length;
    const pat = TARGET_PATTERNS[spectro.activeTargetIdx];
    const saved = savedAssemblyBands[spectro.activeTargetIdx];
    spectro.bands.forEach((b, i) => {
      b.target = pat[i];
      b.value = saved[i];
      b.matched = false;
    });
    if (state.selectedLevel === 4) {
      spectro.tolerance = [0.018, 0.016, 0.014][spectro.activeTargetIdx];
    }
    spectro.locked = false;
    const label = levelState.targets[spectro.activeTargetIdx]?.label || `SPEC-${spectro.activeTargetIdx + 1}`;
    showFeedback(`ACTIVE ASSEMBLY: ${label}`, "#38e8ff", 1.8);
  }

  function initSpectroscope(level) {
    const presets = [
      [0.2, 0.52, 0.82],
      [0.14, 0.44, 0.76],
      TARGET_PATTERNS[0],
      [0.18, 0.49, 0.71],
      [0.33, 0.62, 0.9],
      [0.12, 0.39, 0.84],
    ];
    const targets = presets[(level - 1) % presets.length];

    spectro.activeBand = 0;
    spectro.activeTargetIdx = 0;
    spectro.dragging = false;
    spectro.locked = false;
    spectro.matchScore = 0;
    spectro.tolerance = level >= 2 ? 0.018 : 0.028;
    spectro.bands = [
      { id: 1, name: "H-α", color: "#ff5c7c", value: 0.1, target: targets[0], matched: false },
      { id: 2, name: "O-III", color: "#38e8ff", value: 0.35, target: targets[1], matched: false },
      { id: 3, name: "H-β", color: "#a78bfa", value: 0.65, target: targets[2], matched: false },
    ];
    layoutSpectroscope();
  }

  function layoutSpectroscope() {
    const w = Math.min(620, Math.max(280, state.width - 80));
    const h = 48;
    const x = (state.width - w) / 2;
    const y = state.height - h - 26;
    spectro.rect = { x, y, w, h };
  }

  function tryStartSpectroDrag(mx, my) {
    const { x, y, w, h } = spectro.rect;
    if (mx < x - 10 || mx > x + w + 10 || my < y - 16 || my > y + h + 16) return;

    const norm = Math.max(0, Math.min(1, (mx - x) / w));
    let bestIdx = 0;
    let bestDist = Infinity;
    spectro.bands.forEach((b, i) => {
      const d = Math.abs(b.value - norm);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    spectro.activeBand = bestIdx;
    spectro.dragging = true;
    spectro.bands[bestIdx].value = norm;
  }

  function dragSpectroBand(mx) {
    const { x, w } = spectro.rect;
    const norm = Math.max(0, Math.min(1, (mx - x) / w));
    spectro.bands[spectro.activeBand].value = norm;
  }

  function updateSpectroscope(dt) {
    layoutSpectroscope();

    // Keyboard fine-tuning for active band
    const band = spectro.bands[spectro.activeBand];
    if (band) {
      const tuneSpeed = state.input.keys.has("ShiftLeft") || state.input.keys.has("ShiftRight") ? 0.14 : 0.38;
      if (state.input.keys.has("KeyQ") || state.input.keys.has("BracketLeft")) {
        band.value = Math.max(0, band.value - tuneSpeed * dt);
      }
      if (state.input.keys.has("KeyE") || state.input.keys.has("BracketRight")) {
        band.value = Math.min(1, band.value + tuneSpeed * dt);
      }
    }

    // Evaluate absorption line matching
    let totalScore = 0;
    let matchedCount = 0;
    const distOffset = state.selectedLevel >= 3 ? disturbance.offset : 0;
    for (const b of spectro.bands) {
      const effectiveTarget = Math.max(0.06, Math.min(0.94, b.target + distOffset));
      const err = Math.abs(b.value - effectiveTarget);
      b.matched = err <= spectro.tolerance;
      if (b.matched) matchedCount += 1;
      totalScore += Math.max(0, 1 - err / 0.35);
    }

    spectro.matchScore = Math.round((totalScore / spectro.bands.length) * 100);
    spectro.locked = matchedCount === spectro.bands.length;
  }

  // ---- Polarity Blocks & Energy Bridges ----
  const POLARITY_CFG = {
    size: 40,
    pairDistance: 155,
    repelDistance: 84,
  };
  let polarityBlocks = [];
  let energyBridges = [];
  let bridgePoints = [];
  let draggedBlock = null;

  function initPolarityBlocks() {
    const cx = state.width / 2;
    const cy = state.height / 2 - 20;

    if (state.selectedLevel === 1) {
      // Simple single-pair tutorial polarity puzzle
      polarityBlocks = [
        { id: "P1", charge: 1, x: cx - 120, y: cy + 10, vx: 0, vy: 0, paired: false },
        { id: "N1", charge: -1, x: cx + 120, y: cy + 10, vx: 0, vy: 0, paired: false },
      ];
    } else if (state.selectedLevel >= 3) {
      // 3 pairs for Plasma Network / Reactor Overload interconnected bridges
      const dx = Math.min(220, state.width * 0.22);
      polarityBlocks = [
        { id: "P1", charge: 1, x: cx - dx, y: cy - 80, vx: 0, vy: 0, paired: false },
        { id: "N1", charge: -1, x: cx - dx + 95, y: cy + 60, vx: 0, vy: 0, paired: false },
        { id: "P2", charge: 1, x: cx - 45, y: cy + 95, vx: 0, vy: 0, paired: false },
        { id: "N2", charge: -1, x: cx + 45, y: cy + 95, vx: 0, vy: 0, paired: false },
        { id: "P3", charge: 1, x: cx + dx, y: cy - 80, vx: 0, vy: 0, paired: false },
        { id: "N3", charge: -1, x: cx + dx - 95, y: cy + 60, vx: 0, vy: 0, paired: false },
      ];
    } else {
      const dx = Math.min(200, state.width * 0.2);
      const dy = Math.min(90, state.height * 0.14);
      polarityBlocks = [
        { id: "P1", charge: 1, x: cx - dx, y: cy - dy, vx: 0, vy: 0, paired: false },
        { id: "N1", charge: -1, x: cx - dx + 115, y: cy + dy, vx: 0, vy: 0, paired: false },
        { id: "P2", charge: 1, x: cx + dx, y: cy + dy, vx: 0, vy: 0, paired: false },
        { id: "N2", charge: -1, x: cx + dx - 115, y: cy - dy, vx: 0, vy: 0, paired: false },
      ];
    }
    energyBridges = [];
    bridgePoints = [];
    if (state.selectedLevel >= 3) {
      const rx = Math.min(185, state.width * 0.2);
      bridgePoints = [
        { x: cx - rx, y: cy + 25, radius: 34, label: "RELAY W", active: false },
        { x: cx, y: cy + 90, radius: 34, label: "RELAY C", active: false },
        { x: cx + rx, y: cy + 25, radius: 34, label: "RELAY E", active: false },
      ];
    }
    draggedBlock = null;
  }

  function clampPolarityBlock(b) {
    const half = POLARITY_CFG.size / 2;
    const minY = 64 + half;
    const maxY = Math.max(minY + 10, spectro.rect.y - 44 - half);
    b.x = Math.max(half + 12, Math.min(state.width - half - 12, b.x));
    b.y = Math.max(minY, Math.min(maxY, b.y));
  }

  function tryStartBlockDrag(mx, my) {
    const half = POLARITY_CFG.size / 2;
    for (let i = polarityBlocks.length - 1; i >= 0; i--) {
      const b = polarityBlocks[i];
      if (Math.abs(mx - b.x) <= half + 4 && Math.abs(my - b.y) <= half + 4) {
        draggedBlock = b;
        return;
      }
    }
  }

  function updatePolaritySystem(dt) {
    const half = POLARITY_CFG.size / 2;

    // Player can push blocks
    for (const b of polarityBlocks) {
      if (b === draggedBlock) {
        b.vx = 0;
        b.vy = 0;
        continue;
      }
      const dx = b.x - player.x;
      const dy = b.y - player.y;
      const dist = Math.hypot(dx, dy);
      const minDist = player.radius + half * 0.9;
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist);
        const nx = dx / dist;
        const ny = dy / dist;
        b.x += nx * push * 0.7;
        b.y += ny * push * 0.7;
        player.x -= nx * push * 0.3;
        player.y -= ny * push * 0.3;
      }
      clampPolarityBlock(b);
      b.paired = false;
    }

    // Opposite-polarity pairing & same-polarity gentle repulsion
    energyBridges = [];
    for (let i = 0; i < polarityBlocks.length; i++) {
      for (let j = i + 1; j < polarityBlocks.length; j++) {
        const a = polarityBlocks[i];
        const b = polarityBlocks[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.001) continue;

        if (a.charge !== b.charge) {
          if (dist <= POLARITY_CFG.pairDistance) {
            a.paired = true;
            b.paired = true;
            energyBridges.push({ a, b, dist });
          }
        } else if (dist < POLARITY_CFG.repelDistance) {
          const repel = (POLARITY_CFG.repelDistance - dist) * 2.2 * dt;
          const nx = dx / dist;
          const ny = dy / dist;
          if (a !== draggedBlock) {
            a.x -= nx * repel;
            a.y -= ny * repel;
            clampPolarityBlock(a);
          }
          if (b !== draggedBlock) {
            b.x += nx * repel;
            b.y += ny * repel;
            clampPolarityBlock(b);
          }
        }
      }
    }

    // Update interconnected bridge relay points
    for (const bp of bridgePoints) {
      bp.active = polarityBlocks.some(
        (blk) => blk.paired && Math.hypot(blk.x - bp.x, blk.y - bp.y) <= bp.radius + 34
      );
    }
  }

  // ---- Level Tutorial / Targets & Elemental Locks ----
  const levelState = {
    lock: { x: 0, y: 0, radius: 28, unlocked: false },
    targets: [],
    complete: false,
  };

  function initElementalLock() {
    levelState.lock.x = state.width / 2;
    levelState.lock.y = 112;
    levelState.lock.unlocked = false;
    levelState.complete = false;

    if (state.selectedLevel === 2) {
      const offX = Math.min(190, state.width * 0.2);
      levelState.targets = [
        { x: state.width / 2 - offX, y: 112, radius: 26, label: "LOCK A-01" },
        { x: state.width / 2 + offX, y: 112, radius: 26, label: "LOCK B-02" },
      ];
    } else if (state.selectedLevel === 3 || state.selectedLevel === 4) {
      const offX = Math.min(220, state.width * 0.24);
      levelState.targets = [
        { x: state.width / 2 - offX, y: 112, radius: 25, label: "LOCK A-01", tuned: false },
        { x: state.width / 2, y: 112, radius: 25, label: "LOCK B-02", tuned: false },
        { x: state.width / 2 + offX, y: 112, radius: 25, label: "LOCK C-03", tuned: false },
      ];
    } else {
      levelState.targets = [
        { x: state.width / 2, y: 112, radius: 28, label: "LOCK A-01", tuned: false },
      ];
    }
  }

  function updateLevelState() {
    const requiredBridges = state.selectedLevel === 3 ? 3 : state.selectedLevel === 2 ? 2 : 1;
    const hasBridges = energyBridges.length >= requiredBridges;

    if (state.selectedLevel === 3) {
      const activeTgt = levelState.targets[spectro.activeTargetIdx];
      if (spectro.locked && activeTgt && !activeTgt.tuned) {
        activeTgt.tuned = true;
        showFeedback(`${activeTgt.label} SPECTRUM LOCKED!`, "#34d399", 2.0);
        const nextIdx = levelState.targets.findIndex((t) => !t.tuned);
        if (nextIdx !== -1) {
          selectSpectroTarget(nextIdx);
        }
      }
      const allTuned = levelState.targets.every((t) => t.tuned);
      const allRelaysActive = bridgePoints.length > 0 && bridgePoints.every((bp) => bp.active);
      levelState.lock.unlocked = allTuned && hasBridges && allRelaysActive;
    } else {
      levelState.lock.unlocked = spectro.locked && hasBridges;
    }

    if (state.selectedLevel === 2) {
      const offX = Math.min(190, state.width * 0.2);
      levelState.targets[0].x = state.width / 2 - offX;
      levelState.targets[0].y = 112;
      levelState.targets[1].x = state.width / 2 + offX;
      levelState.targets[1].y = 112;
    } else if (state.selectedLevel === 3) {
      const offX = Math.min(220, state.width * 0.24);
      levelState.targets[0].x = state.width / 2 - offX;
      levelState.targets[0].y = 112;
      levelState.targets[1].x = state.width / 2;
      levelState.targets[1].y = 112;
      levelState.targets[2].x = state.width / 2 + offX;
      levelState.targets[2].y = 112;
    } else {
      levelState.targets[0].x = state.width / 2;
      levelState.targets[0].y = 112;
    }

    if (levelState.lock.unlocked && !levelState.complete) {
      for (const tgt of levelState.targets) {
        const dist = Math.hypot(player.x - tgt.x, player.y - tgt.y);
        if (dist <= player.radius + tgt.radius + 8) {
          levelState.complete = true;
          unlockNextLevel(state.selectedLevel);
          showFeedback(
            state.selectedLevel < 6
              ? `LEVEL ${String(state.selectedLevel).padStart(2, "0")} COMPLETE · LEVEL ${String(state.selectedLevel + 1).padStart(2, "0")} UNLOCKED!`
              : "ALL LEVELS COMPLETE!",
            "#34d399",
            4.5
          );
          break;
        }
      }
    }

    // Update interconnected bridge relay points
    for (const bp of bridgePoints) {
      bp.active = polarityBlocks.some(
        (blk) => blk.paired && Math.hypot(blk.x - bp.x, blk.y - bp.y) <= bp.radius + 34
      );
    }
  }

  // ---- Voltage Surges & Player Feedback ----
  let voltageSurges = [];
  const feedback = {
    text: "",
    color: "#38e8ff",
    timer: 0,
  };

  function showFeedback(text, color = "#38e8ff", duration = 2.2) {
    feedback.text = text;
    feedback.color = color;
    feedback.timer = duration;
  }

  function initVoltageSurges() {
    const cx = state.width / 2;
    const cy = state.height / 2;
    const spreadX = Math.min(260, state.width * 0.24);
    const spreadY = Math.min(160, state.height * 0.22);

    if (state.selectedLevel === 2) {
      // Faster offset dual-lane voltage surges
      voltageSurges = [
        {
          x1: cx - spreadX + 40,
          y1: cy - 68,
          x2: cx - 18,
          y2: cy - 68,
          cycle: 2.6,
          offset: 0.0,
          phase: "IDLE",
        },
        {
          x1: cx + 18,
          y1: cy - 68,
          x2: cx + spreadX - 40,
          y2: cy - 68,
          cycle: 2.6,
          offset: 1.3,
          phase: "IDLE",
        },
      ];
    } else if (state.selectedLevel === 3) {
      // Final challenge: 3 fast staggered substation voltage surges
      voltageSurges = [
        {
          x1: cx - spreadX + 36,
          y1: cy - 64,
          x2: cx - 44,
          y2: cy - 64,
          cycle: 2.2,
          offset: 0.0,
          phase: "IDLE",
        },
        {
          x1: cx - 44,
          y1: cy - 90,
          x2: cx + 44,
          y2: cy - 90,
          cycle: 2.2,
          offset: 0.73,
          phase: "IDLE",
        },
        {
          x1: cx + 44,
          y1: cy - 64,
          x2: cx + spreadX - 36,
          y2: cy - 64,
          cycle: 2.2,
          offset: 1.46,
          phase: "IDLE",
        },
      ];
    } else if (state.selectedLevel >= 4) {
      // Reactor Overload: 4 frequent voltage surges (1.8s cycle)
      voltageSurges = [
        { x1: cx - spreadX + 32, y1: cy - 72, x2: cx - 52, y2: cy - 72, cycle: 1.8, offset: 0.0, phase: "IDLE" },
        { x1: cx + 52, y1: cy - 72, x2: cx + spreadX - 32, y2: cy - 72, cycle: 1.8, offset: 0.45, phase: "IDLE" },
        { x1: cx - 52, y1: cy - 102, x2: cx + 52, y2: cy - 102, cycle: 1.8, offset: 0.9, phase: "IDLE" },
        { x1: cx - 120, y1: cy + 56, x2: cx + 120, y2: cy + 56, cycle: 1.8, offset: 1.35, phase: "IDLE" },
      ];
    } else {
      voltageSurges = [
        {
          x1: cx - spreadX + 50,
          y1: cy - spreadY,
          x2: cx + spreadX - 50,
          y2: cy - spreadY,
          cycle: 4.0,
          offset: 0.0,
          phase: "IDLE", // IDLE | WARN | ACTIVE
        },
      ];
    }
  }

  function distPointToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function updateVoltageSurges(dt) {
    if (feedback.timer > 0) {
      feedback.timer = Math.max(0, feedback.timer - dt);
    }

    for (const s of voltageSurges) {
      const t = (state.time + s.offset) % s.cycle;
      const idleEnd = s.cycle * 0.42;
      const warnEnd = s.cycle * 0.68;
      if (t < idleEnd) {
        s.phase = "IDLE";
      } else if (t < warnEnd) {
        s.phase = "WARN";
      } else {
        s.phase = "ACTIVE";
      }

      if (s.phase === "ACTIVE") {
        const d = distPointToSegment(player.x, player.y, s.x1, s.y1, s.x2, s.y2);
        if (d < player.radius + 8) {
          // Push player safely away from the arc
          const pushDir = player.y >= s.y1 ? 1 : -1;
          player.vy = pushDir * 280;
          player.y += pushDir * 12;
          player.collisionFlash = 0.35;
          showFeedback("VOLTAGE SURGE HIT! WAIT FOR SAFE WINDOW", "#ff5c7c", 2.0);
        }
      }
    }

    // Update interconnected bridge relay points
    for (const bp of bridgePoints) {
      bp.active = polarityBlocks.some(
        (blk) => blk.paired && Math.hypot(blk.x - bp.x, blk.y - bp.y) <= bp.radius + 34
      );
    }
  }

  // ---- Moving Hazards (Level 2+) ----
  let movingHazards = [];

  function initMovingHazards() {
    movingHazards = [];
    if (state.selectedLevel < 2) return;

    const cx = state.width / 2;
    const cy = state.height / 2;
    const laneOffset = Math.min(130, state.width * 0.14);

    movingHazards = [
      {
        cx: cx - laneOffset,
        cy: cy + 10,
        ampX: 0,
        ampY: 85,
        speed: 2.1,
        phase: 0,
        radius: 14,
        x: cx - laneOffset,
        y: cy + 10,
      },
      {
        cx: cx + laneOffset,
        cy: cy + 10,
        ampX: 0,
        ampY: 85,
        speed: 2.1,
        phase: Math.PI,
        radius: 14,
        x: cx + laneOffset,
        y: cy + 10,
      },
    ];
  }

  function updateMovingHazards() {
    for (const h of movingHazards) {
      h.x = h.cx + Math.sin(state.time * h.speed + h.phase) * h.ampX;
      h.y = h.cy + Math.cos(state.time * h.speed + h.phase) * h.ampY;

      const dx = player.x - h.x;
      const dy = player.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist < player.radius + h.radius && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        player.vx = nx * 260;
        player.vy = ny * 260;
        player.x += nx * 10;
        player.y += ny * 10;
        player.collisionFlash = 0.3;
        showFeedback("MOVING HAZARD HIT! STAY CLEAR OF DRONES", "#ff5c7c", 1.8);
      }
    }
  }

  function drawMovingHazards() {
    for (const h of movingHazards) {
      ctx.save();
      ctx.translate(h.x, h.y);

      ctx.shadowColor = "#ff5c7c";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(65, 16, 28, 0.92)";
      ctx.strokeStyle = "#ff5c7c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffe4e6";
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- Moving Spectral Disturbance (Level 3+) ----
  const disturbance = {
    x: 0,
    width: 72,
    active: false,
    offset: 0,
    warned: false,
  };

  function updateSpectralDisturbance() {
    if (state.selectedLevel < 3) {
      disturbance.active = false;
      disturbance.offset = 0;
      return;
    }

    const cycle = (state.time * 0.14) % 1;
    disturbance.x = cycle * (state.width + disturbance.width * 2) - disturbance.width;
    const nearCenter = Math.abs(disturbance.x - state.width / 2) < state.width * 0.22;
    disturbance.active = nearCenter;

    if (nearCenter) {
      disturbance.offset = Math.sin(state.time * 1.6) * 0.055;
      if (!disturbance.warned) {
        disturbance.warned = true;
        showFeedback("⚠ SPECTRAL DISTURBANCE — REALIGN BANDS", "#c084fc", 2.2);
      }
    } else {
      disturbance.offset = 0;
      disturbance.warned = false;
    }
  }

  function drawSpectralDisturbance() {
    if (state.selectedLevel < 3) return;
    ctx.save();
    const grad = ctx.createLinearGradient(
      disturbance.x - disturbance.width,
      0,
      disturbance.x + disturbance.width,
      0
    );
    grad.addColorStop(0, "rgba(192, 132, 252, 0)");
    grad.addColorStop(0.5, disturbance.active ? "rgba(192, 132, 252, 0.22)" : "rgba(192, 132, 252, 0.09)");
    grad.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(disturbance.x - disturbance.width, 56, disturbance.width * 2, state.height - 150);
    ctx.restore();
  }

  // ---- Update Step ----
  function update(dt) {
    state.time += dt;
    if (state.mode === "PLAYING") {
      updatePlayer(dt);
      updateSpectralDisturbance();
      updateSpectroscope(dt);
      updatePolaritySystem(dt);
      updateVoltageSurges(dt);
      updateMovingHazards();
      updateLevelState();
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

  function drawSpectroscope() {
    const { x, y, w, h } = spectro.rect;

    ctx.save();

    // Outer glass container
    ctx.fillStyle = "rgba(8, 14, 24, 0.88)";
    ctx.strokeStyle = spectro.locked
      ? "rgba(52, 211, 153, 0.85)"
      : "rgba(56, 232, 255, 0.38)";
    ctx.lineWidth = spectro.locked ? 2 : 1.25;
    ctx.beginPath();
    ctx.roundRect(x - 16, y - 34, w + 32, h + 48, 10);
    ctx.fill();
    ctx.stroke();

    // Header label
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#84a0bd";
    ctx.fillText("PLASMA SPECTROSCOPE  [1/2/3 SELECT · Q/E OR DRAG]", x - 2, y - 16);

    ctx.textAlign = "right";
    ctx.fillStyle = spectro.locked ? "#34d399" : "#38e8ff";
    ctx.fillText(
      spectro.locked ? "SPECTRUM LOCKED · 100%" : `RESONANCE ${spectro.matchScore}%`,
      x + w + 2,
      y - 16
    );

    // Spectrum plasma bar background
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0.0, "#7f1d1d");
    grad.addColorStop(0.18, "#dc2626");
    grad.addColorStop(0.34, "#f59e0b");
    grad.addColorStop(0.5, "#10b981");
    grad.addColorStop(0.66, "#06b6d4");
    grad.addColorStop(0.84, "#3b82f6");
    grad.addColorStop(1.0, "#7c3aed");

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.clip();

    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle animated plasma shimmer
    for (let i = 0; i < 6; i++) {
      const sx = x + ((state.time * 40 + i * (w / 6)) % w);
      const shimmer = ctx.createLinearGradient(sx - 28, y, sx + 28, y);
      shimmer.addColorStop(0, "rgba(255,255,255,0)");
      shimmer.addColorStop(0.5, "rgba(255,255,255,0.12)");
      shimmer.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = shimmer;
      ctx.fillRect(sx - 28, y, 56, h);
    }

    // Darken slightly so lines pop
    ctx.fillStyle = "rgba(4, 8, 16, 0.35)";
    ctx.fillRect(x, y, w, h);

    // Target absorption troughs
    const distOffset = state.selectedLevel >= 3 ? disturbance.offset : 0;
    for (const b of spectro.bands) {
      const effectiveTarget = Math.max(0.06, Math.min(0.94, b.target + distOffset));
      const tx = x + effectiveTarget * w;
      ctx.fillStyle = "rgba(4, 6, 12, 0.85)";
      ctx.fillRect(tx - 6, y, 12, h);

      ctx.strokeStyle = b.matched ? "#34d399" : "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Player tunable light bands
    spectro.bands.forEach((b, i) => {
      const bx = x + b.value * w;
      const isActive = i === spectro.activeBand;
      const bandColor = b.matched ? "#34d399" : b.color;

      ctx.shadowColor = bandColor;
      ctx.shadowBlur = isActive ? 14 : 8;
      ctx.strokeStyle = bandColor;
      ctx.lineWidth = isActive ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(bx, y + 2);
      ctx.lineTo(bx, y + h - 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Active handle triangle above bar
      if (isActive) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(bx, y + 9);
        ctx.lineTo(bx - 5, y + 2);
        ctx.lineTo(bx + 5, y + 2);
        ctx.closePath();
        ctx.fill();
      }
    });

    ctx.restore();

    // Crisp bar border
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.stroke();

    // Wavelength tick labels under bar
    ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#7f9bb8";
    ctx.textAlign = "center";
    const nmLabels = ["700nm", "620nm", "550nm", "480nm", "400nm"];
    nmLabels.forEach((lbl, idx) => {
      const lx = x + (idx / (nmLabels.length - 1)) * w;
      ctx.fillText(lbl, lx, y + h + 10);
    });

    ctx.restore();
  }

  function drawPolaritySystem() {
    // Draw interconnected bridge relay points first
    for (const bp of bridgePoints) {
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.beginPath();
      ctx.arc(0, 0, bp.radius, 0, Math.PI * 2);
      ctx.fillStyle = bp.active ? "rgba(16, 185, 129, 0.16)" : "rgba(14, 24, 42, 0.45)";
      ctx.fill();
      ctx.strokeStyle = bp.active ? "#34d399" : "rgba(56, 232, 255, 0.35)";
      ctx.lineWidth = bp.active ? 2 : 1.5;
      ctx.setLineDash(bp.active ? [] : [5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = bp.active ? "#34d399" : "rgba(148, 163, 184, 0.85)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bp.label, 0, bp.radius + 10);
      ctx.restore();
    }

    // Draw stable energy bridges first (behind blocks)
    for (const br of energyBridges) {
      const { a, b } = br;
      ctx.save();
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, a.charge > 0 ? "#ff6b6b" : "#38bdf8");
      grad.addColorStop(0.5, "#34d399");
      grad.addColorStop(1, b.charge > 0 ? "#ff6b6b" : "#38bdf8");

      // Outer bridge glow
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.28 + Math.sin(state.time * 6) * 0.08;
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Stable core rail
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Animated energy pulse dot
      const t = (state.time * 0.8) % 1;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Bridge label
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 12;
      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "#34d399";
      ctx.textAlign = "center";
      ctx.fillText("STABLE BRIDGE", mx, my);
      ctx.restore();
    }

    // Draw polarity blocks
    const half = POLARITY_CFG.size / 2;
    for (const b of polarityBlocks) {
      const isPos = b.charge > 0;
      const color = isPos ? "#ff6b6b" : "#38bdf8";

      ctx.save();
      ctx.translate(b.x, b.y);

      if (b.paired) {
        ctx.shadowColor = "#34d399";
        ctx.shadowBlur = 16;
      } else {
        ctx.shadowColor = color;
        ctx.shadowBlur = b === draggedBlock ? 18 : 10;
      }

      ctx.fillStyle = isPos ? "rgba(62, 18, 28, 0.92)" : "rgba(12, 34, 56, 0.92)";
      ctx.strokeStyle = b.paired ? "#34d399" : color;
      ctx.lineWidth = b === draggedBlock ? 2.5 : 2;
      ctx.beginPath();
      ctx.roundRect(-half, -half, POLARITY_CFG.size, POLARITY_CFG.size, 8);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = b.paired ? "#d1fae5" : color;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isPos ? "+" : "−", 0, 1);

      ctx.restore();
    }
  }

  function drawElementalLockAndTutorial() {
    const unlocked = levelState.lock.unlocked;

    // Interconnected energy paths for Level 3 Plasma Network
    if (state.selectedLevel === 3) {
      const hubX = state.width / 2;
      const hubY = state.height / 2;
      ctx.save();
      ctx.strokeStyle = unlocked ? "rgba(52, 211, 153, 0.55)" : "rgba(56, 232, 255, 0.16)";
      ctx.lineWidth = unlocked ? 2.5 : 1.5;
      ctx.setLineDash(unlocked ? [] : [6, 6]);
      for (const tgt of levelState.targets) {
        ctx.beginPath();
        ctx.moveTo(hubX, hubY);
        ctx.lineTo(tgt.x, tgt.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw all elemental lock portals for this level
    for (const tgt of levelState.targets) {
      ctx.save();
      ctx.translate(tgt.x, tgt.y);

      ctx.beginPath();
      ctx.arc(0, 0, tgt.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = unlocked
        ? "rgba(52, 211, 153, 0.85)"
        : "rgba(245, 158, 11, 0.55)";
      ctx.lineWidth = unlocked ? 3 : 2;
      ctx.setLineDash(unlocked ? [] : [6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(0, 0, tgt.radius, 0, Math.PI * 2);
      ctx.fillStyle = unlocked
        ? "rgba(16, 185, 129, 0.25)"
        : "rgba(45, 28, 10, 0.72)";
      ctx.fill();

      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = unlocked ? "#34d399" : "#fbbf24";
      ctx.fillText(unlocked ? "OPEN" : "LOCKED", 0, -2);
      ctx.font = '600 8px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "rgba(230, 242, 255, 0.75)";
      ctx.fillText(tgt.label, 0, 10);
      ctx.restore();
    }

    // Tutorial guide line in Level 1 when blocks aren't paired yet
    if (
      state.selectedLevel === 1 &&
      energyBridges.length === 0 &&
      polarityBlocks.length >= 2
    ) {
      const a = polarityBlocks[0];
      const b = polarityBlocks[1];
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "rgba(230, 242, 255, 0.65)";
      ctx.textAlign = "center";
      ctx.fillText("DRAG OR PUSH + AND − TOGETHER", (a.x + b.x) / 2, (a.y + b.y) / 2 - 14);
      ctx.restore();
    }

    // Compact tutorial checklist card in Level 1
    if (state.selectedLevel === 1) {
      const bx = 20;
      const by = 66;
      const bw = 248;
      const bh = 96;

      ctx.save();
      ctx.fillStyle = "rgba(8, 14, 24, 0.82)";
      ctx.strokeStyle = "rgba(56, 232, 255, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "#38e8ff";
      ctx.textAlign = "left";
      ctx.fillText("TUTORIAL · LEVEL 01", bx + 12, by + 18);

      const steps = [
        { done: spectro.locked, text: "Align spectroscope (100%)" },
        { done: energyBridges.length > 0, text: "Pair + and − polarity blocks" },
        { done: levelState.complete, text: "Enter unlocked LOCK A-01" },
      ];

      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      steps.forEach((s, i) => {
        const sy = by + 40 + i * 20;
        ctx.fillStyle = s.done ? "#34d399" : "#94a3b8";
        ctx.fillText(`${s.done ? "✓" : "○"}  ${s.text}`, bx + 12, sy);
      });
      ctx.restore();
    }

    // Completion banner
    if (levelState.complete) {
      const cx = state.width / 2;
      const cy = state.height / 2 - 30;
      ctx.save();
      ctx.fillStyle = "rgba(6, 14, 24, 0.92)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 170, cy - 48, 340, 96, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#34d399";
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LEVEL ${String(state.selectedLevel).padStart(2, "0")} COMPLETE`, cx, cy - 12);

      ctx.fillStyle = "#e6f2ff";
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Press N for Next Level · ESC for Menu", cx, cy + 18);
      ctx.restore();
    }
  }

  function drawVoltageSurges() {
    for (const s of voltageSurges) {
      ctx.save();
      if (s.phase === "IDLE") {
        ctx.strokeStyle = "rgba(56, 232, 255, 0.2)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (s.phase === "WARN") {
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + Math.sin(state.time * 18) * 0.25})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = "#fbbf24";
        ctx.textAlign = "center";
        ctx.fillText("⚠ SURGE CHARGING", (s.x1 + s.x2) / 2, s.y1 - 12);
      } else {
        // Active jagged electric arc
        ctx.shadowColor = "#ff5c7c";
        ctx.shadowBlur = 16;
        ctx.strokeStyle = "#ff5c7c";
        ctx.lineWidth = 4;
        ctx.beginPath();
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const ax = s.x1 + (s.x2 - s.x1) * frac;
          const jitter = i === 0 || i === segs ? 0 : Math.sin(state.time * 55 + i * 7.3) * 8;
          const ay = s.y1 + (s.y2 - s.y1) * frac + jitter;
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = "#ff5c7c";
        ctx.textAlign = "center";
        ctx.fillText("⚡ ACTIVE SURGE", (s.x1 + s.x2) / 2, s.y1 - 14);
      }
      ctx.restore();
    }

    // Floating feedback toast banner
    if (feedback.timer > 0 && feedback.text) {
      const cx = state.width / 2;
      const by = 166;
      const alpha = Math.min(1, feedback.timer);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(feedback.text).width + 28;
      ctx.fillStyle = "rgba(8, 14, 24, 0.9)";
      ctx.strokeStyle = feedback.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, by - 14, tw, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = feedback.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(feedback.text, cx, by);
      ctx.restore();
    }
  }

  // ---- Render Step ----
  function render() {
    drawBackgroundGrid();
    if (state.mode === "PLAYING") {
      drawObstacles();
      drawSpectralDisturbance();
      drawVoltageSurges();
      drawMovingHazards();
      drawElementalLockAndTutorial();
      drawPolaritySystem();
      drawPlayer();
      drawSpectroscope();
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
