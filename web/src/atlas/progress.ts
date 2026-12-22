const VIEWED_KEY = 'aiatlas:viewed';
const ASSISTANCE_KEY = 'aiatlas:trial-assistance';
const ATTEMPTS_KEY = 'aiatlas:gate-attempts';

function readSession<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

function writeSession<T>(key: string, value: T) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The mission remains playable with storage disabled.
  }
}

export function markViewed(conceptId: string, level: string) {
  const viewed = readSession<Record<string, string[]>>(VIEWED_KEY, {});
  viewed[conceptId] = [...new Set([...(viewed[conceptId] ?? []), level])];
  writeSession(VIEWED_KEY, viewed);
}

export function viewedLevels(conceptId: string): string[] {
  return readSession<Record<string, string[]>>(VIEWED_KEY, {})[conceptId] ?? [];
}

export type TrialAssistance = { hints: number; solutionShown: boolean; traceShown: boolean };

export function readAssistance(gateId: string): TrialAssistance {
  return readSession<Record<string, TrialAssistance>>(ASSISTANCE_KEY, {})[gateId]
    ?? { hints: 0, solutionShown: false, traceShown: false };
}

export function saveAssistance(gateId: string, assistance: TrialAssistance) {
  const all = readSession<Record<string, TrialAssistance>>(ASSISTANCE_KEY, {});
  all[gateId] = assistance;
  writeSession(ASSISTANCE_KEY, all);
}

export type SignalPrediction = {
  fromWidth: number;
  toWidth: number;
  prediction: 'grows' | 'shrinks' | 'same';
  observed: 'grows' | 'shrinks' | 'same';
};

export interface GateAttempt {
  ts: number;
  conceptId: string;
  gateId: string;
  caseVersion: string;
  outcome: 'pass' | 'mismatch' | 'syntax-error' | 'evaluation-error' | 'runtime-error';
  cases: { tokens: number; width: number; ok: boolean }[];
  openedLevels: string[];
  assistance: TrialAssistance;
  prediction: SignalPrediction | null;
}

type HistoricalAttempt = {
  conceptId: string;
  gateId: string;
  bucket: 'cleared-after-descent' | 'cleared-by-guessing' | 'bounced';
};

function readAttempts(): (GateAttempt | HistoricalAttempt)[] {
  try {
    const stored = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((entry) => entry && typeof entry.conceptId === 'string') : [];
  } catch {
    return [];
  }
}

export function logGateAttempt(attempt: Omit<GateAttempt, 'ts'>) {
  try {
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify([...readAttempts(), { ...attempt, ts: Date.now() }]));
  } catch {
    // The current visit can still unlock the road.
  }
}

export function getPassedGateConceptIds(): Set<string> {
  return new Set(readAttempts()
    .filter((attempt) => 'outcome' in attempt
      ? attempt.outcome === 'pass'
      : attempt.bucket === 'cleared-after-descent' || attempt.bucket === 'cleared-by-guessing')
    .map((attempt) => attempt.conceptId));
}
