// Shared pieces for quest replays. Each one draws safely whatever a spell sends back:
// non-numbers, huge values and empty lists included.
import type { ReactNode } from 'react';
import type { WorkshopCheck } from '../../rpg/magic';
import type { Fixture } from '../../workshop/exercises';
import { CaseCards, printed, say } from '../replay';
import type { Replay, ReplayProps } from '../replay';
import './kit.css';

export { say };
export type { Fixture, Replay, ReplayProps, WorkshopCheck };

/** Teal is right, coral is wrong, gold is energy or signal, blue is neutral data, dim is off. */
export type Tone = 'good' | 'bad' | 'warm' | 'cool' | 'dim' | 'plain';

/** What the spell returned, as plain JSON. Undefined before a cast, after an error, or for a value such as a range. */
export const answer = (check?: WorkshopCheck): unknown => check?.value;
/** A finite number, or NaN for anything else. */
export const num = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN;
/** A list, or an empty one for anything else. */
export const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
/** A short, readable copy of any value. `item` is how much of each entry in a list is kept. */
export function show(value: unknown, limit = 24, item = 10): string {
  const text = value === null || value === undefined ? 'None' : typeof value === 'number' ? say(value)
    : typeof value === 'boolean' ? (value ? 'True' : 'False')
      // Python sends nan and inf across as words. They are numbers, so they go without quotes.
      : typeof value === 'string' ? (/^(nan|-?inf)$/.test(value) ? value : '“' + value + '”')
        : Array.isArray(value) ? '[' + value.map(entry => show(entry, item, item)).join(', ') + ']'
          : '{' + Object.entries(value).map(([key, entry]) => '“' + key + '”: ' + show(entry, item, item)).join(', ') + '}';
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}
export const tone = (check?: WorkshopCheck): Tone => !check ? 'cool' : check.ok ? 'good' : 'bad';
/** Why a spell has no usable answer, or '' when it has one of the right kind. */
export function unusable(check: WorkshopCheck, fits: (value: unknown) => boolean, kind: string) {
  if (check.value === null) return 'Your spell sent nothing back. End it with return and an answer.';
  return fits(check.value) ? '' : 'Your spell sent back ' + printed(check) + '. This spell needs to return ' + kind + '.';
}
/** A long answer cut to fit a card, keeping the place where it first parts from `other`. */
function excerpt(text: string, other: string, limit = 28) {
  if (text.length <= limit) return text;
  let at = 0;
  while (at < other.length && text[at] === other[at]) at++;
  const start = Math.max(0, Math.min(at - limit / 2, text.length - limit));
  const more = start + limit < text.length;
  return (start ? '…' : '') + text.slice(start ? start + 1 : 0, more ? start + limit - 1 : text.length) + (more ? '…' : '');
}
/** A case card's last line: the answer wanted before a cast, and what came back after one. */
export function verdict(wanted: unknown, check?: WorkshopCheck) {
  const full = (value: unknown) => show(value, 400, 40);
  if (!check) return 'Needs ' + excerpt(full(wanted), '');
  if (check.ok) return excerpt(full(wanted), '');
  return check.error || check.value === undefined ? 'No answer' : 'Sent ' + excerpt(full(check.value), full(wanted));
}

/** The standard layout: a drawing, the case cards beside it, and a key underneath them. */
export function Frame({ children, label, detail, wanted, keys, wide, ...props }: ReplayProps & {
  children: ReactNode; label: string; detail: (fixture: Fixture) => ReactNode;
  wanted?: (fixture: Fixture) => unknown; keys?: ReactNode; wide?: boolean;
}) {
  return <div className={'replay' + (wide ? ' wide' : '')}>
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>}
        verdict={(fixture, check) => verdict(wanted ? wanted(fixture) : fixture[1], check)} />
      {props.select && keys && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}

/** `text` is written beside the bar in place of the value, for a number the bar can't show. */
export type BarRow = { name: ReactNode; value: number; goal?: number; tone?: Tone; note?: ReactNode; text?: string };
/** Horizontal bars with an optional mark where each one should end. */
export function Bars({ rows, label, max, unit = '' }: { rows: BarRow[]; label: string; max?: number; unit?: string }) {
  const finite = rows.flatMap(row => [row.value, row.goal ?? 0]).filter(Number.isFinite);
  const top = max ?? Math.max(1e-9, ...finite.map(Math.abs));
  const signed = finite.some(value => value < 0);
  const place = (value: number) => {
    const share = Math.max(-1, Math.min(1, value / top));
    return signed ? 50 + share * 50 : Math.max(0, share) * 100;
  };
  return <div className="kit-bars" role="group" aria-label={label}>
    {rows.map((row, i) => <div className="kit-bar" key={i}>
      <span className="kit-name">{row.name}</span>
      <span className="kit-track">
        {Number.isFinite(row.value) && <i className={'tone-' + (row.tone ?? 'cool')}
          style={{ left: Math.min(place(row.value), place(0)) + '%', width: Math.abs(place(row.value) - place(0)) + '%' }} />}
        {row.goal !== undefined && Number.isFinite(row.goal) && <b style={{ left: place(row.goal) + '%' }} />}
        {signed && <em />}
      </span>
      <span className="kit-value">{row.text ?? (Number.isFinite(row.value) ? say(row.value) + unit : '?')}{row.note && <small>{row.note}</small>}</span>
    </div>)}
  </div>;
}

export type Chip = { text: ReactNode; sub?: ReactNode; tone?: Tone; mark?: boolean };
/** Rows of chips: words, coins, items in a queue. They wrap on small screens. */
export function Tokens({ rows, label }: { rows: { name?: ReactNode; items: Chip[]; empty?: string }[]; label: string }) {
  return <div className="kit-tokens" role="group" aria-label={label}>
    {rows.map((row, i) => <div className="kit-row" key={i}>
      {row.name !== undefined && <span className="kit-name">{row.name}</span>}
      <span className="kit-chips">
        {row.items.slice(0, 32).map((chip, j) => <span key={j} className={'kit-chip tone-' + (chip.tone ?? 'cool') + (chip.mark ? ' marked' : '')}>
          {chip.text}{chip.sub !== undefined && <small>{chip.sub}</small>}
        </span>)}
        {row.items.length > 32 && <span className="kit-chip tone-dim">+{row.items.length - 32} more</span>}
        {!row.items.length && <span className="kit-empty">{row.empty ?? 'nothing'}</span>}
      </span>
    </div>)}
  </div>;
}

export type Cell = { text?: ReactNode; tone?: Tone; shade?: number; mark?: boolean };
/** A small labelled table of coloured cells: matrices, masks, confusion counts. */
export function Matrix({ cells, rows, cols, label, corner }: {
  cells: Cell[][]; rows?: ReactNode[]; cols?: ReactNode[]; label: string; corner?: ReactNode;
}) {
  return <table className="kit-matrix" aria-label={label}>
    {cols && <thead><tr>{rows && <th>{corner}</th>}{cols.map((name, i) => <th key={i} scope="col">{name}</th>)}</tr></thead>}
    <tbody>{cells.slice(0, 16).map((line, r) => <tr key={r}>
      {rows && <th scope="row">{rows[r]}</th>}
      {line.slice(0, 16).map((cell, c) => <td key={c} className={'tone-' + (cell.tone ?? 'cool') + (cell.mark ? ' marked' : '')}>
        {/* Faint enough that the white number stays readable on the strongest cell. */}
        <i style={{ opacity: Number.isFinite(cell.shade) ? .44 * Math.sqrt(Math.max(.03, Math.min(1, cell.shade!))) : .2 }} />
        <span>{cell.text}</span>
      </td>)}
    </tr>)}</tbody>
  </table>;
}

export type Block = { start: number; span: number; text?: ReactNode; tone?: Tone; mark?: boolean };
/** Blocks on a shared time line: schedules, queues, traces. */
export function Lanes({ lanes, label, max, marks = [], unit = '' }: {
  lanes: { name: ReactNode; blocks: Block[] }[]; label: string; max?: number; marks?: { at: number; text: string }[]; unit?: string;
}) {
  const ends = lanes.flatMap(lane => lane.blocks.map(block => block.start + block.span)).concat(marks.map(mark => mark.at));
  const top = max ?? Math.max(1, ...ends.filter(Number.isFinite));
  const percent = (value: number) => Math.max(0, Math.min(100, value / top * 100));
  return <div className="kit-lanes" role="group" aria-label={label}>
    {lanes.map((lane, i) => <div className="kit-lane" key={i}>
      <span className="kit-name">{lane.name}</span>
      <span className="kit-track">
        {lane.blocks.slice(0, 40).filter(block => Number.isFinite(block.start) && block.span > 0).map((block, j) =>
          <i key={j} className={'tone-' + (block.tone ?? 'cool') + (block.mark ? ' marked' : '')}
            style={{ left: percent(block.start) + '%', width: percent(block.start + block.span) - percent(block.start) + '%' }}>{block.text}</i>)}
        {marks.filter(mark => Number.isFinite(mark.at)).map((mark, j) => <b key={j} style={{ left: percent(mark.at) + '%' }} />)}
      </span>
    </div>)}
    {marks.length > 0 && <p className="kit-marks">{marks.map(mark => mark.text + (Number.isFinite(mark.at) ? ' at ' + say(mark.at) + unit : '')).join(' · ')}</p>}
  </div>;
}

export type Series = { points: [number, number][]; tone?: Tone; dashed?: boolean; dots?: boolean };
export type Dot = { x: number; y: number; tone?: Tone; ring?: boolean };
const extent = (values: number[], given?: [number, number]): [number, number] => {
  if (given) return given;
  const finite = values.filter(value => Number.isFinite(value) && Math.abs(value) < 1e9);
  if (!finite.length) return [0, 1];
  const low = Math.min(...finite);
  const high = Math.max(...finite);
  return low === high ? [low - 1, high + 1] : [low - (high - low) * .08, high + (high - low) * .08];
};
/** Lines and points on two axes. Points outside the axes are pinned to the edge. */
export function Chart({ series = [], dots = [], lines = [], x, y, label, xName, yName }: {
  series?: Series[]; dots?: Dot[]; lines?: { y: number; tone?: Tone; text?: string }[];
  x?: [number, number]; y?: [number, number]; label: string; xName?: string; yName?: string;
}) {
  const xs = extent([...series.flatMap(item => item.points.map(point => point[0])), ...dots.map(dot => dot.x)], x);
  const ys = extent([...series.flatMap(item => item.points.map(point => point[1])), ...dots.map(dot => dot.y), ...lines.map(line => line.y)], y);
  // The y axis moves right to make room for its labels, and for a ring that sits on the axis.
  const left = Math.min(48, Math.max(14, 7 + 3 * Math.max(say(ys[0]).length, say(ys[1]).length)));
  const px = (value: number) => left + (116 - left) * Math.max(0, Math.min(1, (value - xs[0]) / (xs[1] - xs[0])));
  const py = (value: number) => 72 - 66 * Math.max(0, Math.min(1, (value - ys[0]) / (ys[1] - ys[0])));
  const path = (points: [number, number][]) => points.map((point, i) => point.every(Number.isFinite)
    ? (i && points[i - 1].every(Number.isFinite) ? 'L' : 'M') + px(point[0]) + ' ' + py(point[1]) : '').join('');
  return <svg className="kit-chart" viewBox="0 0 120 86" role="img" aria-label={label}>
    <path className="kit-axis" d={'M' + left + ' 6V72H116'} />
    <text x={left - 4.5} y="9" textAnchor="end">{say(ys[1])}</text>
    <text x={left - 4.5} y="72" textAnchor="end">{say(ys[0])}</text>
    <text x={left} y="79">{say(xs[0])}</text>
    <text x="116" y="79" textAnchor="end">{say(xs[1])}</text>
    {xName && <text className="kit-axis-name" x={(left + 116) / 2} y="85" textAnchor="middle">{xName}</text>}
    {yName && <text className="kit-axis-name" x={left + 2} y="5">{yName}</text>}
    {lines.filter(line => Number.isFinite(line.y)).map((line, i) => <g key={i} className={'tone-' + (line.tone ?? 'dim')}>
      <path className="kit-rule" d={'M' + left + ' ' + py(line.y) + 'H116'} />
      {line.text && <text x="115" y={py(line.y) - 1.5} textAnchor="end">{line.text}</text>}
    </g>)}
    {series.map((item, i) => <g key={i} className={'tone-' + (item.tone ?? 'cool')}>
      <path className={'kit-line' + (item.dashed ? ' dashed' : '')} d={path(item.points)} />
      {item.dots && item.points.filter(point => point.every(Number.isFinite)).map((point, j) => <circle key={j} cx={px(point[0])} cy={py(point[1])} r="1.6" />)}
    </g>)}
    {dots.filter(dot => Number.isFinite(dot.x) && Number.isFinite(dot.y)).map((dot, i) =>
      <circle key={i} className={'tone-' + (dot.tone ?? 'cool') + (dot.ring ? ' ring' : '')} cx={px(dot.x)} cy={py(dot.y)} r={dot.ring ? 3.4 : 2} />)}
  </svg>;
}

export type Mark = { x: number; y: number; tone?: Tone; name?: string; kind?: 'arrow' | 'dot' | 'ring' };
/** A square plane around the origin: vectors, embeddings, positions. */
export function Plane({ marks, label, range }: { marks: Mark[]; label: string; range?: number }) {
  const top = range ?? Math.max(1, ...marks.flatMap(mark => [mark.x, mark.y]).filter(value => Number.isFinite(value) && Math.abs(value) < 1e6).map(Math.abs));
  const place = (value: number) => Math.max(-48, Math.min(48, value / top * 44));
  return <svg className="kit-plane" viewBox="-55 -55 110 110" role="img" aria-label={label}>
    <path className="kit-axis" d="M-50 0H50M0-50V50" />
    {marks.filter(mark => Number.isFinite(mark.x) && Number.isFinite(mark.y)).map((mark, i) => {
      const x = place(mark.x);
      const y = -place(mark.y);
      const angle = Math.atan2(y, x) * 180 / Math.PI;
      return <g key={i} className={'tone-' + (mark.tone ?? 'cool')}>
        {(mark.kind ?? 'arrow') === 'arrow' ? <>
          <path className="kit-line" d={'M0 0L' + x + ' ' + y} />
          <path d="M0 0-5-2.6-5 2.6z" transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'} />
        </> : <circle className={mark.kind === 'ring' ? 'ring' : ''} cx={x} cy={y} r={mark.kind === 'ring' ? 5 : 2.8} />}
        {mark.name && <text x={x + (x < 0 ? -4 : 4)} y={y + (y < 0 ? -3 : 7)} textAnchor={x < 0 ? 'end' : 'start'}>{mark.name}</text>}
      </g>;
    })}
  </svg>;
}

export type Node = { id: string; x: number; y: number; text: string; sub?: string; tone?: Tone };
export type Edge = { from: string; to: string; tone?: Tone; dashed?: boolean; text?: string };
/** Boxes and arrows. x and y count columns and rows of the drawing. */
export function Flow({ nodes, edges, label }: { nodes: Node[]; edges: Edge[]; label: string }) {
  const at = (node: Node) => [20 + node.x * 46, 12 + node.y * 30] as const;
  const width = 40 + Math.max(0, ...nodes.map(node => node.x)) * 46;
  const height = 24 + Math.max(0, ...nodes.map(node => node.y)) * 30;
  const find = new Map(nodes.map(node => [node.id, node]));
  return <svg className="kit-flow" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={label}
    style={{ maxWidth: width * 3 }}>
    {edges.map((edge, i) => {
      const a = find.get(edge.from);
      const b = find.get(edge.to);
      if (!a || !b) return null;
      const [ax, ay] = at(a);
      const [bx, by] = at(b);
      const dx = bx - ax;
      const dy = by - ay;
      // Stop at the edge of the box, so the arrow head stays visible.
      const reach = Math.min(dx ? 19 / Math.abs(dx) : 9, dy ? 10 / Math.abs(dy) : 9, .45);
      const [ex, ey] = [bx - dx * reach, by - dy * reach];
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      return <g key={i} className={'tone-' + (edge.tone ?? 'dim')}>
        <path className={'kit-line' + (edge.dashed ? ' dashed' : '')} d={'M' + (ax + dx * reach) + ' ' + (ay + dy * reach) + 'L' + ex + ' ' + ey} />
        <path d="M0 0-4-2.2-4 2.2z" transform={'translate(' + ex + ' ' + ey + ') rotate(' + angle + ')'} />
        {edge.text && <text x={(ax + bx) / 2} y={(ay + by) / 2 - 2} textAnchor="middle">{edge.text}</text>}
      </g>;
    })}
    {nodes.map(node => {
      const [x, y] = at(node);
      return <g key={node.id} className={'kit-node tone-' + (node.tone ?? 'cool')}>
        <rect x={x - 19} y={y - 10} width="38" height="20" rx="3" />
        <text x={x} y={y + (node.sub ? -.5 : 2)} textAnchor="middle">{node.text.slice(0, 11)}</text>
        {node.sub && <text className="kit-sub" x={x} y={y + 7} textAnchor="middle">{node.sub.slice(0, 13)}</text>}
      </g>;
    })}
  </svg>;
}

/** A line of small print under a drawing. */
export const Note = ({ children }: { children: ReactNode }) => <p className="kit-note">{children}</p>;
