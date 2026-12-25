import { num, say } from '../../kit';
import type { WorkshopCheck } from '../../kit';

/** A list in which every entry is a finite number. */
export const numbers = (value: unknown): value is number[] => Array.isArray(value)
  && value.every(item => !Number.isNaN(num(item)));
/** Equal as far as the spell checker cares. */
export const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.max(Math.abs(a), Math.abs(b)));
export const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => near(x, b[i]));
/** A number short enough to sit under a lamp or a bell, however large the spell made it. */
export const fit = (x: number) => Math.abs(x) >= 1e4 || (x !== 0 && Math.abs(x) < 1e-3)
  ? x.toExponential(0).replace('+', '').replace(/-/g, '−') : say(x);
export const count = (n: number, noun: string) => n + ' ' + noun + (n === 1 ? '' : 's');
/** A set, a generator or a zip can't be drawn. Say so, instead of claiming nothing came back. */
export const wrapped = (check: WorkshopCheck) => check.actual?.startsWith('A value')
  ? 'Your spell sent back a set, a zip, a generator or something like them. Return a list, in order.' : '';
