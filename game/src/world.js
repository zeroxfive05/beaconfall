// world.js — the Veyl system: planets, beacons, the lit frontier, the storm.
// One job: own every fact about the map. Nothing here draws or reads input.

import { CONFIG, WORLDS, SHARDS, HOME } from './config.js';

const TAU = Math.PI * 2;
const deg = (d) => (d * Math.PI) / 180;

// Build the system from CONFIG: planet positions are fixed bearings, so the
// same system shows every run and every screenshot is repeatable.
export function buildWorld() {
  const planets = WORLDS.map((w) => {
    const a = deg(w.angleDeg);
    return {
      ...w,
      x: Math.cos(a) * w.orbit,
      y: Math.sin(a) * w.orbit,
      scanned: false,
      charted: false,      // charted = beacon lit
      mined: 0,            // He-3 taken from this world so far
      remaining: w.helium,
    };
  });
  const shards = SHARDS.map((s) => ({ ...s, angle: deg(s.angleDeg) }));
  return {
    planets,
    shards,
    home: { ...HOME },
    stormT: CONFIG.stormDurationSec, // seconds until the storm arrives
    elapsed: 0,
    log: [],               // discovery log: { t, text, kind }
    helium: 0,             // He-3 aboard
    chartedCount: 0,
  };
}

// The lit frontier: the outermost lit beacon's orbit + margin. Home station
// counts as a beacon at orbit 190 so the first hop is always lit.
export function frontierRadius(world) {
  let outer = 190;
  for (const p of world.planets) {
    if (p.charted && p.orbit > outer) outer = p.orbit;
  }
  return outer + CONFIG.frontierMargin;
}

// True when the ship is past the light — fuel burns DARK_BURN_MULTIPLIER x.
export function inDark(world, x, y) {
  return Math.hypot(x, y) > frontierRadius(world);
}

// Storm front: a ring closing in from the world edge as the timer runs out.
// Returns its current radius; 0 means the storm has arrived.
export function stormRadius(world) {
  const frac = Math.max(0, world.stormT / CONFIG.stormDurationSec);
  return frac * (CONFIG.worldSize * 0.72);
}

export function nearestPlanet(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, edgeDist: bestD };
}

// Next uncharted world, for the nav hint: the chain always points onwards.
export function nextTarget(world) {
  return world.planets.find((p) => !p.charted) ?? null;
}

// Append a timestamped discovery-log line (newest first, capped at 30).
export function logLine(world, text, kind = 'info') {
  const t = world.elapsed;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  world.log.unshift({ t: `T+${mm}:${ss}`, text, kind });
  if (world.log.length > 30) world.log.length = 30;
}

// Chart a world: its beacon lights, the frontier moves out, the log records
// it. Returns true the first time it charts.
export function chartPlanet(world, planet) {
  if (planet.charted) return false;
  planet.charted = true;
  world.chartedCount++;
  logLine(
    world,
    `Charted ${planet.name} — beacon lit. Frontier now ${Math.round(frontierRadius(world))}u.`,
    'beacon',
  );
  return true;
}

// Mine from a docked world. Returns how much He-3 came aboard this tick.
export function mineTick(world, planet, dt) {
  if (planet.remaining <= 0) return 0;
  const amount = Math.min(CONFIG.mineRatePerSec * dt, planet.remaining);
  planet.remaining -= amount;
  planet.mined += amount;
  world.helium += amount;
  if (!planet.charted && planet.mined >= CONFIG.chartMineNeeded) {
    chartPlanet(world, planet);
  }
  return amount;
}

export { TAU };
