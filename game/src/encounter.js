// encounter.js — the beasts in the pass and the choice they force. An
// ordinary encounter is a real tactical decision: fight it and bleed,
// feed it a ration, try to slip past, or wait and hope it wanders off.
import { BEASTS, PLAYER_ATK } from './config.js';

/** The beasts standing in a region, alive. */
export function beastsIn(pass, region) {
  return pass.beasts.filter((b) => b.region === region && b.alive);
}

/** The beast on a tile, if one stands there. */
export function beastAt(pass, region, x, y) {
  return pass.beasts.find((b) => b.region === region && b.alive && b.x === x && b.y === y) ?? null;
}

/** Is a beast next to the player (orthogonally)? Returns it, or null. */
export function adjacentBeast(pass, region, x, y) {
  for (const b of beastsIn(pass, region)) {
    if (Math.abs(b.x - x) + Math.abs(b.y - y) === 1) return b;
  }
  return null;
}

/**
 * The choice an encounter offers. Each option names what it costs:
 * FIGHT spends health, RATION spends a ration, SLIP risks a free bite,
 * WAIT spends a turn and may end the encounter for free.
 */
export function encounterOptions(state) {
  const beast = state.encounter;
  // The Grey Maw is the quest itself: no ration buys it off, no slipping
  // past it. Fight it, or wait and gather yourself.
  if (beast && beast.kind === 'maw') {
    return [
      { key: 'f', label: 'FIGHT', cost: 'Trade blows, 3-5 damage.' },
      { key: 'w', label: 'WAIT', cost: 'Hold still a turn.' },
    ];
  }
  const options = [
    { key: 'f', label: 'FIGHT', cost: 'Trade blows, 3-5 damage.' },
    { key: 's', label: 'SLIP PAST', cost: '3 in 5 it works.' },
    { key: 'w', label: 'WAIT', cost: 'It may wander off.' },
  ];
  if (state.rations > 0) {
    options.splice(1, 0, {
      key: 't', label: 'TOSS A RATION', cost: 'It eats, wanders off.',
    });
  }
  return options;
}

function roll(rand, [min, max]) {
  return min + Math.floor(rand.next() * (max - min + 1));
}

/**
 * Resolve one fight round: the player strikes, then the beast strikes back
 * if it still stands. Returns the log lines.
 */
export function fightRound(state, beast, rand) {
  const lines = [];
  const hit = roll(rand, PLAYER_ATK);
  beast.hp -= hit;
  lines.push(`You strike the ${beast.name} for ${hit}.`);
  if (beast.hp <= 0) {
    beast.alive = false;
    lines.push(`The ${beast.name} falls. The pass is quiet again.`);
    return lines;
  }
  const def = BEASTS[beast.kind];
  const bite = roll(rand, def.atk);
  state.hp -= bite;
  lines.push(`The ${beast.name} bites back for ${bite}.`);
  if (state.hp <= 0) {
    state.hp = 0;
    state.dead = true;
    state.deathCause = `mauled by a ${beast.name} in ${state.regionName()}`;
  }
  return lines;
}

/** Toss a ration: the beast eats, then wanders away from the trail. */
export function tossRation(state, beast, rand) {
  state.rations -= 1;
  beast.alive = false; // it wanders off down the slope, out of the run
  return [
    `You toss a ration. The ${beast.name} eats, then wanders off down the slope.`,
    `Rations left: ${state.rations}.`,
  ];
}

/** Slip past: usually works; when it fails the beast gets a free bite. */
export function slipPast(state, beast, rand) {
  if (rand.next() < 0.6) {
    beast.slipped = true; // it lets you by this once; step away freely
    return [`You slip past the ${beast.name} while it sniffs the wind.`];
  }
  const def = BEASTS[beast.kind];
  const bite = roll(rand, def.atk);
  state.hp -= bite;
  const lines = [`The ${beast.name} catches you mid-step and bites for ${bite}.`];
  if (state.hp <= 0) {
    state.hp = 0;
    state.dead = true;
    state.deathCause = `mauled by a ${beast.name} in ${state.regionName()}`;
  }
  return lines;
}

/**
 * Beast turns: a beast within 6 tiles stalks one step toward the player
 * every other turn; a farther one wanders. A beast never steps onto the
 * player — it waits beside them, and the encounter choice opens instead.
 */
export function beastTurn(pass, region, state, rand) {
  const lines = [];
  for (const b of beastsIn(pass, region)) {
    if (b.slipped) continue;
    const dist = Math.abs(b.x - state.x) + Math.abs(b.y - state.y);
    if (dist <= 1) continue;
    b.wanderTick += 1;
    if (dist <= 6 && b.wanderTick % 2 === 0) {
      // Stalk: one step closer, preferring the axis with the bigger gap.
      const dx = state.x - b.x;
      const dy = state.y - b.y;
      const steps = Math.abs(dx) >= Math.abs(dy)
        ? [{ x: Math.sign(dx), y: 0 }, { x: 0, y: Math.sign(dy) }]
        : [{ x: 0, y: Math.sign(dy) }, { x: Math.sign(dx), y: 0 }];
      for (const s of steps) {
        const nx = b.x + s.x;
        const ny = b.y + s.y;
        if (nx === state.x && ny === state.y) break;
        if (beastAt(pass, region, nx, ny)) continue;
        const tile = pass.regions[region].grid[ny]?.[nx];
        if (tile === '.' || tile === ',' || tile === '"' || tile === '=' || tile === '+' || tile === '<' || tile === '>') {
          b.x = nx;
          b.y = ny;
          break;
        }
      }
    } else if (dist > 6) {
      // Wander: a random step along the trail.
      const s = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rand.next() * 4)];
      const nx = b.x + s[0];
      const ny = b.y + s[1];
      if (nx === state.x && ny === state.y) continue;
      if (beastAt(pass, region, nx, ny)) continue;
      const tile = pass.regions[region].grid[ny]?.[nx];
      if (tile === '.' || tile === ',' || tile === '"' || tile === '=' || tile === '+') {
        b.x = nx;
        b.y = ny;
      }
    }
  }
  return lines;
}
