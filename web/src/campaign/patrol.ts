// A cleared spell comes back later as a blank scroll. Writing it again after a gap is the evidence
// that it stuck, so each unaided pass pushes the next patrol further out.
export type Patrol = { passes: number; due: number };

const DAY = 86_400_000;
const GAPS = [1, 3, 7, 14, 30];

export const daysUntil = (patrol: Patrol, now: number) => Math.max(1, Math.ceil((patrol.due - now) / DAY));

export const firstPatrol = (now: number): Patrol => ({ passes: 0, due: now + GAPS[0] * DAY });

/** A pass with help comes back tomorrow and earns nothing. */
export function patrolled(patrol: Patrol, assisted: boolean, now: number): Patrol {
  const passes = assisted ? patrol.passes : patrol.passes + 1;
  return { passes, due: now + GAPS[assisted ? 0 : Math.min(passes, GAPS.length - 1)] * DAY };
}

export const blankScroll = (parameters: string[]) => 'def solve(' + parameters.join(', ') + '):\n    return None';

/** Saved patrols for real repairs, plus a first one for any cleared repair that has none yet. */
export function readPatrols(saved: unknown, cleared: string[], known: (id: string) => boolean, now: number) {
  const patrols: Record<string, Patrol> = {};
  for (const [id, entry] of Object.entries((saved ?? {}) as Record<string, Partial<Patrol> | null>)) {
    if (known(id) && Number.isInteger(entry?.passes) && entry!.passes! >= 0 && Number.isFinite(entry?.due)) {
      patrols[id] = { passes: entry!.passes!, due: entry!.due! };
    }
  }
  for (const id of cleared) if (known(id) && !patrols[id]) patrols[id] = firstPatrol(now);
  return patrols;
}
