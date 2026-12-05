// config.js — BEACONFALL tuning + the seven worlds of the dying Veyl system.
// One job: every number the game balances on lives here, so a balance pass
// touches this file and nothing else.

// The one rule that defines the game: beyond your lit beacon frontier the
// dark drinks fuel. CHARTED worlds light beacons; beacons are the only
// refuel points; the frontier is the outermost lit beacon + FRONTIER_MARGIN.
export const CONFIG = {
  worldSize: 4200,          // world is worldSize x worldSize, star at centre
  stormDurationSec: 480,    // 8:00 until the solar storm swallows Veyl
  fuelTank: 100,            // one tank, no upgrades, no second tank
  thrustDrainPerSec: 4.2,   // fuel burned per second of full thrust
  lifeSupportDrainPerSec: 0.12, // the ship always sips fuel, even coasting
  darkBurnMultiplier: 3,    // fuel burn beyond the lit frontier
  frontierMargin: 320,      // frontier = outermost lit beacon orbit + this
  shipMaxSpeed: 165,        // units per second
  shipAccel: 210,           // thrust acceleration, units / s^2
  shipDrag: 0.22,           // gentle space drag so drift stays controllable
  scanRange: 560,           // scan answers inside this range of a world
  dockRange: 46,            // dock ring: planet radius + this
  dockMaxSpeed: 26,         // must be this slow (or slower) to dock
  mineRatePerSec: 20,       // Helium-3 mined per second while docked
  chartMineNeeded: 20,      // He-3 mined from a world to chart it (beacon)
  heliumTarget: 500,        // win needs this much Helium-3 aboard
  winChartNeeded: 7,        // ...and all seven worlds charted
  waypointFuelReserve: 8,   // nav estimate warns below this fuel on arrival
};

// The seven worlds. orbit = distance from the star; angleDeg = fixed bearing
// (seeded layout: the same system every run, so screenshots are repeatable).
// Bearings wind outward in a spiral (38°→245°) so each hop of the chain is
// a short arc to the next world — the longest hop is ~1,300u, inside one
// tank with margin, and the chain reads as a route on the map.
// helium = total He-3 the world holds. blurb = what the scan report says.
export const WORLDS = [
  {
    id: 'thrain', name: 'THRAIN', kind: 'rocky', orbit: 470, angleDeg: 38,
    radius: 34, helium: 60, color: '#b0703c', detail: '#7a4a26',
    blurb: 'Cracked iron plains. Old strip-mines still vent warm gas.',
    hazard: null,
  },
  {
    id: 'mirell', name: 'MIRELL', kind: 'ocean', orbit: 720, angleDeg: 70,
    radius: 40, helium: 80, color: '#2e7f9e', detail: '#17495e',
    blurb: 'A world-ocean under thin ice. He-3 bubbles up at the vents.',
    hazard: null,
  },
  {
    id: 'kess', name: 'KESS', kind: 'desert', orbit: 980, angleDeg: 105,
    radius: 36, helium: 100, color: '#c9a13b', detail: '#8a6d1e',
    blurb: 'Dune seas that never settle. Storms scour the night side.',
    hazard: 'dust',
  },
  {
    id: 'voss', name: 'VOSS', kind: 'gas giant', orbit: 1260, angleDeg: 140,
    radius: 58, helium: 140, color: '#a86fb0', detail: '#6d4276',
    blurb: 'Band-circled giant. Skim the cloud tops, mind the shear.',
    hazard: null,
  },
  {
    id: 'haldane', name: 'HALDANE', kind: 'ice', orbit: 1560, angleDeg: 175,
    radius: 38, helium: 120, color: '#9fd8e8', detail: '#5a93a8',
    blurb: 'Glacier world. Shards drift in its ring — fly the gaps.',
    hazard: 'shards',
  },
  {
    id: 'orphe', name: 'ORPHE', kind: 'ringed', orbit: 1900, angleDeg: 210,
    radius: 44, helium: 160, color: '#7fae62', detail: '#4a7038',
    blurb: 'Green ringed world. The rings hide the richest seams.',
    hazard: null,
  },
  {
    id: 'nyx', name: 'NYX', kind: 'dark', orbit: 2280, angleDeg: 245,
    radius: 42, helium: 200, color: '#5a5f8a', detail: '#33365c',
    blurb: 'The far beacon. Almost no starlight reaches here — bring light.',
    hazard: null,
  },
];

// Hazard drifters for HALDANE: tumbling ice shards on fixed slow orbits,
// clustered around HALDANE's bearing (175°) so they guard its ring.
export const SHARDS = [
  { orbit: 1560, angleDeg: 150, radius: 12, speed: 0.010 },
  { orbit: 1560, angleDeg: 175, radius: 10, speed: -0.012 },
  { orbit: 1560, angleDeg: 200, radius: 14, speed: 0.008 },
  { orbit: 1560, angleDeg: 225, radius: 9, speed: -0.009 },
];

// Home: the survey skiff launches from Veyl Station, parked off the star.
export const HOME = { x: 0, y: -190, name: 'VEYL STATION' };

// Palette — deep-space navy, cyan UI, amber Helium-3, red storm.
export const PALETTE = {
  space0: '#04060f', space1: '#0a1230', space2: '#101c44',
  starCore: '#fff3c4', starMid: '#ffb347', starEdge: '#ff5e3a',
  hudPanel: 'rgba(6, 14, 32, 0.82)', hudBorder: '#2a4a7a',
  hudText: '#d7e6ff', hudDim: '#8fa8cc', hudGood: '#5ee6a8',
  hudWarn: '#ffc857', hudBad: '#ff6b6b', hudCyan: '#6fd3ff',
  helium: '#ffc857', beacon: '#5ee6a8', storm: '#ff4d4d',
  shipHull: '#e8f1ff', shipTrim: '#ff9d5c',
};
