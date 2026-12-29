import { exercises } from '../workshop/exercises';
import type { Fixture } from '../workshop/exercises';
import type { Replay } from './replay';

// A repair is a story encounter that starts from a broken spell. Each folder under quests/ holds
// a batch of them: scrolls.json for the puzzles, replays.tsx to play the player's spell back, and
// checks.json for the tests. A scroll reuses the Workshop's signature and cases for its lesson
// unless it brings its own.
export type Repair = {
  /** The repair that has to be won before this one, which makes a fight of several phases. */
  first?: string;
  /** Who needs help and what is going wrong. */
  story: string;
  /** One small case worked by hand. The tests run it through the answer. */
  example: { inputs: unknown[]; result: unknown; text: string };
  /** What the spell must return. */
  job: string;
  /** Edge cases, one to a line. */
  rules?: string[];
  nudge: string;
  starter: string;
  answer: string;
  hints: [string, string];
  cases: Fixture[];
  skill: string;
  insight: string;
  victory: string;
  /** The backdrop's name in campaign.css. Without one, the act's backdrop shows. */
  scene?: string;
  /** A boss: who stands across the stage, and what is left when they fall. */
  foe?: { name: string; art: string; fallen?: string };
  parameters: string[];
  known: Fixture[];
  /** A verified Workshop spell for this lesson fits this scroll. */
  carries: boolean;
  replay: Replay;
};

type Scroll = Omit<Repair, 'parameters' | 'known' | 'replay' | 'carries'> & Partial<Pick<Repair, 'parameters' | 'known'>>;
const scrolls = import.meta.glob<Record<string, Scroll>>('./quests/*/scrolls.json', { eager: true, import: 'default' });
const views = import.meta.glob<Record<string, Replay>>('./quests/*/replays.tsx', { eager: true, import: 'default' });

export const repairs = new Map<string, Repair>(Object.entries(scrolls).flatMap(([path, batch]) => {
  const replays = views[path.replace('scrolls.json', 'replays.tsx')];
  return Object.entries(batch).map(([id, scroll]): [string, Repair] => {
    const exercise = exercises.get(id);
    const parameters = scroll.parameters ?? exercise?.parameters;
    const known = scroll.known ?? exercise?.cases;
    if (!parameters || !known) throw new Error('Missing Workshop cases for repair ' + id);
    if (!replays?.[id]) throw new Error('Missing replay for repair ' + id);
    return [id, { ...scroll, parameters, known, carries: !scroll.parameters, replay: replays[id] }];
  });
}));

/** Every phase of an encounter, the first one first. */
export function phases(id: string): string[] {
  const first = repairs.get(id)?.first;
  return first ? [...phases(first), id] : [id];
}
