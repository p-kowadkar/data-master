/*
 * Client-side-only progress tracking (no backend, no accounts). Two things:
 *   1. which depth levels a learner has actually opened, per concept
 *      (sessionStorage -- resets per browser session, which is the honest
 *      scope for "did they descend before attempting the gate this visit")
 *   2. a log of every gate attempt, bucketed cleared-after-descent /
 *      cleared-by-guessing / bounced (localStorage -- this is the actual
 *      signal the "real gates over quizzes" bet depends on, so it survives
 *      reloads even though there's no backend to ship it to yet)
 */
const VIEWED_KEY = 'aiatlas:viewed';
const ATTEMPTS_KEY = 'aiatlas:gate-attempts';

function readViewed(): Record<string, string[]> {
  try {
    return JSON.parse(sessionStorage.getItem(VIEWED_KEY) || '{}');
  } catch {
    return {};
  }
}

export function markViewed(conceptId: string, level: string): void {
  const viewed = readViewed();
  const set = new Set(viewed[conceptId] || []);
  set.add(level);
  viewed[conceptId] = [...set];
  try {
    sessionStorage.setItem(VIEWED_KEY, JSON.stringify(viewed));
  } catch {
    /* storage unavailable -- descent tracking degrades gracefully to "no" */
  }
}

export function hasViewedLevel(conceptId: string, level: string): boolean {
  return (readViewed()[conceptId] || []).includes(level);
}

export type GateBucket = 'cleared-after-descent' | 'cleared-by-guessing' | 'bounced';

export interface GateAttempt {
  ts: number;
  conceptId: string;
  gateId: string;
  bucket: GateBucket;
  submittedCode: string;
  results: unknown;
}

export function logGateAttempt(attempt: Omit<GateAttempt, 'ts'>): void {
  const record: GateAttempt = { ts: Date.now(), ...attempt };
  // eslint-disable-next-line no-console
  console.log('[gate]', record.bucket, record);
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    const arr: GateAttempt[] = raw ? JSON.parse(raw) : [];
    arr.push(record);
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(arr));
  } catch {
    /* storage unavailable -- the console.log above is still the record */
  }
}

function readAttempts(): GateAttempt[] {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '[]');
  } catch {
    return [];
  }
}

/** True if this concept's gate has ever been passed (any non-bounced attempt), this browser. */
export function hasPassedGate(conceptId: string, gateId: string): boolean {
  return readAttempts().some((a) => a.conceptId === conceptId && a.gateId === gateId && a.bucket !== 'bounced');
}

/** Every concept id with at least one passed gate attempt -- for initializing lock state on load. */
export function getPassedGateConceptIds(): Set<string> {
  return new Set(readAttempts().filter((a) => a.bucket !== 'bounced').map((a) => a.conceptId));
}
