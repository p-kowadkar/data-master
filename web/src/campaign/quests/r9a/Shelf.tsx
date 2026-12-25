import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

// A shelf cut into sections, and a strip showing how the spell does for a slip anywhere along it.

const END = 60;
const SLIPS = 60;
/** Quarter marks can never be exactly halfway between two whole numbers, so no slip is a tie. */
const slip = (k: number) => k + 0.25;

function read([args, wanted]: Fixture) {
  const [query, centers, shelves, probes] = args as [number, number[], number[][], number];
  return { query, centers, shelves, probes, wanted: wanted as number };
}
/** The true rule for a slip anywhere, to compare the spell with. */
function search(query: number, centers: number[], shelves: number[][], probes: number) {
  const gap = (at: number) => Math.abs(at - query);
  const order = centers.map((_, i) => i).sort((a, b) => gap(centers[a]) - gap(centers[b]));
  const opened = order.slice(0, probes);
  const nearest = (books: number[]) => books.reduce((best, book) => gap(book) < gap(best) ? book : best);
  return { order, opened, best: nearest(opened.flatMap(i => shelves[i])), exact: nearest(shelves.flat()) };
}
/**
 * The spell's answer for a slip at every place. Teal is the budget's answer and also the nearest book, gold is the
 * budget's answer but not the nearest, coral breaks the rule. `full` counts the places it matches a full search.
 */
function sweep(fixture: Fixture, cells: WorkshopCheck[]) {
  const { centers, shelves, probes } = read(fixture);
  let full = 0;
  const marks = cells.map((cell, k) => {
    const truth = search(slip(k), centers, shelves, probes);
    const got = num(cell.value);
    if (got === truth.exact) full++;
    return got !== truth.best ? 'error' : truth.best === truth.exact ? 'full' : 'budget';
  });
  return { marks, full };
}
const names = (ids: number[]) => ids.length === 1 ? 'shelf ' + ids[0]
  : 'shelves ' + ids.slice(0, -1).join(', ') + ' and ' + ids[ids.length - 1];
const closest = (count: number) => count === 1 ? 'the closest shelf' : 'the ' + count + ' closest shelves';
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

function Shelf(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { query, centers, shelves, probes, wanted } = read(cases[selected]);
  const { order, opened, exact } = search(query, centers, shelves, probes);
  const check = checks?.[selected];
  const got = num(answer(check));
  const books = shelves.flat();
  const cells = painted?.slice(selected * SLIPS, (selected + 1) * SLIPS);
  const strip = cells?.length === SLIPS ? sweep(cases[selected], cells) : undefined;
  const marks = strip?.marks;
  const full = strip?.full;
  const errors = marks?.filter(mark => mark === 'error').length;
  const x = (at: number) => 5 + at * 120 / END;
  const sorted = centers.map((_, i) => i).sort((a, b) => centers[a] - centers[b]);
  const sections = sorted.map((i, place) => ({
    id: i,
    left: place ? (centers[sorted[place - 1]] + centers[i]) / 2 : 0,
    right: place < sorted.length - 1 ? (centers[i] + centers[sorted[place + 1]]) / 2 : END,
  }));
  const fetched = !Number.isNaN(got) && got >= 0 && got <= END;
  const label = 'A shelf from 0 to ' + END + '. ' + centers.map((center, i) => 'Shelf ' + i + ', center ' + center
    + ', books at ' + shelves[i].join(', ') + '.').join(' ') + ' The slip is at ' + say(query) + '. Budget: '
    + closest(probes) + ', which means ' + names(opened) + '. Shelves from closest to farthest: ' + order.join(', ') + '. '
    + (!check ? 'Not cast yet.' : (Number.isNaN(got) ? 'Your spell sent back no position.' : 'Your spell fetches ' + say(got) + '.')
      + ' The nearest book anywhere is at ' + exact + '. The right book for this budget is at ' + wanted + '.')
    + (marks ? ' Across ' + SLIPS + ' slips along the shelf, ' + full + ' match a full search and ' + errors
      + ' break the rule.' : '');

  return <Frame {...props} label="Slips"
    keys="Lit shelves fit the budget. Dashed outline: nearest book anywhere. Solid outline: yours. Strip: teal finds the nearest book, gold is a miss the budget forces, coral breaks the rule."
    detail={([args]) => <>slip {String(args[0])}<br />probes {String(args[3])}</>}>
    <svg className="r9a-shelf" viewBox={'0 0 130 ' + (marks ? 86 : check ? 63 : 55)} role="img" aria-label={label}>
      <text className="r9a-slip-name" x={Math.max(14, Math.min(116, x(query)))} y="7">slip {say(query)}</text>
      <path className="r9a-slip" d={'M' + x(query) + ' 9v9m-2.6-3 2.6 3.4 2.6-3.4'} />
      {sections.map(({ id, left, right }) => {
        const open = opened.includes(id);
        const middle = x((left + right) / 2);
        return <g key={id} className={open ? 'r9a-open' : 'r9a-shut'}>
          <rect x={x(left) + .5} y="19" width={x(right) - x(left) - 1} height="26" rx="2" />
          <text x={middle} y="25.5">shelf {id}</text>
          <text x={middle} y="52">{ORDINAL[order.indexOf(id)]}</text>
          <path className="r9a-center" d={'M' + (x(centers[id]) - 2.2) + ' 45h4.4l-2.2-3.4z'} />
        </g>;
      })}
      {books.map((book, i) => <rect key={i} className="r9a-book" x={x(book) - 1.1} y="29" width="2.2" height="11" rx=".5" />)}
      {check && <rect className="r9a-exact" x={x(exact) - 3.8} y="26.4" width="7.6" height="16.2" rx="3.4" />}
      {check && fetched && <rect className={'r9a-mine' + (check.ok ? ' right' : ' missed')} x={x(got) - 2.3} y="27.8" width="4.6" height="13.4" rx="2" />}
      {check && <text className={'r9a-reply' + (check.ok ? ' right' : ' missed')} x="65" y="60.5">
        {Number.isNaN(got) ? 'no position came back' : !books.includes(got) ? 'no book stands at ' + say(got)
          : 'you fetch the book at ' + got}
      </text>}
      {marks && <g>
        <text className="r9a-start r9a-soft" x="5" y="69">a slip at every place</text>
        {marks.map((mark, k) => <rect key={k} className={'r9a-' + mark} x={x(k) + .1} y="71" width="1.8" height="7" />)}
        <path className="r9a-pin" d={'M' + x(query) + ' 70v9'} />
        <text className="r9a-soft" x="65" y="84">{full} of {SLIPS} match a full search</text>
      </g>}
    </svg>
  </Frame>;
}

export const shelf: Replay = {
  score: 'slips are fetched right.',
  samples: cases => cases.flatMap(([args]) => Array.from({ length: SLIPS }, (_, k) => [slip(k), args[1], args[2], args[3]])),
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a book position');
    if (problem) return problem;
    const { query, centers, shelves, probes, wanted } = read(cases[index]);
    const { opened, exact } = search(query, centers, shelves, probes);
    const told = 'The budget covers ' + closest(probes) + ' to the slip, ' + names(opened)
      + ', where the nearest book is at ' + wanted + '.';
    if (check.ok) {
      return told + (exact === wanted ? ' Yours fetches it.'
        : ' Yours fetches it, though a shut shelf hides a nearer one at ' + exact + '.');
    }
    const got = num(check.value);
    const home = shelves.findIndex(books => books.includes(got));
    return told + ' Yours says ' + say(got) + (home < 0 ? ', and no book stands there.'
      : opened.includes(home) ? '.' : ', from shelf ' + home + ', which the budget leaves shut.');
  },
  View: Shelf,
};
