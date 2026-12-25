// How the Frontier Isles replays print numbers and tell a miss from a match.
import { say } from '../../kit';

export const brief = (value: number) => Math.abs(value) >= 1e4
  ? value.toExponential(0).replace('-', '−') : say(Math.round(value * 100) / 100);
/** Puts a plus sign in front of a gain. */
export const plus = (value: number, text: string) => (value > 0 ? '+' : '') + text;
export const signed = (value: number) => plus(value, brief(value));
export const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** A wrong number and the due one, with enough digits that a near miss never reads as a match. */
export function apart(got: number, due: number): [string, string] {
  let pair: [string, string] = [brief(got), brief(due)];
  for (let digits = 3; pair[0] === pair[1] && digits <= 12; digits++) {
    const exact = (value: number) => String(+value.toPrecision(digits)).replace(/-/g, '−');
    pair = [exact(got), exact(due)];
  }
  return pair;
}
