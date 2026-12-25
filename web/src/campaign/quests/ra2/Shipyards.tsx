import { CaseCards } from '../../replay';
import { answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Report = [string, number, number | null];
type Board = Record<string, unknown>;
type Wanted = Record<string, number | null>;

function read([[reports], wanted]: Fixture) {
  return { reports: reports as Report[], wanted: wanted as Wanted };
}
const isBoard = (value: unknown): value is Board =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const has = (board: object, pier: string) => Object.prototype.hasOwnProperty.call(board, pier);
const piersOf = (reports: Report[]) => [...new Set(reports.map(report => report[0]))];
const newestDay = (reports: Report[], pier: string) =>
  Math.max(...reports.filter(report => report[0] === pier).map(report => report[1]));
/** The drawing has room for six digits, a sentence for more. */
const said = (value: unknown, limit = 6) =>
  value === null ? 'closed' : typeof value === 'number' ? show(value, limit) + ' min' : show(value, 10);
const extras = (board: Board, wanted: Wanted) => Object.keys(board).filter(pier => !has(wanted, pier));
/** A range or a generator inside an answer arrives as None, which would read as a closed pier. */
const uncopied = (check: WorkshopCheck) => Boolean(check.actual?.includes('A value of type'));

/** What one yard posted: a board, or a few words for why there is none. */
function posted(check?: WorkshopCheck): Board | string {
  if (!check) return 'not posted yet';
  if (check.error) return 'the spell crashed';
  const value = answer(check);
  return isBoard(value) && !uncopied(check) ? value : 'no board came back';
}
/** The first pier a board gets wrong, or else the first one it made up. */
function fault(board: Board, reports: Report[], wanted: Wanted) {
  const pier = piersOf(reports).find(name => !has(board, name) || board[name] !== wanted[name]);
  return { pier, extra: extras(board, wanted)[0] };
}
const wrong = (board: Board, reports: Report[], wanted: Wanted) => {
  const { pier, extra } = fault(board, reports, wanted);
  return pier !== undefined || extra !== undefined;
};

function Yard({ top, title, order, reports, wanted, board }: {
  top: number; title: string; order: Report[]; reports: Report[]; wanted: Wanted; board: Board | string;
}) {
  const piers = piersOf(reports);
  const width = Math.min(40, (124 - 5 * (order.length - 1)) / Math.max(1, order.length));
  const left = 65 - (order.length * width + (order.length - 1) * 5) / 2;
  const slot = (126 - 3 * (piers.length - 1)) / Math.max(1, piers.length);
  const made = typeof board === 'string' ? 0 : extras(board, wanted).length;
  const whole = typeof board === 'string' ? board : !piers.length ? (made ? 'entries nobody reported' : 'an empty board') : '';
  const wholeTone = board === 'not posted yet' ? 'tone-dim' : typeof board !== 'string' && !made ? 'tone-good' : 'tone-bad';
  return <g transform={'translate(0 ' + top + ')'}>
    <text className="yard-name" x="2" y="7">{title}</text>
    {made > 0 && <text className="yard-extra tone-bad" x="128" y="7">+{made} unknown</text>}
    {!order.length && <g className="yard-card tone-dim">
      <rect x="40" y="11" width="50" height="25" rx="2" />
      <text x="65" y="26">no reports</text>
    </g>}
    {order.map(([pier, day, time], i) => {
      const x = left + i * (width + 5);
      return <g key={i} className={'yard-card ' + (day === newestDay(reports, pier) ? 'tone-warm newest' : 'tone-dim')}>
        <rect x={x} y="11" width={width} height="25" rx="2" />
        <text x={x + width / 2} y="18.5">{pier}</text>
        <text x={x + width / 2} y="25.5">day {day}</text>
        <text x={x + width / 2} y="32.5">{said(time)}</text>
        {i > 0 && <path d={'M' + (x - 4) + ' 21l3 2.5-3 2.5z'} />}
      </g>;
    })}
    {whole ? <g className={'yard-board ' + wholeTone}>
      <rect x="2" y="40" width="126" height="13" rx="2" />
      <text x="65" y="49">{whole}</text>
    </g> : piers.map((pier, i) => {
      const entries = board as Board;
      const there = has(entries, pier);
      const x = 2 + i * (slot + 3);
      return <g key={pier} className={'yard-board ' + (there && entries[pier] === wanted[pier] ? 'tone-good' : 'tone-bad')}>
        <rect x={x} y="40" width={slot} height="13" rx="2" />
        <text x={x + slot / 2} y="49">{pier} {there ? said(entries[pier]) : 'missing'}</text>
      </g>;
    })}
  </g>;
}

const heard = (order: Report[]) =>
  order.map(([pier, day, time]) => pier + ' day ' + day + ' ' + said(time)).join(', ') || 'nothing';
function reading(board: Board | string, reports: Report[], wanted: Wanted) {
  if (typeof board === 'string') return 'Its board: ' + board + '.';
  const entries = piersOf(reports).map(pier => pier + ' ' + (has(board, pier) ? said(board[pier]) : 'missing'));
  const made = extras(board, wanted).length;
  return 'Its board shows ' + (entries.join(', ') || 'no piers') + (made ? ', plus ' + made + ' unknown entries' : '') + '.';
}

function Shipyards(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const { reports, wanted } = read(cases[selected]);
  const backwards = [...reports].reverse();
  const first = posted(checks?.[selected]);
  const second = posted(painted?.[selected]);
  const label = 'Two shipyards hear the same reports. Yard A hears ' + heard(reports) + '. ' + reading(first, reports, wanted)
    + ' Yard B hears them in reverse order. ' + reading(second, reports, wanted);
  return <div className="replay">
    <figure>
      <svg className="yards" viewBox="0 0 130 115" role="img" aria-label={label}>
        <Yard top={0} title="Yard A hears" order={reports} reports={reports} wanted={wanted} board={first} />
        <path className="yard-wall" d="M2 57.5H128" />
        <Yard top={60} title="Yard B hears it backwards" order={backwards} reports={reports} wanted={wanted} board={second} />
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Report bundles"
        detail={([[all]]) => <small>{(all as Report[]).length
          ? (all as Report[]).map(([pier, day], i) => <span className="yard-line" key={i}>{pier} d{day}</span>)
          : 'no reports'}</small>}
        verdict={(_, check) => !check ? 'Post it' : check.ok ? 'Right board'
          : check.error || check.value === undefined ? 'No board' : 'Wrong board'} />
      {select && <p className="replay-key">A gold edge marks each pier’s newest report. Both yards should post the same board.</p>}
    </div>
  </div>;
}

export const yards: Replay = {
  score: 'boards are right.',
  samples: cases => cases.map(fixture => [[...read(fixture).reports].reverse()]),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const mixed = 'Your board holds something that is neither minutes nor None. Store each report’s minutes.';
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a dictionary from each pier to its minutes.';
    }
    if (uncopied(check) && check.actual?.startsWith('{')) return mixed;
    const problem = unusable(check, isBoard, 'a dictionary from each pier to its minutes');
    if (problem) return problem;
    if (uncopied(check)) return mixed;
    const { reports, wanted } = read(cases[index]);
    const board = check.value as Board;
    if (!reports.length) {
      return check.ok ? 'No reports came in, so the board stays empty, and yours did.'
        : 'No reports came in, so the board should be an empty dictionary. Yours has entries.';
    }
    const summary = piersOf(reports).map(pier => pier + ' ' + said(wanted[pier])).join(' and ');
    if (check.ok) {
      const truth = 'The newest days give ' + summary + ', and yard A posts that.';
      if (!painted) return truth;
      const other = posted(painted[index]);
      return truth + (typeof other !== 'string' && !wrong(other, reports, wanted)
        ? ' Yard B hears the reports backwards and agrees.' : ' Yard B hears them backwards and does not match.');
    }
    const { pier, extra } = fault(board, reports, wanted);
    if (pier !== undefined) {
      const newest = newestDay(reports, pier);
      const head = pier + '’s newest report is day ' + newest + ': ' + said(wanted[pier]) + '. ';
      if (!has(board, pier)) return head + 'Your board has no entry for ' + pier + '.';
      const entry = board[pier];
      if (entry !== null && typeof entry !== 'number') {
        return head + 'Your board holds ' + (typeof entry === 'string' ? 'the text ' : '') + show(entry, 14)
          + ' there. Copy the report’s own value, a number of minutes or None for closed.';
      }
      const older = reports.find(report => report[0] === pier && report[1] < newest && report[2] === entry);
      return head + 'Your board shows ' + said(entry, 14) + (older ? ', which is what day ' + older[1] + ' said.' : '.');
    }
    return 'The newest days give ' + summary + '. ' + (extra !== undefined
      ? 'Your board also lists ' + show(extra, 14) + ', which sent no report.' : 'Your board does not quite match that.');
  },
  showcase: 1,
  View: Shipyards,
};
