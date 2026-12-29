import { Bars, Note, list, num, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, close, isRow, numbers, row, sent } from './Stage';

type Run = [string, number];
type Case = [[number[], Run[]], [number[], number]];
const read = (fixture: unknown) => fixture as Case;

const courses = (values: number[]) => Array.from({ length: Math.ceil(values.length / 4) }, (_, i) => values.slice(i * 4, i * 4 + 4));
/** What the checker accepts as a 0. */
const zero = (weight: number) => close(weight, 0);
const gaps = (course: number[]) => course.filter(zero).length;
/** The first block the sparse engine cannot take, or -1 when it can take them all. */
const refusal = (values: number[]) => courses(values).findIndex(course => gaps(course) < 2);
/** The pruned row and the speed claim, as far as the spell sent them. */
function pairOf(check: WorkshopCheck | undefined, length: number) {
  const pair = isRow(check) ? list(check!.value) : [];
  return { got: pair.length === 2 ? numbers(pair[0], length) : undefined, claim: pair.length === 2 ? num(pair[1]) : NaN };
}
const times = (runs: Run[], kind: string) => runs.filter(([name]) => name === kind).map(([, ms]) => ms);
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const mean = (values: number[]) => total(values) / values.length;
/** What the measured runs say, in words. */
function clock(runs: Run[]) {
  const dense = times(runs, 'dense');
  const sparse = times(runs, 'sparse');
  if (!dense.length || !sparse.length) return 'The trace has no ' + (dense.length ? 'sparse' : 'dense') + ' run, so it shows no speedup';
  const ratio = mean(dense) / mean(sparse);
  return 'Dense runs average ' + say(mean(dense)) + ' ms and sparse runs ' + say(mean(sparse)) + ' ms, '
    + (ratio > 1 ? say(ratio) + ' times quicker' : ratio < 1 ? 'so sparse is slower' : 'no quicker at all');
}

function Statue(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[weights, runs], [wanted, speed]] = read(cases[selected]);
  const check = checks?.[selected];
  const { got, claim } = pairOf(check, weights.length);
  const told = courses(weights).map(row).join(' ');
  const counted: Record<string, number> = {};
  const trace = runs.map(([kind, ms]) => ({
    name: kind + ' ' + (counted[kind] = (counted[kind] ?? 0) + 1), value: ms,
    tone: kind === 'dense' ? 'dim' as const : 'cool' as const, text: say(ms) + ' ms',
  }));
  return <Stage {...props} label="Statues"
    detail={fixture => {
      const [values, log] = read(fixture)[0];
      return <>{courses(values).map((course, i) => <span key={i}>{course.map(say).join(' ')}<br /></span>)}
        dense {times(log, 'dense').map(say).join(' ') || 'none'}<br />sparse {times(log, 'sparse').map(say).join(' ') || 'none'}</>;
    }}
    verdict={(fixture, result) => {
      if (!result) return 'Needs claim ' + say(read(fixture)[1][1]);
      if (result.ok) return 'Fits';
      const mine = pairOf(result, read(fixture)[0][0].length).got;
      if (!mine) return 'No row';
      if (refusal(mine) >= 0) return 'Runs dense';
      return read(fixture)[1][0].some((weight, i) => !close(weight, mine[i])) ? 'Wrong stones' : 'Wrong claim';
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
    <Note>The measured runs</Note>
    <Bars label={'The measured runs. ' + runs.map(([kind, ms]) => kind + ' ' + say(ms) + ' ms').join(', ') + '.'} rows={trace} />
    <Bars label={'Speed claim. ' + (!check ? 'Not cast yet.' : Number.isNaN(claim) ? 'Your spell claims nothing readable.'
      : 'You claim ' + say(claim) + ' times. The trace supports ' + say(speed) + '.')}
      max={Math.max(2, speed * 1.2, Number.isFinite(claim) ? Math.min(claim, 4) : 0)}
      rows={[{
        name: 'your claim', value: claim, goal: check ? speed : undefined, tone: close(claim, speed) ? 'good' : 'bad',
        text: Number.isFinite(claim) ? say(claim) + '×' : '·',
      }]} />
  </Stage>;
}

export const statue: Replay = {
  score: 'statues are judged right.',
  showcase: 1,
  explain(index, cases, checks) {
    const [[weights, runs], [wanted, speed]] = read(cases[index]);
    const check = checks[index];
    const count = weights.length;
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'a pair: [row, claim]');
    if (problem) return problem;
    const { got, claim } = pairOf(check, count);
    const timed = clock(runs) + ', so claim ' + say(speed) + '.';
    if (!got) return 'Yours sent ' + sent(check) + '. The row comes first, a list of ' + count + ' weights with 0 for each pruned one.';
    if (check.ok) return 'Every block keeps its two largest sizes and has two gaps. ' + timed;
    const refused = refusal(got);
    if (refused >= 0) {
      const left = 4 - gaps(courses(got)[refused]);
      const zeros = gaps(got);
      return 'Block ' + (refused + 1) + ' still has ' + left + ' weights that are not 0. So the engine skips nothing and works through the whole row'
        + (zeros >= count / 2 ? ', although ' + zeros + ' of your ' + count + ' weights are 0.' : '.');
    }
    const wrong = courses(wanted).findIndex((course, b) => course.some((weight, j) => !close(weight, got[b * 4 + j])));
    if (wrong >= 0) {
      return 'The engine can take your row, but block ' + (wrong + 1) + ' should be ' + row(courses(wanted)[wrong])
        + ' and yours is ' + row(courses(got)[wrong]) + '.';
    }
    if (Number.isNaN(claim)) return 'The row is right. The claim has to be a number. ' + timed;
    const dense = times(runs, 'dense');
    const sparse = times(runs, 'sparse');
    const why = claim < 1 ? ' A claim never goes below 1.'
      : dense.length && sparse.length && dense.length !== sparse.length && close(claim, total(dense) / total(sparse))
        ? ' Average each kind first: there are different numbers of runs.'
        : claim === 2 ? ' Two gaps in four only lets the engine skip work. What it gained is on the clock.' : '';
    return 'The row is right, but you claim ' + say(claim) + '. ' + timed + why;
  },
  View: Statue,
};
