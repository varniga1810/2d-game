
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
  drawPlayer();
  drawStateOverlay();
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
  player.x = Math.max(player.width / 2, Math.min(WIDTH - player.width / 2, player.x + player.vx * dt));
  player.y = Math.max(player.height / 2, Math.min(HEIGHT - player.height / 2, player.y + player.vy * dt));
}

requestAnimationFrame(gameLoop);
