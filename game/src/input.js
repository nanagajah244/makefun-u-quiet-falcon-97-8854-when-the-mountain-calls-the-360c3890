// input.js — keyboard turns. Arrow keys and vi-keys move, '.' waits, and
// the encounter menu takes single-letter choices. One keypress, one turn.
const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  k: [0, -1],
  j: [0, 1],
  h: [-1, 0],
  l: [1, 0],
};

/**
 * Listen for keys and call the matching handler on `game`:
 *   game.move(dx, dy)   game.wait()   game.choose(key)   game.newSeed()
 *   game.restart()      game.toggleHelp()   game.closeEncounter()
 * Encounter keys (f/t/s/w) go to game.choose while a beast faces the player.
 */
export function bindInput(game) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (MOVES[key]) {
      event.preventDefault();
      game.move(MOVES[key][0], MOVES[key][1]);
      return;
    }
    if (key === '.' || key === 'w') {
      game.wait();
      return;
    }
    if (key === 'Escape') {
      game.closeEncounter();
      return;
    }
    if (key === '?') {
      game.toggleHelp();
      return;
    }
    if (key === 'n' || key === 'N') {
      game.newSeed();
      return;
    }
    if (key === 'r' || key === 'R') {
      game.restart();
      return;
    }
    if (key === 'g' || key === 'G') {
      game.take();
      return;
    }
    // Encounter choices, single letters, only while one is open.
    if (game.encounterOpen()) {
      const lower = key.toLowerCase();
      if (['f', 't', 's'].includes(lower)) game.choose(lower);
    }
  });
}
