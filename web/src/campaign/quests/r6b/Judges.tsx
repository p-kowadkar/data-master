import { answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

type Looks = [number, number];
function read([args, wanted]: Fixture) {
  return { verdicts: args[0] as Looks[], wanted: wanted as string[] };
}
// The answer in each slot: A is shown first on the first look, B on the swapped one.
const FIRST = ['a tie', 'A', 'B'];
const SWAPPED = ['a tie', 'B', 'A'];
const firstSlot = (verdicts: Looks[]) => verdicts.flat().filter(pick => pick === 1).length;
const isWords = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'string');
function entries(check?: WorkshopCheck) {
  const value = answer(check);
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
}
const code = (words: string[]) => words.map(word => word === 'review' ? 'R' : word).join(' ') || 'nothing';

/** One look: two tiles, the answer in each slot, with the judge's pick lit. */
function Board({ x, y, order, pick }: { x: number; y: number; order: string[]; pick: number }) {
  return <>{order.map((name, slot) => <g key={slot}>
    <rect className={'r6b-tile' + (pick === slot + 1 ? ' r6b-picked' : pick === 0 ? ' r6b-tied' : '')} x={x + slot * 15} y={y} width="13" height="11" rx="2" />
    <text className={'r6b-tile-letter' + (pick === slot + 1 ? ' r6b-picked-letter' : '')} x={x + slot * 15 + 6.500} y={y + 8}>{name}</text>
  </g>)}</>;
}

/** The judge and its twin, one reading each order. */
function Twins(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { verdicts, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = entries(check);
  const rows = Math.max(1, verdicts.length);
  const height = 27 + rows * 15 + 12;
  const label = 'The judge read ' + verdicts.length + ' pairs twice. '
    + verdicts.map(([x, y], i) => 'Pair ' + i + ': with A first it chose ' + FIRST[x] + ', with B first it chose ' + SWAPPED[y] + '.').join(' ')
    + ' It picked the first slot in ' + firstSlot(verdicts) + ' of ' + verdicts.length * 2 + ' looks.'
    + ' The right verdicts are ' + (wanted.join(', ') || 'an empty list') + '.'
    + (check ? mine ? ' Your spell returns ' + (mine.map(entry => show(entry, 10)).join(', ') || 'an empty list') + '.' : ' Your spell returned no list.' : ' Nothing is cast yet.');
  return <div className="replay">
    <figure>
      <svg className="r6b-scene" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
        <rect className="r6b-bg" x=".5" y=".5" width="129" height={height - 1} rx="4" />
        {[31, 73].map((x, twin) => <g key={x}>
          <path className="r6b-hood" d={'M' + (x - 8) + ' 16q0-13 8-13t8 13z'} />
          <circle className="r6b-face" cx={x} cy="11.500" r="5" />
          <circle className="r6b-eye" cx={x - 1.8} cy="11" r=".8" />
          <circle className="r6b-eye" cx={x + 1.8} cy="11" r=".8" />
          <text className="r6b-soft" x={x} y="23">{twin ? 'B first' : 'A first'}</text>
        </g>)}
        <text className="r6b-head" x="108" y="23">{check ? 'yours' : 'verdict'}</text>
        {verdicts.map(([first, swapped], i) => {
          const y = 27 + i * 15;
          const entry = mine?.[i];
          const tone = !check ? 'dim' : entry === wanted[i] ? 'good' : 'bad';
          return <g key={i}>
            <text className="r6b-soft" x="8" y={y + 8}>{i}</text>
            <Board x={17} y={y} order={['A', 'B']} pick={first} />
            <Board x={59} y={y} order={['B', 'A']} pick={swapped} />
            <g className={'tone-' + tone}>
              <rect className={check ? 'r6b-chip' : 'r6b-tile'} x="92" y={y} width="33" height="11" rx="2" />
              <text className={check ? '' : 'r6b-tile-letter'} x="108.500" y={y + 8}>
                {!check ? '?' : !mine ? '?' : entry === undefined ? 'none' : typeof entry === 'string' ? entry.slice(0, 8) : show(entry, 8)}
              </text>
            </g>
          </g>;
        })}
        {!verdicts.length && <text className="r6b-soft" x="65" y="36">no pairs to judge</text>}
        <text className="r6b-soft" x="65" y={height - 5}>
          first slot picked in {firstSlot(verdicts)} of {verdicts.length * 2} looks{mine && mine.length > verdicts.length ? ', +' + (mine.length - verdicts.length) + ' extra' : ''}
        </text>
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Boards" detail={fixture => <small>
        {read(fixture).verdicts.map(([x, y]) => x + '/' + y).join(' ') || 'no pairs'}
      </small>} verdict={(fixture, result) => {
        const goal = code(read(fixture).wanted);
        return !result ? 'Needs ' + goal : result.ok ? goal : entries(result) ? 'Differs' : 'No answer';
      }} />
      {select && <p className="replay-key">The gold tile is the judge’s pick on each look. Cards show those picks as first/swapped, and R means review.</p>}
    </div>
  </div>;
}

export const twins: Replay = {
  score: 'boards read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { verdicts, wanted } = read(cases[index]);
    const problem = unusable(check, isWords, 'a list with "A", "B" or "review" for each pair');
    if (problem) return problem;
    const mine = check.value as string[];
    const slot = verdicts.length
      ? ' The judge picked the first slot in ' + firstSlot(verdicts) + ' of ' + verdicts.length * 2 + ' looks.'
      : ' With no pairs, the answer is an empty list.';
    if (check.ok) return 'Each pick is traced back to the answer it chose.' + slot;
    if (mine.length !== verdicts.length) return 'Return one entry per pair: ' + verdicts.length + ', not ' + mine.length + '.';
    const at = wanted.findIndex((word, i) => word !== mine[i]);
    if (at < 0) return 'Return the verdicts as a list, in the order of the pairs.';
    const [first, swapped] = verdicts[at];
    return 'Pair ' + at + ': the first look chose ' + FIRST[first] + ' and the swapped look chose ' + SWAPPED[swapped]
      + ', so it should be ' + show(wanted[at]) + '. Yours says ' + show(mine[at]) + '.';
  },
  View: Twins,
};
