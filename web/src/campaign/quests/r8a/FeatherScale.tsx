import { Bars, list, num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Scene, blank, close, count, drawn, exact, fmt, fmtAll, seen } from './shared';

function read([args, wanted]: Fixture) {
  const [weights, words, sizes, bound] = args as [number[], number[][], number[], number];
  const [size, back] = wanted as [number, number[]];
  return { weights, words, sizes, bound, size, back };
}
const chunks = (values: number[], size: number) =>
  Array.from({ length: Math.ceil(values.length / size) }, (_, i) => values.slice(i * size, (i + 1) * size));
const topOf = (block: number[]) => Math.max(...block.map(Math.abs));
/** A block's own step, short: 0.0039 rather than 0.004. */
const stepOf = (block: number[]) => String(+(topOf(block) / 127).toPrecision(2));
const readBack = (weights: number[], size: number) => chunks(weights, size)
  .flatMap(block => block.map(w => Math.round(w / (topOf(block) / 127)) * (topOf(block) / 127)));
/** How far the read-back weights move the output for the word x. */
const missOf = (weights: number[], back: number[], x: number[]) =>
  Math.abs(weights.reduce((sum, w, i) => sum + (back[i] - w) * x[i], 0));
/** The size and weights the spell sent, as far as it sent them. */
function sentPair(check?: WorkshopCheck) {
  const pair = list(drawn(check));
  return pair.length === 2 ? { size: num(pair[0]), back: list(pair[1]).map(num) } : { size: NaN, back: [] as number[] };
}

/** Each weight against what came back, block by block, then how far each word moves. */
function Balance(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const load = read(cases[selected]);
  const { weights, words, sizes, bound, back } = load;
  const check = checks?.[selected];
  const sent = sentPair(check);
  const n = weights.length;
  const chosen = sizes.includes(sent.size) ? sent.size : undefined;
  const blocks = chunks(weights, chosen ?? n);
  const complete = sent.back.length === n && sent.back.every(value => !Number.isNaN(value));
  const misses = words.map(x => complete ? missOf(weights, sent.back, x) : NaN);
  let y = 3;
  const layout = blocks.map(block => {
    const head = y + 6;
    const rows = block.map((_, j) => head + 7 + j * 8.5);
    y = head + 3 + block.length * 8.5 + 3;
    return { head, rows };
  });
  const label = 'Weights ' + fmtAll(weights) + ', sizes to try ' + sizes.join(', ') + ', bound ' + fmt(bound) + '. '
    + words.map((x, i) => 'Word ' + (i + 1) + ' is ' + x.join(' ') + '.').join(' ')
    + (!check ? ' Nothing is cast yet.' : Number.isNaN(sent.size) ? ' Your spell sent no size.'
      : ' Your spell picks ' + (sent.size ? 'blocks of ' + fmt(sent.size) : 'nothing') + (complete ? ' and reads back ' + fmtAll(sent.back) : '') + '.');
  const place = (share: number) => 57 + 27 * Math.max(-1.12, Math.min(1.12, share));

  return <Scene {...props} label="Loads"
    keys="A hollow ring is the true weight, a dot is what your spell read back. A marked line on a bar is the limit."
    detail={fixture => { const item = read(fixture); return <>{fmtAll(item.weights)}<br />
      sizes {item.sizes.join(' ')}, bound {fmt(item.bound)}</>; }}
    verdict={(fixture, result) => {
      const none = blank(result);
      if (none) return none;
      if (result.ok) return read(fixture).size ? 'Blocks of ' + read(fixture).size : 'No size fits';
      const mine = sentPair(result).size;
      return Number.isNaN(mine) ? 'Wrong shape' : mine !== read(fixture).size ? (mine ? 'Picked ' + fmt(mine) : 'Picked none') : 'Wrong read';
    }}>
    <svg className="r8a-svg" viewBox={'0 0 120 ' + (y + 1)} role="img" aria-label={label}>
      <rect className="r8a-bg" x=".5" y=".5" width="119" height={y} rx="4" />
      {blocks.map((block, b) => {
        const first = b * (chosen ?? n);
        const top = topOf(block) || 1;
        return <g key={b}>
          <text className="r8a-warm" x="57" y={layout[b].head} textAnchor="middle">
            {chosen === undefined ? 'one step ' + stepOf(block) : 'block ' + (b + 1) + ', step ' + stepOf(block)}
          </text>
          {block.map((w, j) => {
            const at = layout[b].rows[j];
            const got = sent.back[first + j] ?? NaN;
            const tone = close(got, back[first + j] ?? NaN) ? ' good' : ' bad';
            return <g key={j}>
              <text x="24" y={at + 2} textAnchor="end">{fmt(w)}</text>
              <path className="r8a-axis" d={'M30 ' + at + 'H84M57 ' + (at - 2.5) + 'v5'} />
              <circle className="r8a-ring" cx={place(w / top)} cy={at} r="2.8" />
              {!Number.isNaN(got) && <circle className={'r8a-dot' + tone} cx={place(got / top)} cy={at} r="1.7" />}
              {check && <text className={'r8a-value' + tone} x="92" y={at + 2}>{fmt(got)}</text>}
            </g>;
          })}
        </g>;
      })}
    </svg>
    <Bars label={'How far each word moves, against the bound of ' + fmt(bound) + '. '
      + misses.map((miss, i) => 'Word ' + (i + 1) + ': ' + (Number.isFinite(miss) ? fmt(miss) : 'not read') + '.').join(' ')}
      max={Math.max(bound * 2, ...misses.filter(Number.isFinite))}
      rows={misses.map((miss, i) => ({ name: 'word ' + (i + 1) + ' miss', value: miss, goal: bound,
        tone: miss <= bound ? 'good' : 'bad', text: Number.isFinite(miss) ? fmt(miss) : '·' }))} />
  </Scene>;
}

export const feather: Replay = {
  score: 'bags are packed right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'a pair: [size, read-back weights]');
    if (problem) return problem;
    const { weights, words, sizes, bound, size, back } = read(cases[index]);
    const n = weights.length;
    const worstOf = (s: number) => words.reduce((worst, x, i) => {
      const miss = missOf(weights, readBack(weights, s), x);
      return miss > worst.miss ? { miss, word: i + 1 } : worst;
    }, { miss: -1, word: 0 });
    const story = size ? 'Blocks of ' + size + ' are the first that work, with a largest miss of ' + fmt(worstOf(size).miss) + ' against a bound of ' + fmt(bound) + '.'
      : 'No size works: ' + sizes.map(s => 'blocks of ' + s + ' miss by ' + fmt(worstOf(s).miss)).join(', ') + ', over the bound of ' + fmt(bound) + '.';
    if (check.ok) return story + ' Yours agrees.';
    const sent = sentPair(check);
    if (Number.isNaN(sent.size)) return story + ' Yours sent ' + seen(check.value, 40) + '. The size comes first, as a number.';
    if (sent.size !== size) {
      if (!sent.size) return story + ' Yours says nothing works.';
      if (!sizes.includes(sent.size)) return story + ' Yours picks ' + fmt(sent.size) + ', which is not one of the sizes.';
      const worst = worstOf(sent.size);
      if (worst.miss > bound) {
        const each = readBack(weights, sent.size).map((got, at) => Math.abs((got - weights[at]) * words[worst.word - 1][at]));
        return story + ' Yours picks ' + sent.size + ', but word ' + worst.word + ' misses by ' + fmt(worst.miss) + ', over ' + fmt(bound) + '. '
          + (Math.max(...each) <= bound ? 'No single weight does that: the errors inside one word add up.' : 'Check every word, each block with its own step.');
      }
      return story + ' Yours picks ' + sent.size + ', which works, but an earlier size in the list works too.';
    }
    if (!size) return story + ' Return [0, []].';
    if (sent.back.length !== n) return story + ' Yours reads back ' + count(sent.back.length, 'weight') + '. Return one flat list of ' + n + '.';
    const i = back.findIndex((value, at) => !close(sent.back[at], value));
    if (i < 0) return story + ' Return plain lists, with each weight in its own place.';
    const block = chunks(weights, size)[Math.floor(i / size)];
    const got = sent.back[i];
    return story + ' The weight ' + fmt(weights[i]) + ' sits in a block with step ' + stepOf(block) + ' and should read back as '
      + (fmt(got) === fmt(back[i]) ? exact(back[i]) : fmt(back[i])) + '. Yours gives ' + (fmt(got) === fmt(back[i]) ? exact(got) : fmt(got)) + '.';
  },
  View: Balance,
};
