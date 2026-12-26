import { Frame, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';

const read = ([[diffs, k], wanted]: Fixture) => ({ diffs: diffs as number[], k: k as number, wanted: wanted as number[] });

/** The frame numbers a spell sent, or undefined unless every entry is a frame of this clip. */
const frames = (value: unknown, n: number) => Array.isArray(value)
  && value.every(i => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < n) ? value as number[] : undefined;
const and = (items: (number | string)[]) => items.length < 2 ? items.join('')
  : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
const named = (items: number[]) => (items.length === 1 ? 'frame ' : 'frames ') + and(items);
/** 1st, 2nd and so on, for the few cells that are drawn. */
const place = (i: number) => i + 1 + (['st', 'nd', 'rd'][i] ?? 'th');
/** The frames that an evenly spaced sampler would keep. */
const spaced = (n: number, k: number) => Array.from({ length: k }, (_, i) => Math.floor(i * n / k));

const WIDE = 150;
const CELL = 24;
const GAP = 5;
const ROW = 41;
const PER_ROW = 5;
const DRAWN = 12;

function Film(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { diffs, k, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const n = diffs.length;
  const step = Math.min(22, (WIDE - 8) / n);
  const left = (WIDE - step * n) / 2;
  const middle = (i: number) => left + step * (i + .5);
  const top = Math.max(1, ...diffs);
  const sent = Array.isArray(check?.value) ? check.value as unknown[] : undefined;
  const isFrame = (value: unknown): value is number => frames([value], n) !== undefined;
  const even = spaced(n, k);

  // One film cell for each thing the spell handed over, in the order it handed them over.
  const cells = !check ? Array.from({ length: k }, () => ({ text: '', tone: 'dim' as Tone, empty: true, back: false }))
    : sent ? sent.slice(0, DRAWN).map((value, j) => {
      const earlier = sent.slice(0, j);
      const back = isFrame(value) && earlier.some(other => isFrame(other) && other > value);
      const wrong = !check.ok && (!isFrame(value) || back || !wanted.includes(value) || earlier.includes(value));
      return { text: isFrame(value) ? String(value) : show(value, 5), tone: (wrong ? 'bad' : 'good') as Tone, empty: false, back };
    }) : [{ text: '?', tone: 'bad' as Tone, empty: true, back: false }];
  // Room that a list left unfilled shows as an empty slot, so a short answer is visible.
  const unfilled = sent && !check?.ok ? Math.max(0, k - sent.length) : 0;
  for (let j = 0; j < unfilled; j++) cells.push({ text: '', tone: 'bad', empty: true, back: false });
  const hidden = sent ? Math.max(0, sent.length - DRAWN) : 0;
  const rows = Math.max(1, Math.ceil(cells.length / PER_ROW));
  const height = 84 + rows * ROW + (hidden ? 9 : 0);

  const list = sent && frames(sent, n);
  const backward = list?.findIndex((value, j) => j > 0 && value < list[j - 1]) ?? -1;
  const said = !check ? 'Cast to fill the film strip.'
    : list ? (!list.length ? 'Your spell hands over no frames.' : 'Your spell hands over ' + named(list.slice(0, DRAWN))
      + (list.length > DRAWN ? ' and more' : '')
      + (list.length === 1 ? ', and the model reads just that one.' : ', and the model reads them in that order.')
      + (backward > 0 ? ' Frame ' + list[backward] + ' is read after frame ' + list[backward - 1] + ', though it happened earlier.' : ''))
      : sent ? 'Your spell sent a list holding things that are not frames of this clip: ' + show(sent, 60) + '.'
        : 'Your spell sent no list of frames.';
  const spare = !unfilled ? '' : unfilled === 1 ? ' One slot stays empty.' : ' ' + unfilled + ' slots stay empty.';
  const label = 'How much each frame changed, from frame 0: ' + diffs.join(', ') + '. Room for ' + (k === 1 ? 'one frame' : k + ' frames')
    + '. Even spacing would keep ' + named(even) + '. ' + said + spare;

  return <Frame {...props} label="Clips" wide
    keys="Bars show how much each frame changed. Gold triangles mark what even spacing would keep. The strip is read left to right, and coral marks a wrong frame or one read out of turn."
    detail={fixture => <>{read(fixture).diffs.join(' ')}<br />keep {read(fixture).k}</>}>
    <svg className="frames-film" viewBox={'0 0 ' + WIDE + ' ' + height} style={{ maxWidth: 460 }} role="img" aria-label={label}>
      <text className="frames-title" x="4" y="8">change in each frame</text>
      <path className="frames-base" d={'M' + left + ' 52H' + (left + step * n)} />
      {diffs.map((diff, i) => {
        const high = Math.max(0, diff / top * 30);
        const kept = list?.includes(i);
        const tone = kept ? wanted.includes(i) ? 'good' : 'bad' : 'cool';
        return <g key={i} className={'tone-' + tone}>
          <rect className={'frames-bar' + (kept ? ' kept' : '')} x={middle(i) - step * .3} y={52 - high} width={step * .6} height={high} />
          <text className="frames-value" x={middle(i)} y={49 - high}>{diff}</text>
          <text x={middle(i)} y="62">{i}</text>
          {kept && <rect className="frames-pick" x={middle(i) - 6} y="55" width="12" height="10" rx="2" />}
        </g>;
      })}
      {even.map(i => <path key={i} className="frames-even" d={'M' + middle(i) + ' 66l3.4 5h-6.8z'} />)}
      <text className="frames-title" x="4" y="83">{check ? 'what the model reads' : 'the model will read'}</text>
      {cells.map((cell, j) => {
        const row = Math.floor(j / PER_ROW);
        const x = (WIDE - PER_ROW * CELL - (PER_ROW - 1) * GAP) / 2 + (j % PER_ROW) * (CELL + GAP);
        const y = 88 + row * ROW;
        return <g key={j}>
          <g className={'frames-cell tone-' + cell.tone + (cell.empty ? ' empty' : '')}>
            <rect x={x} y={y} width={CELL} height="24" rx="2" />
            {[0, 1, 2, 3].map(h => <g key={h}>
              <rect className="frames-hole" x={x + 2.5 + h * 5.4} y={y + 2} width="3" height="2.4" />
              <rect className="frames-hole" x={x + 2.5 + h * 5.4} y={y + 19.6} width="3" height="2.4" />
            </g>)}
            <text className={cell.text.length > 3 ? 'frames-long' : undefined} x={x + CELL / 2} y={y + 15.2}>{cell.text}</text>
            {(!check || sent) && <text className="frames-order" x={x + CELL / 2} y={y + 32.5}>{place(j)}</text>}
          </g>
          {j % PER_ROW > 0 && <path className={'frames-next tone-' + (cell.back ? 'bad' : 'dim')}
            d={'M' + (x - 3.8) + ' ' + (y + 9) + 'l2.8 3l-2.8 3'} />}
        </g>;
      })}
      {hidden > 0 && <text x={WIDE / 2} y={height - 3}>+ {hidden} more</text>}
    </svg>
  </Frame>;
}

export const filmStrip: Replay = {
  score: 'clips play the right way.',
  explain(index, cases, checks) {
    const { diffs, k, wanted } = read(cases[index]);
    const check = checks[index];
    const n = diffs.length;
    const problem = unusable(check, value => frames(value, n) !== undefined, 'a list of frame numbers from this clip');
    if (problem) return problem;
    const truth = 'The ' + (k === 1 ? 'frame' : k + ' frames') + ' to keep here: ' + named(wanted)
      + (k === 1 ? '.' : ', read in that order.');
    if (check.ok) {
      const even = spaced(n, k);
      const lost = wanted.filter(frame => diffs[frame] > 0 && !even.includes(frame));
      return truth + ' Yours did just that.' + (lost.length ? ' Even spacing would have missed ' + named(lost) + '.' : '');
    }
    const got = check.value as number[];
    if (got.length !== k) return truth + ' Your spell hands over ' + got.length + (got.length === 1 ? ' frame' : ' frames')
      + ', but it has room for exactly ' + k + '.';
    const twice = got.find((frame, i) => got.indexOf(frame) !== i);
    if (twice !== undefined) return truth + ' Your spell hands over frame ' + twice + ' more than once.';
    const missed = wanted.filter(frame => !got.includes(frame)).sort((a, b) => diffs[b] - diffs[a])[0];
    if (missed !== undefined) {
      const extra = got.filter(frame => !wanted.includes(frame)).sort((a, b) => diffs[a] - diffs[b])[0];
      return truth + (diffs[extra] === diffs[missed]
        ? ' Frames ' + and([missed, extra].sort((a, b) => a - b)) + ' changed equally, so the earlier one, ' + missed + ', is the one to keep.'
        : ' Yours dropped frame ' + missed + ', which changed by ' + diffs[missed] + ', and kept frame ' + extra
          + ', which changed by only ' + diffs[extra] + '.');
    }
    const at = got.findIndex((frame, i) => i > 0 && frame < got[i - 1]);
    return truth + (at > 0 ? ' Yours kept the right frames but hands over frame ' + got[at - 1] + ' before frame ' + got[at]
      + ', so the model sees that part backward.' : ' Yours differs from that.');
  },
  View: Film,
};
