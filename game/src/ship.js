// ship.js — the survey skiff: thrust, drift, fuel, docking.
// One job: move the ship and spend its fuel. Nothing here draws or scans.

import { CONFIG } from './config.js';
import { inDark } from './world.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose up at launch
    fuel: CONFIG.fuelTank,
    thrusting: false,
    docked: null,          // planet the ship is docked at, or null
    stranded: false,       // fuel hit zero while adrift
    trail: [],             // exhaust particles {x,y,life}
  };
}

// Thrust input: { up, down, left, right } booleans. Returns fuel burned.
// Thrust always points where the nose points for up/down; left/right rotate
// the ship instead (classic survey-skiff handling: rotate + main burn).
export function stepShip(ship, input, world, dt) {
  if (ship.docked || ship.stranded) {
    ship.thrusting = false;
    return 0;
  }

  const TURN = 3.4; // rad / s
  if (input.left) ship.angle -= TURN * dt;
  if (input.right) ship.angle += TURN * dt;

  let burn = 0;
  const dark = inDark(world, ship.x, ship.y);
  const drain = CONFIG.thrustDrainPerSec * (dark ? CONFIG.darkBurnMultiplier : 1);
  ship.thrusting = false;

  if (input.up || input.down) {
    const dir = input.up ? 1 : -0.45; // reverse burn is weaker
    ship.vx += Math.cos(ship.angle) * CONFIG.shipAccel * dir * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.shipAccel * dir * dt;
    ship.thrusting = true;
    burn += drain * dt;
    spawnExhaust(ship, dir);
  }

  // Life support always sips fuel — a stranded ship is a real ending.
  burn += CONFIG.lifeSupportDrainPerSec * (dark ? CONFIG.darkBurnMultiplier : 1) * dt;
  ship.fuel = Math.max(0, ship.fuel - burn);
  if (ship.fuel <= 0) {
    ship.fuel = 0;
    ship.stranded = true;
    ship.thrusting = false;
  }

  // Drag + speed cap, then integrate.
  const drag = Math.exp(-CONFIG.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Planets are solid: bounce off instead of flying through them.
  for (const p of world.planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius + 8;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const radial = ship.vx * nx + ship.vy * ny;
      if (radial < 0) {
        ship.vx -= radial * nx * 1.3;
        ship.vy -= radial * ny * 1.3;
      }
    }
  }

  // Keep the skiff inside the system; the edge pushes back gently.
  const half = CONFIG.worldSize / 2;
  if (Math.abs(ship.x) > half) { ship.x = Math.sign(ship.x) * half; ship.vx *= -0.4; }
  if (Math.abs(ship.y) > half) { ship.y = Math.sign(ship.y) * half; ship.vy *= -0.4; }

  stepTrail(ship, dt);
  return burn;
}

function spawnExhaust(ship, dir) {
  const back = ship.angle + Math.PI;
  const bx = ship.x + Math.cos(back) * 14;
  const by = ship.y + Math.sin(back) * 14;
  ship.trail.push({
    x: bx + (Math.random() - 0.5) * 6,
    y: by + (Math.random() - 0.5) * 6,
    vx: Math.cos(back) * 60 * dir + (Math.random() - 0.5) * 20,
    vy: Math.sin(back) * 60 * dir + (Math.random() - 0.5) * 20,
    life: 0.45,
  });
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);
}

function stepTrail(ship, dt) {
  for (const p of ship.trail) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

// Docking: slow + close to a planet's ring. Docking refuels at a lit beacon
// (charted world or home station) — nowhere else in the dark.
export function tryDock(ship, world) {
  if (ship.docked) return ship.docked;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < p.radius + CONFIG.dockRange && speed <= CONFIG.dockMaxSpeed) {
      ship.docked = p;
      ship.vx = 0;
      ship.vy = 0;
      if (p.charted) ship.fuel = CONFIG.fuelTank;
      return p;
    }
  }
  // Home station refuels too — it is the first beacon.
  const hd = Math.hypot(world.home.x - ship.x, world.home.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (hd < 70 && speed <= CONFIG.dockMaxSpeed) {
    ship.docked = { id: 'home', name: 'VEYL STATION', x: world.home.x, y: world.home.y, radius: 26 };
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = CONFIG.fuelTank;
    return ship.docked;
  }
  return null;
}

export function undock(ship) {
  ship.docked = null;
}

// Fuel the nav estimate says a hop will cost (straight-line, full burn).
export function hopFuelEstimate(dist) {
  const thrustSeconds = Math.min(6, 1.6 + dist / 260);
  return Math.round(thrustSeconds * CONFIG.thrustDrainPerSec);
}
