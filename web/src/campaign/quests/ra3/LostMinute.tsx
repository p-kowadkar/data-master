import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Step = Record<string, number>;

function read([[steps, call, next], wanted]: Fixture) {
  return { steps: steps as Step[], call: String(call), next: Number(next), wanted: Number(wanted) };
}
const has = (step: Step, name: string) => Object.prototype.hasOwnProperty.call(step, name);

/** Where every call starts and when the run ends, with one call's time swapped if asked. */
function plan(steps: Step[], call?: string, time?: number) {
  let end = 0;
  const calls = steps.flatMap((step, i) => {
    const start = end;
    const row = Object.entries(step).map(([name, old]) => ({ name, step: i, start, old, time: name === call ? Number(time) : old }));
    end = start + Math.max(0, ...row.map(item => item.time));
    return row;
  });
  return { calls, end };
}

const listed = (steps: Step[]) => steps.map(step => Object.entries(step).map(([name, time]) => name + ' ' + say(time)).join(' & ')).join(', then ');

const LEFT = 33;
const RIGHT = 124;
const ROW = 11;

function Timeline(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { steps, call, next, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = num(answer(check));
  const before = plan(steps).end;
  const after = plan(steps, call, next);
  const promised = before - got;
  const scale = Math.max(1, before);
  const at = (time: number) => LEFT + (RIGHT - LEFT) * Math.max(0, Math.min(1, time / scale));
  const bottom = 8 + ROW * after.calls.length;
  const found = steps.find(step => has(step, call));
  // A finish before the start or after the old finish has no place on this time line.
  const onChart = Number.isFinite(promised) && promised >= 0 && promised <= before;
  const claim = !check ? 'cast to see your finish line' : Number.isNaN(got) ? 'your spell gave no number'
    : onChart ? 'yours ends: ' + say(promised) + ' s, saves ' + say(got)
      : promised < 0 ? 'you save more than the whole run' : 'yours ends later than before';
  const label = 'A trace of ' + steps.length + (steps.length === 1 ? ' step: ' : ' steps, one after another: ') + listed(steps)
    + ' seconds. ' + (found ? 'Pip changes ' + call + ' from ' + say(found[call]) + ' to ' + say(next) + ' seconds. '
      : 'Pip names ' + call + ', which is not in the trace. ')
    + 'The run took ' + say(before) + ' seconds and now takes ' + say(after.end) + '. '
    + (!check ? 'Cast to see your finish line.' : Number.isNaN(got) ? 'Your spell gave no number.'
      : 'Your spell says ' + say(got) + ' seconds are saved, which would end the run at ' + say(promised) + '.');
  return <Frame {...props} label="Traces" keys="Dashed box: time Pip cut. Solid line: where the run really ends. Dashed line: where yours says it ends."
    detail={([args]) => <>{listed(args[0] as Step[])}<br />{String(args[1])} to {say(Number(args[2]))}</>}>
    <svg className="ra3-trace" viewBox={'0 0 130 ' + (bottom + 28)} role="img" aria-label={label}>
      {after.calls.map((item, i) => {
        const y = 6 + ROW * i;
        const tuned = item.name === call;
        return <g key={i} className={tuned ? 'tone-warm' : 'tone-cool'}>
          {i > 0 && item.step !== after.calls[i - 1].step && <path className="ra3-split" d={'M2 ' + (y - 1.5) + 'H128'} />}
          <text className={tuned ? 'ra3-tuned' : ''} x="2" y={y + 6}>{item.name.slice(0, 5)} {say(item.time)}</text>
          <rect className="ra3-bar" x={at(item.start)} y={y} width={Math.max(.8, at(item.start + item.time) - at(item.start))} height="8" rx="1" />
          {tuned && item.old > item.time && <rect className="ra3-ghost" x={at(item.start)} y={y} width={at(item.start + item.old) - at(item.start)} height="8" rx="1" />}
        </g>;
      })}
      <g className="tone-good"><path className="ra3-end" d={'M' + at(after.end) + ' 2V' + bottom} /></g>
      {onChart && check && !check.ok && <g className="tone-bad">
        <path className="ra3-end ra3-claim" d={'M' + at(promised) + ' 2V' + bottom} />
      </g>}
      <text x="2" y={bottom + 8}>before: {say(before)} s</text>
      <g className="tone-good"><text className="ra3-read" x="2" y={bottom + 16}>really ends: {say(after.end)} s, saves {say(wanted)}</text></g>
      <g className={!check ? 'tone-plain' : check.ok ? 'tone-good' : 'tone-bad'}><text className="ra3-read" x="2" y={bottom + 24}>{claim}</text></g>
    </svg>
  </Frame>;
}

function story(fixture: Fixture) {
  const { steps, call, next, wanted } = read(fixture);
  const step = steps.find(item => has(item, call));
  if (!step) return 'The trace has no ' + call + ' call, so the run still takes ' + say(plan(steps).end) + ' s and saves 0.';
  const old = step[call];
  const rivals = Object.entries(step).filter(([name]) => name !== call).sort((a, b) => b[1] - a[1]);
  const lead = 'The ' + call + ' call drops from ' + say(old) + ' to ' + say(next) + ' s';
  if (!rivals.length) return lead + ' and runs alone, so the run ends ' + say(wanted) + ' s sooner.';
  const [rival, time] = rivals[0];
  if (time === old) return lead + ', but ' + rival + ' beside it takes just as long, ' + say(time) + ' s, so the run saves 0.';
  if (time > old) return lead + ', but ' + rival + ' at ' + say(time) + ' s was already setting that step, so the run saves 0.';
  if (time > next) return lead + ', but its step still waits ' + say(time) + ' s for ' + rival + ', so the run ends only ' + say(wanted) + ' s sooner.';
  return lead + ' and nothing beside it runs longer, so the run ends ' + say(wanted) + ' s sooner.';
}

export const lostMinute: Replay = {
  score: 'savings are counted right.',
  explain(index, cases, checks) {
    const problem = unusable(checks[index], value => !Number.isNaN(num(value)), 'a number of seconds');
    if (problem) return problem;
    const truth = story(cases[index]);
    return checks[index].ok ? truth : truth + ' Your spell says ' + say(num(checks[index].value)) + ' s.';
  },
  View: Timeline,
};
