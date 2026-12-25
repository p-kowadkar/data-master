import { list, num } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Scene, blank, close, count, drawn, fmt, fmtAll, nearly, seen, unreadable } from './shared';

function read([args, wanted]: Fixture) {
  const [scores, temp] = args as [number[], number];
  return { scores, temp, wanted: wanted as number[] };
}
/** The chances with no softening at all, for comparison. */
function plain(scores: number[]) {
  const top = Math.max(...scores);
  const powers = scores.map(score => Math.exp(score - top));
  const total = powers.reduce((sum, value) => sum + value, 0);
  return powers.map(value => value / total);
}
const fits = (got: number[], wanted: number[]) => got.length === wanted.length && got.every((value, i) => close(value, wanted[i]));
const signed = (values: number[]) => values.map(fmt).join(', ');

/** One column per word: the chances at temp 1, the spell's softened chances and the mark to hit. */
function Pages(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { scores, temp, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = drawn(check);
  const got = list(sent).map(num);
  const before = plain(scores);
  const column = 108 / scores.length;
  const tall = (value: number) => Math.max(0, Math.min(1, value)) * 50;
  const total = got.reduce((sum, value) => sum + value, 0);
  const gave = got.length ? got.map(value => Number.isNaN(value) ? 'no number' : fmt(value)).join(', ')
    : Array.isArray(sent) ? 'an empty list' : 'no list';
  const label = count(scores.length, 'word') + ' at temp ' + fmt(temp) + ', with scores ' + signed(scores) + '. At temp 1 the chances are '
    + fmtAll(before) + '. Softened, they should be ' + fmtAll(wanted) + '.'
    + (check ? ' Your spell gives ' + gave + '.' : ' Nothing is cast yet.');
  return <Scene {...props} label="Pages"
    keys="Dashed: the chances at temp 1. Solid: your chances. The cream line on each column is where it should reach."
    detail={fixture => { const page = read(fixture); return <>{signed(page.scores)}<br />temp {fmt(page.temp)}</>; }}
    verdict={(fixture, result) => blank(result) || (result?.ok ? 'Softened right'
      : list(result?.value).length !== read(fixture).wanted.length ? 'Wrong shape' : 'Wrong chances')}>
    <svg className="r8a-svg" viewBox="0 0 120 112" role="img" aria-label={label}>
      <rect className="r8a-bg" x=".5" y=".5" width="119" height="111" rx="4" />
      <text className="r8a-warm" x="5" y="9">temp {fmt(temp)}</text>
      {check && got.length === scores.length && Number.isFinite(total) &&
        <text className={'r8a-soft' + (close(total, 1) ? '' : ' bad')} x="115" y="9" textAnchor="end">sum {fmt(total)}</text>}
      <path className="r8a-axis" d="M6 68H114" />
      {scores.map((score, i) => {
        const middle = 6 + column * (i + .5);
        const value = got[i] ?? NaN;
        const tone = close(value, wanted[i]) ? ' good' : ' bad';
        return <g key={i}>
          <path className="r8a-before" d={'M' + (middle - 8) + ' 68v-' + tall(before[i]) + 'h6v' + tall(before[i])} />
          {Number.isFinite(value) && <rect className={'r8a-bar' + tone} x={middle} y={68 - tall(value)} width="8" height={tall(value)} />}
          {value > 1 && <path className="r8a-bar bad" d={'M' + middle + ' 17l4-5 4 5z'} />}
          <path className="r8a-goal" d={'M' + (middle - 1.5) + ' ' + (68 - tall(wanted[i])) + 'h11'} />
          <text className="r8a-soft" x={middle} y="76" textAnchor="middle">score {fmt(score)}</text>
          <text className={'r8a-value' + (check ? tone : '')} x={middle} y="91" textAnchor="middle">{check ? fmt(value) : '?'}</text>
          <text className="r8a-value" x={middle} y="107" textAnchor="middle">{fmt(wanted[i])}</text>
        </g>;
      })}
      {/* The row names sit on lines of their own, clear of the numbers at any column count. */}
      <text className="r8a-tag" x="5" y="84">{check ? 'yours' : 'yours, once cast'}</text>
      <text className="r8a-tag" x="5" y="100">needed</text>
    </svg>
  </Scene>;
}

export const pages: Replay = {
  score: 'pages softened right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unreadable(check, 'a list of probabilities');
    if (problem) return problem;
    const { scores, temp, wanted } = read(cases[index]);
    const got = list(check.value).map(num);
    const truth = 'Scores ' + signed(scores) + ' divided by ' + fmt(temp) + ' become ' + signed(scores.map(score => score / temp))
      + ', so the chances are ' + fmtAll(wanted) + '.';
    if (check.ok) return truth + ' Yours match.';
    if (got.length !== wanted.length) return truth + ' Yours holds ' + count(got.length, 'entry', 'entries') + '. Return one number for each of the '
      + count(wanted.length, 'word') + '.';
    if (got.some(Number.isNaN)) return truth + ' Yours is ' + seen(check.value, 40) + ', and every entry has to be a number.';
    if (temp !== 1 && fits(got, plain(scores))) return truth + ' Yours are ' + fmtAll(got)
      + '. Those are the chances at temp 1: the temperature changed nothing.';
    const near = nearly(got, wanted);
    if (near) return truth + near;
    const total = got.reduce((sum, value) => sum + value, 0);
    return truth + ' Yours are ' + fmtAll(got) + '.' + (close(total, 1) ? '' : ' They add up to ' + fmt(total) + ', not 1.');
  },
  View: Pages,
};
