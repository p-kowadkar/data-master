import { num, say, unusable } from '../../kit';
import type { Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, close, isRow, listed, row, sent } from './Stage';

type Case = [[number[], number[], number[], number], number[] | null];
const read = (fixture: unknown) => fixture as Case;
// Rails run from 26 to 126, clear of the weight names on the left.
const MID = 76;
const HALF = 44;
const plus = (value: number) => (value < 0 ? '' : '+') + say(value);
const weights = (count: number) => count + (count === 1 ? ' weight' : ' weights');

/** An arrow along one rail, from one change to another. */
function Lesson({ from, to, y, tone }: { from: number; to: number; y: number; tone: string }) {
  if (Math.abs(to - from) < .5) return null;
  const way = to > from ? 1 : -1;
  return <g className={tone}>
    <path className="r8b-lesson" d={'M' + from + ' ' + y + 'H' + (to - way * Math.min(3, Math.abs(to - from) / 2))} />
    <path className="r8b-tip" d={'M' + to + ' ' + y + 'l' + (-way * 4) + ' -3v6z'} />
  </g>;
}

/** Rows of iron plates, one row per copy, for merges whose shapes do not match. */
function Shapes({ lists, check }: { lists: number[][]; check?: WorkshopCheck }) {
  const said = !check ? '' : check.error ? 'your spell hit an error'
    : check.value === null ? 'you declined the merge' : 'you sent ' + sent(check, 24);
  return <svg className="r8b-iron" viewBox="0 0 130 86" role="img"
    aria-label={'Base has ' + weights(lists[0].length) + ', left has ' + lists[1].length + ' and right has ' + lists[2].length
      + '. They do not match, so there is nothing to merge. ' + (said && said[0].toUpperCase() + said.slice(1) + '.')}>
    {['base', 'left', 'right'].map((name, i) => <g key={name} className={['tone-dim', 'tone-cool', 'tone-warm'][i]}>
      <text className="r8b-name" x="4" y={14 + i * 20}>{name}</text>
      {lists[i].slice(0, 6).map((weight, j) => <g key={j}>
        <rect className="r8b-plate" x={32 + j * 22} y={5 + i * 20} width="19" height="14" rx="2" />
        <text x={41.5 + j * 22} y={14.5 + i * 20} textAnchor="middle" style={{ fill: i ? '#101735' : '#fff' }}>{say(weight)}</text>
      </g>)}
    </g>)}
    <text className="r8b-said" x="65" y="72" textAnchor="middle">shapes differ: the answer is None</text>
    {said && <text className="r8b-said" x="65" y="82" textAnchor="middle" style={{ fill: check?.ok ? '#6af1d6' : '#ffa591' }}>{said}</text>}
  </svg>;
}

function Iron(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[base, left, right, lam], wanted] = read(cases[selected]);
  const check = checks?.[selected];
  const got = listed(check, base.length);
  // Every rail shares one scale: the change from base.
  const span = Math.max(1e-9, ...base.flatMap((weight, i) => {
    const one = (left[i] ?? weight) - weight;
    const two = (right[i] ?? weight) - weight;
    return [one, two, lam * one, lam * (one + two)].map(Math.abs);
  }));
  const at = (change: number) => MID + HALF * Math.max(-1.12, Math.min(1.12, change / span));
  return <Stage {...props} label="Merges"
    detail={fixture => {
      const [[a, b, c, scale]] = read(fixture);
      return <>base {a.map(say).join(' ')}<br />left {b.map(say).join(' ')}<br />right {c.map(say).join(' ')}<br />lam {say(scale)}</>;
    }}
    verdict={(fixture, result) => {
      const goal = read(fixture)[1];
      const text = goal ? goal.map(say).join(', ') : 'None';
      if (!result) return 'Needs ' + text;
      if (result.ok) return text;
      if (result.value === undefined) return 'No answer';
      if (result.value === null) return 'Sent None';
      if (!goal) return isRow(result) ? 'Merged anyway' : 'Not None';
      // A long unbroken answer would push the cards off a narrow screen.
      const mine = listed(result, goal.length);
      if (mine && mine.every(weight => Math.abs(weight) < 1e6)) return 'Sent ' + mine.map(say).join(', ');
      return isRow(result) ? 'Wrong list' : 'No list';
    }}
    keys={<><b className="r8b-key-left">Blue</b> is left’s lesson and <b className="r8b-key-right">gold</b> is right’s, each times lam and
      laid end to end. The ring is the merge wanted, and the diamond is yours.</>}>
    {wanted === null ? <Shapes lists={[base, left, right]} check={check} />
      : <svg className="r8b-iron" viewBox={'0 0 130 ' + (base.length * 34 + 12)} role="img"
        aria-label={'lam is ' + say(lam) + '. ' + base.map((weight, i) => 'Weight ' + i + ': base ' + say(weight) + ', left ' + say(left[i])
          + ', right ' + say(right[i]) + ', merge wanted ' + say(wanted[i])
          + (got ? ', yours ' + say(got[i]) : '') + '.').join(' ') + (check && !got ? ' Your spell sent no usable list.' : '')}>
        <text className="r8b-name" x={MID} y="7" textAnchor="middle">lam {say(lam)}</text>
        {base.map((weight, i) => {
          const one = left[i] - weight;
          const two = right[i] - weight;
          const y = 12 + i * 34;
          const mine = got ? num(got[i]) : NaN;
          const good = close(mine, wanted[i]);
          return <g key={i}>
            <text className="r8b-name" x="2" y={y + 9}>w{i}</text>
            <text x="2" y={y + 18}>base {say(weight)}</text>
            <path className="r8b-rail" d={'M26 ' + (y + 12) + 'H126'} />
            <path className="r8b-base" d={'M' + MID + ' ' + (y + 1) + 'v22'} />
            <Lesson from={at(0)} to={at(lam * one)} y={y + 5} tone="tone-cool" />
            <Lesson from={at(lam * one)} to={at(lam * (one + two))} y={y + 12} tone="tone-warm" />
            <circle className="r8b-goal" cx={at(wanted[i] - weight)} cy={y + 19} r="4" />
            {!Number.isNaN(mine) && <g className={good ? 'tone-good' : 'tone-bad'}>
              <path className="r8b-mine" d={'M' + at(mine - weight) + ' ' + (y + 16.5) + 'l2.5 2.5-2.5 2.5-2.5-2.5z'} />
            </g>}
            <text className="r8b-said" x={MID} y={y + 30} textAnchor="middle">
              want {say(wanted[i])}{!check ? '' : ', yours ' + (Number.isNaN(mine) ? '?' : say(mine))}
            </text>
          </g>;
        })}
      </svg>}
  </Stage>;
}

export const iron: Replay = {
  score: 'wills joined.',
  explain(index, cases, checks) {
    const [[base, left, right, lam], wanted] = read(cases[index]);
    const check = checks[index];
    if (wanted === null) {
      const sizes = 'Base has ' + weights(base.length) + ', left ' + left.length + ' and right ' + right.length + '.';
      return check.ok ? sizes + ' Your spell declined the merge.'
        : sizes + ' There is no weight for weight merge, so return None. Your spell sent ' + sent(check) + '.';
    }
    const problem = unusable(check, () => !!listed(check, base.length), 'a list of merged weights, ' + base.length + ' long');
    if (problem) return problem;
    const got = check.value as number[];
    if (check.ok) return 'Each weight is base plus ' + say(lam) + ' times both changes, which gives ' + row(wanted) + '.';
    const i = Math.max(0, wanted.findIndex((goal, j) => !close(goal, got[j])));
    return 'Weight ' + i + ' has base ' + say(base[i]) + ', and the copies changed it by ' + plus(left[i] - base[i]) + ' and '
      + plus(right[i] - base[i]) + '. With lam ' + say(lam) + ' the merge is ' + say(wanted[i]) + ', but yours is ' + say(got[i]) + '.';
  },
  View: Iron,
};
