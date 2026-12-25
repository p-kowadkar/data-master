import type { WorkshopCheck } from '../../../rpg/magic';
import type { Fixture } from '../../../workshop/exercises';
import { CaseCards, numberVerdict, numeric, say, strange } from '../../replay';
import type { Replay, ReplayProps } from '../../replay';

const order = ([[weight, targets, rate]]: Fixture) => ({ weight: Number(weight), targets: targets as number[], rate: Number(rate) });
const agree = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** The weight before the first strike and after each one, for a smith who keeps the right rhythm. */
function steady(fixture: Fixture) {
  const { weight, targets, rate } = order(fixture);
  const path = [weight];
  for (const target of targets) path.push(path[path.length - 1] - rate * 2 * (path[path.length - 1] - target));
  return path;
}

/** The same path from the player's spell, cast on no batches, then one, then two. */
function struck(index: number, cases: Fixture[], painted?: WorkshopCheck[]) {
  if (!painted) return undefined;
  const from = cases.slice(0, index).reduce((sum, fixture) => sum + order(fixture).targets.length + 1, 0);
  return painted.slice(from, from + order(cases[index]).targets.length + 1).map(numeric);
}

function ForgeStrikes(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const { targets } = order(cases[selected]);
  const goal = steady(cases[selected]);
  const path = struck(selected, cases, checks && painted);
  const low = Math.min(...goal, ...targets);
  const high = Math.max(...goal, ...targets);
  const room = Math.max(1, high - low) * 0.6;
  const within = (path ?? []).filter(Number.isFinite).map(value => Math.min(high + room, Math.max(low - room, value)));
  const bottom = Math.min(low, ...within);
  const top = Math.max(high, bottom + 1, ...within);
  const across = (i: number) => targets.length ? 18 + i * 88 / targets.length : 60;
  const up = (value: number) => 62 - 52 * (Math.min(top, Math.max(bottom, value)) - bottom) / (top - bottom);
  return <div className="replay">
    <figure>
      <svg className="forge" viewBox="0 0 120 92" role="img" aria-label={'The weight should go ' + goal.map(say).join(', ') + '.'
        + (path ? ' Yours goes ' + path.map(value => Number.isNaN(value) ? 'no answer' : say(value)).join(', ') + '.' : '')}>
        {targets.map((target, i) => <path key={i} className="forge-target" d={'M' + (across(i + 1) - 10) + ' ' + up(target) + 'h20'} />)}
        {path && <path className="forge-path" d={path.map((value, i) => Number.isNaN(value) ? ''
          : (i && !Number.isNaN(path[i - 1]) ? 'L' : 'M') + across(i) + ' ' + up(value)).join('')} />}
        {goal.map((value, i) => <circle key={i} className="replay-goal" cx={across(i)} cy={up(value)} r="4.3" />)}
        {path?.map((value, i) => !Number.isNaN(value) && <circle key={i} className={'replay-dot' + (agree(value, goal[i]) ? '' : ' missed')}
          cx={across(i)} cy={up(value)} r="2.5" />)}
        {goal.map((value, i) => <g key={i} transform={'translate(' + across(i) + ' 0)'}>
          <text y="77">{i ? 'strike ' + i : 'start'}</text>
          <text className={'forge-value' + (path && !agree(path[i], value) ? ' missed' : '')} y="87">
            {path ? Number.isNaN(path[i]) ? '?' : say(path[i]) : say(value)}</text>
        </g>)}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Orders for the smith" verdict={numberVerdict} detail={fixture => {
        const { weight, targets } = order(fixture);
        return <small>Start {say(weight)}<br />{targets.length ? 'Targets ' + targets.map(say).join(', ') : 'No batches'}</small>;
      }} />
      {select && <p className="replay-key"><span><i className="key-target" /> the batch’s target</span> <span><i className="key-goal" /> where the strike should land</span>
        {path && <> <span><i className={'key-dot' + (checks?.[selected].ok ? '' : ' missed')} /> where yours landed</span></>}</p>}
    </div>
  </div>;
}

export const forge: Replay = {
  score: 'weights came out right.',
  samples: cases => cases.flatMap(([[weight, targets, rate]]) =>
    [...(targets as number[]), 0].map((_, count) => [weight, (targets as number[]).slice(0, count), rate])),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    if (Number.isNaN(numeric(check))) return strange(check);
    const goal = steady(cases[index]);
    const end = say(goal[goal.length - 1]);
    if (check.ok) return goal.length > 1 ? 'Every strike landed, and the weight ends at ' + end + '.' : 'No batches came, so the weight stays at ' + end + '.';
    const path = struck(index, cases, painted);
    const slip = path?.findIndex((value, i) => !agree(value, goal[i])) ?? -1;
    if (!path || slip < 0 || Number.isNaN(path[slip])) return 'The weight should end at ' + end + '. Yours ended at ' + say(numeric(check)) + '.';
    if (!slip) return 'Before any strike the weight should be ' + say(goal[0]) + '. Yours is ' + say(path[0]) + '.';
    return 'Strike ' + slip + ' should move the weight from ' + say(goal[slip - 1]) + ' to ' + say(goal[slip]) + '. Yours '
      + (agree(path[slip], path[slip - 1]) ? 'left it at ' : 'moved it to ') + say(path[slip]) + '.';
  },
  showcase: 4,
  View: ForgeStrikes,
};
