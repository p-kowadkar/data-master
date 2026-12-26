import { list, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Board, count, hasSet, inCell } from './Board';

const WIDE = 24;
const TALL = 28;
const MOST = 6;

function read([[grid, oil], wanted]: Fixture) {
  return { grid: grid as number[][], oil: oil as number[], wanted: wanted as number[][] };
}
const signed = (amount: number) => (amount < 0 ? '' : '+') + say(amount);
const same = (value: unknown, wanted: number) =>
  typeof value === 'number' && Math.abs(value - wanted) <= Math.max(1e-7 * Math.abs(wanted), 1e-8);
/** What the spell put at one place on the road, or undefined when it put nothing there. */
const placed = (rows: unknown[], r: number, c: number) => list(rows[r])[c];

function tally(value: unknown, wanted: number[][]) {
  const rows = list(value);
  const spare = rows.reduce<number>((sum, row, r) => sum + Math.max(0, list(row).length - (wanted[r]?.length ?? 0)), 0);
  const places = wanted.flatMap((row, r) => row.map((want, c) => ({ r, c, want, got: placed(rows, r, c) })));
  return { rows, places, spare, off: places.filter(place => !same(place.got, place.want)).length };
}

function Road(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { grid, oil, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  // A set keeps no order, so none of its lamps can be placed on the road.
  const unordered = hasSet(check);
  const { rows, places, spare, off } = tally(unordered ? [] : check?.value, wanted);
  const posts = Math.min(MOST, Math.max(1, oil.length, ...rows.slice(0, MOST).map(row => list(row).length)));
  const filled = rows.reduce<number>((last, row, r) => list(row).length ? r + 1 : last, 0);
  const lines = Math.min(MOST, Math.max(grid.length, filled));
  const width = Math.max(posts, 4) * WIDE + 8;
  const left = (width - posts * WIDE) / 2;
  const height = 17 + Math.max(1, lines) * TALL;
  const readings = (all: unknown[]) => all.slice(0, MOST)
    .map((row, r) => 'row ' + (r + 1) + ': ' + (Array.isArray(row) ? row.slice(0, MOST).map(item => inCell(item, 8)).join(', ') || 'nothing' : inCell(row, 8)))
    .join('; ');
  const result = !check ? 'Not cast yet.'
    : unordered ? 'Your answer holds a set, which keeps no order, so no lamps are lit.'
      : !Array.isArray(check.value) ? 'Your spell returned no rows.'
        : (!rows.length ? 'Your spell returned an empty list. ' : rows.every(Array.isArray) ? 'Your spell returned ' + readings(rows) + '. '
          : 'Your spell returned a list that is not made of rows. ')
          + (places.length ? (places.length - off) + ' of ' + count(places.length, 'lamp') + ' are right.' : '')
          + (spare ? ' It also shows ' + count(spare, 'spare lamp') + '.' : '');
  const label = 'Road lamps in ' + count(grid.length, 'row') + '. Top-ups by post: ' + oil.map(signed).join(', ') + '. '
    + (grid.length ? 'Readings before the spell, ' + readings(grid) + '. ' : '') + result;
  return <Board {...props} label="Stretches of road" keys="Each sign is that post’s top-up. Teal is right, coral with a cross is wrong or spare, an empty dashed lamp was left dark."
    detail={fixture => {
      const it = read(fixture);
      return <>{it.grid.length ? it.grid.length + ' × ' + it.oil.length : 'no rows'}<br />{it.oil.map(signed).join(' ')}</>;
    }}
    verdict={(fixture, entry) => {
      const it = read(fixture);
      const lamps = it.wanted.reduce((sum, row) => sum + row.length, 0);
      if (!entry) return count(lamps, 'lamp');
      if (entry.ok) return lamps ? 'All lit' : 'Empty';
      if (hasSet(entry)) return 'Has a set';
      if (!Array.isArray(entry.value)) return entry.value === null || entry.value === undefined ? 'No answer' : 'Not rows';
      if (!entry.value.every(Array.isArray)) return 'Not rows';
      const wrong = tally(entry.value, it.wanted).off;
      return wrong ? wrong + ' off' : 'Wrong shape';
    }}>
    <svg className="r0a-road" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={label}>
      {oil.slice(0, posts).map((amount, c) => <g key={c} className="r0a-sign">
        <path className="r0a-post" d={'M' + (left + c * WIDE + WIDE / 2) + ' 12V' + (height - 2)} />
        <rect x={left + c * WIDE + 3} y="2" width={WIDE - 6} height="11" rx="2" />
        <text x={left + c * WIDE + WIDE / 2} y="10">{signed(amount)}</text>
      </g>)}
      {!lines && <text x={width / 2} y="34">No lamps on this stretch.</text>}
      {Array.from({ length: lines }, (_, r) => Array.from({ length: posts }, (_, c) => {
        const was = grid[r]?.[c];
        const want = wanted[r]?.[c];
        const got = check ? placed(rows, r, c) : undefined;
        if (was === undefined && got === undefined) return null;
        const state = !check ? 'idle' : want === undefined ? 'extra' : got === undefined ? 'dark' : same(got, want) ? 'lit' : 'off';
        const x = left + c * WIDE + WIDE / 2;
        const y = 17 + r * TALL;
        return <g key={r + '-' + c} className={'r0a-lamp ' + state}>
          <path d={'M' + (x - 6) + ' ' + (y + 4) + 'L' + x + ' ' + y + 'L' + (x + 6) + ' ' + (y + 4) + 'Z'} />
          <rect x={x - 9} y={y + 4} width="18" height="15" rx="3" />
          <text x={x} y={y + 14}>{!check ? say(was) : got === undefined ? '' : inCell(got, 5)}</text>
          {(state === 'off' || state === 'extra') && <g className="r0a-cross" transform={'translate(' + (x + 8.5) + ' ' + (y + 4.5) + ')'}>
            <circle r="3.6" />
            <path d="M-1.6-1.6l3.2 3.2M1.6-1.6l-3.2 3.2" />
          </g>}
          {check && was !== undefined && <text className="r0a-was" x={x} y={y + 25}>was {say(was)}</text>}
        </g>;
      }))}
    </svg>
  </Board>;
}

export const lanterns: Replay = {
  score: 'stretches of road lit right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of rows.';
    const problem = unusable(check, Array.isArray, 'a list of rows');
    if (problem) return problem;
    // A set reaches the replay as a sorted list, so its order can't be quoted back.
    if (hasSet(check)) {
      return 'Your answer holds a set. A set keeps no order and drops repeats, so build each row as a list.';
    }
    const { grid, oil, wanted } = read(cases[index]);
    const rule = oil.length === 1 ? 'The one post adds ' + signed(oil[0]) + ' in every row.'
      : 'The posts add ' + oil.map(signed).join(', ') + ' from left to right, in every row.';
    if (check.ok) {
      return grid.length ? rule + ' Your spell lit every lamp that way.' : 'This stretch has no rows, so the answer is an empty list, and yours is.';
    }
    const { rows, places } = tally(check.value, wanted);
    // A zip nested in the answer arrives as null, but Python's printout still names it.
    if (check.actual?.includes('A value of type zip')) return rule + ' Part of your answer is still a zip. Wrap it in list() to get real lamps.';
    const flat = rows.findIndex(row => !Array.isArray(row));
    if (flat >= 0) {
      const stray = rows[flat] === null ? 'something that is not a list' : inCell(rows[flat], 10);
      return rule + ' Yours is not a list of rows: it holds ' + stray + ' where a row belongs.';
    }
    const faults: string[] = [];
    if (rows.length !== wanted.length) {
      faults.push('The road has ' + (wanted.length ? count(wanted.length, 'row') : 'no rows') + ', and your spell sent back '
        + (rows.length >= 64 ? 'at least 64' : rows.length) + '.');
    }
    const wrong = places.find(place => place.got !== undefined && !same(place.got, place.want));
    const uneven = wanted.findIndex((row, r) => r < rows.length && list(rows[r]).length !== row.length);
    if (wrong) {
      faults.push('Row ' + (wrong.r + 1) + ', post ' + (wrong.c + 1) + ' read ' + say(grid[wrong.r][wrong.c]) + ' and that post adds '
        + signed(oil[wrong.c]) + ', so it should show ' + say(wrong.want) + '. '
        // A near miss that rounds to the right number is printed in full.
        + (wrong.got === null ? 'Yours has no number there.'
          : 'Yours shows ' + (typeof wrong.got === 'number' && say(wrong.got) === say(wrong.want) ? wrong.got : inCell(wrong.got, 10)) + '.'));
    } else if (uneven >= 0) {
      const length = list(rows[uneven]).length;
      faults.push('Row ' + (uneven + 1) + ' has ' + count(wanted[uneven].length, 'lamp') + ', and yours has ' + (length >= 64 ? 'at least 64' : length) + '.');
    }
    return rule + ' ' + (faults.join(' ') || 'Yours has those numbers, but not as a plain list of rows.');
  },
  View: Road,
};
