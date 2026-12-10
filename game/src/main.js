// main.js — the game itself: one state, one turn at a time. It builds the
// pass from the seed, moves the @, opens encounters, changes the pass on
// the way back, and ends the run when the quest is done or the player dies.
import { COLS, GEAR, PLAYER_HP, REGIONS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { beastAt, beastTurn, encounterOptions, fightRound, slipPast, tossRation } from './encounter.js';
import { bindInput } from './input.js';
import { clueForQuest, openingCall, questForSeed } from './quest.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { isWalkable, buildPass, changePass, tileNeeds } from './world.js';
import { makeRand } from './random.js';

const DEFAULT_SEED = 7317;

function gearName(key) {
  return { rope: 'the ROPE', lantern: 'the LANTERN', cloak: 'the WARM CLOAK' }[key];
}

function needLine(tile) {
  const need = tileNeeds(tile);
  if (need === 'rope') return 'The gorge is too wide — you need the ROPE (Goat Trail).';
  if (need === 'cloak') return 'The ice bites through you — you need the WARM CLOAK (Old Shrine).';
  if (need === 'lantern') return 'It is too dark to go on — you need the LANTERN (Wind Shelf).';
  return 'You cannot go that way.';
}

/** A fresh run on a seed. */
export function newGame(seed) {
  const quest = questForSeed(seed);
  const pass = buildPass(seed, quest);
  const start = pass.regions[0];
  const state = {
    seed,
    quest,
    clue: clueForQuest(quest),
    pass,
    region: 0,
    x: 2,
    y: start.gateY,
    hp: PLAYER_HP,
    maxHp: PLAYER_HP,
    rations: 3,
    gear: new Set(),
    gearDefs: GEAR,
    turns: 0,
    visited: new Set([0]),
    changed: false,
    objectiveDone: false,
    dead: false,
    won: false,
    over: false,
    deathCause: '',
    encounter: null,
    encounterDir: null,
    log: [openingCall(quest), 'Arrows / hjkl to move. ? for help.'],
    banner: null,
    bannerLeft: 0,
    showHelp: false,
    rand: makeRand(`${seed}:play`),
    regionName() {
      return REGIONS[this.region].name;
    },
    gearList() {
      return [...this.gear].map((k) => GEAR[k].name);
    },
  };
  return state;
}

function say(state, line) {
  state.log.push(line);
  if (state.log.length > 6) state.log.shift();
}

/** Pick up whatever lies on the player's tile. */
function takeHere(state) {
  for (const g of state.pass.gear) {
    if (g.region === state.region && !g.taken && g.x === state.x && g.y === state.y) {
      g.taken = true;
      state.gear.add(g.key);
      say(state, `You take ${gearName(g.key)}. ${g.key === 'rope' ? 'The gorge can be crossed now.' : g.key === 'lantern' ? 'The dark can be entered now.' : 'The ice can be crossed now.'}`);
    }
  }
  for (const r of state.pass.rations) {
    if (r.region === state.region && !r.taken && r.x === state.x && r.y === state.y) {
      r.taken = true;
      state.rations += 1;
      say(state, `You find a ration. Rations: ${state.rations}.`);
    }
  }
  const t = state.pass.tablet;
  if (t.region === state.region && t.x === state.x && t.y === state.y) {
    say(state, 'The stone tablet repeats the true clue — it was right all along.');
  }
}

/** Finish the quest's objective when the player reaches it. */
function reachObjective(state) {
  const obj = state.pass.objective;
  if (obj.done || obj.region !== state.region) return;
  if (state.quest.key === 'beast') return; // the Maw must be faced, not stepped on
  if (obj.x === state.x && obj.y === state.y) {
    obj.done = true;
    state.objectiveDone = true;
    state.changed = true;
    say(state, state.quest.doneLine);
    say(state, 'THE PASS HAS CHANGED — the old trail has collapsed; a new way winds down.');
    state.banner = 'THE PASS HAS CHANGED — the old trail has collapsed';
    state.bannerLeft = 6;
    changePass(state.pass, state.visited);
  }
}

/** The quest beast driven out: the run's objective, done in a fight. */
function mawDrivenOut(state, beast) {
  const obj = state.pass.objective;
  obj.done = true;
  state.objectiveDone = true;
  state.changed = true;
  say(state, state.quest.doneLine);
  say(state, 'THE PASS HAS CHANGED — the old trail has collapsed; a new way winds down.');
  state.banner = 'THE PASS HAS CHANGED — the old trail has collapsed';
  state.bannerLeft = 6;
  changePass(state.pass, state.visited);
}

/** One beast turn after the player's turn, then check for a new encounter. */
function afterTurn(state) {
  state.turns += 1;
  if (state.bannerLeft > 0) {
    state.bannerLeft -= 1;
    if (state.bannerLeft === 0) state.banner = null;
  }
  if (state.dead || state.won) return;
  beastTurn(state.pass, state.region, state, state.rand);
  if (state.dead) {
    state.over = true;
    return;
  }
  // A beast that stalked up beside the player opens the choice.
  const near = state.pass.beasts.find(
    (b) => b.region === state.region && b.alive &&
      Math.abs(b.x - state.x) + Math.abs(b.y - state.y) === 1,
  );
  if (near && !near.slipped) {
    state.encounter = near;
    say(state, `A ${near.name} blocks the pass! Choose: fight, ration, slip past, wait.`);
  }
}

function moveToRegion(state, nextRegion, enterX, enterY) {
  state.region = nextRegion;
  state.x = enterX;
  state.y = enterY;
  state.visited.add(nextRegion);
  say(state, `${REGIONS[nextRegion].name} — region ${nextRegion + 1} of 9. ${REGIONS[nextRegion].blurb}`);
  if (state.objectiveDone && nextRegion === 0) {
    state.won = true;
    state.over = true;
    say(state, 'You made it home. The mountain lets you go.');
  }
}

/** The controller the input layer and the shot stager drive. */
export function createGame(canvas, seed) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  let state = newGame(seed);

  const draw = () => render(ctx, state);

  const game = {
    get state() {
      return state;
    },
    encounterOpen() {
      return state.encounter !== null;
    },
    move(dx, dy) {
      if (state.over || state.showHelp) return;
      if (state.encounter) return; // choose first: f / t / s / w
      const nx = state.x + dx;
      const ny = state.y + dy;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;
      const region = state.pass.regions[state.region];
      const tile = region.grid[ny][nx];
      const beast = beastAt(state.pass, state.region, nx, ny);
      if (beast) {
        state.encounter = beast;
        state.encounterDir = { dx, dy };
        say(state, `A ${beast.name} blocks the pass! Choose: fight, ration, slip past, wait.`);
        draw();
        return;
      }
      if (!isWalkable(tile, state.gear)) {
        say(state, needLine(tile));
        draw();
        return;
      }
      state.x = nx;
      state.y = ny;
      if (tile === TILE.gateOut && state.region < REGIONS.length - 1) {
        const next = state.pass.regions[state.region + 1];
        moveToRegion(state, state.region + 1, 1, next.gateY);
      } else if (tile === TILE.gateIn && state.region > 0) {
        const prev = state.pass.regions[state.region - 1];
        moveToRegion(state, state.region - 1, COLS - 2, prev.gateOutY);
      } else {
        takeHere(state);
        reachObjective(state);
      }
      if (!state.over) afterTurn(state);
      if (state.dead) state.over = true;
      draw();
    },
    wait() {
      if (state.over || state.showHelp) return;
      if (state.encounter) {
        game.choose('w');
        return;
      }
      afterTurn(state);
      if (state.dead) state.over = true;
      draw();
    },
    choose(key) {
      const beast = state.encounter;
      if (!beast || state.over) return;
      const options = encounterOptions(state);
      if (!options.some((o) => o.key === key)) {
        say(state, 'That choice is not open here.');
        draw();
        return;
      }
      if (key === 'f') {
        for (const line of fightRound(state, beast, state.rand)) say(state, line);
        if (!beast.alive && beast.kind === 'maw') mawDrivenOut(state, beast);
        if (!beast.alive) state.encounter = null;
      } else if (key === 't') {
        for (const line of tossRation(state, beast, state.rand)) say(state, line);
        state.encounter = null;
      } else if (key === 's') {
        const lines = slipPast(state, beast, state.rand);
        for (const line of lines) say(state, line);
        if (beast.slipped) {
          // Slip through: the beast steps aside, you take its ground.
          const bx = beast.x;
          const by = beast.y;
          let steppedAside = false;
          const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
          for (const [sx, sy] of spots) {
            const tx = bx + sx;
            const ty = by + sy;
            if (tx === state.x && ty === state.y) continue;
            const tile = state.pass.regions[state.region].grid[ty]?.[tx];
            if (tile === TILE.trail || tile === TILE.scree) {
              beast.x = tx;
              beast.y = ty;
              steppedAside = true;
              break;
            }
          }
          if (steppedAside) {
            state.x = bx;
            state.y = by;
          }
          state.encounter = null;
        }
      } else if (key === 'w') {
        if (state.rand.next() < 0.4) {
          beast.alive = false;
          say(state, `The ${beast.name} loses interest and wanders off.`);
          state.encounter = null;
        } else {
          say(state, `You hold still. The ${beast.name} watches you.`);
          state.encounter = null;
        }
      }
      if (!state.over) afterTurn(state);
      if (state.dead) state.over = true;
      draw();
    },
    take() {
      if (state.over) return;
      takeHere(state);
      draw();
    },
    closeEncounter() {
      if (state.encounter) {
        state.encounter = null;
        say(state, 'You step back from the beast — for now.');
        draw();
      }
    },
    toggleHelp() {
      state.showHelp = !state.showHelp;
      draw();
    },
    restart() {
      state = newGame(state.seed);
      draw();
    },
    newSeed() {
      const seed = Math.floor(Math.random() * 100000);
      state = newGame(seed);
      draw();
    },
    draw,
  };
  return game;
}

// ---- boot (browser only; Node can import the creators above to test) ----
if (typeof window !== 'undefined') {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || DEFAULT_SEED;
  const canvas = document.getElementById('game');
  const game = createGame(canvas, seed);
  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, game);
  } else {
    bindInput(game);
    game.draw();
  }
}
