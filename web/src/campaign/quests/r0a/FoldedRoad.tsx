import { list, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Board, count, hasSet, inCell } from './Board';

const CELL = 15;
const MAPS = 4;
const SIDE = 5;

type Map2D = unknown[][];
function read([[tiles], wanted]: Fixture) {
  return { tiles: tiles as number[][][], wanted: wanted as number[][][] };
}
const isMap = (value: unknown): value is Map2D => Array.isArray(value) && value.every(Array.isArray);
const longest = (map: Map2D) => Math.max(0, ...map.map(row => row.length));
const size = (map: Map2D) => !map.length ? 'no rows'
  : map.some(row => row.length !== map[0].length) ? 'uneven rows' : map.length + ' × ' + map[0].length;
const sameShape = (got: Map2D, want: Map2D) => got.length === want.length && got.every((row, r) => row.length === want[r].length);
/** Every place a tile belongs, or has landed, that does not hold the right tile. */
function misplaced(got: unknown, want: number[][]) {
  const map = isMap(got) ? got : [];
  const missed = want.reduce((sum, row, r) => sum + row.filter((tile, c) => map[r]?.[c] !== tile).length, 0);
  return missed + map.reduce((sum, row, r) => sum + row.filter((_, c) => want[r]?.[c] === undefined).length, 0);
}
const rowsOf = (map: Map2D) => !map.length ? 'no rows'
  : map.slice(0, SIDE).map(row => row.slice(0, SIDE).map(tile => inCell(tile, 6)).join(' ') || 'empty').join(' / ');

/** One map drawn as tiles, with the river running through the tiles that arrived along its top row. */
function Tiles({ map, want, river, x, y }: { map: Map2D; want?: Map2D; river: unknown[]; x: number; y: number }) {
  const shownRows = map.slice(0, SIDE).map(row => row.slice(0, SIDE));
  const cells = shownRows.flatMap((row, r) => row.map((tile, c) => ({ tile, r, c })));
  // Places the reader expects that the spell left empty.
  const holes = (want ?? []).slice(0, SIDE).flatMap((row, r) => row.slice(0, SIDE).map((_, c) => ({ r, c })))
    .filter(({ r, c }) => shownRows[r]?.[c] === undefined);
  const course = river.flatMap(tile => cells.filter(cell => cell.tile === tile).slice(0, 1));
  const middle = (at: { r: number; c: number }) => (x + at.c * CELL + CELL / 2) + ' ' + (y + at.r * CELL + CELL / 2);
  return <g>
    {holes.map(({ r, c }) => <rect key={'h' + r + '-' + c} className="r0a-tile hole" x={x + c * CELL + 1} y={y + r * CELL + 1} width={CELL - 2} height={CELL - 2} rx="2" />)}
    {cells.map(({ tile, r, c }) => <rect key={r + '-' + c} className={'r0a-tile' + (!want ? '' : want[r]?.[c] === tile ? ' home' : ' lost')}
      x={x + c * CELL} y={y + r * CELL} width={CELL} height={CELL} rx="2" />)}
    {course.length > 1 && <path className="r0a-river" d={'M' + course.map(middle).join('L')} />}
    {course.length === 1 && <circle className="r0a-spring" cx={x + course[0].c * CELL + CELL / 2} cy={y + course[0].r * CELL + CELL / 2} r="5.5" />}
    {cells.map(({ tile, r, c }) => <text key={r + '-' + c} className="r0a-value" x={x + c * CELL + CELL / 2} y={y + r * CELL + CELL / 2 + 2.5}>{inCell(tile, 4)}</text>)}
  </g>;
}

function Folds(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { tiles, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  // A set keeps no order, so a fold that holds one can't be laid out.
  const unordered = hasSet(check);
  const mine = unordered ? [] : list(check?.value);
  const maps = Math.min(MAPS, Math.max(tiles.length, mine.length));
  const side = Math.min(SIDE, Math.max(3, ...[...tiles, ...mine.filter(isMap)].flatMap(map => [map.length, longest(map)])));
  const grid = side * CELL;
  const width = grid * 2 + 30;
  const block = grid + 4;
  const height = 12 + Math.max(1, maps) * block;
  const result = !check ? 'Nothing is folded yet.'
    : unordered ? 'Your answer holds a set, which keeps no order, so no fold is drawn.'
      : !Array.isArray(check.value) ? 'Your spell returned no stack.'
        : mine.length === tiles.length ? '' : 'Your spell returned a list of ' + count(mine.length, 'item') + ', not one for each map.';
  const folded = (map: Map2D) => !map.length ? 'has no rows' : 'is ' + size(map) + ': ' + rowsOf(map);
  const label = (tiles.length ? '' : 'This stack holds no maps. ') + tiles.slice(0, MAPS).map((map, k) =>
    'Map ' + (k + 1) + ' arrives ' + size(map) + ': ' + rowsOf(map) + '. Its gold river links ' + (map[0] ?? []).join(', ') + '.'
    + (!check || k >= mine.length ? '' : isMap(mine[k]) ? ' Your fold ' + folded(mine[k] as Map2D) + ', with '
      + count(misplaced(mine[k], wanted[k]), 'tile') + ' out of place.' : ' Your fold is not a list of rows.')).join(' ') + ' ' + result;
  return <Board {...props} label="Stacks" keys="The gold river arrives along each top row. Folded right, it runs down the first column. Teal tiles are home, coral are not."
    detail={fixture => {
      const it = read(fixture).tiles;
      return <>{it.length ? count(it.length, 'map') : 'no maps'}<br />{it.length ? size(it[0]) : 'empty stack'}</>;
    }}
    verdict={(fixture, entry) => {
      const it = read(fixture);
      if (!entry) return 'Not folded';
      if (entry.ok) return 'Folded';
      if (hasSet(entry)) return 'Has a set';
      if (!Array.isArray(entry.value)) return entry.value === null || entry.value === undefined ? 'No answer' : 'Not maps';
      const got = entry.value as unknown[];
      if (got.length !== it.wanted.length) return 'Wrong count';
      if (!got.every((map, k) => isMap(map) && sameShape(map, it.wanted[k]))) return 'Wrong shape';
      return got.reduce<number>((sum, map, k) => sum + misplaced(map, it.wanted[k]), 0) + ' misplaced';
    }}>
    <svg className="r0a-folds" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={label}>
      <text x={grid / 2 + 2} y="8">arrived</text>
      <text x={grid + 28 + grid / 2} y="8">your fold</text>
      {!maps && <text x={width / 2} y={12 + block / 2}>No maps in this stack.</text>}
      {Array.from({ length: maps }, (_, k) => {
        const y = 12 + k * block;
        const map = tiles[k];
        const got = mine[k];
        const river = map?.[0] ?? [];
        const right = grid + 28;
        return <g key={k}>
          {map && <path className="r0a-arrow" d={'M' + (grid + 7) + ' ' + (y + CELL) + 'h15m-4-3 4 3-4 3'} />}
          {!map ? <text x={grid / 2 + 2} y={y + 10}>no such map</text>
            : !longest(map) ? <text x={grid / 2 + 2} y={y + 10}>no columns</text>
              : <Tiles map={map} river={river} x={2} y={y} />}
          {!check ? <Tiles map={[]} want={wanted[k]} river={[]} x={right} y={y} />
            : got === undefined ? <text x={right + grid / 2} y={y + 10}>{unordered ? 'a set' : 'no map'}</text>
              : !isMap(got) ? <text x={right + grid / 2} y={y + 10}>not rows</text>
                : !longest(got) && !longest(wanted[k] ?? []) ? <text x={right + grid / 2} y={y + 10}>{size(got)}</text>
                  : <Tiles map={got} want={wanted[k] ?? []} river={river} x={right} y={y} />}
        </g>;
      })}
    </svg>
  </Board>;
}

export const foldedRoad: Replay = {
  score: 'stacks folded right.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of maps.';
    const problem = unusable(check, Array.isArray, 'a list of maps');
    if (problem) return problem;
    // A set reaches the replay as a sorted list, so its order can't be quoted back.
    if (hasSet(check)) {
      return 'Your answer holds a set. A set keeps no order and drops repeats, so build each row as a list.';
    }
    const { tiles, wanted } = read(cases[index]);
    if (check.ok) {
      return tiles.length ? 'Every tile at row r, column c now sits at row c, column r, and the stack keeps its order.'
        : 'An empty stack has nothing to fold, and yours stays empty.';
    }
    const got = list(check.value);
    if (got.length !== wanted.length) {
      // Rows of plain tiles are one map that lost its place in the stack.
      if (got.every(row => Array.isArray(row) && row.length > 0 && !row.some(Array.isArray)) && got.length) {
        return 'Your spell sent back one map on its own. Return a list that holds every folded map, even when there is only one.';
      }
      return 'The stack has ' + (wanted.length ? count(wanted.length, 'map') : 'no maps') + ', and your spell sent back a list of '
        + (got.length >= 64 ? 'at least 64 items' : count(got.length, 'item')) + '. Return one folded map for each map that arrived.';
    }
    for (let k = 0; k < wanted.length; k++) {
      const map = got[k];
      const want = wanted[k];
      const name = 'Map ' + (k + 1);
      if (!isMap(map)) {
        // A zip nested in the answer arrives as null, but Python's printout still names it.
        if (check.actual?.includes('A value of type zip')) return name + ' is still a zip. Wrap it in list() to get real rows.';
        return name + ' should be a list of rows, and yours is ' + (map === null ? 'not one' : inCell(map, 24)) + '.';
      }
      if (!sameShape(map, want)) {
        const mine = size(map);
        return name + ' arrived ' + size(tiles[k]) + ', so it should come back ' + size(want) + '. Yours '
          + (mine === 'no rows' || mine === 'uneven rows' ? 'has ' : 'is ') + mine + '.';
      }
      for (let r = 0; r < want.length; r++) {
        for (let c = 0; c < want[r].length; c++) {
          if (map[r][c] !== want[r][c]) {
            const home = 'row ' + r + ', column ' + c;
            return name + ' has the right shape, but not the right tiles. Counting from 0, tile ' + inCell(want[r][c], 8)
              + (r === c ? ' sits at ' + home + ', and folding leaves it there.'
                : ' arrived at row ' + c + ', column ' + r + ', so it belongs at ' + home + '.')
              + ' Yours has ' + (map[r][c] === null ? 'something else' : inCell(map[r][c], 8)) + ' there.';
          }
        }
      }
    }
    return 'The tiles are in place, but the answer is not a plain list of maps.';
  },
  View: Folds,
};
