import { Frame } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';

const WAYS = ['north', 'east', 'south', 'west'];
const WHO = ['map', 'caller', 'sign'];
const read = ([[tongues], wanted]: Fixture) => ({ tongues: tongues as string[][], wanted: wanted as string | null });
const and = (items: string[]) => items.length < 2 ? items.join('')
  : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);

/** The inputs that are there, and the ways that all of them allow. */
function hear(tongues: string[][]) {
  const present = tongues.map((ways, i) => ({ who: WHO[i], ways })).filter(input => input.ways.length);
  const common = present.length ? present[0].ways.filter(way => present.every(input => input.ways.includes(way))) : [];
  return { present, common };
}

type Said = { kind: 'shut' } | { kind: 'door' | 'stranger'; way: string } | { kind: 'other' };
/** What a spell did with the gate, or undefined before a cast. */
function said(check?: WorkshopCheck): Said | undefined {
  if (!check) return undefined;
  if (check.error || check.value === undefined) return { kind: 'other' };
  if (check.value === null) return { kind: 'shut' };
  // A float such as nan also arrives as text, but without Python's quotes.
  if (typeof check.value !== 'string' || !/^['"]/.test(check.actual ?? '')) return { kind: 'other' };
  return { kind: WAYS.includes(check.value) ? 'door' : 'stranger', way: check.value };
}
const clip = (text: string) => text.length > 10 ? text.slice(0, 9) + '…' : text;

const column = (i: number) => 49.5 + i * 35;

function Doors(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { tongues, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const heard = said(check);
  const tone: Tone = !check ? 'dim' : check.ok ? 'good' : 'bad';
  const opened = heard?.kind === 'door' ? WAYS.indexOf(heard.way) : -1;
  const status = !heard ? 'all doors wait'
    : heard.kind === 'door' ? 'opens ' + heard.way + (!check?.ok && wanted === null ? ', should stay shut' : '')
      : heard.kind === 'shut' ? 'gate stays shut'
        : heard.kind === 'stranger' ? 'no door “' + clip(heard.way) + '”'
          : 'no usable answer';
  const label = 'A gate with four doors: north, east, south and west. ' + tongues.map((ways, i) => ways.length
    ? 'The ' + WHO[i] + ' allows ' + and(ways) + (ways.length > 1 ? ', with ' + ways[0] + ' as its best guess' : '') + '.'
    : 'The ' + WHO[i] + ' is missing.').join(' ') + (heard ? ' Your spell: ' + status + '.' : ' All four doors are shut.');

  return <Frame {...props} label="Visitors at the gate" wide
    keys="A lit lamp means that input allows the way, and 1 marks its best guess. A dashed frame shows the door that should open."
    detail={fixture => <>{read(fixture).tongues.map((ways, i) =>
      <span key={i}>{WHO[i]} {ways.map(way => way.slice(0, 1).toUpperCase()).join(' ') || '–'}{i < 2 && <br />}</span>)}</>}>
    <svg className="doors-gate" viewBox="0 0 172 119" style={{ maxWidth: 480 }} role="img" aria-label={label}>
      {WAYS.map((way, i) => <text key={way} x={column(i)} y="8">{way}</text>)}
      {tongues.map((ways, row) => {
        const y = 19 + row * 15;
        return <g key={row}>
          <path className="doors-wire" d={'M36 ' + y + 'H168'} />
          <text className="doors-who" x="3" y={ways.length ? y + 2.3 : y - .5}>{WHO[row]}</text>
          {!ways.length && <text className="doors-missing" x="3" y={y + 5.5}>missing</text>}
          {WAYS.map((way, i) => {
            const state = !ways.length ? 'gone' : ways.includes(way) ? 'tone-warm' : 'off';
            return <g key={way} className={'doors-lamp ' + state}>
              <circle cx={column(i)} cy={y} r="5.4" />
              {ways[0] === way && <text x={column(i)} y={y + 2.3}>1</text>}
            </g>;
          })}
        </g>;
      })}
      {WAYS.map((way, i) => {
        const x = column(i);
        const open = opened === i;
        return <g key={way} className={'tone-' + tone}>
          <path className={'doors-arch' + (open ? ' open' : '')} d={'M' + (x - 12) + ' 102V78A12 12 0 0 1 ' + (x + 12) + ' 78V102Z'} />
          {open ? <path className="doors-leaf" d={'M' + (x - 12) + ' 78l8 4v23l-8-3z'} /> : <>
            <path className="doors-plank" d={'M' + (x - 4) + ' 68V102M' + (x + 4) + ' 68V102'} />
            <circle className="doors-knob" cx={x + 7} cy="88" r="1.6" />
          </>}
          {check && !check.ok && wanted === way && <path className="doors-wanted" d={'M' + (x - 15) + ' 104V78A15 15 0 0 1 ' + (x + 15) + ' 78V104Z'} />}
        </g>;
      })}
      <text className={'doors-status tone-' + tone} x="102" y="114">{status}</text>
    </svg>
  </Frame>;
}

export const gate: Replay = {
  score: 'visitors are answered rightly.',
  explain(index, cases, checks) {
    const { tongues } = read(cases[index]);
    const check = checks[index];
    const heard = said(check)!;
    if (heard.kind === 'other') {
      const sent = check.actual?.replace(/^A value/, 'a value') ?? 'nothing usable';
      return 'Your spell sent back ' + (sent.length > 40 ? sent.slice(0, 39) + '…' : sent)
        + '. The gate needs one way, as a string, or None.';
    }
    const { present, common } = hear(tongues);
    let truth: string;
    if (!present.length) truth = 'Every input is missing, so the gate has nothing to go on and stays shut.';
    else if (!common.length) truth = 'No way is allowed by every input that is present, so the gate stays shut.';
    else if (common.length > 1) truth = capital(and(common)) + ' still fit every input that is present, so the gate must not pick one.';
    else {
      const other = present.find(input => input.ways[0] !== common[0]);
      truth = 'Only ' + common[0] + ' is allowed by every input that is present.'
        + (other ? ' The ' + other.who + '’s best guess is ' + other.ways[0] + ', yet it still allows ' + common[0] + '.' : '');
    }
    if (check.ok) return truth + (heard.kind === 'door' ? ' Your gate opened it.' : ' Your gate stayed shut.');
    if (heard.kind === 'shut') return truth + ' Your spell sent back None, so the gate stayed shut.';
    if (heard.kind === 'stranger') return truth + ' Your spell sent “' + clip(heard.way) + '”, which is not one of the four doors.';
    const against = present.find(input => !input.ways.includes(heard.way));
    return truth + ' Your spell opened the ' + heard.way + ' door'
      + (!present.length ? ' with nothing to go on.' : against ? ', which the ' + against.who + ' does not allow.' : '.');
  },
  View: Doors,
};
