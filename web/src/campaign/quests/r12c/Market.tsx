import { Tokens, answer, show, tone, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

type Report = [string, string, string];
type Tally = Record<string, number>;

const read = ([[runs], wanted]: Fixture) => ({ runs: runs as Report[][], wanted: wanted as Tally });

/** The claims of one run, each with its witnesses and the agents repeating them. */
function market(run: Report[]) {
  return [...new Set(run.map(report => report[2]))].map(claim => {
    const told = run.filter(report => report[2] === claim);
    return {
      claim,
      reports: told.length,
      eyes: [...new Set(told.map(report => report[1]))]
        .map(eye => ({ eye, agents: told.filter(report => report[1] === eye).map(report => report[0]) })),
    };
  });
}
/** A run's verdict when each claim is weighed by the distinct people in one column of its reports. */
function settle(run: Report[], column: 0 | 1) {
  const claims = [...new Set(run.map(report => report[2]))];
  const size = claims.map(claim => new Set(run.filter(report => report[2] === claim).map(report => report[column])).size);
  const top = claims.filter((_, i) => size[i] === Math.max(...size));
  return top.length === 1 ? top[0] : 'unsure';
}
const count = (verdicts: string[]) => verdicts.reduce<Tally>((tally, verdict) => ({ ...tally, [verdict]: (tally[verdict] ?? 0) + 1 }), {});
const same = (a: Tally, b: Tally) => Object.keys(a).length === Object.keys(b).length
  && Object.keys(a).every(key => a[key] === b[key]);
const isTally = (value: unknown): value is Tally => typeof value === 'object' && value !== null && !Array.isArray(value)
  && Object.values(value).every(item => typeof item === 'number');
const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
const written = (tally: Tally) => Object.entries(tally).map(([verdict, times]) => clip(verdict, 12) + ' ×' + times).join(', ') || 'nothing';
export const listed = (words: string[]) => words.length < 2 ? words.join('')
  : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

const SLIPS: [(runs: Report[][]) => Tally, string][] = [
  [runs => ({ [settle(runs.flat(), 0)]: runs.length }), ' That matches pouring every run into one pot and counting who talks.'],
  [runs => ({ [settle(runs.flat(), 1)]: runs.length }), ' That matches pouring every run into one pot. Each run is its own experiment.'],
  [runs => count(runs.map(run => settle(run, 0))), ' That matches counting who talks, not who saw.'],
  [runs => count(runs.map((_, i) => settle(runs.slice(0, i + 1).flat(), 1))),
    ' That matches witnesses carrying over from one run into the next.'],
  [runs => count(runs.map(run => settle(run, 1)).filter(verdict => verdict !== 'unsure')),
    ' That matches dropping the runs that end unsure. A tie is a result too.'],
];
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => cases.every((fixture, k) => {
  const value = checks[k]?.value;
  return !isTally(value) || same(value, rule(read(fixture).runs));
}))?.[1] ?? '';

/** One run drawn from its top edge. Returns the drawing and how tall it came out. */
function band(run: Report[], index: number, truth: string) {
  const claims = market(run);
  const width = 132 / claims.length;
  const tallest = Math.max(1, ...claims.flatMap(stall => stall.eyes.map(eye => eye.agents.length)));
  const base = 21 + tallest * 6.6;
  const height = base + 22;
  return {
    height: height + 3,
    drawing: <>
      <rect className="r12c-stall" x="1" y="0" width="130" height={height} rx="3" />
      <text className="r12c-run" x="4" y="8">run {index + 1}</text>
      {truth && <text className="r12c-truth" x="128" y="8">saw: {clip(truth, 14)}</text>}
      {claims.map((stall, i) => {
        const middle = (i + .5) * width;
        const gap = Math.min(13, (width - 6) / stall.eyes.length);
        return <g key={stall.claim}>
          <text className="r12c-claim" x={middle} y="16">{clip(stall.claim, 10)}</text>
          {stall.eyes.map((source, j) => {
            const x = middle + (j - (stall.eyes.length - 1) / 2) * gap;
            const place = (k: number) => base - 8 - k * 6.6;
            return <g key={source.eye}>
              <path className="r12c-thread" d={'M' + x + ' ' + base + 'V' + place(source.agents.length - 1)} />
              {source.agents.map((agent, k) => <circle key={k} className={agent === source.eye ? 'r12c-own' : 'r12c-echo'}
                cx={x} cy={place(k)} r="2.6" />)}
              <path className="r12c-eye" d={'M' + x + ' ' + (base - 3.5) + 'l3.5 3.5-3.5 3.5-3.5-3.5z'} />
              <text x={x} y={base + 9.5}>{source.eye}</text>
            </g>;
          })}
          <text className="r12c-count" x={middle} y={base + 18}>{stall.reports} said · {stall.eyes.length} saw</text>
        </g>;
      })}
    </>,
  };
}

function Stalls(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { runs, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const mine = isTally(value) ? value : undefined;
  const bands = runs.map((run, i) => band(run, i, check ? settle(run, 1) : ''));
  const tops = bands.map((_, i) => bands.slice(0, i).reduce((sum, item) => sum + item.height, 0));
  const label = 'The market over ' + runs.length + ' runs. ' + runs.map((run, i) => 'Run ' + (i + 1) + ': '
    + market(run).map(stall => stall.claim + ', ' + stall.reports + ' said, seen by '
      + stall.eyes.map(eye => eye.eye).join(' and ')).join('; ') + '.').join(' ');
  const items: Chip[] = !mine ? [] : Object.entries(mine).map(([verdict, times]) => ({
    text: clip(verdict, 12), sub: '×' + times, tone: wanted[verdict] === times ? 'good' : 'bad',
  }));
  const said = !check ? 'Not cast yet.' : 'By witnesses: ' + written(wanted) + '. Your spell: '
    + (mine ? written(mine) : 'no tally') + '.';

  return <div className="replay">
    <figure>
      <svg className="r12c-market" viewBox={'0 0 132 ' + bands.reduce((sum, item) => sum + item.height, 0)} role="img" aria-label={label}>
        {bands.map((item, i) => <g key={i} transform={'translate(0 ' + tops[i] + ')'}>{item.drawing}</g>)}
      </svg>
      <Tokens label={said} rows={[{
        name: 'your tally', items,
        empty: !check ? 'cast to count the runs' : mine ? 'no verdicts' : check.value === undefined ? 'no answer' : clip(show(check.value), 18),
      }]} />
      {check && <p className={'replay-key tone-' + tone(check)}>Due: {written(wanted)}</p>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Market seeds"
        detail={fixture => <small>{read(fixture).runs.length === 1 ? '1 run' : read(fixture).runs.length + ' runs'}<br />
          {read(fixture).runs.flat().length} reports</small>}
        verdict={(fixture, result) => !result ? 'Needs ' + written(read(fixture).wanted)
          : result.ok ? written(read(fixture).wanted)
            : result.error || result.value === undefined ? 'No answer'
              : 'Sent ' + (isTally(result.value) ? written(result.value) : clip(show(result.value), 18))} />
      {props.select && <p className="replay-key">Each dot is one report, stacked over the witness it came from. A solid dot is a witness speaking for themselves.</p>}
    </div>
  </div>;
}

export const echoes: Replay = {
  score: 'sets of seeds are read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isTally, 'a dictionary that counts the runs for each verdict');
    if (problem) return problem;
    const { runs, wanted } = read(cases[index]);
    const verdicts = runs.map(run => settle(run, 1));
    const truth = runs.length === 1 ? 'Counting witnesses, the one run ends ' + verdicts[0] + '.'
      : verdicts.every(verdict => verdict === verdicts[0]) ? 'Counting witnesses run by run, every run ends ' + verdicts[0] + '.'
        : 'Counting witnesses run by run, the verdicts are ' + listed(verdicts) + '.';
    if (check.ok) {
      return truth + (Object.keys(wanted).length > 1 ? ' The verdict moves between seeds, so no single run would have told you.' : '');
    }
    const mine = check.value as Tally;
    const total = Object.values(mine).reduce((sum, times) => sum + times, 0);
    return truth + ' Your spell counted ' + written(mine) + '.'
      + (slip(cases, checks) || (total !== runs.length ? ' Those counts add up to ' + total + ', for ' + runs.length
        + (runs.length === 1 ? ' run.' : ' runs.') : ''));
  },
  View: Stalls,
};
