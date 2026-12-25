import { Note, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import { brief, close, fmt, plural, sentList, written } from './shared';

/** Extra values of beta the spell is run at, from a slack leash to a tight one. */
const BETAS = [0.25, 0.5, 1, 2, 4, 16];

function read([args, wanted]: Fixture) {
  const [reference, reward, beta] = args as [number[], number[], number];
  return { reference, reward, beta, wanted: wanted as number[] };
}
/** The spell's answer as one number per act, or undefined. */
function shares(check: WorkshopCheck | undefined, acts: number) {
  const sent = sentList(check);
  return sent && sent.length === acts && sent.every(x => typeof x === 'number') ? sent as number[] : undefined;
}
const total = (values: number[]) => values.reduce((sum, x) => sum + x, 0);
const isHabit = (values: number[]) => values.every(x => x >= -1e-9) && Math.abs(total(values) - 1) <= 1e-6;
/** Expected reward minus beta times the KL divergence from the reference. */
function worth(habit: number[], reference: number[], reward: number[], beta: number) {
  return habit.reduce((sum, p, i) => p <= 1e-12 ? sum : sum + p * (reward[i] - beta * Math.log(p / reference[i])), 0);
}
const vec = (values: number[]) => '[' + values.map(fmt).join(', ') + ']';
const within = (x: number) => Math.max(0, Math.min(1, x));

/** Old, new and needed share of each act, then the same spell run at other betas. */
function Leash(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { reference, reward, beta, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const acts = reference.length;
  const mine = shares(check, acts);
  const sent = sentList(check);
  const wide = 114 / Math.max(acts, 3);
  const habit = mine && isHabit(mine) ? mine : undefined;
  const score = habit ? worth(habit, reference, reward, beta) : NaN;
  const label = 'Beta ' + fmt(beta) + '. ' + reference.map((old, i) => 'Act ' + (i + 1) + ' pays ' + fmt(reward[i]) + ': old share ' + fmt(old)
    + (mine ? ', your share ' + fmt(mine[i]) : '') + (check && !check.ok ? ', needed ' + fmt(wanted[i]) : '') + '.').join(' ')
    + (mine ? '' : check ? ' Your spell sent back no share for each act' + (sent ? ': ' + written(sent, wanted) : '') + '.' : ' No new shares yet.');
  const start = selected * BETAS.length;
  const columns = painted && [...BETAS.map((value, j) => {
    const answer = shares(painted[start + j], acts);
    return { name: fmt(value), values: answer && isHabit(answer) ? answer : undefined };
  }), { name: 'old', values: reference }];
  return <div className="replay">
    <figure>
      <svg className="r6a-habits" viewBox="0 0 130 86" role="img" aria-label={label}>
        <rect className="r6a-night" x=".5" y=".5" width="129" height="85" rx="4" />
        {reference.map((old, i) => {
          const mid = 65 + (i - (acts - 1) / 2) * wide;
          const bar = Math.min(wide - 6, 20);
          return <g key={i}>
            <rect className="r6a-old" x={mid - bar / 2} y={66 - 50 * old} width={bar} height={50 * old} />
            {mine && <rect className={'r6a-new r6a-act' + i % 4} x={mid - bar / 4} y={66 - 50 * within(mine[i])} width={bar / 2} height={50 * within(mine[i])} />}
            {check && <path className="r6a-target" d={'M' + (mid - bar / 2 - 2) + ' ' + (66 - 50 * wanted[i]) + 'h' + (bar + 4)} />}
            <text className="r6a-share" x={mid} y="11">{mine ? fmt(mine[i]) : check ? '?' : fmt(old)}</text>
            <text x={mid} y="74">act {i + 1}</text>
            <text className="r6a-king" x={mid} y="81">pays {fmt(reward[i])}</text>
          </g>;
        })}
        <path className="r6a-ground" d="M5 66H125" />
      </svg>
      {columns && <svg className="r6a-betas" viewBox="0 0 130 68" role="img" aria-label={'The same spell at other values of beta. '
        + columns.slice(0, -1).map(column => 'Beta ' + column.name + ': ' + (column.values ? vec(column.values) : 'no valid shares') + '.').join(' ')
        + ' Old habits: ' + vec(reference) + '.'}>
        <text className="r6a-title" x="65" y="8">your spell at other betas</text>
        {columns.map((column, j) => {
          const x = 6 + j * 17 + (column.name === 'old' ? 4 : 0);
          let base = 58;
          return <g key={j}>
            {column.values ? column.values.map((share, i) => {
              const tall = 44 * within(share);
              base -= tall;
              return <rect key={i} className={'r6a-new r6a-act' + i % 4} x={x} y={base} width="13" height={tall} />;
            }) : <><rect className="r6a-old" x={x} y="14" width="13" height="44" /><text x={x + 6.500} y="38">?</text></>}
            <text x={x + 6.500} y="65">{column.name}</text>
          </g>;
        })}
      </svg>}
      {mine && <Note>Reward minus beta × drift: yours {habit ? Number.isFinite(score) ? fmt(score) : '−∞' : 'cannot be scored'},
        best {fmt(worth(wanted, reference, reward, beta))}.</Note>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Orders" detail={([args]) => <small>
        old {vec(args[0] as number[])}<br />pays {vec(args[1] as number[])}<br />beta {fmt(args[2] as number)}
      </small>} verdict={(fixture, result) => {
        if (!result) return 'Needs new habits';
        if (result.ok) return 'Balanced';
        const answer = shares(result, read(fixture).reference.length);
        return !answer ? 'No habits' : isHabit(answer) ? 'Off balance' : 'Not shares';
      }} />
      {props.select && <p className="replay-key">Outlines are the old habits, solid bars are yours and pale lines the needed ones.
        {painted && ' Below, each column stacks your shares at one beta. A high beta should look like the old column.'}</p>}
    </div>
  </div>;
}

export const reward: Replay = {
  score: 'orders are balanced.',
  samples: cases => cases.flatMap(([inputs]) => BETAS.map(beta => [inputs[0], inputs[1], beta])),
  explain(index, cases, checks) {
    const check = checks[index];
    const { reference, reward: pays, beta, wanted } = read(cases[index]);
    const problem = unusable(check, () => !!sentList(check), 'a list with one share for each act');
    if (problem) return problem;
    const acts = reference.length;
    const even = pays.every(pay => pay === pays[0]);
    const best = pays.indexOf(Math.max(...pays));
    if (check.ok) {
      if (reference[best] === 0) {
        return 'He never did the act paying ' + fmt(pays[best]) + ', so it stays at 0 at any beta, and the habits settle at ' + vec(wanted) + '.';
      }
      return acts === 1 ? 'With one act there is nothing to shift: its share stays 1.'
        : even ? 'Every act pays ' + fmt(pays[0]) + ', so there is no reason to drift and the old habits stay ' + vec(reference) + '.'
          : 'At beta ' + fmt(beta) + ', the act paying ' + fmt(pays[best]) + ' goes from a share of ' + fmt(reference[best]) + ' to ' + fmt(wanted[best]) + '.';
    }
    const sent = sentList(check)!;
    const mine = shares(check, acts);
    const truth = even ? 'Every act pays the same, so the old habits ' + vec(reference) + ' should not move.'
      : 'At beta ' + fmt(beta) + ' the best habits are ' + vec(wanted) + '.';
    if (!mine) {
      const odd = sent.length === acts ? sent.findIndex(x => typeof x !== 'number') : -1;
      return truth + (odd >= 0 ? ' Yours has ' + brief(sent[odd]) + ' for act ' + (odd + 1) + ', which is not a usable share.'
        : ' Yours should be ' + plural(acts, 'number') + ', but it is ' + (sent.length ? written(sent, wanted) : 'an empty list') + '.');
    }
    if (!isHabit(mine)) {
      return truth + (mine.some(x => x < 0) ? ' Yours holds a negative share.' : ' Yours add to ' + brief(total(mine)) + ', not 1.');
    }
    const never = reference.findIndex((old, i) => old === 0 && mine[i] > 1e-12);
    if (never >= 0) {
      return truth + ' Yours gives ' + fmt(mine[never]) + ' to act ' + (never + 1)
        + ', which he never did, so its drift from the old habits is unbounded.';
    }
    if (mine.every((x, i) => Math.abs(x - wanted[i]) <= .005)) {
      return truth + ' Yours, ' + written(mine, wanted) + ', is close but not exact. Use exp as the rule says, and do not round.';
    }
    const scores = [worth(mine, reference, pays, beta), worth(wanted, reference, pays, beta)];
    return truth + ' Yours, ' + written(mine, wanted) + ', scores '
      + (close(scores[0], scores[1]) || fmt(scores[0]) === fmt(scores[1]) ? 'less than the best on' : fmt(scores[0]) + ' against ' + fmt(scores[1]) + ' on')
      + ' reward minus beta × drift.';
  },
  showcase: 2,
  View: Leash,
};
