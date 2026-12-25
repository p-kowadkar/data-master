import type { ReactNode } from 'react';
import { CaseCards, say } from '../../replay';
import type { ReplayProps } from '../../replay';
import { num } from '../../kit';
import type { Fixture, WorkshopCheck } from '../../kit';

/** A drawing with the case cards beside it, each card with its own short verdict. */
export function Stage({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; detail: (fixture: Fixture) => ReactNode;
  verdict: (fixture: Fixture, check?: WorkshopCheck) => string; keys?: ReactNode;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>} verdict={verdict} />
      {props.select && keys && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}

export const row = (values: number[]) => '[' + values.map(say).join(', ') + ']';
/** Equal to the same tolerance the checker uses, so a replay never disputes a passing number. */
export const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-7 * Math.max(Math.abs(a), Math.abs(b)), 1e-8);
/** A list of exactly this many finite numbers, or undefined. */
export function numbers(value: unknown, length: number): number[] | undefined {
  return Array.isArray(value) && value.length === length && value.every(item => !Number.isNaN(num(item)))
    ? value as number[] : undefined;
}
/** Python printed a list or a tuple. A set is copied over as a sorted list, which the checker refuses. */
export const isRow = (check?: WorkshopCheck) => !!check?.actual?.startsWith('[');
/** The numbers in a returned list of this length, or undefined. */
export const listed = (check: WorkshopCheck | undefined, length: number) =>
  isRow(check) ? numbers(check?.value, length) : undefined;
/** What came back, in Python's own words, cut short. Works for values the game cannot copy too. */
export function sent(check: WorkshopCheck, limit = 40) {
  const text = (check.actual ?? 'something else').replace(/^A value/, 'a value');
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}
