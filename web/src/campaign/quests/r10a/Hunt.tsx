import { list, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, clip, many } from './shared';

function read([inputs, expected]: Fixture) {
  const panes = inputs[0] as number[][];
  const across = Number(inputs[1]);
  const bird = Number(inputs[2]);
  const side = Math.round(Math.sqrt(panes[0].length));
  const counts = panes.map(pane => pane.filter(pixel => pixel === bird).length);
  const [row, column, pairs] = expected as [number, number, number];
  return { panes, across, bird, side, counts, row, column, pairs, due: row * across + column };
}

const name = (k: number, across: number) => 'pane [' + Math.floor(k / across) + ', ' + k % across + ']';

/** The pane a spell pointed at, or -1 when its row and column are not on the mural. */
function pointed({ panes, across }: ReturnType<typeof read>, value: unknown) {
  const [row, column] = list(value).map(num);
  const k = row * across + column;
  return Number.isInteger(row) && Number.isInteger(column) && row >= 0 && column >= 0 && column < across && k < panes.length ? k : -1;
}

function ShiftedMural(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const story = read(cases[selected]);
  const { panes, across, bird, side, counts, due } = story;
  const check = checks?.[selected];
  const mine = pointed(story, check?.value);
  const rows = Math.ceil(panes.length / across) * side;
  const cols = across * side;
  const cell = Math.min(24, Math.floor(116 / cols), Math.floor(96 / rows));
  const left = (130 - cols * cell) / 2;
  const top = 11;
  const corner = (k: number) => ({ x: left + (k % across) * side * cell, y: top + Math.floor(k / across) * side * cell });
  const frame = (k: number, inset: number) => ({
    x: corner(k).x + inset, y: corner(k).y + inset, width: side * cell - 2 * inset, height: side * cell - 2 * inset,
  });
  const floor = top + rows * cell;
  const sent = list(check?.value);
  const made = sent.length === 3 ? clip(show(sent[2], 12), 12) : '?';
  const label = 'A mural cut into ' + many(panes.length, 'pane') + ', ' + across + ' to a row. Bird pixels in each: '
    + panes.map((_, k) => name(k, across) + ' has ' + counts[k]).slice(0, 16).join(', ') + '. '
    + (!check ? 'Nothing is pointed at yet.' : mine < 0 ? 'Your spell pointed at no pane.' : 'Your spell pointed at ' + name(mine, across) + '.');

  return <Stage {...props} label="Shifted murals" keys="Gold pixels are the bird. Your pane is framed teal or coral, and a pale dashed frame marks the pane you missed."
    detail={([args]) => <>{many((args[0] as unknown[]).length, 'pane')}<br />{String(args[1])} to a row</>}
    verdict={(fixture, result) => {
      const owed = show(fixture[1], 40);
      if (!result) return 'Needs ' + owed;
      if (result.ok) return owed;
      return result.value === null || result.value === undefined ? 'No answer' : 'Sent ' + clip(show(result.value, 40), 18);
    }}>
    <svg className="r10a-mural" viewBox={'0 0 130 ' + (floor + 20)} role="img" aria-label={label}>
      <text className="r10a-head" x="65" y="7">the mural, pane by pane</text>
      {panes.flatMap((pane, k) => pane.map((pixel, j) => <g key={k + '.' + j}
        className={pixel === bird ? 'r10a-p1' : pixel ? 'r10a-p0' : 'r10a-glass'}>
        <rect x={corner(k).x + (j % side) * cell} y={corner(k).y + Math.floor(j / side) * cell} width={cell} height={cell} />
      </g>))}
      <path className="r10a-lead" d={panes.map((_, k) => 'M' + corner(k).x + ' ' + corner(k).y + 'h' + side * cell + 'v' + side * cell
        + 'h' + -side * cell + 'z').join('')} />
      {check && !check.ok && mine !== due && <rect className="r10a-due" {...frame(due, 2)} />}
      {mine >= 0 && <rect className={'r10a-frame ' + (check?.ok ? 'right' : 'missed')} {...frame(mine, 1.4)} />}
      <text className="r10a-soft" x="65" y={floor + 9}>{many(panes.length, 'token')} from {many(panes.length, 'pane')}</text>
      <text className="r10a-head" x="65" y={floor + 17}>{check ? 'your attention pairs: ' + made : 'how many attention pairs?'}</text>
    </svg>
  </Stage>;
}

export const hunt: Replay = {
  score: 'birds are found.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 3
      && value.every(part => Number.isInteger(part)), '[row, column, pairs], three whole numbers');
    if (problem) return problem;
    const story = read(cases[index]);
    const { panes, across, counts, due, pairs } = story;
    const n = panes.length;
    const truth = 'P' + name(due, across).slice(1) + ' holds ' + many(counts[due], 'bird pixel') + ', the most of any pane'
      + (counts.filter(count => count === counts[due]).length > 1 ? ', and comes first among its equals.' : '.');
    const sums = many(n, 'pane') + ', each attending to all ' + n + ', make ' + pairs + ' pairs.';
    if (check.ok) return truth + ' ' + sums;
    const mine = pointed(story, check.value);
    if (mine < 0) return truth + ' Your row and column are not on this mural.';
    if (mine !== due) return truth + ' Your ' + name(mine, across) + ' holds ' + counts[mine] + '.';
    return truth + ' Your pane is right, but ' + sums + ' You sent ' + say(num(list(check.value)[2])) + '.';
  },
  View: ShiftedMural,
};
