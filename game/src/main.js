// main.js — BEACONFALL: the game loop, input, and phase state.
// One job: wire the world, the ship, the scan and the render together.
// Keyboard + mouse, offline, no network request.

import { CONFIG } from './config.js';
import { buildWorld, frontierRadius, nearestPlanet, stormRadius, logLine, mineTick } from './world.js';
import { makeShip, stepShip, tryDock, undock } from './ship.js';
import { scanPulse, dockTick, stormWarnings, resetScanState } from './scan.js';
import { drawWorld, makeCamera, stepCamera } from './render.js';
import { drawHUD } from './hud.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

let view = resize();
window.addEventListener('resize', () => { view = resize(); });

// ---- Game state ----
let world;
let ship;
let cam;
let phase = 'title'; // title | playing | won | lost
let keys = {};
let mouse = { x: 0, y: 0 };
let lastTime = performance.now();
let time = 0;
let titlePulse = 0;

function newGame(shot = null) {
  world = buildWorld();
  ship = makeShip(world.home.x, world.home.y + 60);
  cam = makeCamera(view.w, view.h);
  cam.x = ship.x;
  cam.y = ship.y;
  phase = 'playing';
  keys = {};
  resetScanState();
  if (shot) {
    applyShot({ world, ship, phase }, shot);
    if (shot === 'win') phase = 'won';
    // Staged frames freeze: the play-test harness steps them by hand.
    world.frozen = true;
  }
  world.waypoint = world.waypoint ?? null;
}

// ---- Input: keyboard + mouse ----
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'dock',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { sfx.toggleMute(); return; }
  if (e.code === 'KeyP') { togglePause(); return; }
  if (e.code === 'KeyR') { newGame(); return; }
  if (e.code === 'Enter' && phase === 'title') { startGame(); return; }
  if (e.code === 'KeyE') { doScan(); return; }
  const mapped = KEYMAP[e.code];
  if (mapped) {
    keys[mapped] = true;
    // Key repeat while holding SPACE must not toggle dock on/off.
    if (mapped === 'dock' && !e.repeat) doDock();
    e.preventDefault();
  }
  sfx.unlock();
});

window.addEventListener('keyup', (e) => {
  const mapped = KEYMAP[e.code];
  if (mapped) keys[mapped] = false;
});

// Mouse: click sets a nav waypoint (world coords under the cursor).
canvas.addEventListener('click', (e) => {
  if (phase !== 'playing') return;
  sfx.unlock();
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const wx = cam.x + (sx - view.w / 2) / cam.zoom;
  const wy = cam.y + (sy - view.h / 2) / cam.zoom;
  world.waypoint = { x: wx, y: wy };
});

let paused = false;
function togglePause() {
  if (phase !== 'playing') return;
  paused = !paused;
}

function startGame() {
  phase = 'playing';
  logLine(world, 'Skiff LANTERN, away! Chart 7 worlds, mine 500 He-3, beat the storm.', 'info');
  logLine(world, 'Beyond the lit frontier, fuel burns x3. Light beacons to push it out.', 'nav');
}

function doScan() {
  if (phase !== 'playing' || paused) return;
  const res = scanPulse(world, ship);
  if (res && !res.again) sfx.scan();
}

function doDock() {
  if (phase !== 'playing' || paused) return;
  if (ship.docked) { undock(ship); return; }
  const docked = tryDock(ship, world);
  if (docked) {
    sfx.dock();
    if (docked.id !== 'home') {
      logLine(world, `Docked at ${docked.name}. Mining He-3 — hold SPACE to keep the drill running.`, 'info');
    }
  }
}

// ---- Update ----
function update(dt) {
  if (phase !== 'playing' || paused) return;
  time += dt;
  world.elapsed += dt;
  world.stormT = Math.max(0, world.stormT - dt);
  stormWarnings(world);

  const input = {
    up: !!keys.up, down: !!keys.down,
    left: !!keys.left, right: !!keys.right,
  };
  stepShip(ship, input, world, dt);
  sfx.setThrust(ship.thrusting);

  // Docked mining: hold SPACE to run the drill.
  if (ship.docked && keys.dock && ship.docked.id !== 'home') {
    const before = world.chartedCount;
    mineTick(world, ship.docked, dt);
    if (Math.random() < dt * 6) sfx.mine();
    if (world.chartedCount > before) {
      // The beacon just came online — it refuels the docked skiff. This is
      // the chain paying off: every lit beacon is a full tank.
      ship.fuel = CONFIG.fuelTank;
      logLine(world, 'Beacon online — tank refilled. The chain reaches further now.', 'beacon');
      sfx.beacon();
    }
  }
  if (ship.docked && ship.docked.id !== 'home') {
    dockTick(world, ship, dt);
  }

  // Shards drift on their orbits (visual + hazard position).
  for (const s of world.shards) s.angle += s.speed * dt;

  stepCamera(cam, ship, view.w, view.h, dt);

  // Win / lose.
  if (world.chartedCount >= CONFIG.winChartNeeded && world.helium >= CONFIG.heliumTarget) {
    phase = 'won';
    logLine(world, `VEYL LIT — all 7 beacons burn. ${Math.floor(world.helium)} He-3 aboard. The chain holds.`, 'win');
    sfx.win();
  } else if (ship.stranded) {
    phase = 'lost';
    logLine(world, 'Fuel zero. The skiff drifts dark, past the last light.', 'storm');
    sfx.lose();
  } else if (world.stormT <= 0) {
    phase = 'lost';
    logLine(world, 'The solar storm reached Veyl. The light went out with the chain unfinished.', 'storm');
    sfx.lose();
  }
}

// ---- Render ----
function render() {
  drawWorld(ctx, world, ship, cam, time);
  drawHUD(ctx, { world, ship, phase }, view.w, view.h);
  if (phase === 'title') drawTitle(ctx, view.w, view.h);
  if (paused && phase === 'playing') {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#d7e6ff';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('P to resume · R to restart', view.w / 2, view.h / 2 + 30);
    ctx.restore();
  }
}

function drawTitle(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2 - 40;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('BEACONFALL', cx, cy - 60);
  ctx.fillStyle = '#6fd3ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('chain beacons across the dying Veyl system', cx, cy - 26);
  ctx.fillStyle = '#d7e6ff';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Chart 7 worlds · mine 500 Helium-3 · outrun the solar storm', cx, cy + 14);
  ctx.fillStyle = '#8fa8cc';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Beyond the lit frontier the dark drinks fuel x3 — a beacon is the only way further out.', cx, cy + 42);
  ctx.fillText('WASD / arrows thrust · E scan · hold SPACE dock + mine · click: set waypoint', cx, cy + 70);
  const blink = 0.55 + 0.45 * Math.sin(titlePulse * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#5ee6a8';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO LAUNCH', cx, cy + 118);
  ctx.restore();
}

// ---- Main loop ----
let rafOn = true;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  titlePulse += dt;
  if (!world.frozen) update(dt);
  render();
  if (rafOn) requestAnimationFrame(frame);
}

// ---- Boot: title screen over the live system, or a staged shot ----
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  newGame(shot);
  // A staged frame renders once, then freezes: the screenshot is the state.
  world.frozen = true;
  // Let the camera settle on the staged ship before the first paint.
  stepCamera(cam, ship, view.w, view.h, 1);
  render();
  window.__shotReady = true;
} else {
  newGame();
  phase = 'title';
  world.frozen = false;
  requestAnimationFrame(frame);
}

// ---- Play-test hooks (used by the automated checks, not by players) ----
window.__beaconfall = {
  state() {
    return {
      phase, paused,
      fuel: Math.round(ship.fuel * 10) / 10,
      helium: Math.round(world.helium),
      charted: world.chartedCount,
      stormT: Math.round(world.stormT),
      ship: { x: Math.round(ship.x), y: Math.round(ship.y), vx: Math.round(ship.vx), vy: Math.round(ship.vy), angle: Math.round(ship.angle * 100) / 100 },
      docked: ship.docked ? ship.docked.id : null,
      dockedRemaining: ship.docked && ship.docked.remaining !== undefined ? Math.round(ship.docked.remaining) : null,
      stranded: ship.stranded,
      frontier: Math.round(frontierRadius(world)),
      log: world.log.slice(0, 5).map((l) => `${l.t} ${l.text}`),
    };
  },
  // Drive the ship by hand: set keys, step the sim, read the state back.
  keys(k) { keys = { ...keys, ...k }; },
  step(dtMs, noRender) {
    const dt = dtMs / 1000;
    if (!world.frozen) update(dt);
    if (!noRender) render();
  },
  scan() { doScan(); },
  dock() { doDock(); },
  teleport(x, y) {
    ship.x = x; ship.y = y; ship.vx = 0; ship.vy = 0;
    cam.x = x; cam.y = y;
    render();
  },
  start() { startGame(); },
  restart() { newGame(); },
  // Stop the rAF loop so a scripted play-test can step the sim by hand
  // (fast-forward) without the live loop advancing it at the same time.
  halt() { rafOn = false; },
};
