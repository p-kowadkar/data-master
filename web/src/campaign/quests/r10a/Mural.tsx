import { show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, clip, many, same, tally, word } from './shared';

const MINI = 10;
const SHOWN = 16;

function read([[image, width], wanted]: Fixture) {
  return { image: image as unknown[][], width: Number(width), wanted: wanted as unknown[][] };
}
/** The list of patches a spell sent, or nothing when it sent something else. */
const patches = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.includes('A value of type') ? check.value as unknown[] : undefined;

/** The pixels each patch took, read from the same spell run on a mural numbered pixel by pixel. */
function sources(image: unknown[][], sent?: unknown[], trace?: WorkshopCheck) {
  const paths = patches(trace);
  if (!sent || !paths || paths.length !== sent.length) return undefined;
  const flat = image.flat();
  // Only trust the trace when it rebuilds every patch the spell really sent.
  const honest = paths.every((path, k) => {
    const patch = sent[k];
    return Array.isArray(path) && Array.isArray(patch) && path.length === patch.length
      && path.every((at, j) => Number.isInteger(at) && Number(at) >= 0 && Number(at) < flat.length && same(flat[Number(at)], patch[j]));
  });
  return honest ? paths as number[][] : undefined;
}

/** "row 2", "rows 1 to 3" or "rows 1 and 3", whichever is true of these pixels. */
function span(name: string, values: number[]) {
  const all = [...new Set(values)].sort((a, b) => a - b).map(value => value + 1);
  const last = all[all.length - 1];
  if (all.length === 1) return name + ' ' + last;
  return name + 's ' + (all.length > 2 && last - all[0] === all.length - 1 ? all[0] + ' to ' + last : all.slice(0, -1).join(', ') + ' and ' + last);
}

function GlassMural(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { image, width, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = patches(check);
  const taken = sources(image, sent, painted?.[selected]);
  const owner = taken && image.flat().map((_, at) => taken.findIndex(path => path.includes(at)));
  // Patches that overlap can't all show on the mural, so the heading has to say which one does.
  const shared = !!taken && new Set(taken.flat()).size < taken.flat().length;
  const rows = image.length;
  const cols = image[0].length;
  const cell = Math.min(18, Math.floor(116 / cols), Math.floor(96 / rows));
  const left = (130 - cols * cell) / 2;
  const top = 11;
  const lead = Array.from({ length: cols / width + 1 }, (_, i) => 'M' + (left + i * width * cell) + ' ' + top + 'v' + rows * cell)
    .concat(Array.from({ length: rows / width + 1 }, (_, i) => 'M' + left + ' ' + (top + i * width * cell) + 'h' + cols * cell))
    .join('');

  // Each patch folded back into a square, which is how the model would read it.
  const head = top + rows * cell + 10;
  let x = 3;
  let y = head + 4;
  let tall = 0;
  const tiles = (sent ?? []).slice(0, SHOWN).map((patch, k) => {
    const items = Array.isArray(patch) ? patch.slice(0, 36) : [patch];
    const side = items.length === width * width ? width : Math.min(8, Math.max(1, items.length));
    const w = side * MINI;
    const h = (Math.ceil(items.length / side) || 1) * MINI;
    if (x + w > 127 && x > 3) {
      x = 3;
      y += tall + 4;
      tall = 0;
    }
    const tile = { k, x, y, w, h, side, items, right: k < wanted.length && same(patch, wanted[k]) };
    x += w + 5;
    tall = Math.max(tall, h + 8);
    return tile;
  });
  const more = (sent?.length ?? 0) - tiles.length;
  const height = y + tall + (more > 0 ? 9 : 2);

  const right = sent ? wanted.filter((patch, k) => same(sent[k], patch)).length : 0;
  const reach = taken ? taken.slice(0, 4).map((mine, k) => mine.length ? ' Patch ' + (k + 1) + ' takes pixels from '
    + span('row', mine.map(at => Math.floor(at / cols))) + ', ' + span('column', mine.map(at => at % cols)) + '.' : '').join('') : '';
  const label = 'A mural of ' + many(rows, 'row') + ' and ' + many(cols, 'column') + ', with panes ' + width + ' by ' + width
    + '. ' + image.map((row, r) => 'Row ' + (r + 1) + ': ' + row.map(word).join(', ')).join('. ') + '. '
    + (sent ? 'Your spell sends ' + tally(sent.length, 'patch', 'patches') + '. '
      + tiles.slice(0, 6).map(({ k, items }) => 'Patch ' + (k + 1) + ' holds ' + clip(items.map(word).join(', ') || 'nothing', 60)).join('. ')
      + '. ' + right + ' of ' + wanted.length + ' match their pane.' + reach
      : check ? 'Your spell sent back no list of patches.' : 'Nothing is cut yet.');
  return <Stage {...props} label="Murals" keys="Gold lead lines are the true panes. A teal frame marks a patch that is right."
    detail={([[grid, size]]) => {
      const lines = grid as unknown[][];
      return <>{lines.length}×{lines[0].length} mural<br />panes {String(size)}×{String(size)}</>;
    }}
    verdict={(fixture, result) => {
      const owed = read(fixture).wanted.length;
      if (!result) return many(owed, 'pane');
      if (result.ok) return many(owed, 'pane');
      const got = patches(result);
      return !got ? 'No answer' : got.length !== owed ? 'Sent ' + got.length + (got.length >= 64 ? '+' : '') : 'Cut wrong';
    }}>
    <svg className="r10a-mural" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <text className="r10a-head" x="65" y="7">{!owner ? 'the mural and its panes' : shared ? 'colored by the first patch on each pixel' : 'colored by the patch that took each pixel'}</text>
      {image.flatMap((row, r) => row.map((pixel, c) => {
        const patch = owner?.[r * cols + c];
        const tone = patch === undefined ? 'r10a-glass' : patch < 0 ? 'r10a-loose' : 'r10a-p' + patch % 6;
        return <g key={r + '.' + c} className={tone}>
          <rect x={left + c * cell} y={top + r * cell} width={cell} height={cell} />
          <text x={left + (c + .5) * cell} y={top + (r + .5) * cell + 2.6}>{clip(word(pixel), 4)}</text>
          {patch !== undefined && patch >= 0 && <text className="r10a-tag" x={left + c * cell + 1.2} y={top + r * cell + 4.6}>{patch + 1}</text>}
        </g>;
      }))}
      <path className="r10a-lead" d={lead} />
      <text className="r10a-head" x="65" y={head}>{sent ? (sent.length ? 'your patches, folded into squares' : 'your spell sent no patches')
        : check ? 'no list of patches' : 'cast to see your patches'}</text>
      {tiles.map(tile => <g key={tile.k}>
        <text className="r10a-soft" x={tile.x + tile.w / 2} y={tile.y + 5.4}>{tile.k + 1}</text>
        <g className={'r10a-p' + tile.k % 6}>{tile.items.map((item, j) => {
          const cx = tile.x + (j % tile.side) * MINI;
          const cy = tile.y + 7 + Math.floor(j / tile.side) * MINI;
          return <g key={j}>
            <rect x={cx} y={cy} width={MINI} height={MINI} />
            <text className="r10a-small" x={cx + MINI / 2} y={cy + MINI / 2 + 2}>{clip(word(item), 3)}</text>
          </g>;
        })}</g>
        <rect className={'r10a-frame ' + (tile.right ? 'right' : 'missed')} x={tile.x} y={tile.y + 7} width={tile.w} height={tile.h} />
      </g>)}
      {more > 0 && <text className="r10a-soft" x="65" y={height - 2}>and {(sent?.length ?? 0) >= 64 ? 'at least ' : ''}{more} more</text>}
    </svg>
  </Stage>;
}

export const mural: Replay = {
  score: 'murals are cut right.',
  // The same murals with every pixel numbered, to see where each patch took its pixels from.
  samples: cases => cases.map(fixture => {
    const { image, width } = read(fixture);
    return [image.map((row, r) => row.map((_, c) => r * row.length + c)), width];
  }),
  explain(index, cases, checks) {
    const check = checks[index];
    const sent = patches(check);
    if (!sent) return unusable(check, () => false, 'a list of patches');
    const { image, width, wanted } = read(cases[index]);
    const area = width * width;
    const truth = 'This ' + image.length + ' by ' + image[0].length + ' mural has ' + many(wanted.length, 'pane')
      + ' of ' + many(area, 'pixel') + '.';
    if (check.ok) return truth + ' Yours match, pane for pane.';
    const sorted = (items: unknown[]) => items.map(item => JSON.stringify(item)).sort();
    const loose = sent.findIndex(patch => !Array.isArray(patch));
    const nested = sent.findIndex(patch => Array.isArray(patch) && patch.some(Array.isArray));
    const size = sent.findIndex(patch => Array.isArray(patch) && patch.length !== area);
    const wrong = wanted.findIndex((patch, k) => !same(sent[k], patch));
    const fault = loose >= 0 ? 'Your entry ' + (loose + 1) + ' is ' + show(sent[loose], 10) + ', not a list of pixels.'
      : nested >= 0 ? 'Your patch ' + (nested + 1) + ' has lists inside it. Each pane should be one flat list.'
        : sent.length !== wanted.length ? 'You sent ' + tally(sent.length, 'patch', 'patches') + '.'
          : size >= 0 ? 'Your patch ' + (size + 1) + ' has ' + tally((sent[size] as unknown[]).length, 'pixel') + '.'
            : same(sorted(sent), sorted(wanted)) ? 'Your patches are the right ones in the wrong order. Go along the top row of panes first, then down.'
              : wrong >= 0 ? 'Pane ' + (wrong + 1) + ' should read ' + show(wanted[wrong], 60) + ', and your patch reads '
                + show(sent[wrong], 60) + '.' : 'Your patches do not match the panes.';
    return truth + ' ' + fault;
  },
  View: GlassMural,
};
