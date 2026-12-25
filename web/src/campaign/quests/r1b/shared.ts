import { answer, say, show } from '../../kit';
import type { WorkshopCheck } from '../../kit';

/** The checker's own tolerance, so a picture never calls right what the checker calls wrong. */
export const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-7 * Math.max(Math.abs(a), Math.abs(b)), 1e-8);

/** The list a spell sent back, or undefined. A set reaches the replay as a list, so its type name rules it out. */
export function sentList(check?: WorkshopCheck): unknown[] | undefined {
  const value = answer(check);
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
}

/** A reply is copied for the replay up to 64 items, so past that the true length is unknown. */
export const howMany = (items: unknown[]) => items.length < 64 ? String(items.length) : '64 or more';
export const extra = (items: unknown[], wanted: number) => '+' + (items.length - wanted) + (items.length < 64 ? '' : ' or more');

/** Infinity and NaN arrive as words. Show them as Python prints them, not as text in quotes. */
export const told = (value: unknown, limit = 10) =>
  value === 'inf' || value === '-inf' || value === 'nan' ? value : show(value, limit);

/** A number as text, written longer when rounding would make a wrong one look right. */
export const apart = (sent: number, wanted: number) =>
  say(sent) === say(wanted) && !near(sent, wanted) ? String(+sent.toPrecision(10)).replace('-', '−') : say(sent);
