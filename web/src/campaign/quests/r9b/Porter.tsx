import { Frame, Tokens, show, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';

type Remark = [string, string | null, string | null];
type Book = Record<string, string>;

const JETTIES: Record<string, [number, number]> = { North: [65, 9], East: [108, 37], South: [65, 65], West: [22, 37] };
/** Where the trunk stands on the way to each jetty, clear of the inn and the names. */
const LANDINGS: Record<string, [number, number]> = { North: [65, 24], East: [84, 37], South: [65, 52], West: [46, 37] };
const own = (book: object, key: string) => Object.prototype.hasOwnProperty.call(book, key);
const entry = (topic: string, value: unknown) => topic + ': ' + show(value).replace(/[“”]/g, '');
const phrase = (book: Book) => Object.entries(book).map(([topic, value]) => topic + ' ' + value).join(' and ') || 'nothing';
/** A book as a spell sent it, or undefined when it is not a dictionary. */
const asBook = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value)
  ? value as Record<string, unknown> : undefined;

function read([inputs, expected]: Fixture) {
  const guest = inputs[0] as string;
  const remarks = inputs[1] as Remark[];
  const wanted = expected as Book;
  // Which of the guest's remarks a later request to forget has wiped out.
  const gone = remarks.map(([who, topic, value], i) => who === guest && value !== null && remarks.slice(i + 1)
    .some(([other, name, next]) => other === guest && (name === null || (name === topic && next === null))));
  const forgotten = new Set(remarks.flatMap(([, topic, value], i) => gone[i] && topic !== null && wanted[topic] !== value ? [value!] : []));
  return { guest, remarks, wanted, gone, forgotten };
}

const truth = ({ guest, wanted }: ReturnType<typeof read>) => 'About ' + guest + ', the inn may use ' + phrase(wanted) + '.';

/** The first thing wrong with a book. */
function fault({ guest, remarks, wanted, gone }: ReturnType<typeof read>, book: Record<string, unknown>) {
  for (const [topic, value] of Object.entries(book)) {
    if (own(wanted, topic) && wanted[topic] === value) continue;
    if (topic === 'None') return 'Your book wrote down the request to forget as if it were a fact.';
    if (value === null) return 'Your book keeps a blank under ' + topic + '. Forgetting removes the entry.';
    if (remarks.some((remark, i) => gone[i] && remark[1] === topic && remark[2] === value))
      return 'Your book still holds ' + entry(topic, value) + ', which ' + guest + ' asked us to forget.';
    if (own(wanted, topic)) return 'Your book has ' + entry(topic, value) + ', but the newest is ' + wanted[topic] + '.';
    return 'Your book holds ' + entry(topic, value) + ', which ' + guest + ' never asked the inn to keep.';
  }
  const lost = Object.keys(wanted).find(topic => !own(book, topic))!;
  return 'Your book lost ' + entry(lost, wanted[lost]) + ', which ' + guest + ' still wants kept.';
}

function Desk(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { guest, remarks, wanted, gone, forgotten } = read(cases[selected]);
  const check = checks?.[selected];
  const book = asBook(check?.value);
  const pier = book && own(book, 'pier') ? book.pier : undefined;
  const jetty = typeof pier === 'string' && own(JETTIES, pier) ? pier : undefined;
  const at = jetty ? JETTIES[jetty] : undefined;
  // With no jetty to go to, the trunk never leaves the inn.
  const home = check !== undefined && !jetty;
  const trunk = jetty ? LANDINGS[jetty] : [71, 37];
  const moved = !check ? 'Waiting for your porter.' : !book ? 'Your porter got no guest book.'
    : jetty ? 'Your porter took the trunk to ' + jetty + '.' : 'Your porter kept the trunk at the inn, with no pier to use.';
  const log = 'Remarks in order: ' + (remarks.map(([who, topic, value]) => who + (topic === null ? ' says forget everything'
    : value === null ? ' says forget ' + topic : ' says ' + topic + ' is ' + value)).join(', ') || 'none') + '.';
  const kept = Object.entries(book ?? {});
  const lost = book ? Object.entries(wanted).filter(([topic]) => !own(book, topic)) : [];

  return <Frame {...props} label="Guest books" detail={([args]) => <>about {String(args[0])}<br />
    {(args[1] as Remark[]).length} {(args[1] as Remark[]).length === 1 ? 'remark' : 'remarks'}</>}
    keys="The trunk is where the pier in your book sends it. A struck remark is one this guest asked us to forget.">
    <svg className="porter-map" viewBox="0 0 130 74" role="img"
      aria-label={'Looking for ' + guest + '. ' + (forgotten.size ? 'Forgotten: ' + [...forgotten].join(', ') + '. ' : '') + moved}>
      <rect className="porter-water" x="0" y="0" width="130" height="74" rx="4" />
      {Object.entries(JETTIES).map(([name, [x, y]]) => <path key={name} className="porter-walk" d={'M65 37L' + x + ' ' + y} />)}
      {at && <path className={'porter-path tone-' + tone(check)} d={'M65 37L' + at[0] + ' ' + at[1]} />}
      {Object.entries(JETTIES).map(([name, [x, y]]) => <g key={name}
        className={'porter-jetty' + (forgotten.has(name) ? ' forgotten' : '') + (name === jetty ? ' chosen tone-' + tone(check) : '')}>
        <rect x={x - 18} y={y - 7} width="36" height="14" rx="3" />
        <text x={x} y={y + 2.4}>{name}</text>
        {forgotten.has(name) && <path d={'M' + (x - 13) + ' ' + y + 'H' + (x + 13)} />}
      </g>)}
      <g className="porter-inn">
        <rect x="52" y="30" width="26" height="14" rx="3" />
        <text x={home ? 58.5 : 65} y="39.4">inn</text>
      </g>
      {check && <g className={'porter-trunk tone-' + tone(check)} transform={'translate(' + trunk + ')'}>
        <path className="porter-handle" d="M-2.5-4v-2h5v2" />
        <rect x="-6" y="-4" width="12" height="8" rx="1.5" />
        <path d="M-2.5-4v8M2.5-4v8" />
      </g>}
      {check && !jetty && pier !== undefined && <text className="porter-lost" x="88" y="57">?</text>}
    </svg>
    <Tokens label={log} rows={[{
      name: 'remarks, oldest first', empty: 'none', items: remarks.map(([who, topic, value], i) => {
        if (topic === null) return { text: 'forget all', sub: who, tone: who === guest ? 'warm' : 'dim', mark: who === guest };
        if (value === null) return { text: 'forget ' + topic, sub: who, tone: who === guest ? 'warm' : 'dim', mark: who === guest };
        const text = topic + ' ' + value;
        return { text: gone[i] ? <s>{text}</s> : text, sub: who, tone: who !== guest ? 'dim' : gone[i] ? 'plain' : 'cool' };
      }),
    }]} />
    {book && <Tokens label={'Your book for ' + guest + ': ' + (kept.map(([topic, value]) => entry(topic, value)).join(', ') || 'empty')
      + (lost.length ? '. Missing: ' + lost.map(([topic, value]) => entry(topic, value)).join(', ') : '') + '.'} rows={[{
      name: 'your book for ' + guest, empty: 'empty', items: [
        ...kept.map(([topic, value]) => ({
          text: entry(topic, value), tone: own(wanted, topic) && wanted[topic] === value ? 'good' as const : 'bad' as const,
        })),
        ...lost.map(([topic, value]) => ({ text: entry(topic, value), sub: 'missing', tone: 'bad' as const })),
      ],
    }]} />}
  </Frame>;
}

export const porter: Replay = {
  score: 'guest books hold only what they should.',
  explain(index, cases, checks) {
    const story = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, value => asBook(value) !== undefined, 'a dictionary of topics');
    if (problem) return problem;
    return check.ok ? truth(story) : truth(story) + ' ' + fault(story, asBook(check.value)!);
  },
  View: Desk,
};
