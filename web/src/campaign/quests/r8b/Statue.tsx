import { Lanes, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import { Stage, close, listed, row } from './Stage';

type Case = [[number[]], number[]];
const read = (fixture: unknown) => fixture as Case;

const courses = (values: number[]) => Array.from({ length: Math.ceil(values.length / 4) }, (_, i) => values.slice(i * 4, i * 4 + 4));
/** What the checker accepts as a 0. */
const zero = (weight: number) => close(weight, 0);
const gaps = (course: number[]) => course.filter(zero).length;
/** The first block the sparse engine cannot take, or -1 when it can take them all. */
const refusal = (values: number[]) => courses(values).findIndex(course => gaps(course) < 2);

function Statue(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[weights], wanted] = read(cases[selected]);
  const check = checks?.[selected];
  const got = listed(check, weights.length);
  const count = weights.length;
  const refused = got ? refusal(got) : -1;
  const cost = !got ? 0 : refused < 0 ? count / 2 : count;
  const told = courses(weights).map(row).join(' ');
  return <Stage {...props} label="Statues"
    detail={fixture => <>{courses(read(fixture)[0][0]).map((course, i) => <span key={i}>{course.map(say).join(' ')}<br /></span>)}</>}
    verdict={(fixture, result) => {
      if (!result) return 'Cast to test';
      if (result.ok) return 'Fits';
      const mine = listed(result, read(fixture)[0][0].length);
      return !mine ? 'No row' : refusal(mine) < 0 ? 'Wrong stones' : 'Runs dense';
    }}
    keys="A gold foot marks a weight that should stay. Blue stones are the ones you kept, crossed ones you set to 0, and a red edge marks a wrong choice.">
    <div className="r8b-statue" role="img" aria-label={'Blocks of four weights: ' + told + '. Each block should become: '
      + courses(wanted).map(row).join(' ') + '. ' + (got ? 'Your row: ' + courses(got).map(row).join(' ') + '.'
        : check ? 'Your spell sent no usable row.' : 'Cast to prune it.')}>
      {courses(weights).map((course, b) => {
        const mine = got?.slice(b * 4, b * 4 + 4);
        const empty = mine ? gaps(mine) : 0;
        return <div className="r8b-course" key={b}>
          {course.map((weight, j) => {
            const value = mine?.[j];
            const state = value === undefined ? '' : zero(value) ? ' hollow' : close(value, weight) ? ' kept' : ' changed';
            return <span className={'r8b-stone' + state + (wanted[b * 4 + j] !== 0 ? ' goal' : '')} key={j}>
              {say(weight)}{state === ' changed' && <small>now {show(value, 7)}</small>}
            </span>;
          })}
          {/* Two gaps is the goal. More still fits the engine but throws weights away. */}
          <span className={'r8b-gaps ' + (!mine ? 'tone-plain' : empty === 2 ? 'tone-good' : empty > 2 ? 'tone-warm' : 'tone-bad')}>
            {mine ? <>{empty} {empty === 1 ? 'gap' : 'gaps'}</> : '?'}
          </span>
        </div>;
      })}
    </div>
    <Lanes max={count} unit=" multiplications" marks={[{ at: count / 2, text: 'Half the work' }]}
      label={'A dense engine does ' + count + ' multiplications. ' + (got
        ? 'With your row the engine does ' + cost + '.' : 'There is no row of yours to run yet.')}
      lanes={[
        { name: 'dense', blocks: weights.map((_, i) => ({ start: i, span: 1, tone: 'dim' as const })) },
        { name: 'your row', blocks: Array.from({ length: cost }, (_, i) => ({
          start: i, span: 1, tone: refused >= 0 ? 'bad' as const : check?.ok ? 'good' as const : 'warm' as const,
        })) },
      ]} />
  </Stage>;
}

export const statue: Replay = {
  score: 'statues move.',
  showcase: 1,
  explain(index, cases, checks) {
    const [[weights], wanted] = read(cases[index]);
    const check = checks[index];
    const count = weights.length;
    const problem = unusable(check, () => !!listed(check, count), 'a list of ' + count + ' weights, with 0 for each pruned one');
    if (problem) return problem;
    const got = check.value as number[];
    if (check.ok) return 'Every block keeps its two largest sizes and has two gaps, so the engine does ' + count / 2
      + ' multiplications instead of ' + count + '.';
    const refused = refusal(got);
    if (refused >= 0) {
      const left = 4 - gaps(courses(got)[refused]);
      const zeros = gaps(got);
      return 'Block ' + (refused + 1) + ' still has ' + left + ' weights that are not 0, so the engine runs the whole row dense: '
        + count + ' multiplications' + (zeros >= count / 2 ? ', although ' + zeros + ' of your ' + count + ' weights are 0.' : '.');
    }
    const wrong = courses(wanted).findIndex((course, b) => course.some((weight, j) => !close(weight, got[b * 4 + j])));
    const at = Math.max(0, wrong);
    return 'The engine can take your row, but block ' + (at + 1) + ' should be ' + row(courses(wanted)[at])
      + ' and yours is ' + row(courses(got)[at]) + '.';
  },
  View: Statue,
};
