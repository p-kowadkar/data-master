import type { JSX, ReactNode } from 'react';
import type { WorkshopCheck } from '../rpg/magic';
import type { Fixture } from '../workshop/exercises';

export type ReplayProps = {
  cases: Fixture[]; checks?: WorkshopCheck[]; painted?: WorkshopCheck[]; selected: number; select?: (index: number) => void;
};
/** How one repair plays the player's own spell back to them. */
export type Replay = {
  /** Finishes the sentence "6/8 …". */
  score: string;
  /** Extra inputs to run through the spell, beyond its cases. */
  samples?: (cases: Fixture[]) => unknown[][];
  explain: (index: number, cases: Fixture[], checks: WorkshopCheck[], painted?: WorkshopCheck[]) => string;
  /** The case that tells the story best. It opens first when it fails, and again after a win. */
  showcase?: number;
  View: (props: ReplayProps) => JSX.Element;
};

/** Three decimals, or two significant digits for a number too small to survive them. */
export const say = (value: number) => String(+(Math.abs(value) < 0.001 && Math.abs(value) > 1e-9
  ? value.toPrecision(2) : value.toFixed(3))).replace('-', '−');
/** The number a spell sent back, or NaN when it sent back something else. */
export const numeric = (check?: WorkshopCheck) => check?.actual === undefined ? NaN : Number(check.actual);
/** Words for the numbers Python writes as a word. */
const oddNumbers: Record<string, string> = {
  nan: 'nan, Python’s “not a number”', inf: 'inf, an endless number', '-inf': '-inf, an endless number below zero',
};
/** What came back, as Python prints it, short enough to sit in a sentence. */
export function printed(check?: WorkshopCheck, limit = 70) {
  const text = (check?.actual ?? 'nothing').replace(/^A value/, 'a value');
  return oddNumbers[text] ?? (text.length > limit ? text.slice(0, limit - 1) + '…' : text);
}
export const strange = (check: WorkshopCheck, wants = 'This spell needs to return a number.') => check.actual === 'None'
  ? 'Your spell sent nothing back. End it with return and an answer.' : 'Your spell sent back ' + printed(check) + '. ' + wants;

export function numberVerdict([, wanted]: Fixture, check?: WorkshopCheck) {
  if (!check) return 'Needs ' + say(Number(wanted));
  if (check.ok) return say(Number(wanted));
  return Number.isNaN(numeric(check)) ? 'No answer' : 'Sent ' + say(numeric(check));
}

export function CaseCards({ label, cases, checks, selected, select, detail, verdict }: ReplayProps & {
  label: string; detail: (fixture: Fixture) => ReactNode; verdict: (fixture: Fixture, check?: WorkshopCheck) => string;
}) {
  return select ? <div className="wagon-cards case-cards" role="group" aria-label={label}>{cases.map((fixture, i) => {
    const check = checks?.[i];
    return <button type="button" key={i} aria-pressed={selected === i} className={check && !check.ok ? 'disputed' : ''}
      onClick={() => select(i)}>
      {detail(fixture)}
      <span>{verdict(fixture, check)}{check?.ok && <span aria-hidden="true"> ✓</span>}</span>
    </button>;
  })}</div> : null;
}
