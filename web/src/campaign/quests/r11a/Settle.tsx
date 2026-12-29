import { Frame, Tokens, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([inputs, expected]: Fixture) {
  const [old, next, draws] = inputs as [number[], number[], number[][]];
  const cut = Number(inputs[3]);
  const gaps = draws.map(draw => draw.reduce((sum, i) => sum + next[i] - old[i], 0));
  const sorted = [...gaps].sort((a, b) => a - b);
  const low = sorted[cut];
  const high = sorted[sorted.length - 1 - cut];
  return { old, next, cut, sorted, low, high, total: gaps.reduce((sum, gap) => sum + gap, 0), wanted: String(expected) };
}

const verdicts = ['new', 'old', 'unsettled'];

function truth({ cut, low, high }: ReturnType<typeof read>) {
  const span = (cut ? 'With ' + cut + ' dropped from each end, the gaps' : 'The gaps') + ' run from ' + say(low) + ' to ' + say(high);
  return span + (low > 0 ? ', all above 0, so the new bell is ahead.' : high < 0 ? ', all below 0, so the old bell is ahead.'
    : '. That range includes 0, so this sample cannot settle it.');
}

function Scales(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const story = read(cases[selected]);
  const { old, next, cut, sorted, low, high } = story;
  const check = checks?.[selected];
  const reach = Math.max(1, ...sorted.map(Math.abs));
  const x = (gap: number) => 65 + gap / reach * 55;
  const stacked = sorted.map((gap, i) => sorted.slice(0, i).filter(other => other === gap).length);
  const floor = 20 + Math.max(1, ...stacked.map(n => n + 1)) * 8;
  const said = !check ? 'no verdict yet' : typeof check.value === 'string' && verdicts.includes(check.value) ? check.value
    : check.value === undefined ? 'no answer' : show(check.value, 16);
  const label = 'New minus old for each resample, sorted: ' + sorted.map(say).join(', ') + '. ' + cut + ' dropped from each end. '
    + 'Your verdict: ' + said + '.';

  return <Frame {...props} label="Hearings" detail={([args]) => <>{(args[0] as number[]).length} incidents<br />
    {(args[2] as unknown[]).length} resamples, drop {String(args[3])}</>}
    keys="Each dot is one resample. Hollow dots are dropped, and the bar spans what is left.">
    <svg className="settle-chart" viewBox={'0 0 130 ' + (floor + 34)} role="img" aria-label={label}>
      <text className="settle-head" x="65" y="7">new rescues minus old</text>
      <path className="settle-axis" d={'M6 ' + floor + 'H124'} />
      <path className="settle-zero" d={'M65 11V' + (floor + 12)} />
      {sorted.map((gap, i) => <circle key={i} className={i < cut || i >= sorted.length - cut ? 'settle-dot cut' : 'settle-dot'}
        cx={x(gap)} cy={floor - 5 - stacked[i] * 8} r="3.2" />)}
      <path className="settle-band" d={'M' + x(low) + ' ' + (floor + 6) + 'H' + x(high)} />
      <path className="settle-caps" d={'M' + x(low) + ' ' + (floor + 3) + 'v6M' + x(high) + ' ' + (floor + 3) + 'v6'} />
      <text x={10} y={floor + 19}>{say(-reach)}</text>
      <text x="65" y={floor + 19}>0</text>
      <text x={120} y={floor + 19}>{say(reach)}</text>
      <text className={'settle-said ' + (!check ? '' : check.ok ? 'tone-good' : 'tone-bad')} x="65" y={floor + 30}>your verdict: {said}</text>
    </svg>
    <Tokens label={'Incidents, old bell then new bell: ' + old.map((was, i) => 'number ' + i + ', ' + was + ' then ' + next[i]).join('; ') + '.'}
      rows={[{ name: 'incidents: old → new, 1 is a rescue', items: old.map((was, i) => ({
        text: was + ' → ' + next[i], sub: '#' + i, tone: next[i] > was ? 'warm' as const : next[i] < was ? 'cool' as const : 'dim' as const,
      })) }]} />
  </Frame>;
}

export const settle: Replay = {
  score: 'hearings end honestly.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => typeof value === 'string' && verdicts.includes(value), '"new", "old" or "unsettled"');
    if (problem) return problem;
    const story = read(cases[index]);
    if (check.ok) return truth(story);
    const got = check.value as string;
    const fault = got === 'unsettled' ? ' Your spell would not rule, though the middle sits on one side.'
      : story.wanted === 'unsettled' ? ' Your spell crowned the ' + got + ' bell anyway.' : ' Your spell crowned the other bell.';
    const summed = got !== 'unsettled' && (got === 'new' ? story.total > 0 : story.total < 0)
      ? ' All the gaps added up make ' + say(story.total) + ', and a sum hides the spread.' : '';
    return truth(story) + fault + summed;
  },
  View: Scales,
};
