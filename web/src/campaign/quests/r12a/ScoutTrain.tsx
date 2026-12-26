import { Frame, Matrix, Tokens, answer, list, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { brief } from './numbers';

type Run = [string, string, number[]];
const read = ([[logs, cost, maps, fixed], wanted]: Fixture) => ({
  logs: logs as Run[], cost: Number(cost), maps: maps as string[], fixed: String(fixed), wanted: wanted as string[],
});
const unique = (values: string[]) => values.filter((value, i) => values.indexOf(value) === i);
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const worth = (pay: number[], cost: number) => total(pay) - cost * pay.length;
const scores = (logs: Run[], kind: string, tool: string, value: (pay: number[]) => number) =>
  logs.filter(run => (!kind || run[0] === kind) && run[1] === tool).map(run => value(run[2]));
const mean = (values: number[]) => total(values) / values.length;

/** The tool a rule would pick for one new map. */
const pick = (logs: Run[], kind: string, fixed: string, value: (pay: number[]) => number, merge = mean) => {
  let best = fixed;
  let top = -Infinity;
  for (const tool of unique(logs.map(run => run[1]))) {
    const got = scores(logs, kind, tool, value);
    if (got.length && merge(got) > top) [best, top] = [tool, merge(got)];
  }
  return best;
};
/** The tool with the most finishes per call on one kind, which never looks at the charge. */
const perCall = (logs: Run[], kind: string, fixed: string) => {
  const rate = (tool: string) => total(scores(logs, kind, tool, total)) / total(scores(logs, kind, tool, pay => pay.length));
  const tried = unique(logs.filter(run => run[0] === kind).map(run => run[1]));
  return tried.reduce((best, tool) => best && rate(best) >= rate(tool) ? best : tool, '') || fixed;
};
type Rule = (logs: Run[], cost: number, kind: string, fixed: string) => string;
const SLIPS: [Rule, string][] = [
  [(_, __, ___, fixed) => fixed, ' That matches keeping the fixed tool on every map.'],
  [(logs, cost, kind, fixed) => pick(logs, logs.some(run => run[0] === kind) ? '' : kind, fixed, pay => worth(pay, cost)),
    ' That matches ranking tools over all the kinds mixed together.'],
  [(logs, _, kind, fixed) => pick(logs, kind, fixed, total),
    ' That matches comparing finishes with no charge for calls.'],
  [(logs, cost, kind, fixed) => pick(logs, kind, fixed, pay => worth(pay, cost), total),
    ' That matches adding the runs up instead of averaging them.'],
  [(logs, _, kind, fixed) => perCall(logs, kind, fixed), ' That matches finishes per call, which never uses the charge.'],
];
const picked = (value: unknown, maps: string[]) => Array.isArray(value) && value.length === maps.length
  && value.every(item => typeof item === 'string');
const slip = (cases: Fixture[], checks: WorkshopCheck[]) => SLIPS.find(([rule]) => cases.every((fixture, k) => {
  const { logs, cost, maps, fixed } = read(fixture);
  const value = checks[k]?.value;
  return !picked(value, maps) || maps.every((kind, i) => list(value)[i] === rule(logs, cost, kind, fixed));
}))?.[1] ?? '';

function Field(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { logs, cost, maps, fixed, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = list(answer(check));
  const kinds = unique(logs.map(run => run[0]));
  const tools = unique(logs.map(run => run[1]));
  const average = (kind: string, tool: string) => mean(scores(logs, kind, tool, pay => worth(pay, cost)));
  const pay = (run: Run) => run[2].join(' ');
  const practice = 'Practice runs. ' + logs.map(run => run[1] + ' on ' + run[0] + ', paid ' + pay(run) + '.').join(' ');
  const fresh = 'Unseen maps: ' + maps.join(', ') + '. The fixed tool is ' + fixed + '.'
    + (check ? ' Your picks: ' + maps.map((_, i) => String(sent[i] ?? 'none')).join(', ')
      + '. Due: ' + wanted.join(', ') + '.' : '');

  return <Frame {...props} label="Practice maps"
    keys="Each chip is one run: the tool, then what every call brought back. Each call costs the charge."
    detail={fixture => {
      const item = read(fixture);
      return <>{item.logs.length} runs · charge {brief(item.cost)}<br />new: {item.maps.join(' ')}</>;
    }}>
    <Tokens label={practice} rows={kinds.map(kind => ({
      name: kind,
      items: logs.filter(run => run[0] === kind).map(run => ({ text: run[1], sub: pay(run), tone: 'plain' as const })),
    }))} />
    <p className="replay-key">charge {brief(cost)} a call · fixed tool: {fixed}</p>
    {check && <Matrix corner="worth" rows={kinds} cols={tools}
      label={'Average worth of a run. ' + kinds.map(kind => kind + ': ' + tools.filter(tool => !Number.isNaN(average(kind, tool)))
        .map(tool => tool + ' ' + brief(average(kind, tool))).join(', ') + '.').join(' ')}
      cells={kinds.map(kind => {
        const best = pick(logs, kind, fixed, item => worth(item, cost));
        return tools.map(tool => {
          const value = average(kind, tool);
          return Number.isNaN(value) ? { text: '–', tone: 'dim' as const }
            : { text: brief(value), tone: tool === best ? 'warm' as const : 'cool' as const, mark: tool === best, shade: tool === best ? 1 : .3 };
        });
      })} />}
    <Tokens label={fresh} rows={[{
      name: 'new maps',
      items: maps.map((kind, i) => ({
        text: check ? String(sent[i] ?? 'none').slice(0, 10) : '?',
        sub: kind,
        tone: !check ? 'dim' as const : sent[i] === wanted[i] ? 'good' as const : 'bad' as const,
      })),
    }]} />
  </Frame>;
}

export const scoutTrain: Replay = {
  score: 'sets of new maps are played well.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { logs, cost, maps, fixed, wanted } = read(cases[index]);
    const problem = unusable(check, value => picked(value, maps), 'a list with one tool name for each new map');
    if (problem) return problem;
    const sent = list(check.value);
    const wrong = maps.findIndex((_, i) => sent[i] !== wanted[i]);
    const seen = (kind: string) => logs.some(run => run[0] === kind);
    const i = wrong >= 0 ? wrong : Math.max(0, maps.findIndex(seen));
    const kind = maps[i];
    const ranking = unique(logs.filter(run => run[0] === kind).map(run => run[1]))
      .map(tool => tool + ' ' + brief(mean(scores(logs, kind, tool, pay => worth(pay, cost))))).join(', ');
    const story = seen(kind)
      ? 'A run on ' + kind + ' maps is worth on average: ' + ranking + '. So the new ' + kind + ' map gets ' + wanted[i] + '.'
      : 'No run was on a ' + kind + ' map, so that one keeps the fixed tool, ' + fixed + '.';
    if (check.ok) return story;
    return story + ' Your spell chose ' + String(sent[i]) + '.' + slip(cases, checks);
  },
  View: Field,
};
