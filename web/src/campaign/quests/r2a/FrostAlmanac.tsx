import { answer, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';
import { Board, whole } from './Board';

const read = (fixture: Fixture) => {
  const [calls, frost, studied, miss, waste] = fixture[0] as [number[][], number[], number, number, number];
  return { calls, frost, studied, miss, waste };
};
const nights = (count: number) => count === 1 ? '1 night' : count + ' nights';

/** What one rule pays on the nights from `from` up to `to`. */
function bill(fixture: Fixture, rule: number, from: number, to: number) {
  const { calls, frost, miss, waste } = read(fixture);
  let total = 0;
  for (let i = from; i < to; i++) {
    if (frost[i] && !calls[rule][i]) total += miss;
    if (calls[rule][i] && !frost[i]) total += waste;
  }
  return total;
}

const flake = (x: number, y: number) =>
  'M' + x + ' ' + (y - 3) + 'v6M' + (x - 2.6) + ' ' + (y - 1.5) + 'l5.2 3M' + (x - 2.6) + ' ' + (y + 1.5) + 'l5.2-3';

function Almanac(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { calls, frost, studied, miss, waste } = read(fixture);
  const count = frost.length;
  const want = Number(fixture[1]);
  const check = checks?.[selected];
  const pick = whole(answer(check));
  const real = pick >= 0 && pick < calls.length;

  // Columns: rule name, studied nights, their bill, a divide, unseen nights, their bill.
  const later = 24 + studied * 11 + 22;
  const width = later + (count - studied) * 11 + 18;
  const x = (night: number) => night < studied ? 24 + night * 11 : later + (night - studied) * 11;
  const studiedCost = 24 + studied * 11 + 8;
  const unseenCost = width - 10;
  const height = 24 + calls.length * 14 + 12;
  const note = !check ? 'cast to pick a rule' : real ? 'you trust rule ' + pick
    : Number.isNaN(pick) ? 'no rule picked' : 'there is no rule ' + say(pick);
  const spoken = real ? 'Your spell picked rule ' + pick + '.' : Number.isNaN(pick) ? 'Your spell picked no rule.'
    : 'Your spell named rule ' + say(pick) + ', and there is no such rule.';

  const list = (marks: number[]) => marks.flatMap((value, i) => value ? [i] : []).join(', ') || 'none';
  const label = 'Frost almanac of ' + nights(count) + ', the first ' + studied + ' studied. A missed frost costs ' + miss
    + ', a wasted cover ' + waste + '. Counting from 0, frost came on nights ' + list(frost) + '. '
    + calls.map((rule, r) => 'Rule ' + r + ' covers on nights ' + list(rule) + ' and costs ' + bill(fixture, r, 0, studied) + ' on studied nights and '
      + bill(fixture, r, studied, count) + ' on unseen nights.').join(' ')
    + (check ? ' ' + spoken : '');

  return <Board {...props} label="Valleys" keys="A flake is a frost, a hump a cover. Red is a missed frost, gold a wasted cover."
    detail={item => <>miss {read(item).miss}, waste {read(item).waste}<br />studied {read(item).studied} of {read(item).frost.length}</>}
    verdict={(item, result) => {
      const sent = whole(answer(result));
      return !result ? 'Needs rule ' + String(item[1]) : result.ok ? 'Rule ' + String(item[1])
        : result.error || result.value === undefined ? 'No answer'
          : Number.isNaN(sent) ? 'Sent ' + show(result.value, 12) : 'Picked ' + say(sent);
    }}>
    <svg className="ml-frost" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={label}>
      <text x={24 + studied * 5.5} y="6">studied</text>
      <text x={later + (count - studied) * 5.5} y="6">unseen</text>
      <text className="ml-frost-head" x={studiedCost} y="6">cost</text>
      <text className="ml-frost-head" x={unseenCost} y="6">cost</text>
      <text className="ml-frost-head" x="12" y="16">came</text>
      {frost.map((value, i) => value
        ? <path key={i} className="ml-frost-came" d={flake(x(i) + 5, 14)} />
        : <circle key={i} className="ml-frost-clear" cx={x(i) + 5} cy="14" r="1.8" />)}
      <path className="ml-frost-divide" d={'M' + (later - 3) + ' 1V' + (height - 11)} />
      {calls.map((rule, r) => {
        const y = 22 + r * 14;
        return <g key={r}>
          <text x="12" y={y + 8.5}>rule {r}</text>
          {frost.map((value, i) => {
            const covered = !!rule[i];
            const kind = value && !covered ? 'missed' : covered && !value ? 'wasted' : 'right';
            return <g key={i} className={'ml-frost-cell ' + kind}>
              <rect x={x(i) + .5} y={y} width="10" height="12" rx="1.5" />
              {covered && <path className="ml-frost-cover" d={'M' + (x(i) + 2) + ' ' + (y + 9.5) + 'q3.5-9 7 0z'} />}
              {kind === 'missed' && <path className="ml-frost-bite" d={flake(x(i) + 5.5, y + 6)} />}
            </g>;
          })}
          <text className="ml-frost-old" x={studiedCost} y={y + 8.5}>{bill(fixture, r, 0, studied)}</text>
          <text className="ml-frost-new" x={unseenCost} y={y + 8.5}>{bill(fixture, r, studied, count)}</text>
          {check && r === want && <rect className="ml-frost-goal" x={unseenCost - 7} y={y} width="14" height="12" rx="6" />}
          {real && r === pick && <rect className={'ml-frost-pick ' + (check?.ok ? 'right' : 'missed')}
            x="1" y={y - 1} width={width - 2} height="14" rx="2" />}
        </g>;
      })}
      <text className={'ml-frost-note' + (check ? check.ok ? ' right' : ' missed' : '')} x={width / 2} y={height - 3}>{note}</text>
    </svg>
  </Board>;
}

export const almanac: Replay = {
  score: 'winters planned right.',
  explain(index, cases, checks) {
    const fixture = cases[index];
    const { calls, frost, studied } = read(fixture);
    const problem = unusable(checks[index], value => !Number.isNaN(whole(value)), 'a rule’s number');
    if (problem) return problem;
    const want = Number(fixture[1]);
    const pick = whole(checks[index].value);
    const unseen = (rule: number) => bill(fixture, rule, studied, frost.length);
    const truth = 'On unseen nights rule ' + want + ' costs ' + unseen(want) + '.';
    if (checks[index].ok) return truth + ' Nothing is cheaper there, and your spell trusts it.';
    if (!(pick >= 0 && pick < calls.length)) return truth + ' There is no rule ' + say(pick) + '. Rules are numbered 0 to ' + (calls.length - 1) + '.';
    if (unseen(pick) === unseen(want)) return 'Rules ' + want + ' and ' + pick + ' both cost ' + unseen(want)
      + ' on unseen nights, and the tie goes to the earlier one, rule ' + want + '.';
    return truth + ' Your spell trusts rule ' + pick + ', which costs ' + unseen(pick) + ' there and '
      + bill(fixture, pick, 0, studied) + ' on the nights it studied.';
  },
  View: Almanac,
};
