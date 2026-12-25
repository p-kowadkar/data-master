import { Frame, Tokens, answer, num, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { apart, brief, near, signed } from './numbers';

const read = ([[lit, cost], wanted]: Fixture) => ({ lit: lit as number[], cost: Number(cost), wanted: Number(wanted) });
const calls = (count: number) => count + (count === 1 ? ' call' : ' calls');
/** The pay that is due after each call, starting from 0 before the first. */
const owed = (lit: number[], cost: number) => lit.map((count, i) => count - lit[0] - i * cost);
/** One log cut off after every call, so the spell itself shows how its total grows. */
const prefixes = (cases: Fixture[]) => cases.flatMap(fixture => {
  const { lit, cost } = read(fixture);
  return lit.map((_, i) => [lit.slice(0, i + 1), cost]);
});

const change = (lit: number[]) => lit[lit.length - 1] - lit[0];
const gains = (lit: number[]) => lit.slice(1).reduce((sum, value, i) => sum + Math.max(0, value - lit[i]), 0);
/** Common slips: the total each one would pay, and what to say about it. */
const SLIPS: [(lit: number[], cost: number) => number, string][] = [
  [(lit, cost) => gains(lit) - (lit.length - 1) * cost, ' That matches the total if a beacon going out took nothing back.'],
  [lit => change(lit), ' That matches the change in beacons with no charge taken off.'],
  [(lit, cost) => change(lit) - lit.length * cost, ' That matches one charge too many: lit has one more entry than there are calls.'],
];
/** A slip is named only if it explains every total the spell sent, not one lucky number. */
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => cases.every((fixture, k) => {
  const got = num(checks[k]?.value);
  const { lit, cost } = read(fixture);
  return Number.isNaN(got) || near(got, rule(lit, cost));
}))?.[1] ?? '';

function Pay(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { lit, cost } = read(cases[selected]);
  const check = checks?.[selected];
  const offset = cases.slice(0, selected).reduce((sum, fixture) => sum + read(fixture).lit.length, 0);
  const last = lit.length - 1;
  const due = owed(lit, cost);
  const yours = lit.map((_, i) => painted ? num(painted[offset + i]?.value) : i === last ? num(answer(check)) : NaN);
  const final = num(answer(check));

  const x = (i: number) => last ? 18 + i * 96 / last : 66;
  const lamp = (count: number) => 37 - count / Math.max(1, ...lit) * 18;
  // A wild total is pinned just past the true range. Its real value is written underneath.
  const floor = Math.min(0, ...due);
  const roof = Math.max(0, ...due);
  const slack = Math.max(1, roof - floor);
  const pinned = yours.filter(Number.isFinite).map(value => Math.max(floor - slack, Math.min(roof + slack, value)));
  const low = Math.min(floor, ...pinned);
  const high = Math.max(roof, ...pinned, low + 1);
  const coin = (value: number) => 84 - (Math.max(low, Math.min(high, value)) - low) / (high - low) * 28;
  const trace = (values: number[]) => values.map((value, i) => Number.isFinite(value)
    ? (i && Number.isFinite(values[i - 1]) ? 'L' : 'M') + x(i) + ' ' + coin(value) : '').join('');

  const steps = lit.slice(1).map((count, i): Chip & { say: string } => {
    const truth = count - lit[i] - cost;
    const got = yours[i + 1] - yours[i];
    const shown = Number.isFinite(got) ? signed(got) : '?';
    return {
      text: check ? shown : '?',
      sub: lit[i] + '→' + count,
      tone: !check ? 'dim' : near(got, truth) ? 'good' : 'bad',
      say: 'Call ' + (i + 1) + ', beacons ' + lit[i] + ' to ' + count
        + (check ? ': yours ' + shown + ', due ' + signed(truth) : '') + '.',
    };
  });
  const picture = 'Beacons lit before the first call and after each one: ' + lit.join(', ') + '. Each call is charged '
    + brief(cost) + '.' + (check ? ' Total pay due: ' + brief(due[last]) + '. Your total: '
      + (Number.isFinite(final) ? brief(final) : 'no number') + '.' : '');

  return <Frame {...props} label="Scout logs"
    keys="Dashed: the pay that is due. Solid: your spell’s pay as the calls arrive."
    detail={fixture => <>lit {read(fixture).lit.join(' ')}<br />charge {brief(read(fixture).cost)}</>}>
    <svg className={'frontier-svg tone-' + (!check ? 'dim' : check.ok ? 'good' : 'bad')} viewBox="0 0 120 108" role="img" aria-label={picture}>
      <text className="frontier-title" x="2" y="7">beacons lit</text>
      {lit.slice(1).map((count, i) => <path key={i} className={'frontier-step' + (count > lit[i] ? ' up' : count < lit[i] ? ' down' : '')}
        d={'M' + x(i) + ' ' + lamp(lit[i]) + 'L' + x(i + 1) + ' ' + lamp(count)} />)}
      {lit.map((count, i) => <g key={i}>
        <circle className="frontier-beacon" cx={x(i)} cy={lamp(count)} r="2" />
        <text x={x(i)} y={lamp(count) - 3.5} textAnchor="middle">{count}</text>
      </g>)}
      <path className="frontier-split" d="M2 41H118" />
      <text className="frontier-title" x="2" y="50">total pay</text>
      <path className="frontier-zero" d={'M14 ' + coin(0) + 'H118'} />
      <text x="11" y={coin(0) + 2} textAnchor="end">0</text>
      {check && <path className="frontier-owed" d={trace(due)} />}
      <path className="frontier-pay" d={trace(yours)} />
      {yours.map((value, i) => Number.isFinite(value) && <circle key={i} className="frontier-node" cx={x(i)} cy={coin(value)} r="1.7" />)}
      {check && <circle className="frontier-ring" cx={x(last)} cy={coin(due[last])} r="3.2" />}
      {lit.map((_, i) => <text key={i} x={x(i)} y="94" textAnchor="middle">{i}</text>)}
      <text x="2" y="94">call</text>
      {check && <>
        <text className="frontier-value" x="2" y="104">yours {Number.isFinite(final) ? signed(final) : '?'}</text>
        <text className="frontier-title" x="118" y="104" textAnchor="end">due {signed(due[last])}</text>
      </>}
    </svg>
    <Tokens label={'What each call added to your total. ' + (steps.map(step => step.say).join(' ') || 'No calls were made.')}
      rows={[{ name: 'each call adds', items: steps, empty: 'no calls made' }]} />
  </Frame>;
}

export const scoutPay: Replay = {
  score: 'logs are paid right.',
  samples: prefixes,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number, the total pay');
    if (problem) return problem;
    const { lit, cost, wanted } = read(cases[index]);
    const count = lit.length - 1;
    const net = change(lit);
    const truth = count === 0 ? 'The Scout made no call, so the pay due is 0.'
      : 'Lit beacons went from ' + lit[0] + ' to ' + lit[count] + ' in ' + calls(count) + ': a change of ' + signed(net)
        + ', less ' + count + ' × ' + brief(cost) + ', so ' + brief(wanted) + ' is due.';
    if (check.ok) return truth + (lit.some((value, i) => i && value < lit[i - 1])
      ? ' A beacon put out takes back what lighting one pays.' : '');
    const got = num(check.value);
    const [paid] = apart(got, wanted);
    return truth + ' Your spell paid ' + paid + '.'
      + (Math.abs(got - wanted) < .01 ? ' Close, but the pay must be exact.' : slip(cases, checks));
  },
  View: Pay,
};
