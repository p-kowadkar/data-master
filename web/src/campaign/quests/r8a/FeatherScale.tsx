import { list, num } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Scene, blank, close, count, drawn, exact, fmt, fmtAll, seen, unreadable } from './shared';

const blocksOf = (fixture: Fixture) => fixture[0][0] as number[][];
const wantedOf = (fixture: Fixture) => fixture[1] as number[][];
const topOf = (block: number[]) => Math.max(...block.map(Math.abs));
/** A block's own step, short: 0.0039 rather than 0.004. */
const stepOf = (block: number[]) => String(+(topOf(block) / 127).toPrecision(2));

/** What the spell read back for weight j of block i, or NaN. */
const readOf = (check: WorkshopCheck | undefined, i: number, j: number) => num(list(list(drawn(check))[i])[j]);
/** One list per block, one entry per weight. */
const shaped = (value: unknown, blocks: number[][]) => list(value).length === blocks.length
  && blocks.every((block, i) => list(list(value)[i]).length === block.length);
const wrongCount = (fixture: Fixture, check: WorkshopCheck) => blocksOf(fixture).reduce((sum, block, i) =>
  sum + block.filter((_, j) => !close(readOf(check, i, j), wantedOf(fixture)[i][j])).length, 0);

/** Each block on its own line. A ring is the true weight and a dot is what came back. */
function Balance(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const blocks = blocksOf(cases[selected]);
  const wanted = wantedOf(cases[selected]);
  const check = checks?.[selected];
  let y = 9;
  const layout = blocks.map(block => {
    const head = y + 8;
    const rows = block.map((_, j) => head + 8 + j * 8.5);
    y = head + 4 + block.length * 8.5 + 2;
    return { head, rows };
  });
  const back = (value: number) => Number.isNaN(value) ? 'no number' : fmt(value);
  const label = 'Each weight against what your spell read back. ' + blocks.map((block, i) =>
    'Block ' + (i + 1) + ', which needs step ' + stepOf(block) + ': ' + (check
      ? block.map((w, j) => fmt(w) + ' reads back ' + back(readOf(check, i, j))).join(', ')
      : 'weights ' + fmtAll(block)) + '.').join(' ') + (check ? '' : ' Nothing is cast yet.');
  const place = (share: number) => 57 + 27 * share;
  return <Scene {...props} label="Loads"
    keys="A hollow ring is the true weight, a dot is what your spell read back. Each block’s line runs to its biggest weight."
    detail={fixture => blocksOf(fixture).map((block, i) => <span className="r8a-line" key={i}>{fmtAll(block)}</span>)}
    verdict={(fixture, result) => {
      const none = blank(result);
      if (none || !result) return none;
      if (result.ok) return 'All read right';
      if (!shaped(result.value, blocksOf(fixture))) return 'Wrong shape';
      const wrong = wrongCount(fixture, result);
      return wrong ? count(wrong, 'weight') + ' off' : 'Wrong shape';
    }}>
    <svg className="r8a-svg" viewBox={'0 0 120 ' + (y + 1)} role="img" aria-label={label}>
      <rect className="r8a-bg" x=".5" y=".5" width="119" height={y} rx="4" />
      <text className="r8a-soft" x="24" y="8" textAnchor="end">weight</text>
      <text className="r8a-soft" x="92" y="8">read back</text>
      {blocks.map((block, i) => <g key={i}>
        <text className="r8a-warm" x="57" y={layout[i].head} textAnchor="middle">block {i + 1} · needs step {stepOf(block)}</text>
        {block.map((w, j) => {
          const at = layout[i].rows[j];
          const top = topOf(block) || 1;
          const got = readOf(check, i, j);
          const tone = !check ? '' : close(got, wanted[i][j]) ? ' good' : ' bad';
          const share = got / top;
          const spot = place(Math.max(-1.12, Math.min(1.12, share)));
          return <g key={j}>
            <text x="24" y={at + 2} textAnchor="end">{fmt(w)}</text>
            <path className="r8a-axis" d={'M30 ' + at + 'H84M57 ' + (at - 2.5) + 'v5'} />
            <circle className="r8a-ring" cx={place(w / top)} cy={at} r="2.8" />
            {/* A read-back past the end of the line is pinned there, pointing off the scale. */}
            {!Number.isNaN(got) && (Math.abs(share) > 1.12
              ? <path className={'r8a-dot' + tone} d={'M' + spot + ' ' + at + 'l' + (share > 0 ? '-4 -3v6z' : '4 -3v6z')} />
              : <circle className={'r8a-dot' + tone} cx={spot} cy={at} r="1.7" />)}
            {check && <text className={'r8a-value' + tone} x="92" y={at + 2}>{fmt(got)}</text>}
          </g>;
        })}
      </g>)}
    </svg>
  </Scene>;
}

export const feather: Replay = {
  score: 'loads read back right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unreadable(check, 'a list of blocks');
    if (problem) return problem;
    const blocks = blocksOf(cases[index]);
    const wanted = wantedOf(cases[index]);
    const steps = blocks.map((block, i) => 'block ' + (i + 1) + ' steps by ' + stepOf(block)).join(', ');
    if (check.ok) {
      const lost = blocks.findIndex((block, i) => block.some((w, j) => w !== 0 && wanted[i][j] === 0));
      return 'Each block got its own step: ' + steps + '.'
        + (lost < 0 ? '' : ' A small weight in block ' + (lost + 1) + ' still reads back as 0, because a much bigger one shares its block.');
    }
    if (!shaped(check.value, blocks)) {
      const sizes = blocks.map(block => block.length);
      const held = sizes.length > 1 ? sizes.slice(0, -1).join(', ') + ' and ' + sizes[sizes.length - 1] : sizes[0];
      return 'This case has ' + count(blocks.length, 'block') + ' of ' + held + ' weights. Your spell sent back ' + seen(check.value, 40)
        + '. Return one list per block, with one number per weight.';
    }
    const off = blocks.flatMap((block, i) => block.map((w, j) => ({ i, w, want: wanted[i][j], raw: list(list(check.value)[i])[j] })))
      .filter(entry => !close(num(entry.raw), entry.want));
    // A weight that vanished tells the story better than one that is slightly out.
    const worst = off.find(entry => num(entry.raw) === 0 && entry.want !== 0) ?? off[0];
    if (!worst) return 'Return plain lists, block by block, with each weight in its own place. Here ' + steps + '.';
    // Two slips worth naming: the stored whole numbers never scaled back, and the weights never rounded.
    const all = (value: (w: number, top: number) => number) => blocks.every((block, b) =>
      block.every((w, j) => num(list(list(check.value)[b])[j]) === value(w, topOf(block))));
    if (all((w, top) => Math.round(w / (top / 127)))) return 'Those are the stored whole numbers, such as ' + seen(list(list(check.value)[0])[0])
      + ' for ' + fmt(blocks[0][0]) + '. Read each one back by multiplying it by its block’s step: ' + steps + '.';
    if (all(w => w)) return 'Those are the weights untouched. Round each one to a whole number of steps, then multiply back: ' + steps + '.';
    const { i, w, want, raw } = worst;
    const got = num(raw);
    // Two numbers that look alike when short are shown in full.
    const same = fmt(got) === fmt(want);
    const gave = Number.isNaN(got) ? seen(raw) : same ? exact(got) : fmt(got);
    const text = typeof raw === 'string' && !/^-?(nan|inf)$/.test(raw);
    return 'Block ' + (i + 1) + '’s largest absolute value is ' + fmt(topOf(blocks[i])) + ', so its step is ' + stepOf(blocks[i])
      + ' and ' + fmt(w) + ' should read back as ' + (same ? exact(want) : fmt(want))
      + '. Yours gives ' + gave + (text ? ', which is text, not a number.' : '.');
  },
  View: Balance,
};
