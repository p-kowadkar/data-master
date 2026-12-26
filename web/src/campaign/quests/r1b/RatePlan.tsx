import { Chart, Frame, Note, num, say, unusable } from '../../kit';
import type { Dot, Fixture, Replay, ReplayProps, Series, Tone } from '../../kit';
import { apart, near, told } from './shared';

function read([[turn, peak, warmup, total], wanted]: Fixture) {
  return { turn: Number(turn), peak: Number(peak), warmup: Number(warmup), total: Number(total), wanted: Number(wanted) };
}
/** The rate the plan asks for at one turn. */
const plan = (turn: number, peak: number, warmup: number, total: number) =>
  turn < warmup ? peak * turn / warmup : peak * (total - turn) / (total - warmup);
/** Every turn of a case, so the player's whole curve can be drawn. */
const turnsIn = (fixture: Fixture) => Array.from({ length: read(fixture).total + 1 }, (_, turn) => turn);

/** Turn numbers in order, with runs folded: "turn 4", or "turns 4 to 11, 14". */
function spans(turns: number[]) {
  const out: string[] = [];
  for (let i = 0; i < turns.length; i++) {
    let j = i;
    while (turns[j + 1] === turns[j] + 1) j++;
    out.push(j > i ? turns[i] + ' to ' + turns[j] : String(turns[i]));
    i = j;
  }
  return (turns.length === 1 ? 'turn ' : 'turns ') + out.join(', ');
}

function RatePlan(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { turn, peak, warmup, total, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = num(check?.value);
  const every = turnsIn(cases[selected]);
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + turnsIn(fixture).length, 0);
  const run = checks && painted ? every.map(t => painted[from + t]) : undefined;
  const curve = run?.map(entry => num(entry?.value));
  const right = (t: number) => !!curve && near(curve[t], plan(t, peak, warmup, total));
  // A turn with no number has nothing on the chart, so it is reported apart from one that is merely wrong.
  const blank = curve ? every.filter(t => Number.isNaN(curve[t])) : [];
  const off = curve ? every.filter(t => !Number.isNaN(curve[t]) && !right(t)) : [];
  const report = !curve ? '' : !off.length && !blank.length ? 'Your curve lies on the plan at every turn.' : [
    off.length ? 'Your curve is off the plan at ' + spans(off) + '.' : '',
    blank.length ? 'Your spell gave no number at ' + (blank.length === every.length ? 'any turn' : spans(blank)) + '.' : '',
  ].filter(Boolean).join(' ');
  // The chart stretches for values up to three peaks away. Anything farther is pinned to its edge.
  const values = [...(curve ?? []), mine].filter(value => !Number.isNaN(value));
  const fits = values.filter(value => Math.abs(value) <= 3 * peak);
  const shape: [number, number][] = warmup ? [[0, 0], [warmup, peak], [total, 0]] : [[0, peak], [total, 0]];
  const series: Series[] = [
    { points: [[warmup, 0], [warmup, peak]], tone: 'dim', dashed: true },
    { points: shape, tone: 'warm', dashed: true },
    ...(curve ?? []).slice(1).map((value, t): Series => ({
      points: [[t, curve![t]], [t + 1, value]], tone: right(t) && right(t + 1) ? 'good' : 'bad',
    })),
  ];
  const dots: Dot[] = [
    { x: turn, y: wanted, ring: true },
    ...(curve ?? []).map((value, t): Dot => ({ x: t, y: value, tone: (right(t) ? 'good' : 'bad') as Tone })),
    ...(check ? [{ x: turn, y: mine, tone: (check.ok ? 'good' : 'bad') as Tone }] : []),
  ];
  const heard = (value: unknown) => typeof value === 'number' ? say(value) : value === undefined ? 'no number' : told(value);
  const label = 'A chart of the rate at each turn, 0 to ' + total + '. The plan '
    + (warmup ? 'climbs from 0 at turn 0 to its peak of ' + say(peak) + ' at turn ' + warmup : 'starts at its peak of ' + say(peak) + ' at turn 0')
    + ', then falls to 0 at turn ' + total + '. This case asks about turn ' + turn + ', where the rate is ' + say(wanted) + '.'
    + (!check ? ' It has not been cast yet.' : check.error ? ' Your spell hit an error there.' : ' Yours gave ' + heard(check.value) + ' there.')
    + (run ? ' Run at every turn, yours gave ' + run.map(entry => entry?.error ? 'an error' : heard(entry?.value)).join(', ') + '. ' + report : '');
  return <Frame {...props} label="Turns"
    detail={fixture => {
      const one = read(fixture);
      // Non-breaking spaces, so a narrow card wraps between the two facts and never inside one.
      return <>turn {one.turn} of {one.total}<br />{'warmup\u00a0' + one.warmup + ', peak\u00a0' + say(one.peak)}</>;
    }}
    keys="Gold dashes are the plan, and the large gold ring is the turn this case asks about. After a cast, your spell is run at every turn: teal dots are on the plan, hollow coral dots are off it.">
    <div className="r1b-plan">
      {/* The y axis is named below the chart: a high curve runs right where a name beside it would sit. */}
      <Chart label={label} series={series} dots={dots} x={[0, total]} y={[Math.min(0, ...fits), Math.max(peak, ...fits)]}
        xName={'rate by turn, ' + (warmup ? 'climb ends at ' + warmup : 'no climb')} />
    </div>
    {report && <Note>{report}</Note>}
    {values.length > fits.length && <Note>Points far off the chart are pinned to its edge.</Note>}
  </Frame>;
}

export const ratePlan: Replay = {
  score: 'rates set right.',
  showcase: 1,
  samples: cases => cases.flatMap(fixture => {
    const { peak, warmup, total } = read(fixture);
    return turnsIn(fixture).map(turn => [turn, peak, warmup, total]);
  }),
  explain(index, cases, checks) {
    const check = checks[index];
    const { turn, peak, warmup, total, wanted } = read(cases[index]);
    const wrong = unusable(check, value => typeof value === 'number', 'a number, the rate at that turn');
    if (wrong) return wrong;
    const top = say(peak);
    const rule = turn < warmup
      ? 'Turn ' + turn + ' is on the climb, so the rate is ' + top + ' × ' + turn + '/' + warmup + ' = ' + say(wanted) + '.'
      : turn === warmup
        ? (warmup ? 'Turn ' + turn + ' is where the climb ends, so the rate is the full peak, ' + top + '.'
          : 'With no warmup, turn 0 is already at the peak, ' + top + '.')
        : turn === total ? 'Turn ' + turn + ' is the last, where the fall reaches 0.'
          : 'Turn ' + turn + ' is ' + (turn - warmup) + ' of the ' + (total - warmup) + ' turns down from the peak, so the rate is '
            + top + ' × (1 − ' + (turn - warmup) + '/' + (total - warmup) + ') = ' + say(wanted) + '.';
    if (check.ok) return rule + ' Yours agrees.';
    const got = num(check.value);
    return rule + ' Yours gave ' + apart(got, wanted) + '.'
      + (turn >= warmup && near(got, peak * (1 - turn / total))
        ? ' That is where a fall that had started back at turn 0 would be by now.' : '');
  },
  View: RatePlan,
};
