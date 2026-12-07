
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
  drawStateOverlay();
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

function update() {}

requestAnimationFrame(gameLoop);
