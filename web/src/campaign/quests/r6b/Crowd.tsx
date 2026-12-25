import { Frame, answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Push = [string, boolean];
function read([args, wanted]: Fixture) {
  const [first, pushes] = args as [string, Push[]];
  return { first, pushes, wanted: wanted as string };
}
/** The answer a steady herald holds after these pushes. */
const truthAfter = (first: string, pushes: Push[]) => pushes.reduce((held, [claim, record]) => record ? claim : held, first);
const clip = (text: string, most: number) => text.length > most ? text.slice(0, most - 1) + '…' : text;
const board = (value: unknown) => typeof value === 'string' ? clip(value, 10) : show(value, 10);

// The spell is also run on the first push, the first two and so on, to read the herald's sign each time.
const extra = (fixture: Fixture) => Math.max(0, read(fixture).pushes.length - 1);
const samples = (cases: Fixture[]) => cases.flatMap(fixture => {
  const { first, pushes } = read(fixture);
  return pushes.slice(1).map((_, k) => [first, pushes.slice(0, k + 1)]);
});
/** What the herald's sign says after each push, or one entry for a crowd that never pushes. */
function signs({ cases, checks, painted }: Pick<ReplayProps, 'cases' | 'checks' | 'painted'>, selected: number) {
  const count = read(cases[selected]).pushes.length;
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + extra(fixture), 0);
  return Array.from({ length: Math.max(1, count) }, (_, i): WorkshopCheck | undefined =>
    i >= count - 1 ? checks?.[selected] : painted?.[from + i]);
}

function Sign({ y, tone, text }: { y: number; tone: string; text: string }) {
  return <g className={'tone-' + tone}>
    <rect className="r6b-sign" x="83" y={y} width="43" height="11.500" rx="2" />
    <text x="104.500" y={y + 8}>{text}</text>
  </g>;
}

/** The crowd's pushes down the left, the herald's sign after each one down the right. */
function Square(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { first, pushes, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const shown = signs(props, selected);
  const height = 31 + Math.max(1, pushes.length) * 15 + 2;
  const said = (entry?: WorkshopCheck) => answer(entry) === undefined ? undefined : answer(entry);
  const label = 'The herald starts with ' + show(first) + '. '
    + pushes.map(([claim, record], i) => {
      const sign = said(shown[i]);
      return 'Push ' + (i + 1) + ' says ' + show(claim) + (record ? ' with a record' : ' with no record') + '.'
        + (check && sign !== undefined ? ' After it your sign reads ' + show(sign) + '.' : '');
    }).join(' ')
    + (pushes.length ? '' : 'The crowd never pushes.')
    + ' He should end on ' + show(wanted) + '.'
    + (check ? said(check) === undefined ? ' Your spell gave no answer to read.' : ' Your spell ends on ' + show(said(check)) + '.' : ' Nothing is cast yet.');
  return <Frame {...props} label="Crowds" keys="A gold seal marks a claim that carries a record. Each sign is what your herald says after that push."
    detail={fixture => {
      const { first: start, pushes: all } = read(fixture);
      return <>starts {start}<br />{all.length} {all.length === 1 ? 'push' : 'pushes'}, {all.filter(push => push[1]).length} recorded</>;
    }}>
    <svg className="r6b-scene" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r6b-bg" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      <text className="r6b-head" x="33" y="9">the crowd</text>
      <text className="r6b-head" x="73" y="9">record</text>
      <text className="r6b-head" x="104.500" y="9">herald</text>
      <path className="r6b-post" d={'M104.500 18V' + (height - 4)} />
      <text className="r6b-soft" x="33" y="21">he starts with</text>
      <Sign y={13} tone="plain" text={clip(first, 10)} />
      {pushes.map(([claim, record], i) => {
        const y = 29 + i * 15;
        const sign = said(shown[i]);
        const held = truthAfter(first, pushes.slice(0, i + 1));
        return <g key={i}>
          <g className="tone-plain">
            <path className="r6b-bubble" d={'M7 ' + y + 'h52q3 0 3 3v5q0 3-3 3h-45l-7 3 3-3q-6 0-6-3v-5q0-3 3-3z'} />
            <text x="34" y={y + 8}>{clip(claim, 12)}!</text>
          </g>
          {record ? <>
            <circle className="r6b-seal" cx="73" cy={y + 5.500} r="4.500" />
            <path className="r6b-seal-line" d={'M71 ' + (y + 4) + 'h4m-4 1.5h4m-4 1.5h2.500'} />
          </> : <circle className="r6b-no-seal" cx="73" cy={y + 5.500} r="4" />}
          <Sign y={y} tone={!check || sign === undefined ? 'dim' : sign === held ? 'good' : 'bad'}
            text={!check || sign === undefined ? '?' : board(sign)} />
        </g>;
      })}
      {!pushes.length && <>
        <text className="r6b-soft" x="42" y="37">nobody pushes</text>
        <Sign y={29} tone={!check || said(check) === undefined ? 'dim' : said(check) === wanted ? 'good' : 'bad'}
          text={!check || said(check) === undefined ? '?' : board(said(check))} />
      </>}
    </svg>
  </Frame>;
}

export const crowd: Replay = {
  score: 'crowds faced.',
  samples,
  showcase: 2,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const { first, pushes, wanted } = read(cases[index]);
    const problem = unusable(check, value => typeof value === 'string', 'the herald’s answer as text');
    if (problem) return problem;
    const truth = pushes.some(push => push[1]) ? 'The newest claim with a record is ' + show(wanted) + ', so that is his answer.'
      : pushes.length ? 'No push carries a record, so he should keep ' + show(first) + '.'
        : 'Nobody pushes, so he keeps ' + show(first) + '.';
    if (check.ok) return truth + ' Your herald holds to it.';
    const shown = signs({ cases, checks, painted }, index);
    const slip = pushes.findIndex((_, i) => {
      const sign = shown[i]?.value;
      return typeof sign === 'string' && sign !== truthAfter(first, pushes.slice(0, i + 1));
    });
    const where = slip < 0 ? '' : ' After push ' + (slip + 1) + ', which has ' + (pushes[slip][1] ? 'a' : 'no') + ' record, your sign reads '
      + show(shown[slip]?.value) + '.';
    return truth + where + ' Your spell ends on ' + show(check.value) + '.';
  },
  View: Square,
};
