import { Frame, Note, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Spark = [number, number];

/** The clocked keeper: every tick leaks, then takes any spark that lands. */
function read([[spikes, keep, limit], wanted]: Fixture) {
  const sparks = spikes as Spark[];
  const kept = keep as number;
  const line = limit as number;
  const end = Math.max(1, ...sparks.map(spark => spark[0]));
  const added = new Map(sparks);
  const ticks: { leaked: number; peak: number; fired: boolean }[] = [];
  let charge = 0;
  for (let tick = 1; tick <= end; tick++) {
    const leaked = charge * kept;
    const peak = leaked + (added.get(tick) ?? 0);
    const fired = peak >= line;
    ticks.push({ leaked, peak, fired });
    charge = fired ? 0 : peak;
  }
  return { sparks, keep: kept, limit: line, end, ticks, fires: wanted as number[] };
}

const numbers = (value: unknown[]) => [...new Set(value.filter((item): item is number => typeof item === 'number'))];
const when = (ticks: number[]) => (ticks.length === 1 ? 'tick ' : 'ticks ') + ticks.map(tick => say(tick)).join(', ');

function Island(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { sparks, keep, limit, end, ticks, fires } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const named = Array.isArray(value) ? numbers(value) : undefined;

  const top = Math.max(limit * 1.2, ...ticks.map(tick => tick.peak));
  const x = (tick: number) => 22 + 104 * tick / end;
  const y = (charge: number) => 52 - 42 * charge / top;
  const trace = 'M' + x(0) + ' ' + y(0) + ticks.map((tick, i) =>
    'L' + x(i + 1) + ' ' + y(tick.leaked) + 'L' + x(i + 1) + ' ' + y(tick.peak) + (tick.fired ? 'L' + x(i + 1) + ' ' + y(0) : '')).join('');
  let low = false;
  const marks = sparks.map(([tick, spark], i) => {
    low = i > 0 && x(tick) - x(sparks[i - 1][0]) < 10 && !low;
    return { tick, spark, low };
  });

  const said = !check ? 'Not cast yet.' : !named ? 'Your spell gave no list of ticks.'
    : named.length ? 'Your spell fired at ' + when(named) + '.'
      : (value as unknown[]).length ? 'Your spell named no tick.' : 'Your spell never fired.';
  const label = 'Charge of the clocked neuron from tick 1 to ' + end + '. It keeps ' + say(keep) + ' of its charge each tick and fires at '
    + say(limit) + ' or more. Sparks: ' + sparks.map(([tick, spark]) => 'tick ' + tick + ' adds ' + say(spark)).join(', ') + '. '
    + (fires.length ? 'It fires at ' + when(fires) + '.' : 'It never fires.') + ' ' + said;

  return <Frame {...props} label="Spark trains"
    keys="Line: the clocked neuron’s charge. Gold dots: sparks. Diamonds: its true firings. Pennants: your spell’s."
    detail={([args]) => <>{(args[0] as Spark[]).map(([tick, spark]) => 't' + tick + '\u00a0+' + spark).join(', ')}<br />
      keep {say(args[1] as number)}, fire at {say(args[2] as number)}</>}>
    <svg className="isle-chart" viewBox="0 0 132 92" role="img" aria-label={label}>
      <path className="isle-axis" d="M22 6V52H128" />
      <text x="19" y="54" textAnchor="end">0</text>
      <text x="19" y={y(limit) + 1.8} textAnchor="end">{say(limit)}</text>
      <path className="isle-limit" d={'M22 ' + y(limit) + 'H128'} />
      {/* Named above the plot, where no spark or trace can run through the words. */}
      <path className="isle-limit" d="M92 3.5h9" />
      <text className="isle-fire-line" x="128" y="5.5" textAnchor="end">fire line</text>
      <path className="isle-trace" d={trace} />
      {marks.map(mark => <g key={mark.tick}>
        <circle className="isle-spark" cx={x(mark.tick)} cy={y(ticks[mark.tick - 1].peak)} r="2" />
        <path className="isle-tick" d={'M' + x(mark.tick) + ' 52v' + (mark.low ? 8 : 2)} />
        <text x={x(mark.tick)} y={mark.low ? 65 : 59} textAnchor="middle">{'t' + mark.tick}</text>
      </g>)}
      <text className="isle-name" x="19" y="77" textAnchor="end">true</text>
      <path className="isle-row" d="M22 75H128" />
      {fires.map(tick => <path key={tick} className="isle-true" d={'M' + x(tick) + ' 71l3.5 4-3.5 4-3.5-4z'} />)}
      <text className="isle-name" x="19" y="88" textAnchor="end">yours</text>
      <path className="isle-row" d="M22 86H128" />
      {named?.filter(tick => tick >= 0 && tick <= end).map(tick =>
        <g key={tick} className={'isle-flag tone-' + (fires.includes(tick) ? 'good' : 'bad')}>
          <path className="isle-pole" d={'M' + x(tick) + ' 81v10'} />
          <path d={'M' + x(tick) + ' 81l5.5 2.5-5.5 2.5z'} />
        </g>)}
      {named && fires.filter(tick => !named.includes(tick)).map(tick =>
        <path key={tick} className="isle-missed" d={'M' + x(tick) + ' 82l3.5 4-3.5 4-3.5-4z'} />)}
    </svg>
    <Note>The clocked neuron updates on all {end} ticks. An event-driven one wakes {sparks.length} times. That counts updates,
      not energy.{named?.some(tick => tick < 0 || tick > end) ? ' Some of your ticks fall outside this run.' : ''}</Note>
  </Frame>;
}

export const isle: Replay = {
  score: 'spark trains fire on time.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value), 'a list of ticks');
    if (problem) return problem;
    const { sparks, keep, limit, end, ticks, fires } = read(cases[index]);
    const value = check.value as unknown[];
    if (check.ok) {
      return (fires.length ? 'Your spell fires at ' + when(fires) : 'Your spell never fires') + ', just like the clocked neuron. '
        + 'Sparks landed on ' + sparks.length + ' of the ' + end + ' ticks.';
    }
    const named = numbers(value);
    const missed = fires.filter(tick => !named.includes(tick));
    const extra = named.filter(tick => !fires.includes(tick));
    const first = Math.min(...missed, ...extra);
    if (first === Infinity) {
      return 'The list to send is ' + show(fires, 40) + ', each firing tick once and in order. Your spell sent ' + show(value, 40) + '.';
    }
    if (missed.includes(first)) {
      return 'At tick ' + first + ' the true charge reaches ' + say(ticks[first - 1].peak) + ', at or over ' + say(limit)
        + ', so the neuron fires. Your spell did not fire there.';
    }
    if (!sparks.some(spark => spark[0] === first)) {
      return 'No spark lands at tick ' + say(first) + ', and leaking alone never makes this neuron fire. Your spell fired there.';
    }
    const last = sparks.filter(spark => spark[0] < first).pop()?.[0];
    const why = last === undefined ? ''
      : ticks[last - 1].fired ? ' The true neuron had fired at tick ' + last + ' and dropped to 0.'
        : first - last > 1 && keep < 1 ? ' The true neuron had leaked for ' + (first - last) + ' ticks since the spark before.' : '';
    return 'At tick ' + first + ' the true charge is ' + say(ticks[first - 1].peak) + ', under ' + say(limit) + '. Your spell fired there.' + why;
  },
  View: Island,
};
