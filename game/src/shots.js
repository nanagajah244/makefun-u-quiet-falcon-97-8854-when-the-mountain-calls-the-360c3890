// shots.js — the screenshot scenes behind ?shot=start|encounter|return|end.
// Each one plays the real rules forward from a fresh run for a fixed
// purpose, steered by a simple autopilot (breadth-first paths to the next
// goal: gear, then the next gate, then the objective, then home), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. No scene is faked: every tile, beast and choice on screen
// comes from the game's own state.
import { COLS, ROWS, TILE } from './config.js';
import { findPath, nearestOpen } from './world.js';

const MAX_ACTIONS = 4000;

// Two ways to meet a beast. 'fight' trades blows until one falls (the end
// scene). 'survive' spends a ration, slips past, or waits it out (the
// scenes that must reach the Peak alive).
function resolveEncounter(game, style) {
  const state = game.state;
  const beast = state.encounter;
  if (!beast) return;
  if (style === 'fight' || beast.kind === 'maw') {
    game.choose('f');
    return;
  }
  if (state.rations > 0) {
    game.choose('t');
    return;
  }
  if (game.encounterOpen()) game.choose('s');
  if (game.encounterOpen()) game.choose('w');
}

/** One step of the autopilot: resolve an open encounter, or walk one tile. */
function act(game, step, style) {
  const state = game.state;
  if (state.over) return false;
  if (game.encounterOpen()) {
    resolveEncounter(game, style);
    return true;
  }
  if (step) {
    game.move(step.x, step.y);
    return true;
  }
  return false;
}

/** Walk the autopilot along a path of tiles, one move per tile. */
function walkPath(game, path, style, stopOnEncounter) {
  for (const tile of path) {
    const state = game.state;
    if (state.over) return false;
    const dx = Math.sign(tile.x - state.x);
    const dy = Math.sign(tile.y - state.y);
    if (dx === 0 && dy === 0) continue;
    if (!act(game, { x: dx, y: dy }, style)) return false;
    // An encounter opened on the way: stop for the shot, or fight it out
    // and re-path, depending on the scene.
    if (game.encounterOpen()) {
      if (stopOnEncounter) return 'encounter';
      return 'encounter';
    }
  }
  return true;
}

/** Steer the autopilot to a tile in a region, crossing gates as needed. */
function goTo(game, region, x, y, style = 'survive', stopOnEncounter = false) {
  let guard = 0;
  while (guard++ < MAX_ACTIONS) {
    const state = game.state;
    if (state.over) return false;
    if (game.encounterOpen()) {
      if (stopOnEncounter) return 'encounter';
      resolveEncounter(game, style);
      continue;
    }
    if (state.region === region) {
      const path = findPath(state.pass, region, { x: state.x, y: state.y }, { x, y }, state.gear);
      if (path === null) return false;
      const done = walkPath(game, path, style, stopOnEncounter);
      if (done === 'encounter') {
        if (stopOnEncounter) return 'encounter';
        continue;
      }
      return done;
    }
    // Cross one gate toward the target region. Walking onto the gate tile
    // crosses it, so the next loop pass sees the new region.
    const up = state.region < region;
    const gateTile = up ? TILE.gateOut : TILE.gateIn;
    const gate = findGateTile(game.state, gateTile);
    if (gate === null) return false;
    const path = findPath(state.pass, state.region, { x: state.x, y: state.y }, gate, state.gear);
    if (path === null) return false;
    const done = walkPath(game, path, style, stopOnEncounter);
    if (done === 'encounter') {
      if (stopOnEncounter) return 'encounter';
      continue;
    }
    if (done !== true) return false;
  }
  return false;
}

/** Where a gate tile stands in the current region (east gate or west gate). */
function findGateTile(state, tile) {
  const region = state.pass.regions[state.region];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (region.grid[y][x] === tile) return { x, y };
    }
  }
  return null;
}

/** Collect every piece of gear the pass holds, in region order. */
function collectGear(game, style) {
  const state = game.state;
  for (const g of state.pass.gear) {
    if (g.taken) continue;
    if (!goTo(game, g.region, g.x, g.y, style)) return false;
    if (game.state.over) return false;
  }
  return true;
}

/** The first live beast in a region, or null. */
function firstBeast(game, region) {
  const state = game.state;
  return state.pass.beasts.find((b) => b.region === region && b.alive) ?? null;
}

/**
 * Set the game to the named scene (start, encounter, return or end) and
 * draw it. Any other name is start.
 */
export function stageShot(name, game) {
  if (name === 'start') {
    game.draw();
    return;
  }
  if (name === 'encounter') {
    // Walk to the Wind Shelf and face its first beast. The moment any
    // beast faces the player, stop: the choice menu stays open for the
    // frame. If the walk finishes clean, step onto the beast instead.
    const beast = firstBeast(game, 2);
    if (beast) {
      const spot = { x: beast.x, y: beast.y };
      const st = game.state;
      const beside = nearestOpen(st.pass, 2, beast.x - 1, beast.y, st.gear);
      const arrived = goTo(game, 2, beside.x, beside.y, 'survive', true);
      if (arrived === 'encounter' || game.encounterOpen()) {
        game.draw();
        return;
      }
      if (arrived) {
        const now = game.state;
        const dx = Math.sign(spot.x - now.x);
        const dy = Math.sign(spot.y - now.y);
        if (dx !== 0 || dy !== 0) game.move(dx, dy);
      }
    }
    game.draw();
    return;
  }
  if (name === 'return') {
    // Finish the quest, then come back down two regions and stand on the
    // new route, where the collapsed trail shows behind.
    collectGear(game, 'survive');
    const obj = game.state.pass.objective;
    if (goTo(game, 8, obj.x, obj.y, 'survive')) {
      const back = game.state;
      if (!back.over && back.objectiveDone) {
        goTo(game, 6, 30, ROWS - 3, 'survive');
        const st = game.state;
        st.banner = 'THE PASS HAS CHANGED — the old trail has collapsed';
        st.bannerLeft = 999;
      }
    }
    game.draw();
    return;
  }
  if (name === 'end') {
    // Fight every beast the pass offers, saving nothing, until the run ends.
    collectGear(game, 'fight');
    let guard = 0;
    while (guard++ < MAX_ACTIONS) {
      const st = game.state;
      if (st.over) break;
      if (game.encounterOpen()) {
        act(game, null, 'fight');
        continue;
      }
      // Hunt the nearest live beast at or above this region.
      let target = null;
      for (let r = st.region; r <= 7 && target === null; r++) {
        target = firstBeast(game, r);
        if (target) target = { ...target, region: r };
      }
      if (target === null) {
        // No beast left below the Peak: climb on and look for more.
        if (st.region < 7) {
          const gate = findGateTile(st, TILE.gateOut);
          if (gate === null) break;
          if (!goTo(game, st.region, gate.x, gate.y, 'fight')) break;
          continue;
        }
        break;
      }
      // Walk to the beast's tile: stepping on it opens the fight.
      if (!goTo(game, target.region, target.x, target.y, 'fight')) break;
    }
    game.draw();
    return;
  }
  game.draw();
}
