import { Frame, answer, list, num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { apart, brief, near } from './numbers';

type Attempt = [number, number, boolean];
type Price = number | null;
const read = ([[goal, logs, budget], wanted]: Fixture) => ({
  goal: Number(goal), logs: logs as Attempt[][], budget: Number(budget), wanted: wanted as Price[],
});
/** Words used by the end of each attempt. The ones past the budget never ran. */
const spent = (log: Attempt[]) => log.reduce<number[]>((sums, [, words]) => [...sums, (sums[sums.length - 1] ?? 0) + words], []);
const word = (value: unknown) => value === null ? 'None' : Number.isNaN(num(value)) ? '?' : brief(num(value));
const shaped = (value: unknown, logs: Attempt[][]) => Array.isArray(value) && value.length === logs.length
  && value.every(item => item === null || !Number.isNaN(num(item)));
const matches = (got: unknown, due: Price) => due === null ? got === null : near(num(got), due);

/** One policy priced by a rule: which attempts run, and which of those it counts as correct. */
const price = (log: Attempt[], budget: number, capped: boolean, correct: (attempt: Attempt) => boolean): Price => {
  const sums = spent(log);
  const ran = log.filter((_, i) => !capped || sums[i] <= budget);
  const right = ran.filter(correct).length;
  return right ? ran.length / right : null;
};
type Rule = (log: Attempt[], goal: number, budget: number) => Price;
const SLIPS: [Rule, string][] = [
  [(log, _, budget) => price(log, budget, false, attempt => attempt[2]),
    ' That matches trusting each boast and running every attempt, budget or not.'],
  [(log, _, budget) => price(log, budget, true, attempt => attempt[2]),
    ' That matches counting a boast as a solved plan.'],
  [(log, goal, budget) => price(log, budget, false, attempt => attempt[0] === goal),
    ' That matches running attempts the budget never paid for.'],
  [(log, goal, budget) => {
    const tries = price(log, budget, true, attempt => attempt[0] === goal);
    return tries === null ? null : 1 / tries;
  }, ' That matches correct answers per attempt, which is upside down.'],
];
/** A slip is named only if it explains every price the spell sent. */
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => cases.every((fixture, k) => {
  const { goal, logs, budget } = read(fixture);
  const value = checks[k]?.value;
  return !shaped(value, logs) || logs.every((log, i) => matches(list(value)[i], rule(log, goal, budget)));
}))?.[1] ?? '';

const BAND = 27;

function Shelf(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { goal, logs, budget, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = list(answer(check));
  const top = Math.max(budget, ...logs.map(log => spent(log)[log.length - 1] ?? 0), 1);
  const x = (words: number) => 3 + words / top * 114;
  const label = 'The Proof Merchant’s policies. Goal ' + goal + ', budget ' + budget + ' words each. '
    + logs.map((log, i) => 'Policy ' + (i + 1) + ': ' + log.map(([end, words, boast]) =>
      'ends ' + end + ' in ' + words + ' words' + (boast ? ', boasting' : '')).join('; ') + '.'
      + (check ? ' Due ' + word(wanted[i]) + ', yours ' + word(sent[i]) + '.' : '')).join(' ');

  return <Frame {...props} label="Sales pitches"
    keys="Box width: words used. Number: where the plan ends. !: it boasts it arrived. Dashed line: the budget."
    detail={fixture => {
      const item = read(fixture);
      return <>goal {item.goal} · {item.budget} words<br />{item.logs.length === 1 ? '1 policy' : item.logs.length + ' policies'}</>;
    }}>
    <svg className="frontier-svg" viewBox={'0 0 120 ' + (12 + logs.length * BAND)} role="img" aria-label={label}>
      <text className="frontier-title" x="3" y="7">goal {goal}</text>
      <text x="117" y="7" textAnchor="end">budget {budget} words</text>
      {logs.map((log, i) => {
        const sums = spent(log);
        return <g key={i} transform={'translate(0 ' + (12 + i * BAND) + ')'}>
          <text className="frontier-title" x="3" y="6">policy {i + 1}</text>
          {check && <text className={'frontier-value tone-' + (matches(sent[i], wanted[i]) ? 'good' : 'bad')}
            x="117" y="6" textAnchor="end">due {word(wanted[i])} · yours {word(sent[i])}</text>}
          {log.map(([end, words, boast], j) => {
            const left = x(sums[j] - words);
            const width = Math.max(1.5, x(sums[j]) - left - .8);
            const kind = !check ? '' : sums[j] > budget ? ' unpaid' : end === goal ? ' hit' : '';
            return <g key={j} className={'frontier-try' + kind}>
              <rect x={left} y="9" width={width} height="11" rx="1.5" />
              <text x={left + width / 2} y="16.5" textAnchor="middle">{end}{boast ? '!' : ''}</text>
            </g>;
          })}
          {/* The budget line stays on the boxes, clear of the words above them. */}
          <path className="frontier-owed" d={'M' + x(budget) + ' 7.5V23'} />
        </g>;
      })}
    </svg>
    {check && <p className="replay-key">Gold: ran and ended at the goal. Faded: the budget never paid for it.</p>}
  </Frame>;
}

export const proofPrice: Replay = {
  score: 'pitches are priced right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { goal, logs, budget, wanted } = read(cases[index]);
    const problem = unusable(check, value => shaped(value, logs), 'one number or None for each policy');
    if (problem) return problem;
    const sent = list(check.value);
    const wrong = check.ok ? -1 : logs.findIndex((_, i) => !matches(sent[i], wanted[i]));
    const i = Math.max(0, wrong);
    const sums = spent(logs[i]);
    const ran = logs[i].filter((_, j) => sums[j] <= budget);
    const right = ran.filter(([end]) => end === goal).length;
    const story = 'Policy ' + (i + 1) + ': ' + budget + ' words pay for ' + ran.length + ' of its ' + logs[i].length
      + ' attempts, and ' + right + (right === 1 ? ' ends at ' : ' end at ') + goal + ', so '
      + (right ? ran.length + ' ÷ ' + right + ' = ' + word(wanted[i]) + ' is due.' : 'None is due.');
    if (check.ok) return story + ' The checker reads where a plan ends, never what it boasts.';
    if (wrong < 0) return 'Your prices are close but not exact. Divide attempts run by correct ones, with no rounding.';
    const got = num(sent[i]);
    const due = wanted[i];
    const shown = due !== null && !Number.isNaN(got) ? apart(got, due)[0] : word(sent[i]);
    return story + ' Your spell gave ' + shown + '.' + slip(cases, checks);
  },
  View: Shelf,
};
