import type { WorkshopCheck } from '../../../rpg/magic';
import { Chart, Frame, Note, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([[weight, grad, slopes, rate], wanted]: Fixture) {
  return { weight: Number(weight), grad: Number(grad), slopes: slopes as number[], rate: Number(rate), wanted: Number(wanted) };
}
/** Where the compass should stand before the first hill and after each one. */
function walk(weight: number, slopes: number[], rate: number) {
  return slopes.reduce((path, slope) => [...path, path[path.length - 1] - rate * slope], [weight]);
}
/** The same inputs with the walk cut short after 0, 1, 2 and more hills. */
const stops = ([[weight, grad, slopes, rate]]: Fixture) => [...(slopes as number[]), 0]
  .map((_, hills) => [weight, grad, (slopes as number[]).slice(0, hills), rate]);
/** What the player's spell returned at each stop. NaN marks a stop with no number. */
function stands(cases: Fixture[], index: number, check: WorkshopCheck, painted?: WorkshopCheck[]) {
  const { slopes } = read(cases[index]);
  const from = cases.slice(0, index).reduce((total, fixture) => total + stops(fixture).length, 0);
  return [...slopes, 0].map((_, hills) =>
    painted ? num(painted[from + hills]?.value) : hills === slopes.length ? num(check.value) : NaN);
}
const told = (value: number) => Number.isFinite(value) ? say(value) : 'no number';
/** A wrong answer that rounds to the right one is printed in full. */
const ended = (value: number, wanted: number) => say(value) === say(wanted) && value !== wanted ? String(value).replace('-', '−') : say(value);

function Walk(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { weight, grad, slopes, rate, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const truth = walk(weight, slopes, rate);
  const mine = check ? stands(cases, selected, check, painted) : [];
  const low = Math.min(...truth);
  const high = Math.max(...truth);
  const reach = 3 * Math.max(1, high - low);
  // A wild answer is pinned to the edge of the chart, so it can't flatten the true walk.
  const near = [...truth, ...mine.filter(value => value >= low - reach && value <= high + reach)];
  const step = Math.min(22, 84 / Math.max(1, slopes.length));
  const scene = 'The tin familiar sets out at weight ' + say(weight) + ' with ' + say(grad) + ' already in grad, and lr ' + say(rate) + '. '
    + (slopes.length ? 'Hill slopes in order: ' + slopes.map(say).join(', ') + '.' : 'There are no hills today.');
  const chart = 'Compass weight w against hills walked. The true walk reads ' + truth.map(say).join(', ') + '. '
    + (!check ? 'Cast to see your walk.' : painted ? 'Your spell, stopped after each hill, gives ' + mine.map(told).join(', ') + '.'
      : 'Your spell ends at ' + told(num(check.value)) + '.');
  return <Frame {...props} label="Walks" keys="Gold dashes are the true walk. The solid line is your spell, stopped after each hill."
    detail={([args]) => {
      const [, held, hills] = args as [number, number, number[], number];
      return <>grad {say(held)}<br />{hills.length ? 'slopes ' + hills.map(say).join(' ') : 'no hills'}</>;
    }}>
    <svg className="r0a-tin-scene" viewBox="0 0 132 47" role="img" aria-label={scene}>
      <path className="r0a-aerial" d="M21 12V6" />
      <circle className="r0a-bulb" cx="21" cy="4.5" r="2.4" />
      <rect className="r0a-tin" x="3" y="11" width="36" height="34" rx="6" />
      <circle className="r0a-eye" cx="13" cy="19" r="2.6" />
      <circle className="r0a-eye" cx="29" cy="19" r="2.6" />
      <g className={!grad || check?.ok ? 'tone-good' : check ? 'tone-bad' : 'tone-warm'}>
        <rect className="r0a-belly" x="6" y="26" width="30" height="14" rx="2" />
        <text className="r0a-belly-text" x="21" y="35.5">grad {say(grad)}</text>
      </g>
      {slopes.slice(0, 5).map((slope, i) => <g key={i}>
        <path className="r0a-hill" d={'M' + (45 + i * step) + ' 40L' + (45 + i * step + step / 2) + ' 22L' + (45 + (i + 1) * step) + ' 40Z'} />
        <text className="r0a-slope" x={45 + i * step + step / 2} y="18">{say(slope)}</text>
        <text x={45 + i * step + step / 2} y="46">hill {i + 1}</text>
      </g>)}
      {!slopes.length && <text x="87" y="33">no hills today</text>}
    </svg>
    <Chart label={chart} xName="hills walked" yName="w" x={[0, Math.max(1, slopes.length)]}
      y={[Math.floor(Math.min(...near)) - 1, Math.ceil(Math.max(...near)) + 1]}
      series={[
        { points: truth.map((value, i) => [i, value]), tone: 'warm', dashed: true, dots: true },
        { points: mine.map((value, i) => [i, value]), tone: check?.ok ? 'good' : 'bad', dots: true },
      ]}
      dots={[{ x: slopes.length, y: wanted, ring: true }]} />
    <Note>{!check ? 'The ring marks where the walk should end.'
      : !Number.isFinite(num(check.value)) ? 'Your spell gave the compass no number.'
        : check.ok ? 'Your compass ends on the ring, at ' + say(wanted) + '.'
          : 'Your compass ends at ' + ended(num(check.value), wanted) + '. It should end at ' + say(wanted) + '.'}</Note>
  </Frame>;
}

export const familiar: Replay = {
  score: 'walks end on the right spot.',
  samples: cases => cases.flatMap(stops),
  showcase: 1,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return the final weight, a number.';
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number, the final weight');
    if (problem) return problem;
    const { weight, grad, slopes, rate, wanted } = read(cases[index]);
    const arrived = grad ? 'grad arrived holding ' + say(grad) + ', which belongs to none of these hills.' : 'grad arrived empty this time.';
    const path = walk(weight, slopes, rate);
    const truth = slopes.length
      ? 'With lr ' + say(rate) + ', using each hill’s slope alone takes w through ' + path.map(say).join(', ') + '.'
      : 'With no hills, w stays at ' + say(weight) + '.';
    if (check.ok) return arrived + ' ' + truth + ' Your spell lands there.';
    const mine = stands(cases, index, check, painted);
    const first = painted ? mine.findIndex((value, i) => !(Math.abs(value - path[i]) < 1e-6)) : -1;
    const early = first >= 0 && first < slopes.length
      ? (first ? ' Stopped after hill ' + first : ' Given no hills at all') + ', it '
        + (Number.isFinite(mine[first]) ? 'already gives ' + ended(mine[first], path[first]) : 'gives no number')
        + ' instead of ' + say(path[first]) + '.' : '';
    return arrived + ' ' + truth + ' Your spell ends at ' + ended(num(check.value), wanted) + '.' + early;
  },
  View: Walk,
};
