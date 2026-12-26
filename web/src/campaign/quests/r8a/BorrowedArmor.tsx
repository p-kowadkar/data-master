import { Matrix, list, num, unusable } from '../../kit';
import type { Cell, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Scene, blank, close, count, drawn, fmtAll, seen } from './shared';

type Adapter = [number[], number[]];
type Test = [number[], number[]];
const reply = (weights: number[][], x: number[]) => weights.map(row => row.reduce((sum, w, j) => sum + w * x[j], 0));
const worn = (base: number[][], [b, a]: Adapter) => base.map((row, i) => row.map((w, j) => w + b[i] * a[j]));
const same = (got: unknown, want: number[]) =>
  list(got).length === want.length && want.every((value, i) => close(num(list(got)[i]), value));

function read([args, wanted]: Fixture) {
  const [base, adapters, tests] = args as [number[][], Adapter[], Test[]];
  const [fit, bare] = wanted as [number, number[][]];
  return { base, adapters, tests, fit, bare };
}
/** The pick and the bare replies the spell sent. */
function sentPair(check?: WorkshopCheck) {
  const pair = list(drawn(check));
  return pair.length === 2 ? { pick: num(pair[0]), bare: list(pair[1]) } : { pick: NaN, bare: [] as unknown[] };
}

/** Every adapter tried on every test, and what the base says once the armor is off. */
function Gate(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { base, adapters, tests, fit, bare } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentPair(check);
  const heard = adapters.map(adapter => tests.map(([x]) => reply(worn(base, adapter), x)));
  const names = adapters.map((_, k) => 'adapter ' + k + (sent.pick === k ? ' ◂' : ''));
  const cols = tests.map(([x]) => 'x ' + x.join(' '));
  const wanted: Cell[] = tests.map(([, want]) => ({ text: fmtAll(want), tone: 'warm', shade: .4 }));
  const tried: Cell[][] = heard.map((row, k) => row.map((got, t) => !check
    ? { text: '?', tone: 'dim', shade: .2 }
    : { text: fmtAll(got), tone: same(got, tests[t][1]) ? 'good' : 'dim', shade: .5, mark: sent.pick === k }));
  const mine: Cell[] = tests.map((_, t) => !check ? { text: '·', tone: 'dim', shade: .2 }
    : { text: sent.bare[t] === undefined ? '?' : fmtAll(list(sent.bare[t]).map(num)), tone: same(sent.bare[t], bare[t]) ? 'good' : 'bad', shade: .55 });
  const said = (values: number[][]) => values.map((value, t) => 'test ' + (t + 1) + ' ' + fmtAll(value)).join('; ');

  return <Scene {...props} label="Fittings"
    keys={check ? 'Teal is a reply that matches the dialect. The ringed row is the adapter you picked.' : 'The top row is what the dialect expects.'}
    detail={fixture => { const item = read(fixture); return <>{count(item.adapters.length, 'adapter')}<br />{count(item.tests.length, 'test')}</>; }}
    verdict={(fixture, result) => {
      const none = blank(result);
      if (none) return none;
      const item = read(fixture);
      if (result.ok) return item.fit < 0 ? 'None fits' : 'Adapter ' + item.fit;
      const got = sentPair(result);
      return Number.isNaN(got.pick) ? 'Wrong shape' : got.pick !== item.fit ? 'Picked ' + got.pick : 'Base changed';
    }}>
    <Matrix label={'The dialect tests. ' + tests.map(([x, want]) => 'For ' + x.join(' ') + ' it expects ' + fmtAll(want)).join('; ') + '. '
      + (check ? heard.map((row, k) => 'Adapter ' + k + ' says ' + said(row) + '.').join(' ') : count(adapters.length, 'adapter') + ' waiting.')}
      rows={['expected', ...names]} cols={cols} cells={[wanted, ...tried]} />
    <Matrix label={'With no armor on. ' + (check ? 'The base says ' + said(bare) + '. Yours: ' + seen(sent.bare, 80) + '.' : 'Nothing is cast yet.')}
      rows={['your bare']} cols={cols} cells={[mine]} />
  </Scene>;
}

export const armor: Replay = {
  score: 'fittings judged right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'a pair: [k, bare]');
    if (problem) return problem;
    const { base, adapters, tests, fit, bare } = read(cases[index]);
    const told = fit < 0 ? 'No adapter passes every test, so the pick is -1.' : 'Adapter ' + fit + ' is the first to pass every test.';
    if (check.ok) return told + ' And with the armor off, the base answers just as it did before any fitting.';
    const sent = sentPair(check);
    if (sent.bare.length !== tests.length) return told + ' Yours sends ' + count(sent.bare.length, 'bare reply', 'bare replies') + '. Return one for every test.';
    const t = bare.findIndex((want, i) => !same(sent.bare[i], want));
    if (t >= 0) {
      return 'With no armor on, ' + tests[t][0].join(' ') + ' should get ' + fmtAll(bare[t]) + '. Yours gets ' + seen(sent.bare[t], 30)
        + '. The base must not change: copy every row with [row.copy() for row in base].';
    }
    if (Number.isNaN(sent.pick)) return told + ' Yours sent ' + seen(check.value, 40) + '. The first entry is the adapter’s number.';
    if (sent.pick === fit) return told + ' Yours matches the pick. Return the replies as plain lists of numbers.';
    if (sent.pick < 0) return told + ' Yours says none does.';
    if (!adapters[sent.pick]) return told + ' Yours picks ' + seen(sent.pick) + ', which is not an adapter here.';
    const got = tests.map(([x]) => reply(worn(base, adapters[sent.pick]), x));
    const miss = tests.findIndex(([, want], i) => !same(got[i], want));
    if (miss >= 0) {
      return told + ' Yours picks ' + sent.pick + ', but on ' + tests[miss][0].join(' ') + ' it says ' + fmtAll(got[miss]) + ', not '
        + fmtAll(tests[miss][1]) + '. One right reply is not a passed test.';
    }
    return told + ' Yours picks ' + sent.pick + ', which also passes, but an earlier one comes first.';
  },
  View: Gate,
};
