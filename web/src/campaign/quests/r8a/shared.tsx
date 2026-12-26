// Helpers for the four Efficiency Expanse replays.
import type { ReactNode } from 'react';
import { CaseCards, say } from '../../replay';
import { answer, show, unusable, verdict as needs } from '../../kit';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

/** A number short enough for a small drawing, or ? for anything that is not one. Small ones keep three digits. */
export const fmt = (x: number) => !Number.isFinite(x) ? '?' : Math.abs(x) >= 1e5 ? x.toExponential(1).replace(/-/g, '−')
  : Math.abs(x) >= 1 || Math.abs(x) < 1e-4 ? say(x) : String(+x.toPrecision(3)).replace('-', '−');
export const fmtAll = (values: number[]) => values.map(fmt).join(', ');
/** The same tolerance the spell is checked with. */
export const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
export const count = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many);

/** A set has no order, so its entries cannot be drawn or marked one by one. */
const hasSet = (check?: WorkshopCheck) => /A value of type (frozen)?set/.test(check?.actual ?? '');
/** What the spell returned, ready to draw. Nothing for a set, whose order would be made up. */
export const drawn = (check?: WorkshopCheck) => hasSet(check) ? undefined : answer(check);
/** show(), with nan and inf unquoted: the checker passes them along as text. */
export const seen = (value: unknown, limit?: number) => show(value, limit).replace(/“(-?(?:nan|inf))”/g, '$1');
/** Why an answer cannot be read at all, or ''. */
export const unreadable = (check: WorkshopCheck, kind: string) => unusable(check, Array.isArray, kind)
  || (hasSet(check) ? 'Your spell built a set, with { }. A set keeps no order and drops repeats, so use a list, with [ ].' : '');
/** A card's verdict when there is no answer to mark, or ''. */
export function blank(result: WorkshopCheck) {
  if (result.ok) return '';
  if (result.error || result.value === undefined || result.value === null) return 'No answer';
  return hasSet(result) ? 'Used a set' : '';
}
/** A number in full, with the same minus sign as the short form. */
export const exact = (x: number) => String(+x.toPrecision(9)).replace(/^-/, '−');
/** When every number is nearly right the short forms look alike, so one is shown in full. */
export function nearly(got: number[], wanted: number[]) {
  if (got.length !== wanted.length || !got.every((value, i) => Math.abs(value - wanted[i]) < .005)) return '';
  const i = got.findIndex((value, t) => !close(value, wanted[t]));
  return i < 0 ? '' : ' Close, but not close enough: ' + exact(got[i]) + ' where ' + exact(wanted[i]) + ' is needed.';
}

/** A drawing with its case cards beside it, like the kit's Frame but with a verdict of its own once the spell is cast. */
export function Scene({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; keys: ReactNode; detail: (fixture: Fixture) => ReactNode;
  verdict: (fixture: Fixture, check: WorkshopCheck) => string;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>}
        verdict={(fixture, check) => check ? verdict(fixture, check) : needs(fixture[1])} />
      {props.select && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}
