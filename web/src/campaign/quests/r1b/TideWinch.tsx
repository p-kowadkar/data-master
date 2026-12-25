import { Frame, Note, Tokens, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { apart, extra, howMany, near, sentList, told } from './shared';

function read([[x, curvature, rate, turns], wanted]: Fixture) {
  return { x: Number(x), curvature: Number(curvature), rate: Number(rate), turns: Number(turns), wanted: wanted as number[] };
}
/** Each turn of a winch that keeps a step only when the height drops. */
function steady(fixture: Fixture) {
  const { x, curvature, rate, turns } = read(fixture);
  const height = (at: number) => curvature * at * at;
  let at = x;
  let step = rate;
  return Array.from({ length: turns }, () => {
    const from = at;
    const target = from - step * 2 * curvature * from;
    const moved = height(target) < height(from);
    const turn = { from, target, rate: step, moved };
    if (moved) at = target;
    else step /= 2;
    return turn;
  });
}
const list = (values: unknown[]) => values.map(value => told(value, 9)).join(', ');
/** Rates halve into long fractions, such as 0.0625, which three decimals would misquote. */
const exact = (value: number) => String(+value.toPrecision(6)).replace('-', '−');
const turnsOf = (n: number) => n + (n === 1 ? ' turn' : ' turns');
/** Steeper ground draws a deeper valley: 24 units for curvature 1/8, up to 54 for 8 and beyond. */
const depthOf = (curvature: number) => 24 + 5 * Math.max(0, Math.min(6, Math.log2(curvature) + 3));

/** A step drawn as a bow with an arrowhead halfway. Going out and coming back bow to opposite sides. */
function jump(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const bow = Math.min(10, length * .16);
  const cx = (x1 + x2) / 2 - dy / length * bow;
  const cy = (y1 + y2) / 2 + dx / length * bow;
  return {
    line: 'M' + x1 + ' ' + y1 + 'Q' + cx + ' ' + cy + ' ' + x2 + ' ' + y2,
    head: 'translate(' + (x1 + 2 * cx + x2) / 4 + ' ' + (y1 + 2 * cy + y2) / 4 + ') rotate(' + Math.atan2(dy, dx) * 180 / Math.PI + ')',
  };
}

function TideWinch(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { x, curvature, turns, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const got = Array.from({ length: turns }, (_, i) => num(sent?.[i]));
  // The map fits the start, and stretches for a bounce up to 2.2 times as far. Anything farther is pinned to the wall.
  const reach = 1.15 * Math.max(Math.abs(x), ...got.map(Math.abs).filter(size => size <= 2.2 * Math.abs(x))) || 1;
  const depth = depthOf(curvature);
  const brim = 66 - depth;
  const px = (at: number) => 60 + 52 * Math.max(-1, Math.min(1, at / reach));
  const py = (at: number) => 66 - depth * Math.min(1, (at / reach) ** 2);
  const valley = Array.from({ length: 41 }, (_, i) => {
    const at = reach * (i - 20) / 20;
    return (i ? 'L' : 'M') + px(at) + ' ' + py(at);
  }).join('');
  const path = [x, ...got];
  const right = (i: number) => near(got[i], wanted[i]);
  // Turns that end on the same spot share one dot and one label.
  const spots = new Map<string, { at: number; turns: number[]; bad: boolean }>();
  path.forEach((at, turn) => {
    if (Number.isNaN(at)) return;
    const key = Math.abs(at) > reach ? (at > 0 ? 'right' : 'left') : say(px(at));
    const spot = spots.get(key) ?? { at, turns: [], bad: false };
    spot.turns.push(turn);
    spot.bad ||= turn > 0 && !right(turn - 1);
    spots.set(key, spot);
  });
  const flown = spots.has('left') || spots.has('right');
  // A label sits above its dot. If that lands on an earlier label it goes under the dot, then higher still.
  const taken: { middle: number; y: number; width: number }[] = [];
  const marks = Array.from(spots, ([key, spot]) => {
    const off = key === 'left' || key === 'right';
    const cx = px(spot.at);
    const cy = py(spot.at);
    const text = spot.turns.length > 4 ? spot.turns.slice(0, 3).join(', ') + '…' : spot.turns.join(', ');
    const at = off ? (key === 'right' ? 116 : 4) : cx;
    const anchor = at > 100 ? 'r1b-end' : at < 20 ? 'r1b-start' : '';
    const width = text.length * 2.6;
    const middle = anchor === 'r1b-end' ? at - width / 2 : anchor === 'r1b-start' ? at + width / 2 : at;
    const free = (row: number) => !taken.some(other =>
      Math.abs(other.middle - middle) < (other.width + width) / 2 + .8 && Math.abs(other.y - row) < 4.6);
    const y = off ? brim - 6 : [cy - 4.5, cy + 7.5, cy - 9.5, cy - 14.5].find(free) ?? cy - 19.5;
    taken.push({ middle, y, width });
    return { key, off, cx, cy, text, at, anchor, y, tone: !check ? 'warm' : spot.bad ? 'bad' : 'good' };
  });
  const moved = (i: number) => {
    const now = got[i];
    const before = path[i];
    if (Number.isNaN(now) || Number.isNaN(before)) return '';
    return now === before ? ', holds' : Math.abs(now) > Math.abs(before) ? ', climbs'
      : Math.abs(now) < Math.abs(before) ? ', sinks' : ', level';
  };
  const label = 'A valley whose height is ' + say(curvature) + ' × x². The winch starts at ' + say(x) + '. '
    + (turns ? 'The positions after its ' + turnsOf(turns) + ' should be ' + list(wanted) + '.' : 'No turns are run.')
    + (!check ? ' It has not been cast yet.' : sent ? ' Yours were ' + (sent.length ? list(sent.slice(0, turns)) : 'missing') + '.'
      : ' Your spell sent back no list.');
  return <Frame {...props} wide label="Tides"
    detail={fixture => {
      const { x: start, curvature: c, rate, turns: n } = read(fixture);
      return <>x {say(start)}, curve {say(c)}<br />rate {exact(rate)}, {turnsOf(n)}</>;
    }}
    keys="Numbers are turns, and 0 is the start. Pale rings show where each turn should end. Steeper ground draws a deeper valley.">
    <svg className="r1b-valley" viewBox={'0 ' + (brim - 12) + ' 120 ' + (92 - brim)} role="img" aria-label={label}>
      <path className="r1b-water" d={valley + 'Z'} />
      <path className="r1b-bank" d={valley} />
      <path className="r1b-mark" d="M60 66v7" />
      <text x="60" y="79">height {say(curvature)} × x², lowest at x = 0</text>
      {path.slice(1).map((at, i) => {
        if (Number.isNaN(at) || Number.isNaN(path[i]) || at === path[i]) return null;
        const { line, head } = jump(px(path[i]), py(path[i]), px(at), py(at));
        return <g key={i} className={'tone-' + (right(i) ? 'good' : 'bad')}>
          <path className="r1b-jump" d={line} />
          <path className="r1b-head" d="M2.8 0L-2 -2.4V2.4Z" transform={head} />
        </g>;
      })}
      {[x, ...wanted].map((at, i) => <circle key={i} className="r1b-goal" cx={px(at)} cy={py(at)} r="3.6" />)}
      {marks.map(mark => <g key={mark.key} className={'tone-' + mark.tone}>
        {mark.off ? <path className="r1b-off" d={'M' + mark.at + ' ' + brim + (mark.key === 'right' ? 'l-7-4v8z' : 'l7-4v8z')} />
          : <circle className="r1b-dot" cx={mark.cx} cy={mark.cy} r="2.2" />}
      </g>)}
      {marks.map(mark => <g key={mark.key} className={'tone-' + mark.tone}>
        <text className={mark.anchor} x={mark.at} y={mark.y}>{mark.text}</text>
      </g>)}
    </svg>
    <Tokens label={'Positions after each turn. ' + (turns ? got.map((value, i) => 'Turn ' + (i + 1) + ': '
      + (Number.isNaN(value) ? 'no number' : say(value)) + moved(i)).join('. ') + '.' : 'No turns.')}
      rows={[{
        name: 'position after each turn',
        items: [
          ...got.map((value, i) => ({
            text: !check ? '?' : sent && i < sent.length ? (Number.isNaN(value) ? told(sent[i]) : apart(value, wanted[i])) : '?',
            sub: 'turn ' + (i + 1) + moved(i),
            tone: (!check ? 'dim' : right(i) ? 'good' : 'bad') as Tone,
          })),
          ...(sent && sent.length > turns ? [{ text: extra(sent, turns), sub: 'extra', tone: 'bad' as Tone }] : []),
        ],
        empty: 'no turns',
      }]} />
    {flown && <Note>A triangle on the wall stands for turns that flew off the map.</Note>}
  </Frame>;
}

export const tideWinch: Replay = {
  score: 'tides are tamed.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const { x, curvature, turns, wanted } = read(cases[index]);
    const sent = sentList(check);
    if (!sent) return unusable(check, () => false, 'a list with the position after each turn');
    if (sent.length !== turns) {
      return turnsOf(turns) + ' should give ' + turns + (turns === 1 ? ' position' : ' positions')
        + ', the start not included. Yours sent ' + howMany(sent) + '.';
    }
    const path = steady(cases[index]);
    if (check.ok) {
      const held = path.filter(turn => !turn.moved && turn.from !== 0).length;
      const times = held === 1 ? 'once' : held + ' times';
      const end = wanted[wanted.length - 1] ?? x;
      if (end === 0) {
        return 'The winch reached the bottom, x = 0, ' + (held ? 'after holding ' + times + ' and halving its rate.'
          : 'without having to hold on the way down.');
      }
      return held ? 'The winch held ' + times + ', halving its rate, and ended at ' + say(end) + '.'
        : 'Every step went downhill, and the winch ended at ' + say(end) + '.';
    }
    const slip = wanted.findIndex((value, i) => !near(num(sent[i]), value));
    if (slip < 0) return 'The positions should be ' + list(wanted) + '. Yours were ' + list(sent) + '.';
    const { from, target, rate, moved } = path[slip];
    const mine = num(sent[slip]);
    const did = Number.isNaN(mine) ? 'Yours gave ' + told(sent[slip]) + '.'
      : near(mine, from) ? 'Yours stayed put.' : 'Yours went to ' + apart(mine, wanted[slip]) + '.';
    const before = exact(curvature * from * from);
    const after = exact(curvature * target * target);
    return 'Turn ' + (slip + 1) + ': from ' + exact(from) + ', a step at rate ' + exact(rate) + ' lands on ' + exact(target) + '. '
      + (moved ? 'The height drops from ' + before + ' to ' + after + ', so the winch should take it. '
        : 'The height there is ' + after + ', no lower than ' + before + ', so the winch should stay put and halve its rate. ') + did;
  },
  View: TideWinch,
};
