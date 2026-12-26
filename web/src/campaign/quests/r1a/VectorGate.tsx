import { Frame, Matrix, num, say } from '../../kit';
import type { Cell, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { problem } from './problem';

type Gate = [number[], number[][], number[]];
const gateOf = (fixture: Fixture) => fixture[0] as Gate;
const pair = (values: number[]) => '[' + values.map(say).join(', ') + ']';
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7;
const fits = (heard: number[], wanted: number[]) => near(heard[0], wanted[0]) && near(heard[1], wanted[1]);

/** What each dock reads: on the aim, and on the aim turned a quarter counterclockwise. */
const readings = ([[x, y], calls]: Gate) => calls.map(([u, v]) => [x * u + y * v, x * v - y * u]);

/** What the player's spell answers when each dock is the only one calling: 0 opens it, -1 does not. */
function alone(cases: Fixture[], selected: number, painted: WorkshopCheck[]) {
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + gateOf(fixture)[1].length, 0);
  return gateOf(cases[selected])[1].map((_, i) => num(painted[from + i]?.value));
}

/** The docks as points, both receivers, and every signal that would give each wanted reading. */
function Water(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const data = gateOf(cases[selected]);
  const [[x, y], calls, wanted] = data;
  const heard = readings(data);
  const check = checks?.[selected];
  const got = num(check?.value);
  const picked = Number.isInteger(got) && got >= 0 && got < calls.length ? got : -1;
  const own = painted && alone(cases, selected, painted);
  const size = x * x + y * y;
  const meet = [(wanted[0] * x - wanted[1] * y) / size, (wanted[0] * y + wanted[1] * x) / size];
  const reach = Math.max(1, ...[[x, y], [-y, x], meet, ...calls].flat().map(Math.abs));
  const px = (value: number) => value / reach * 45;
  const at = ([u, v]: number[]) => px(u) + ' ' + -px(v);
  const line = ([a, b]: number[], reading: number) => {
    const far = 4 * reach / Math.sqrt(size);
    const foot = [reading * a / size, reading * b / size];
    return 'M' + at([foot[0] + b * far, foot[1] - a * far]) + 'L' + at([foot[0] - b * far, foot[1] + a * far]);
  };
  const same = (one: number[], two: number[]) => near(one[0], two[0]) && near(one[1], two[1]);
  const docks = calls.map((call, i) => ({ call, i })).filter(({ call, i }) => calls.findIndex(other => same(other, call)) === i);
  const answer = !check ? '' : picked >= 0 ? ' Your spell opens dock ' + picked + '.'
    : got === -1 ? ' Your spell opens no dock.' : ' Your spell names no dock.';
  const label = 'Your receiver ' + pair([x, y]) + ' and the turned receiver ' + pair([-y, x]) + '. '
    + calls.map((call, i) => 'Dock ' + i + ' calls ' + pair(call) + ' and reads ' + pair(heard[i])).join('. ')
    + '. The quay reads ' + pair(wanted) + '.' + answer;

  const rows: Cell[][] = [
    [{ text: say(wanted[0]), tone: 'warm', shade: 1 }, { text: say(wanted[1]), tone: 'cool', shade: 1 },
      // The last column is the spell on one dock at a time, and the quay is not a dock of its own.
      ...own ? [{ text: '', tone: 'dim' } as Cell] : []],
    ...heard.map((read, i): Cell[] => [
      ...read.map((value, k): Cell => near(value, wanted[k]) ? { text: say(value), tone: k ? 'cool' : 'warm', shade: 1 }
        : { text: say(value), tone: 'dim' }),
      ...own ? [{
        text: own[i] === 0 ? 'opens' : own[i] === -1 ? 'shut' : '?',
        tone: own[i] === (fits(read, wanted) ? 0 : -1) ? 'good' : 'bad',
        mark: picked === i,
      } as Cell] : [],
    ]),
  ];

  return <Frame {...props} label="Waters"
    detail={([args]) => <>aim {pair(args[0] as number[])}<br />wanted {pair(args[2] as number[])}</>}
    keys={'Gold line: every signal that gives the first wanted reading. Blue line: every signal that gives the second.'
      + (own ? ' The ring marks your dock. The last column is your spell, given that dock alone.' : '')}>
    <svg className="r1a-gate" viewBox="-60 -60 120 120" role="img" aria-label={label}>
      <path className="r1a-axis" d="M-56 0H56M0-56V56" />
      <path className="r1a-line aim" d={line([x, y], wanted[0])} />
      <path className="r1a-line turned" d={line([-y, x], wanted[1])} />
      {[{ tip: [x, y], side: [-y, x], name: 'aim' }, { tip: [-y, x], side: [x, y], name: 'turned' }].map(({ tip, side, name }) => {
        const [u, v] = [px(tip[0]), -px(tip[1])];
        // The name sits beside its arrow, on the side away from the other one unless a dock is there.
        const spot = (sign: number) => [u * .6 - sign * side[0] * 8 / Math.sqrt(size), v * .6 + sign * side[1] * 8 / Math.sqrt(size)];
        const free = ([left, down]: number[]) => docks.every(({ call }) => Math.abs(px(call[0]) - left) > 16 || Math.abs(-px(call[1]) - down) > 9);
        const [left, down] = [1, -1].map(spot).find(free) ?? spot(1);
        return <g key={name} className={'r1a-receiver ' + name}>
          <path className="r1a-stem" d={'M0 0L' + u + ' ' + v} />
          <path d="M0 0-5-2.6-5 2.6z" transform={'translate(' + u + ' ' + v + ') rotate(' + Math.atan2(v, u) * 180 / Math.PI + ')'} />
          <text x={left} y={down + 2.4} textAnchor="middle">{name}</text>
        </g>;
      })}
      {docks.map(({ call, i }) => <g key={i} className="r1a-dock">
        <circle cx={px(call[0])} cy={-px(call[1])} r="5.5" />
        <text x={px(call[0])} y={-px(call[1]) + 2.4} textAnchor="middle">
          {calls.flatMap((other, k) => same(other, call) ? [k] : []).join(',')}</text>
      </g>)}
      {picked >= 0 && <circle className={'r1a-ring ' + (check?.ok ? 'right' : 'missed')}
        cx={px(calls[picked][0])} cy={-px(calls[picked][1])} r="8.5" />}
    </svg>
    <Matrix label="Readings of every dock" corner="dock" rows={['quay', ...calls.map((_, i) => i)]}
      cols={['aim', 'turned', ...own ? ['yours'] : []]} cells={rows} />
  </Frame>;
}

export const gate: Replay = {
  score: 'waters read right.',
  samples: cases => cases.flatMap(fixture => {
    const [aim, calls, wanted] = gateOf(fixture);
    return calls.map(call => [aim, [call], wanted]);
  }),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const wrongKind = problem(check, value => Number.isInteger(value), 'a position in calls, or -1');
    if (wrongKind) return wrongKind;
    const data = gateOf(cases[index]);
    const [, calls, wanted] = data;
    const heard = readings(data);
    const want = Number(cases[index][1]);
    const got = num(check.value);
    const both = (i: number) => 'dock ' + i + ' reads ' + say(heard[i][0]) + ' on aim and ' + say(heard[i][1]) + ' turned';
    const truth = want < 0 ? 'No dock gives both ' + say(wanted[0]) + ' on aim and ' + say(wanted[1]) + ' turned'
      : 'The quay is dock ' + want + ': ' + both(want);
    if (check.ok) return truth + '. Your spell agrees.';
    if (got === -1) return truth + '. Your spell opens none.';
    if (!heard[got]) return truth + '. Your spell says ' + say(got) + ', and no dock has that position.';
    if (fits(heard[got], wanted)) return 'Dock ' + got + ' does read ' + pair(wanted) + ', but dock ' + want + ' comes first.';
    const [one, two] = heard[got];
    const why = near(one, wanted[1]) && near(two, wanted[0]) ? ' The two readings are swapped: wanted lists aim first.'
      : near(one, wanted[0]) ? ' Only the aim reading matches, and the quay gives both.'
        : near(two, wanted[1]) ? ' Only the turned reading matches, and the quay gives both.'
          : near(Math.abs(one), Math.abs(wanted[0])) && near(Math.abs(two), Math.abs(wanted[1]))
            ? ' The sizes match and a sign does not: a sign says which way the call points.' : '';
    const own = painted ? alone(cases, index, painted) : [];
    const shut = own.findIndex((value, i) => value === -1 && fits(heard[i], wanted));
    return 'Your spell opens dock ' + got + ', but ' + both(got) + '. The quay needs ' + pair(wanted) + '.' + why
      + (why || shut < 0 ? '' : ' Given only dock ' + shut + ', your spell keeps it shut.');
  },
  showcase: 0,
  View: Water,
};
