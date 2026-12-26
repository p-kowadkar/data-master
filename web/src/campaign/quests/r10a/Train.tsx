import { Bars, Matrix, Note, list, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, clip, many } from './shared';

const FEATURES = ['red', 'blue', 'glare', 'green'];
/** Two mural and caption pairs the training never saw. Every mural has glare, one far more than the other. */
const MURALS = [[1, 0, 1, 0], [0, 1, 3, 0]];
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const WORDS = [[1, 0, 1, 0], [0, 1, 1, 0]];

function read([inputs, expected]: Fixture) {
  const [weights, images, captions] = inputs as [number[], number[][], number[][]];
  const rate = Number(inputs[3]);
  const n = images.length;
  /** For each feature, the average product over true pairs and over wrong pairs. */
  const averages = weights.map((_, k) => {
    let pull = 0;
    let push = 0;
    images.forEach((image, i) => captions.forEach((caption, j) => {
      if (i === j) pull += image[k] * caption[k] / n;
      else push += image[k] * caption[k] / (n * n - n);
    }));
    return { pull, push };
  });
  return { weights, rate, wanted: expected as number[], averages };
}

/** The new weights a spell sent, or undefined when it did not send one number for each feature. */
function trained(check: WorkshopCheck | undefined, size: number) {
  const values = list(check?.value).map(num);
  return values.length === size && values.every(value => !Number.isNaN(value)) ? values : undefined;
}

/** Which of the two unseen pairs fetch each other, from the mural's side and from the caption's. */
function fetch(weights: number[]) {
  const scores = MURALS.map(mural => WORDS.map(words => weights.reduce((sum, weight, k) => sum + weight * mural[k] * words[k], 0)));
  const right = scores.map((row, i) => row[i] > row[1 - i] + 1e-9 && scores[i][i] > scores[1 - i][i] + 1e-9);
  return { scores, right };
}

function Lessons(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { weights, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = trained(check, weights.length);
  const { scores, right } = fetch(got ?? weights);
  const flat = scores.flat();
  const [low, high] = [Math.min(...flat), Math.max(...flat)];
  const found = right.filter(Boolean).length;
  const which = got ? 'your new weights' : 'the starting weights';

  return <Stage {...props} label="Training batches" keys="The pale mark is where each weight should land. Gold boxes in the table are true pairs."
    detail={([args]) => <>{many((args[1] as unknown[]).length, 'pair')}<br />{many((args[0] as unknown[]).length, 'feature')}</>}
    verdict={(fixture, result) => {
      const owed = '[' + read(fixture).wanted.map(say).join(', ') + ']';
      if (!result) return 'Needs ' + owed;
      if (result.ok) return owed;
      const sent = trained(result, read(fixture).weights.length);
      return sent ? 'Sent ' + clip('[' + sent.map(say).join(', ') + ']', 22) : 'No answer';
    }}>
    <Bars rows={weights.map((weight, k) => ({
      name: FEATURES[k], value: got ? got[k] : weight, goal: wanted[k],
      tone: !got ? 'cool' as const : Math.abs(got[k] - wanted[k]) < 1e-6 ? 'good' as const : 'bad' as const,
    }))} label={(got ? 'Your new weights: ' : 'Starting weights: ') + weights.map((weight, k) => FEATURES[k] + ' ' + say(got ? got[k] : weight)
      + ', should be ' + say(wanted[k])).join('; ') + '.'} />
    <Matrix rows={['mural A', 'mural B']} cols={['cap A', 'cap B']}
      label={'Two unseen pairs scored with ' + which + '. ' + scores.map((row, i) => 'Mural ' + 'AB'[i] + ': ' + row.map(say).join(', ')).join('; ')
        + '. ' + found + ' of 2 pairs fetch each other.'}
      cells={scores.map((row, i) => row.map((score, j) => ({
        text: say(score), mark: i === j, shade: high > low ? (score - low) / (high - low) : .5,
        tone: i !== j ? 'cool' as const : right[i] ? 'good' as const : 'bad' as const,
      })))} />
    <Note>Unseen pairs that fetch each other with {which}: {found} of 2.</Note>
  </Stage>;
}

export const train: Replay = {
  score: 'batches teach the right lesson.',
  showcase: 1,
  explain(index, cases, checks) {
    const { weights, rate, wanted, averages } = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === weights.length
      && value.every(part => !Number.isNaN(num(part))), 'a list of ' + weights.length + ' weights');
    if (problem) return problem;
    const got = trained(check, weights.length)!;
    const k = got.findIndex((value, i) => Math.abs(value - wanted[i]) > 1e-6);
    if (check.ok || k < 0) {
      const flat = averages.findIndex(({ pull, push }) => pull === push && pull !== 0);
      return flat < 0 ? 'Each weight moved by the rate times how much more the true pairs share that feature than the wrong ones do.'
        : capital(FEATURES[flat]) + ' is shared by true and wrong pairs alike, so it tells nothing apart and its weight stays put.';
    }
    const { pull, push } = averages[k];
    const only = Math.abs(got[k] - (weights[k] + rate * pull)) < 1e-6;
    const move = pull === push ? 'stays at ' + say(weights[k]) : 'goes from ' + say(weights[k]) + ' to ' + say(wanted[k]);
    return capital(FEATURES[k]) + ': true pairs average ' + say(pull) + ' and wrong pairs ' + say(push) + ', so its weight '
      + move + '. Yours is ' + say(got[k]) + (only ? ', from pulling the true pairs alone.' : '.');
  },
  View: Lessons,
};
