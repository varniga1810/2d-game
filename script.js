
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
const walls = [
  { x: 122, y: 145, width: 154, height: 34 },
  { x: 415, y: 150, width: 42, height: 128 },
  { x: 688, y: 136, width: 154, height: 36 },
  { x: 205, y: 360, width: 46, height: 146 },
  { x: 426, y: 405, width: 154, height: 34 },
  { x: 712, y: 350, width: 46, height: 148 }
];
const TIERS = {
  LOW: { size: 25, color: "#78d6a5", searchTime: 1.8 },
  MEDIUM: { size: 33, color: "#e5bd70", searchTime: 2.8 },
  HIGH: { size: 43, color: "#ec806e", searchTime: 4 }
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

const nodes = [
  new SearchNode(80, 90, "LOW", "A-01"),
  new SearchNode(352, 88, "LOW", "A-02"),
  new SearchNode(877, 565, "LOW", "A-03"),
  new SearchNode(332, 318, "MEDIUM", "B-01"),
  new SearchNode(612, 555, "MEDIUM", "B-02"),
  new SearchNode(854, 224, "HIGH", "C-01"),
  new SearchNode(548, 88, "HIGH", "C-02")
];
let activeNode = null;
let searchTarget = null;
let searchProgress = 0;
const player = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  width: 32,
  height: 32,
  vx: 0,
  vy: 0,
  acceleration: 900,
  maxSpeed: 220,
  friction: 7
};

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " || key.startsWith("arrow")) event.preventDefault();
  keys.add(key);

  if ((key === "enter" || key === " ") && state !== gameState.PLAYING) {
    state = gameState.PLAYING;
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

function renderFrame() {
  ctx.fillStyle = "#0a1921";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawArena();
  drawNodes();
  drawNodePrompts();
  drawPlayer();
  drawStateOverlay();
}

function drawNodes() {
  for (const node of nodes) {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.strokeStyle = node.color;
    ctx.fillStyle = `${node.color}18`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = node.color;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.fillStyle = "#223f49";
  ctx.fillRect(-player.width / 2, -player.height / 2, player.width, player.height);
  ctx.fillStyle = "#81dbb0";
  ctx.fillRect(-9, -11, 18, 12);
  ctx.fillStyle = "#d9eee2";
  ctx.fillRect(-5, -8, 10, 5);
  ctx.fillStyle = "#efb968";
  ctx.fillRect(-9, 6, 18, 3);
  ctx.restore();
}

function drawStateOverlay() {
  if (state === gameState.PLAYING) return;
  ctx.fillStyle = "rgba(4, 13, 19, .82)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.fillStyle = "#86e0b0";
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.fillText(state === gameState.START_SCREEN ? "OUTPOST 07 // NIGHT SHIFT" : "SIGNAL LOST", WIDTH / 2, 255);
  ctx.fillStyle = "#edf4ef";
  ctx.font = "600 42px 'Space Grotesk', sans-serif";
  const title = state === gameState.START_SCREEN ? "SALVAGE RUN" : state === gameState.VICTORY ? "RUN COMPLETE" : "OXYGEN DEPLETED";
  ctx.fillText(title, WIDTH / 2, 312);
  ctx.fillStyle = "#a9bfba";
  ctx.font = "16px 'Space Grotesk', sans-serif";
  const instruction = state === gameState.START_SCREEN ? "Recover the outpost caches. Avoid the patrols." : "Press ENTER or SPACE to run it again";
  ctx.fillText(instruction, WIDTH / 2, 351);
  ctx.fillStyle = "#86e0b0";
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.fillText("PRESS ENTER OR SPACE", WIDTH / 2, 414);
  ctx.textAlign = "left";
}

function gameLoop(timestamp) {
  const dt = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;
  update(dt);
  renderFrame();
  requestAnimationFrame(gameLoop);
}

function update(dt) {
  if (state !== gameState.PLAYING) return;
  updatePlayer(dt);
  activeNode = findNearbyNode();
  updateSearchChannel(dt);
}

function updateSearchChannel(dt) {
  const isHoldingSearch = keys.has("e") || keys.has(" ");
  if (!isHoldingSearch || !activeNode || (searchTarget && searchTarget !== activeNode)) {
    searchTarget = null;
    searchProgress = 0;
    return;
  }
  searchTarget = activeNode;
  searchProgress = Math.min(searchTarget.searchTime, searchProgress + dt);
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
  if (speed > player.maxSpeed) {
    player.vx = (player.vx / speed) * player.maxSpeed;
    player.vy = (player.vy / speed) * player.maxSpeed;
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
