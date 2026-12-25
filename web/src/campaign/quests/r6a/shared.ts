import { say, show } from '../../kit';
import type { WorkshopCheck } from '../../kit';

/** A real Python string. A NaN or an infinity also arrives as text, so check what Python printed. */
export const isText = (check?: WorkshopCheck) => typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '');
/** The spell's list. A set also arrives as a list, so the type name has to rule it out. */
export const sentList = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;
export const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
export const equals = (value: unknown, wanted: number) => typeof value === 'number' && close(value, wanted);
/** A number short enough for a drawing, however large a spell makes it. */
export const fmt = (x: number) => !Number.isFinite(x) ? '?'
  : Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
/** One entry of a returned list. Python's nan and inf arrive as words, not numbers. */
export const brief = (value: unknown, limit = 10) => typeof value === 'number' ? fmt(value)
  : value === 'nan' || value === 'inf' || value === '-inf' ? value : show(value, limit);
/** A whole returned list, written out in full when rounding would make a wrong number look right. */
export function written(values: unknown[], wanted: unknown[]) {
  const text = '[' + values.slice(0, 6).map((value, i) => {
    const want = wanted[i];
    return typeof value === 'number' && typeof want === 'number' && !close(value, want) && fmt(value) === fmt(want)
      ? String(+value.toPrecision(10)).replace('-', '−') : brief(value);
  }).join(', ') + (values.length > 6 ? ', …' : '') + ']';
  return text;
}
export const plural = (count: number, word: string) => count + ' ' + word + (count === 1 ? '' : 's');
