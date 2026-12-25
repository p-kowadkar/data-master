import { Bars, Matrix, answer, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Bird, Stage, clip } from './shared';

/** Two test choirs for the player's loss: one where every score is the same, one where each pair stands out. */
const CHOIRS = [
  { name: 'silent choir', scores: [[3, 3, 3], [3, 3, 3], [3, 3, 3]], truth: Math.log(3) },
  { name: 'singing choir', scores: [[3, -3, -3], [-3, 3, -3], [-3, -3, 3]], truth: Math.log(1 + 2 * Math.exp(-6)) },
];

function read([[scores], wanted]: Fixture) {
  return { scores: scores as number[][], wanted: Number(wanted) };
}
const written = (scores: number[][]) => scores.map((row, i) => 'row ' + (i + 1) + ': ' + row.map(say).join(', ')).join('; ');
const lost = (check?: WorkshopCheck) => !check ? 'cast to see' : Number.isNaN(num(answer(check))) ? 'no number' : clip(say(num(answer(check))), 11);

/** What the two losses say about each other. */
function compare(painted?: WorkshopCheck[]) {
  const [silent, singing] = [num(painted?.[0]?.value), num(painted?.[1]?.value)];
  if (Number.isNaN(silent) || Number.isNaN(singing)) return painted ? 'No two numbers to compare.' : 'A good loss charges silence more.';
  return Math.abs(silent - singing) < 1e-6 ? 'Same loss: silence costs nothing extra.'
    : silent > singing ? 'The silent choir costs more.' : 'The singing choir costs more.';
}

function TwoChoirs(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { scores, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = num(answer(check));
  const flat = scores.flat();
  const [low, high] = [Math.min(...flat), Math.max(...flat)];
  const cells = scores.map((row, r) => row.map((score, c) => ({
    text: say(score), tone: r === c ? 'warm' as const : 'cool' as const,
    shade: high > low ? (score - low) / (high - low) : .5, mark: r === c,
  })));
  const choirs = 'Two test choirs of three murals and three captions. ' + CHOIRS.map((choir, i) =>
    (i ? 'Singing choir, 3 on the true pairs and −3 elsewhere' : 'Silent choir, every score 3')
    + ': your loss is ' + lost(painted?.[i]) + ', the true loss is ' + say(choir.truth) + '.').join(' ') + ' ' + compare(painted);
  return <Stage {...props} label="Score tables" keys="Gold boxes are the true pairs. The pale mark on the bar is the true loss."
    detail={([[table]]) => <>{(table as number[][]).map((row, i) => <span key={i}>{row.map(say).join(' ')}<br /></span>)}</>}
    verdict={(fixture, result) => {
      const owed = say(read(fixture).wanted);
      if (!result) return 'Needs ' + owed;
      if (result.ok) return owed;
      return Number.isNaN(num(answer(result))) ? 'No answer' : 'Sent ' + clip(say(num(answer(result))), 9);
    }}>
    <Matrix cells={cells} rows={scores.map((_, i) => 'mural ' + (i + 1))} cols={scores.map((_, i) => 'cap ' + (i + 1))}
      label={'Scores, murals down and captions across, ' + written(scores) + '. The marked diagonal holds the true pairs.'} />
    <Bars rows={[{ name: 'your loss', value: got, goal: wanted, tone: tone(check) }]}
      label={'The loss for this table. ' + (check ? 'Your spell gives ' + lost(check) : 'Cast to see your loss')
        + '. The mark shows the true loss, ' + say(wanted) + '.'} />
    <svg className="r10a-choirs" viewBox="0 0 130 87" role="img" aria-label={choirs}>
      {CHOIRS.map((choir, side) => <g key={side} transform={'translate(' + (side * 66 + 1) + ' 0)'}>
        <rect className="r10a-panel" x="0" y="0" width="62" height="77" rx="3" />
        <text className="r10a-head" x="31" y="8">{choir.name}</text>
        {[0, 1, 2].map(i => <Bird key={i} x={13 + i * 18} y={23} hue={side ? i : undefined} />)}
        {choir.scores.flatMap((row, r) => row.map((score, c) => <g key={r + '.' + c} className={score === 3 && (side === 1) ? 'r10a-lit' : side ? 'r10a-unlit' : 'r10a-even'}>
          <rect x={16 + c * 10} y={30 + r * 8} width="10" height="8" />
          <text className="r10a-small" x={21 + c * 10} y={36 + r * 8}>{say(score)}</text>
        </g>))}
        <text className="r10a-soft" x="31" y="61">your loss</text>
        <text className="r10a-big" x="31" y="71">{lost(painted?.[side])}</text>
      </g>)}
      <text className="r10a-head" x="65" y="85">{compare(painted)}</text>
    </svg>
  </Stage>;
}

export const choirs: Replay = {
  score: 'losses are right.',
  samples: () => CHOIRS.map(choir => [choir.scores]),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a loss, which is one number');
    if (problem) return problem;
    const { scores, wanted } = read(cases[index]);
    const count = scores.length;
    const tied = count > 1 && scores.flat().every(score => score === scores[0][0]);
    const truth = tied ? 'Every score ties here, so the loss should be log ' + count + ', or ' + say(wanted) + '.'
      : count === 1 ? 'With one pair there is nothing to confuse it with, so the loss is 0.'
        : 'The loss for this table is ' + say(wanted) + '.';
    if (check.ok) return truth + ' Your spell agrees.';
    const got = num(check.value);
    const [silent, singing] = [num(painted?.[0]?.value), num(painted?.[1]?.value)];
    const fault = got < -1e-9 ? ' A loss built this way never drops below 0, because the true score is inside every sum.'
      : Math.abs(silent - singing) < 1e-6 ? ' It also charges the silent choir and the singing choir the same.' : '';
    return truth + ' Yours is ' + say(got) + (say(got) === say(wanted) ? ', off past the third decimal.' : '.') + fault;
  },
  View: TwoChoirs,
};
