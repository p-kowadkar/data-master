import { Frame, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';

const NAMES = ['boat', 'market', 'law', 'chapel'];
const TONES: Tone[] = ['warm', 'cool', 'plain', 'good'];
/** Bars run from 4 to 124 for the whole budget, with a little room past it for an overload. */
const LEFT = 4;
const FULL = 120;
const EDGE = 128;

const pile = (i: number) => NAMES[i] ?? 'pile ' + (i + 1);
function read([[sizes, percents, budget], wanted]: Fixture) {
  return { sizes: sizes as number[], percents: percents as number[], budget: Number(budget), wanted: wanted as number[] };
}
/** The player's list, or nothing when the spell sent back something else. */
function listed(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value as unknown[] : undefined;
}
const short = (value: number) => Math.abs(value) >= 1e6 ? value.toExponential(1) : say(value);

function InkRoll(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { sizes, percents, budget, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const taken = listed(check);
  const counts = sizes.map((_, i) => taken ? num(taken[i]) : NaN);
  const tokens = counts.map((count, i) => count * sizes[i]);
  const total = tokens.reduce((sum, value) => sum + (value > 0 ? value : 0), 0);
  const over = total > budget + 1e-6;
  const bar = (values: number[], y: number) => {
    let x = LEFT;
    return values.map((value, i) => {
      const width = value > 0 ? Math.min(EDGE - x, value / budget * FULL) : 0;
      const at = x;
      x += width;
      return width > 0 && <g key={i} className={'tone-' + TONES[i % TONES.length]}>
        <rect className="r5a-slice" x={at} y={y} width={width} height="13" />
        {width >= Math.max(19, pile(i).length * 4) && <text className="r5a-inside" x={at + width / 2} y={y + 8.8}>{pile(i)}</text>}
      </g>;
    });
  };
  const promised = percents.map(percent => budget * percent / 100);
  const label = 'Of ' + budget + ' tokens, the promised slices are ' + sizes.map((size, i) =>
    pile(i) + ' ' + say(promised[i]) + ' (' + percents[i] + ' percent, ' + size + ' tokens a letter)').join(', ') + '. ' + (taken
    ? 'Your press loads ' + sizes.map((_, i) => pile(i) + ' ' + (Number.isNaN(counts[i]) ? 'no count'
      : short(counts[i]) + ' letters, which is ' + short(tokens[i]) + ' tokens')).join('; ') + (over ? '. That runs past the budget.' : '.')
    : check ? 'Your spell sent back no list.' : 'Cast to load the press.');
  return <Frame {...props} label="Ink orders" keys="Top bar: the promised slices of tokens. Lower bar: the tokens in your letters."
    detail={([[size, share, most]]) => <>sizes {(size as number[]).join(' ')}<br />% {(share as number[]).join(' ')}<br />{String(most)} tokens</>}>
    <svg className="r5a-vocab" viewBox={'0 0 130 ' + (64 + sizes.length * 9)} role="img" aria-label={label}>
      <text x={LEFT} y="7">promised</text>
      {bar(promised, 9)}
      <text x={LEFT} y="32">your press</text>
      <rect className="r5a-roll" x={LEFT} y="34" width={FULL} height="13" />
      {bar(tokens, 34)}
      {over && <text className="r5a-over" x={LEFT + FULL - 3} y="32">past the budget</text>}
      <path className="r5a-limit" d={'M' + (LEFT + FULL) + ' 7V50'} />
      <text className="r5a-end" x={LEFT + FULL} y="56">budget {short(budget)}</text>
      {sizes.map((size, i) => {
        const y = 66 + i * 9;
        const right = !taken ? '' : counts[i] === wanted[i] ? ' tone-good' : ' tone-bad';
        const count = Number.isNaN(counts[i]) ? '?' : short(counts[i]);
        const load = count + ' × ' + size;
        const product = Number.isNaN(tokens[i]) ? '' : ' = ' + short(tokens[i]);
        return <g key={i}>
          <g className={'tone-' + TONES[i % TONES.length]}><rect className="r5a-slice" x={LEFT} y={y - 5.5} width="6" height="6" /></g>
          <text x="13" y={y}>{pile(i)}</text>
          <g className={right.trim()}>
            <text className={right ? 'r5a-row' : ''} x="38" y={y}>
              {(load + product).length > 18 ? load : load + product}</text>
          </g>
          <text className="r5a-end" x="127" y={y}>of {short(promised[i])}</text>
        </g>;
      })}
    </svg>
  </Frame>;
}

export const vocabulary: Replay = {
  score: 'loads keep their shares.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list with one letter count for each pile.';
    }
    const problem = unusable(check, Array.isArray, 'a list with one letter count for each pile');
    if (problem) return problem;
    const { sizes, percents, budget, wanted } = read(cases[index]);
    const counts = check.value as unknown[];
    const share = (i: number) => 'The ' + pile(i) + ' pile’s ' + percents[i] + '% of ' + budget + ' tokens is '
      + say(budget * percents[i] / 100) + ', room for ' + wanted[i] + (wanted[i] === 1 ? ' letter' : ' letters') + ' of ' + sizes[i] + '.';
    if (check.ok) return share(0) + ' Every pile got its share.';
    if (counts.length !== sizes.length) {
      return 'Return one count for each pile, ' + sizes.length + ' in all. Yours has ' + (counts.length >= 64 ? 'at least ' : '') + counts.length + '.';
    }
    const at = Math.max(0, wanted.findIndex((want, i) => num(counts[i]) !== want));
    const got = num(counts[at]);
    const used = got * sizes[at];
    return share(at) + ' ' + (Number.isNaN(got) ? 'Yours says ' + show(counts[at], 14) + '.'
      : 'Yours loads ' + short(got) + ', which is ' + (got < wanted[at] ? 'only ' : '') + short(used) + ' tokens'
        + (used > budget * percents[at] / 100 ? ', past its share.' : Number.isInteger(got) ? '.' : ', but a letter cannot be cut.'));
  },
  View: InkRoll,
};
