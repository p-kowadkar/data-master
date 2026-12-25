import { Frame, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

const PITCH = 12;
const STEP = 13;

function read([[wall, stencil, stride, pad], wanted]: Fixture) {
  const tiles = wall as number[];
  const blanks = Array<number>(Number(pad)).fill(0);
  return {
    wall: tiles, stencil: stencil as number[], stride: Number(stride), pad: Number(pad),
    row: [...blanks, ...tiles, ...blanks], wanted: wanted as number[],
  };
}
// The same tolerance as the checker, so a number is never called right here and wrong there.
const same = (got: unknown, want: number) => Math.abs(num(got) - want) <= Math.max(1e-8, 1e-7 * Math.abs(want));
/** The checker passes on at most this many entries of a list. */
const CUT = 64;
const many = (count: number, word: string) => count + ' ' + word + (count === 1 ? '' : 's');
const spaced = (values: number[]) => values.map(say).join(' ');
const listed = (values: unknown[]) => values.length
  ? values.slice(0, 10).map(value => show(value, 8)).join(', ') + (values.length > 10 ? ', …' : '') : 'an empty list';

/** What came back against what was due. Three decimals can hide a difference the checker sees. */
const against = (got: unknown, want: number, verb: string) => show(got, 12) === say(want)
  ? ' is very slightly off ' + say(want) + '.' : ' ' + verb + 's ' + show(got, 12) + ' where it should ' + verb + ' ' + say(want) + '.';

function Mural(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { wall, stencil, stride, pad, row, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const sent = Array.isArray(value) ? value as unknown[] : undefined;
  const size = stencil.length;
  const top = Math.max(1, ...wall.map(Math.abs));
  const grid = Math.max(row.length, size) * PITCH;
  const width = Math.max(120, grid + 52);
  const left = (width - grid - 52) / 2 + 2;
  const rows = Math.max(1, wanted.length);
  const extra = sent ? Math.max(0, sent.length - wanted.length) : 0;
  const height = 27 + rows * STEP + (extra ? 11 : 0);
  const tone = (j: number) => !check ? 'cool' : !sent ? 'bad'
    : (wanted.length ? same(sent[j], wanted[j]) : !sent.length) ? 'good' : 'bad';
  const yours = (j: number) => !sent ? '?' : !wanted.length ? (sent.length ? many(sent.length, 'score') : '[ ]')
    : j < sent.length ? show(sent[j], 6) : 'none';
  const label = 'A mural reading ' + spaced(wall) + ' with ' + many(pad, 'blank tile') + ' on each end. The stencil '
    + spaced(stencil) + ' moves ' + many(stride, 'tile') + ' at a time and '
    + (wanted.length ? 'stops ' + many(wanted.length, 'time') + '. Scores needed: ' + wanted.map(say).join(', ') + '. '
      : 'never fits, so the list should be empty. ')
    + (!check ? 'Cast to see your scores.' : sent ? 'Your spell sent ' + listed(sent) + '.' : 'Your spell sent no list.');
  return <Frame {...props} label="Murals" wide keys="Dashed tiles are the blank padding. Each row below is one stop of the stencil."
    detail={([[tiles, marks, step, blank]]) => <>wall {(tiles as number[]).join(' ')}<br />
      stencil {(marks as number[]).join(' ')}<br />stride {String(step)} · pad {String(blank)}</>}>
    <svg className="mural-wall" viewBox={'0 0 ' + width + ' ' + height} style={{ maxWidth: width * 2.8 }} role="img" aria-label={label}>
      <g transform={'translate(' + left + ' 0)'}>
        <text className="mural-head" x={grid + 15} y="7">needs</text>
        <text className="mural-head" x={grid + 38} y="7">yours</text>
        {row.map((tile, i) => {
          const blank = i < pad || i >= pad + wall.length;
          return <g key={i}>
            <rect className={blank ? 'mural-blank' : 'mural-bed'} x={i * PITCH} y="10" width="11" height="12" rx="1.5" />
            {!blank && tile !== 0 && <rect className="mural-paint" x={i * PITCH} y="10" width="11" height="12" rx="1.5"
              fillOpacity={.25 + .55 * Math.abs(tile) / top} />}
            <text x={i * PITCH + 5.5} y="18.3">{say(tile)}</text>
          </g>;
        })}
        {Array.from({ length: rows }, (_, j) => <g key={j}>
          <g className={'mural-stencil tone-' + (wanted.length ? tone(j) : 'dim')}>
            {stencil.map((mark, i) => <g key={i}>
              <rect x={(j * stride + i) * PITCH + .5} y={26 + j * STEP} width="10" height="11" rx="1.5" />
              <text x={(j * stride + i) * PITCH + 5.5} y={33.8 + j * STEP}>{say(mark)}</text>
            </g>)}
          </g>
          <text className="mural-needs" x={grid + 15} y={34 + j * STEP}>{wanted.length ? say(wanted[j]) : '[ ]'}</text>
          <text className={'mural-yours tone-' + tone(j)} x={grid + 38} y={34 + j * STEP}>{yours(j)}</text>
        </g>)}
        {extra > 0 && wanted.length > 0 && <text className="mural-wide" x="0" y={33 + rows * STEP}>
          {sent && sent.length >= CUT ? 'far too many scores' : 'plus ' + many(extra, 'score') + ' too many'}
        </text>}
      </g>
    </svg>
  </Frame>;
}

export const tracks: Replay = {
  score: 'murals scanned right.',
  // The mark on the last stone, which only the right-hand blank lets the stencil reach.
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return the scores as a list.';
    const problem = unusable(check, Array.isArray, 'a list of scores, one for each stop');
    if (problem) return problem;
    const { wall, stencil, stride, pad, row, wanted } = read(cases[index]);
    const laid = pad ? 'With pad ' + pad + ' the ' + wall.length + '-tile wall becomes ' + row.length + ' tiles'
      : 'With no padding the wall stays ' + many(row.length, 'tile');
    const truth = wanted.length
      ? laid + ', so a ' + stencil.length
        + '-tile stencil at stride ' + stride + ' stops ' + many(wanted.length, 'time') + ' and scores ' + listed(wanted) + '.'
      : 'The stencil is ' + stencil.length + ' tiles and the padded wall only ' + row.length + ', so there is no stop and the list is empty.';
    if (check.ok) return truth + ' Your spell did just that.';
    const sent = check.value as unknown[];
    const wrong = wanted.findIndex((score, i) => i < sent.length && !same(sent[i], score));
    const fault = sent.length >= CUT ? 'Yours gives far too many scores.' : wrong >= 0 ? 'Your stop ' + (wrong + 1) + against(sent[wrong], wanted[wrong], 'score')
      : sent.length < wanted.length ? 'Yours gives only ' + many(sent.length, 'score') + ', so it never reaches the last '
        + (wanted.length - sent.length === 1 ? 'stop' : many(wanted.length - sent.length, 'stop')) + '.'
        : 'Yours gives ' + many(sent.length, 'score') + ', which is ' + (sent.length - wanted.length) + ' too many.';
    return truth + ' ' + fault;
  },
  View: Mural,
};
