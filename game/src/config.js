// config.js — every constant the game shares: the grid, the nine regions,
// the gear, the quests, the colours. No logic lives here, only tables.
export const COLS = 56;
export const ROWS = 36;
export const CELL = 16;

// The canvas the game draws on: map on the left, panel on the right.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HEADER_H = 56;
export const FOOTER_H = 88;
export const PANEL_W = 384;
export const MAP_X = 0;
export const MAP_Y = HEADER_H;
export const PANEL_X = COLS * CELL; // 896

// The nine regions of the pass, in the order the trail crosses them.
export const REGIONS = [
  { name: 'PINE GATE',        blurb: 'Pines and a cold wind. The trail starts here.' },
  { name: 'GOAT TRAIL',       blurb: 'Switchbacks over loose scree. A rope hangs here.' },
  { name: 'WIND SHELF',       blurb: 'A bare shelf. Something glints in the rocks.' },
  { name: 'OLD SHRINE',       blurb: 'A weathered shrine. The stone tablet speaks true.' },
  { name: 'ICE FALL',         blurb: 'Sheets of blue ice. No cloak, no crossing.' },
  { name: 'THE HOLLOW',       blurb: 'A dark hollow. No lantern, no way through.' },
  { name: 'ROPE BRIDGE',      blurb: 'A gorge cuts the pass. A rope gets you over.' },
  { name: 'SUMMIT APPROACH',  blurb: 'Thin air and old snow. The Peak is close.' },
  { name: 'THE PEAK',         blurb: 'The top of the world. The quest waits here.' },
];

// Gear found in the pass. Each one opens one hazard.
export const GEAR = {
  rope:   { key: 'rope',   char: 'R', name: 'ROPE',       colour: '#d8a05a', foundIn: 1, opens: 'gorge' },
  lantern:{ key: 'lantern',char: 'L', name: 'LANTERN',    colour: '#ffd94a', foundIn: 2, opens: 'dark' },
  cloak:  { key: 'cloak',  char: 'C', name: 'WARM CLOAK', colour: '#c98ae0', foundIn: 3, opens: 'ice' },
};

// The three quests a seed can set. Exactly one per run.
export const QUESTS = [
  {
    key: 'relic',
    verb: 'RECOVER THE RELIC',
    title: 'Recover the Sunken Bell',
    objective: 'SUNKEN BELL',
    objectiveChar: '*',
    doneLine: 'You lift the Sunken Bell from the snow. It rings once, low.',
  },
  {
    key: 'curse',
    verb: 'BREAK THE CURSE',
    title: 'Break the Curse of the Peak',
    objective: 'CURSE STONE',
    objectiveChar: '*',
    doneLine: 'You lay a hand on the Curse Stone. The cold lets go.',
  },
  {
    key: 'beast',
    verb: 'DRIVE OUT THE BEAST',
    title: 'Drive Out the Grey Maw',
    objective: 'THE GREY MAW',
    objectiveChar: 'M',
    doneLine: 'The Grey Maw turns tail and is gone down the far side.',
  },
];

// Beasts that block the narrow passes. Ordinary encounters, not bosses.
export const BEASTS = {
  wolf:    { key: 'wolf',    char: 'w', name: 'ridge wolf',   hp: 8,  atk: [1, 3], colour: '#9fb2c8' },
  bear:    { key: 'bear',    char: 'B', name: 'cave bear',    hp: 14, atk: [2, 5], colour: '#c98a5a' },
  leopard: { key: 'leopard', char: 's', name: 'snow leopard', hp: 10, atk: [2, 4], colour: '#e8e8e8' },
  maw:     { key: 'maw',     char: 'M', name: 'the Grey Maw', hp: 18, atk: [3, 6], colour: '#ff5a4a' },
};

export const PLAYER_HP = 20;
export const PLAYER_ATK = [3, 5];
export const START_RATIONS = 3;

// Tiles. One character each, drawn in ASCII.
export const TILE = {
  rock: '#',    // impassable mountain
  trail: '.',   // open trail
  scree: ',',   // loose scree, open
  pine: 'T',    // pine tree, impassable
  crag: '^',    // crag, impassable
  stream: '"',  // shallow ford, open (region 2)
  gorge: '~',   // deep gorge: needs ROPE
  ice: '*',     // ice sheet: needs WARM CLOAK
  dark: ' ',    // darkness: needs LANTERN
  bridge: '=',  // old bridge planks, open
  gateIn: '<',  // gate back down the pass
  gateOut: '>', // gate up the pass
  rockfall: 'X',// collapsed trail after the pass changes, impassable
  newRoute: '+',// fresh-cut side route after the pass changes, open
};

// Colours for the map and panel.
export const COLOUR = {
  bg: '#0d0f14',
  header: '#161a24',
  panel: '#12151d',
  panelLine: '#2a3040',
  text: '#d8dceb',
  dim: '#8a90a3',
  bright: '#ffffff',
  gold: '#ffd94a',
  green: '#7ec98a',
  red: '#ff6a5a',
  cyan: '#6ad8e8',
  orange: '#ff9a3c',
  trail: '#b8a888',
  rock: '#4a4f5e',
  ice: '#7ec8e8',
  gorge: '#4a7ec8',
  dark: '#05060a',
};
