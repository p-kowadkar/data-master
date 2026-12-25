import { Frame, Matrix, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { apart, close, fmt, isNumber, sum } from './shared';

function read([args]: Fixture) {
  const [counts, means] = args as [number[], number[]];
  return counts.map((n, i) => ({ n, g: means[i], name: 'ABCDEFGH'[i] ?? String(i + 1) }));
}
const pages = (n: number) => say(n) + (n === 1 ? ' example' : ' examples');

/** A beam marked in gradient values. Each working press sits at its mean, taller for more examples. */
function Scale(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const presses = read(cases[selected]);
  const wanted = Number(cases[selected][1]);
  const check = checks?.[selected];
  const sent = num(answer(check));
  const busy = presses.filter(press => press.n > 0);
  const idle = presses.filter(press => press.n <= 0);
  const total = sum(busy.map(press => press.n));
  let low = Math.min(wanted, ...busy.map(press => press.g));
  let high = Math.max(wanted, ...busy.map(press => press.g));
  if (high - low < 1e-9) { low -= 1; high += 1; }
  // A pivot a little past the presses stretches the beam to fit. One far away would squash them all together.
  const span = high - low;
  if (sent >= low - span / 2 && sent <= high + span / 2) { low = Math.min(low, sent); high = Math.max(high, sent); }
  const place = (value: number) => 18 + 94 * (value - low) / (high - low);
  const at = (value: number) => Math.max(10, Math.min(120, place(value)));
  const cast = !!check && !Number.isNaN(sent);
  const off = cast && (place(sent) < 9 || place(sent) > 121);
  const pivot = cast ? at(sent) : 65;
  // Positive turns clockwise, so the right end sinks when the weight lies to the right of the pivot.
  // The far end of the beam stops at the ground.
  const steepest = Math.min(11, Math.asin(Math.min(1, 19 / Math.max(pivot - 8, 122 - pivot))) * 180 / Math.PI);
  const tilt = !cast || check.ok ? 0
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
  const tone = !check ? 'cool' : check.ok ? 'good' : 'bad';
  const lean = tilt > 0 ? 'the right end sags' : tilt < 0 ? 'the left end sags' : 'it rests level';
  const label = 'A beam marked in gradient values. '
    + presses.map(press => 'Press ' + press.name + (press.n > 0 ? ' saw ' + pages(press.n) + ' with mean ' + say(press.g)
      : ' is idle with 0 examples and the number ' + say(press.g) + ', so it is off the beam') + '.').join(' ')
    + (check ? cast ? ' The mean over every example is ' + say(wanted) + '. Your pivot is at ' + fmt(sent)
      + (off ? ', past the end of this scale' : '') + ', so ' + lean + '.'
      : ' Your answer sets no pivot.' : ' Cast to set the pivot.');
  return <Frame {...props} label="Print runs"
    keys="Each working press sits at its own mean, taller for more examples. The triangle is your pivot and the dashed post is where it has to stand."
    detail={fixture => <>saw {read(fixture).map(press => say(press.n)).join(', ')}<br />
      means {read(fixture).map(press => say(press.g)).join(', ')}</>}>
    <svg className="r5b-scale" viewBox="0 0 130 92" role="img" aria-label={label}>
      <rect className="r5b-night" x=".5" y=".5" width="129" height="91" rx="4" />
      {idle.map((press, i) => <g key={press.name}>
        <rect className="r5b-press idle" x={6 + i * 12} y="5" width="10" height="9" rx="1" />
        <text className="r5b-letter" x={11 + i * 12} y="11.500">{press.name}</text>
      </g>)}
      {idle.length > 0 && <text className="r5b-idle" x={8 + idle.length * 12} y="11.500">idle</text>}
      <path className="r5b-ground" d="M6 70H124" />
      {check && <path className="r5b-balance" d={'M' + at(wanted) + ' 53V70'} />}
      {cast ? <path className={'r5b-pivot tone-' + tone} d={'M' + pivot + ' 51.500L' + (pivot - 7) + ' 70H' + (pivot + 7) + 'Z'} />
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
      <text className={'r5b-read tone-' + tone} x="65" y="89.500">
        {!check ? 'the beam is waiting' : !cast ? 'no pivot to rest on' : 'pivot at ' + apart(sent, wanted)[0]
          + (check.ok ? ', level' : (off ? ' (far off)' : '') + ', needs ' + apart(sent, wanted)[1])}
      </text>
    </svg>
    <Matrix label={'Examples and mean for each press. ' + presses.map(press =>
      'Press ' + press.name + ': ' + say(press.n) + ', ' + say(press.g) + '.').join(' ')}
      rows={presses.map(press => press.name)} cols={check ? ['examples', 'mean', 'weight'] : ['examples', 'mean']}
      cells={presses.map(press => [
        { text: say(press.n), tone: 'dim', shade: .2 },
        { text: say(press.g), tone: press.n > 0 ? 'cool' : 'dim', shade: .2 },
        ...(check ? [{ text: say(Math.round(press.n / total * 1000) / 10) + '%', tone: 'warm' as const, shade: press.n / total }] : []),
      ])} />
  </Frame>;
}

export const presses: Replay = {
  score: 'print runs combined right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isNumber, 'one number, the mean gradient');
    if (problem) return problem;
    const all = read(cases[index]);
    const busy = all.filter(press => press.n > 0);
    const total = sum(busy.map(press => press.n));
    const sent = num(check.value);
    const [got, wanted] = apart(sent, Number(cases[index][1]));
    const truth = 'Every example counts once: (' + busy.map(press => say(press.n) + ' × ' + say(press.g)).join(' + ')
      + ') / ' + say(total) + ' = ' + wanted + '.';
    if (check.ok) return truth + ' The beam rests level.';
    const plain = (group: typeof all) => close(sent, sum(group.map(press => press.g)) / group.length);
    const why = plain(busy) ? ', which matches a plain average of the working presses’ means, where a small press gets the same say as a big one'
      : plain(all) ? ', which matches a plain average of every number, so even an idle press gets a say' : '';
    return truth + ' Your spell sent ' + got + why + '.';
  },
  View: Scale,
};
