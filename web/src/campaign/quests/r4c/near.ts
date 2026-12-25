import { say } from '../../kit';

/** The checker's own tolerance, so a picture never calls right what the checker calls wrong. */
export const near = (a: unknown, b: unknown) => typeof a === 'number' && typeof b === 'number'
  ? Math.abs(a - b) <= Math.max(1e-7 * Math.max(Math.abs(a), Math.abs(b)), 1e-8)
  : JSON.stringify(a) === JSON.stringify(b);
/** Wrong, yet it prints the same as the right number. */
export const hair = (got: unknown, want: number) => typeof got === 'number' && !near(got, want) && say(got) === say(want);
