import { Bars, Frame, answer, list, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

const read = (fixture: Fixture) => {
  const [weights, grads, sizes, rate, lam] = fixture[0] as [number[], number[], number[], number, number];
  const [l2, decay] = fixture[1] as [number[], number[]];
  return { weights, grads, sizes, rate, lam, l2, decay };
};
const lists = (value: unknown): value is [unknown[], unknown[]] => Array.isArray(value) && value.length === 2 && value.every(Array.isArray);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7;
const same = (sent: unknown[], wanted: number[]) => sent.length === wanted.length && wanted.every((value, i) => near(num(sent[i]), value));
const series = (values: number[]) => '[' + values.map(say).join(', ') + ']';

/** Every weight before the step, then where each way of regularizing leaves it. */
function Shears(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { weights, grads, sizes, l2, decay } = read(cases[selected]);
  const check = checks?.[selected];
  const got = answer(check);
  const sent = lists(got) ? got : undefined;
  const top = Math.max(1, ...[...weights, ...l2, ...decay].map(Math.abs));
  const row = (name: string, value: unknown, goal: number) => ({
    name, goal, value: num(value), tone: near(num(value), goal) ? 'good' as const : 'bad' as const,
  });

  return <Frame {...props} label="Hedges"
    detail={([args]) => <>sizes {series(args[2] as number[])}<br />rate {say(args[3] as number)}, lam {say(args[4] as number)}</>}
    keys="The pale mark is where a bar should end. Teal bars end there, striped ones do not.">
    {weights.map((weight, i) => <div key={i}>
      <p className="ml-bush-name">weight {i}: gradient {say(grads[i])}, size {say(sizes[i])}</p>
      <Bars max={top} label={'Weight ' + i + ' before the step, with the L2 penalty and with weight decay'} rows={[
        { name: 'before', value: weight, tone: 'plain' },
        row('L2', sent?.[0][i], l2[i]),
        row('decay', sent?.[1][i], decay[i]),
      ]} />
    </div>)}
  </Frame>;
}

export const trim: Replay = {
  score: 'hedges trimmed right.',
  explain(index, cases, checks) {
    const { weights, grads, sizes, rate, lam, l2, decay } = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, lists, '[l2, decay], two lists of new weights');
    if (problem) return problem;
    const [mine, theirs] = check.value as [unknown[], unknown[]];
    const share = say(rate * lam);
    if (check.ok) return 'With l2 the pull is divided by each weight’s entry in sizes. With decay every weight first gives up the same share, ' + share + '.';
    if (mine.length !== weights.length || theirs.length !== weights.length) {
      return 'Each list needs one new weight for every weight, ' + weights.length + ' of them. Yours hold ' + mine.length + ' and ' + theirs.length + '.';
    }
    if (same(mine, decay) && same(theirs, l2)) return 'The lists are the wrong way round. Return [l2, decay].';
    const alike = mine.every((value, i) => near(num(value), num(theirs[i])));
    const i = l2.findIndex((value, k) => !near(num(mine[k]), value));
    const k = decay.findIndex((value, j) => !near(num(theirs[j]), value));
    if (alike && !same(l2, decay)) {
      return 'Your two lists are the same. Adam divides the l2 pull by the weight’s entry in sizes, but nothing divides the decay.';
    }
    if (i >= 0) return 'With L2, weight ' + i + ' should end at ' + say(l2[i]) + ', not ' + say(num(mine[i]))
      + '. Gradient plus pull is ' + say(grads[i] + lam * weights[i]) + ', and Adam divides all of it by ' + say(sizes[i]) + '.';
    if (k < 0) return 'Your weights are close, and differ in the far decimals.';
    if (near(num(theirs[k]), (weights[k] - rate * grads[k] / sizes[k]) * (1 - rate * lam))) {
      return 'With decay, shrink the old weight first and then take the step. Yours shrinks the step too.';
    }
    return 'With decay, weight ' + k + ' should end at ' + say(decay[k]) + ', not ' + say(num(theirs[k]))
      + '. It gives up the share ' + share + ' of itself, and only the gradient is divided by ' + say(sizes[k]) + '.';
  },
  View: Shears,
};
