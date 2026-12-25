import { Frame, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { cut, entries, has } from './said';

type Order = [string, string];
type Stub = { id: string; name: string; note?: string; tone: Tone; open?: boolean };
const read = ([[book, waiting]]: Fixture) => ({ book: book as Record<string, string>, waiting: waiting as Order[] });
const short = (value: unknown) => typeof value === 'string' ? value : show(value, 8);
const nameFor = (waiting: Order[], id: unknown) => waiting.find(order => order[0] === id)?.[1];

/** The ids the office still lacks, each once, in the order they timed out. */
function lacking(fixture: Fixture) {
  const { book, waiting } = read(fixture);
  return [...new Set(waiting.map(order => order[0]))].filter(id => !has(book, id));
}

/** One ticket for each thing the spell sends, then one for each ticket it forgot. */
function writes(fixture: Fixture, sent: unknown[]): Stub[] {
  const { book, waiting } = read(fixture);
  const made = sent.map((id, i): Stub => {
    const known = nameFor(waiting, id);
    const note = has(book, id) || sent.indexOf(id) < i ? '2nd ticket' : known === undefined ? 'no order' : undefined;
    return { id: short(id), name: known ?? (has(book, id) ? book[id] : '?'), note, tone: note ? 'bad' : 'good' };
  });
  return made.concat(lacking(fixture).filter(id => !sent.includes(id))
    .map(id => ({ id, name: nameFor(waiting, id) ?? '?', note: 'never sent', tone: 'bad' as Tone, open: true })));
}

const HIGH = 21;
/** Tickets three to a row under a heading, and where the next section starts. */
function section(title: string, stubs: Stub[], empty: string, top: number) {
  const shown = stubs.slice(0, 9);
  const rows = Math.max(1, Math.ceil(shown.length / 3));
  return {
    end: top + 9 + rows * (HIGH + 3) + 2,
    draw: <g key={title}>
      <text x="65" y={top + 6}>{title}{stubs.length > 9 ? ' (+' + (stubs.length - 9) + ' more)' : ''}</text>
      {!shown.length && <text className="fin-small" x="65" y={top + 21}>{empty}</text>}
      {shown.map((stub, i) => {
        const inRow = Math.min(3, shown.length - i + i % 3);
        const x = 65 - (inRow * 43 - 3) / 2 + (i % 3) * 43;
        const y = top + 9 + Math.floor(i / 3) * (HIGH + 3);
        return <g key={i} className={'tone-' + stub.tone + (stub.open ? ' fin-open' : '')}>
          <path className="fin-stub" d={'M' + x + ' ' + y + 'h40v8a2.5 2.5 0 0 0 0 5v8h-40v-8a2.5 2.5 0 0 0 0-5z'} />
          <text className="fin-stub-id" x={x + 20} y={y + 8}>{cut(stub.id, 7)}</text>
          <text className="fin-stub-line" x={x + 20} y={y + (stub.note ? 13.5 : 16)}>{cut(stub.name, 10)}</text>
          {stub.note && <text className="fin-stub-line" x={x + 20} y={y + 19}>{stub.note}</text>}
        </g>;
      })}
    </g>,
  };
}

function TicketBook(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { book, waiting } = read(fixture);
  const check = checks?.[selected];
  const sent = entries(check);
  const made = sent ? writes(fixture, sent) : [];
  const held = section('In the office book', Object.entries(book).map(([id, name]) => ({ id, name, tone: 'plain' })),
    'no tickets yet', 0);
  const queue = section('Timed out, no reply', waiting.map(([id, name]) => ({ id, name, tone: 'cool', open: true })),
    'nothing waiting', held.end);
  const output = section('Your retries', sent ? made : [],
    !check ? 'cast to see' : sent ? 'nothing' : 'no list of ids', queue.end);
  const names = (pairs: [string, string][]) => pairs.map(([id, name]) => id + ' for ' + name).join(', ') || 'nothing';
  const label = 'The office book holds ' + names(Object.entries(book)) + '. Waiting with no reply: ' + names(waiting) + '. '
    + (!check ? 'Cast to see what your spell sends.' : !sent ? 'Your spell sent back no list of ids.'
      : made.length ? 'Your spell: ' + made.map(stub => stub.id + ' ' + (stub.note ?? 'sent once')).join(', ') + '.'
        : 'Your spell sends nothing.');
  return <Frame {...props} label="Lost replies" keys="Teal: a ticket that was needed. Coral: a second or missing one."
    detail={([[old, orders]]) => <>{Object.keys(old as object).length} held<br />{(orders as Order[]).length} waiting</>}>
    <svg className="fin-art" viewBox={'0 0 130 ' + output.end} role="img" aria-label={label}>
      {held.draw}{queue.draw}{output.draw}
    </svg>
  </Frame>;
}

export const tickets: Replay = {
  score: 'retries are safe.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => entries(check) !== undefined, 'a list of ticket ids');
    if (problem) return problem;
    const { book, waiting } = read(cases[index]);
    const need = lacking(cases[index]);
    const truth = !waiting.length ? 'No order is waiting, so nothing gets sent.'
      : !need.length ? 'The office already holds every waiting id, so nothing gets sent.'
        : 'The office lacks ' + need.join(' and ') + ', so ' + (need.length > 1 ? 'send each once.' : 'send it once.');
    if (check.ok) return truth + ' Your spell does just that.';
    const sent = entries(check)!;
    const old = sent.find(id => has(book, id));
    const twice = sent.find((id, i) => sent.indexOf(id) < i);
    const stray = sent.find(id => nameFor(waiting, id) === undefined);
    const lost = need.find(id => !sent.includes(id));
    const order = sent.find(Array.isArray);
    const fault = order !== undefined ? 'Your list holds ' + show(order, 24) + '. Send back ticket ids only.'
      : old !== undefined ? short(old) + ' is already in the book, so your spell writes a second ticket.'
      : twice !== undefined ? short(twice) + ' goes out twice, which writes a second ticket.'
        : stray !== undefined ? short(stray) + ' is not one of the waiting ids.'
          : lost !== undefined ? lost + ' never gets sent, so ' + nameFor(waiting, lost) + ' has no ticket for that trip.'
            : 'Send the ids in the order they timed out.';
    return truth + ' ' + fault;
  },
  View: TicketBook,
};
