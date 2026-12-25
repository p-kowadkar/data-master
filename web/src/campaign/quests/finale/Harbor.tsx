import { Frame, Lanes, Note, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { cut, has, word } from './said';

const PIERS = ['North', 'East', 'West'];
type Plans = Record<string, number[]>;
const read = ([[plans, warned, deadline]]: Fixture) => ({
  plans: plans as Plans, warned: warned as number[], deadline: Number(deadline),
});
/** The tick a plan finishes on when this pier's report is the stale one. */
const finish = (ticks: number[], pier: number) => Math.max(...ticks) + ticks[pier] + 1;
/** The warned pier whose second trip hurts this plan most. */
const slowest = (ticks: number[], warned: number[]) => warned.reduce((a, b) => ticks[b] > ticks[a] ? b : a);
const names = (warned: number[]) => warned.length > 2 ? 'all three piers' : warned.map(pier => PIERS[pier]).join(' and ');

/** The three piers with their warnings, and the ferry wherever the spell left it. */
function Water({ fixture, chosen, cast, right }: { fixture: Fixture; chosen?: string; cast: boolean; right?: boolean }) {
  const { plans, warned, deadline } = read(fixture);
  const ticks = chosen !== undefined && has(plans, chosen) ? plans[chosen] : undefined;
  const late = ticks && finish(ticks, slowest(ticks, warned)) > deadline;
  const good = ticks ? !late : chosen === 'hold' ? right : undefined;
  const tone = good === undefined ? 'tone-cool' : good ? 'tone-good' : 'tone-bad';
  const boat = !ticks ? 14 : late ? 62 : 106;
  const state = !cast ? 'The ferry waits at the dock.' : chosen === 'hold' ? 'Your spell holds the ferry at the dock.'
    : ticks ? 'Your spell sends plan ' + chosen + ', which ' + (late ? 'can finish late.' : 'finishes in time.')
      : 'Your spell chose no plan, so the ferry stays at the dock.';
  const sent = !ticks ? '' : ' ' + PIERS.map((pier, i) => pier + ': scout ' + (chosen![i] ?? '?') + ', '
    + ticks[i] + ' ticks').join('; ') + '.';
  return <svg className="fin-art" viewBox="0 0 130 82" role="img"
    aria-label={'Deadline ' + deadline + ' ticks. Warned: ' + names(warned) + '. ' + state + sent}>
    <rect className="fin-sea" x="0" y="24" width="130" height="58" rx="3" />
    <path className="fin-wave" d="M36 45q4-3 8 0t8 0M79 45q4-3 8 0t8 0M38 76q4-3 8 0t8 0M82 62q4-3 8 0t8 0" />
    {PIERS.map((pier, i) => {
      const x = 22 + i * 43;
      const marked = warned.includes(i);
      return <g key={pier}>
        <rect className="fin-post" x={x - 2} y="10" width="4" height="22" />
        {marked && <path className="fin-pennant" d={'M' + (x + 2) + ' 10l13 4-13 4z'} />}
        <text x={x} y="7">{pier}</text>
        <circle className={'fin-badge' + (marked ? ' marked' : '')} cx={x} cy="35" r="7" />
        <text x={x} y="37.5">{ticks ? chosen![i] ?? '?' : chosen === 'hold' ? '–' : '?'}</text>
        {ticks && <text className="fin-small" x={x} y="49">{ticks[i]} ticks</text>}
      </g>;
    })}
    <g className={tone} transform={'translate(' + boat + ' 70)'}>
      <path className="fin-sail" d="M1-12 10-2H1z" />
      <path className="fin-rule" d="M0-13V0" />
      <path className="fin-hull" d="M-11 0h23l-5 7h-13z" />
    </g>
    {!ticks && <path className="fin-rope" d="M3 72q0 5 4 6" />}
  </svg>;
}

/** The slowest way each crossing can go, drawn against the deadline. */
function Crossings({ fixture, chosen }: { fixture: Fixture; chosen: string }) {
  const { plans, warned, deadline } = read(fixture);
  const lane = (name: string, ticks: number[], pier: number) => {
    const out = Math.max(...ticks);
    const tone = finish(ticks, pier) > deadline ? 'bad' as const : 'good' as const;
    return { name, blocks: [{ start: 0, span: out, text: 'out', tone: 'cool' as const },
      { start: out, span: ticks[pier], text: 'again', tone }, { start: out + ticks[pier], span: 1, text: '+1', tone: 'warm' as const }] };
  };
  const mine = has(plans, chosen) ? plans[chosen] : undefined;
  if (!mine && chosen !== 'hold') return <Note>{show(chosen)} is not one of the plans.</Note>;
  const rows = mine ? warned.map(pier => ({ who: 'if ' + PIERS[pier] + ' stale', ticks: mine, pier }))
    : Object.entries(plans).map(([name, ticks]) => ({ who: name + ' at worst', ticks, pier: slowest(ticks, warned) }));
  const label = rows.map(row => row.who + ' ends on tick ' + finish(row.ticks, row.pier)).join('; ')
    + '. The deadline is tick ' + deadline + '.';
  const end = Math.max(deadline, ...rows.map(row => finish(row.ticks, row.pier)));
  return <Lanes label={label} unit=" ticks" max={end + 0.5} marks={[{ at: deadline, text: 'deadline' }]}
    lanes={rows.map(row => lane(row.who, row.ticks, row.pier))} />;
}

function Harbor(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { plans, deadline, warned } = read(fixture);
  const check = checks?.[selected];
  const chosen = word(check);
  return <Frame {...props} label="Crossings"
    keys={'Coral pennants mark the warned piers.' + (chosen === undefined ? '' : ' The pale line is the deadline.')}
    detail={([[, flags, limit]]) => <>{String(limit)} ticks<br />{(flags as number[]).map(pier => PIERS[pier][0]).join(' ')} warned</>}>
    <Water fixture={fixture} chosen={chosen} cast={!!check} right={check?.ok} />
    <Note>Today: {deadline} ticks, {names(warned)} warned. Ticks by pier: {Object.entries(plans)
      .map(([name, ticks]) => cut(name, 6) + ' ' + ticks.join('/')).join(' · ')}</Note>
    {chosen !== undefined && <Crossings fixture={fixture} chosen={chosen} />}
  </Frame>;
}

export const harbor: Replay = {
  score: 'crossings are planned right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => word(check) !== undefined, 'a plan name or "hold"');
    if (problem) return problem;
    const { plans, warned, deadline } = read(cases[index]);
    const worst = (ticks: number[]) => finish(ticks, slowest(ticks, warned));
    const safe = Object.keys(plans).find(name => worst(plans[name]) <= deadline);
    const truth = safe ? safe + ' finishes by tick ' + deadline + ' whichever warned report is stale: at worst, tick '
      + worst(plans[safe]) + '.' : 'No plan is sure to finish by tick ' + deadline + ', so the ferry holds.';
    if (check.ok) return truth + ' Your spell says so.';
    const chosen = word(check)!;
    if (chosen === 'hold') return truth + ' Your spell holds the ferry.';
    if (chosen.toLowerCase() === 'hold') return truth + ' The word needs small letters: "hold".';
    if (!has(plans, chosen)) return truth + ' Your spell sent ' + show(chosen, 16) + ', which is not one of the plans.';
    const ticks = plans[chosen];
    return truth + ' Your ' + chosen + ' ends on tick ' + worst(ticks) + ' if ' + PIERS[slowest(ticks, warned)] + ' is stale.';
  },
  View: Harbor,
};
