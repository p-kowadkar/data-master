import { Frame, Matrix, answer, num, say, unusable } from '../../kit';
import type { Cell, Fixture, Replay, ReplayProps } from '../../kit';

const sum = (values: number[]) => values.reduce((total, x) => total + x, 0);
const three = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every(x => !Number.isNaN(num(x)));
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
/** A number short enough for a drawing, however large a spell makes it. */
const fmt = (x: number) => !Number.isFinite(x) ? '?' : Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
/** Written out in full when rounding would make a wrong number look right. */
const apart = (sent: number, wanted: number) => fmt(sent) === fmt(wanted) && !close(sent, wanted)
  ? String(+sent.toPrecision(10)).replace('-', '−') : fmt(sent);
const percent = (share: number) => share > 0 && share < .001 ? '<0.1%' : say(Math.round(share * 1000) / 10) + '%';

function read([args, wanted]: Fixture) {
  const [peak, total, blend, scores, values] = args as [number, number, number, number[], number[]];
  const [top, newTotal, newBlend] = wanted as [number, number, number];
  const high = Math.max(...scores);
  const own = scores.map(score => Math.exp(score - high));
  return {
    peak, total, blend, scores, values, top, newTotal, newBlend,
    before: blend / total,
    tile: sum(own.map((w, i) => w * values[i])) / sum(own),
    reading: newBlend / newTotal,
    oldShare: Math.min(1, Math.exp(peak - top) * total / newTotal),
  };
}
/** The reading a memory implies, or NaN when it implies none. */
const readingOf = (value: unknown) => {
  const [, total, blend] = three(value) ? value as number[] : [];
  const reading = blend / total;
  return Number.isFinite(reading) ? reading : NaN;
};

function Hall(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const tile = read(cases[selected]);
  const { peak, total, blend, scores, values, top, newTotal, newBlend, before, reading, oldShare } = tile;
  const check = checks?.[selected];
  const value = answer(check);
  const sent = three(value) && !check?.actual?.startsWith('A value') ? value as number[] : undefined;
  const mine = readingOf(sent);
  const points = [before, tile.tile, reading];
  const low = Math.min(...points);
  const high = Math.max(...points);
  const room = high - low > 1e-9 ? (high - low) * .15 : 1;
  const from = low - room;
  const to = high + room;
  const x = (v: number) => 14 + 102 * Math.max(0, Math.min(1, (v - from) / (to - from)));
  const off = mine < from || mine > to;
  const size = (share: number) => 2 + 7 * Math.sqrt(share);
  const inside = (at: number, half: number) => Math.max(half, Math.min(130 - half, at));
  const wide = Math.min(24, 118 / scores.length);
  const squeeze = (text: string) => text.length * 3.1 > wide - 4 ? wide - 4 : undefined;
  const reply = !check ? 'your needle waits' : Number.isNaN(mine) ? 'no reading came back'
    : 'yours ' + fmt(mine) + (off ? ', off the scale' : '');
  const label = 'The hall remembers peak ' + say(peak) + ', total ' + say(total) + ', blend ' + say(blend) + ', reading '
    + say(before) + '. A new tile holds ' + scores.map((score, i) => 'score ' + say(score) + ' with value ' + say(values[i])).join(', ')
    + '. After it, the old scores carry ' + percent(oldShare) + ' of the weight and the new tile ' + percent(1 - oldShare)
    + ', so the reading belongs at ' + say(reading) + '. '
    + (!check ? 'Not cast yet.' : Number.isNaN(mine) ? 'Your spell gives no reading.' : 'Your memory reads ' + apart(mine, reading) + '.');
  const facts: [string, number, number, number][] = [
    ['peak', peak, top, sent?.[0] ?? NaN], ['total', total, newTotal, sent?.[1] ?? NaN],
    ['blend', blend, newBlend, sent?.[2] ?? NaN], ['reading', before, reading, mine],
  ];
  const cells: Cell[][] = facts.map(([, was, need, got]) => [
    { text: fmt(was), tone: 'dim', shade: .2 },
    { text: fmt(need), tone: 'dim', shade: .2 },
    Number.isFinite(got) ? { text: apart(got, need), tone: close(got, need) ? 'good' : 'bad', shade: .55 }
      : { text: check ? '?' : '·', tone: 'dim', shade: .2 },
  ]);

  return <Frame {...props} label="Tiles"
    keys="A reading is blend ÷ total. Each ball sits at one part’s own reading and grows with its weight. The gold wedge is where they balance."
    detail={([args]) => <>peak {say(Number(args[0]))}<br />new {(args[3] as number[]).map(say).join(', ')}</>}>
    <svg className="r7a-hall" viewBox="0 0 130 98" role="img" aria-label={label}>
      <text className="r7a-start" x="6" y="7">the new tile</text>
      {scores.map((score, i) => <g key={i} className="r7a-tile">
        <rect x={6 + i * wide + .6} y="10" width={wide - 1.2} height="19" rx="2" />
        <text x={6 + i * wide + wide / 2} y="17.500" textLength={squeeze('s ' + say(score))}
          lengthAdjust="spacingAndGlyphs">s {say(score)}</text>
        <text className="r7a-worth" x={6 + i * wide + wide / 2} y="26" textLength={squeeze('v ' + say(values[i]))}
          lengthAdjust="spacingAndGlyphs">v {say(values[i])}</text>
      </g>)}
      <path className="r7a-beam" d="M8 63H122" />
      <circle className={'r7a-ball old' + (oldShare < .001 ? ' faded' : '')} cx={x(before)} cy={63 - size(oldShare)} r={size(oldShare)} />
      <circle className="r7a-ball fresh" cx={x(tile.tile)} cy={63 - size(1 - oldShare)} r={size(1 - oldShare)} />
      <text className="r7a-old-name" x={inside(x(before), 22)} y="36.500">memory {percent(oldShare)}</text>
      <text className="r7a-new-name" x={inside(x(tile.tile), 22)} y="44">tile {percent(1 - oldShare)}</text>
      <path className="r7a-wedge" d={'M' + x(reading) + ' 64l5 7h-10z'} />
      <text className="r7a-wedge-name" x={inside(x(reading), 24)} y="80">needs {say(reading)}</text>
      {Number.isFinite(mine) && <path className={check?.ok ? 'r7a-needle' : 'r7a-needle missed'} d={'M' + x(mine) + ' 53V71'} />}
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')}
        x={Number.isFinite(mine) ? inside(x(mine), reply.length * 1.9) : 65} y="91">{reply}</text>
    </svg>
    <Matrix label={'The memory before, as needed and as you sent it. ' + facts.map(([name, was, need, got]) =>
      name + ': before ' + fmt(was) + ', needed ' + fmt(need) + ', yours ' + (Number.isFinite(got) ? apart(got, need) : 'none')).join('. ') + '.'}
      rows={facts.map(([name]) => name)} cols={['before', 'needed', 'yours']} cells={cells} />
  </Frame>;
}

export const hall: Replay = {
  score: 'tiles are added right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    // A set arrives as a list too, in an order of its own, so the type name has to rule it out.
    const problem = unusable(check, value => three(value) && !check.actual?.startsWith('A value'),
      'a list of three numbers: peak, total and blend');
    if (problem) return problem;
    const { peak, scores, top, newTotal, newBlend, reading } = read(cases[index]);
    const told = (top > peak
      ? 'The peak rises from ' + say(peak) + ' to ' + say(top) + ', so the old total and blend shrink by a factor of exp(old peak − new peak), here '
        + say(Math.exp(peak - top)) + '.'
      : 'No new score (' + scores.map(say).join(', ') + ') beats the peak of ' + say(peak) + ', so the old sums stay as they are.')
      + ' The reading, blend ÷ total, should be ' + say(reading) + '.';
    if (check.ok) return told + ' Yours matches.';
    const [gotPeak, gotTotal, gotBlend] = check.value as number[];
    const mine = readingOf(check.value);
    if (Number.isNaN(mine)) return told + ' Your total is ' + fmt(gotTotal) + ', so there is no reading to take.';
    if (close(mine, reading)) {
      return told + ' Your reading matches, but the memory should hold peak ' + fmt(top) + ', total ' + fmt(newTotal)
        + ' and blend ' + fmt(newBlend) + '. Yours holds ' + apart(gotPeak, top) + ', ' + apart(gotTotal, newTotal) + ' and '
        + apart(gotBlend, newBlend) + '.';
    }
    const wrong = ([['total', gotTotal, newTotal], ['blend', gotBlend, newBlend]] as [string, number, number][])
      .filter(([, got, need]) => !close(got, need));
    if (!wrong.length) return told + ' Yours reads ' + apart(mine, reading) + ', just outside the tolerance.';
    return told + ' Yours reads ' + apart(mine, reading) + ', from '
      + wrong.map(([name, got, need]) => name + ' ' + apart(got, need)).join(' and ') + ', where '
      + wrong.map(([, , need]) => fmt(need)).join(' and ') + (wrong.length > 1 ? ' are' : ' is') + ' needed.';
  },
  View: Hall,
};
