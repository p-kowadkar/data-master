import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

/** How many points of the player's own curve get drawn for each case. */
const STEPS = 13;
const LEFT = 18;
const WIDE = 104;

function read([[ink, loss, floor, ask], wanted]: Fixture) {
  return { ink: ink as number[], loss: loss as number[], floor: Number(floor), ask: Number(ask), wanted: Number(wanted) };
}
function span(fixture: Fixture) {
  const { ink, ask } = read(fixture);
  return [Math.min(...ink, ask), Math.max(...ink, ask)];
}
/** Spends spread evenly on a log scale, from the smallest in the case to the largest. */
function spends(fixture: Fixture) {
  const [low, high] = span(fixture);
  return Array.from({ length: STEPS }, (_, i) => i === STEPS - 1 ? high : low * (high / low) ** (i / (STEPS - 1)));
}
function truth(fixture: Fixture, spend: number) {
  const { ink, loss, floor } = read(fixture);
  const first = loss[0] - floor;
  const k = Math.log((loss[1] - floor) / first) / Math.log(ink[1] / ink[0]);
  return floor + first * (spend / ink[0]) ** k;
}
/** The player's curve for one case, as their own spell drew it. */
const curve = (index: number, painted?: WorkshopCheck[]) =>
  painted?.slice(index * STEPS, (index + 1) * STEPS).map(check => num(check.value));

function InkChart(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const fixture = cases[selected];
  const { ink, loss, floor, ask, wanted } = read(fixture);
  const check = checks?.[selected];
  const got = num(answer(check));
  const [low, high] = span(fixture);
  const xs = spends(fixture);
  const best = xs.map(spend => truth(fixture, spend));
  const top = Math.max(...loss, ...best) + (Math.max(...loss) - floor) * .12;
  const bottom = floor - (top - floor) * .3;
  const px = (spend: number) => LEFT + WIDE * Math.log(spend / low) / Math.log(high / low);
  // Anything off the chart is pinned to its edge. The names sit above the plot, out of any curve's way.
  const py = (value: number) => 72 - 58 * Math.max(0, Math.min(1, (value - bottom) / (top - bottom)));
  const path = (values: number[]) => values.map((value, i) => Number.isNaN(value) ? ''
    : (i && !Number.isNaN(values[i - 1]) ? 'L' : 'M') + px(xs[i]) + ' ' + py(value)).join('');
  const mine = checks ? curve(selected, painted) : undefined;
  const tone = check?.ok ? 'good' : 'bad';
  // Spend labels under the axis. The asked spend wins when two would overlap.
  const ticks = [{ spend: ask, text: 'ask ' + say(ask) }, ...ink.map(spend => ({ spend, text: say(spend) }))]
    .filter((tick, i, all) => all.slice(0, i).every(other => Math.abs(px(other.spend) - px(tick.spend)) > 14));
  const side = (spend: number) => px(spend) > 108 ? 'r5a-end' : px(spend) < 30 ? '' : 'r5a-mid';
  const label = 'Loss against ink on a log scale. The trials scored ' + say(loss[0]) + ' at ' + say(ink[0]) + ' ink and '
    + say(loss[1]) + ' at ' + say(ink[1]) + ' ink, and nothing can score below ' + say(floor) + '. At ' + say(ask)
    + ' ink the forecast should be ' + say(wanted) + '. ' + (!check ? 'Cast to see your curve.'
      : Number.isNaN(got) ? 'Your spell gave no number.'
        : 'Your spell says ' + say(got) + (got < floor - 1e-9 ? ', below the floor.' : '.'));
  return <Frame {...props} label="Forecasts" keys="White dots: trials. Gold ring: the loss at ask. After a cast, dashed gold is the true curve and solid is yours."
    detail={([[spent, scores, least, next]]) => <>ink {(spent as number[]).join(', ')}<br />loss {(scores as number[]).join(', ')}<br />floor {String(least)}, ask {String(next)}</>}>
    <svg className="r5a-ink" viewBox="0 0 130 92" role="img" aria-label={label}>
      <rect className="r5a-under" x={LEFT} y={py(floor)} width={WIDE} height={72 - py(floor)} />
      <path className="r5a-floor" d={'M' + LEFT + ' ' + py(floor) + 'h' + WIDE} />
      <text className="r5a-floor-name" x={LEFT + 2} y={py(floor) + 7}>floor {say(floor)}</text>
      <path className="r5a-axes" d={'M' + LEFT + ' 12V72h' + WIDE} />
      <text x="2" y="8">loss</text>
      <text className="r5a-end" x={LEFT - 2} y={py(floor) + 2}>{say(floor)}</text>
      <text className="r5a-end" x={LEFT - 2} y={py(loss[0]) + 2}>{say(loss[0])}</text>
      <path className="r5a-ask" d={'M' + px(ask) + ' 12V72'} />
      {checks && <path className="r5a-truth" d={path(best)} />}
      {mine && <g className={'tone-' + tone}><path className="r5a-curve" d={path(mine)} /></g>}
      {ink.map((spend, i) => <circle key={i} className="r5a-trial" cx={px(spend)} cy={py(loss[i])} r="2" />)}
      <circle className="r5a-goal" cx={px(ask)} cy={py(wanted)} r="3.8" />
      {!Number.isNaN(got) && <g className={'tone-' + tone}>
        <circle className="r5a-mine" cx={px(ask)} cy={py(got)} r="2.2" />
        <text className="r5a-mine-name r5a-end" x={LEFT + WIDE} y="8">yours {say(got)}</text>
      </g>}
      {ticks.map((tick, i) => <text key={i} className={side(tick.spend)} x={px(tick.spend)} y="80">{tick.text}</text>)}
      <text className="r5a-mid" x={LEFT + WIDE / 2} y="89">ink spent (log scale)</text>
    </svg>
  </Frame>;
}

export const priceOfInk: Replay = {
  score: 'forecasts land.',
  samples: cases => cases.flatMap(fixture => {
    const { ink, loss, floor } = read(fixture);
    return spends(fixture).map(spend => [ink, loss, floor, spend]);
  }),
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a loss, as one number');
    if (problem) return problem;
    const { ink, loss, floor, ask, wanted } = read(cases[index]);
    const got = num(check.value);
    const first = loss[0] - floor;
    const second = loss[1] - floor;
    const kept = second / first;
    const far = ask > Math.max(...ink) ? ', past both trials,' : '';
    const truthful = 'Above the floor of ' + say(floor) + ' the trials leave ' + say(first) + ' then ' + say(second) + ', so each ×'
      + say(ink[1] / ink[0]) + ' of ink keeps ' + (kept === 1 ? 'all' : say(kept)) + ' of it: at ' + say(ask) + ' ink' + far
      + ' the loss is ' + say(wanted) + '.';
    if (check.ok) return truthful + ' Your forecast agrees.';
    const below = got < floor - 1e-9;
    // More digits when three decimals would make the wrong number look like the one it misses.
    const shown = say(got) === say(below ? floor : wanted) ? String(+got.toPrecision(9)) : say(got);
    return truthful + ' Yours says ' + shown + (below ? ', below the floor that no scribe can pass.'
      : Math.abs(got - floor) < 1e-9 ? ', the floor itself, which the curve never quite reaches.'
        : Math.abs(got - wanted) < .001 ? ', close but not exact.' : '.');
  },
  View: InkChart,
};
