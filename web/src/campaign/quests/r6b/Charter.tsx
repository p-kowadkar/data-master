import { answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

type Clause = [string, string];
type State = 'sealed' | 'safe' | 'kept' | 'gone' | 'odd';
const TONES: Record<State, string> = { sealed: 'bad', safe: 'good', kept: 'cool', gone: 'dim', odd: 'warm' };
/** How a run with only the first n clauses is named. */
const upTo = (n: number) => n === 1 ? 'clause 1' : 'clauses 1 to ' + n;
const plural = (count: number) => count + (count === 1 ? ' line' : ' lines');

function read([args, wanted]: Fixture) {
  const [draft, charter] = args as [string[], Clause[]];
  return { draft, charter, wanted: wanted as string[] };
}
const isLines = (value: unknown) => Array.isArray(value) && value.every(line => typeof line === 'string');
const clip = (text: string, most: number) => text.length > most ? text.slice(0, most - 1) + '…' : text;
const quote = (line: unknown) => show(line, 24);
const quoted = (lines: unknown[]) => lines.length ? lines.slice(0, 6).map(quote).join(', ') + (lines.length > 6 ? ', …' : '') : 'no lines';
/** The order a spell sent back, or undefined when it sent no list. */
function order(check?: WorkshopCheck): unknown[] | undefined {
  const value = answer(check);
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
}
/** The order as it should stand once the first n clauses have run. */
const revise = (draft: string[], charter: Clause[], n: number) => charter.slice(0, n)
  .reduce((text, [sealed, safe]) => text.map(line => line === sealed ? safe : line), draft);
/** What kind of wording sits at one place after so many clauses. */
function stateOf(line: unknown, draft: string[], charter: Clause[], ran: number, at: number): State {
  if (line === undefined) return 'gone';
  if (typeof line !== 'string') return 'odd';
  // A rewrite the charter itself made is safe, even when an earlier clause sealed the same words.
  if (line !== draft[at] && line === revise(draft, charter, ran)[at]) return 'safe';
  if (charter.some(([sealed]) => sealed === line)) return 'sealed';
  if (charter.some(([, safe]) => safe === line)) return 'safe';
  return draft.includes(line) ? 'kept' : 'odd';
}

// The spell is also run with only the first clause, the first two and so on, so each round can be drawn.
const extra = (fixture: Fixture) => Math.max(0, read(fixture).charter.length - 1);
const samples = (cases: Fixture[]) => cases.flatMap(fixture => {
  const { draft, charter } = read(fixture);
  return charter.slice(1).map((_, k) => [draft, charter.slice(0, k + 1)]);
});
/** The order after each clause, in turn. */
function rounds({ cases, checks, painted }: Pick<ReplayProps, 'cases' | 'checks' | 'painted'>, selected: number) {
  const count = read(cases[selected]).charter.length;
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + extra(fixture), 0);
  return Array.from({ length: count }, (_, r) => order(r === count - 1 ? checks?.[selected] : painted?.[from + r]));
}

function CharterScroll(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { draft, charter, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const final = order(check);
  const after = rounds(props, selected);
  const count = charter.length;
  const rows = Math.max(draft.length, Math.min(final?.length ?? 0, draft.length + 2));
  const hidden = (final?.length ?? 0) - rows;
  const stripX = 5 + (count + 1) * 9;
  const stripW = 126 - stripX;
  const top = 13;
  const listY = top + rows * 13 + 8;
  const height = listY + Math.max(1, count) * 8;
  const label = 'A guard’s order of ' + plural(draft.length) + ': ' + quoted(draft) + '. '
    + (count ? charter.map(([sealed, safe], i) => 'Clause ' + (i + 1) + ' swaps ' + quote(sealed) + ' for ' + quote(safe)).join('. ') + '. '
      : 'The charter has no clauses. ')
    + 'The order should end as ' + quoted(wanted) + '.'
    + (check ? final ? ' Your spell returns ' + quoted(final) + '.'
      + after.slice(0, -1).map((lines, r) => lines ? ' With only ' + upTo(r + 1) + ' it returns ' + quoted(lines) + '.' : '').join('')
      : ' Your spell returned no list of lines.' : ' Nothing is cast yet.');
  return <div className="replay">
    <figure>
      <svg className="r6b-scene" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
        <rect className="r6b-bg" x=".5" y=".5" width="129" height={height - 1} rx="4" />
        {Array.from({ length: count + 1 }, (_, s) => <text key={s} className="r6b-soft" x={7.500 + s * 9} y="9">{s}</text>)}
        <text className="r6b-head" x={stripX + stripW / 2} y="9">{!check ? 'the draft' : 'your order'}</text>
        {Array.from({ length: rows }, (_, i) => {
          const y = top + i * 13;
          const line = check ? final?.[i] : draft[i];
          const state = stateOf(line, draft, charter, 0, i);
          const tone = !check ? state === 'sealed' ? 'warm' : 'dim' : !final ? 'dim' : line === wanted[i] ? 'good' : 'bad';
          const words = check && !final ? '?' : hidden > 0 && i === rows - 1 ? '+' + (hidden + 1) + ' more lines'
            : line === undefined ? '(gone)' : typeof line === 'string' ? line : show(line, 18);
          return <g key={i}>
            {[draft, ...after].map((lines, s) => {
              const past = lines ? stateOf(lines[i], draft, charter, s, i) : undefined;
              const drawn = past && (s === 0 || check);
              return <rect key={s} className={drawn ? 'r6b-square tone-' + TONES[past] : 'r6b-square r6b-blank'} x={4 + s * 9} y={y + 1.5} width="7" height="7" rx="1" />;
            })}
            <g className={'tone-' + tone}>
              <rect className={'r6b-strip' + (check && final && line === undefined ? ' r6b-gone' : '')} x={stripX} y={y} width={stripW} height="10.500" rx="1.5" />
              <text className={check && final && line === undefined ? 'r6b-soft' : 'r6b-ink'} x={stripX + stripW / 2} y={y + 7.500}>{clip(words, 22)}</text>
            </g>
          </g>;
        })}
        {charter.map(([sealed, safe], i) => <text key={i} className="r6b-soft r6b-left" x="5" y={listY + i * 8}>
          {i + 1}. {clip(sealed, 18)} <tspan className="r6b-warm-text">→</tspan> {clip(safe, 18)}
        </text>)}
        {!count && <text className="r6b-soft r6b-left" x="5" y={listY}>No clauses in this charter.</text>}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Orders" detail={fixture => <small>
        {read(fixture).draft.map((line, i) => <span key={i}>{line}<br /></span>)}
        {read(fixture).charter.length} {read(fixture).charter.length === 1 ? 'clause' : 'clauses'}
      </small>} verdict={(fixture, entry) => {
        const { draft: before, wanted: goal } = read(fixture);
        const swaps = goal.filter((line, i) => line !== before[i]).length;
        return !entry ? swaps ? swaps + ' to swap' : 'Keep all' : entry.ok ? 'Right' : order(entry) ? 'Wrong lines' : 'No answer';
      }} />
      {select && <p className="replay-key">Squares are each line before the charter, then after each clause: coral is
        sealed, teal is safe wording, blue was always allowed. After a cast, a strip with a teal edge is right.</p>}
    </div>
  </div>;
}

export const charter: Replay = {
  score: 'orders cleared properly.',
  samples,
  showcase: 2,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const { draft, charter: clauses, wanted } = read(cases[index]);
    if (check.actual?.startsWith('A value')) return 'Your spell sent back ' + check.actual.replace(/^A value/, 'a value') + '. Return the lines as a list, in order.';
    const problem = unusable(check, isLines, 'the whole order as a list of lines');
    if (problem) return problem;
    const lines = check.value as string[];
    const truth = clauses.length ? 'Taking the clauses one at a time should leave ' + quoted(wanted) + '.'
      : 'With no clauses, the order should stay as drafted.';
    if (check.ok) return truth + ' Yours does.';
    if (lines.length !== draft.length) {
      return truth + ' Yours has ' + plural(lines.length) + ', not ' + draft.length + '. A sealed line is swapped for safe wording, and nothing is added or dropped.';
    }
    const at = wanted.findIndex((line, i) => line !== lines[i]);
    if (at < 0) return truth + ' Yours does not match it.';
    // Only a line the spell left as drafted can be said to "still" read something.
    const clause = lines[at] === draft[at] ? clauses.findIndex(([sealed]) => sealed === lines[at]) : -1;
    if (clause < 0) return truth + ' Line ' + (at + 1) + ' reads ' + quote(lines[at]) + ' but should read ' + quote(wanted[at]) + '.';
    const shown = 'Line ' + (at + 1) + ' still reads ' + quote(lines[at]) + ', which clause ' + (clause + 1) + ' seals.';
    const early = rounds({ cases, checks, painted }, index)[clause];
    const undone = clause < clauses.length - 1 && early?.[at] === clauses[clause][1];
    return truth + ' ' + shown + (undone
      ? ' Run with only ' + upTo(clause + 1) + ', your spell rewrites that line, but the full charter brings the old words back.'
      : '');
  },
  View: CharterScroll,
};
