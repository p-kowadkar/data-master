import { show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, clip, many, same, tally, word } from './shared';

function read([[signal, mask], wanted]: Fixture) {
  const [seen, goals] = wanted as [unknown[], unknown[]];
  return { signal: signal as unknown[], mask: mask as boolean[], seen, goals };
}
/** The two lists a spell sent, or nothing when it sent something else. */
function lists(check?: WorkshopCheck) {
  const value = check?.value;
  // A value the game cannot copy arrives as None, so its type name has to rule the answer out.
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Array.isArray)
    || check?.actual?.includes('A value of type')) return undefined;
  return { seen: value[0] as unknown[], goals: value[1] as unknown[] };
}
const spoken = (items: unknown[]) => items.length
  ? items.slice(0, 12).map(item => clip(word(item), 12)).join(', ') + (items.length > 12 ? ', …' : '') : 'nothing';
/** Notes a spell left audible in places that should be hidden. */
const leaks = (mask: boolean[], seen: unknown[]) => mask.filter((veiled, i) => veiled && i < seen.length && seen[i] !== null).length;

function ChimeRack(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { signal, mask, goals: truth } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = lists(check);
  const count = signal.length;
  const hidden = mask.flatMap((veiled, i) => veiled ? [i] : []);
  // One spare column shows that a list runs long.
  const columns = Math.max(1, count, Math.min(sent?.seen.length ?? 0, count + 1), Math.min(sent?.goals.length ?? 0, count + 1));
  const wide = Math.min(22, 126 / columns);
  const left = (130 - columns * wide) / 2;
  const tile = (i: number, top: number, tone: string, text: string, under?: string) =>
    <g key={i} className={'r10a-tile r10a-' + tone}>
      <rect x={left + i * wide + 1} y={top} width={wide - 2} height="17" rx="2.5" />
      <text x={left + (i + .5) * wide} y={top + (under ? 8.4 : 10.6)}>{clip(text, 5)}</text>
      {under && <text className="r10a-small" x={left + (i + .5) * wide} y={top + 14.6}>{under}</text>}
    </g>;
  const heard = !sent ? signal.map((_, i) => tile(i, 39, 'idle', ''))
    : Array.from({ length: Math.min(columns, Math.max(count, sent.seen.length)) }, (_, i) => {
      if (i >= sent.seen.length) return tile(i, 39, 'gone', '×');
      const item = sent.seen[i];
      if (item === null) return tile(i, 39, mask[i] ? 'good' : 'bad', '?');
      if (mask[i]) return tile(i, 39, 'bad', word(item), same(item, signal[i]) ? 'leak' : undefined);
      return tile(i, 39, same(item, signal[i]) ? 'open' : 'bad', word(item));
    });
  const aligned = sent?.goals.length === hidden.length;
  const graded = !sent ? hidden.map(i => tile(i, 67, 'idle', ''))
    : !sent.goals.length ? hidden.map(i => tile(i, 67, 'gone', '×'))
      : sent.goals.slice(0, columns).map((goal, k) =>
        tile(aligned ? hidden[k] : k, 67, k < truth.length && same(goal, truth[k]) ? 'good' : 'bad', word(goal)));
  const more = (items: unknown[] = []) => items.length > columns ? ' (+' + (items.length - columns) + ' more)' : '';
  const label = 'A recording of ' + many(count, 'note') + ': ' + spoken(signal) + '. '
    + (hidden.length ? 'Hidden: ' + (hidden.length === 1 ? 'note ' : 'notes ') + hidden.map(i => i + 1).join(', ') + '. ' : 'Nothing is hidden. ')
    + (sent ? 'The apprentice hears ' + spoken(sent.seen) + '. It is graded on ' + spoken(sent.goals) + '.'
      : check ? 'Your spell did not send back two lists.' : 'Nothing is cast yet.');
  return <Stage {...props} label="Recordings" keys="Square brackets on a card and gold boxes in the drawing are hidden notes."
    detail={([[notes, veils]]) => <>{clip((notes as unknown[]).map((note, i) =>
      (veils as boolean[])[i] ? '[' + word(note) + ']' : word(note)).join(' ') || 'silence', 22)}</>}
    verdict={(fixture, result) => {
      const veiled = read(fixture).mask.filter(Boolean).length;
      if (!result) return 'Hide ' + veiled;
      if (result.ok) return 'Hidden ' + veiled;
      const parts = lists(result);
      if (!parts) return 'No answer';
      const open = leaks(read(fixture).mask, parts.seen);
      return open ? 'Leaks ' + open : 'Wrong lists';
    }}>
    <svg className="r10a-chimes" viewBox="0 0 130 88" role="img" aria-label={label}>
      <text className="r10a-head" x="65" y="7">the recording</text>
      {signal.map((note, i) => tile(i, 11, mask[i] ? 'veiled' : 'open', word(note), mask[i] ? 'hide' : undefined))}
      <text className="r10a-head" x="65" y="35">what the apprentice hears{more(sent?.seen)}</text>
      {heard}
      <text className="r10a-head" x="65" y="63">what it is graded on{more(sent?.goals)}</text>
      {graded}
      {!count && [20, 48].map(y => <text key={y} className="r10a-soft" x="65" y={y}>an empty recording</text>)}
      {!graded.length && <text className="r10a-soft" x="65" y="77">nothing to grade</text>}
    </svg>
  </Stage>;
}

export const chimes: Replay = {
  score: 'recordings are veiled right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const parts = lists(check);
    if (!parts) {
      const problem = unusable(check, () => false, 'two lists, [seen, goals]');
      return problem;
    }
    const { signal, mask, seen, goals } = read(cases[index]);
    const truth = goals.length
      ? 'The apprentice should hear ' + show(seen, 40) + ' and be graded on ' + show(goals, 30) + '.'
      : 'Nothing is hidden here, so the apprentice hears ' + show(seen, 40) + ' and has nothing to guess.';
    if (check.ok) return truth + ' Your spell sends exactly that.';
    const leak = mask.findIndex((veiled, i) => veiled && parts.seen[i] !== null);
    const blanked = mask.findIndex((veiled, i) => !veiled && !same(parts.seen[i], signal[i]));
    const fault = parts.seen.length !== signal.length
      ? 'Your first list has ' + tally(parts.seen.length, 'entry', 'entries') + ', but the recording has '
        + many(signal.length, 'note') + '. A hidden place stays in the list as None.'
      : leak >= 0 ? 'Your first list holds ' + show(parts.seen[leak], 10) + ' as note ' + (leak + 1) + ', which is hidden'
        + (same(parts.seen[leak], signal[leak]) ? ', so the apprentice can just copy it.' : '. A hidden place should hold None.')
        : blanked >= 0 ? 'Your first list has ' + show(parts.seen[blanked], 10) + ' as note ' + (blanked + 1)
          + ', but that note plays in the open as ' + show(signal[blanked], 10) + '.'
          : !same(parts.goals, goals) ? 'Your second list is ' + show(parts.goals, 30) + ', but the hidden notes are '
            + show(goals, 30) + '.' : 'Your two lists do not match those.';
    return truth + ' ' + fault;
  },
  View: ChimeRack,
};
