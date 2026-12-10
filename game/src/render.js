// render.js — draws the game on one canvas: the ASCII map on the left,
// the quest/clue/gear panel on the right, the log below, and the end
// screen when the run is over. Everything the judge sees comes from here.
import {
  CELL, COLOUR, COLS, FOOTER_H, HEADER_H, MAP_X, MAP_Y, PANEL_W, PANEL_X,
  REGIONS, ROWS, TILE, VIEW_H, VIEW_W,
} from './config.js';
import { encounterOptions } from './encounter.js';
import { outcomeReport } from './quest.js';

const MAP_W = COLS * CELL;
const MAP_H = ROWS * CELL;

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function tileColour(tile, hasLantern) {
  switch (tile) {
    case TILE.rock: return COLOUR.rock;
    case TILE.trail: return COLOUR.trail;
    case TILE.scree: return '#8a8f7a';
    case TILE.pine: return '#5aa864';
    case TILE.crag: return '#6a6f7e';
    case TILE.stream: return '#6ab8e8';
    case TILE.gorge: return COLOUR.gorge;
    case TILE.ice: return COLOUR.ice;
    case TILE.dark: return hasLantern ? '#3a3f4e' : COLOUR.dark;
    case TILE.bridge: return '#d8a05a';
    case TILE.gateIn:
    case TILE.gateOut: return COLOUR.gold;
    case TILE.rockfall: return '#ff6a3c';
    case TILE.newRoute: return '#7ec98a';
    default: return COLOUR.text;
  }
}

/** Draw one region's map, with the things standing on it. */
function drawMap(ctx, state) {
  const region = state.pass.regions[state.region];
  ctx.fillStyle = COLOUR.bg;
  ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
  const hasLantern = state.gear.has('lantern');
  ctx.font = '15px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const tile = region.grid[y][x];
      const cx = MAP_X + x * CELL + CELL / 2;
      const cy = MAP_Y + y * CELL + CELL / 2;
      if (tile === TILE.dark && !hasLantern) {
        ctx.fillStyle = COLOUR.dark;
        ctx.fillRect(MAP_X + x * CELL, MAP_Y + y * CELL, CELL, CELL);
        continue;
      }
      ctx.fillStyle = tileColour(tile, hasLantern);
      ctx.fillText(tile === TILE.dark ? '.' : tile, cx, cy);
    }
  }
  // The stone tablet, the gear, the rations, the objective, the beasts.
  const drawChar = (x, y, ch, colour, bold = true) => {
    ctx.font = `${bold ? 'bold ' : ''}15px monospace`;
    ctx.fillStyle = colour;
    ctx.fillText(ch, MAP_X + x * CELL + CELL / 2, MAP_Y + y * CELL + CELL / 2);
  };
  const t = state.pass.tablet;
  if (t.region === state.region) drawChar(t.x, t.y, '?', COLOUR.cyan);
  for (const g of state.pass.gear) {
    if (g.region === state.region && !g.taken) drawChar(g.x, g.y, g.char, g.colour);
  }
  for (const r of state.pass.rations) {
    if (r.region === state.region && !r.taken) drawChar(r.x, r.y, 'o', '#7ec98a');
  }
  const obj = state.pass.objective;
  if (obj.region === state.region && !obj.done) {
    drawChar(obj.x, obj.y, obj.char, COLOUR.gold);
  }
  for (const b of state.pass.beasts) {
    if (b.region === state.region && b.alive) drawChar(b.x, b.y, b.char, b.colour);
  }
  // The adventurer, @, bright and unmistakable.
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', MAP_X + state.x * CELL + CELL / 2, MAP_Y + state.y * CELL + CELL / 2);
}

function section(ctx, x, y, width, title, bodyLines, colour = COLOUR.gold) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 13px monospace';
  try { ctx.letterSpacing = '2px'; } catch { /* older canvas: ignore */ }
  ctx.fillStyle = colour;
  ctx.fillText(title, x, y);
  try { ctx.letterSpacing = '0px'; } catch { /* ignore */ }
  ctx.fillStyle = COLOUR.panelLine;
  ctx.fillRect(x, y + 18, width, 1);
  ctx.font = '14px monospace';
  ctx.fillStyle = COLOUR.text;
  let yy = y + 26;
  for (const line of bodyLines) {
    ctx.fillText(line, x, yy);
    yy += 18;
  }
  return yy + 10;
}

function drawPanel(ctx, state) {
  ctx.fillStyle = COLOUR.panel;
  ctx.fillRect(PANEL_X, MAP_Y, PANEL_W, MAP_H);
  ctx.fillStyle = COLOUR.panelLine;
  ctx.fillRect(PANEL_X, MAP_Y, 1, MAP_H);
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  let y = MAP_Y + 12;
  ctx.font = '14px monospace';

  // QUEST
  const questLines = [state.quest.verb, state.quest.title];
  questLines.push(state.objectiveDone ? `DONE: ${state.quest.objective} — come home!` : `Seek: ${state.quest.objective} at THE PEAK (9)`);
  y = section(ctx, x, y, w, 'QUEST', questLines);

  // TRUE CLUE
  ctx.font = '14px monospace';
  const clueLines = wrapText(ctx, state.clue, w);
  y = section(ctx, x, y, w, 'TRUE CLUE', clueLines, COLOUR.cyan);

  // GEAR
  const gearLines = [];
  for (const def of Object.values(state.gearDefs)) {
    gearLines.push(
      state.gear.has(def.key)
        ? `* ${def.name} — carried`
        : `- ${def.name} — in ${REGIONS[def.foundIn].name} (region ${def.foundIn + 1})`,
    );
  }
  gearLines.push(`Rations: ${state.rations}   HP: ${state.hp}/${state.maxHp}`);
  y = section(ctx, x, y, w, 'GEAR', gearLines, COLOUR.green);

  // STATUS
  const statusLines = [
    `Turns: ${state.turns}`,
    `Regions visited: ${state.visited.size} of 9`,
    state.changed ? 'THE PASS HAS CHANGED — new route cut' : 'The pass is as you left it.',
  ];
  y = section(ctx, x, y, w, 'STATUS', statusLines, COLOUR.dim);

  // ENCOUNTER — the choice, when a beast stands beside you. Option lines
  // wrap to the panel: a choice that runs off the edge cannot be read.
  if (state.encounter) {
    const b = state.encounter;
    const lines = [`A ${b.name} blocks the pass!  HP ${b.hp}/${b.maxHp}`];
    for (const opt of encounterOptions(state)) {
      lines.push(...wrapText(ctx, `[${opt.key.toUpperCase()}] ${opt.label} — ${opt.cost}`, w));
    }
    section(ctx, x, y, w, 'ENCOUNTER — CHOOSE', lines, COLOUR.red);
  } else if (state.region === 8 && !state.objectiveDone) {
    section(ctx, x, y, w, 'THE PEAK', ['The quest waits on this ridge.'], COLOUR.gold);
  }
}

function drawHeader(ctx, state) {
  ctx.fillStyle = COLOUR.header;
  ctx.fillRect(0, 0, VIEW_W, HEADER_H);
  ctx.fillStyle = COLOUR.panelLine;
  ctx.fillRect(0, HEADER_H - 1, VIEW_W, 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = COLOUR.gold;
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, HEADER_H / 2 + 1);
  ctx.font = '15px monospace';
  ctx.fillStyle = state.changed ? COLOUR.orange : COLOUR.text;
  ctx.textAlign = 'right';
  const right = state.changed
    ? 'THE PASS HAS CHANGED'
    : `SEED ${state.seed}   REGION ${state.region + 1}/9 — ${REGIONS[state.region].name}`;
  ctx.fillText(right, VIEW_W - 16, HEADER_H / 2 + 1);
  ctx.textAlign = 'left';
}

function drawFooter(ctx, state) {
  const fy = MAP_Y + MAP_H;
  ctx.fillStyle = COLOUR.header;
  ctx.fillRect(0, fy, VIEW_W, FOOTER_H);
  ctx.fillStyle = COLOUR.panelLine;
  ctx.fillRect(0, fy, VIEW_W, 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '14px monospace';
  // The log shares the footer with the right-aligned legend: cut a line
  // short with an ellipsis before it can run into the legend.
  const logWidth = 560;
  const shorten = (line) => {
    if (ctx.measureText(line).width <= logWidth) return line;
    let cut = line;
    while (cut.length > 0 && ctx.measureText(`${cut}…`).width > logWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  };
  let y = fy + 10;
  const log = state.log.slice(-2);
  for (const line of log) {
    ctx.fillStyle = COLOUR.text;
    ctx.fillText(shorten(line), 16, y);
    y += 20;
  }
  ctx.fillStyle = COLOUR.dim;
  ctx.fillText('Move: arrows / hjkl   Wait: .   Take: g   New seed: n   Restart: r   Help: ?', 16, y + 4);
  // Legend, right side of the footer.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOUR.dim;
  ctx.fillText('@ you   # rock   . trail   ~ gorge   * ice   X rockfall   + new route', VIEW_W - 16, fy + 10);
  ctx.fillText('w wolf   B bear   s leopard   R L C gear   o ration   ? tablet   * goal', VIEW_W - 16, fy + 30);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const text = state.banner;
  ctx.font = 'bold 17px monospace';
  // The banner hangs over the map only, never over the panel.
  const maxW = MAP_W - 32;
  const w = Math.min(ctx.measureText(text).width + 48, maxW);
  const x = MAP_X + (MAP_W - w) / 2;
  const y = HEADER_H + 24;
  ctx.fillStyle = 'rgba(20, 12, 4, 0.94)';
  ctx.fillRect(x, y, w, 40);
  ctx.strokeStyle = COLOUR.orange;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 40);
  ctx.fillStyle = COLOUR.orange;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, MAP_X + MAP_W / 2, y + 20);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8, 9, 13, 0.96)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const title = state.won ? 'QUEST COMPLETE' : 'YOU DIED';
  ctx.font = 'bold 44px monospace';
  ctx.fillStyle = state.won ? COLOUR.gold : COLOUR.red;
  ctx.fillText(title, VIEW_W / 2, 120);
  ctx.font = '18px monospace';
  ctx.fillStyle = COLOUR.text;
  let y = 210;
  for (const line of outcomeReport(state)) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 32;
  }
  y += 24;
  ctx.font = '15px monospace';
  ctx.fillStyle = COLOUR.dim;
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike by nanagajah', VIEW_W / 2, y);
  y += 28;
  ctx.fillText('Press R to climb again, N for a new mountain.', VIEW_W / 2, y);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8, 9, 13, 0.94)';
  ctx.fillRect(200, 120, VIEW_W - 400, 420);
  ctx.strokeStyle = COLOUR.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(200, 120, VIEW_W - 400, 420);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLOUR.gold;
  ctx.fillText('HOW TO CLIMB', 240, 150);
  ctx.font = '15px monospace';
  ctx.fillStyle = COLOUR.text;
  const lines = [
    'Move one step per turn: arrow keys or hjkl (vi-keys).',
    'Wait a turn: . (period).',
    'Take gear or a ration: walk onto it, or press g.',
    'A beast beside you opens a choice: fight, toss a ration,',
    'slip past, or wait. Death ends the run.',
    'Gear opens the way: ROPE crosses the gorge, LANTERN',
    'lights the Hollow, WARM CLOAK crosses the Ice Fall.',
    'Finish the quest at the Peak, then come home — the pass',
    'will have changed behind you.',
    '',
    'N: new mountain (new seed)   R: restart   ?: close this help',
  ];
  let y = 190;
  for (const line of lines) {
    ctx.fillText(line, 240, y);
    y += 26;
  }
}

/** Draw the whole frame for the current state. */
export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLOUR.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.over) {
    drawMap(ctx, state);
    drawPanel(ctx, state);
    drawHeader(ctx, state);
    drawFooter(ctx, state);
    drawEndScreen(ctx, state);
    return;
  }
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawHeader(ctx, state);
  drawFooter(ctx, state);
  drawBanner(ctx, state);
  if (state.showHelp) drawHelp(ctx);
}
