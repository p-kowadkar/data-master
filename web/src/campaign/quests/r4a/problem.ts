import { unusable } from '../../kit';
import type { WorkshopCheck } from '../../kit';

/** An answer the game cannot copy, such as reversed(out), arrives looking like None. This tells them apart. */
export const notNone = (check: WorkshopCheck) => check.value === null && check.actual !== 'None'
  ? String(check.actual).replace(/^A value/, 'a value') : '';

export function problem(check: WorkshopCheck, fits: (value: unknown) => boolean, kind: string) {
  const other = notNone(check);
  return other ? 'Your spell sent back ' + other + '. This spell needs to return ' + kind + '.' : unusable(check, fits, kind);
}
