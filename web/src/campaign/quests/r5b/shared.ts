import { num, say } from '../../kit';

export const sum = (values: number[]) => values.reduce((total, x) => total + x, 0);
export const isNumber = (value: unknown) => !Number.isNaN(num(value));
export const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
/** A number short enough for a drawing, however large a spell makes it. */
export const fmt = (x: number) => !Number.isFinite(x) ? (Number.isNaN(x) ? '?' : 'huge')
  : Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
/** Two numbers as text, written out in full when rounding would make a wrong answer look right. */
export const apart = (sent: number, wanted: number): [string, string] => fmt(sent) === fmt(wanted) && !close(sent, wanted)
  ? [sent, wanted].map(x => String(+x.toPrecision(10)).replace('-', '−')) as [string, string] : [fmt(sent), fmt(wanted)];
