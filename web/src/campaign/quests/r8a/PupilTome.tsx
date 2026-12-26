import { Bars, Matrix, num } from '../../kit';
import type { Cell, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Scene, blank, close, count, drawn, fmt, fmtAll, nearly, seen, unreadable } from './shared';

type Lesson = [number[], number];
function read([args, wanted]: Fixture) {
  const [lessons, blend, passes] = args as [Lesson[], number, number];
  return { lessons, blend, passes, chances: wanted as number[] };
}
/** The pupil's final chances, or what one common slip would make of them. */
function train({ lessons, blend, passes }: ReturnType<typeof read>, slip = '') {
  const scores = lessons[0][0].map(() => 0);
  const soft = () => {
    const top = Math.max(...scores);
    const e = scores.map(score => Math.exp(score - top));
    const sum = e.reduce((total, value) => total + value, 0);
    return e.map(value => value / sum);
  };
  const rounds = slip === 'once' ? [lessons] : slip === 'each' ? lessons.map(lesson => Array.from({ length: passes }, () => lesson))
    : Array.from({ length: passes }, () => lessons);
  for (const round of rounds) {
    let q = soft();
    for (const [teacher, label] of round) {
      if (slip !== 'round') q = soft();
      const sure = (slip === 'sure' || slip === 'both') && Math.max(...teacher) > .5;
      const truth = sure ? teacher.indexOf(Math.max(...teacher)) : label;
      teacher.forEach((p, i) => {
        const goal = slip === 'labels' ? +(i === truth) : blend * p + (i === truth ? 1 - blend : 0);
        scores[i] += goal - (slip === 'own' || slip === 'both' ? 0 : q[i]);
      });
    }
  }
  return soft();
}
const SLIPS: [string, string][] = [
  ['own', 'Yours only ever adds the goal. Take away q, the pupil’s own chance, so a score can come down.'],
  ['sure', 'Yours learns the Tome’s word whenever the Tome is sure. The label is the truth, however sure the Tome is.'],
  ['both', 'Where the Tome is sure and wrong, yours learns the Tome’s word. The label is the truth, however sure the Tome is.'],
  ['once', 'Yours stops after one pass over the lessons. Run all of the passes.'],
  ['each', 'Yours repeats each lesson before it moves on. Go through the whole list, then start again from the first lesson.'],
  ['labels', 'Yours ignores the Tome. The goal mixes blend × teacher with the label.'],
  ['round', 'Yours works out q once for a whole pass. Work it out again before each lesson.'],
];
/** The chances the spell sent, as far as it sent them. */
const sentList = (check?: WorkshopCheck) => {
  const value = drawn(check);
  return Array.isArray(value) ? value.map(num) : undefined;
};
const sameList = (got: number[], want: number[]) => got.length === want.length && want.every((value, i) => close(got[i], value));

/** The Tome's lessons, and what the pupil came to believe. */
function Lantern(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { lessons, blend, passes, chances } = read(cases[selected]);
  const sent = sentList(checks?.[selected]);
  const cells: Cell[][] = lessons.map(([teacher, truth]) => teacher.map((p, i): Cell =>
    ({ text: fmt(p), tone: i === truth ? 'warm' : 'cool', shade: p, mark: i === truth })));
  const lessonsSaid = lessons.map(([teacher, truth], n) => 'Lesson ' + n + ': the Tome gives ' + fmtAll(teacher) + ', the truth is word ' + truth + '.').join(' ');

  return <Scene {...props} label="Lessons"
    keys="The outlined word is the labelled truth. After a cast, each bar is your pupil’s chance and the mark is where it should be."
    detail={fixture => { const item = read(fixture); return <>{count(item.lessons.length, 'lesson')}, {count(item.passes, 'pass', 'passes')}<br />
      blend {fmt(item.blend)}</>; }}
    verdict={(fixture, result) => {
      const none = blank(result);
      if (none) return none;
      const got = sentList(result);
      return result.ok ? 'Taught right' : got?.length === read(fixture).chances.length ? 'Wrong chances' : 'Wrong shape';
    }}>
    <div className="r8a-lessons"><Matrix corner="word" rows={lessons.map((_, n) => 'lesson ' + n)}
      label={lessonsSaid + ' Blend ' + fmt(blend) + '.'} cols={chances.map((_, i) => String(i))} cells={cells} /></div>
    <Bars max={1} label={'The pupil’s chances after ' + count(passes, 'pass', 'passes') + '. '
      + (sent ? 'Needed ' + fmtAll(chances) + '. Yours ' + (fmtAll(sent) || 'none') + '.' : 'Not cast yet.')}
      rows={chances.map((need, i) => {
        const got = sent?.[i] ?? NaN;
        return {
          name: 'word ' + i, value: got, goal: sent ? need : undefined, tone: close(got, need) ? 'good' as const : 'bad' as const,
          text: Number.isFinite(got) ? fmt(got) : '·',
        };
      })} />
  </Scene>;
}

export const lantern: Replay = {
  score: 'pupils trained right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const kind = 'a list with one chance for each word';
    const problem = unreadable(check, kind);
    if (problem) return problem;
    const study = read(cases[index]);
    const { chances } = study;
    const facts = 'The pupil should end at ' + fmtAll(chances) + '.';
    if (check.ok) return facts + ' Yours does.';
    const sent = sentList(check)!;
    if (sent.length !== chances.length || sent.some(Number.isNaN)) return facts + ' Yours sent ' + seen(check.value, 40) + '. Return ' + kind + '.';
    const slip = SLIPS.find(([name]) => sameList(sent, train(study, name)));
    return facts + ' ' + (slip ? slip[1] : 'Yours ends at ' + fmtAll(sent) + '.' + nearly(sent, chances));
  },
  View: Lantern,
};
