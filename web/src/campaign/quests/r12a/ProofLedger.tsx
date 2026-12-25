import { answer, list, num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import { apart, brief, mean, near, plus, signed } from './numbers';

type Routes = number[][];
const read = ([[routes], wanted]: Fixture) => ({ routes: routes as Routes, wanted: wanted as Routes });
/** The spell's number for every plan, NaN wherever it sent none. */
const paid = (value: unknown, routes: Routes) => routes.map((route, i) => route.map((_, j) => num(list(list(value)[i])[j])));
const shaped = (value: unknown, routes: Routes) => Array.isArray(value) && value.length === routes.length
  && routes.every((route, i) => list(value[i]).length === route.length && list(value[i]).every(item => !Number.isNaN(num(item))));
const spread = (route: number[]) => Math.sqrt(mean(route.map(reward => (reward - mean(route)) ** 2)));

/** Common slips: what each one would pay a plan, and what to say about it. */
const SLIPS: [(reward: number, route: number[], routes: Routes) => number, string][] = [
  [(reward, _, routes) => reward - mean(routes.flat()),
    ' Your numbers match each reward minus the average of all routes pooled together.'],
  [reward => reward, ' Your numbers are the bare rewards, with no average taken off.'],
  [(reward, route) => spread(route) ? (reward - mean(route)) / spread(route) : 0,
    ' Your numbers match the advantage divided by the spread, which this judge skips.'],
];
/** A slip is named only if it explains every ledger the spell filled in, not one lucky number. */
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => cases.every((fixture, k) => {
  const { routes } = read(fixture);
  const value = checks[k]?.value;
  if (!shaped(value, routes)) return true;
  const sent = paid(value, routes);
  return routes.every((route, i) => route.every((reward, j) => Math.abs(sent[i][j] - rule(reward, route, routes)) < 1e-4));
}))?.[1] ?? '';

const HEIGHT = 60;
const ZERO = 28;
const REACH = 11;

function Ledger(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { routes, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = paid(answer(check), routes);
  // Wild values are pinned at the end of the bar, so they do not flatten the others.
  const top = Math.min(2, Math.max(1, ...[...wanted.flat(), ...sent.flat()].filter(Number.isFinite).map(Math.abs)));
  const rise = (value: number) => Math.max(-1, Math.min(1, value / top)) * REACH;
  const label = 'The Proof Merchant’s ledger. ' + routes.map((route, i) =>
    'Route ' + (i + 1) + ': rewards ' + route.map(brief).join(', ') + ', average ' + brief(mean(route)) + '.'
    + (check ? ' Your advantages: ' + sent[i].map(value => Number.isNaN(value) ? 'none' : signed(value)).join(', ')
      + '. Due: ' + wanted[i].map(signed).join(', ') + '.' : '')).join(' ');

  return <div className="replay">
    <figure>
      <svg className="frontier-svg" viewBox={'0 0 120 ' + routes.length * HEIGHT} role="img" aria-label={label}>
        {routes.map((route, i) => {
          const width = 94 / route.length;
          const bar = Math.min(10, width * .6);
          return <g key={i} transform={'translate(0 ' + i * HEIGHT + ')'}>
            {i > 0 && <path className="frontier-split" d="M2 1H118" />}
            <text className="frontier-title" x="2" y="8">route {i + 1}</text>
            <text x="118" y="8" textAnchor="end">average {brief(mean(route))}</text>
            <text x="2" y={ZERO - 5}>praise</text>
            <text x="2" y={ZERO + 9}>scold</text>
            <path className="frontier-zero" d={'M23 ' + ZERO + 'H118'} />
            <text x="2" y="53.5">reward</text>
            {route.map((reward, j) => {
              const x = 24 + (j + .5) * width;
              const value = sent[i][j];
              const length = Number.isFinite(value) ? Math.abs(rise(value)) : 0;
              const right = check && near(value, wanted[i][j]);
              // The number goes past both the bar and the pale line, so neither strikes it through.
              const clear = Math.max(length, (value < 0 ? -1 : 1) * rise(wanted[i][j]));
              return <g key={j} className={'tone-' + (!check ? 'dim' : right ? 'good' : 'bad')}>
                {length > 0 && <rect className="frontier-bar" x={x - bar / 2} y={value > 0 ? ZERO - length : ZERO}
                  width={bar} height={length} />}
                {check && <path className="frontier-due" d={'M' + (x - bar / 2 - 1) + ' ' + (ZERO - rise(wanted[i][j])) + 'h' + (bar + 2)} />}
                {check && <text className="frontier-value" x={x} textAnchor="middle"
                  y={value < 0 ? ZERO + clear + 6 : ZERO - clear - 2.5}>{Number.isNaN(value) ? '?' : signed(value)}</text>}
                <rect className={'frontier-reward' + (reward > 0 ? ' paid' : '')} x={x - bar / 2 - 1} y="47" width={bar + 2} height="8.5" rx="1.5" />
                <text className="frontier-mark" x={x} y="53.3" textAnchor="middle">{brief(reward)}</text>
              </g>;
            })}
          </g>;
        })}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Ledgers"
        detail={fixture => <small>{read(fixture).routes.map((route, i) => <span key={i}>{route.map(brief).join(' ')}<br /></span>)}</small>}
        verdict={(_, result) => !result ? 'To pay' : result.ok ? 'Fair pay'
          : result.error || result.value === undefined ? 'No answer' : 'Unfair pay'} />
      {select && <p className="replay-key">Boxes: the judge’s reward. Bars: your advantage. Pale line: the pay that is due.</p>}
    </div>
  </div>;
}

export const proofLedger: Replay = {
  score: 'ledgers pay fairly.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { routes, wanted } = read(cases[index]);
    const problem = unusable(check, value => shaped(value, routes), 'one list for each route, with one number for each plan');
    if (problem) return problem;
    const sent = paid(check.value, routes);
    if (check.ok) {
      const mixed = routes.findIndex(route => new Set(route).size > 1);
      if (mixed < 0) return 'On each route here every plan earned the same, so every advantage is 0: nothing to prefer.';
      return 'Each route is its own contest. Route ' + (mixed + 1) + ' averages ' + brief(mean(routes[mixed]))
        + ', so its plans are paid ' + wanted[mixed].map(signed).join(', ') + '.';
    }
    for (let i = 0; i < routes.length; i++) {
      for (let j = 0; j < routes[i].length; j++) {
        const got = sent[i][j];
        const due = wanted[i][j];
        if (near(got, due)) continue;
        const [gave, owed] = apart(got, due);
        return 'Route ' + (i + 1) + ' averages ' + brief(mean(routes[i])) + ', so plan ' + (j + 1) + ', rewarded '
          + brief(routes[i][j]) + ', is due ' + plus(due, owed) + '. Your spell gave it ' + plus(got, gave) + '.'
          + (Math.abs(got - due) < .01 ? ' Close, but the judge wants it exact.' : slip(cases, checks));
      }
    }
    return 'Your advantages are close but not exact. Take each route’s average off its own rewards, with no rounding.';
  },
  View: Ledger,
};
