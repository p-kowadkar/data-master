import { answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, joined, plural } from './shared';

type Trial = [number, number, number[]];
function read([args, wanted]: Fixture) {
  const [trials, limit, goal] = args as [Trial[], number, number];
  return { trials, limit, goal, wanted: wanted as number };
}
const sorted = (waits: number[]) => [...waits].sort((a, b) => a - b);
const p90 = (waits: number[]) => sorted(waits)[Math.ceil(.9 * waits.length) - 1];
const mean = (waits: number[]) => waits.reduce((total, wait) => total + wait, 0) / waits.length;

/** One strip for each trial: a dot for each wait, against the limit. */
function Strips(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { trials, limit, goal, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const chosen = num(answer(check));
  const top = Math.max(limit, ...trials.flatMap(trial => trial[2])) * 1.04;
  const x = (wait: number) => 8 + 114 * Math.max(0, Math.min(1, wait / top));
  const height = 14 + Math.max(1, trials.length) * 29;
  const label = plural(trials.length, 'trial') + '. The wait limit is ' + say(limit) + ' and the goal is ' + say(goal) + ' replies a minute.'
    + trials.map(([size, rate, waits]) => ' Batch ' + size + ' serves ' + rate + ' a minute with waits ' + joined(sorted(waits).map(String))
      + (check ? '; its average is ' + say(mean(waits)) + ' and its p90 is ' + say(p90(waits)) : '') + '.').join('')
    + (!check ? '' : Number.isNaN(chosen) ? ' Your spell chose no number.' : ' You chose ' + say(chosen) + '.')
    + (check && !check.ok ? ' The answer is ' + say(wanted) + '.' : '');
  return <Stage {...props} label="Rushes"
    keys={<>Dots are waits, the dashed line is the limit. After a cast, a ring marks the p90 wait, a diamond the average, and a gold frame your batch.</>}
    detail={([args]) => <>limit {say(Number(args[1]))}<br />goal {say(Number(args[2]))} a minute</>}
    verdict={(fixture, result) => {
      const size = read(fixture).wanted;
      const need = size ? 'batch ' + size : '0: none';
      if (!result) return 'Needs ' + need;
      if (result.ok) return need;
      return result.error || result.value === undefined ? 'No answer' : 'Sent ' + show(result.value, 12);
    }}>
    <svg className="r7b-strips" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r7b-night" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      <text className="r7b-head" x="4" y="8">goal {say(goal)} a minute</text>
      <text className="r7b-head r7b-end" x="126" y="8">limit {say(limit)}</text>
      {trials.map(([size, rate, waits], i) => {
        const y = 12 + i * 29;
        const line = y + 20;
        const spots = [...new Set(sorted(waits))];
        return <g key={i}>
          {check && Math.abs(size - chosen) < 1e-6 && <rect className="r7b-chosen" x="2.5" y={y} width="125" height="27" rx="3" />}
          <text className="r7b-name" x="6" y={y + 7}>batch {size}</text>
          <text className={'r7b-name r7b-end' + (check && rate < goal ? ' r7b-short' : '')} x="124" y={y + 7}>{rate} a minute</text>
          <path className="r7b-axis" d={'M8 ' + line + 'H122'} />
          {spots.map(wait => {
            const copies = waits.filter(value => value === wait).length;
            return <g key={wait}>
              <circle className={'r7b-dot' + (wait > limit ? ' r7b-late' : '')} cx={x(wait)} cy={line} r="2.2" />
              {copies > 1 && <text className="r7b-copies" x={x(wait)} y={line - 5.6}>×{copies}</text>}
            </g>;
          })}
          {check && <circle className={'r7b-ring' + (p90(waits) > limit ? ' r7b-late' : '')} cx={x(p90(waits))} cy={line} r="4" />}
          {/* Drawn strip by strip, below the counts, so it never runs through a label, and over a dot that sits on it. */}
          <path className="r7b-limit" d={'M' + x(limit) + ' ' + (line - 5) + 'v11.5'} />
          {check && <path className="r7b-average" d="M0-2.6 2.6 0 0 2.6-2.6 0z" transform={'translate(' + x(mean(waits)) + ' ' + (line + 4) + ')'} />}
        </g>;
      })}
      {!trials.length && <text className="r7b-head r7b-mid" x="65" y="30">no trials were run</text>}
    </svg>
  </Stage>;
}

export const rush: Replay = {
  score: 'rushes are served right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { trials, limit, goal, wanted } = read(cases[index]);
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a batch size, or 0');
    if (problem) return problem;
    const value = num(check.value);
    const best = trials.find(([size]) => size === wanted);
    const passes = best ? 'Batch ' + best[0] + ' passes, with a p90 wait of ' + say(p90(best[2])) + ' and ' + best[1] + ' replies a minute' : '';
    if (check.ok) return best ? passes + '. No passing batch serves more.' : 'No trial meets both targets, so 0 is the honest answer.';
    if (value === 0) {
      const slowest = best ? Math.max(...best[2]) : 0;
      return passes + (slowest > limit ? ', even though its slowest wait is ' + say(slowest) : '') + '. Yours says that none does.';
    }
    const picked = trials.find(([size]) => size === value);
    if (!picked) return 'No trial has a batch size of ' + say(value) + '. Return one of the batch sizes, or 0.';
    const [size, rate, waits] = picked;
    if (p90(waits) > limit) {
      return 'Batch ' + size + ' has a p90 wait of ' + say(p90(waits)) + ', past the limit of ' + say(limit)
        + (mean(waits) <= limit ? ', though its average of ' + say(mean(waits)) + ' looks fine.' : '.');
    }
    if (rate < goal) return 'Batch ' + size + ' serves ' + rate + ' a minute, short of the goal of ' + say(goal) + '.';
    return best ? passes + '. Yours picked batch ' + size + ', at only ' + rate + '.' : 'No trial meets both targets, so the answer is 0.';
  },
  View: Strips,
};
