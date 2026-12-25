import type { WorkshopCheck } from '../../../rpg/magic';
import type { Fixture } from '../../../workshop/exercises';
import { CaseCards, numberVerdict, numeric, say, strange } from '../../replay';
import type { Replay, ReplayProps } from '../../replay';

const EDGE = 5;
const NUDGE = 0.01;
const LANTERNS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
const STEPS = Array.from({ length: 8 * EDGE + 1 }, (_, i) => i / 4 - EDGE);
const PROBES = [...STEPS, ...LANTERNS.map(x => x + NUDGE)];
const slopes = (cases: Fixture[]) => [...new Set(cases.map(([inputs]) => Number(inputs[1])))];

/** The spell's answers at one slope: the curve it draws, and its gradient at each lantern. */
function respond(cases: Fixture[], painted: WorkshopCheck[] | undefined, slope: number) {
  if (!painted) return undefined;
  const from = slopes(cases).indexOf(slope) * PROBES.length;
  const answers = PROBES.map((_, i) => numeric(painted[from + i]));
  return {
    curve: STEPS.map((x, i) => [x, answers[i]]),
    lanterns: LANTERNS.map((x, i) => (answers[STEPS.length + i] - answers[STEPS.indexOf(x)]) / NUDGE),
  };
}
const flat = (change: number) => !(Math.abs(change) > 1e-6);

function GateLanterns(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const tone = checks?.[selected].ok ? '' : ' missed';
  const [[x, slope], wanted] = cases[selected];
  const answer = numeric(checks?.[selected]);
  const miss = answer - Number(wanted);
  const response = respond(cases, painted, Number(slope));
  const lit = response?.lanterns.filter(gradient => !flat(gradient)).length;
  const line = (asleep: boolean) => response?.curve.slice(1).map(([right, high], i) => {
    const [left, low] = response.curve[i];
    return Number.isFinite(high - low) && flat(high - low) === asleep ? 'M' + left + ' ' + -low + 'L' + right + ' ' + -high : '';
  }).join('');
  return <div className="replay">
    <figure>
      <svg viewBox="0 0 11 10" role="img" aria-label={response
        ? 'The gate’s answers at slope ' + slope + '. ' + lit + ' of ' + LANTERNS.length + ' lanterns are lit.'
        : 'The gate’s answers, waiting for your spell.'}>
        <svg width="11" height="8.4" viewBox="-5.5 -5.7 11 8.4">
          <path className="replay-axis" d="M-5.5 0h11M0-5.7v8.4" />
          <path className="gate-asleep" d={line(true)} />
          <path className="gate-awake" d={line(false)} />
          {Math.abs(miss) > 0.42 && <path className="replay-gap" d={'M' + x + ' ' + -(Number(wanted) + Math.sign(miss) * 0.42) + 'V' + -answer} />}
          <circle className="replay-goal" cx={Number(x)} cy={-Number(wanted)} r=".42" />
          {!Number.isNaN(answer) && <circle className={'replay-dot' + tone} cx={Number(x)} cy={-answer} r=".24" />}
        </svg>
        {LANTERNS.map((spot, i) => {
          const gradient = response?.lanterns[i] ?? 0;
          return <g key={spot} transform={'translate(' + (spot + 5.5) + ' 9.2)'}>
            {!flat(gradient) && <circle className="gate-glow" r=".5" opacity={Math.min(1, 0.3 + Math.abs(gradient) / 2)} />}
            <path className={'gate-lantern' + (flat(gradient) ? '' : ' lit')} d="M0-.42.36 0 0 .42-.36 0z" />
          </g>;
        })}
      </svg>
      <figcaption><span>← Pulls</span><span>x</span><span>Pushes →</span></figcaption>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Pushes and pulls" verdict={numberVerdict}
        detail={([inputs]) => <small>x {say(Number(inputs[0]))}<br />slope {say(Number(inputs[1]))}</small>} />
      {select && <p className="replay-key"><span><i className="key-goal" /> where the answer should land</span>
        {response && <> <span><i className={'key-dot' + tone} /> where yours landed</span></>}</p>}
      {response && <p className="replay-key"><b aria-hidden="true">◆</b> {lit}/{LANTERNS.length} lanterns lit. Each one lights if a small nudge to x changes your answer.</p>}
    </div>
  </div>;
}

export const gate: Replay = {
  score: 'answers are right.',
  samples: cases => slopes(cases).flatMap(slope => PROBES.map(x => [x, slope])),
  explain(index, cases, checks) {
    const [[x, slope], wanted] = cases[index];
    const answer = numeric(checks[index]);
    if (Number.isNaN(answer)) return strange(checks[index]);
    const rule = Number(x) === 0 ? 'With no push or pull, the answer is 0.'
      : Number(x) > 0 ? 'A push of ' + say(Number(x)) + ' should go straight through.'
        : 'At slope ' + slope + ', a pull of ' + say(Number(x)) + ' should arrive as ' + say(Number(wanted)) + '.';
    return rule + (Number(x) < 0 && answer === 0 ? ' Your gate slept through it.' : ' Your gate sent ' + say(answer) + '.');
  },
  showcase: 3,
  View: GateLanterns,
};
