import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([args, wanted]: Fixture) {
  const [policy, reference, beta] = args as [number[], number[], number];
  return { policy, reference, beta, moves: [policy[0] - reference[0], policy[1] - reference[1]], wanted: Number(wanted) };
}
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
const fmt = (x: number) => !Number.isFinite(x) ? '?' : Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
const signed = (x: number) => (x > 0 ? '+' : '') + fmt(x);

/** Each scroll's log probability before and after training, and the score on a number line underneath. */
function Ladders(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { policy, reference, beta, moves, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = num(answer(check));
  const depth = Math.max(1, ...[...policy, ...reference].map(value => -value)) + .5;
  const y = (value: number) => 17 + Math.max(0, Math.min(1, -value / depth)) * 50;
  const span = Math.max(1, Math.abs(wanted) * 1.3, Number.isNaN(got) ? 0 : Math.min(Math.abs(got), 4 * Math.max(1, Math.abs(wanted))) * 1.1);
  const place = (value: number) => 65 + Math.max(-1, Math.min(1, value / span)) * 46;
  const names = ['chosen', 'rejected'];
  const label = 'Log probabilities before and after preference training. '
    + names.map((name, j) => 'The ' + name + ' scroll: reference ' + fmt(reference[j]) + ', student now ' + fmt(policy[j]) + ', moved ' + signed(moves[j]) + '.').join(' ')
    + ' Beta is ' + fmt(beta) + ' and the DPO score should be ' + fmt(wanted) + '.'
    + (check ? Number.isNaN(got) ? ' Your spell gave no number.' : ' Your spell gives ' + fmt(got) + '.' : ' Nothing is cast yet.');
  return <Frame {...props} label="Verdicts" keys="A hollow ring is the reference, a gold dot is your student now. On the line below, the ring is the true score and the triangle is yours."
    detail={fixture => {
      const { policy: now, reference: was, beta: scale } = read(fixture);
      return <>was {was.map(fmt).join(', ')}<br />now {now.map(fmt).join(', ')}<br />beta {fmt(scale)}</>;
    }}>
    <svg className="r6b-scene" viewBox="0 0 130 112" role="img" aria-label={label}>
      <rect className="r6b-bg" x=".5" y=".5" width="129" height="111" rx="4" />
      {names.map((name, j) => {
        const x = j ? 97 : 33;
        const from = y(reference[j]);
        const to = y(policy[j]);
        const angle = Math.atan2(to - from, 14) * 180 / Math.PI;
        return <g key={name}>
          <text className="r6b-head" x={x} y="9">{name}</text>
          <path className="r6b-axis" d={'M' + x + ' 17V67M' + (x - 3) + ' 17h6'} />
          <text className="r6b-soft" x={x} y="15">0</text>
          <path className="r6b-move" d={'M' + (x - 7) + ' ' + from + 'L' + (x + 7) + ' ' + to} />
          <path className="r6b-arrow" d="M0 0-4-2.4-4 2.4z" transform={'translate(' + (x + 4.500) + ' ' + (from + (to - from) * 11.500 / 14) + ') rotate(' + angle + ')'} />
          <circle className="r6b-ref" cx={x - 7} cy={from} r="2.6" />
          <circle className="r6b-now" cx={x + 7} cy={to} r="3" />
          <text className="r6b-soft" x={x - 19} y={from + 2}>{fmt(reference[j])}</text>
          <text className="r6b-head" x={x + 19} y={to + 2}>{fmt(policy[j])}</text>
          <text className="r6b-warm-text" x={x} y="76">moved {signed(moves[j])}</text>
        </g>;
      })}
      <text className="r6b-soft" x="65" y="85">score, beta {fmt(beta)}</text>
      <path className="r6b-axis" d="M17 93H113M65 90v6" />
      <text className="r6b-soft" x="65" y="108">0</text>
      <circle className="r6b-goal" cx={place(wanted)} cy="93" r="3.6" />
      {!Number.isNaN(got) && <path className={'r6b-needle tone-' + (check!.ok ? 'good' : 'bad')} d={'M' + place(got) + ' 93l-3.500 7h7z'} />}
      <text className={'r6b-left ' + (!check ? 'r6b-soft' : check.ok ? 'r6b-good-text' : 'r6b-bad-text')} x="7" y="108">
        {check ? 'yours ' + fmt(got) : 'not cast'}
      </text>
      <text className="r6b-soft" x="108" y="108">needs {fmt(wanted)}</text>
    </svg>
  </Frame>;
}

export const scrollsPair: Replay = {
  score: 'preferences scored right.',
  showcase: 3,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'one number, the DPO score');
    if (problem) return problem;
    const { policy, beta, moves: [chosen, rejected], wanted } = read(cases[index]);
    const got = num(check.value);
    const truth = 'The chosen scroll moved ' + signed(chosen) + ' and the rejected one ' + signed(rejected)
      + ', so with beta ' + fmt(beta) + ' the score is ' + fmt(wanted) + '.'
      + (chosen < 0 && wanted > 0 ? ' The chosen answer became less likely, yet the preference for it grew.'
        : chosen > 0 && wanted <= 0 ? ' The chosen answer became more likely, yet the preference for it did not grow.' : '');
    if (check.ok) return truth + ' Yours agrees.';
    // These compare numbers only: a spell can land on one of them by any road.
    const why = close(got, beta * chosen) ? ', the same as beta times the chosen scroll’s move alone'
      : close(got, beta * (policy[0] - policy[1])) ? ', the same as beta times the student’s own gap with the reference left out'
        : close(got, chosen - rejected) ? ', the same as the change in the gap before beta is applied' : '';
    return truth + ' Yours says ' + fmt(got) + why + '.';
  },
  View: Ladders,
};
