import { Frame, answer, num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { apart, brief, mean, near, plus, signed } from './numbers';

/** One run: how many wires the grove had, and how well it predicted held-out fMRI responses. */
type Run = [number, number];
const read = ([[plain, branched, budget], wanted]: Fixture) =>
  ({ plain: plain as Run[], branched: branched as Run[], budget: Number(budget), wanted: Number(wanted) });
type Trial = ReturnType<typeof read>;
const at = (runs: Run[], wires: number) => runs.filter(run => run[0] === wires).map(run => run[1]);
const every = (runs: Run[]) => runs.map(run => run[1]);
const listed = (runs: Run[]) => runs.map(run => brief(run[1]) + ' at ' + run[0] + ' wires').join(', ');
const lead = (gap: number) => near(gap, 0) ? 'a tie' : (gap > 0 ? 'branched' : 'plain') + ' ahead by ' + brief(Math.abs(gap));

type Rule = (trial: Trial) => number;
/** The best run of each grove set side by side, with the branched one picked from every size or from the budget's. */
const bestAnywhere: Rule = ({ plain, branched, budget }) => Math.max(...every(branched)) - Math.max(...at(plain, budget));
const bestMatched: Rule = ({ plain, branched, budget }) => Math.max(...at(branched, budget)) - Math.max(...at(plain, budget));

/** Common slips: the claim each one would make, and what to say about it. */
const SLIPS: [Rule, string][] = [
  [bestAnywhere, ' Your claims match taking each grove’s best run, with branched runs of every size let in.'],
  [({ plain, branched, budget }) => mean(every(branched)) - mean(at(plain, budget)),
    ' Your claims match a comparison that lets in branched runs of every size.'],
  [({ plain, branched }) => mean(every(branched)) - mean(every(plain)),
    ' Your claims match counting every run of both groves, whatever its size.'],
  [bestMatched, ' Your claims match comparing only the best run of each grove.'],
  [({ wanted }) => -wanted, ' Your sign is turned round: a positive number means branched is ahead.'],
  [({ wanted }) => Math.abs(wanted), ' Your claims drop the sign: a negative number means plain is ahead.'],
];
/** A rule fits only if it explains every claim the spell made, not one lucky number. */
const fits = (rule: Rule, cases: Fixture[], checks: WorkshopCheck[]) => cases.every((fixture, k) => {
  const got = num(checks[k]?.value);
  return Number.isNaN(got) || near(got, rule(read(fixture)));
});
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => fits(rule, cases, checks))?.[1] ?? '';

function TrialView(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const trial = read(cases[selected]);
  const { plain, branched, budget, wanted } = trial;
  const check = checks?.[selected];
  const got = num(answer(check));
  // A wrong claim made from two lone best runs gets those two ringed.
  const lucky = check && !check.ok && Number.isFinite(got)
    ? [bestAnywhere, bestMatched].find(rule => fits(rule, cases, checks!)) : undefined;
  const sizes = [...new Set([...plain, ...branched].map(run => run[0]))].sort((a, b) => a - b);
  const column = 92 / sizes.length;
  const x = (wires: number) => 22 + (sizes.indexOf(wires) + .5) * column;
  const scores = [...every(plain), ...every(branched)];
  const low = Math.min(...scores);
  const high = Math.max(...scores);
  const y = (score: number) => 57 - (score - low) / (high - low || 1) * 31;
  // Every run has its own place: plain to the left of its size, branched to the right.
  const place = (runs: Run[], i: number, side: number) =>
    x(runs[i][0]) + side * (3 + 5 * runs.slice(0, i).filter(run => run[0] === runs[i][0]).length);
  const average = (runs: Run[], side: number) => 'M' + (x(budget) + side * .4) + ' ' + y(mean(at(runs, budget)))
    + 'H' + (x(budget) + side * (6 + 5 * (at(runs, budget).length - 1)));
  const reach = Math.max(6, Math.abs(wanted) * 1.4);
  const needle = (gap: number) => 60 + Math.max(-1, Math.min(1, gap / reach)) * 46;
  const tone = !check ? 'dim' : check.ok ? 'good' : 'bad';

  const picture = 'Plain grove runs: ' + listed(plain) + '. Branched grove runs: ' + listed(branched)
    + '. The budget is ' + budget + ' wires.' + (check ? ' At that size the plain mean is ' + brief(mean(at(plain, budget)))
      + ' and the branched mean ' + brief(mean(at(branched, budget))) + ': ' + lead(wanted) + '. Your claim: '
      + (Number.isFinite(got) ? lead(got) : 'no number') + '.' : '')
    + (lucky ? ' It rests on one best run from each grove, ringed.' : '');
  const best = (runs: Run[], sizes: number[]) => {
    const top = Math.max(...runs.filter(run => sizes.includes(run[0])).map(run => run[1]));
    return runs.findIndex(run => sizes.includes(run[0]) && run[1] === top);
  };

  return <Frame {...props} label="Trials"
    keys="Each mark is one run. Only the shaded column is a matched comparison. After a cast, a flat line shows each grove’s mean there, and a coral ring marks a lone best run your claim rests on."
    detail={fixture => <>budget {read(fixture).budget}<br />{read(fixture).plain.length} v {read(fixture).branched.length} runs</>}>
    <svg className="frontier-svg" viewBox="0 0 120 112" role="img" aria-label={picture}>
      <path className="frontier-trunk" d="M5 12V3" />
      <circle className="frontier-plain" cx="5" cy="3.5" r="1.6" />
      <circle className="frontier-plain" cx="5" cy="11" r="1.6" />
      <text x="10" y="9.5">plain</text>
      <path className="frontier-branch" d="M41 12V8L37 3M41 8L45 3" />
      <path className="frontier-branched" d="M37 1l2 2-2 2-2-2zM45 1l2 2-2 2-2-2z" />
      <text x="50" y="9.5">branched</text>

      <rect className="frontier-budget" x={x(budget) - column / 2 + .5} y="15" width={column - 1} height="47" rx="2" />
      <text className="frontier-title" x="2" y="19">score</text>
      <text x="2" y={y(high) + 2}>{brief(high)}</text>
      {low < high && <text x="2" y={y(low) + 2}>{brief(low)}</text>}
      {check && <>
        <path className="frontier-mean plain" d={average(plain, -1)} />
        <path className="frontier-mean branched" d={average(branched, 1)} />
      </>}
      {plain.map((run, i) => <circle key={i} className="frontier-plain" cx={place(plain, i, -1)} cy={y(run[1])} r="2.2" />)}
      {branched.map((run, i) => <path key={i} className="frontier-branched"
        d={'M' + place(branched, i, 1) + ' ' + (y(run[1]) - 2.6) + 'l2.4 2.6-2.4 2.6-2.4-2.6z'} />)}
      {lucky && [[plain, -1, [budget]] as const, [branched, 1, lucky === bestAnywhere ? sizes : [budget]] as const].map(([runs, side, within]) => {
        const i = best(runs, [...within]);
        return <circle key={side} className="frontier-lucky" cx={place(runs, i, side)} cy={y(runs[i][1])} r="4" />;
      })}
      {sizes.map(wires => <text key={wires} className={wires === budget ? 'frontier-title' : undefined} x={x(wires)} y="69" textAnchor="middle">{wires}</text>)}
      <text x="2" y="69">wires</text>

      <path className="frontier-split" d="M2 73H118" />
      <path className="frontier-zero" d="M14 89H106M60 83V95" />
      <text x="2" y="80">plain ahead</text>
      <text x="60" y="80" textAnchor="middle">tie</text>
      <text x="118" y="80" textAnchor="end">branched</text>
      {check && <circle className="frontier-ring" cx={needle(wanted)} cy="89" r="3.6" />}
      {Number.isFinite(got) && <path className={'frontier-claim tone-' + tone} d={'M' + needle(got) + ' 89l-3.2 -5.5h6.4z'} />}
      {check ? <g className={'tone-' + tone}>
        <text className="frontier-value" x="2" y="101">yours {Number.isFinite(got) ? signed(got) : '?'}</text>
        <text className="frontier-title" x="118" y="101" textAnchor="end">matched {signed(wanted)}</text>
      </g> : <text x="60" y="101" textAnchor="middle">no claim yet</text>}
      {check && <text x="60" y="109" textAnchor="middle">{lead(wanted)} at {budget} wires</text>}
    </svg>
  </Frame>;
}

export const grove: Replay = {
  score: 'claims survive a fair trial.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number, the branched mean minus the plain mean');
    if (problem) return problem;
    const { plain, branched, budget, wanted } = read(cases[index]);
    const truth = 'At ' + budget + ' wires the plain grove averages ' + brief(mean(at(plain, budget)))
      + ' and the branched grove ' + brief(mean(at(branched, budget))) + ': ' + lead(wanted) + '.';
    if (check.ok) return truth + ' The claim covers this size and these runs, no more.';
    const got = num(check.value);
    const [claim] = apart(got, wanted);
    return truth + ' Your spell claims ' + plus(got, claim) + '.'
      + (Math.abs(got - wanted) < .01 ? ' Close, but the claim must be exact.' : slip(cases, checks));
  },
  View: TrialView,
};
