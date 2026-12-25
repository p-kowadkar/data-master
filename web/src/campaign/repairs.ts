import data from './repairs.json';
import { exercises } from '../workshop/exercises';
import type { Fixture } from '../workshop/exercises';
import { replays } from './replays';
import type { Replay } from './replay';

// A repair is a story encounter that starts from a broken spell. It keeps the
// Workshop signature and cases for its lesson, then adds unseen cases of its own.
export type Repair = {
  prompt: string;
  nudge: string;
  starter: string;
  answer: string;
  hints: [string, string];
  cases: Fixture[];
  skill: string;
  insight: string;
  victory: string;
  parameters: string[];
  known: Fixture[];
  replay: Replay;
};

const scrolls = data as unknown as Record<string, Omit<Repair, 'parameters' | 'known' | 'replay'>>;
export const repairs = new Map<string, Repair>(Object.entries(scrolls).map(([id, scroll]) => {
  const exercise = exercises.get(id);
  if (!exercise) throw new Error('Missing Workshop cases for repair ' + id);
  return [id, { ...scroll, parameters: exercise.parameters, known: exercise.cases, replay: replays[id as keyof typeof data] }];
}));
