// render.js — draw the Veyl system on canvas: starfield, star, worlds,
// beacons, the skiff, the storm. One job: paint one frame from game state.

import { CONFIG, PALETTE } from './config.js';
import { frontierRadius, stormRadius, inDark } from './world.js';

// Deterministic starfield: seeded so the sky never shimmers between shots.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = [];
{
  const rnd = mulberry32(20261204);
  for (let i = 0; i < 340; i++) {
    STARS.push({
      x: (rnd() - 0.5) * CONFIG.worldSize,
      y: (rnd() - 0.5) * CONFIG.worldSize,
      r: 0.6 + rnd() * 1.7,
      a: 0.25 + rnd() * 0.65,
      tw: rnd() * Math.PI * 2,
    });
  }
}

const NEBULAE = [
  { x: -900, y: -700, r: 620, c: 'rgba(64, 48, 140, 0.20)' },
  { x: 1100, y: 600, r: 700, c: 'rgba(20, 90, 110, 0.20)' },
  { x: 400, y: -1200, r: 520, c: 'rgba(140, 50, 70, 0.14)' },
  { x: -1400, y: 900, r: 560, c: 'rgba(40, 70, 150, 0.16)' },
];

export function makeCamera(viewW, viewH) {
  // viewW/viewH MUST be set here: on the title screen update() returns
  // early (phase !== 'playing') before stepCamera() runs, so a camera
  // created without them leaves drawWorld with undefined dims and the
  // first rAF frame throws (createRadialGradient(NaN)) — killing the loop.
  return {
    x: 0, y: 0, zoom: 1,
    viewW: viewW ?? window.innerWidth,
    viewH: viewH ?? window.innerHeight,
  };
}

// Camera eases toward the ship and zooms out slightly at speed, so fast
// flight still reads — the drift stays visible (criterion 3).
export function stepCamera(cam, ship, viewW, viewH, dt) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const targetZoom = speed > 90 ? 0.82 : 1;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2);
  const k = Math.min(1, dt * 4);
  cam.x += (ship.x - cam.x) * k;
  cam.y += (ship.y - cam.y) * k;
  cam.viewW = viewW;
  cam.viewH = viewH;
}

export function drawWorld(ctx, world, ship, cam, time) {
  const W = cam.viewW;
  const H = cam.viewH;
  // Space backdrop.
  const bg = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, Math.max(W, H) * 0.75);
  bg.addColorStop(0, PALETTE.space2);
  bg.addColorStop(0.55, PALETTE.space1);
  bg.addColorStop(1, PALETTE.space0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  // Nebulae (parallax 0.5: they sit behind the world).
  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars, twinkling slowly.
  for (const s of STARS) {
    const a = s.a * (0.75 + 0.25 * Math.sin(time * 0.9 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawFrontier(ctx, world, cam, time);
  drawOrbits(ctx, world);
  drawStar(ctx, time);
  drawHome(ctx, world, time);
  for (const p of world.planets) {
    // Labels draw only when they sit fully on screen AND clear of the HUD
    // panels — a label struck through by a panel reads as a defect.
    const sx = W / 2 + (p.x - cam.x) * cam.zoom;
    const sy = H / 2 + (p.y - cam.y) * cam.zoom;
    const labelBox = { x: sx - 110, y: sy - p.radius - 52, w: 220, h: 52 };
    const panels = [
      { x: 0, y: 0, w: W, h: 44 }, // top bar
      { x: 14, y: 60, w: 248, h: 200 }, // ship status
      { x: W - 314, y: 60, w: 300, h: 238 }, // discovery log
      { x: W - 248, y: H - 212, w: 234, h: 198 }, // minimap
      { x: 14, y: H - 116, w: 336, h: 102 }, // nav hint
    ];
    const hitsPanel = panels.some(
      (q) =>
        labelBox.x < q.x + q.w &&
        labelBox.x + labelBox.w > q.x &&
        labelBox.y < q.y + q.h &&
        labelBox.y + labelBox.h > q.y,
    );
    const labelOk =
      sx > 110 && sx < W - 110 && sy - p.radius - 52 > 48 && sy + p.radius < H - 8 && !hitsPanel;
    drawPlanet(ctx, p, time, labelOk);
  }
  drawShards(ctx, world, time);
  drawWaypoint(ctx, world, ship);
  drawShip(ctx, ship, time);

  // Storm front: a closing red ring + edge vignette as it nears.
  drawStorm(ctx, world, cam, time);
  ctx.restore();
}

function drawFrontier(ctx, world, cam, time) {
  const r = frontierRadius(world);
  ctx.save();
  ctx.setLineDash([14, 18]);
  ctx.lineDashOffset = -time * 12;
  ctx.strokeStyle = 'rgba(94, 230, 168, 0.30)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // "The dark" beyond the frontier: faint red haze.
  ctx.strokeStyle = 'rgba(255, 77, 77, 0.10)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(0, 0, r + 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Frontier label, riding the top of the ring — only when it sits inside
  // the viewport with room to read (never clipped by the top bar).
  const sx = cam.viewW / 2 + (0 - cam.x) * cam.zoom;
  const sy = cam.viewH / 2 + (-r - 10 - cam.y) * cam.zoom;
  if (sy > 64 && sy < cam.viewH - 20 && sx > 200 && sx < cam.viewW - 200) {
    ctx.save();
    ctx.fillStyle = 'rgba(94, 230, 168, 0.75)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`LIT FRONTIER ${Math.round(r)}u — beyond it the dark drinks fuel x3`, sx, sy);
    ctx.restore();
  }
}

function drawOrbits(ctx, world) {
  ctx.save();
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.14)';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, time) {
  // Veyl, the dying star: a dimming core with a slow corona pulse.
  const pulse = 0.85 + 0.15 * Math.sin(time * 0.7);
  const R = 92 * pulse;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.6);
  g.addColorStop(0, PALETTE.starCore);
  g.addColorStop(0.25, PALETTE.starMid);
  g.addColorStop(0.6, 'rgba(255, 94, 58, 0.35)');
  g.addColorStop(1, 'rgba(255, 94, 58, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.starCore;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.starMid;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d7e6ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYL — DYING STAR', 0, -R - 18);
}

function drawHome(ctx, world, time) {
  const h = world.home;
  ctx.save();
  ctx.translate(h.x, h.y);
  // Station: small ring + spokes, blinking dock light.
  ctx.strokeStyle = '#8fa8cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 12);
  ctx.stroke();
  const blink = (Math.sin(time * 3) + 1) / 2;
  ctx.fillStyle = `rgba(94, 230, 168, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d7e6ff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYL STATION', 0, -34);
  ctx.restore();
}

function drawPlanet(ctx, p, time, labelOk = true) {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Beacon: a lit world wears a green ring + a light pillar.
  if (p.charted) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 2 + p.orbit);
    ctx.strokeStyle = `rgba(94, 230, 168, ${0.55 + 0.35 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    const beam = ctx.createLinearGradient(0, -p.radius - 90, 0, -p.radius);
    beam.addColorStop(0, 'rgba(94, 230, 168, 0)');
    beam.addColorStop(1, `rgba(94, 230, 168, ${0.35 + 0.25 * pulse})`);
    ctx.fillStyle = beam;
    ctx.fillRect(-4, -p.radius - 90, 8, 90);
  } else if (p.scanned) {
    // Scanned but uncharted: a dashed amber ring — known, not yet lit.
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Body: radial shade + surface patches + a terminator shadow.
  const g = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.4, p.radius * 0.1, 0, 0, p.radius);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.detail);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface detail: two darker patches + one light patch, fixed per world.
  ctx.fillStyle = p.detail;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(-p.radius * 0.35, p.radius * 0.2, p.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.radius * 0.4, -p.radius * 0.3, p.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.radius * 0.15, p.radius * 0.45, p.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (p.kind === 'ringed') {
    ctx.strokeStyle = 'rgba(220, 235, 200, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.kind === 'gas giant') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, i * p.radius * 0.32, p.radius * 0.98, p.radius * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Label + He-3 readout above the world (skipped when off-screen).
  if (labelOk) {
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, 0, -p.radius - 24);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = p.charted ? '#5ee6a8' : p.scanned ? '#ffc857' : '#8fa8cc';
    const status = p.charted ? 'BEACON LIT' : p.scanned ? `He-3 ${Math.round(p.remaining)} — dock to chart` : 'UNSCANNED — press E in range';
    ctx.fillText(status, 0, -p.radius - 40);
  }
  ctx.restore();
}

function drawShards(ctx, world, time) {
  ctx.save();
  ctx.fillStyle = '#cfe8f2';
  for (const s of world.shards) {
    const a = s.angle + s.speed * time;
    const x = Math.cos(a) * s.orbit;
    const y = Math.sin(a) * s.orbit;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a * 2);
    ctx.beginPath();
    ctx.moveTo(-s.radius, 0);
    ctx.lineTo(0, -s.radius * 0.7);
    ctx.lineTo(s.radius, 0);
    ctx.lineTo(0, s.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWaypoint(ctx, world, ship) {
  if (!world.waypoint) return;
  const wp = world.waypoint;
  const dist = Math.hypot(wp.x - ship.x, wp.y - ship.y);
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(111, 211, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(wp.x, wp.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#6fd3ff';
  ctx.beginPath();
  ctx.arc(wp.x, wp.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(wp.x - 16, wp.y);
  ctx.lineTo(wp.x + 16, wp.y);
  ctx.moveTo(wp.x, wp.y - 16);
  ctx.lineTo(wp.x, wp.y + 16);
  ctx.stroke();
  ctx.fillStyle = '#6fd3ff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(dist)}u`, wp.x + 18, wp.y - 12);
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  // Exhaust trail first (under the hull).
  for (const p of ship.trail) {
    ctx.globalAlpha = Math.max(0, p.life / 0.45) * 0.8;
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5 * (p.life / 0.45) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // The skiff silhouette: a long dart with swept wings — one shape, readable
  // at any zoom (criterion 4: a ship silhouette you know).
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipTrim;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(2, -4);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();
  // Cockpit glint.
  ctx.fillStyle = '#6fd3ff';
  ctx.beginPath();
  ctx.arc(6, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Thrust flame, flickering while burning.
  if (ship.thrusting) {
    const f = 12 + Math.random() * 10;
    const g = ctx.createLinearGradient(-12, 0, -12 - f, 0);
    g.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
    g.addColorStop(1, 'rgba(255, 94, 58, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(-12 - f, 0);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Docked ring: the ship sits in the planet's dock cradle.
  if (ship.docked) {
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 230, 168, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStorm(ctx, world, cam, time) {
  const r = stormRadius(world);
  if (r <= 0) return;
  const cx = cam.x;
  const cy = cam.y;
  ctx.save();
  // The front itself: a thick red ring closing on the system.
  ctx.strokeStyle = 'rgba(255, 77, 77, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.35)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Label riding the ring — only when it sits inside the viewport with
  // room to read (never half-cut at an edge).
  const a = Math.PI * 0.75 + Math.sin(time * 0.3) * 0.1;
  const lx = Math.cos(a) * r;
  const ly = Math.sin(a) * r;
  const lsx = cam.viewW / 2 + (lx - cam.x) * cam.zoom;
  const lsy = cam.viewH / 2 + (ly - cam.y) * cam.zoom;
  if (lsx > 110 && lsx < cam.viewW - 110 && lsy > 64 && lsy < cam.viewH - 40) {
    ctx.fillStyle = '#ffb3b3';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR STORM FRONT', lx, ly);
  }
  ctx.restore();
  void cx; void cy;
}
