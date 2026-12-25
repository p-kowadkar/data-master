import { Tokens, unusable } from '../../kit';
import type { Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import type { Fixture } from '../../../workshop/exercises';

type Call = [string, string[]];
type Spot = { row: number; column: number };
type Point = [number, number];

const read = ([inputs, expected]: Fixture) => ({ calls: inputs[0] as Call[], wanted: expected as string[][] });
/** The rounds a spell sent, or undefined when they are not lists of names. */
const rounds = (value: unknown) => Array.isArray(value)
  && value.every(turn => Array.isArray(turn) && turn.every(name => typeof name === 'string'))
  ? value as string[][] : undefined;
const roundOf = (plan: string[][], name: string) => plan.findIndex(turn => turn.includes(name));
const count = (n: number) => n + (n === 1 ? ' round' : ' rounds');
const and = (names: string[]) => names.length < 2 ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
const clip = (text: string) => text.length > 14 ? text.slice(0, 13) + '…' : text;

/** Every arrow of need that the spell's plan breaks, one sentence each. */
function early(calls: Call[], sent: string[][]) {
  return calls.flatMap(([name, needs]) => {
    const at = roundOf(sent, name);
    if (at < 0) return [];
    return needs.flatMap(need => {
      const back = roundOf(sent, need);
      if (back >= 0 && back < at) return [];
      return [back < 0 ? name + ' went out, but ' + need + ', which it needs, never did.'
        : back === at ? name + ' and ' + need + ' went out together, but ' + name + ' needs what ' + need + ' brings back.'
          : name + ' went out before ' + need + ', whose result it needs.'];
    });
  });
}

/** The first thing wrong with a plan of the right shape. */
function fault(calls: Call[], wanted: string[][], sent: string[][]) {
  const names = calls.map(([name]) => name);
  const flat = sent.flat();
  const rushed = early(calls, sent)[0];
  if (rushed) return 'In your rounds, ' + rushed;
  const missing = names.filter(name => !flat.includes(name));
  if (missing.length) return 'Your rounds never send ' + and(missing) + '.';
  const twice = names.find(name => flat.filter(other => other === name).length > 1);
  if (twice) return 'Your rounds send ' + twice + ' more than once.';
  const stranger = flat.find(name => !names.includes(name));
  if (stranger !== undefined) return 'Your rounds send “' + clip(stranger) + '”, which is not one of the calls.';
  // The call that was due soonest is the one that was held for no reason. Later ones may only be waiting on it.
  const late = names.filter(name => roundOf(sent, name) > roundOf(wanted, name))
    .sort((a, b) => roundOf(wanted, a) - roundOf(wanted, b))[0];
  if (late) return 'Your spell held ' + late + ' until round ' + (roundOf(sent, late) + 1) + ', though it could go in round '
    + (roundOf(wanted, late) + 1) + '.';
  if (sent.some(turn => !turn.length)) return 'One of your rounds is empty.';
  return 'Keep the listed order inside each round, and send each round as a list.';
}

const LEFT = 14;
const COLUMN = 32;
const WIDE = 26;
const HIGH = 14;
const GAP = 16;
const DRAWN = 7;
const BOWS = [0, 10, -10, 16, -16, 22, -22, 28, -28, 36, -36, 48, -48];
const SAMPLES = Array.from({ length: 47 }, (_, i) => (i + 1) / 48);

const centre = (spot: Spot) => LEFT + spot.column * COLUMN + 1 + WIDE / 2;
/** How far an arrow hangs below a row when both its calls left in that round. */
const sag = (from: Spot, to: Spot) => 6 + 5 * Math.abs(from.column - to.column);
const at = ([a, b, c, d]: Point[], t: number) => [0, 1].map(k =>
  (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]);

/** An arrow between two rounds, bent far enough that it never runs behind another call. */
function route(from: Spot, to: Spot, top: number[], boxes: Spot[], width: number) {
  const down = from.row < to.row;
  const side = Math.sign(to.column - from.column) * 5;
  const start: Point = [centre(from) + side, top[from.row] + (down ? HIGH : 0)];
  const end: Point = [centre(to) - side, top[to.row] + (down ? 0 : HIGH)];
  const bend = (along: number, down: number, bow: number): Point =>
    [start[0] + (end[0] - start[0]) * along + bow, start[1] + (end[1] - start[1]) * down];
  const others = boxes.filter(box => ![from, to].some(own => own.row === box.row && own.column === box.column));
  const clear = (path: Point[]) => SAMPLES.every(t => {
    const [x, y] = at(path, t);
    return x >= 9 && x <= width - 1 && !others.some(box =>
      Math.abs(x - centre(box)) < WIDE / 2 + 1 && y > top[box.row] - 1 && y < top[box.row] + HIGH + 1);
  });
  // A gentle curve first, then a squarer one.
  const curve = [.25, 0].flatMap(share => BOWS.map(bow =>
    [start, bend(.25, share, bow), bend(.75, 1 - share, bow), end])).find(clear);
  if (curve) {
    const [a, b, c, d] = curve;
    return {
      d: 'M' + a + 'C' + b + ' ' + c + ' ' + d,
      end: d, angle: Math.atan2(d[1] - c[1], d[0] - c[0]) * 180 / Math.PI,
    };
  }
  // No curve fits, so go round by the empty margin, keeping to the space between rounds.
  const step = down ? 6 : -6;
  return {
    d: 'M' + start + 'V' + (start[1] + step) + 'H10V' + (end[1] - step) + 'H' + end[0] + 'V' + end[1],
    end, angle: down ? 90 : -90,
  };
}

function Box(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { calls, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = rounds(check?.value);
  const names = calls.map(([name]) => name);
  const request = 'Calls asked: ' + calls.map(([name, needs]) => name + (needs.length ? ' needs ' + and(needs) : ' needs nothing')).join('; ') + '.';

  let drawing = <Tokens label={request} rows={[{
    name: 'calls asked for', items: calls.map(([name, needs]) => ({
      text: name, sub: needs.length ? 'needs ' + needs.join(', ') : 'needs nothing', tone: 'cool',
    })),
  }]} />;
  let repeated = false;
  let unsent: string[] = [];

  if (sent) {
    const turns = sent.slice(0, DRAWN).map(turn => [...new Set(turn.filter(name => names.includes(name)))]);
    const hidden = sent.length - turns.length;
    unsent = names.filter(name => !sent.some(turn => turn.includes(name)));
    const rows = unsent.length ? [...turns, unsent] : turns;
    const width = LEFT + Math.max(4, ...rows.map(row => row.length)) * COLUMN;
    const spot = (name: string): Spot | undefined => {
      const row = roundOf(turns, name);
      return row < 0 ? undefined : { row, column: turns[row].indexOf(name) };
    };
    const arrows = calls.flatMap(([name, needs]) => needs.flatMap(need => {
      const from = spot(need);
      const to = spot(name);
      return from && to ? [{ key: need + '>' + name, from, to }] : [];
    }));
    // A row with arrows under it gets the room they hang into.
    const hang = rows.map((_, row) => Math.max(5, ...arrows.filter(a => a.from.row === row && a.to.row === row)
      .map(a => sag(a.from, a.to) * .75 + 6)));
    const top = rows.map((_, row) => 4 + hang.slice(0, row).reduce((sum, below) => sum + HIGH + Math.max(GAP, below + 5), 0));
    const floor = rows.length ? top[rows.length - 1] + HIGH + hang[rows.length - 1] : 0;
    const height = floor + (hidden > 0 ? 12 : 0);
    const boxes = turns.flatMap((turn, row) => turn.map((_, column) => ({ row, column })));
    repeated = turns.some((turn, row) => turn.some(name => roundOf(turns, name) < row));
    const broken = early(calls, sent);
    const label = (sent.length ? 'Your rounds: ' + turns.map((turn, i) => 'round ' + (i + 1) + ', ' + (and(turn) || 'no listed call')).join('; ') + '.'
      : 'Your spell sent no rounds.') + (hidden > 0 ? ' ' + count(hidden) + ' more are not drawn.' : '')
      + (unsent.length ? ' Never sent: ' + and(unsent) + '.' : '') + (broken.length ? ' ' + broken.join(' ') : '');

    drawing = <svg className="signal-box" viewBox={'0 0 ' + width + ' ' + height} style={{ maxWidth: width * 3 }} role="img" aria-label={label}>
      {rows.map((_, i) => <g key={i}>
        <path className="signal-rail" d={'M' + LEFT + ' ' + (top[i] + 7) + 'H' + width} />
        <text className="signal-round" x="4" y={top[i] + 9.4}>{i < turns.length ? i + 1 : '×'}</text>
      </g>)}
      {arrows.map(({ key, from, to }) => {
        if (from.row === to.row) {
          const way = Math.sign(to.column - from.column) || 1;
          const start = centre(from) + way * 5;
          const end = centre(to) - way * 5;
          const low = top[to.row] + HIGH;
          return <g key={key} className="tone-bad">
            <path className="signal-need" d={'M' + start + ' ' + low + 'C' + start + ' ' + (low + sag(from, to)) + ' ' + end + ' ' + (low + sag(from, to)) + ' ' + end + ' ' + (low + 4)} />
            <path className="signal-head" d="M0 0-3 5 3 5z" transform={'translate(' + end + ' ' + low + ')'} />
          </g>;
        }
        const arrow = route(from, to, top, boxes, width);
        return <g key={key} className={from.row < to.row ? 'tone-plain' : 'tone-bad'}>
          <path className="signal-need" d={arrow.d} />
          <path className="signal-head" d="M0 0-5-3-5 3z" transform={'translate(' + arrow.end + ') rotate(' + arrow.angle + ')'} />
        </g>;
      })}
      {turns.flatMap((turn, row) => turn.map((name, column) => {
        const needs = calls.find(call => call[0] === name)?.[1] ?? [];
        const again = roundOf(turns, name) < row;
        const rushed = needs.some(need => { const back = roundOf(sent, need); return back < 0 || back >= row; });
        const tone = rushed ? 'bad' : row > roundOf(wanted, name) ? 'warm' : 'good';
        return <g key={row + name} className={'signal-call ' + (again ? 'again' : 'tone-' + tone)}>
          <rect x={LEFT + column * COLUMN + 1} y={top[row]} width={WIDE} height={HIGH} rx="3" />
          <text x={centre({ row, column })} y={top[row] + 9.3}>{name}</text>
        </g>;
      }))}
      {unsent.map((name, column) => <g key={name} className="signal-call unsent">
        <rect x={LEFT + column * COLUMN + 1} y={top[turns.length]} width={WIDE} height={HIGH} rx="3" />
        <text x={centre({ row: turns.length, column })} y={top[turns.length] + 9.3}>{name}</text>
      </g>)}
      {hidden > 0 && <text className="signal-round" x={width / 2} y={height - 4}>+ {count(hidden)} more</text>}
    </svg>;
  }

  return <div className="replay wide">
    <figure>{drawing}</figure>
    <div className="replay-side">
      <CaseCards {...props} label="Requests to the signal box"
        detail={fixture => <small>{read(fixture).calls.map(([name]) => name).join(', ')}</small>}
        verdict={(fixture, result) => signalVerdict(read(fixture).wanted, result)} />
      {props.select && sent && <p className="replay-key">
        Rows are rounds and arrows carry results. Teal left after all it needs, coral left too early, gold later than it had to.
        {repeated && ' A dashed gold box was already sent.'}
        {unsent.length > 0 && ' The × row was never sent.'}
      </p>}
    </div>
  </div>;
}

function signalVerdict(wanted: string[][], check?: WorkshopCheck) {
  if (!check) return 'Needs ' + count(wanted.length);
  if (check.ok) return count(wanted.length);
  const sent = rounds(check.value);
  if (sent) return 'Sent ' + count(sent.length);
  return check.value === undefined || check.value === null ? 'No answer' : 'Wrong shape';
}

export const signalBox: Replay = {
  score: 'plans run cleanly.',
  showcase: 1,
  explain(index, cases, checks) {
    const { calls, wanted } = read(cases[index]);
    const check = checks[index];
    const kind = 'a list of rounds, each a list of call names';
    if (check.actual?.startsWith('A value of type')) return 'Your spell sent back a value this box cannot use. It needs ' + kind + '.';
    const problem = unusable(check, value => rounds(value) !== undefined, kind);
    if (problem) return problem;
    const plan = 'The plan here is ' + wanted.map(and).join(', then ') + '.';
    if (check.ok) return plan + ' No call left before the results it needed were back.';
    return plan + ' ' + fault(calls, wanted, rounds(check.value)!);
  },
  View: Box,
};
