import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import { num } from '../../kit';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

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

/** Equal to the same tolerance the checker uses, so a replay never disputes a passing number. */
export const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-7 * Math.max(Math.abs(a), Math.abs(b)), 1e-8);
/** The entries of a list or tuple the spell returned. A set is copied as a list too, so Python's printout decides. */
export const entries = (check?: WorkshopCheck): unknown[] | undefined =>
  check?.actual?.startsWith('[') && Array.isArray(check.value) ? check.value : undefined;
/** A list of exactly this many finite numbers, or undefined. */
export function numbers(value: unknown, length: number): number[] | undefined {
  return Array.isArray(value) && value.length === length && value.every(item => !Number.isNaN(num(item)))
    ? value as number[] : undefined;
}
/** A string cut to fit inside a drawing. */
export const short = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
export const count = (many: number, name: string) => many + ' ' + name + (many === 1 ? '' : 's');
