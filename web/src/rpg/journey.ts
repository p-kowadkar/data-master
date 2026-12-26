import { canTravel, isRoadSpell, locations } from './bellwood';
import type { Clue, RoadPlace, RoadSave } from './bellwood';

const LEGACY_KEY = 'aiatlas:emberfall:v1';
const KEY = 'aiatlas:journey:v2';
const FIRST_QUESTS = ['demon', 'echo', 'swarm', 'floor', 'ward'] as const;
const CLUES: Clue[] = ['boot', 'drawing', 'arin', 'lantern'];

export type Journey = { cleared: number; wisp: boolean; sound: boolean; road: RoadSave };

function defaults(cleared = 0, wisp = false, sound = true): Journey {
  return { cleared, wisp, sound, road: { place: 'inn', cleared: [], clues: [] } };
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
    const state = defaults(firstMissing < 0 ? FIRST_QUESTS.length : firstMissing, saved.wisp === true, saved.sound !== false);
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
  return defaults(
    Number.isInteger(legacy?.cleared) ? Math.min(FIRST_QUESTS.length, Math.max(0, legacy.cleared)) : 0,
    legacy?.wisp === true,
    legacy?.sound !== false,
  );
}

export function saveJourney(journey: Journey) {
  const text = JSON.stringify({
    prologue: FIRST_QUESTS.slice(0, journey.cleared), wisp: journey.wisp, sound: journey.sound, road: journey.road,
  });
  try { localStorage.setItem(KEY, text); unsaved = undefined; } catch { unsaved = text; }
}
