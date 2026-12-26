import { Frame, Tokens, list, num, say, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';
import { fmt } from './shared';

type Loss = number | null;
type Entry = [number, number];
function read([args, wanted]: Fixture) {
  const [losses, maximum, retries] = args as [Loss[], number, number];
  const [saved, log] = wanted as [number, Entry[]];
  // With more bad attempts than retries, the last one in the log is where the run ended.
  const fatal = log.length > retries ? log[log.length - 1][0] : losses.length - 1;
  return { losses, maximum, retries, saved, log, fatal };
}
const shown = (loss: Loss) => loss === null ? 'None' : say(loss);
const bad = (loss: Loss, maximum: number) => loss === null || loss > maximum;
const answered = (value: unknown): value is [unknown, unknown[]] => Array.isArray(value) && value.length === 2 && Array.isArray(value[1]);
const entry = (value: unknown) => Array.isArray(value) && value.length === 2 ? value.map(num) : undefined;
const same = (sent: unknown, wanted?: Entry) => !!wanted && entry(sent)?.every((value, i) => value === wanted[i]) === true;
const tried = (value: unknown) => {
  const pair = entry(value);
  return pair ? 'try ' + fmt(pair[0]) + ' → ' + fmt(pair[1]) : show(value, 14);
};

/** The loss of every attempt, what each one left saved, and both logs. */
function Tide(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { losses, maximum, retries, saved, log, fatal } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = answered(check?.value) ? check!.value as [unknown, unknown[]] : undefined;
  const count = losses.length;
  const width = 118 / Math.max(1, count);
  const centre = (i: number) => 6 + (i + .5) * width;
  const top = Math.max(maximum, ...losses.flatMap(loss => loss === null ? [] : [loss]), 1e-9) * 1.1;
  const height = (value: number) => Math.max(.8, 40 * value / top);
  const wall = 62 - height(maximum);
  const bar = Math.min(12, width - 3);
  // The step saved after each attempt, or the one a bad attempt restored.
  let step = -1;
  const after = losses.map((loss, i) => {
    if (i > fatal) return '';
    if (bad(loss, maximum)) return '↩' + say(step);
    step += 1;
    return say(step);
  });
  const label = 'Loss of each attempt. ' + losses.map((loss, i) => 'Attempt ' + i + ': ' + shown(loss) + '.').join(' ')
    + ' The maximum is ' + say(maximum) + ' and there ' + (retries === 1 ? 'is 1 retry.' : 'are ' + retries + ' retries.')
    + (check ? ' The last saved step should be ' + say(saved) + '.' : '');

  return <Frame {...props} label="Print runs"
    keys="Purple attempts are bad. Under each one is the step saved, or ↩ and the step restored. A faded attempt never ran."
    detail={([args]) => <>{(args[0] as Loss[]).map(shown).join(', ')}<br />max {say(args[1] as number)}, retries {say(args[2] as number)}</>}
    wanted={([, value]) => value}>
    <svg className="r5b-tide" viewBox="0 0 130 90" role="img" aria-label={label}>
      <rect className="r5b-night" x=".5" y=".5" width="129" height="89" rx="4" />
      <path className="r5b-ground" d="M5 62H126" />
      {losses.map((loss, i) => <g key={i} className={check && i > fatal ? 'r5b-unrun' : undefined}>
        {loss === null ? <>
          <rect className="r5b-blot" x={centre(i) - bar / 2} y="44" width={bar} height="18" rx="4" />
          <text className="r5b-value" x={centre(i)} y="55">?</text>
        </> : <rect className={'r5b-column' + (loss > maximum ? ' over' : '')} x={centre(i) - bar / 2} y={62 - height(loss)}
          width={bar} height={height(loss)} />}
        <text x={centre(i)} y="69">{i}</text>
        {check && <text className={'r5b-after' + (bad(loss, maximum) ? ' back' : '')} x={centre(i)} y="79">{after[i]}</text>}
      </g>)}
      <path className="r5b-wall" d={'M5 ' + wall + 'H126'} />
      {losses.map((loss, i) => <text key={i} className="r5b-value" x={centre(i)}
        y={loss === null ? 41 : 59.500 - height(loss)}>{shown(loss)}</text>)}
      <text className="r5b-name" x="6" y="11">retries: {say(retries)}</text>
      <text className="r5b-limit" x="126" y="11">dashed: max {say(maximum)}</text>
      <text x="65" y="87">{check ? 'saved step under each attempt' : 'attempts, in order'}</text>
    </svg>
    {check && <Tokens label="The log your spell wrote and the log the press needs" rows={[
      {
        name: 'your log', empty: sent ? 'empty' : 'no log sent',
        items: (sent?.[1] ?? []).map((item, i): Chip => ({ text: tried(item), tone: same(item, log[i]) ? 'good' : 'bad' })),
      },
      { name: 'needed', empty: 'empty', items: log.map((item): Chip => ({ text: tried(item), tone: 'plain' })) },
      {
        name: 'last saved step',
        items: [
          { text: 'yours ' + (sent ? show(sent[0], 10) : '?'), tone: sent && num(sent[0]) === saved ? 'good' : 'bad' },
          { text: 'needs ' + say(saved), tone: 'plain' },
        ],
      },
    ]} />}
  </Frame>;
}

export const tide: Replay = {
  score: 'runs recovered.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, answered, '[saved, log], a step number and a list');
    if (problem) return problem;
    const { losses, maximum, retries, saved, log, fatal } = read(cases[index]);
    const [sentSaved, sent] = check.value as [unknown, unknown[]];
    const ended = log.length > retries;
    if (check.ok) return (ended ? 'Attempt ' + fatal + ' was bad with no retry left, so the run ends there'
      : 'The run gets through every attempt') + ', and the last saved step is ' + say(saved) + '.';
    const k = log.findIndex((item, i) => !same(sent[i], item));
    if (k >= 0 && k >= sent.length) {
      if (ended && k === log.length - 1) return 'Attempt ' + log[k][0] + ' ended the run, and it belongs in the log too. Log it before you stop.';
      return 'Your log stops short: attempt ' + log[k][0] + ' was bad as well'
        + (sent.length === 1 ? ', and a retry was still left after the first bad one.' : '.');
    }
    if (k >= 0) {
      const mine = entry(sent[k]);
      if (!mine) return 'Each log entry is [attempt, restored], two numbers. Yours holds ' + show(sent[k], 20) + '.';
      if (mine[0] !== log[k][0]) return 'Log entry ' + k + ' should be attempt ' + log[k][0] + ', not ' + fmt(mine[0]) + '.';
      return 'Attempt ' + log[k][0] + ' restores step ' + say(log[k][1]) + ', not ' + fmt(mine[1])
        + '. A bad attempt saves no step, so attempt numbers and step numbers drift apart.';
    }
    if (sent.length > log.length) return ended
      ? 'With ' + retries + (retries === 1 ? ' retry' : ' retries') + ' the run ends at attempt ' + fatal + '. Nothing after it runs.'
      : (log.length ? 'Only ' + log.length + ' of the ' + losses.length + ' attempts were bad.' : 'No attempt here was bad.')
        + ' Yours logs ' + sent.length + '.' + (losses.includes(maximum) ? ' A loss equal to the maximum is still fine.' : '');
    const restored = log.length ? log[log.length - 1][1] : NaN;
    return 'The log is right, but the last saved step is ' + say(saved) + ', not ' + show(sentSaved, 12) + '.'
      + (ended && num(sentSaved) > saved ? ' Yours counts attempts after the run had ended at attempt ' + fatal + '.'
        : num(sentSaved) === restored ? ' Yours stops at the step last restored, and the good attempts after that save more.'
          : ' Only a good attempt adds a step.');
  },
  View: Tide,
};
