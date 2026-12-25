import { Frame, num, say } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { problem, short } from './problem';

type Call = [number[], number[]];
const call = (fixture: Fixture) => fixture[0] as Call;
const vector = (values: number[]) => '[' + values.map(say).join(', ') + ']';
const factor = (value: number) => value < 0 ? '(' + say(value) + ')' : say(value);
const product = (x: number, y: number) => factor(x) + ' × ' + factor(y);

/** Each matching pair's product, and where it moves the reading. */
function walk([signal, aim]: Call) {
  let total = 0;
  return signal.map((x, i) => {
    const from = total;
    const part = x * aim[i];
    total += part;
    return { x, y: aim[i], part, from, to: total };
  });
}

/** What the player's spell reads when it is given one pair and nothing else. */
function alone(cases: Fixture[], selected: number, painted: WorkshopCheck[]) {
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + call(fixture)[0].length, 0);
  return call(cases[selected])[0].map((_, i) => num(painted[from + i]?.value));
}

const ROW = 16;

/** The reading as a walk along a line: every pair pushes it one way or the other. */
function Walk(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const [signal, aim] = call(cases[selected]);
  const steps = walk([signal, aim]);
  const total = steps[steps.length - 1].to;
  const check = checks?.[selected];
  const got = num(check?.value);
  const own = painted && alone(cases, selected, painted);
  const stops = [0, ...steps.map(step => step.to)];
  const widest = Math.max(1, ...stops.map(Math.abs));
  const near = Math.abs(got) <= widest * 3;
  const reach = near ? [...stops, got] : stops;
  const low = Math.min(...reach);
  const high = Math.max(...reach);
  const at = (value: number) => high === low ? 72 : 46 + (Math.max(low, Math.min(high, value)) - low) / (high - low) * 52;
  const truth = 16 + steps.length * ROW + 3;
  const yours = truth + 13;
  const answer = !check ? '' : Number.isNaN(got) ? 'no number' : short(got);
  const label = 'A receiver aimed along ' + vector(aim) + ' hears the signal ' + vector(signal) + '. Pair by pair: '
    + steps.map(step => product(step.x, step.y) + ' = ' + say(step.part)).join(', ') + '. The receiver hears ' + say(total) + '.'
    + (!check ? '' : Number.isNaN(got) ? ' Your spell gave no number.' : ' Your spell says ' + say(got) + '.')
    + (own?.some(value => !Number.isNaN(value))
      ? ' Given one pair at a time, your spell reads ' + own.map(value => Number.isNaN(value) ? 'no number' : say(value)).join(', ') + '.' : '');

  return <Frame {...props} label="Calls" detail={([args]) => <>a {vector(args[0] as number[])}<br />b {vector(args[1] as number[])}</>}
    keys={'Each arrow is one pair’s push on the reading.' + (own ? ' The right column is your spell, given only that pair.' : '')}>
    <svg className="r1a-walk" viewBox={'0 0 130 ' + (yours + 8)} role="img" aria-label={label}>
      <text x="2" y="7">a × b</text>
      <text x={at(0)} y="7" textAnchor="middle">0</text>
      {own && <text x="128" y="7" textAnchor="end">yours</text>}
      <path className="r1a-zero" d={'M' + at(0) + ' 9V' + (yours + 4)} />
      {steps.map((step, i) => {
        const y = 16 + i * ROW;
        const way = step.part > 0 ? 1 : -1;
        const tip = at(step.to);
        const side = own && Math.abs(own[i] - step.part) < 1e-7 ? 'right' : 'missed';
        return <g key={i}>
          <text x="2" y={y + 4}>{product(step.x, step.y)}</text>
          <path className="r1a-link" d={'M' + tip + ' ' + y + 'v' + ROW} />
          {step.part === 0 ? <circle className="r1a-still" cx={tip} cy={y} r="2" /> : <g className={way > 0 ? 'r1a-up' : 'r1a-down'}>
            <path className="r1a-push" d={'M' + at(step.from) + ' ' + y + 'H' + tip} />
            <path d={'M' + tip + ' ' + y + 'l' + -4 * way + '-3v6z'} />
          </g>}
          {step.part !== 0 && <text className="r1a-part" x={(at(step.from) + tip) / 2} y={y - 3} textAnchor="middle">
            {step.part > 0 ? '+' + short(step.part) : short(step.part)}</text>}
          {own && <text className={'r1a-value ' + side} x="128" y={y + 3} textAnchor="end">{Number.isNaN(own[i]) ? '?' : short(own[i])}</text>}
        </g>;
      })}
      <path className="r1a-rule" d={'M2 ' + (truth - 8) + 'H128'} />
      <text x="2" y={truth + 2}>true reading</text>
      <path className="r1a-true" d={'M' + at(total) + ' ' + (truth - 4) + 'l4 4-4 4-4-4z'} />
      <text className="r1a-value" x="128" y={truth + 3} textAnchor="end">{short(total)}</text>
      <text x="2" y={yours + 2}>your spell</text>
      {!Number.isNaN(got) && <path className={'r1a-flag ' + (check?.ok ? 'right' : 'missed')}
        d={'M' + at(got) + ' ' + (yours - 4) + (near ? 'l4 7h-8z' : got > 0 ? 'l7 4 -7 4z' : 'l-7 4 7 4z')} />}
      <text className={'r1a-value ' + (!check ? '' : check.ok ? 'right' : 'missed')} x="128" y={yours + 3} textAnchor="end">{answer || 'not cast'}</text>
    </svg>
  </Frame>;
}

export const gate: Replay = {
  score: 'calls heard right.',
  samples: cases => cases.flatMap(fixture => {
    const [signal, aim] = call(fixture);
    return signal.map((x, i) => [[x], [aim[i]]]);
  }),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const wrongKind = problem(check, value => !Number.isNaN(num(value)), 'one number');
    if (wrongKind) return wrongKind;
    const steps = walk(call(cases[index]));
    const truth = (steps.length === 1 ? 'The one pair gives ' : 'The pairs give ')
      + steps.map(step => product(step.x, step.y) + ' = ' + say(step.part)).join(', ')
      + ', so the receiver hears ' + say(Number(cases[index][1])) + '.';
    if (check.ok) return truth + ' Your spell hears the same.';
    if (say(num(check.value)) === say(Number(cases[index][1]))) return truth + ' Yours differs past the third decimal.';
    const own = painted ? alone(cases, index, painted) : [];
    const off = steps.findIndex((step, i) => !Number.isNaN(own[i] ?? NaN) && say(own[i]) !== say(step.part));
    return truth + ' Your spell says ' + say(num(check.value)) + '.'
      + (off < 0 ? '' : ' Given only ' + say(steps[off].x) + ' and ' + say(steps[off].y) + ', it reads ' + say(own[off]) + '.');
  },
  showcase: 2,
  View: Walk,
};
