import { Frame, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { count, fit, near, numbers, wrapped } from './shared';

const FLOORS = 8;
/** Equal weights share a colour. */
const HUES = ['#ffcb6b', '#8fb0ff', '#c9a2ff', '#ff9fcb', '#6af1d6', '#dfe6ff'];

function read([[draws, wires], wanted]: Fixture) {
  return { draws: draws as number[], wires: Number(wires), wanted: wanted as number[] };
}
const some = (list: number[]) => list.slice(0, 8).map(say).join(', ') + (list.length > 8 ? ', …' : '');
/** Every weight the same. */
const clones = (weights: number[]) => weights.length > 1 && weights.every(weight => near(weight, weights[0]));

/** The one number that says how large the weights are next to their draws, when there is one:
 * every weight is that many times its draw, give or take a sign. When every weight is the same value,
 * a correct weight copied everywhere has the right size, and anything else is taken at face value. */
function scaleOf(weights: number[], draws: number[], wanted: number[], wires: number) {
  if (clones(weights)) {
    const weight = Math.abs(weights[0]);
    const right = Math.sqrt(2 / wires);
    return weight !== 0 && (near(weight, right) || wanted.some(x => near(x, weights[0]))) ? right : weight;
  }
  if (draws.some((draw, i) => draw === 0 && weights[i] !== 0)) return undefined;
  const ratios = draws.flatMap((draw, i) => draw === 0 ? [] : [Math.abs(weights[i] / draw)]);
  return ratios.length && ratios.every(ratio => near(ratio, ratios[0])) ? ratios[0] : undefined;
}

/** How much of a spark one floor passes on: the usual ReLU estimate, sqrt(wires × weight variance / 2),
 * with the variance read from how large the weights are next to draws of variance 1. */
function passed(weights: number[], draws: number[], wanted: number[], wires: number) {
  const square = (list: number[]) => list.reduce((sum, x) => sum + x * x, 0) / list.length;
  const scale = scaleOf(weights, draws, wanted, wires);
  return Math.sqrt((scale === undefined ? square(weights) / square(draws) : scale ** 2) * wires / 2);
}

/** The first two weights that came out equal from two different draws. */
function twins(weights: number[], draws: number[]) {
  for (let i = 0; i < weights.length; i++) {
    for (let j = i + 1; j < weights.length; j++) {
      if (near(weights[i], weights[j]) && !near(draws[i], draws[j])) return [i, j];
    }
  }
  return undefined;
}

const short = (x: number) => x >= 1e4 ? '>10⁴' : x < 0.001 ? '<0.001' : '×' + say(x);
const spoken = (x: number) => x >= 1e4 ? 'over 10,000' : x < 0.001 ? 'under 0.001' : say(x);

function Tower(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { draws, wires, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const weights = numbers(value) && value.length === draws.length ? value : undefined;
  const gain = weights ? passed(weights, draws, wanted, wires) : NaN;
  const lit = !Number.isNaN(gain);
  const steady = Math.abs(gain - 1) < 0.02;
  const strengths = Array.from({ length: FLOORS }, (_, i) => gain ** (i + 1));
  const pair = weights && twins(weights, draws);
  const allCopies = !!pair && clones(weights!);
  const lamps = draws.slice(0, 6);
  const at = (i: number) => 5 + (i + .5) * 120 / lamps.length;
  const label = 'A tower of ' + FLOORS + ' floors of lamps, each lamp with ' + say(wires) + ' wires. The draws are '
    + some(draws) + '. ' + (!check ? 'No spark has been sent up yet.'
      : !weights ? 'Your spell did not send one weight for each draw, so the tower is dark.'
        : 'Your weights are ' + some(weights) + '. ' + (allCopies ? 'Every weight is the same. '
          : pair ? 'Weights ' + (pair[0] + 1) + ' and ' + (pair[1] + 1) + ' are copies. ' : '')
          + (lit ? 'Spark strength after each floor, from the bottom: ' + strengths.map(spoken).join(', ') + '.' : ''))
    + (check && !check.ok ? ' The weights needed are ' + some(wanted) + '.' : '');
  return <Frame {...props} label="Nurseries"
    keys="Circles of one colour hold the same weight. The tower judges only the size of your weights, on a log scale. Dashed lines mark a steady spark."
    detail={fixture => <>draws {some(read(fixture).draws)}<br />wires {say(read(fixture).wires)}</>}>
    <svg className="r3b-nursery" viewBox="0 0 130 151" role="img" aria-label={label}>
      <text x="65" y="6">{lit ? 'spark strength after each floor' : 'the tower waits for a spark'}</text>
      <path className="r3b-steady" d="M44 9V98M78 9V98" />
      {strengths.map((strength, i) => {
        const y = 10 + (FLOORS - 1 - i) * 11;
        const width = Math.max(1.5, Math.min(70, 34 + 16 * Math.log10(strength)));
        return <g key={i}>
          <path className="r3b-floor" d={'M20 ' + (y + 10) + 'H102'} />
          <text className="r3b-faint" x="14" y={y + 7.5}>{i + 1}</text>
          {lit && <rect className={'r3b-spark' + (steady ? '' : gain > 1 ? ' wild' : ' faint')}
            x={61 - width / 2} y={y + 2} width={width} height="7" rx={Math.min(3.5, width / 2)} />}
          {lit && <text className="r3b-strength" x="105" y={y + 7.5}>{short(strength)}</text>}
        </g>;
      })}
      <text x="65" y="108">{!check ? 'the draws, not yet weights'
        : !weights ? 'no weight for each draw'
          : allCopies ? 'weights: every one is a copy'
            : pair ? 'weights: some are copies' : 'weights, one from each draw'}</text>
      {lamps.map((draw, i) => {
        const weight = weights?.[i];
        const hue = weight === undefined ? undefined : HUES[weights!.findIndex(other => near(other, weight)) % HUES.length];
        return <g key={i}>
          <circle className="r3b-lamp" cx={at(i)} cy="119" r="6.5" style={{ fill: hue }} />
          <text className="r3b-value" x={at(i)} y="134">{!check ? fit(draw) : weight === undefined ? '?' : fit(weight)}</text>
          {check && !check.ok && !(weight !== undefined && near(weight, wanted[i])) && <>
            <text className="r3b-need" x={at(i)} y="142">needs</text>
            <text className="r3b-need" x={at(i)} y="148">{fit(wanted[i])}</text>
          </>}
        </g>;
      })}
    </svg>
  </Frame>;
}

export const nursery: Replay = {
  score: 'lamp rows are lit right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = wrapped(check) || unusable(check, numbers, 'a list of weights, one for each draw');
    if (problem) return problem;
    const { draws, wires, wanted } = read(cases[index]);
    const truth = 'With ' + say(wires) + ' wires into each lamp, each draw is multiplied by ' + say(Math.sqrt(2 / wires))
      + ', giving ' + show(wanted, 40) + '.';
    if (check.ok) return truth + ' Yours match, and the spark holds steady up the tower.';
    const got = check.value as number[];
    if (got.length !== draws.length) return truth + ' Yours has ' + count(got.length, 'weight') + ' for ' + count(draws.length, 'draw') + '.';
    const pair = twins(got, draws);
    const wrong = got.findIndex((weight, i) => !near(weight, wanted[i]));
    if (!pair && wrong < 0) return truth + ' Return them as a list, in the order of the draws.';
    const copies = !!pair && clones(got);
    const fault = copies ? 'Yours makes every weight ' + show(got[0], 10) + ', so the lamps start as clones'
      : pair ? 'Yours gives weights ' + (pair[0] + 1) + ' and ' + (pair[1] + 1) + ' the same value, '
        + show(got[pair[0]], 10) + ', though their draws differ'
        : 'Yours makes draw ' + (wrong + 1) + ' into ' + show(got[wrong], 10) + ', not ' + say(wanted[wrong]);
    // Say what the size does to the tower only when one size describes every weight.
    const gain = scaleOf(got, draws, wanted, wires) === undefined ? NaN : passed(got, draws, wanted, wires);
    const top = !Number.isNaN(gain) && Math.abs(gain - 1) >= 0.02
      ? '. At your size a spark reaches floor ' + FLOORS + ' at ' + spoken(gain ** FLOORS) + ' times its strength.'
      : copies ? ' that would all learn the same thing.' : '.';
    return truth + ' ' + fault + top;
  },
  View: Tower,
};
