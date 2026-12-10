// world.js — the seeded mountain pass: nine connected regions, each a map
// of ASCII tiles, with its gates, hazards, gear, beasts and the quest's
// objective. Also the pass changing on the way back.
import { BEASTS, COLS, GEAR, REGIONS, ROWS, TILE } from './config.js';
import { makeRand } from './random.js';

// What a tile blocks, and what gear opens it.
export function tileNeeds(tile) {
  if (tile === TILE.gorge) return 'rope';
  if (tile === TILE.ice) return 'cloak';
  if (tile === TILE.dark) return 'lantern';
  return null;
}

export function isOpenTile(tile) {
  return (
    tile === TILE.trail || tile === TILE.scree || tile === TILE.stream ||
    tile === TILE.bridge || tile === TILE.newRoute ||
    tile === TILE.gateIn || tile === TILE.gateOut
  );
}

export function isWalkable(tile, gear) {
  if (isOpenTile(tile)) return true;
  const need = tileNeeds(tile);
  if (need !== null) return gear.has(need);
  return false;
}

/** One region's map: a grid of tiles plus the things standing on it. */
function buildRegion(index, rand) {
  const grid = [];
  for (let y = 0; y < ROWS; y++) {
    grid.push(new Array(COLS).fill(TILE.rock));
  }
  // Carve rooms and join them with corridors, so every region reads as a
  // trail through the rock rather than an open field.
  const rooms = [];
  const roomCount = 5 + rand.int(0, 1);
  for (let i = 0; i < roomCount; i++) {
    const w = rand.int(8, 16);
    const h = rand.int(5, 9);
    const x = rand.int(2, COLS - w - 3);
    const y = rand.int(2, ROWS - h - 3);
    rooms.push({ x, y, w, h });
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) grid[yy][xx] = TILE.trail;
    }
  }
  // Scatter pines, scree and crags inside the rooms. Corridors are carved
  // after this, so a pine can never land on the one tile that joins two
  // rooms and cut the region in half.
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (grid[y][x] !== TILE.trail) continue;
      const r = rand.next();
      if (r < 0.05) grid[y][x] = TILE.pine;
      else if (r < 0.11) grid[y][x] = TILE.scree;
      else if (r < 0.13) grid[y][x] = TILE.crag;
    }
  }
  // Corridors: join the rooms in order, then hang a west gate and an east gate.
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    const ax = a.x + Math.floor(a.w / 2);
    const ay = a.y + Math.floor(a.h / 2);
    const bx = b.x + Math.floor(b.w / 2);
    const by = b.y + Math.floor(b.h / 2);
    let x = ax;
    let y = ay;
    while (x !== bx) {
      grid[y][x] = TILE.trail;
      x += bx > x ? 1 : -1;
    }
    while (y !== by) {
      grid[y][x] = TILE.trail;
      y += by > y ? 1 : -1;
    }
    grid[by][bx] = TILE.trail;
  }
  // Gates on the west and east walls, joined to the nearest room.
  const gateY = rooms[0].y + Math.floor(rooms[0].h / 2);
  const last = rooms[rooms.length - 1];
  const gateOutY = last.y + Math.floor(last.h / 2);
  for (let x = 0; x <= rooms[0].x; x++) grid[gateY][x] = TILE.trail;
  for (let x = last.x + last.w - 1; x < COLS; x++) grid[gateOutY][x] = TILE.trail;
  grid[gateY][0] = index === 0 ? TILE.trail : TILE.gateIn;
  grid[gateOutY][COLS - 1] = index === REGIONS.length - 1 ? TILE.trail : TILE.gateOut;

  // Region hazards: each region has its own danger on the trail.
  if (index === 1) {
    // Goat Trail: a shallow ford across the middle.
    for (let y = 0; y < ROWS; y++) {
      if (grid[y][28] === TILE.trail) grid[y][28] = TILE.stream;
    }
  }
  if (index === 4) {
    // Ice Fall: a band of ice sheets across the middle rooms.
    for (let y = 8; y < ROWS - 8; y++) {
      for (let x = 24; x < 32; x++) {
        if (grid[y][x] === TILE.trail) grid[y][x] = TILE.ice;
      }
    }
  }
  if (index === 5) {
    // The Hollow: a dark pocket in the middle rooms.
    for (let y = 10; y < ROWS - 10; y++) {
      for (let x = 22; x < 34; x++) {
        if (grid[y][x] === TILE.trail || grid[y][x] === TILE.scree) grid[y][x] = TILE.dark;
      }
    }
  }
  if (index === 6) {
    // Rope Bridge: a gorge band across the middle rooms.
    for (let y = 6; y < ROWS - 6; y++) {
      for (let x = 26; x < 30; x++) {
        if (grid[y][x] === TILE.trail) grid[y][x] = TILE.gorge;
      }
    }
  }
  return { grid, rooms, gateY, gateOutY };
}

/** A random open tile in a region (trail or scree), not on a gate. */
function openSpot(region, rand) {
  for (let tries = 0; tries < 400; tries++) {
    const x = rand.int(2, COLS - 3);
    const y = rand.int(2, ROWS - 3);
    const t = region.grid[y][x];
    if (t === TILE.trail || t === TILE.scree) return { x, y };
  }
  return { x: 2, y: 2 };
}

/** The whole pass: nine regions, gear, beasts, tablet and objective. */
export function buildPass(seed, quest) {
  const rand = makeRand(seed);
  const regions = [];
  for (let i = 0; i < REGIONS.length; i++) regions.push(buildRegion(i, rand));

  // Gear: one piece per early region, on the trail where it can be found.
  const gear = [];
  for (const def of Object.values(GEAR)) {
    const spot = openSpot(regions[def.foundIn], rand);
    gear.push({ ...def, region: def.foundIn, x: spot.x, y: spot.y, taken: false });
  }
  // A few rations scattered through the pass.
  const rations = [];
  for (let i = 0; i < 5; i++) {
    const region = rand.int(1, 7);
    const spot = openSpot(regions[region], rand);
    rations.push({ region, x: spot.x, y: spot.y, taken: false });
  }
  // The stone tablet in the Old Shrine (region 4) repeats the true clue.
  const tabletSpot = openSpot(regions[3], rand);
  const tablet = { region: 3, x: tabletSpot.x, y: tabletSpot.y };

  // Beasts: one or two per region from the Wind Shelf up, on the trail.
  const beasts = [];
  for (let region = 2; region <= 7; region++) {
    const count = region === 7 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const spot = openSpot(regions[region], rand);
      const kind = region >= 6 && rand.chance(0.5) ? 'bear' : rand.pick(['wolf', 'wolf', 'leopard']);
      const def = BEASTS[kind];
      beasts.push({
        kind, region, x: spot.x, y: spot.y,
        hp: def.hp, maxHp: def.hp, name: def.name, char: def.char,
        colour: def.colour, alive: true, wanderTick: 0,
      });
    }
  }
  // The quest's objective waits in the Peak (region 9).
  const objSpot = openSpot(regions[8], rand);
  const objective = {
    region: 8, x: objSpot.x, y: objSpot.y,
    char: quest.objectiveChar, name: quest.objective, done: false,
  };
  // The Grey Maw dens at the Peak when the quest is to drive it out.
  if (quest.key === 'beast') {
    const mawSpot = openSpot(regions[8], rand);
    const def = BEASTS.maw;
    beasts.push({
      kind: 'maw', region: 8, x: mawSpot.x, y: mawSpot.y,
      hp: def.hp, maxHp: def.hp, name: def.name, char: def.char,
      colour: def.colour, alive: true, wanderTick: 0,
    });
    objective.x = mawSpot.x;
    objective.y = mawSpot.y;
  }

  return { regions, gear, rations, tablet, beasts, objective };
}

/**
 * The pass changes once the objective is done: in every visited region the
 * old trail collapses (rockfall blocks the gate corridor) and a fresh side
 * route is cut along the bottom. The way back is never the way up.
 */
export function changePass(pass, visited) {
  for (const index of visited) {
    if (index >= REGIONS.length - 1) continue;
    const region = pass.regions[index];
    // Collapse: rockfall across the corridor that led to the east gate.
    const y = region.gateOutY;
    for (let x = COLS - 12; x < COLS - 1; x++) {
      if (region.grid[y][x] === TILE.trail) region.grid[y][x] = TILE.rockfall;
      if (region.grid[y - 1] && region.grid[y - 1][x] === TILE.trail && x > COLS - 8) {
        region.grid[y - 1][x] = TILE.rockfall;
      }
    }
    // New route: a fresh-cut path along the bottom row to a new west gap.
    const ny = ROWS - 3;
    for (let x = 1; x < COLS - 1; x++) {
      const t = region.grid[ny][x];
      if (t === TILE.rock || t === TILE.trail || t === TILE.rockfall) {
        region.grid[ny][x] = TILE.newRoute;
      }
    }
    region.grid[ny][0] = TILE.gateIn;
    region.grid[ny][COLS - 1] = TILE.gateOut;
    // Join the east gate down to the new route, so a traveller arriving
    // from above can reach it instead of standing walled in by the fall.
    for (let yy = y + 1; yy < ny; yy++) {
      if (region.grid[yy][COLS - 1] === TILE.rock) region.grid[yy][COLS - 1] = TILE.newRoute;
      if (region.grid[yy][COLS - 2] === TILE.rock) region.grid[yy][COLS - 2] = TILE.newRoute;
    }
    // Join the new route back up to the old west gate, so the way down
    // stays open: the changed pass is different, never a dead end.
    const westY = region.gateY;
    for (let yy = ny - 1; yy > westY; yy--) {
      if (region.grid[yy][1] === TILE.rock) region.grid[yy][1] = TILE.newRoute;
    }
  }
}

/** Breadth-first path through walkable tiles; returns steps or null. */
export function findPath(pass, regionIndex, from, to, gear) {
  const region = pass.regions[regionIndex];
  const key = (x, y) => `${x},${y}`;
  const seen = new Set([key(from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y, path: [] }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) return cur.path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;
      if (seen.has(key(x, y))) continue;
      const tile = region.grid[y][x];
      if (!isWalkable(tile, gear)) continue;
      seen.add(key(x, y));
      queue.push({ x, y, path: [...cur.path, { x, y }] });
    }
  }
  return null;
}

/** The nearest walkable tile to a point (for standing beside a beast). */
export function nearestOpen(pass, regionIndex, x, y, gear) {
  const region = pass.regions[regionIndex];
  for (let r = 0; r < 8; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        if (isWalkable(region.grid[ny][nx], gear)) return { x: nx, y: ny };
      }
    }
  }
  return { x, y };
}
