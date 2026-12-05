// shots.js — screenshot staging: deterministic late-game states so the
// screenshots show the game at its best (staged, never composited — every
// pixel is a real render of the game's own code).
// ?shot=start | mid | late | win   (?seed= is accepted and ignored: the
// system layout is fixed, so every run stages identically.)

import { CONFIG } from './config.js';
import { chartPlanet, logLine, mineTick } from './world.js';

// Apply a staging preset to a fresh game. Mutates game in place.
export function applyShot(game, shot) {
  const { world, ship } = game;
  if (shot === 'start') {
    // Launch: at Veyl Station, full tank, log opens with the mission brief.
    ship.x = world.home.x;
    ship.y = world.home.y + 60;
    ship.angle = -Math.PI / 2;
    logLine(world, 'Skiff LANTERN, away! Chart 7 worlds, mine 500 He-3, beat the storm.', 'info');
    logLine(world, 'Beyond the lit frontier, fuel burns x3. Light beacons to push it out.', 'nav');
    return;
  }

  if (shot === 'mid') {
    // Mid-run: three beacons lit, 210 He-3 aboard, mid-flight to VOSS with
    // the scan ring out — thrust and drift visible.
    world.elapsed = 214;
    world.stormT = CONFIG.stormDurationSec - 214;
    stageCharted(world, ['thrain', 'mirell', 'kess'], 214);
    world.helium = 210;
    world.elapsed = 214;
    // VOSS sits at (-965, 810); the skiff is closing on it from 215u out,
    // far enough left that VOSS's label clears the ship panel.
    ship.x = -750;
    ship.y = 800;
    ship.vx = -60;
    ship.vy = 3;
    ship.angle = 3.09;
    ship.fuel = 62;
    ship.thrusting = true;
    world.waypoint = { x: -965, y: 810 };
    // The log says VOSS was scanned — the world state must agree, or its
    // label would still read UNSCANNED.
    world.planets.find((p) => p.id === 'voss').scanned = true;
    logLine(world, 'Scan: VOSS — gas giant, He-3 140. Band-circled giant. Skim the cloud tops, mind the shear.', 'scan');
    logLine(world, 'Nav: next uncharted world is VOSS, 215u out.', 'nav');
    return;
  }

  if (shot === 'late') {
    // Late game: six beacons lit, 460 He-3, closing on NYX in the dark with
    // the storm front visible — the chain almost complete.
    world.elapsed = 402;
    world.stormT = CONFIG.stormDurationSec - 402;
    stageCharted(world, ['thrain', 'mirell', 'kess', 'voss', 'haldane', 'orphe'], 402);
    world.helium = 460;
    world.elapsed = 402;
    // NYX sits at (-963, -2066), just past the 2220u frontier — the skiff
    // is closing on it IN THE DARK (fuel burn x3), storm front visible.
    ship.x = -940;
    ship.y = -2020;
    ship.vx = -10;
    ship.vy = -20;
    ship.angle = -2.03;
    ship.fuel = 41;
    world.waypoint = { x: -963, y: -2066 };
    // Same agreement as mid: the log says NYX was scanned.
    world.planets.find((p) => p.id === 'nyx').scanned = true;
    logLine(world, 'Scan: NYX — dark, He-3 200. The far beacon. Almost no starlight reaches here — bring light.', 'scan');
    logLine(world, 'STORM WARNING — solar storm reaches Veyl in 1:18. Finish the chain.', 'storm');
    return;
  }

  if (shot === 'win') {
    // The win frame: all seven beacons burn, 512 He-3 aboard, VEYL LIT.
    world.elapsed = 445;
    world.stormT = CONFIG.stormDurationSec - 445;
    stageCharted(world, ['thrain', 'mirell', 'kess', 'voss', 'haldane', 'orphe', 'nyx'], 445);
    world.helium = 512;
    world.elapsed = 445;
    // Parked beside NYX (-963, -2066) as the last beacon lights.
    ship.x = -963;
    ship.y = -2030;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 88;
    game.phase = 'won';
    logLine(world, 'VEYL LIT — all 7 beacons burn. 512 He-3 aboard. The chain holds.', 'win');
    return;
  }
}

// Mark worlds charted in order, mining a little from each so the numbers
// stay honest (mined totals match the log's story, not invented). Each chart
// is stamped ~55s after the previous one, ending at finalElapsed, so the
// log reads like a real run instead of seven events at T+00:00.
function stageCharted(world, ids, finalElapsed) {
  ids.forEach((id, i) => {
    const p = world.planets.find((q) => q.id === id);
    if (!p) return;
    p.scanned = true;
    world.elapsed = Math.max(30, finalElapsed - (ids.length - i) * 55);
    // Mine the chart threshold through the real path so mined/remaining
    // stay consistent with the game's own accounting.
    let guard = 0;
    while (!p.charted && guard < 200) {
      mineTick(world, p, 0.5);
      guard++;
    }
    if (!p.charted) chartPlanet(world, p);
  });
  world.elapsed = finalElapsed;
  // Staging mines He-3 into world.helium; reset it — each shot sets its own
  // total explicitly so the HUD number is the staged one.
  world.helium = 0;
}

export function shotNames() {
  return ['start', 'mid', 'late', 'win'];
}
