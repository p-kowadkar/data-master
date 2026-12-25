import data from './repairs.json';
import { exercises } from '../workshop/exercises';
import type { Fixture } from '../workshop/exercises';
import { replays } from './replays';
import type { Replay } from './replay';

// A repair is a story encounter that starts from a broken spell. It keeps the
// Workshop signature and cases for its lesson, then adds unseen cases of its own.
// A boss opens with a first repair, which has no lesson and brings its own of both.
export type Repair = {
  /** The repair that has to be won before this one. */
  first?: string;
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

type Scroll = Omit<Repair, 'parameters' | 'known' | 'replay'> & Partial<Pick<Repair, 'parameters' | 'known'>>;
const scrolls = data as unknown as Record<string, Scroll>;
export const repairs = new Map<string, Repair>(Object.entries(scrolls).map(([id, scroll]) => {
  const parameters = scroll.parameters ?? exercises.get(id)?.parameters;
  const known = scroll.known ?? exercises.get(id)?.cases;
  if (!parameters || !known) throw new Error('Missing Workshop cases for repair ' + id);
  return [id, { ...scroll, parameters, known, replay: replays[id as keyof typeof data] }];
}));
