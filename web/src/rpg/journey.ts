import { canTravel, isRoadSpell, locations } from './bellwood';
import type { Clue, RoadPlace, RoadSave } from './bellwood';

const LEGACY_KEY = 'aiatlas:emberfall:v1';
const KEY = 'aiatlas:journey:v2';
const FIRST_QUESTS = ['demon', 'echo', 'swarm', 'floor', 'ward', 'duel'] as const;
// Older builds ended Emberfall here. A save from one of them keeps the road it had opened.
const OLD_ENDING = 5;
const CLUES: Clue[] = ['boot', 'drawing', 'arin', 'lantern'];

export type Journey = {
  cleared: number; wisp: boolean; sound: boolean; road: RoadSave;
  /** How far into the next quest the player is: the walk, the hands-on try, the small enemies, the fight. */
  stage: number;
};

function defaults(cleared = 0, wisp = false, sound = true): Journey {
  return { cleared, wisp, sound, stage: 0, road: { place: 'inn', cleared: [], clues: [] } };
}

// A write the browser refuses waits here, so a change of screen keeps it for the rest of the visit.
let unsaved: string | undefined;

function readObject(key: string) {
  try {
    const value = JSON.parse((key === KEY ? unsaved : undefined) ?? localStorage.getItem(key) ?? 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

export function loadJourney(): Journey {
  const saved = readObject(KEY);
  if (saved && Array.isArray(saved.prologue)) {
    const firstMissing = FIRST_QUESTS.findIndex(id => !saved.prologue.includes(id));
    const old = !Number.isInteger(saved.stage);
    const finished = firstMissing < 0 || (old && firstMissing === OLD_ENDING);
    const state = defaults(finished ? FIRST_QUESTS.length : firstMissing, saved.wisp === true, saved.sound !== false);
    if (!old) state.stage = Math.min(3, Math.max(0, saved.stage));
    if (state.cleared === FIRST_QUESTS.length && saved.road) {
      state.road.cleared = Array.isArray(saved.road.cleared)
        ? [...new Set(saved.road.cleared.filter((id: unknown) => typeof id === 'string' && isRoadSpell(id)))] as RoadSave['cleared'] : [];
      state.road.clues = CLUES.filter(id => Array.isArray(saved.road.clues) && saved.road.clues.includes(id));
      const place = saved.road.place as RoadPlace;
      if (typeof place === 'string' && Object.prototype.hasOwnProperty.call(locations, place) && canTravel(place, state.road)) {
        state.road.place = place;
      }
    }
    return state;
  }
  const legacy = readObject(LEGACY_KEY);
  const count = Number.isInteger(legacy?.cleared) ? Math.max(0, legacy.cleared) : 0;
  return defaults(
    count >= OLD_ENDING ? FIRST_QUESTS.length : count,
    legacy?.wisp === true,
    legacy?.sound !== false,
  );
}

export function saveJourney(journey: Journey) {
  const text = JSON.stringify({
    prologue: FIRST_QUESTS.slice(0, journey.cleared), wisp: journey.wisp, sound: journey.sound, stage: journey.stage, road: journey.road,
  });
  try { localStorage.setItem(KEY, text); unsaved = undefined; } catch { unsaved = text; }
}
