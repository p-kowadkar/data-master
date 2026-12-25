import { answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

const ROWS = 8;
const ROW = 13;

function read([[line, pad], wanted]: Fixture) {
  return { line: line as string[], pad: String(pad), wanted: wanted as (string | null)[] };
}
type Slip = '' | 'short' | 'blank' | 'skip' | 'copy' | 'extra' | 'wrong';

/** The player's list, or nothing when the spell sent back something else. */
function listed(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value as unknown[] : undefined;
}
const word = (value: unknown, limit = 8) => typeof value !== 'string' || !value ? show(value, limit)
  : value.length > limit ? value.slice(0, limit - 1) + '…' : value;

/** What is wrong with the player's entry for one slot, in a word. */
function slip(fixture: Fixture, guesses: unknown[], i: number): Slip {
  const { line, pad, wanted } = read(fixture);
  if (i >= guesses.length) return 'short';
  const guess = guesses[i];
  if (guess === wanted[i]) return '';
  if (guess === pad) return 'blank';
  if (guess === null) return 'skip';
  if (guess === line[i]) return 'copy';
  return wanted[i] === null ? 'extra' : 'wrong';
}
const slips = (fixture: Fixture, guesses: unknown[]) =>
  read(fixture).line.map((_, i) => slip(fixture, guesses, i)).filter(Boolean).length;

function Staircase(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const fixture = cases[selected];
  const { line, pad } = read(fixture);
  const check = checks?.[selected];
  const guesses = listed(check);
  const rows = line.slice(0, ROWS);
  const tile = Math.min(9, 40 / Math.max(1, rows.length));
  const extra = guesses ? Math.max(0, guesses.length - line.length) : 0;
  const height = 11 + rows.length * ROW + (extra ? 8 : 0);
  const wrong = guesses ? slips(fixture, guesses) : 0;
  const said = guesses && line.slice(0, 16)
    .map((read, i) => 'after ' + read + ', ' + (i < guesses.length ? word(guesses[i], 12) : 'no entry')).join('; ');
  const label = 'The scribe reads ' + line.slice(0, 16).join(' ') + ' from left to right and sees nothing to its right. ' + (guesses
    ? 'Your spell asks it to guess: ' + said + '. ' + (extra ? 'The list is too long by ' + extra + '. ' : '')
      + (wrong ? 'Slots wrong: ' + wrong + '.' : extra ? '' : 'Every slot is right.')
    : check ? 'Your spell sent back no list.' : 'Cast to see what it is asked to guess.');
  return <div className="replay">
    <figure>
      <svg className="r5a-blindfold" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
        <text className="r5a-head" x="2" y="6">reads</text>
        <text className="r5a-head" x="32" y="6">can see</text>
        <text className="r5a-head" x="80" y="6">must guess</text>
        {rows.map((current, i) => {
          const y = 9 + i * ROW;
          const note = guesses ? slip(fixture, guesses, i) : '';
          const tone: Tone = !guesses ? 'dim' : note ? 'bad' : 'good';
          return <g key={i}>
            <text className={current === pad ? 'r5a-pad' : ''} x="2" y={y + 7.5}>{word(current)}</text>
            {rows.map((other, j) => {
              const x = 32 + j * tile;
              return <g key={j}>
                <rect className={j > i ? 'r5a-hidden' : other === pad ? 'r5a-blank' : 'r5a-seen'}
                  x={x} y={y} width={tile - 1} height="10" rx="1" />
                {j > i && <path className="r5a-band" d={'M' + (x + 1) + ' ' + (y + 8) + 'L' + (x + tile - 2) + ' ' + (y + 2)} />}
              </g>;
            })}
            {i + 1 < rows.length && <rect className="r5a-next" x={32 + (i + 1) * tile} y={y} width={tile - 1} height="10" rx="1" />}
            <path className="r5a-arrow" d={'M73 ' + (y + 5) + 'h5m-2.5-2.5 2.5 2.5-2.5 2.5'} />
            <g className={'tone-' + tone}>
              <rect className="r5a-guess" x="80" y={y} width="29" height="10" rx="2" />
              <text className="r5a-said" x="94.5" y={y + 7.2}>{!guesses ? '?' : i < guesses.length ? word(guesses[i]) : '–'}</text>
              {note && <text className="r5a-slip" x="111" y={y + 7.2}>{note}</text>}
            </g>
          </g>;
        })}
        {extra > 0 && <g className="tone-bad"><text className="r5a-slip" x="80" y={height - 2}>+{extra} too many</text></g>}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Slips of paper" detail={shown => {
        const { line, pad } = read(shown);
        return <small>{line.join(' ')}<br />pad {pad}</small>;
      }} verdict={(shown, result) => {
        const { line, wanted } = read(shown);
        if (!result) return wanted.filter(item => item !== null).length + ' to guess';
        if (result.ok) return 'All right';
        const entries = listed(result);
        if (!entries) return 'No answer';
        const count = slips(shown, entries);
        return count ? count + ' wrong' : entries.length > line.length ? 'Too long' : 'Not right';
      }} />
      {select && <p className="replay-key">Filled: words read so far. Dashed: padding. Striped: behind the blindfold. Gold edge: the next word.</p>}
    </div>
  </div>;
}

export const blindfold: Replay = {
  score: 'slips are set right.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list with one entry for each slot.';
    }
    const problem = unusable(check, Array.isArray, 'a list with one entry for each slot');
    if (problem) return problem;
    const { line, pad, wanted } = read(cases[index]);
    const guesses = check.value as unknown[];
    const lessons = wanted.filter(item => item !== null).length;
    if (check.ok) {
      return (lessons ? 'Guesses to learn from this line: ' + lessons + '. Every other slot gets None.'
        : 'No real word follows any slot here, so every slot gets None.') + ' Your list says just that.';
    }
    const at = line.findIndex((_, i) => slip(cases[index], guesses, i) !== '');
    if (at < 0) {
      return 'The line has ' + line.length + (line.length === 1 ? ' slot' : ' slots') + ', so the list needs that many entries. Yours has '
        + (guesses.length >= 64 ? 'at least ' : '') + guesses.length + '.';
    }
    const truth = 'After “' + line[at] + '” (slot ' + (at + 1) + ') ' + (wanted[at] !== null
      ? 'the scribe should guess “' + wanted[at] + '”.'
      : 'there is nothing to learn, because ' + (at + 1 < line.length ? 'only padding follows.' : 'no word follows.'));
    const note = slip(cases[index], guesses, at);
    const fault = note === 'short' ? 'Your list stops before that slot.'
      : note === 'blank' ? 'Yours asks it to guess “' + pad + '”, which is blank padding.'
        : note === 'skip' ? 'Yours gives None, so that guess is never learned.'
          : note === 'copy' ? 'Yours asks for “' + line[at] + '”, the word it has only just read.'
            : 'Yours asks for ' + show(guesses[at], 14) + '.';
    return truth + ' ' + fault;
  },
  View: Staircase,
};
