import { Frame, Note, answer, list, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Row = [unknown, number, number];
type Side = 'train' | 'test' | 'both' | 'out';
const LEFT = 38;
const WIDE = 90;
const LANE = 23;
const TOP = 13;

function read([[rows, cutoff, held], wanted]: Fixture) {
  const [train, test] = wanted as [number[], number[]];
  return { rows: rows as Row[], cutoff: Number(cutoff), held: held as unknown[], train, test };
}
const farmName = (value: unknown) => typeof value === 'number' ? 'farm ' + value : String(value);
const side = (i: number, train: unknown[], test: unknown[]): Side =>
  train.includes(i) ? (test.includes(i) ? 'both' : 'train') : test.includes(i) ? 'test' : 'out';
const pair = (value: unknown): value is [unknown[], unknown[]] => Array.isArray(value) && value.length === 2 && value.every(Array.isArray);
/** The two lists a spell sent back, or undefined. A set arrives sorted, so its type name rules it out. */
function sent(check?: WorkshopCheck) {
  const value = answer(check);
  return pair(value) && !check?.actual?.startsWith('A value') ? [list(value[0]), list(value[1])] : undefined;
}
const isRow = (item: unknown, count: number): item is number =>
  typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < count;
const some = (items: number[]) => !items.length ? 'no row' : (items.length === 1 ? 'row ' : 'rows ')
  + items.slice(0, 10).join(', ') + (items.length > 10 ? ', …' : '');
const same = (mine: unknown[], wanted: number[]) => mine.length === wanted.length && wanted.every((row, i) => mine[i] === row);

function AlmanacPage(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { rows, cutoff, held, train, test } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = sent(check);
  const days = [...new Set(rows.map(row => row[1]))].sort((a, b) => a - b);
  const farms = [...new Set(rows.map(row => row[0]))];
  const column = WIDE / days.length;
  const fence = LEFT + days.filter(day => day < cutoff).length * column;
  const height = TOP + farms.length * LANE + 12;
  const truth = rows.map((_, i) => side(i, train, test));
  const placed = mine && rows.map((_, i) => side(i, mine[0], mine[1]));
  const wrong = placed ? rows.map((_, i) => i).filter(i => placed[i] !== truth[i] && placed[i] !== 'out') : [];
  const lost = placed ? rows.map((_, i) => i).filter(i => placed[i] === 'out' && truth[i] !== 'out') : [];
  const label = 'An almanac of ' + rows.length + (rows.length === 1 ? ' row' : ' rows') + '. The cutoff is day ' + cutoff
    + '. Held out: ' + (held.length ? held.map(farmName).join(', ') : 'no farm') + '. '
    + rows.map(([farm, day, seen], i) => 'Row ' + i + ' is ' + farmName(farm) + ', day ' + day + ', features written on day ' + seen
      + (placed ? ', and your spell puts it in ' + (placed[i] === 'out' ? 'neither list' : placed[i]) : '') + '.').join(' ')
    + (placed ? ' Wrongly placed: ' + some(wrong) + '. Left out: ' + some(lost) + '.'
      : check ? ' Your spell sent back no pair of lists.' : '');

  return <Frame {...props} label="Almanacs"
    keys="* means seen is later than day. Teal trains, gold tests, dim stays out. Coral is in the wrong list, and a coral outline is missing."
    detail={fixture => {
      const page = read(fixture);
      return <>cutoff {page.cutoff}<br />held: {page.held.length ? page.held.map(String).join(', ') : 'none'}<br />{page.rows.length} {page.rows.length === 1 ? 'row' : 'rows'}</>;
    }}>
    <svg className="r2b-almanac" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r2b-paper" x=".5" y=".5" width="129" height={height - 1} rx="3" />
      <text className="r2b-end" x={LEFT - 3} y="9">day</text>
      {days.map((day, i) => <text key={day} x={LEFT + (i + .5) * column} y="9">{day}</text>)}
      {farms.map((farm, lane) => {
        const y = TOP + lane * LANE;
        const out = held.includes(farm);
        return <g key={lane}>
          {out && <rect className="r2b-held" x="3" y={y + 1} width="124" height={LANE - 2} rx="2" />}
          <text className="r2b-start" x="5" y={y + (out ? 11 : 14)}>{farmName(farm).slice(0, 8)}</text>
          {out && <text className="r2b-start r2b-small" x="5" y={y + 18}>held out</text>}
        </g>;
      })}
      {rows.map(([farm, day, seen], i) => {
        const together = rows.map((_, k) => k).filter(k => rows[k][0] === farm && rows[k][1] === day);
        const width = Math.min(17, (column - 2) / together.length);
        const x = LEFT + (days.indexOf(day) + .5) * column - width * together.length / 2 + together.indexOf(i) * width;
        const y = TOP + farms.indexOf(farm) * LANE + 3;
        const tone = !placed ? 'tone-cool' : placed[i] === truth[i]
          ? { train: 'tone-good', test: 'tone-warm', both: 'tone-bad', out: 'tone-dim' }[truth[i]]
          : placed[i] === 'out' ? 'tone-bad lost' : 'tone-bad';
        return <g key={i} className={'r2b-page ' + tone}>
          <rect x={x + .5} y={y} width={Math.max(2, width - 1)} height="17" rx="2" />
          <text x={x + width / 2} y={y + 8}>{i}{seen > day ? '*' : ''}</text>
          {placed && placed[i] !== 'out' && <text className="r2b-small" x={x + width / 2} y={y + 14.5}>{placed[i]}</text>}
        </g>;
      })}
      <path className="r2b-fence" d={'M' + fence + ' 11V' + (height - 10)} />
      <text className={'r2b-fence-name ' + (fence > 96 ? 'r2b-end' : fence < 60 ? 'r2b-start' : '')} x={fence} y={height - 3}>
        cutoff: day {cutoff}
      </text>
    </svg>
    {placed && <Note>Wrongly placed: {some(wrong)}. Left out: {some(lost)}.
      {mine!.flat().some(item => !isRow(item, rows.length)) && ' Some entries are not row indexes.'}</Note>}
  </Frame>;
}

export const almanac: Replay = {
  score: 'almanacs are clean.',
  explain(index, cases, checks) {
    const check = checks[index];
    // Sets and ranges first: some of them reach us as None.
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return [train, test], two lists of row indexes.';
    }
    const problem = unusable(check, pair, '[train, test], two lists of row indexes');
    if (problem) return problem;
    const { rows, cutoff, held, train, test } = read(cases[index]);
    const truth = 'With cutoff ' + cutoff + ', train takes ' + some(train) + ' and test takes ' + some(test) + '.';
    if (check.ok) return truth + ' Your spell picked just that.';
    const [first, second] = (check.value as [unknown[], unknown[]]).map(list);
    const fault = () => {
      const stray = [...first, ...second].find(item => !isRow(item, rows.length));
      if (stray !== undefined) return 'Yours includes ' + show(stray, 14) + ', which is not a row index here.';
      if (same(first, test) && same(second, train)) return 'The two lists are the wrong way round.';
      for (const [name, mine, wanted] of [['train', first, train], ['test', second, test]] as const) {
        const i = mine.find(item => isRow(item, rows.length) && !wanted.includes(item));
        if (!isRow(i, rows.length)) continue;
        const [farm, day, seen] = rows[i];
        const start = 'Yours puts row ' + i + ' in ' + name + ', but ';
        if (seen > day) return start + 'its features were written on day ' + seen + ', after its forecast on day ' + day + '.';
        if (name === 'train') {
          return start + (held.includes(farm) ? farmName(farm) + ' is held out, so the oracle would be graded on a farm it studied.'
            : 'day ' + day + ' is not before day ' + cutoff + '. It would train on what had not happened yet.');
        }
        return start + (held.includes(farm) ? 'day ' + day + ' is before day ' + cutoff + '.' : farmName(farm) + ' is not held out.');
      }
      for (const [name, mine, wanted] of [['train', first, train], ['test', second, test]] as const) {
        const i = wanted.find(row => !mine.includes(row));
        if (i !== undefined) return 'Yours leaves row ' + i + ' out of ' + name + ', and it belongs there.';
      }
      return 'Those are the right rows. Give each once, in order.';
    };
    return truth + ' ' + fault();
  },
  View: AlmanacPage,
};
