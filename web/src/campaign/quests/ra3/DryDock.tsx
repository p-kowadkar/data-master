import { Frame, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Tier = [string | null, number, number];

function read([[tiers, allowed], wanted]: Fixture) {
  return { tiers: tiers as Tier[], allowed: allowed as string[], wanted: String(wanted) };
}
const listed = (name: string | null, allowed: string[]) => name !== null && allowed.includes(name);
const passes = ([name, sure, bar]: Tier, allowed: string[]) => listed(name, allowed) && sure >= bar;
/** A spell's answer only counts as an order when Python sent a string, not a NaN or another value. */
const worded = (value: unknown, check?: WorkshopCheck): value is string => typeof value === 'string' && /^['"]/.test(check?.actual ?? '');
const short = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;

/** What the dock makes of one tier. `late` marks a tier that passes after an earlier one already has. */
function verdictOf([name, sure, bar]: Tier, allowed: string[], late: boolean) {
  if (name === null) return 'no action, tier is down';
  if (!allowed.includes(name)) return 'not on the board';
  if (sure < bar) return 'below its bar of ' + say(bar);
  return late ? 'passes, but a cheaper tier won' : 'on board, meets its bar';
}

const ROW = 21;

function Dock(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { tiers, allowed, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const order = worded(value, check) && value.trim() ? value : undefined;
  let x = 26;
  let line = 0;
  const chips = allowed.map(name => {
    const width = name.length * 3.5 + 7;
    if (x + width > 128) { x = 26; line++; }
    const chip = { name, x, y: 3 + 12 * line, width };
    x += width + 3;
    return chip;
  });
  const first = tiers.findIndex(tier => passes(tier, allowed));
  const top = 19 + 12 * line;
  const water = top + ROW * tiers.length + 2;
  const sent = !check ? 'waiting' : order === undefined ? 'no order' : order;
  const tint = !check ? 'tone-dim' : check.ok ? 'tone-good' : 'tone-bad';
  const fate = !check ? 'your order' : order === undefined ? 'nothing launched'
    : order === 'handoff' ? 'held: a person decides' : 'your spell launches it';
  const label = 'The dry dock board allows ' + allowed.join(', ') + '. '
    + tiers.map((tier, i) => 'Tier ' + (i + 1) + ' proposes ' + (tier[0] ?? 'nothing') + ' with confidence ' + say(tier[1])
      + ' against a bar of ' + say(tier[2]) + ': ' + verdictOf(tier, allowed, i > first) + '.').join(' ')
    + (!check ? ' Cast to send an order.' : order === undefined ? ' Your spell sent no order.'
      : ' Your spell sent ' + short(order, 24) + '.') + (check && !check.ok ? ' The right order is ' + wanted + '.' : '');
  return <Frame {...props} label="Orders" keys="Gold tick: the bar a tier’s confidence must reach."
    detail={([args]) => <>{(args[0] as Tier[]).map(([name, sure, bar]) => (name ?? 'None') + ' ' + say(sure) + ' (bar ' + say(bar) + ')').join(', ')}<br />board: {(args[1] as string[]).join(', ')}</>}>
    <svg className="ra3-dock" viewBox={'0 0 130 ' + (water + 30)} role="img" aria-label={label}>
      <text x="2" y="10">board</text>
      {chips.map((chip, i) => <g key={i}>
        <rect className="ra3-chip" x={chip.x} y={chip.y} width={chip.width} height="10" rx="2" />
        <text x={chip.x + chip.width / 2} y={chip.y + 7} textAnchor="middle">{chip.name}</text>
      </g>)}
      {tiers.map((tier, i) => {
        const [name, sure, bar] = tier;
        const y = top + ROW * i;
        const mood = passes(tier, allowed) ? (i === first ? 'tone-good' : 'tone-cool') : 'tone-bad';
        return <g key={i} className={mood}>
          <text x="2" y={y + 7}>{i + 1}</text>
          <rect className="ra3-box" x="8" y={y} width="38" height="10" rx="2" />
          <text x="27" y={y + 7} textAnchor="middle">{name === null ? 'none' : short(name, 9)}</text>
          <rect className="ra3-track" x="50" y={y + 2} width="58" height="6" />
          <rect className="ra3-fill" x="50" y={y + 2} width={58 * Math.max(0, Math.min(1, sure))} height="6" />
          <path className="ra3-tick" d={'M' + (50 + 58 * Math.max(0, Math.min(1, bar))) + ' ' + y + 'v10'} />
          <text x="128" y={y + 7} textAnchor="end">{say(sure)}</text>
          <text className="ra3-status" x="8" y={y + 17}>{verdictOf(tier, allowed, i > first)}</text>
        </g>;
      })}
      <rect className="ra3-water" x="0" y={water + 12} width="130" height="18" />
      <path className="ra3-wave" d={'M0 ' + (water + 13) + 'q8-3 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t2 0'} />
      <g className={tint}>
        <path className="ra3-hull" d={'M30 ' + (water + 3) + 'H100L90 ' + (water + 17) + 'H40Z'} />
        <text className="ra3-order" x="65" y={water + 12.5} textAnchor="middle">{short(sent, 13)}</text>
        <text className="ra3-status" x="65" y={water + 27} textAnchor="middle">{fate}</text>
      </g>
    </svg>
  </Frame>;
}

export const dryDock: Replay = {
  score: 'orders are sent right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { tiers, allowed, wanted } = read(cases[index]);
    const first = tiers.findIndex(tier => passes(tier, allowed));
    const truth = first < 0 ? 'No tier is on the board and also meets its bar, so the dock hands off to a person.'
      : 'Tier ' + (first + 1) + ' is the first to pass both tests, so the order is ' + show(wanted, 20) + '.';
    if (check.value === null) return truth + ' Your spell returned None, which is not an order the dock can follow.';
    const problem = unusable(check, value => worded(value, check), 'an action’s name');
    if (problem) return problem;
    if (check.ok) return truth + ' Your spell sent just that.';
    const got = String(check.value);
    const sent = truth + ' Your spell sent ' + show(got, 20);
    if (got === 'handoff') return sent + '.';
    if (wanted === 'handoff' && got.trim().toLowerCase() === 'handoff') return sent + '. Spell it exactly “handoff”.';
    if (!allowed.includes(got)) return sent + ', which is not on the board.';
    const proposals = tiers.filter(tier => tier[0] === got);
    if (!proposals.length) return sent + ', which no tier proposed.';
    if (!proposals.some(tier => passes(tier, allowed))) return sent + ', but its confidence is below its bar.';
    return sent + ', but an earlier tier already passes both tests.';
  },
  View: Dock,
};
