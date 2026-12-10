// quest.js — the seed's one quest: which it is, the true clue that points
// the way, and the run's outcome report when the run ends.
import { QUESTS, REGIONS } from './config.js';

/** The quest a seed sets: exactly one of relic, curse or beast. */
export function questForSeed(seed) {
  const n = Number(seed) || 0;
  return QUESTS[((n % QUESTS.length) + QUESTS.length) % QUESTS.length];
}

/**
 * The true clue. It names the objective, the region it waits in, and the
 * gear the way needs — and it is always true. A stone tablet in region 4
 * (Old Shrine) repeats it word for word.
 */
export function clueForQuest(quest) {
  const gearLine =
    'The ROPE opens the gorge, the LANTERN lights the Hollow, the WARM ' +
    'CLOAK crosses the Ice Fall — find them in regions 2, 3 and 4.';
  if (quest.key === 'relic') {
    return (
      'TRUE CLUE: the Sunken Bell waits at THE PEAK (region 9), past the ' +
      'Ice Fall and the gorge. ' + gearLine
    );
  }
  if (quest.key === 'curse') {
    return (
      'TRUE CLUE: the Curse Stone stands at THE PEAK (region 9), past the ' +
      'Ice Fall and the gorge. Break it, then come home. ' + gearLine
    );
  }
  return (
    'TRUE CLUE: the Grey Maw dens at THE PEAK (region 9), past the Ice ' +
    'Fall and the gorge. Drive it out, then come home. ' + gearLine
  );
}

/** The opening call the mountain gives the adventurer on turn 0. */
export function openingCall(quest) {
  return (
    `The mountain calls: ${quest.title}. ` +
    'One quest, one way up, one way home.'
  );
}

/**
 * The run's outcome report: quest complete or died, the cause, turns taken
 * and regions visited. Shown on the end screen.
 */
export function outcomeReport(state) {
  const lines = [];
  if (state.won) {
    lines.push(`QUEST COMPLETE — ${state.quest.title}`);
    lines.push('You came down the changed pass and reached Pine Gate alive.');
  } else if (state.dead) {
    lines.push(`YOU DIED — ${state.deathCause}`);
    lines.push(`The quest was left undone: ${state.quest.title}.`);
  } else {
    lines.push('RUN IN PROGRESS');
  }
  lines.push(
    `Turns: ${state.turns}  |  Regions visited: ${state.visited.size} of 9  |  ` +
    `Gear kept: ${state.gearList().join(', ') || 'none'}`,
  );
  lines.push(`Seed ${state.seed}  |  ${REGIONS[state.region].name} (region ${state.region + 1} of 9)`);
  return lines;
}
