// scan.js — scanning, charting and the discovery log.
// One job: turn "what the ship finds" into log lines and beacon states.
// A scan answers: it reveals a world and points the player at the next one.

import { CONFIG } from './config.js';
import { logLine, nearestPlanet, nextTarget, chartPlanet } from './world.js';

// Scan pulse: reveals the nearest unscanned world inside scan range.
// Returns the planet scanned, or null when nothing answers.
export function scanPulse(world, ship) {
  const { planet, edgeDist } = nearestPlanet(world, ship.x, ship.y);
  if (!planet || edgeDist > CONFIG.scanRange) return null;
  if (planet.scanned) return { planet, again: true };
  planet.scanned = true;
  const hazard = planet.hazard
    ? ` Hazard: ${planet.hazard === 'dust' ? 'dust storms' : 'drifting ice shards'}.`
    : '';
  logLine(
    world,
    `Scan: ${planet.name} — ${planet.kind}, He-3 ${planet.remaining}. ${planet.blurb}${hazard}`,
    'scan',
  );
  const next = nextTarget(world);
  if (next && next.id !== planet.id) {
    logLine(world, `Nav: next uncharted world is ${next.name}, ${Math.round(Math.hypot(next.x - ship.x, next.y - ship.y))}u out.`, 'nav');
  }
  return { planet, again: false };
}

// Docked mining tick: pulls He-3 aboard and charts the world once enough
// has been mined. Returns a short status string for the HUD.
export function dockTick(world, ship, dt) {
  const docked = ship.docked;
  if (!docked || docked.id === 'home') return null;
  if (docked.remaining <= 0) {
    if (!docked.charted) chartPlanet(world, docked);
    return 'SEAM DRY';
  }
  // Mining happens in world.js (mineTick); here we only report.
  return `MINING ${docked.name} +${(CONFIG.mineRatePerSec * dt).toFixed(1)} He-3`;
}

// Storm warnings at fixed thresholds, logged once each.
const WARNED = new Set();
export function stormWarnings(world) {
  const left = Math.ceil(world.stormT);
  const marks = [300, 180, 120, 60, 30];
  for (const m of marks) {
    if (left <= m && !WARNED.has(m)) {
      WARNED.add(m);
      const mm = Math.floor(m / 60);
      const ss = String(m % 60).padStart(2, '0');
      logLine(world, `STORM WARNING — solar storm reaches Veyl in ${mm}:${ss}. Finish the chain.`, 'storm');
    }
  }
}

export function resetScanState() {
  WARNED.clear();
}
