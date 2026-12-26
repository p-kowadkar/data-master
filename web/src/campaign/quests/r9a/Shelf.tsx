import { Frame, Matrix, Note, list, num, say, show, unusable } from '../../kit';
import type { Cell, Fixture, Replay, ReplayProps } from '../../kit';

// Every shelf on its own line, the queries running down through them, and after a cast what each choice of probes buys.

function read([args, wanted]: Fixture) {
  const [queries, centers, shelves, need, limit] = args as [number[], number[], number[][], number, number];
  return { queries, centers, shelves, need, limit, wanted: wanted as [number, number] | null };
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7;
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
/** For every number of probes: which queries get their nearest book of all, and what each one costs. */
function tries(fixture: Fixture) {
  const { queries, centers, shelves } = read(fixture);
  const books = shelves.flat();
  return shelves.map((_, extra) => {
    const searches = queries.map(query => {
      const gap = (at: number) => Math.abs(at - query);
      const order = centers.map((__, i) => i).sort((a, b) => gap(centers[a]) - gap(centers[b]));
      const opened = order.slice(0, extra + 1).flatMap(i => shelves[i]);
      const best = books.reduce((one, two) => gap(two) < gap(one) ? two : one);
      return { found: opened.includes(best), bill: centers.length + opened.length };
    });
    const found = searches.filter(search => search.found).length;
    const bills = searches.map(search => search.bill);
    return { probes: extra + 1, searches, found, bills, recall: found / queries.length, average: total(bills) / queries.length };
  });
}
/** The fewest probes that find enough nearest books. Opening every shelf finds them all. */
const enough = (fixture: Fixture) => tries(fixture).find(row => row.recall >= read(fixture).need)!;
const probesWord = (count: number) => count === 1 ? '1 probe' : count + ' probes';
const pair = (value: unknown) => Array.isArray(value) && value.length === 2;

function Shelf(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { queries, centers, shelves, need, limit, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const probes = num(list(check?.value)[0]);
  const rows = tries(cases[selected]);
  const mine = rows.find(row => row.probes === probes);
  const best = enough(cases[selected]);
  const top = Math.ceil(Math.max(...queries, ...centers, ...shelves.flat()) / 10) * 10 || 10;
  const x = (at: number) => 32 + at * 93 / top;
  const height = 17 + shelves.length * 15;
  const label = 'Shelves along a line from 0 to ' + top + '. ' + centers.map((center, i) => 'Shelf ' + i + ', center ' + center
    + ', books at ' + shelves[i].join(', ') + '.').join(' ') + ' Queries at ' + queries.join(', ') + '. Needed recall '
    + say(need) + ', lookup limit ' + say(limit) + '.';

  return <Frame {...props} label="Searches"
    keys={'Triangles are centers, gold marks are books, upright lines are queries.'
      + (check ? ' A teal query gets its nearest book with your probes, a coral dashed one does not. The boxed row is your probes.' : '')}
    detail={([args]) => <>{(args[0] as number[]).length} queries<br />recall {say(args[3] as number)}<br />limit {say(args[4] as number)}</>}>
    <svg className="r9a-shelf" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      {shelves.map((books, i) => <g key={i}>
        <rect className="r9a-lane" x="3" y={13 + i * 15} width="124" height="13" rx="2" />
        <text className="r9a-start" x="6" y={21.5 + i * 15}>shelf {i}</text>
        <path className="r9a-center" d={'M' + (x(centers[i]) - 3) + ' ' + (25 + i * 15) + 'h6l-3-5z'} />
        {books.map((book, k) => <rect key={k} className="r9a-book" x={x(book) - 1.2} y={15.5 + i * 15} width="2.4" height="7" rx=".6" />)}
      </g>)}
      {queries.map((query, k) => {
        const tone = !mine ? '' : mine.searches[k].found ? ' right' : ' missed';
        return <g key={k}>
          <path className={'r9a-slip' + tone} d={'M' + x(query) + ' 10V' + (height - 3)} />
          <text className={'r9a-slip-name' + tone} x={x(query)} y={k % 2 ? 5.5 : 9}>{say(query)}</text>
        </g>;
      })}
    </svg>
    {check && <>
      <Matrix label={'What each number of probes buys: ' + rows.map(row => probesWord(row.probes) + ' finds ' + row.found + ' of '
        + queries.length + ' at an average bill of ' + say(row.average)).join('; ') + '.'}
        corner="probes" rows={rows.map(row => row.probes)} cols={['found', 'average bill']}
        cells={rows.map((row): Cell[] => [
          { text: row.found + '/' + queries.length, tone: row.recall >= need ? 'good' : 'dim', shade: .7, mark: row.probes === probes },
          { text: say(row.average), tone: row.average > limit ? 'bad' : 'plain', shade: .4, mark: row.probes === probes },
        ])} />
      <Note>Needed: {wanted ? '[' + wanted[0] + ', ' + say(wanted[1]) + ']' : 'None, since ' + probesWord(best.probes)
        + ' costs ' + say(best.average) + ', over ' + say(limit)}. Your spell sent {check.value === null ? 'None' : show(check.value, 30)}.</Note>
    </>}
  </Frame>;
}

export const shelf: Replay = {
  score: 'searches tuned right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { queries, need, limit, wanted } = read(cases[index]);
    const best = enough(cases[index]);
    const truth = probesWord(best.probes) + ' is the fewest to reach recall ' + say(need) + ', at an average bill of '
      + say(best.average) + (wanted ? ', within the limit of ' + say(limit) + '.' : ', over the limit of ' + say(limit) + '.');
    if (check.value === null) return wanted ? truth + ' Your spell returned None.' : truth + ' Your spell refused it too.';
    if (!wanted) return truth + ' Return None, not ' + show(check.value, 30) + '.';
    const problem = unusable(check, pair, '[probes, average bill], or None');
    if (problem) return problem;
    if (check.ok) return truth;
    const [probes, bill] = list(check.value).map(num);
    if (probes !== best.probes) {
      const mine = tries(cases[index]).find(row => row.probes === probes);
      if (mine && mine.recall < need) return truth + ' Yours stops at ' + probesWord(probes) + ', which finds only '
        + mine.found + ' of ' + queries.length + '.';
      if (mine) return truth + ' Yours takes ' + probesWord(probes) + '. Take the smallest that finds enough.';
      return truth + ' Yours takes ' + show(list(check.value)[0], 12) + ' for probes.';
    }
    const books = best.bills.map(value => value - read(cases[index]).centers.length);
    const why = near(bill, total(best.bills)) ? ' Yours adds every query’s bill up: divide by the number of queries.'
      : near(bill, total(books) / queries.length) ? ' Yours leaves out the lookup for each center.'
        : near(bill, best.bills[best.bills.length - 1]) ? ' Yours is the last query’s bill alone.'
          : near(bill, Math.max(...best.bills)) ? ' Yours is the dearest query’s bill, not the average.' : ' Yours gives ' + show(list(check.value)[1], 12) + ' as the bill.';
    return truth + why;
  },
  View: Shelf,
};
