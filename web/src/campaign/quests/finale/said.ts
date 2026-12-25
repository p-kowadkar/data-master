// What a spell really sent back. The plain copy in check.value turns nan into a string and a set
// into a list, so the printed form has to agree before a replay says what the spell returned.
import type { WorkshopCheck } from '../../kit';

/** The string a spell sent, or undefined when it sent something else. */
export const word = (check?: WorkshopCheck) =>
  typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '') ? check.value : undefined;

/** The list a spell sent, or undefined when it sent something else. */
export const entries = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && check?.actual?.startsWith('[') ? check.value as unknown[] : undefined;

export const cut = (value: string, limit: number) => value.length > limit ? value.slice(0, limit - 1) + '…' : value;

export const has = (record: object, key: unknown): key is string =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(record, key);
