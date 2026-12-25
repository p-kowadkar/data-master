import { Frame, Note, answer, list, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Row = [unknown, number, boolean];
const LEFT = 38;
const WIDE = 90;
const LANE = 21;
const TOP = 13;

function read([[rows, cutoff, held], wanted]: Fixture) {
  return { rows: rows as Row[], cutoff: Number(cutoff), held: held as unknown[], wanted: wanted as number[] };
}
const farmName = (value: unknown) => typeof value === 'number' ? 'farm ' + value : String(value);
/** Why a row may not train the oracle. Empty when it may. */
function faults([farm, day, known]: Row, cutoff: number, held: unknown[]) {
  return [
    held.includes(farm) ? (typeof farm === 'number' ? '' : 'farm ') + farmName(farm) + ' is held out' : '',
    day >= cutoff ? 'day ' + day + ' is not before day ' + cutoff : '',
    known ? '' : 'its features were not known',
  ].filter(Boolean);
}
/** The list a spell sent back, or undefined for anything else. A set arrives sorted, so its type name rules it out. */
function sent(check?: WorkshopCheck) {
  const value = answer(check);
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? list(value) : undefined;
}
function unpack(value: unknown[], count: number) {
  const exists = (item: unknown): item is number =>
    typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < count;
  return { picked: value.filter(exists), strays: value.filter(item => !exists(item)) };
}
const some = (items: number[]) => !items.length ? 'none' : (items.length === 1 ? 'row ' : 'rows ')
  + items.slice(0, 10).join(', ') + (items.length > 10 ? ', …' : '');

function AlmanacPage(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { rows, cutoff, held } = read(cases[selected]);
  const check = checks?.[selected];
  const value = sent(check);
  const answered = value && unpack(value, rows.length);
  const picked = answered?.picked ?? [];
  const days = [...new Set(rows.map(row => row[1]))].sort((a, b) => a - b);
  const farms = [...new Set(rows.map(row => row[0]))];
  const column = WIDE / days.length;
  const fence = LEFT + days.filter(day => day < cutoff).length * column;
  const height = TOP + farms.length * LANE + 12;
  const clear = (i: number) => !faults(rows[i], cutoff, held).length;
  const leaks = rows.map((_, i) => i).filter(i => picked.includes(i) && !clear(i));
  const lost = rows.map((_, i) => i).filter(i => !picked.includes(i) && clear(i));
  const label = 'An almanac of ' + rows.length + (rows.length === 1 ? ' row' : ' rows') + '. The forecast day is ' + cutoff
    + '. Held out: ' + (held.length ? held.map(farmName).join(', ') : 'no farm') + '. '
    + rows.map((row, i) => 'Row ' + i + ' is ' + farmName(row[0]) + ', day ' + row[1] + (row[2] ? '' : ', features unknown')
      + (answered ? (picked.includes(i) ? ', and your spell trains on it' : ', and your spell leaves it out') : '') + '.').join(' ')
    + (answered ? ' Rows that leak in: ' + some(leaks) + '. Good rows left out: ' + some(lost) + '.'
      : check ? ' Your spell sent back no list.' : '');
  return <Frame {...props} label="Almanacs"
    keys="Teal trains. Coral leaks in. A coral outline is a good row left out. ? means features unknown."
    detail={fixture => {
      const page = read(fixture);
      return <>day {page.cutoff}<br />held: {page.held.length ? page.held.map(String).join(', ') : 'none'}<br />{page.rows.length} {page.rows.length === 1 ? 'row' : 'rows'}</>;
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
          <text className="r2b-start" x="5" y={y + (out ? 10 : 13)}>{farmName(farm).slice(0, 8)}</text>
          {out && <text className="r2b-start r2b-small" x="5" y={y + 17}>held out</text>}
        </g>;
      })}
      {rows.map((row, i) => {
        const day = days.indexOf(row[1]);
        const lane = farms.indexOf(row[0]);
        const same = rows.map((other, k) => k).filter(k => rows[k][0] === row[0] && rows[k][1] === row[1]);
        const width = Math.min(17, (column - 2) / same.length);
        const x = LEFT + (day + .5) * column - width * same.length / 2 + same.indexOf(i) * width;
        const y = TOP + lane * LANE + 3;
        const tone = !answered ? 'tone-cool'
          : picked.includes(i) ? (clear(i) ? 'tone-good' : 'tone-bad') : clear(i) ? 'tone-bad lost' : 'tone-dim';
        return <g key={i} className={'r2b-page ' + tone}>
          <rect x={x + .5} y={y} width={Math.max(2, width - 1)} height="15" rx="2" />
          <text x={x + width / 2} y={y + 10.5}>{i}{row[2] ? '' : '?'}</text>
        </g>;
      })}
      <path className="r2b-fence" d={'M' + fence + ' 11V' + (height - 10)} />
      <text className={'r2b-fence-name ' + (fence > 96 ? 'r2b-end' : fence < 60 ? 'r2b-start' : '')} x={fence} y={height - 3}>
        forecast: day {cutoff}
      </text>
    </svg>
    {answered && <Note>Leaks in: {some(leaks)}. Left out: {some(lost)}.
      {answered.strays.length > 0 && ' Some entries are not row indexes.'}</Note>}
  </Frame>;
}

export const almanac: Replay = {
  score: 'almanacs are clean.',
  explain(index, cases, checks) {
    const check = checks[index];
    // Sets and ranges first: some of them reach us as None.
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of row indexes, in order.';
    }
    const problem = unusable(check, Array.isArray, 'a list of row indexes');
    if (problem) return problem;
    const { rows, cutoff, held, wanted } = read(cases[index]);
    const truth = wanted.length ? 'Only ' + some(wanted) + ' may train for day ' + cutoff + '.'
      : 'No row here may train for day ' + cutoff + '.';
    if (check.ok) return truth + ' Your spell picked just that.';
    const { picked, strays } = unpack(list(check.value), rows.length);
    const leak = picked.find(i => faults(rows[i], cutoff, held).length);
    const twice = picked.find((row, at) => picked.indexOf(row) !== at);
    const missing = wanted.find(i => !picked.includes(i));
    const fault = strays.length ? 'Yours includes ' + show(strays[0], 14) + ', which is not a row index here.'
      : leak !== undefined ? 'Yours trains on row ' + leak + ', but ' + faults(rows[leak], cutoff, held).join(' and ') + '.'
        : twice !== undefined ? 'Yours lists row ' + twice + ' twice.'
          : missing !== undefined ? 'Yours leaves out row ' + missing + ', though its farm is not held out, it is dated before day '
            + cutoff + ' and its features were known.'
            : 'Those are the right rows. Return their indexes in order.';
    return truth + ' ' + fault;
  },
  View: AlmanacPage,
};
