import { say, unusable } from '../../kit';
import type { WorkshopCheck } from '../../kit';

/** Why a spell has no usable answer, or ''. A range or a set gets named, not reported as nothing. */
export function problem(check: WorkshopCheck, fits: (value: unknown) => boolean, kind: string) {
  return check.actual?.startsWith('A value')
    ? 'Your spell sent back a' + check.actual.slice(1) + '. This spell needs to return ' + kind + '.'
    : unusable(check, fits, kind);
}

/** A number short enough to sit inside a drawing, however large the spell made it. */
export const short = (value: number) => Math.abs(value) >= 1e5
  ? value.toExponential(0).replace('+', '').replace(/-/g, '−') : say(value);
