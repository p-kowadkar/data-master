import { Frame, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { brief, equals, fmt, plural, sentList, written } from './shared';

function read([args, wanted]: Fixture) {
  const [rewards, discount] = args as [number[], number];
  return { rewards, discount, wanted: wanted as number[] };
}
/** What a running total from the bottom up produces. */
function upward(rewards: number[], discount: number) {
  let total = 0;
  return rewards.map(reward => total = reward + discount * total);
}
const same = (values: unknown[], wanted: number[]) =>
  values.length === wanted.length && values.every((value, i) => equals(value, wanted[i]));
/** A return short enough for its tag. The card under the drawing keeps the whole number. */
function tagged(value: unknown) {
  const text = brief(value, 7);
  if (typeof value !== 'number' || text.length <= 7) return text;
  return Math.abs(value) < 1e6 ? say(Math.round(value)) : value.toExponential(0).replace('e+', 'e').replace(/-/g, '−');
}
const listed = (values: number[]) => values.length ? values.map(say).join(', ') : 'nothing';

/** Coins on a staircase, with the return the spell gave each step hung above it. */
function Staircase(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { rewards, discount, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const count = rewards.length;
  const wide = 116 / Math.max(count, 3);
  const rise = 40 / Math.max(count, 3);
  const extra = sent ? Math.max(0, sent.length - count) : 0;
  const label = 'A staircase of ' + plural(count, 'stair') + ', discount ' + say(discount) + '. From the bottom, the stairs pay '
    + listed(rewards) + '. ' + (sent ? 'Your returns are ' + (sent.length ? written(sent, wanted) : 'an empty list') + '.'
      : check ? 'Your spell sent back no list of returns.' : 'No returns are written yet.')
    + (check && !check.ok ? ' The needed returns are ' + listed(wanted) + '.' : '');
  return <Frame {...props} label="Staircases"
    keys="Coins show what a stair pays. The tag above is the return you gave it, with the needed one when they differ."
    detail={([args]) => <>pays [{(args[0] as number[]).join(', ')}]<br />discount {say(Number(args[1]))}</>}>
    <svg className="r6a-stairs" viewBox="0 0 130 92" role="img" aria-label={label}>
      <rect className="r6a-night" x=".5" y=".5" width="129" height="91" rx="4" />
      {rewards.map((reward, i) => {
        const x = 7 + i * wide;
        const top = 74 - (i + 1) * rise;
        const mid = x + wide / 2;
        const mine = sent?.[i];
        const right = equals(mine, wanted[i]);
        const tone = !check ? 'dim' : right ? 'good' : 'bad';
        return <g key={i}>
          <rect className="r6a-step" x={x} y={top} width={wide} height={82 - top} />
          <circle className={'r6a-coin' + (reward < 0 ? ' r6a-debt' : reward === 0 ? ' r6a-none' : '')} cx={mid} cy={top - 5.4} r="5.4" />
          <text className="r6a-pay" x={mid} y={top - 3.4}>{say(reward)}</text>
          <g className={'tone-' + tone}>
            <rect className="r6a-tag" x={mid - Math.min(wide, 28) / 2 + 1} y={top - 22} width={Math.min(wide, 28) - 2} height="10" rx="2" />
            <text className="r6a-worth" x={mid} y={top - 14.9}>{!sent ? '?' : i < sent.length ? tagged(mine) : 'none'}</text>
          </g>
          {check && !right && <text className="r6a-need" x={mid} y={top - 24}>need {fmt(wanted[i])}</text>}
          <text className="r6a-name" x={mid} y="88.4">{i + 1}</text>
        </g>;
      })}
      {!count && <text className="r6a-need" x="65" y="50">no stairs, no returns</text>}
      <path className="r6a-ground" d="M5 82H125" />
      {extra > 0 && <text className="r6a-extra" x="6" y="10">+{extra} extra</text>}
    </svg>
  </Frame>;
}

export const stair: Replay = {
  score: 'staircases are counted right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { rewards, discount, wanted } = read(cases[index]);
    const problem = unusable(check, () => !!sentList(check), 'a list of returns, one for each stair');
    if (problem) return problem;
    const sent = sentList(check)!;
    const count = rewards.length;
    const sum = (i: number) => 'its own ' + say(rewards[i])
      + (i + 1 < count ? ' plus ' + say(discount) + ' × ' + say(wanted[i + 1]) + ' from above' : ', with nothing above it');
    if (check.ok) {
      return count ? 'The bottom stair is worth ' + say(wanted[0]) + ': ' + sum(0) + '.' : 'There are no stairs, so there are no returns.';
    }
    if (sent.length !== count) {
      return plural(count, 'stair') + (count === 1 ? ' needs ' : ' need ') + plural(count, 'return') + '. Yours has ' + sent.length + '.';
    }
    const at = wanted.findIndex((value, i) => !equals(sent[i], value));
    if (at < 0) return 'Every return should be a number: ' + listed(wanted) + '.';
    const truth = 'Stair ' + (at + 1) + (at ? '' : ', the bottom,') + ' should be ' + say(wanted[at]) + ': ' + sum(at)
      + '. Yours says ' + (typeof sent[at] === 'number' && fmt(sent[at] as number) === fmt(wanted[at]) ? String(sent[at]) : brief(sent[at], 12));
    const fault = same([...sent].reverse(), wanted) ? ', and your list runs from the top down.'
      : same(sent, rewards) ? ', which is just what each stair pays, with nothing carried down from above.'
        : same(sent, upward(rewards, discount)) ? ', which is what a total running upward gives: it counts the stairs below.' : '.';
    return truth + fault;
  },
  View: Staircase,
};
