import { Frame, Note, num, say } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { problem, short } from './problem';

type Point = [number, number];
type Trip = [Point, Point, number];
const trip = (fixture: Fixture) => fixture[0] as Trip;
const place = (point: number[]) => '[' + point.map(say).join(', ') + ']';
const isPlace = (value: unknown) => Array.isArray(value) && value.length === 2 && value.every(item => !Number.isNaN(num(item)));

/** Where the player's spell put the boat, when it sent two real numbers. */
const landed = (check?: WorkshopCheck) => isPlace(check?.value) && !check?.actual?.startsWith('A value')
  ? check!.value as Point : undefined;

/** How much the floor would rise over a move if the slopes at the boat held the whole way. */
const change = ([sx, sy]: Point, [x, y]: Point, [newX, newY]: Point) => sx * (newX - x) + sy * (newY - y);
const going = (rise: number) => Math.abs(rise) < 1e-9 ? 'stays level'
  : (rise < 0 ? 'drops ' : 'climbs ') + short(Math.abs(rise));
const rises = (slope: number) => slope > 0 ? 'rises ' + say(slope) : slope < 0 ? 'falls ' + say(-slope) : 'stays level';
const floor = ([east, north]: Point) => 'Per step east the floor ' + rises(east) + '. Per step north it ' + rises(north) + '.';

/** The move as the slopes at the boat see it. They only hold close by, so a drop that beats one true step gets a warning. */
function judged(grad: Point, boat: Point, got: Point, wanted: Point) {
  if (!grad[0] && !grad[1]) return 'The floor is level here, so a step down goes nowhere.';
  const flattered = change(grad, boat, got) < change(grad, boat, wanted) - 0.001;
  return 'Going by these slopes, your move ' + going(change(grad, boat, got)) + ' and one true step '
    + going(change(grad, boat, wanted)) + '.'
    + (flattered ? ' The slopes only hold near the boat, so a longer jump may not really drop that far.' : '');
}

/** A paper boat whose keel sits on the given spot. */
const Boat = ({ x, y, tone }: { x: number; y: number; tone: string }) =>
  <g className={'r1a-boat ' + tone} transform={'translate(' + x + ' ' + y + ')'}>
    <path d="M-7-1H7L4 4H-4Z" />
    <path d="M-1-2V-10L5-2Z" />
  </g>;

/** The lake seen from above. Paler water lies over higher floor. */
function Lake(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [boat, grad, rate] = trip(cases[selected]);
  const wanted = cases[selected][1] as Point;
  const check = checks?.[selected];
  const got = landed(check);
  const steep = Math.hypot(...grad);
  const up = steep ? [grad[0] / steep, -grad[1] / steep] : [0, 0];
  // The word sits beside the arrow, not past its tip, so a boat sent uphill does not cover it.
  const turn = up[0] > 1e-9 || (Math.abs(up[0]) <= 1e-9 && up[1] > 0) ? 1 : -1;
  const beside = [-up[1] * turn, up[0] * turn];
  const gapBeside = 9 + 8 * Math.abs(beside[0]);
  const word = [up[0] * 20 + beside[0] * gapBeside, up[1] * 20 + beside[1] * gapBeside + 2];
  const right = [wanted[0] - boat[0], wanted[1] - boat[1]];
  const mine = got ? [got[0] - boat[0], got[1] - boat[1]] : [0, 0];
  // One scale for both moves. A wild one is cut off at the edge instead of shrinking the true one.
  const unit = Math.max(Math.hypot(...right), rate);
  const near = Math.hypot(...mine) <= unit * 3;
  const scale = 30 / Math.max(unit, near ? Math.hypot(...mine) : 0);
  const cut = Math.min(1, 40 / (Math.hypot(...mine) * scale || 1));
  const end = [mine[0] * scale * cut, -mine[1] * scale * cut];
  const goal = [right[0] * scale, -right[1] * scale];
  const label = 'A map of the lake around a paper boat at ' + place(boat) + '. ' + floor(grad) + ' '
    + (!check ? steep ? 'A gold arrow points uphill.' : 'The floor here is level.'
      : (got ? 'Your spell moved the boat to ' + place(got) + '. ' + judged(grad, boat, got, wanted)
        : 'Your spell gave no new position.') + ' One step downhill ends at ' + place(wanted) + '.');

  return <Frame {...props} label="Banks"
    detail={([args]) => <>at {place(args[0] as Point)}<br />grad {place(args[1] as Point)}<br />rate {say(Number(args[2]))}</>}
    wanted={fixture => fixture[1]}
    keys="The shading follows the slopes at the boat, paler meaning higher. The gold arrow points uphill. The pale circle is one true step down.">
    <svg className="r1a-lake" viewBox="-56 -48 112 96" role="img" aria-label={label}>
      {steep ? <g transform={'rotate(' + Math.atan2(up[1], up[0]) * 180 / Math.PI + ')'}>
        {Array.from({ length: 10 }, (_, i) => <rect key={i} className="r1a-water" x={-80 + i * 16} y="-80" width="16" height="160"
          style={{ opacity: .06 + i * .045 }} />)}
      </g> : <rect className="r1a-water" x="-56" y="-48" width="112" height="96" style={{ opacity: .25 }} />}
      <text x="0" y="-41">north ↑</text>
      <text x="43" y="44">east →</text>
      {steep > 0 && <g className="r1a-uphill">
        <path className="r1a-arrow" d={'M0 0L' + up[0] * 24 + ' ' + up[1] * 24} />
        <path d="M5 0-2-4v8z" transform={'translate(' + up[0] * 24 + ' ' + up[1] * 24 + ') rotate(' + Math.atan2(up[1], up[0]) * 180 / Math.PI + ')'} />
      </g>}
      {check && <circle className="r1a-spot" cx={goal[0]} cy={goal[1]} r="7" />}
      {got && <path className={'r1a-course ' + (check?.ok ? 'right' : 'missed')} d={'M0 0L' + end[0] + ' ' + end[1]} />}
      <circle className="r1a-start" r="2" />
      <Boat x={got ? end[0] : 0} y={got ? end[1] : 0} tone={!got ? '' : check?.ok ? 'right' : 'missed'} />
      {steep > 0 && <g className="r1a-uphill"><text x={word[0]} y={word[1]}>uphill</text></g>}
    </svg>
    <Note>{steep ? floor(grad) : got ? '' : 'The floor is level here.'}
      {got && ' ' + judged(grad, boat, got, wanted)}
      {got && !near && ' Your move is too long for this map, so the boat is drawn part of the way.'}</Note>
  </Frame>;
}

export const lake: Replay = {
  score: 'boats reach the right spot.',
  explain(index, cases, checks) {
    const [boat, grad, rate] = trip(cases[index]);
    const wanted = cases[index][1] as Point;
    const check = checks[index];
    const wrongKind = problem(check, isPlace, 'a position, [east, north]');
    if (wrongKind) return wrongKind;
    const truth = 'With grad ' + place(grad) + ' and rate ' + say(rate) + ', one step down moves '
      + say(wanted[0] - boat[0]) + ' east and ' + say(wanted[1] - boat[1]) + ' north, to ' + place(wanted) + '.';
    if (check.ok) return truth + ' Your boat went just there.';
    const got = check.value as Point;
    if (place(got) === place(wanted)) return truth + ' Yours differs past the third decimal.';
    return truth + ' Yours moved ' + short(got[0] - boat[0]) + ' east and ' + short(got[1] - boat[1]) + ' north, to '
      + '[' + got.map(short).join(', ') + '].' + (change(grad, boat, got) > 1e-9 ? ' That heads uphill.' : '');
  },
  showcase: 1,
  View: Lake,
};
