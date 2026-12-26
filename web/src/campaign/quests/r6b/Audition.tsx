import { Frame, answer } from '../../kit';
import { printed } from '../../replay';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Roll = [boolean, number];
function read([args, wanted]: Fixture) {
  const [candidates, budget] = args as [Roll[], number];
  return { candidates, budget, wanted: wanted as number | null };
}
/** The index a spell picked, null for its None, or undefined for anything else. */
function pickOf(check?: WorkshopCheck) {
  const value = answer(check);
  return value === null || Number.isInteger(value) ? value as number | null : undefined;
}
const plural = (count: number, one: string) => count + ' ' + one + (count === 1 ? '' : 's');

/** The routes stand on a stage. The spotlight is the player's pick. */
function Stage(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { candidates, budget, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const pick = pickOf(check);
  const count = candidates.length;
  const width = Math.min(27, 118 / Math.max(1, count) - 3);
  const left = 65 - (count * (width + 3) - 3) / 2;
  const lit = typeof pick === 'number' && pick >= 0 && pick < count ? pick : -1;
  const banner = !check ? 'who gets the light?' : lit >= 0 ? '' : pick === null ? 'no one on stage'
    : pick === undefined ? 'no roll picked' : 'no such roll';
  const label = 'An audition of ' + plural(count, 'candidate route') + ' with a budget of ' + plural(budget, 'roll') + '. '
    + candidates.map(([ok, cost], i) => 'Roll ' + i + ' costs ' + cost + ' and ' + (i >= budget ? 'is past the budget' : ok ? 'passes the check' : 'fails the check') + '.').join(' ')
    + (wanted === null ? ' The right answer is None.' : ' The right pick is roll ' + wanted + '.')
    + (check ? lit >= 0 ? ' Your spotlight is on roll ' + lit + '.' : pick === null ? ' Your spell returns None.' : ' Your spell picks no roll on this stage.' : ' Nothing is cast yet.');
  return <Frame {...props} label="Auditions" keys="The spotlight is your pick. A tick passed the check, a cross failed it, and rolls past the budget line never happen."
    detail={fixture => {
      const { candidates: all, budget: most } = read(fixture);
      return <>{all.map(([ok, cost], i) => <span key={i}>{(ok ? '✓' : '✗') + cost} </span>)}<br />budget {most}</>;
    }}>
    <svg className="r6b-scene" viewBox="0 0 130 92" role="img" aria-label={label}>
      <rect className="r6b-bg" x=".5" y=".5" width="129" height="91" rx="4" />
      <rect className="r6b-floor" x="4" y="69" width="122" height="9" rx="2" />
      {lit >= 0 && (() => {
        const middle = left + lit * (width + 3) + width / 2;
        return <path className="r6b-spot" d={'M' + (middle - 3) + ' 3h6L' + (middle + width / 2 + 3) + ' 74h-' + (width + 6) + 'z'} />;
      })()}
      {candidates.map(([ok, cost], i) => {
        const x = left + i * (width + 3);
        const middle = x + width / 2;
        const rolled = i < budget;
        return <g key={i} className={'tone-' + (!rolled ? 'dim' : ok ? 'good' : 'bad')}>
          <rect className={'r6b-card' + (rolled ? '' : ' r6b-unrolled') + (lit === i ? ' r6b-picked' : '')} x={x} y="24" width={width} height="42" rx="3" />
          <text className="r6b-head" x={middle} y="33">roll {i}</text>
          {!rolled ? <text className="r6b-soft" x={middle} y="47">unrolled</text>
            : ok ? <path className="r6b-pass" d={'M' + (middle - 5) + ' 45l3.500 4 7-8'} />
              : <path className="r6b-fail" d={'M' + (middle - 4.500) + ' 41l9 9m0-9-9 9'} />}
          <text className="r6b-head" x={middle} y="61">cost {cost}</text>
          {check && wanted === i && <path className="r6b-star" d="M0-4 1.2-1.3 4-1.2 1.8.7 2.5 3.5 0 2-2.5 3.5-1.8.7-4-1.2-1.2-1.3z" transform={'translate(' + middle + ' 74)'} />}
        </g>;
      })}
      {budget < count && <path className="r6b-budget" d={'M' + (left + Math.max(0, budget) * (width + 3) - 1.5) + ' 17V70'} />}
      <text className={!check || lit >= 0 || !banner ? 'r6b-soft' : check.ok ? 'r6b-good-text' : 'r6b-bad-text'} x="65" y="14">{banner}</text>
      <text className="r6b-soft" x="65" y="87">budget {budget}{!check ? '' : wanted === null ? ', no roll to pick' : ', star marks the best'}</text>
    </svg>
  </Frame>;
}

export const audition: Replay = {
  score: 'auditions judged right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { candidates, budget, wanted } = read(cases[index]);
    const pick = pickOf(check);
    if (pick === undefined) {
      return 'Your spell sent back ' + printed(check) + '. This spell needs to return a roll’s index, or None.';
    }
    const rolled = Math.max(0, Math.min(budget, candidates.length));
    const truth = !rolled ? 'Nothing is rolled, so the answer is None.'
      : wanted === null ? (rolled === 1 ? 'The only rolled route fails the check' : 'None of the ' + rolled + ' rolled routes passes the check') + ', so the answer is None.'
        : rolled === 1 ? 'Only roll ' + wanted + ' is rolled and it passes, so the answer is ' + wanted + '.'
          : 'Of the ' + rolled + ' rolled routes, the cheapest that passes is roll ' + wanted + ', cost ' + candidates[wanted][1] + '.';
    if (check.ok) return truth + ' Your spell agrees.';
    if (pick === null) return truth + ' Your spell returned None, so the stage stays dark.';
    if (pick < 0 || pick >= candidates.length) return truth + ' There is no roll ' + String(pick).replace('-', '−') + ' on this stage.';
    if (pick >= budget) return truth + ' Yours picked roll ' + pick + ', which was never rolled.';
    const [ok, cost] = candidates[pick];
    if (!ok) return truth + ' Yours picked roll ' + pick + ', which fails the check.';
    if (wanted === null) return truth + ' Yours picked roll ' + pick + '.';
    return truth + (cost > candidates[wanted][1] ? ' Roll ' + pick + ' passes, but it costs ' + cost + '.'
      : ' Roll ' + pick + ' ties on cost, but roll ' + wanted + ' came first.');
  },
  View: Stage,
};
