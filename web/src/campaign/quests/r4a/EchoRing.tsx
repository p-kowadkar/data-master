import { Frame, Tokens, say, show } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import { problem } from './problem';

type Echo = number[];
type Search = [[Echo, Echo[]], number];

const RING = 30;
/** How far the loudest echo and the query reach from the middle. */
const LOUDEST = 48;
const QUERY = 54;
const length = (echo: Echo) => Math.hypot(...echo);
const cosine = (a: Echo, b: Echo) => a.reduce((sum, value, i) => sum + value * b[i], 0) / (length(a) * length(b));
const degrees = (a: Echo, b: Echo) => Math.round(Math.acos(Math.max(-1, Math.min(1, cosine(a, b)))) * 180 / Math.PI);
const written = (echo: Echo) => '[' + echo.map(say).join(', ') + ']';
const loudness = (echo: Echo) => say(+length(echo).toFixed(1));
/** A step of the given reach in an echo's direction. The picture's y grows downward. */
const toward = (echo: Echo, reach: number) => [echo[0] / length(echo) * reach, -echo[1] / length(echo) * reach];

/** The smallest 5 by 4 window holding every point and its margin, so the picture fills its space. */
function frame(points: number[][]) {
  const left = Math.min(...points.map(([x, , margin]) => x - margin));
  const right = Math.max(...points.map(([x, , margin]) => x + margin));
  const top = Math.min(...points.map(([, y, margin]) => y - margin));
  const bottom = Math.max(...points.map(([, y, margin]) => y + margin));
  const width = Math.max(right - left, (bottom - top) * 1.25);
  const height = width / 1.25;
  return { width, box: [(left + right - width) / 2, (top + bottom - height) / 2, width, height].join(' ') };
}

/** The distance from a point to the line from the middle out to an end. */
function clearance([x, y]: number[], [endX, endY]: number[]) {
  const along = Math.max(0, Math.min(1, (x * endX + y * endY) / (endX * endX + endY * endY || 1)));
  return Math.hypot(x - along * endX, y - along * endY);
}

type Arrow = { ux: number; uy: number; x: number; y: number };

/** Where each echo's number has the most room: around its own head, clear of the other lines and marks. */
function numbers(arrows: Arrow[], query: number[]) {
  const taken: number[][] = [];
  const from = ([x, y]: number[], [otherX, otherY]: number[]) => Math.hypot(x - otherX, y - otherY);
  return arrows.map(({ ux, uy, x, y }) => {
    const room = (spot: number[]) => Math.min(clearance(spot, query) - 3,
      ...arrows.flatMap(other => [clearance(spot, [other.x, other.y]) - 5,
        from(spot, [other.x - other.ux * 3, other.y - other.uy * 3]) - 9, from(spot, [other.ux * RING, other.uy * RING]) - 6.5]),
      ...taken.map(other => from(spot, other) - 7));
    const best = [90, -90, 45, -45, 0, 135, -135].map(turn => {
      const [cos, sin] = [Math.cos(turn * Math.PI / 180), Math.sin(turn * Math.PI / 180)];
      return [x - ux * 3 + (ux * cos - uy * sin) * 10, y - uy * 3 + (ux * sin + uy * cos) * 10];
    }).reduce((kept, spot) => room(spot) > room(kept) + .01 ? spot : kept);
    taken.push(best);
    return best;
  });
}

/** Every echo at its own loudness, and again as a dot on one ring, where only direction is left. */
function Ring(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[query, echoes], wanted] = cases[selected] as Search;
  const check = checks?.[selected];
  const got = check?.value;
  const pick = typeof got === 'number' && Number.isInteger(got) && got >= 0 && got < echoes.length ? got : -1;
  const loudest = Math.max(...echoes.map(length));
  const [qx, qy] = toward(query, QUERY);
  const arrows = echoes.map((echo, i) => {
    const [ux, uy] = toward(echo, 1);
    const reach = LOUDEST * length(echo) / loudest;
    const [x, y] = [ux * reach, uy * reach];
    return { ux, uy, reach, x, y, tone: 'r4a-echo' + (i === pick ? check?.ok ? ' right' : ' missed' : '') };
  });
  const at = numbers(arrows, [qx, qy]);
  const { box, width } = frame([[-RING, -RING, 4], [RING, RING, 4], [qx, qy, 5],
    ...arrows.map(arrow => [arrow.x, arrow.y, 7]), ...at.map(([x, y]) => [x, y, 5])]);
  const label = 'Query points along ' + written(query) + '. ' + echoes.map((echo, i) =>
    'Echo ' + i + ' is ' + written(echo) + ', length ' + loudness(echo) + (checks ? ', ' + degrees(query, echo) + ' degrees off' : '')).join('. ')
    + '. ' + (!check ? 'Cast to see which echo your spell picks.'
      : (pick < 0 ? 'Your spell picked no echo.' : 'Your spell picked echo ' + pick + '.') + ' The closest direction is echo ' + wanted + '.');

  return <Frame {...props} label="Searches"
    detail={([args]) => <>query {written(args[0] as Echo)}<br />{(args[1] as Echo[]).length} echoes</>}
    keys="The gold band is the query. Arrow length is loudness. A dot on the ring is direction alone. A pale circle marks the closest echo.">
    <svg className="r4a-echoes" viewBox={box} role="img" aria-label={label}>
      <circle className="r4a-ring" r={RING} />
      <path className="r4a-query" d={'M0 0L' + qx + ' ' + qy} />
      {arrows.map(({ ux, uy, reach, x, y, tone }, i) => <g key={i} className={tone}>
        {reach < RING && <path className="r4a-ray" d={'M' + x + ' ' + y + 'L' + ux * RING + ' ' + uy * RING} />}
        <path className="r4a-beam" d={'M0 0L' + (x - ux * 3) + ' ' + (y - uy * 3)} />
      </g>)}
      {/* Heads and dots go on after every line, so a louder echo never hides a quieter one. */}
      {arrows.map(({ ux, uy, x, y, tone }, i) => <g key={i} className={tone}>
        <path className="r4a-head" d="M0 0L-6-3.2V3.2Z"
          transform={'translate(' + x + ' ' + y + ') rotate(' + Math.atan2(uy, ux) * 180 / Math.PI + ')'} />
        <circle className="r4a-dot" cx={ux * RING} cy={uy * RING} r="2.8" />
        {checks && i === wanted && <circle className="r4a-goal" cx={x - ux * 3.2} cy={y - uy * 3.2} r="6" />}
      </g>)}
      {arrows.map(({ tone }, i) => <g key={i} className={tone}>
        <text x={at[i][0]} y={at[i][1] + width * .025} style={{ fontSize: width * .07 }}>{i}</text>
      </g>)}
    </svg>
    <Tokens label="The echoes and their lengths" rows={[{
      items: echoes.map((echo, i) => ({
        text: i + ': ' + written(echo),
        sub: 'length ' + loudness(echo) + (checks ? ', ' + degrees(query, echo) + '° off' : ''),
        tone: i === pick ? check?.ok ? 'good' : 'bad' : 'cool',
        mark: !!checks && i === wanted,
      })),
    }]} />
  </Frame>;
}

export const echoes: Replay = {
  score: 'echoes traced.',
  explain(index, cases, checks) {
    const [[query, all], wanted] = cases[index] as Search;
    const check = checks[index];
    const wrongKind = problem(check, value => typeof value === 'number', 'the index of an echo');
    if (wrongKind) return wrongKind;
    const got = check.value as number;
    const truth = 'Echo ' + wanted + ' is ' + degrees(query, all[wanted]) + '° off the query, and none is closer.';
    if (check.ok) return truth + ' Your spell found it.';
    if (!Number.isInteger(got) || got < 0 || got >= all.length) return truth + ' The echoes are numbered 0 to ' + (all.length - 1) + '. Your spell sent ' + show(got) + '.';
    if (Math.abs(cosine(query, all[got]) - cosine(query, all[wanted])) < 1e-9) {
      return 'Echoes ' + wanted + ' and ' + got + ' are equally close in direction, so the first one, ' + wanted + ', wins. Your spell picked ' + got + '.';
    }
    return truth + ' Your spell picked echo ' + got + ', which is ' + degrees(query, all[got]) + '° off with length ' + loudness(all[got]) + '.';
  },
  View: Ring,
};
