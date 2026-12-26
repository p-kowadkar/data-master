import { Bars, Chart, Frame, Note, Tokens, list, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { close, isNumber } from './shared';

type Words = string[];
type Wanted = [number, number, string];
function read([args, wanted]: Fixture) {
  const [scribes, targets] = args as [Words[][], Words[]];
  return { scribes, targets, wanted: wanted as Wanted };
}
const written = (words: Words) => words.join(' ');
/** How many words of one answer match the riddle, place by place. */
const hits = (answer: Words, target: Words) => target.filter((word, i) => answer[i] === word).length;
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
/** The biggest step up from one scribe to the next, or 0 when a score never climbs. */
const rise = (scores: number[]) => Math.max(0, ...scores.slice(1).map((score, i) => score - scores[i]));
/** Python's round for a share: an exact half goes to the even number, so 0.5 becomes 0. */
const round = (share: number) => share === .5 ? 0 : Math.round(share);
/** Each scribe's scores, the right way and the tempting wrong ways. */
function scores([args]: Fixture) {
  const [scribes, targets] = args as [Words[][], Words[]];
  const words = total(targets.map(target => target.length));
  const by = (score: (answers: Words[]) => number) => scribes.map(score);
  const partial = by(answers => total(targets.map((target, k) => hits(answers[k], target))) / words);
  return {
    partial,
    snapped: partial.map(round),
    exact: by(answers => targets.filter((target, k) => hits(answers[k], target) === target.length).length / targets.length),
    rounded: by(answers => total(targets.map((target, k) => round(hits(answers[k], target) / target.length))) / targets.length),
    averaged: by(answers => total(targets.map((target, k) => hits(answers[k], target) / target.length)) / targets.length),
  };
}
const points = (values: number[]) => values.map((y, x) => [x + 1, y] as [number, number]);
const triple = (value: unknown) => Array.isArray(value) && value.length === 3;

function Broadside(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { scribes, targets, wanted } = read(cases[selected]);
  const { exact, partial } = scores(cases[selected]);
  const check = checks?.[selected];
  const [sentExact, sentPartial, verdict] = list(check?.value);
  const label = 'Scores for ' + scribes.length + ' scribes, smallest first. Exact reads ' + exact.map(say).join(', ')
    + '. Partial reads ' + partial.map(say).join(', ') + '.';
  const bar = (name: string, value: unknown, goal: number) => ({
    name, goal, value: num(value), tone: close(num(value), goal) ? 'good' as const : 'bad' as const,
  });

  return <Frame {...props} label="Riddle sets"
    keys="Gold is the exact score and blue the partial one, from the smallest scribe to the largest. A pale mark is where your bar should end."
    detail={([args]) => <>{(args[0] as unknown[]).length} scribes<br />{(args[1] as unknown[]).length === 1 ? '1 riddle' : (args[1] as unknown[]).length + ' riddles'}</>}>
    <div className="r5b-riddle">
      {targets.map((target, k) => <Tokens key={k}
        label={'Riddle ' + (k + 1) + ' reads ' + written(target) + '. '
          + scribes.map((answers, s) => 'Scribe ' + (s + 1) + ' wrote ' + written(answers[k]) + '.').join(' ')}
        rows={[
          { name: 'riddle', items: target.map(word => ({ text: word, tone: 'plain' })) },
          ...scribes.map((answers, s) => ({
            name: 'scribe ' + (s + 1),
            items: answers[k].map((word, i) => ({ text: word, tone: word === target[i] ? 'good' as const : 'bad' as const })),
          })),
        ]} />)}
    </div>
    <div className="r5b-lines">
      <Chart label={label} x={[1, scribes.length]} y={[0, 1]} xName="scribe, small to large" yName="score"
        series={[{ points: points(partial), tone: 'cool', dots: true }, { points: points(exact), tone: 'warm', dots: true }]} />
    </div>
    <Bars max={1} label="Your two rises against the true ones"
      rows={[bar('exact rise', sentExact, wanted[0]), bar('partial rise', sentPartial, wanted[1])]} />
    {check && <Note>Your verdict: {show(verdict, 14)}. Needed: “{wanted[2]}”.</Note>}
  </Frame>;
}

export const broadside: Replay = {
  score: 'riddle sets judged right.',
  showcase: 0,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, triple, '[exact_rise, partial_rise, verdict], three things in a list');
    if (problem) return problem;
    const { wanted: [exactRise, partialRise, wanted] } = read(cases[index]);
    const truth = 'The biggest exact step is ' + say(exactRise) + ' and the biggest partial step is ' + say(partialRise)
      + ', so the verdict is “' + wanted + '”.';
    if (check.ok) return truth + (!exactRise && !partialRise ? ' Neither score climbs, so there is no leap to explain.'
      : wanted === 'metric' ? ' Partial credit climbs more gently, so the leap may come from the scoring rule.'
      : ' Partial credit leaps just as far, so this evidence cannot blame the metric.');
    const [sentExact, sentPartial, verdict] = list(check.value);
    const { exact, partial, snapped, rounded, averaged } = scores(cases[index]);
    const ends = (values: number[]) => values[values.length - 1] - values[0];
    const off = (value: unknown, goal: number) => !isNumber(value) || !close(num(value), goal);
    const below = (value: unknown, goal: number) => goal === 0 && num(value) < 0;
    const zero = ' A score that never climbs has a rise of 0.';
    const gap = ' Yours takes the last scribe minus the first. Take the biggest step between neighbors.';
    let why = '';
    if (off(sentExact, exactRise)) {
      why = below(sentExact, exactRise) ? zero : close(num(sentExact), ends(exact)) ? gap : ' Your exact rise is ' + show(sentExact, 12) + '.';
    } else if (off(sentPartial, partialRise)) {
      const allOrNothing = [rise(snapped), ends(snapped), rise(rounded)].some(value => close(num(sentPartial), value));
      why = below(sentPartial, partialRise) ? zero
        : allOrNothing ? ' Your partial score is rounded to all or nothing.'
          : close(num(sentPartial), rise(averaged)) ? ' Yours averages riddle by riddle. Pool them: all right words over all words.'
            : close(num(sentPartial), ends(partial)) ? gap : ' Your partial rise is ' + show(sentPartial, 12) + '.';
    } else if (verdict !== wanted) why = exactRise === partialRise ? ' A tie is not “metric”.'
      : ' Say “metric” only when the exact rise is the bigger one.';
    return truth + why;
  },
  View: Broadside,
};
