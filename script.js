
"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
let lastFrameTime = 0;
const gameState = {
  START_SCREEN: "START_SCREEN",
  PLAYING: "PLAYING",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY"
};
let state = gameState.START_SCREEN;
const keys = new Set();
let walls = [
  { x: 122, y: 145, width: 154, height: 34 },
  { x: 415, y: 150, width: 42, height: 128 },
  { x: 688, y: 136, width: 154, height: 36 },
  { x: 205, y: 360, width: 46, height: 146 },
  { x: 426, y: 405, width: 154, height: 34 },
  { x: 712, y: 350, width: 46, height: 148 }
];
const WALL_LAYOUTS = [
  walls,
  [
    { x: 115, y: 140, width: 150, height: 32 },
    { x: 410, y: 120, width: 42, height: 136 },
    { x: 690, y: 150, width: 154, height: 32 },
    { x: 210, y: 375, width: 46, height: 140 },
    { x: 425, y: 430, width: 154, height: 34 },
    { x: 720, y: 350, width: 46, height: 145 }
  ],
  [
    { x: 130, y: 190, width: 145, height: 34 },
    { x: 390, y: 150, width: 40, height: 135 },
    { x: 670, y: 125, width: 170, height: 34 },
    { x: 190, y: 385, width: 45, height: 145 },
    { x: 430, y: 400, width: 150, height: 34 },
    { x: 700, y: 350, width: 50, height: 140 }
  ]
];
const NODE_SPAWN_POINTS = [];
for (const x of [72, 210, 350, 500, 650, 800, 900]) {
  for (const y of [112, 230, 350, 470, 590]) NODE_SPAWN_POINTS.push({ x, y });
}
const EXTRACTION_CORNERS = [
  { x: 48, y: 130 },
  { x: 912, y: 130 },
  { x: 48, y: 592 },
  { x: 912, y: 592 }
];
const TIERS = {
  LOW: { size: 25, color: "#78d6a5", searchTime: 1.8 },
  MEDIUM: { size: 33, color: "#e5bd70", searchTime: 2.8 },
  HIGH: { size: 43, color: "#ec806e", searchTime: 4 }
};
const LOOT_TABLES = {
  LOW: [
    { kind: "scrap", weight: 42, amount: 30, label: "+30 SCRAP" },
    { kind: "oxygen", weight: 22, amount: 18, label: "+18 O2" },
    { kind: "boost", weight: 12, amount: 7, label: "SPEED BOOST" },
    { kind: "stun", weight: 10, amount: 1.5, label: "JAMMED // STUN" },
    { kind: "noise", weight: 9, amount: 5, label: "NOISE PING" },
    { kind: "radiation", weight: 5, amount: 14, label: "RADIATION // -14 O2" }
  ],
  MEDIUM: [
    { kind: "scrap", weight: 34, amount: 45, label: "+45 SCRAP" },
    { kind: "oxygen", weight: 20, amount: 24, label: "+24 O2" },
    { kind: "boost", weight: 12, amount: 9, label: "SPEED BOOST" },
    { kind: "stun", weight: 12, amount: 1.8, label: "JAMMED // STUN" },
    { kind: "noise", weight: 12, amount: 6, label: "NOISE PING" },
    { kind: "radiation", weight: 10, amount: 20, label: "RADIATION // -20 O2" }
  ],
  HIGH: [
    { kind: "scrap", weight: 27, amount: 65, label: "+65 SCRAP" },
    { kind: "oxygen", weight: 18, amount: 30, label: "+30 O2" },
    { kind: "boost", weight: 10, amount: 12, label: "SPEED BOOST" },
    { kind: "stun", weight: 15, amount: 2, label: "JAMMED // STUN" },
    { kind: "noise", weight: 15, amount: 8, label: "NOISE PING" },
    { kind: "radiation", weight: 15, amount: 28, label: "RADIATION // -28 O2" }
  ]
};

class SearchNode {
  constructor(x, y, tier, id) {
    const config = TIERS[tier];
    this.x = x;
    this.y = y;
    this.tier = tier;
    this.id = id;
    this.size = config.size;
    this.color = config.color;
    this.searchTime = config.searchTime;
    this.radius = 68;
    this.status = "READY";
    this.cooldown = 0;
  }
}

function drawParticles() {
  for (const particle of particles) {
    ctx.save();
    ctx.globalAlpha = particle.timer / particle.lifetime;
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.restore();
  }
}

function emitParticles(x, y, count, colors, speed = 64) {
  for (let index = 0; index < count; index++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.25 + Math.random() * 0.75);
    particles.push(new Particle(
      x,
      y,
      colors[Math.floor(Math.random() * colors.length)],
      Math.cos(angle) * velocity,
      Math.sin(angle) * velocity,
      0.25 + Math.random() * 0.45,
      2 + Math.random() * 3
    ));
  }
}

class FloorHazard {
  constructor(x, y, type, offset = 0) {
    this.x = x;
    this.y = y;
    this.radius = 38;
    this.type = type;
    this.cycle = 8;
    this.warningDuration = 2;
    this.activeDuration = 1.4;
    this.time = offset;
    this.initialTime = offset;
    this.playerHitCooldown = 0;
  }

  update(dt) {
    this.time = (this.time + dt) % this.cycle;
    this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);
  }

  get phase() {
    const activeStart = this.cycle - this.activeDuration;
    const warningStart = activeStart - this.warningDuration;
    if (this.time >= activeStart) return "ACTIVE";
    if (this.time >= warningStart) return "WARNING";
    return "IDLE";
  }
}

class FloatingText {
  constructor(x, y, text, color) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.lifetime = 1.15;
    this.timer = this.lifetime;
  }

  update(dt) {
    this.y -= 30 * dt;
    this.timer = Math.max(0, this.timer - dt);
  }
}

class Particle {
  constructor(x, y, color, velocityX, velocityY, lifetime, size) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = velocityX;
    this.vy = velocityY;
    this.lifetime = lifetime;
    this.timer = lifetime;
    this.size = size;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= Math.exp(-2.2 * dt);
    this.vy *= Math.exp(-2.2 * dt);
    this.timer = Math.max(0, this.timer - dt);
  }
}

class PatrolDrone {
  constructor(id, waypoints, travelTime) {
    this.id = id;
    this.waypoints = waypoints;
    this.travelTime = travelTime;
    this.fromIndex = 0;
    this.toIndex = 1;
    this.progress = 0;
    this.x = waypoints[0].x;
    this.y = waypoints[0].y;
    this.angle = 0;
    this.state = "PATROL";
    this.investigateTarget = null;
    this.investigateTimer = 0;
    this.chaseTarget = null;
    this.chaseTimer = 0;
    this.fromPoint = waypoints[0];
    this.stunTimer = 0;
    this.thrusterTimer = 0;
  }

  update(dt) {
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.stunTimer > 0) return;
    if (this.state === "PATROL") {
      this.updatePatrol(dt);
      return;
    }

    const target = this.state === "CHASE" ? this.chaseTarget : this.investigateTarget;
    if (!target) {
      this.returnToPatrol();
      return;
    }
    if (this.state === "INVESTIGATE") this.investigateTimer = Math.max(0, this.investigateTimer - dt);
    if (this.state === "CHASE") this.chaseTimer = Math.max(0, this.chaseTimer - dt);
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 9 || (this.state === "INVESTIGATE" && this.investigateTimer === 0)
      || (this.state === "CHASE" && this.chaseTimer === 0)) {
      this.returnToPatrol();
      return;
    }
    this.angle = Math.atan2(dy, dx);
    const speed = this.state === "CHASE" ? 112 : 78;
    this.x += (dx / distance) * Math.min(distance, speed * dt);
    this.y += (dy / distance) * Math.min(distance, speed * dt);
  }

  updatePatrol(dt) {
    this.progress += dt / this.travelTime;
    if (this.progress >= 1) {
      this.fromIndex = this.toIndex;
      this.toIndex = (this.toIndex + 1) % this.waypoints.length;
      this.progress -= 1;
      this.fromPoint = this.waypoints[this.fromIndex];
    }
    const from = this.fromPoint;
    const to = this.waypoints[this.toIndex];
    this.x = from.x + (to.x - from.x) * this.progress;
    this.y = from.y + (to.y - from.y) * this.progress;
    this.angle = Math.atan2(to.y - from.y, to.x - from.x);
  }

  investigate(target) {
    if (this.state === "CHASE") return;
    this.state = "INVESTIGATE";
    this.investigateTarget = { x: target.x, y: target.y };
    this.investigateTimer = 7;
  }

  chase(target) {
    this.state = "CHASE";
    this.chaseTarget = { x: target.x, y: target.y };
    this.chaseTimer = 3;
  }

  returnToPatrol() {
    const nearestIndex = this.waypoints.reduce((nearest, point, index) => {
      const current = this.waypoints[nearest];
      return Math.hypot(point.x - this.x, point.y - this.y) < Math.hypot(current.x - this.x, current.y - this.y)
        ? index
        : nearest;
    }, 0);
    this.state = "PATROL";
    this.fromPoint = { x: this.x, y: this.y };
    this.toIndex = nearestIndex;
    this.fromIndex = (nearestIndex - 1 + this.waypoints.length) % this.waypoints.length;
    this.progress = 0;
    this.investigateTarget = null;
    this.chaseTarget = null;
  }
}

const drones = [
  new PatrolDrone("S-01", [{ x: 295, y: 108 }, { x: 645, y: 108 }, { x: 645, y: 302 }, { x: 295, y: 302 }], 4.2),
  new PatrolDrone("S-02", [{ x: 83, y: 260 }, { x: 360, y: 260 }, { x: 360, y: 548 }, { x: 83, y: 548 }], 4.8),
  new PatrolDrone("S-03", [{ x: 604, y: 320 }, { x: 878, y: 320 }, { x: 878, y: 548 }, { x: 604, y: 548 }], 4.5)
];
const floorHazards = [
  new FloorHazard(142, 300, "RADIATION", 0.8),
  new FloorHazard(490, 315, "STEAM", 3.1),
  new FloorHazard(820, 515, "RADIATION", 5.2)
];

const nodes = [
  new SearchNode(80, 90, "LOW", "A-01"),
  new SearchNode(352, 88, "LOW", "A-02"),
  new SearchNode(877, 565, "LOW", "A-03"),
  new SearchNode(332, 318, "MEDIUM", "B-01"),
  new SearchNode(612, 555, "MEDIUM", "B-02"),
  new SearchNode(854, 224, "HIGH", "C-01"),
  new SearchNode(548, 88, "HIGH", "C-02"),
  new SearchNode(85, 560, "LOW", "A-04"),
  new SearchNode(350, 555, "LOW", "A-05"),
  new SearchNode(570, 320, "MEDIUM", "B-03"),
  new SearchNode(85, 385, "MEDIUM", "B-04"),
  new SearchNode(80, 220, "MEDIUM", "B-05"),
  new SearchNode(330, 220, "HIGH", "C-03"),
  new SearchNode(590, 185, "HIGH", "C-04"),
  new SearchNode(860, 400, "HIGH", "C-05")
];
const SCRAP_QUOTA = 200;
const extraction = { x: 910, y: 120, radius: 30, unlocked: false };
let activeNode = null;
let searchTarget = null;
let searchProgress = 0;
let scrap = 0;
let message = "";
let messageTimer = 0;
let noiseTimer = 0;
let alarmMeter = 0;
const noisePings = [];
const floatingTexts = [];
const particles = [];
let extractionProgress = 0;
let finalScore = 0;
let endReason = "";
let shakeTimer = 0;
let screenFlashTimer = 0;
let audioContext = null;
let audioMuted = false;
let searchBeepTimer = 0;
let showControls = false;
const player = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  width: 32,
  height: 32,
  vx: 0,
  vy: 0,
  acceleration: 900,
  maxSpeed: 220,
  friction: 7,
  oxygen: 100,
  health: 100,
  stamina: 100,
  speedBoostTimer: 0,
  stunTimer: 0,
  invulnerabilityTimer: 0,
  hitFlashTimer: 0
};

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " || key.startsWith("arrow")) event.preventDefault();
  keys.add(key);
  if (key === "h" || key === "?") {
    showControls = !showControls;
    return;
  }
  if (key === "escape" && showControls) {
    showControls = false;
    return;
  }
  if (key === "m") {
    audioMuted = !audioMuted;
    if (!audioMuted) ensureAudio();
    return;
  }
  if (key === "enter" || key === " " || key === "e") ensureAudio();

  if ((key === "enter" || key === " ") && state !== gameState.PLAYING) {
    startNewRun();
  }
});

function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === "suspended") {
      audioContext.resume().catch((error) => console.warn("Audio could not resume:", error));
    }
    return;
  }
  if (typeof AudioContext === "undefined") return;
  audioContext = new AudioContext();
  audioContext.resume().catch((error) => console.warn("Audio could not start:", error));
}

function playTone(frequency, duration = 0.12, waveform = "sine", delay = 0) {
  if (!audioContext || audioMuted) return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.065, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

function renderFrame() {
  ctx.fillStyle = "#0a1921";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  if (shakeTimer > 0) {
    const shake = 8 * Math.min(1, shakeTimer / 0.28);
    ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
  }
  drawDroneCones();
  drawArena();
  drawFloorHazards();
  drawNodes();
  drawExtraction();
  drawNoisePings();
  drawDrones();
  drawNodePrompts();
  drawParticles();
  drawPlayer();
  drawFloatingTexts();
  ctx.restore();
  if (screenFlashTimer > 0) {
    ctx.fillStyle = `rgba(255, 104, 91, ${0.14 * Math.min(1, screenFlashTimer / 0.18)})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  drawHud();
  drawStateOverlay();
  drawControlsOverlay();
}

function drawFloatingTexts() {
  for (const popup of floatingTexts) {
    ctx.save();
    ctx.globalAlpha = popup.timer / popup.lifetime;
    ctx.fillStyle = popup.color;
    ctx.font = "500 12px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(popup.text, popup.x, popup.y);
    ctx.restore();
  }
}

function spawnFloatingText(x, y, text, color) {
  floatingTexts.push(new FloatingText(x, y, text, color));
}

function drawExtraction() {
  extraction.unlocked = scrap >= SCRAP_QUOTA;
  const pulse = 0.7 + Math.sin(lastFrameTime / 190) * 0.14;
  const color = extraction.unlocked ? "#78d6a5" : "#ec806e";
  ctx.save();
  ctx.translate(extraction.x, extraction.y);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = `${color}20`;
  ctx.strokeStyle = color;
  ctx.lineWidth = extraction.unlocked ? 3 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, extraction.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, extraction.radius * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  if (extractionProgress > 0) {
    ctx.strokeStyle = "#edf4ef";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, extraction.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, extractionProgress / 1.5));
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.font = "500 9px 'DM Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(extraction.unlocked ? "EXTRACT" : `${scrap}/${SCRAP_QUOTA}`, 0, extraction.radius + 14);
  ctx.restore();
}

function drawFloorHazards() {
  for (const hazard of floorHazards) {
    const active = hazard.phase === "ACTIVE";
    const warning = hazard.phase === "WARNING";
    if (warning && Math.floor(hazard.time * 8) % 2 === 0) continue;
    const color = hazard.type === "RADIATION" ? "#a5d474" : "#ec806e";
    ctx.save();
    ctx.translate(hazard.x, hazard.y);
    ctx.fillStyle = active ? `${color}2b` : `${color}12`;
    ctx.strokeStyle = active ? color : `${color}88`;
    ctx.lineWidth = active ? 2 : 1;
    ctx.beginPath();
    ctx.arc(0, 0, hazard.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (active) {
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, hazard.radius * (0.65 + Math.sin(hazard.time * 18) * 0.08), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = "500 8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(active ? hazard.type : warning ? "VENT WARNING" : hazard.type, 0, hazard.radius + 12);
    ctx.restore();
  }
}

function drawDroneCones() {
  if (state !== gameState.PLAYING) return;
  for (const drone of drones) {
    const range = noiseTimer > 0 ? 250 : 190;
    const halfAngle = 0.48;
    const tint = drone.state === "CHASE" ? "rgba(255, 91, 83, .20)"
      : drone.state === "INVESTIGATE" ? "rgba(229, 189, 112, .19)"
        : "rgba(236, 128, 110, .105)";
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(drone.x, drone.y);
    ctx.arc(drone.x, drone.y, range, drone.angle - halfAngle, drone.angle + halfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = drone.state === "CHASE" ? "rgba(255, 115, 98, .65)"
      : drone.state === "INVESTIGATE" ? "rgba(229, 189, 112, .58)"
        : "rgba(236, 128, 110, .22)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawDrones() {
  for (const drone of drones) {
    ctx.save();
    ctx.translate(drone.x, drone.y);
    ctx.rotate(drone.angle);
    ctx.fillStyle = "rgba(236, 128, 110, .18)";
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = drone.state === "CHASE" ? "#593334" : drone.state === "INVESTIGATE" ? "#524930" : "#263a42";
    ctx.fillRect(-13, -9, 26, 18);
    ctx.strokeStyle = drone.state === "CHASE" ? "#ff7362" : drone.state === "INVESTIGATE" ? "#e5bd70" : "#ec806e";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.fillStyle = "#ec806e";
    ctx.fillRect(6, -3, 10, 6);
    ctx.fillStyle = "#efc17d";
    ctx.fillRect(-7, -13, 5, 3);
    ctx.fillRect(-7, 10, 5, 3);
    ctx.restore();
  }
}

function drawNoisePings() {
  for (const ping of noisePings) {
    const radius = 8 + (1 - ping.timer / 7) * 34;
    ctx.strokeStyle = `rgba(229, 189, 112, ${ping.timer / 7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ping.x, ping.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud() {
  if (state !== gameState.PLAYING) return;
  ctx.fillStyle = "rgba(4, 13, 19, .78)";
  ctx.fillRect(18, 18, 924, 78);
  ctx.strokeStyle = "rgba(116, 161, 151, .35)";
  ctx.strokeRect(18.5, 18.5, 923, 77);
  ctx.font = "500 10px 'DM Mono', monospace";
  ctx.fillStyle = "#a9bfba";
  drawMeter("HEALTH", player.health, 100, 30, 176, "#ec806e");
  drawMeter("OXYGEN", player.oxygen, 100, 238, 176, "#78d6a5");
  drawMeter("STAMINA", player.stamina, 100, 446, 144, "#e5bd70");
  ctx.fillStyle = "#e5bd70";
  ctx.fillText(`SCRAP  ${scrap} / ${SCRAP_QUOTA}`, 626, 39);
  ctx.fillStyle = "#a9bfba";
  ctx.fillText(`CACHES  ${nodes.filter((node) => node.status === "DEPLETED").length} / ${nodes.length}`, 626, 61);
  ctx.fillText("ALERT", 804, 39);
  ctx.fillStyle = "rgba(236, 128, 110, .18)";
  ctx.fillRect(844, 32, 82, 6);
  ctx.fillStyle = alarmMeter > 65 ? "#ec806e" : "#e5bd70";
  ctx.fillRect(844, 32, 82 * (alarmMeter / 100), 6);
  const statuses = [];
  if (player.speedBoostTimer > 0) statuses.push(`BOOST ${Math.ceil(player.speedBoostTimer)}s`);
  if (player.stunTimer > 0) statuses.push(`JAM ${Math.ceil(player.stunTimer)}s`);
  if (noiseTimer > 0) statuses.push(`NOISE ${Math.ceil(noiseTimer)}s`);
  if (audioMuted) statuses.push("AUDIO OFF");
  ctx.fillStyle = statuses.length ? "#e5bd70" : "#718985";
  ctx.fillText(statuses.length ? statuses.join(" / ") : "STATUS CLEAR", 804, 61);
  if (messageTimer > 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#e9f2ec";
    ctx.font = "500 12px 'DM Mono', monospace";
    ctx.fillText(message, WIDTH / 2, HEIGHT - 25);
    ctx.textAlign = "left";
  }
}

function drawMeter(label, value, max, x, width, color) {
  ctx.fillStyle = "#a9bfba";
  ctx.fillText(label, x, 39);
  ctx.textAlign = "right";
  ctx.fillStyle = color;
  ctx.fillText(`${Math.ceil(value)}%`, x + width, 39);
  ctx.textAlign = "left";
  ctx.fillStyle = `${color}2e`;
  ctx.fillRect(x, 47, width, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x, 47, width * Math.max(0, Math.min(1, value / max)), 6);
}

function drawNodes() {
  for (const node of nodes) {
    const color = node.status === "DEPLETED" ? "#53646a" : node.color;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.globalAlpha = node.status === "DEPLETED" ? 0.55 : 1;
    ctx.strokeStyle = color;
    ctx.fillStyle = `${color}18`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    if (node.status === "COOLDOWN") {
      ctx.font = "500 9px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ec806e";
      ctx.fillText(`VOLATILE ${Math.ceil(node.cooldown)}s`, 0, node.size / 2 + 19);
    }
    if (node === searchTarget && searchProgress > 0) {
      const progress = searchProgress / node.searchTime;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(231, 242, 235, .2)";
      ctx.beginPath();
      ctx.arc(0, 0, node.size / 2 + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#e9f2ec";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, node.size / 2 + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawNodePrompts() {
  if (!activeNode || state !== gameState.PLAYING) return;
  ctx.textAlign = "center";
  ctx.font = "500 11px 'DM Mono', monospace";
  ctx.fillStyle = activeNode.color;
  ctx.fillText(`HOLD [E]  //  ${activeNode.tier}`, activeNode.x, activeNode.y - activeNode.size / 2 - 16);
  ctx.textAlign = "left";
}

function drawArena() {
  ctx.strokeStyle = "rgba(98, 147, 145, .075)";
  ctx.lineWidth = 1;
  for (let x = 32; x < WIDTH; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 32; y < HEIGHT; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }
  for (const wall of walls) {
    ctx.fillStyle = "#152b33";
    ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
    ctx.strokeStyle = "#31515a";
    ctx.strokeRect(wall.x + .5, wall.y + .5, wall.width - 1, wall.height - 1);
    ctx.fillStyle = "rgba(113, 155, 150, .16)";
    ctx.fillRect(wall.x + 7, wall.y + 7, Math.min(20, wall.width - 14), 2);
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = "rgba(0, 0, 0, .35)";
  ctx.beginPath();
  ctx.ellipse(0, 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hitFlashTimer > 0 ? "#fff4ed" : "#223f49";
  ctx.fillRect(-player.width / 2, -player.height / 2, player.width, player.height);
  ctx.fillStyle = "#81dbb0";
  ctx.fillRect(-9, -11, 18, 12);
  ctx.fillStyle = "#d9eee2";
  ctx.fillRect(-5, -8, 10, 5);
  ctx.fillStyle = "#efb968";
  ctx.fillRect(-9, 6, 18, 3);
  if (player.hitFlashTimer > 0) {
    ctx.strokeStyle = "#ff7362";
    ctx.lineWidth = 2;
    ctx.strokeRect(-player.width / 2 - 2, -player.height / 2 - 2, player.width + 4, player.height + 4);
  }
  ctx.restore();
}

function drawStateOverlay() {
  if (state === gameState.PLAYING) return;
  ctx.fillStyle = state === gameState.START_SCREEN ? "rgba(4, 13, 19, .66)" : "rgba(4, 13, 19, .84)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.fillStyle = "#86e0b0";
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.fillText(state === gameState.START_SCREEN ? "OUTPOST 07 // NIGHT SHIFT" : state === gameState.VICTORY ? "EXTRACTION // CONFIRMED" : "SIGNAL LOST", WIDTH / 2, 255);
  ctx.fillStyle = "#edf4ef";
  ctx.font = "600 42px 'Space Grotesk', sans-serif";
  const title = state === gameState.START_SCREEN ? "SALVAGE RUN" : state === gameState.VICTORY ? "RUN COMPLETE" : "RUN OVER";
  ctx.fillText(title, WIDTH / 2, 312);
  ctx.fillStyle = "#a9bfba";
  ctx.font = "16px 'Space Grotesk', sans-serif";
  const instruction = state === gameState.START_SCREEN ? "Collect 200 scrap, then reach extraction." : endReason;
  ctx.fillText(instruction, WIDTH / 2, 351);
  if (state === gameState.VICTORY || state === gameState.GAME_OVER) {
    ctx.fillStyle = "#e5bd70";
    ctx.font = "500 15px 'DM Mono', monospace";
    ctx.fillText(`SCRAP ${scrap} / ${SCRAP_QUOTA}     HP ${Math.ceil(player.health)}     O2 ${Math.ceil(player.oxygen)}%`, WIDTH / 2, 382);
    ctx.fillStyle = "#edf4ef";
    ctx.font = "600 21px 'Space Grotesk', sans-serif";
    ctx.fillText(`FINAL SCORE  ${finalScore}`, WIDTH / 2, 421);
  }
  ctx.fillStyle = "#86e0b0";
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.fillText(state === gameState.START_SCREEN ? "PRESS ENTER TO DEPLOY  //  H FOR FIELD GUIDE" : "ENTER / SPACE  //  PLAY AGAIN", WIDTH / 2, 474);
  ctx.textAlign = "left";
}

function drawControlsOverlay() {
  if (!showControls) return;
  const left = WIDTH / 2 - 232;
  const top = HEIGHT / 2 - 158;
  ctx.fillStyle = "rgba(4, 13, 19, .95)";
  ctx.fillRect(left, top, 464, 316);
  ctx.strokeStyle = "#347e76";
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, 463, 315);
  ctx.textAlign = "center";
  ctx.fillStyle = "#86e0b0";
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.fillText("FIELD GUIDE // OUTPOST 07", WIDTH / 2, top + 34);
  const instructions = [
    ["W A S D  /  ARROWS", "Move through the outpost"],
    ["HOLD E  /  SPACE", "Search a cache in range"],
    ["RELEASE / MOVE", "Cancel a search channel"],
    ["M", `${audioMuted ? "Unmute" : "Mute"} synthesized audio`],
    ["200 SCRAP", "Unlock the extraction pad"],
    ["H  /  ESC", "Close this field guide"]
  ];
  ctx.font = "500 11px 'DM Mono', monospace";
  instructions.forEach(([input, action], index) => {
    const y = top + 78 + index * 34;
    ctx.textAlign = "left";
    ctx.fillStyle = "#e5bd70";
    ctx.fillText(input, left + 28, y);
    ctx.fillStyle = "#c2d0cb";
    ctx.fillText(action, left + 190, y);
  });
  ctx.textAlign = "left";
}

function startNewRun() {
  randomizeMap();
  state = gameState.PLAYING;
  showControls = false;
  player.x = WIDTH / 2;
  player.y = HEIGHT / 2;
  player.vx = 0;
  player.vy = 0;
  player.oxygen = 100;
  player.health = 100;
  player.stamina = 100;
  player.speedBoostTimer = 0;
  player.stunTimer = 0;
  player.invulnerabilityTimer = 0;
  player.footstepTimer = 0;
  player.hitFlashTimer = 0;
  scrap = 0;
  noiseTimer = 0;
  message = "";
  messageTimer = 0;
  alarmMeter = 0;
  noisePings.length = 0;
  floatingTexts.length = 0;
  particles.length = 0;
  particles.length = 0;
  extractionProgress = 0;
  shakeTimer = 0;
  screenFlashTimer = 0;
  finalScore = 0;
  endReason = "";
  extraction.unlocked = false;
  activeNode = null;
  searchTarget = null;
  searchProgress = 0;
  searchBeepTimer = 0;
  for (const node of nodes) {
    node.status = "READY";
    node.cooldown = 0;
  }
  for (const drone of drones) {
    drone.x = drone.waypoints[0].x;
    drone.y = drone.waypoints[0].y;
    drone.fromIndex = 0;
    drone.toIndex = 1;
    drone.fromPoint = drone.waypoints[0];
    drone.progress = 0;
    drone.angle = 0;
    drone.state = "PATROL";
    drone.seeingPlayer = false;
    drone.investigateTarget = null;
    drone.chaseTarget = null;
    drone.investigateTimer = 0;
    drone.chaseTimer = 0;
    drone.stunTimer = 0;
    drone.thrusterTimer = 0;
  }
  for (const hazard of floorHazards) {
    hazard.time = hazard.initialTime;
    hazard.playerHitCooldown = 0;
  }
}

function gameLoop(timestamp) {
  const dt = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;
  update(dt);
  renderFrame();
  requestAnimationFrame(gameLoop);
}

function update(dt) {
  if (state === gameState.START_SCREEN) {
    for (const drone of drones) {
      drone.seeingPlayer = false;
      if (drone.state !== "PATROL") drone.returnToPatrol();
      drone.update(dt);
    }
    for (const hazard of floorHazards) hazard.update(dt);
    return;
  }
  if (state !== gameState.PLAYING) return;
  const isHoldingSearch = keys.has("e") || keys.has(" ");
  const isSearching = isHoldingSearch && (searchTarget || findNearbyNode());
  const isMoving = Math.hypot(player.vx, player.vy) > 24;
  const tierOxygenCost = isSearching ? { LOW: 0.2, MEDIUM: 0.5, HIGH: 0.9 }[isSearching.tier] : 0;
  player.oxygen = Math.max(0, player.oxygen - (0.35 + tierOxygenCost) * dt);
  if (isSearching) {
    player.stamina = Math.max(0, player.stamina - 24 * dt);
  } else if (isMoving) {
    player.stamina = Math.min(100, player.stamina + 18 * dt);
  } else {
    player.stamina = Math.max(0, player.stamina - 1.5 * dt);
  }
  player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
  player.stunTimer = Math.max(0, player.stunTimer - dt);
  player.invulnerabilityTimer = Math.max(0, player.invulnerabilityTimer - dt);
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  shakeTimer = Math.max(0, shakeTimer - dt);
  screenFlashTimer = Math.max(0, screenFlashTimer - dt);
  noiseTimer = Math.max(0, noiseTimer - dt);
  for (let index = noisePings.length - 1; index >= 0; index--) {
    noisePings[index].timer -= dt;
    if (noisePings[index].timer <= 0) noisePings.splice(index, 1);
  }
  for (let index = floatingTexts.length - 1; index >= 0; index--) {
    floatingTexts[index].update(dt);
    if (floatingTexts[index].timer === 0) floatingTexts.splice(index, 1);
  }
  for (let index = particles.length - 1; index >= 0; index--) {
    particles[index].update(dt);
    if (particles[index].timer === 0) particles.splice(index, 1);
  }
  messageTimer = Math.max(0, messageTimer - dt);
  updateNodeCooldowns(dt);
  if (player.oxygen <= 0 || player.health <= 0) {
    finishRun(gameState.GAME_OVER, player.health <= 0 ? "HEALTH DEPLETED" : "OXYGEN DEPLETED");
    return;
  }
  updatePlayer(dt);
  updateDroneDetection(dt);
  if (state !== gameState.PLAYING) return;
  updateDroneAI(dt);
  updateFloorHazards(dt);
  if (state !== gameState.PLAYING) return;
  activeNode = findNearbyNode();
  updateSearchChannel(dt);
  if (state !== gameState.PLAYING) return;
  updateExtraction(dt);
}

function finishRun(nextState, reason) {
  state = nextState;
  endReason = reason;
  finalScore = Math.round(scrap + player.oxygen + player.health);
}

function randomizeMap() {
  const layoutIndex = Math.floor(Math.random() * WALL_LAYOUTS.length);
  walls = WALL_LAYOUTS[layoutIndex].map((wall) => ({ ...wall }));
  const cornerIndex = Math.floor(Math.random() * EXTRACTION_CORNERS.length);
  Object.assign(extraction, EXTRACTION_CORNERS[cornerIndex], { unlocked: false });

  const availablePoints = NODE_SPAWN_POINTS.filter((point) => {
    if (Math.hypot(point.x - WIDTH / 2, point.y - HEIGHT / 2) < 90) return false;
    if (Math.hypot(point.x - extraction.x, point.y - extraction.y) < extraction.radius + 34) return false;
    return walls.every((wall) => {
      const nearestX = Math.max(wall.x, Math.min(point.x, wall.x + wall.width));
      const nearestY = Math.max(wall.y, Math.min(point.y, wall.y + wall.height));
      return Math.hypot(point.x - nearestX, point.y - nearestY) > 31;
    });
  });
  if (availablePoints.length < nodes.length) {
    throw new Error(`Map layout ${layoutIndex} has too few safe cache positions`);
  }
  shuffle(availablePoints);
  const tiers = [
    ...Array(5).fill("LOW"),
    ...Array(5).fill("MEDIUM"),
    ...Array(5).fill("HIGH")
  ];
  shuffle(tiers);
  nodes.forEach((node, index) => {
    const config = TIERS[tiers[index]];
    const position = availablePoints[index];
    node.x = position.x;
    node.y = position.y;
    node.tier = tiers[index];
    node.size = config.size;
    node.color = config.color;
    node.searchTime = config.searchTime;
  });
  extractionProgress = 0;
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
}

function damagePlayer(amount, reason) {
  if (state !== gameState.PLAYING || player.invulnerabilityTimer > 0) return false;
  player.health = Math.max(0, player.health - amount);
  player.invulnerabilityTimer = 0.65;
  player.hitFlashTimer = 0.24;
  shakeTimer = 0.28;
  screenFlashTimer = 0.18;
  playTone(92, 0.28, "triangle");
  message = `${reason} // -${amount} HP`;
  messageTimer = 1.8;
  spawnFloatingText(player.x, player.y - 20, `-${amount} HP`, "#ff7362");
  emitParticles(player.x, player.y, 10, ["#ff7362", "#ec806e", "#f0d7c8"], 92);
  if (player.health === 0) finishRun(gameState.GAME_OVER, "HEALTH DEPLETED");
  return true;
}

function updateExtraction(dt) {
  extraction.unlocked = scrap >= SCRAP_QUOTA;
  const distance = Math.hypot(player.x - extraction.x, player.y - extraction.y);
  if (!extraction.unlocked || distance > extraction.radius + player.width / 2) {
    extractionProgress = 0;
    return;
  }
  extractionProgress = Math.min(1.5, extractionProgress + dt);
  if (extractionProgress >= 1.5) finishRun(gameState.VICTORY, "EXTRACTION SUCCESSFUL");
}

function updateFloorHazards(dt) {
  for (const hazard of floorHazards) {
    hazard.update(dt);
    if (hazard.phase !== "ACTIVE") continue;
    if (Math.hypot(player.x - hazard.x, player.y - hazard.y) <= hazard.radius + player.width / 2
      && hazard.playerHitCooldown === 0) {
      player.oxygen = Math.max(0, player.oxygen - (hazard.type === "RADIATION" ? 14 : 8));
      damagePlayer(hazard.type === "RADIATION" ? 12 : 7, hazard.type);
      if (hazard.type === "STEAM") player.stunTimer = Math.max(player.stunTimer, 0.45);
      hazard.playerHitCooldown = 1.2;
    }
    for (const drone of drones) {
      if (Math.hypot(drone.x - hazard.x, drone.y - hazard.y) <= hazard.radius + 12) {
        drone.stunTimer = Math.max(drone.stunTimer, 0.55);
      }
    }
  }
}

function emitNoisePing(x, y) {
  const ping = { x, y, timer: 7 };
  noisePings.push(ping);
  const nearest = drones
    .filter((drone) => drone.state !== "CHASE")
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (nearest) nearest.investigate(ping);
}

function updateDroneAI(dt) {
  for (const drone of drones) {
    if (drone.seeingPlayer) {
      if (drone.state !== "CHASE") {
        playTone(880, 0.24, "sawtooth");
        playTone(660, 0.28, "square", 0.12);
      }
      drone.chase(player);
    }
    drone.update(dt);
    drone.thrusterTimer -= dt;
    if (drone.thrusterTimer <= 0) {
      drone.thrusterTimer = 0.09;
      emitParticles(
        drone.x - Math.cos(drone.angle) * 13,
        drone.y - Math.sin(drone.angle) * 13,
        1,
        ["#76c9bd", "#718985", "#e5bd70"],
        18
      );
    }
  }
}

function updateDroneDetection(dt) {
  let detected = false;
  for (const drone of drones) {
    const range = noiseTimer > 0 ? 250 : 190;
    drone.seeingPlayer = isPlayerInVisionCone(drone, player, range);
    detected = detected || drone.seeingPlayer;
  }

  if (detected) {
    alarmMeter = Math.min(100, alarmMeter + 45 * dt);
    player.oxygen = Math.max(0, player.oxygen - 5 * dt);
    if (alarmMeter >= 100) {
      player.oxygen = Math.max(0, player.oxygen - 22);
      damagePlayer(16, "DRONE TAG");
      alarmMeter = 35;
    }
  } else {
    alarmMeter = Math.max(0, alarmMeter - 24 * dt);
  }
}

function isPlayerInVisionCone(drone, target, range) {
  const dx = target.x - drone.x;
  const dy = target.y - drone.y;
  if (Math.hypot(dx, dy) > range) return false;
  const angleToTarget = Math.atan2(dy, dx);
  const angleDifference = Math.atan2(Math.sin(angleToTarget - drone.angle), Math.cos(angleToTarget - drone.angle));
  return Math.abs(angleDifference) <= 0.48 && hasLineOfSight(drone, target);
}

function hasLineOfSight(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let minTime = 0;
  let maxTime = 1;
  for (const wall of walls) {
    minTime = 0;
    maxTime = 1;
    const axes = [
      { origin: from.x, delta: dx, min: wall.x, max: wall.x + wall.width },
      { origin: from.y, delta: dy, min: wall.y, max: wall.y + wall.height }
    ];
    let intersects = true;
    for (const axis of axes) {
      if (Math.abs(axis.delta) < 1e-8) {
        if (axis.origin < axis.min || axis.origin > axis.max) {
          intersects = false;
          break;
        }
        continue;
      }
      let entry = (axis.min - axis.origin) / axis.delta;
      let exit = (axis.max - axis.origin) / axis.delta;
      if (entry > exit) [entry, exit] = [exit, entry];
      minTime = Math.max(minTime, entry);
      maxTime = Math.min(maxTime, exit);
      if (minTime > maxTime) {
        intersects = false;
        break;
      }
    }
    if (intersects && maxTime > 0 && minTime < 1) return false;
  }
  return true;
}

function updateNodeCooldowns(dt) {
  for (const node of nodes) {
    if (node.status !== "COOLDOWN") continue;
    node.cooldown = Math.max(0, node.cooldown - dt);
    if (node.cooldown === 0) node.status = "READY";
  }
}

function updateSearchChannel(dt) {
  const isHoldingSearch = keys.has("e") || keys.has(" ");
  if (!isHoldingSearch || !activeNode || (searchTarget && searchTarget !== activeNode)) {
    if (searchTarget && searchProgress >= 0.35) emitNoisePing(searchTarget.x, searchTarget.y);
    searchTarget = null;
    searchProgress = 0;
    return;
  }
  searchTarget = activeNode;
  searchProgress = Math.min(searchTarget.searchTime, searchProgress + dt);
  searchBeepTimer = Math.max(0, searchBeepTimer - dt);
  if (searchBeepTimer === 0) {
    playTone(520 + searchProgress / searchTarget.searchTime * 180, 0.06, "sine");
    searchBeepTimer = 0.65;
  }
  if (searchProgress >= searchTarget.searchTime) {
    const completedNode = searchTarget;
    const result = resolveSearch(completedNode);
    const isVolatileHazard = completedNode.tier === "HIGH"
      && ["stun", "noise", "radiation"].includes(result.kind);
    if (isVolatileHazard) {
      completedNode.status = "COOLDOWN";
      completedNode.cooldown = 10;
    } else {
      completedNode.status = "DEPLETED";
    }
    searchTarget = null;
    searchProgress = 0;
    activeNode = null;
  }
}

function resolveSearch(node) {
  const table = LOOT_TABLES[node.tier];
  const totalWeight = table.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalWeight;
  const result = table.find((item) => {
    roll -= item.weight;
    return roll < 0;
  });
  if (!result) throw new Error(`Missing loot result for ${node.tier}`);
  switch (result.kind) {
    case "scrap":
      scrap += result.amount;
      playTone(660, 0.11, "triangle");
      playTone(990, 0.16, "sine", 0.09);
      break;
    case "oxygen":
      player.oxygen = Math.min(100, player.oxygen + result.amount);
      playTone(740, 0.13, "sine");
      playTone(1040, 0.18, "sine", 0.11);
      break;
    case "boost":
      player.speedBoostTimer = result.amount;
      playTone(780, 0.22, "square");
      break;
    case "stun":
      player.stunTimer = result.amount;
      playTone(150, 0.25, "sawtooth");
      break;
    case "noise":
      noiseTimer = result.amount;
      emitNoisePing(player.x, player.y);
      playTone(880, 0.14, "square");
      playTone(520, 0.2, "square", 0.13);
      break;
    case "radiation":
      player.oxygen = Math.max(0, player.oxygen - result.amount);
      damagePlayer(Math.ceil(result.amount * 0.45), "RADIATION");
      playTone(120, 0.32, "sawtooth");
      break;
    default:
      throw new Error(`Unknown loot result: ${result.kind}`);
  }
  message = `${node.id}  //  ${result.label}`;
  messageTimer = 2.5;
  const popupColor = ["radiation", "stun", "noise"].includes(result.kind) ? "#ec806e" : "#e5bd70";
  spawnFloatingText(node.x, node.y - 20, result.label, popupColor);
  emitParticles(node.x, node.y, node.tier === "HIGH" ? 24 : 10, [node.color, "#e5bd70", "#edf4ef"], node.tier === "HIGH" ? 110 : 64);
  return result;
}

function findNearbyNode() {
  let closest = null;
  let closestDistance = Infinity;
  for (const node of nodes) {
    if (node.status !== "READY") continue;
    const distance = Math.hypot(player.x - node.x, player.y - node.y);
    if (distance <= node.radius + player.width / 2 && distance < closestDistance) {
      closest = node;
      closestDistance = distance;
    }
  }
  return closest;
}

function updatePlayer(dt) {
  if (player.stunTimer > 0) {
    const damping = Math.exp(-player.friction * dt);
    player.vx *= damping;
    player.vy *= damping;
    player.x += player.vx * dt;
    resolvePlayerCollision("x");
    player.y += player.vy * dt;
    resolvePlayerCollision("y");
    return;
  }
  const horizontal = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  const vertical = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
  const inputLength = Math.hypot(horizontal, vertical);
  if (inputLength > 0) {
    player.vx += (horizontal / inputLength) * player.acceleration * dt;
    player.vy += (vertical / inputLength) * player.acceleration * dt;
  } else {
    const damping = Math.exp(-player.friction * dt);
    player.vx *= damping;
    player.vy *= damping;
  }

  const speed = Math.hypot(player.vx, player.vy);
  player.footstepTimer = Math.max(0, (player.footstepTimer || 0) - dt);
  if (inputLength > 0 && speed > 50 && player.footstepTimer === 0) {
    player.footstepTimer = 0.16;
    emitParticles(player.x - player.vx * 0.035, player.y + 13, 2, ["#77918a", "#9d927d"], 26);
  }
  const staminaFactor = player.stamina === 0 ? 0.62 : 1;
  const speedLimit = player.maxSpeed * (player.speedBoostTimer > 0 ? 1.5 : 1) * staminaFactor;
  if (speed > speedLimit) {
    player.vx = (player.vx / speed) * speedLimit;
    player.vy = (player.vy / speed) * speedLimit;
  }
  player.x += player.vx * dt;
  resolvePlayerCollision("x");
  player.y += player.vy * dt;
  resolvePlayerCollision("y");
}

function resolvePlayerCollision(axis) {
  const halfWidth = player.width / 2;
  const halfHeight = player.height / 2;
  player.x = Math.max(halfWidth, Math.min(WIDTH - halfWidth, player.x));
  player.y = Math.max(halfHeight, Math.min(HEIGHT - halfHeight, player.y));
  const playerBox = {
    left: player.x - halfWidth,
    right: player.x + halfWidth,
    top: player.y - halfHeight,
    bottom: player.y + halfHeight
  };
  for (const wall of walls) {
    const intersects = playerBox.right > wall.x && playerBox.left < wall.x + wall.width
      && playerBox.bottom > wall.y && playerBox.top < wall.y + wall.height;
    if (!intersects) continue;
    if (axis === "x") {
      player.x = player.vx > 0 ? wall.x - halfWidth : wall.x + wall.width + halfWidth;
      player.vx = 0;
    } else {
      player.y = player.vy > 0 ? wall.y - halfHeight : wall.y + wall.height + halfHeight;
      player.vy = 0;
    }
    playerBox.left = player.x - halfWidth;
    playerBox.right = player.x + halfWidth;
    playerBox.top = player.y - halfHeight;
    playerBox.bottom = player.y + halfHeight;
  }
}

requestAnimationFrame(gameLoop);
