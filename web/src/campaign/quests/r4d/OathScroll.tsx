import { Frame, Note, answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

const SHOWN = 8;
const ROW = 17;

type Table = Record<string, string>;
function read([[table, start, stop, limit], wanted]: Fixture) {
  return { table: table as Table, start: String(start), stop: String(stop), limit: Number(limit), wanted: wanted as string[] };
}
const predicts = (table: Table, before: unknown) =>
  typeof before === 'string' && Object.prototype.hasOwnProperty.call(table, before) ? table[before] : undefined;
const word = (value: unknown, limit = 10) => typeof value !== 'string' || !value ? show(value, limit)
  : value.length > limit ? value.slice(0, limit - 1) + '…' : value;
const phrase = (words: unknown[]) => words.slice(0, SHOWN).map(item => word(item)).join(', ') + (words.length > SHOWN ? ', …' : '');

/** Each word on the player's scroll, checked against what the model predicts after the word before it. */
function trace(fixture: Fixture, written: unknown[]) {
  const { table, start, stop, limit, wanted } = read(fixture);
  let before: unknown = start;
  let over = false;
  let whole = true;
  return written.map((value, i) => {
    const next = predicts(table, before);
    const note = over ? 'past the stop' : i >= limit ? 'over the cap' : next === undefined ? 'no next word'
      : next === stop ? (value === stop ? 'leave it off' : 'should stop') : value !== next ? 'model: ' + word(next, 8) : '';
    over = over || next === stop || value === stop;
    before = value;
    // One wrong word breaks the oath for every word after it.
    whole = whole && value === wanted[i];
    return { value, note, right: whole };
  });
}

/** Where the scroll first goes wrong, or '' when it is right. */
function fault(fixture: Fixture, written: unknown[]) {
  const { start, stop, limit, wanted } = read(fixture);
  const at = written.findIndex((value, i) => value !== wanted[i]);
  if (at >= 0 && at < wanted.length) {
    return 'Your word ' + (at + 1) + ' is ' + word(written[at]) + ', but after ' + word(at ? wanted[at - 1] : start)
      + ' the model predicts ' + word(wanted[at]) + '.';
  }
  if (at >= 0) {
    if (written[at] === stop && wanted.length < limit) return 'Yours wrote ' + word(stop) + ' as well. The stop word ends the oath but is not part of it.';
    return 'Your word ' + (at + 1) + ', ' + word(written[at]) + ', should not be there: '
      + (wanted.length >= limit ? 'the cap is ' + limit + '.' : 'the model predicted ' + word(stop) + ' first.');
  }
  return written.length < wanted.length ? 'The scroll stops short. Next comes ' + word(wanted[written.length]) + '.' : '';
}

function OathScroll(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { table, start, stop, limit, wanted } = read(fixture);
  const check = checks?.[selected];
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  const written = Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
  const rows = written ? trace(fixture, written) : [];
  const shown = rows.slice(0, SHOWN);
  const hidden = rows.length - shown.length;
  const problem = written ? fault(fixture, written) : '';
  // What closes the scroll: a space still to fill, the stop seal, or the cap.
  const gap = !written || written.length < wanted.length;
  const end = written && !problem ? (wanted.length < limit ? 'seal' : 'cap') : '';
  const slot = 1 + shown.length + (hidden > 0 ? 1 : 0);
  const top = (row: number) => 1 + ROW * row;
  const height = top(slot) + (gap || end ? 13 : -4);
  const label = 'A scroll that starts from ' + word(start) + '. ' + (written
    ? (written.length ? 'Your spell wrote ' + (written.length >= 64 ? 'at least ' : '') + written.length
      + (written.length === 1 ? ' word: ' : ' words: ') + phrase(written) + '. '
      : 'Your spell wrote no words. ')
      + (problem || (end === 'seal' ? 'It ends where the model predicts ' + word(stop) + '.' : 'It ends at the cap of ' + limit + '.'))
    : check ? 'Your spell sent back no list of words.'
      : 'It waits for your spell. The stop word is ' + word(stop) + ' and the cap is ' + limit + '.');
  return <Frame {...props} label="Oaths" keys="Teal arrow: the model’s word. Teal box: the oath is still whole."
    detail={([[, first, mark, cap]]) => <>after {String(first)}<br />stop {String(mark)}, cap {String(cap)}</>}>
    <svg className="oath-scroll" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <g className="tone-plain">
        <rect x="10" y={top(0)} width="56" height="11" rx="2" />
        <text x="38" y={top(0) + 8}>{word(start)}</text>
      </g>
      <text className="oath-note" x="71" y={top(0) + 8}>given</text>
      {shown.map((row, i) => {
        const y = top(i + 1);
        return <g key={i}>
          <g className={row.note ? 'tone-bad' : 'tone-good'}>
            <path className={'oath-link' + (row.note ? ' broken' : '')} d={'M38 ' + (y - 6) + 'v3'} />
            <path className="oath-head" d={'M35.5 ' + (y - 3.5) + 'h5l-2.5 3z'} />
            {row.note && <text className="oath-note" x="71" y={y + 8}>{row.note}</text>}
          </g>
          <g className={row.right ? 'tone-good' : 'tone-bad'}>
            <rect x="10" y={y} width="56" height="11" rx="2" />
            <text x="38" y={y + 8}>{word(row.value)}</text>
          </g>
        </g>;
      })}
      {hidden > 0 && <text className="oath-note" x="10" y={top(shown.length + 1) + 6}>+{hidden} more {hidden === 1 ? 'word' : 'words'}</text>}
      {gap && <g className={'oath-gap ' + (check ? 'tone-bad' : 'tone-cool')}>
        <rect x="10" y={top(slot)} width="56" height="11" rx="2" />
        <text className="oath-note" x="35" y={top(slot) + 8}>?</text>
        {check && <text className="oath-note" x="71" y={top(slot) + 8}>{written ? 'missing' : 'no list'}</text>}
      </g>}
      {end === 'seal' && <g className="oath-seal">
        <ellipse cx="38" cy={top(slot) + 5} rx="10" ry="7" />
        <text x="38" y={top(slot) + 7}>{word(stop, 4)}</text>
        <text className="oath-note" x="71" y={top(slot) + 7}>stop, not written</text>
      </g>}
      {end === 'cap' && <g className="oath-cap">
        <path d={'M8 ' + (top(slot) + 1) + 'H68'} />
        <text className="oath-note" x="71" y={top(slot) + 4}>cap of {limit}</text>
      </g>}
    </svg>
    <Note>The model: {Object.entries(table).map(([from, to]) => from + '\u00a0→\u00a0' + to).join(' · ')}</Note>
  </Frame>;
}

/** What a right scroll looks like for this case, in one sentence. */
function story(fixture: Fixture) {
  const { start, stop, limit, wanted } = read(fixture);
  if (!wanted.length) {
    return limit === 0 ? 'The cap is 0, so no new word gets written.'
      : 'After ' + word(start) + ' the model predicts ' + word(stop) + ' at once, so the scroll stays empty.';
  }
  return 'From ' + word(start) + ', the scroll should read: ' + phrase(wanted) + '. ' + (wanted.length < limit
    ? 'The model then predicts ' + word(stop) + ', which stays off.' : 'The cap of ' + limit + ' ends it there.');
}

export const oath: Replay = {
  score: 'oaths are written right.',
  explain(index, cases, checks) {
    const check = checks[index];
    // Sets, ranges and dictionary views first: some of them reach us as None.
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list, which keeps the order and the repeats.';
    }
    const problem = unusable(check, Array.isArray, 'a list of words');
    if (problem) return problem;
    const truth = story(cases[index]);
    if (check.ok) return truth + ' Your spell wrote just that.';
    return truth + ' ' + (fault(cases[index], check.value as unknown[]) || 'Your list does not match it word for word.');
  },
  View: OathScroll,
};
