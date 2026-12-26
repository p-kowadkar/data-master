import { Bars, Frame, Matrix, list, num, say, show, unusable } from '../../kit';
import type { Cell } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { apart, close, fmt, isNumber, sum } from './shared';

type Press = { n: number; g: number; name: string };
const name = (i: number) => 'ABCDEFGH'[i] ?? String(i + 1);
function read([args, wanted]: Fixture) {
  const [counts, grads, limit] = args as [number[], number[][], number];
  const size = grads[0].length;
  return {
    counts, grads, limit, size, wanted: wanted as number[] | null,
    /** How many numbers each press ships in the ring all-reduce, idle presses included. In fp16 each one is 2 bytes. */
    ships: 2 * size * (counts.length - 1) / counts.length,
  };
}
const pages = (n: number) => say(n) + (n === 1 ? ' example' : ' examples');
/** The first entry the spell got wrong, so the beam shows where the trouble is. */
const worst = (sent: unknown[], wanted: number[] | null) =>
  Math.max(0, wanted ? wanted.findIndex((value, j) => !close(num(sent[j]), value)) : 0);

/** A beam marked in gradient values. Each working press sits at its mean, taller for more examples. */
function Beam({ presses, wanted, sent, ok, cast, note }: {
  presses: Press[]; wanted: number; sent: number; ok: boolean; cast: boolean; note: string;
}) {
  const busy = presses.filter(press => press.n > 0);
  const idle = presses.filter(press => press.n <= 0);
  const marks = [wanted, ...busy.map(press => press.g)].filter(Number.isFinite);
  let low = Math.min(...marks);
  let high = Math.max(...marks);
  if (high - low < 1e-9) { low -= 1; high += 1; }
  // A pivot a little past the presses stretches the beam to fit. One far away would squash them all together.
  const span = high - low;
  if (sent >= low - span / 2 && sent <= high + span / 2) { low = Math.min(low, sent); high = Math.max(high, sent); }
  const place = (value: number) => 18 + 94 * (value - low) / (high - low);
  const at = (value: number) => Math.max(10, Math.min(120, place(value)));
  const set = !Number.isNaN(sent);
  const off = set && (place(sent) < 9 || place(sent) > 121);
  const pivot = set ? at(sent) : 65;
  // Positive turns clockwise, so the right end sinks when the weight lies to the right of the pivot.
  // The far end of the beam stops at the ground.
  const steepest = Math.min(11, Math.asin(Math.min(1, 19 / Math.max(pivot - 8, 122 - pivot))) * 180 / Math.PI);
  const tilt = !set || ok || !Number.isFinite(wanted) ? 0
    : Math.sign(wanted - sent) * Math.max(4, Math.min(steepest, Math.abs(wanted - sent) / (high - low) * 30));
  const biggest = Math.max(1, ...presses.map(press => press.n));
  const stacked: { x: number; top: number }[] = [];
  const boxes = busy.map(press => {
    const x = at(press.g);
    const height = 7 + 9 * press.n / biggest;
    const base = stacked.filter(other => Math.abs(other.x - x) < 10).reduce((top, other) => Math.max(top, other.top), 0);
    stacked.push({ x, top: base + height });
    return { ...press, x, height, base };
  });
  // The numbers along the ground, one per distinct mean, dropped a row where they would collide.
  const labels: { x: number; row: number; text: string }[] = [];
  [...new Set(busy.map(press => press.g))].sort((a, b) => a - b).forEach(g => {
    const x = at(g);
    let row = 0;
    while (row < 2 && labels.some(other => other.row === row && Math.abs(other.x - x) < 11)) row++;
    labels.push({ x, row, text: fmt(g) });
  });
  const tone = !cast ? 'cool' : ok ? 'good' : 'bad';
  const lean = tilt > 0 ? 'the right end sags' : tilt < 0 ? 'the left end sags' : 'it rests level';
  const label = 'A beam marked in gradient values, ' + note + '. '
    + presses.map(press => 'Press ' + press.name + (press.n > 0 ? ' saw ' + pages(press.n) + ' with mean ' + say(press.g)
      : ' is idle with 0 examples and the number ' + say(press.g) + ', so it is off the beam') + '.').join(' ')
    + (!cast ? ' Cast to set the pivot.' : set ? ' Your pivot is at ' + fmt(sent) + (off ? ', past the end of this scale' : '') + ', so ' + lean + '.'
      : ' Your answer sets no pivot.');
  const read = !cast ? note : !Number.isFinite(wanted) ? (ok ? 'held back, as it must be' : 'over the limit: return None')
    : !set ? 'no pivot, needs ' + fmt(wanted)
      : 'pivot ' + apart(sent, wanted)[0] + (ok ? ', level' : (off ? ' (far off)' : '') + ', needs ' + apart(sent, wanted)[1]);

  return <svg className="r5b-scale" viewBox="0 0 130 92" role="img" aria-label={label}>
    <rect className="r5b-night" x=".5" y=".5" width="129" height="91" rx="4" />
    {idle.map((press, i) => <g key={press.name}>
      <rect className="r5b-press idle" x={6 + i * 12} y="5" width="10" height="9" rx="1" />
      <text className="r5b-letter" x={11 + i * 12} y="11.500">{press.name}</text>
    </g>)}
    {idle.length > 0 && <text className="r5b-idle" x={8 + idle.length * 12} y="11.500">idle</text>}
    <path className="r5b-ground" d="M6 70H124" />
    {cast && Number.isFinite(wanted) && <path className="r5b-balance" d={'M' + at(wanted) + ' 53V70'} />}
    {set ? <path className={'r5b-pivot tone-' + tone} d={'M' + pivot + ' 51.500L' + (pivot - 7) + ' 70H' + (pivot + 7) + 'Z'} />
      : <path className="r5b-rest" d="M12 51.500h8V70h-8zM110 51.500h8V70h-8z" />}
    <g transform={'rotate(' + tilt + ' ' + pivot + ' 50)'}>
      <path className="r5b-beam" d="M8 50H122" />
      {boxes.map(box => <g key={box.name}>
        <rect className="r5b-press" x={box.x - 5} y={49 - box.base - box.height} width="10" height={box.height} rx="1" />
        <text className="r5b-letter" x={box.x} y={49 - box.base - box.height / 2 + 2}>{box.name}</text>
      </g>)}
    </g>
    {labels.map((item, i) => <g key={i}>
      <path className="r5b-ground" d={'M' + item.x + ' 70v2'} />
      <text className="r5b-mean" x={item.x} y={76.500 + item.row * 4.800}>{item.text}</text>
    </g>)}
    <text className={'r5b-read tone-' + tone} x="65" y="89.500">{read}</text>
  </svg>;
}

/** What each press must ship against the limit, the beam for one entry, and every press's numbers. */
function Scale(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { counts, grads, limit, size, wanted, ships } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = list(check?.value);
  const j = worst(sent, wanted);
  const presses = counts.map((n, i) => ({ n, g: grads[i][j], name: name(i) }));
  const entries = Array.from({ length: size }, (_, k) => k);
  const answered: Cell[] = entries.map(k => {
    const value = num(sent[k]);
    return { text: fmt(value), tone: wanted && close(value, wanted[k]) ? 'good' : 'bad', shade: 1 };
  });
  const rows = [...counts.map((n, i) => name(i)), ...check ? ['needs', 'yours'] : []];
  const cells: Cell[][] = [
    ...counts.map((n, i): Cell[] => [
      { text: say(n), tone: 'dim' },
      ...grads[i].map((g): Cell => ({ text: say(g), tone: n > 0 ? 'cool' : 'dim' })),
    ]),
    ...check ? [
      [{ text: say(sum(counts)), tone: 'dim' } as Cell, ...entries.map((k): Cell => ({ text: wanted ? fmt(wanted[k]) : 'None', tone: 'warm' }))],
      [{ text: '', tone: 'dim' } as Cell, ...check.value === null
        ? entries.map((): Cell => ({ text: 'None', tone: wanted ? 'bad' : 'good', shade: 1 })) : answered],
    ] : [],
  ];

  return <Frame {...props} label="Print runs"
    keys="The bar is how many numbers each press ships, and the pale mark is the limit. On the beam, each working press sits at its own mean."
    detail={([args]) => <>saw {(args[0] as number[]).map(say).join(', ')}<br />limit {say(args[2] as number)}</>}>
    <Bars max={Math.max(1, ships, limit)} label={'Each press ships ' + say(ships) + ' numbers. The limit is ' + say(limit) + '.'}
      rows={[{ name: 'numbers each ships', value: ships, goal: limit, tone: ships > limit ? 'warm' : 'cool' }]} />
    <Beam presses={presses} wanted={wanted ? wanted[j] : NaN} sent={num(sent[j])} ok={!!check?.ok} cast={!!check} note={'entry ' + j} />
    <div className="r5b-entries">
      <Matrix label={'Examples and gradient entries for each press. ' + presses.map((press, i) =>
        'Press ' + press.name + ': ' + pages(press.n) + ', gradient ' + grads[i].map(say).join(', ') + '.').join(' ')}
        rows={rows} cols={['saw', ...entries.map(k => 'g' + k)]} cells={cells} />
    </div>
  </Frame>;
}

export const presses: Replay = {
  score: 'print runs shipped right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { counts, grads, limit, size, wanted, ships } = read(cases[index]);
    const road = 'Each press ships 2 × ' + size + ' × ' + (counts.length - 1) + '/' + counts.length + ' = ' + say(ships)
      + ' numbers, ' + (ships > limit ? 'over' : 'within') + ' the limit of ' + say(limit) + '.';
    if (check.value === null) return wanted ? road + ' The step can ship, but your spell returned None.'
      : road + ' The step cannot ship, and your spell held it back.';
    if (!wanted) return road + ' The step cannot ship, so return None, not ' + show(check.value, 30) + '.';
    const problem = unusable(check, Array.isArray, 'a list with one number per entry, or None');
    if (problem) return problem;
    const sent = list(check.value);
    if (check.ok) return road + ' Your spell joined every entry, each example counting once.';
    if (sent.length !== size) return 'Return one number for every entry of the gradient, ' + size + ' of them. Yours holds ' + sent.length + '.';
    const j = worst(sent, wanted);
    const busy = counts.map((n, i) => ({ n, g: grads[i][j] })).filter(press => press.n > 0);
    if (!isNumber(sent[j])) return 'Entry ' + j + ' should be a number, not ' + show(sent[j], 20) + '.';
    const value = num(sent[j]);
    const [got, needed] = apart(value, wanted[j]);
    const truth = 'Entry ' + j + ': (' + busy.map(press => say(press.n) + ' × ' + say(press.g)).join(' + ') + ') / '
      + say(sum(counts)) + ' = ' + needed + '.';
    const why = close(value, sum(busy.map(press => press.g)) / busy.length)
      ? ', a plain average of the working presses, where a small press gets the same say as a big one'
      : close(value, sum(grads.map(g => g[j])) / grads.length) ? ', a plain average of every press, so even an idle one gets a say'
        : close(value, sum(busy.map(press => press.n * press.g)) / counts.length) ? ', which divides by the presses and not by the examples' : '';
    return truth + ' Your spell sent ' + got + why + '.';
  },
  View: Scale,
};
