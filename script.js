
"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
let lastFrameTime = 0;

function renderFrame() {
  ctx.fillStyle = "#0a1921";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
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
