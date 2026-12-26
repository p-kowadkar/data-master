const VIEWED_KEY = 'aiatlas:viewed';
const ASSISTANCE_KEY = 'aiatlas:trial-assistance';
const ATTEMPTS_KEY = 'aiatlas:gate-attempts';

function readSession<T extends object>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback;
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
  const seen = Array.isArray(viewed[conceptId]) ? viewed[conceptId] : [];
  viewed[conceptId] = [...new Set([...seen, level])];
  writeSession(VIEWED_KEY, viewed);
}

export function viewedLevels(conceptId: string): string[] {
  const seen = readSession<Record<string, string[]>>(VIEWED_KEY, {})[conceptId];
  return Array.isArray(seen) ? seen : [];
}

export type TrialAssistance = {
  hints: number;
  solutionShown: boolean;
  traceShown: boolean;
  mathShown?: boolean;
  builderUsed?: boolean;
  calibrationUsed?: boolean;
};

export function readAssistance(gateId: string): TrialAssistance {
  const saved = readSession<Record<string, TrialAssistance>>(ASSISTANCE_KEY, {})[gateId];
  return saved && typeof saved === 'object' ? saved : { hints: 0, solutionShown: false, traceShown: false };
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

export type ReturnPrediction = {
  test: 'tower-count' | 'key-width';
  predictedMatch: boolean;
  actualMatch: boolean;
};

export type ReturnDiagnosis = 'coincidence' | 'tower-rule' | 'softmax-cancels';

export interface ReturnObservation {
  predictions: ReturnPrediction[];
  diagnosis: ReturnDiagnosis;
  elapsedSinceFirstPassMs: number | null;
}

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
  followUp?: ReturnObservation;
}

type HistoricalAttempt = {
  ts?: number;
  conceptId: string;
  gateId: string;
  bucket: 'cleared-after-descent' | 'cleared-by-guessing' | 'bounced';
};

// A write the browser refuses waits here, so a change of screen keeps it for the rest of the visit.
let unsaved: string | undefined;

function readAttempts(): (GateAttempt | HistoricalAttempt)[] {
  try {
    const stored = JSON.parse(unsaved ?? localStorage.getItem(ATTEMPTS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((entry) => entry && typeof entry.conceptId === 'string') : [];
  } catch {
    return [];
  }
}

export function logGateAttempt(attempt: Omit<GateAttempt, 'ts'>) {
  const text = JSON.stringify([...readAttempts(), { ...attempt, ts: Date.now() }]);
  try { localStorage.setItem(ATTEMPTS_KEY, text); unsaved = undefined; } catch { unsaved = text; }
}

function opensRoad(attempt: GateAttempt | HistoricalAttempt): boolean {
  return 'outcome' in attempt
    ? attempt.outcome === 'pass' && !attempt.followUp
    : attempt.bucket === 'cleared-after-descent' || attempt.bucket === 'cleared-by-guessing';
}

export function getPassedGateConceptIds(): Set<string> {
  return new Set(readAttempts().filter(opensRoad).map((attempt) => attempt.conceptId));
}

export function timeSinceFirstPass(conceptId: string, gateId: string): number | null {
  const first = readAttempts().find((attempt) =>
    attempt.conceptId === conceptId && attempt.gateId === gateId && opensRoad(attempt));
  return typeof first?.ts === 'number' && first.ts <= Date.now() ? Date.now() - first.ts : null;
}

export function hasCompletedReturn(conceptId: string): boolean {
  return readAttempts().some((attempt) => attempt.conceptId === conceptId && 'outcome' in attempt
    && attempt.outcome === 'pass' && attempt.followUp?.diagnosis === 'coincidence');
}
