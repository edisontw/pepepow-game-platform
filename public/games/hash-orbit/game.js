(() => {
  "use strict";

  const W = 960;
  const H = 540;
  const SAVE_KEY = "pepepow.hash-orbit.v1";
  const canvas = document.getElementById("orbit-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const sectorValue = document.getElementById("sector-value");
  const shardsValue = document.getElementById("shards-value");
  const flightsValue = document.getElementById("flights-value");
  const bestValue = document.getElementById("best-value");
  const overlay = document.getElementById("orbit-overlay");
  const overlayKicker = document.getElementById("overlay-kicker");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayCopy = document.getElementById("overlay-copy");
  const overlayAction = document.getElementById("overlay-action");
  const live = document.getElementById("orbit-live");
  const launchButton = document.getElementById("launch-button");
  const resetButton = document.getElementById("reset-button");
  const sectorTrack = document.getElementById("sector-track");

  const levels = [
    {
      name: "FIRST LIGHT", start: [86, 394], aim: [410, -185], exit: [872, 160],
      planets: [{ x: 375, y: 294, r: 60, mu: 210000, color: "#f4a94f" }],
      shards: [[225, 310], [550, 190], [740, 251]],
      comet: { a: [635, 70], b: [790, 90], r: 12, speed: 0.8 },
    },
    {
      name: "TWIN PULL", start: [86, 295], aim: [405, -50], exit: [875, 350],
      planets: [{ x: 335, y: 371, r: 57, mu: 190000, color: "#c279ff" }, { x: 622, y: 172, r: 47, mu: 170000, color: "#5de2d0" }],
      shards: [[225, 220], [486, 258], [776, 256]],
      comet: { a: [450, 70], b: [570, 105], r: 13, speed: 0.95 },
    },
    {
      name: "COMET LANE", start: [86, 415], aim: [380, -285], exit: [860, 100],
      planets: [{ x: 338, y: 266, r: 62, mu: 235000, color: "#f4a94f" }, { x: 660, y: 338, r: 50, mu: 185000, color: "#69a8ff" }],
      shards: [[222, 319], [504, 172], [765, 185]],
      comet: { a: [430, 430], b: [700, 385], r: 15, speed: 1.1 },
    },
    {
      name: "THE SLING", start: [85, 265], aim: [390, 125], exit: [867, 412],
      planets: [{ x: 357, y: 340, r: 70, mu: 280000, color: "#ff6689" }, { x: 655, y: 190, r: 45, mu: 190000, color: "#ffcf5d" }],
      shards: [[223, 355], [489, 430], [757, 300]],
      comet: { a: [530, 83], b: [760, 125], r: 13, speed: 1.3 },
    },
    {
      name: "DARK MATTER", start: [86, 425], aim: [385, -300], exit: [875, 430],
      planets: [{ x: 314, y: 260, r: 58, mu: 270000, color: "#a784ff" }, { x: 620, y: 326, r: 67, mu: 300000, color: "#55d8ff" }],
      shards: [[205, 328], [470, 178], [796, 215]],
      comet: { a: [435, 78], b: [748, 95], r: 16, speed: 1.45 },
    },
    {
      name: "GENESIS GATE", start: [82, 270], aim: [420, 155], exit: [880, 265],
      planets: [{ x: 270, y: 356, r: 56, mu: 270000, color: "#ffbc55" }, { x: 493, y: 170, r: 64, mu: 310000, color: "#66e2bd" }, { x: 696, y: 360, r: 57, mu: 285000, color: "#ff718d" }],
      shards: [[190, 349], [482, 305], [755, 251]],
      comet: { a: [350, 86], b: [685, 89], r: 16, speed: 1.7 },
    },
  ];

  const stars = Array.from({ length: 95 }, (_, i) => ({
    x: (i * 157 + 31) % W,
    y: (i * 293 + 67) % H,
    r: 0.5 + ((i * 13) % 10) / 10,
    phase: i * 0.71,
  }));

  let save = readSave();
  let levelIndex = 0;
  let level = levels[levelIndex];
  let collected = [];
  let player = null;
  let aim = { x: 410, y: -185 };
  let dragging = false;
  let dragPoint = null;
  let flights = 0;
  let time = 0;
  let lastFrame = 0;
  let toastUntil = 0;
  let toastText = "";
  let overlayActionMode = "next";
  let input = { left: false, right: false, up: false, down: false };
  let canvasScale = { x: 1, y: 1 };

  function readSave() {
    try {
      const value = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
      return { unlocked: Math.min(levels.length, Math.max(1, Number(value.unlocked) || 1)), best: Math.min(levels.length, Math.max(1, Number(value.best) || 1)) };
    } catch (_) {
      return { unlocked: 1, best: 1 };
    }
  }

  function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {}
  }

  function announce(message) {
    live.textContent = message;
  }

  function updateHud() {
    sectorValue.textContent = String(levelIndex + 1).padStart(2, "0") + " / 06";
    shardsValue.textContent = collected.filter(Boolean).length + " / 3";
    flightsValue.textContent = String(flights);
    bestValue.textContent = String(save.best).padStart(2, "0");
    Array.from(sectorTrack.children).forEach((button, index) => {
      button.classList.toggle("current", index === levelIndex);
      button.classList.toggle("unlocked", index < save.unlocked);
      button.disabled = index >= save.unlocked;
      button.setAttribute("aria-current", index === levelIndex ? "step" : "false");
      button.setAttribute("aria-label", "Sector " + (index + 1) + (index < save.unlocked ? " unlocked" : " locked"));
    });
  }

  function buildSectorTrack() {
    sectorTrack.replaceChildren();
    levels.forEach((_, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "orbit-sector-button";
      button.addEventListener("click", () => {
        if (index < save.unlocked) setLevel(index);
      });
      sectorTrack.appendChild(button);
    });
    updateHud();
  }

  function setLevel(index) {
    levelIndex = Math.max(0, Math.min(levels.length - 1, index));
    level = levels[levelIndex];
    aim = { x: level.aim[0], y: level.aim[1] };
    collected = level.shards.map(() => false);
    flights = 0;
    time = 0;
    overlay.hidden = true;
    resetShip();
    updateHud();
    announce("Sector " + (levelIndex + 1) + ": " + level.name + ". Drag back from the pod to aim.");
  }

  function resetShip() {
    player = { x: level.start[0], y: level.start[1], vx: 0, vy: 0, r: 10, launched: false, trail: [] };
    dragging = false;
    dragPoint = null;
    overlay.hidden = true;
  }

  function launch(vx, vy) {
    if (!player || player.launched || !overlay.hidden) return;
    const magnitude = Math.hypot(vx, vy);
    if (magnitude < 90) {
      showToast("PULL BACK FARTHER TO LAUNCH");
      return;
    }
    const maxSpeed = 560;
    const factor = Math.min(1, maxSpeed / magnitude);
    player.vx = vx * factor;
    player.vy = vy * factor;
    player.launched = true;
    flights += 1;
    updateHud();
    announce("Miner pod launched. Steer with arrow keys. Collect every HASH shard and reach the gate.");
  }

  function showToast(message) {
    toastText = message;
    toastUntil = time + 2.1;
  }

  function failRun(message) {
    if (!player || !player.launched) return;
    player.launched = false;
    dragging = false;
    overlayActionMode = "retry";
    overlayKicker.textContent = "FLIGHT ENDED";
    overlayTitle.textContent = "POD RECOVERED";
    overlayCopy.textContent = message + " Your collected HASH shards are safe. Try another flight.";
    overlayAction.textContent = "RETRY SECTOR";
    overlay.hidden = false;
    announce("Flight ended. " + message + " Restart the sector or aim a new launch.");
  }

  function clearRun() {
    const isFinal = levelIndex === levels.length - 1;
    save.unlocked = Math.max(save.unlocked, Math.min(levels.length, levelIndex + 2));
    save.best = Math.max(save.best, levelIndex + 1);
    writeSave();
    updateHud();
    overlayActionMode = isFinal ? "campaign" : "next";
    overlayKicker.textContent = isFinal ? "CAMPAIGN COMPLETE" : "SECTOR CLEAR";
    overlayTitle.textContent = isFinal ? "GENESIS REACHED" : "NICE ORBIT!";
    overlayCopy.textContent = isFinal ? "All six sectors cleared. The PEPEPOW network is online." : "All HASH shards secured. Your gravity run continues.";
    overlayAction.textContent = isFinal ? "REPLAY CAMPAIGN" : "NEXT SECTOR";
    overlay.hidden = false;
    player.launched = false;
    announce(isFinal ? "Campaign complete. All six sectors cleared." : "Sector clear. All HASH shards collected and exit gate reached.");
  }

  function onOverlayAction() {
    if (overlayActionMode === "next") setLevel(levelIndex + 1);
    else if (overlayActionMode === "campaign") setLevel(0);
    else {
      resetShip();
      updateHud();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvasScale = { x: canvas.width / W, y: canvas.height / H };
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
  }

  function onPointerDown(event) {
    if (!player || player.launched || !overlay.hidden) return;
    const p = pointerPosition(event);
    if (Math.hypot(p.x - player.x, p.y - player.y) > 52) return;
    dragging = true;
    dragPoint = p;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!dragging || !player) return;
    dragPoint = pointerPosition(event);
    const dx = player.x - dragPoint.x;
    const dy = player.y - dragPoint.y;
    const mag = Math.hypot(dx, dy) || 1;
    const power = Math.min(1, 130 / mag);
    aim = { x: dx * power * 4, y: dy * power * 4 };
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (!dragging || !player) return;
    dragging = false;
    if (dragPoint) {
      const dx = player.x - dragPoint.x;
      const dy = player.y - dragPoint.y;
      launch(dx * 4, dy * 4);
    }
    dragPoint = null;
    event.preventDefault();
  }

  function setKey(event, down) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
    if (key === "arrowleft" || key === "a") input.left = down;
    if (key === "arrowright" || key === "d") input.right = down;
    if (key === "arrowup" || key === "w") input.up = down;
    if (key === "arrowdown" || key === "s") input.down = down;
    if (down && key === " " && overlay.hidden) launch(aim.x, aim.y);
    if (down && key === "r") resetShip();
    if (!player || player.launched) return;
    const step = 34;
    if (down && key === "arrowleft") aim.x -= step;
    if (down && key === "arrowright") aim.x += step;
    if (down && key === "arrowup") aim.y -= step;
    if (down && key === "arrowdown") aim.y += step;
    clampAim();
  }

  function clampAim() {
    const mag = Math.hypot(aim.x, aim.y) || 1;
    if (mag > 560) { aim.x *= 560 / mag; aim.y *= 560 / mag; }
    if (mag < 110) { aim.x *= 110 / mag; aim.y *= 110 / mag; }
  }

  function gravityAt(x, y) {
    let ax = 0;
    let ay = 0;
    level.planets.forEach((planet) => {
      const dx = planet.x - x;
      const dy = planet.y - y;
      const d2 = dx * dx + dy * dy + planet.r * planet.r * 0.85;
      const scale = planet.mu / (d2 * Math.sqrt(d2));
      ax += dx * scale;
      ay += dy * scale;
    });
    return { x: ax, y: ay };
  }

  function cometPosition() {
    const comet = level.comet;
    const wave = (Math.sin(time * comet.speed) + 1) / 2;
    return { x: comet.a[0] + (comet.b[0] - comet.a[0]) * wave, y: comet.a[1] + (comet.b[1] - comet.a[1]) * wave + Math.sin(time * comet.speed * 1.7) * 22 };
  }

  function tick(dt) {
    time += dt;
    if (!player || !player.launched) return;
    const thrust = 165;
    if (input.left) player.vx -= thrust * dt;
    if (input.right) player.vx += thrust * dt;
    if (input.up) player.vy -= thrust * dt;
    if (input.down) player.vy += thrust * dt;
    const g = gravityAt(player.x, player.y);
    player.vx += g.x * dt;
    player.vy += g.y * dt;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > 680) { player.vx *= 680 / speed; player.vy *= 680 / speed; }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (Math.round(time * 60) % 4 === 0) player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 48) player.trail.shift();

    for (const planet of level.planets) {
      if (Math.hypot(player.x - planet.x, player.y - planet.y) < planet.r + player.r) {
        failRun("You grazed a gravity well.");
        return;
      }
    }
    const comet = cometPosition();
    if (Math.hypot(player.x - comet.x, player.y - comet.y) < level.comet.r + player.r + 3) {
      failRun("A comet clipped the miner pod.");
      return;
    }
    if (player.x < -25 || player.x > W + 25 || player.y < -25 || player.y > H + 25) {
      failRun("The pod drifted beyond the sector boundary.");
      return;
    }

    level.shards.forEach((shard, index) => {
      if (!collected[index] && Math.hypot(player.x - shard[0], player.y - shard[1]) < 23) {
        collected[index] = true;
        updateHud();
        showToast("HASH SHARD SECURED +1");
        announce("HASH shard secured. " + collected.filter(Boolean).length + " of 3 collected.");
      }
    });
    if (Math.hypot(player.x - level.exit[0], player.y - level.exit[1]) < 33) {
      if (collected.every(Boolean)) clearRun();
      else showToast("GATE LOCKED · COLLECT ALL 3 SHARDS");
    }
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#071426");
    gradient.addColorStop(0.58, "#080d1b");
    gradient.addColorStop(1, "#050913");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(480, 250, 20, 480, 250, 560);
    glow.addColorStop(0, "rgba(18,51,72,.28)");
    glow.addColorStop(1, "rgba(5,9,19,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    stars.forEach((star) => {
      const alpha = 0.25 + (Math.sin(time * 1.2 + star.phase) + 1) * 0.22;
      ctx.fillStyle = "rgba(197,226,255," + alpha.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = "rgba(93,153,193,.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawPlanet(planet, index) {
    ctx.save();
    ctx.shadowColor = planet.color;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = planet.color + "66";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(planet.x, planet.y, planet.r + 20, planet.r * 0.48 + 20, -0.18, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    const radial = ctx.createRadialGradient(planet.x - planet.r * 0.35, planet.y - planet.r * 0.42, 2, planet.x, planet.y, planet.r * 1.15);
    radial.addColorStop(0, "#f6e3b7");
    radial.addColorStop(0.18, planet.color);
    radial.addColorStop(0.72, "#28364b");
    radial.addColorStop(1, "#080d18");
    ctx.fillStyle = radial;
    ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = planet.color + "aa";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = "#fff";
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y + (j - 1.5) * planet.r * 0.26, planet.r * (0.75 + j * 0.04), planet.r * 0.11, -0.16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(230,241,255,.62)";
    ctx.font = "800 8px ui-monospace,monospace";
    ctx.textAlign = "center";
    ctx.fillText(index === 0 ? "GRAVITY WELL" : "ORBITAL BODY", planet.x, planet.y + planet.r + 17);
    ctx.restore();
  }

  function drawShard(x, y, index) {
    if (collected[index]) {
      ctx.save(); ctx.strokeStyle = "rgba(186,255,0,.26)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.7 + index);
    ctx.shadowColor = "#baff00"; ctx.shadowBlur = 18;
    ctx.fillStyle = "#d9ff70";
    ctx.strokeStyle = "#baff00";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(9, 0); ctx.lineTo(0, 12); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#25420a"; ctx.font = "900 7px ui-monospace,monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("H", 0, 0);
    ctx.restore();
  }

  function drawGate() {
    const x = level.exit[0];
    const y = level.exit[1];
    const pulse = 1 + Math.sin(time * 3) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = "#63e7ff"; ctx.shadowBlur = 25;
    ctx.strokeStyle = "#63e7ff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(99,231,255,.48)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 31, time * 0.5, time * 0.5 + Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = "rgba(99,231,255,.18)"; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b8f4ff"; ctx.font = "900 8px ui-monospace,monospace"; ctx.textAlign = "center"; ctx.fillText("EXIT", 0, 4);
    ctx.restore();
  }

  function drawComet() {
    const comet = cometPosition();
    const def = level.comet;
    ctx.save();
    const angle = Math.atan2(def.b[1] - def.a[1], def.b[0] - def.a[0]);
    const tail = ctx.createLinearGradient(comet.x - Math.cos(angle) * 60, comet.y - Math.sin(angle) * 60, comet.x, comet.y);
    tail.addColorStop(0, "rgba(255,116,83,0)");
    tail.addColorStop(1, "rgba(255,157,94,.78)");
    ctx.strokeStyle = tail; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(comet.x - Math.cos(angle) * 58, comet.y - Math.sin(angle) * 58); ctx.lineTo(comet.x, comet.y); ctx.stroke();
    ctx.shadowColor = "#ff8b62"; ctx.shadowBlur = 18; ctx.fillStyle = "#ffe3ad";
    ctx.beginPath(); ctx.arc(comet.x, comet.y, def.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function predictPath() {
    if (!player || player.launched || !overlay.hidden) return;
    const start = dragging && dragPoint ? { x: player.x, y: player.y, vx: aim.x, vy: aim.y } : { x: player.x, y: player.y, vx: aim.x, vy: aim.y };
    let x = start.x; let y = start.y; let vx = start.vx; let vy = start.vy;
    const points = [];
    for (let i = 0; i < 42; i++) {
      const dt = 0.065;
      const g = gravityAt(x, y);
      vx += g.x * dt; vy += g.y * dt;
      x += vx * dt; y += vy * dt;
      if (x < 0 || x > W || y < 0 || y > H) break;
      if (level.planets.some((planet) => Math.hypot(x - planet.x, y - planet.y) < planet.r + 9)) break;
      points.push({ x, y });
    }
    ctx.save();
    points.forEach((point, index) => {
      if (index % 3 !== 0) return;
      const alpha = 0.7 * (1 - index / points.length);
      ctx.fillStyle = "rgba(186,255,0," + Math.max(0.08, alpha).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(point.x, point.y, 2.1, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function drawPlayer() {
    if (!player) return;
    ctx.save();
    if (player.trail.length > 1) {
      ctx.beginPath(); player.trail.forEach((point, index) => { if (index === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y); });
      ctx.strokeStyle = "rgba(99,231,255,.42)"; ctx.lineWidth = 2; ctx.stroke();
    }
    if (!player.launched) {
      predictPath();
      ctx.strokeStyle = "rgba(186,255,0,.42)"; ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(player.x + aim.x * 0.22, player.y + aim.y * 0.22); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#baff00"; ctx.beginPath(); ctx.arc(player.x + aim.x * 0.22, player.y + aim.y * 0.22, 3, 0, Math.PI * 2); ctx.fill();
    }
    const angle = player.launched ? Math.atan2(player.vy, player.vx) : Math.atan2(aim.y, aim.x);
    ctx.translate(player.x, player.y); ctx.rotate(angle);
    ctx.shadowColor = "#baff00"; ctx.shadowBlur = 16;
    ctx.fillStyle = "#eaffac"; ctx.strokeStyle = "#baff00"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-8, -8); ctx.lineTo(-5, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "#14230b"; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawWorldLabels() {
    ctx.save();
    ctx.fillStyle = "rgba(188,210,235,.72)";
    ctx.font = "800 9px ui-monospace,monospace";
    ctx.letterSpacing = "1.5px";
    ctx.fillText("SECTOR " + String(levelIndex + 1).padStart(2, "0") + "  /  " + level.name, 20, 25);
    ctx.textAlign = "right"; ctx.fillStyle = "rgba(186,255,0,.68)";
    ctx.fillText("HASH SHARDS " + collected.filter(Boolean).length + " / 3", W - 20, 25);
    if (toastUntil > time) {
      ctx.textAlign = "center";
      ctx.font = "900 12px ui-monospace,monospace";
      ctx.fillStyle = "#baff00";
      ctx.shadowColor = "#baff00"; ctx.shadowBlur = 12;
      ctx.fillText(toastText, W / 2, 52);
    }
    ctx.restore();
  }

  function render() {
    if (!ctx) return;
    ctx.setTransform(canvasScale.x, 0, 0, canvasScale.y, 0, 0);
    drawBackground();
    level.planets.forEach(drawPlanet);
    level.shards.forEach((shard, index) => drawShard(shard[0], shard[1], index));
    drawGate();
    drawComet();
    drawPlayer();
    drawWorldLabels();
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.033, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    tick(dt);
    render();
    window.requestAnimationFrame(frame);
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", (event) => setKey(event, true));
  window.addEventListener("keyup", (event) => setKey(event, false));
  window.addEventListener("blur", () => { input = { left: false, right: false, up: false, down: false }; });
  window.addEventListener("resize", resize);
  launchButton.addEventListener("click", () => launch(aim.x, aim.y));
  resetButton.addEventListener("click", () => { resetShip(); updateHud(); announce("Pod reset. Drag back from the pod to aim a new flight."); });
  overlayAction.addEventListener("click", onOverlayAction);

  buildSectorTrack();
  setLevel(0);
  resize();
  window.requestAnimationFrame(frame);
})();
