import { say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, brief, capital, joined, listOf, odd, plural } from './shared';

function read([args, wanted]: Fixture) {
  const [passages, term, budget] = args as [string[][], string, number];
  const [sent, missed] = wanted as [number[], number[]];
  return { passages, term, budget, sent, missed };
}
/** The spell's [sent, missed], when it is two lists. */
function sides(check?: WorkshopCheck) {
  const both = listOf(check);
  return both?.length === 2 && both.every(Array.isArray) ? both as [unknown[], unknown[]] : undefined;
}
const quote = (text: string) => '“' + text + '”';
const numbers = (ids: unknown[]) => ids.length
  ? ids.slice(0, 6).map(id => brief(id, 8)).join(', ') + (ids.length > 6 ? ', …' : '') : 'none';
const named = (ids: unknown[]) => (ids.length === 1 ? 'passage ' : 'passages ') + joined(ids.map(id => brief(id, 8)));
const real = (id: unknown, count: number): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < count;

/** The whole record, passage by passage, above a desk with room for only so many words. */
function Record(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { passages, term, budget, sent, missed } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = sides(check);
  const laid = (mine?.[0] ?? []).filter((id): id is number => real(id, passages.length))
    .flatMap(id => passages[id].map(() => id)).slice(0, 40);
  const squares = Math.min(40, Math.max(budget, laid.length));
  const label = 'A record of ' + plural(passages.length, 'passage') + ': '
    + (passages.map((words, i) => i + ', ' + words.join(' ')).join('; ') || 'empty') + '. Find ' + quote(term) + ' with room for '
    + plural(budget, 'word') + '.'
    + (!check ? ''
      : (mine ? ' You sent ' + numbers(mine[0]) + ' and listed ' + numbers(mine[1]) + ' as missed.' : ' Your spell sent back no pair of lists.')
        + (check.ok ? '' : ' Needed: sent ' + numbers(sent) + ', missed ' + numbers(missed) + '.'));
  return <Stage {...props} label="Records"
    keys="Gold marks the clause word. Each square on the desk is one word of room, numbered by the passage lying on it."
    detail={([args]) => <>find {quote(args[1] as string)}<br />room {say(Number(args[2]))}</>}
    verdict={(fixture, result) => {
      const want = read(fixture);
      const need = 'send ' + numbers(want.sent) + ', miss ' + numbers(want.missed);
      if (!result) return capital(need);
      if (result.ok) return 'Sent ' + numbers(want.sent) + ', missed ' + numbers(want.missed);
      const got = sides(result);
      return got ? 'Sent ' + numbers(got[0]) + ', missed ' + numbers(got[1]) : 'No answer';
    }}>
    <div className="r7b-record" role="group" aria-label={label}>
      <p className="r7b-title">The desk holds {plural(budget, 'word')}</p>
      <p className="r7b-room">
        {Array.from({ length: squares }, (_, i) => <span key={i}
          className={i >= budget ? 'r7b-over' : laid[i] === undefined ? '' : 'r7b-used'}>{laid[i] === undefined ? '' : laid[i]}</span>)}
      </p>
      <ol className="r7b-passages">
        {passages.map((words, i) => {
          const isSent = !!mine?.[0].includes(i);
          const isMissed = !!mine?.[1].includes(i);
          const stamp = !check ? undefined
            : isSent && isMissed ? ['bad', 'in both']
              : isSent ? [sent.includes(i) ? 'good' : 'bad', 'sent']
                : isMissed ? [missed.includes(i) ? 'warm' : 'bad', 'missed']
                  : sent.includes(i) ? ['owed', 'not sent'] : missed.includes(i) ? ['owed', 'not listed'] : undefined;
          return <li key={i} className={stamp ? 'r7b-' + stamp[0] : ''}>
            <b>{i}</b>
            <span>{words.map((word, j) => <span key={j}>{j ? ' ' : ''}{word === term ? <mark>{word}</mark> : word}</span>)}</span>
            {stamp && <i>{stamp[1]}</i>}
          </li>;
        })}
      </ol>
      {!passages.length && <p className="r7b-empty">The record is empty.</p>}
    </div>
  </Stage>;
}

export const clause: Replay = {
  score: 'records are read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { passages, term, budget, sent, missed } = read(cases[index]);
    const problem = unusable(check, () => !!sides(check), 'two lists, written [sent, missed]');
    if (problem) return problem;
    const [got, lost] = sides(check)!;
    const size = (ids: unknown[]) => ids.reduce<number>((total, id) => total + (real(id, passages.length) ? passages[id].length : 0), 0);
    if (check.ok) {
      if (!sent.length && !missed.length) return 'No passage says ' + quote(term) + ', so nothing is sent or missed.';
      return (sent.length ? capital(named(sent)) + (sent.length === 1 ? ' goes' : ' go') + ' to the desk: '
        + say(size(sent)) + ' of ' + say(budget) + ' words used.' : 'Nothing fits on the desk.')
        + (missed.length ? ' Too long for the room left: ' + named(missed) + '.' : '');
    }
    if (odd(check)) return 'Your lists hold something other than passage numbers, such as a set. Use plain lists.';
    if ([...got, ...lost].some(Array.isArray)) return 'Your lists hold whole passages. Send back their numbers instead, counted from 0.';
    const stray = got.findIndex(id => !(real(id, passages.length) && passages[id].includes(term)));
    if (stray >= 0) {
      const id = got[stray];
      return real(id, passages.length) ? 'Passage ' + id + ' never says ' + quote(term) + ', yet you sent it.'
        : 'Your sent list holds ' + brief(id, 12) + ', which is no passage number.';
    }
    if (new Set(got).size < got.length) return 'Send each passage only once.';
    if (size(got) > budget) return 'Your sent passages hold ' + say(size(got)) + ' words, but the desk has room for ' + say(budget) + '.';
    const left = sent.find(id => !got.includes(id));
    if (left !== undefined) {
      const free = budget - size(sent.filter(id => id < left));
      return 'Passage ' + left + (lost.includes(left) ? ' is listed as missed' : ' was not sent') + ', but it needs '
        + plural(passages[left].length, 'word') + ' and ' + say(free) + (free === 1 ? ' was' : ' were') + ' still free.';
    }
    const silent = missed.find(id => !lost.includes(id));
    if (silent !== undefined) {
      return 'Passage ' + silent + ' says ' + quote(term) + ' but does not fit in the room left. It belongs in missed.';
    }
    const extra = lost.find(id => !(missed as unknown[]).includes(id));
    if (extra !== undefined) {
      return real(extra, passages.length) && !passages[extra].includes(term)
        ? 'Passage ' + extra + ' is listed as missed, but it never says ' + quote(term) + '.'
        : 'Your missed list should hold ' + numbers(missed) + '. It also has ' + brief(extra, 12) + '.';
    }
    return 'The right passages are there. List each once, in passage order, as two plain lists.';
  },
  View: Record,
};
