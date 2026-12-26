import { isGear, isSeed, readExpedition, replay } from './engine';
import type { Expedition, Gear } from './engine';
import { isRegion, regionIds } from './trials';
import type { RegionId } from './trials';

const key = 'aiatlas:expeditions:v1';

type Save = { active: Expedition | null; replays: Expedition[]; restored: RegionId[]; cache: boolean; summit: boolean; gear: Gear };

export function emptySave(): Save {
  return { active: null, replays: [], restored: [], cache: false, summit: false, gear: 'compass' };
}

// A write the browser refuses waits here, so a change of screen keeps it for the rest of the visit.
let unsaved: string | undefined;

export function readSave(): Save {
  try {
    const raw = JSON.parse(unsaved ?? localStorage.getItem(key) ?? 'null');
    if (!raw || typeof raw !== 'object') return emptySave();
    const replays = Array.isArray(raw.replays) ? raw.replays.slice(0, 30).flatMap((item: unknown) => {
      const replay = readExpedition(item);
      return replay ? [replay] : [];
    }) as Expedition[] : [];
    return {
      active: readExpedition(raw.active),
      replays,
      restored: regionIds.filter(id => Array.isArray(raw.restored) && raw.restored.includes(id)),
      cache: raw.cache === true, summit: raw.summit === true, gear: isGear(raw.gear) ? raw.gear : 'compass',
    };
  } catch { return emptySave(); }
}

export function unlocked(save: Save, wisp: boolean, gear: Gear) {
  if (gear === 'wisp') return wisp || save.cache;
  if (gear === 'lantern') return save.restored.length >= 1;
  if (gear === 'visor') return save.restored.length >= 3;
  return true;
}

export function archive(save: Save, run: Expedition): Save {
  const state = replay(run);
  if (!state || (state.status !== 'won' && state.status !== 'lost')) return save;
  const won = state.status === 'won';
  const updated = won && !run.summit ? [...new Set([...save.restored, run.region])] : save.restored;
  return {
    ...save, active: run, restored: updated, cache: save.cache || (won && state.cache),
    summit: save.summit || Boolean(won && run.summit),
    replays: [run, ...save.replays.filter(previous => previous.region !== run.region || previous.seed !== run.seed ||
      previous.gear !== run.gear || previous.summit !== run.summit ||
      JSON.stringify(previous.commands) !== JSON.stringify(run.commands))].slice(0, 30),
  };
}

export function storeSave(save: Save) {
  const previous = readSave();
  const restored = regionIds.filter(id => save.restored.includes(id) || previous.restored.includes(id));
  const unique = new Map<string, Expedition>();
  for (const item of [...save.replays, ...previous.replays]) {
    const id = JSON.stringify(item);
    if (!unique.has(id)) unique.set(id, item);
  }
  const text = JSON.stringify({
    ...save, restored,
    cache: save.cache || previous.cache,
    summit: save.summit || previous.summit,
    replays: [...unique.values()].slice(0, 30),
  });
  try { localStorage.setItem(key, text); unsaved = undefined; } catch { unsaved = text; }
}

export function today(now = new Date()) {
  const day = Math.floor(now.getTime() / 86400000);
  return { region: regionIds[day % regionIds.length], seed: (Math.imul(day, 2654435761) >>> 0) || 1 };
}

export function freshSeed() {
  return 1 + Math.floor(Math.random() * 0xffffffff);
}

export function requestFromHash() {
  const match = window.location.hash.match(/^#expeditions\/([0-9A]+)\/(\d+)\/([a-z]+)(\/summit)?$/);
  if (!match) return undefined;
  const [, region, number, gear, summit] = match;
  const seed = Number(number);
  return isRegion(region) && isSeed(seed) && isGear(gear) && (!summit || region === '12')
    ? { region, seed, gear, summit: Boolean(summit) } : undefined;
}
