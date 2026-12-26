import { Bars, Frame, Matrix, answer, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([[dispatches], wanted]: Fixture) {
  return { dispatches: dispatches as boolean[][], wanted: Number(wanted) };
}
function tally(dispatches: boolean[][]) {
  return {
    count: dispatches.length,
    clean: dispatches.filter(runs => runs.every(Boolean)).length,
    once: dispatches.filter(runs => runs.some(Boolean)).length,
    passed: dispatches.reduce((sum, runs) => sum + runs.filter(Boolean).length, 0),
    tries: dispatches.reduce((sum, runs) => sum + runs.length, 0),
  };
}
const marks = (runs: boolean[]) => runs.map(passed => passed ? '✓' : '✗').join('');

function Choir(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { dispatches, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = num(answer(check));
  // A share outside 0 to 1 would bend the whole chart, so its bar stops at the end and the number is written out.
  const off = got < 0 || got > 1;
  const { count, clean, once, passed, tries } = tally(dispatches);
  const width = Math.max(...dispatches.map(runs => runs.length));
  const label = count + (count === 1 ? ' dispatch. ' : ' dispatches. ')
    + dispatches.map((runs, i) => 'Dispatch ' + (i + 1) + ' passed ' + runs.filter(Boolean).length + ' of ' + runs.length + ' runs.').join(' ')
    + ' ' + clean + ' of ' + count + ' passed every run.';
  return <Frame {...props} label="Dispatch logs" keys="Each row is one dispatch, run again and again. The pale mark is the every-run share."
    detail={([args]) => <>{(args[0] as boolean[][]).map(marks).join(' · ')}</>}>
    <Matrix label={label} corner="run"
      rows={dispatches.map((_, i) => 'no. ' + (i + 1))}
      cols={[...Array.from({ length: width }, (_, i) => i + 1), 'all?']}
      cells={dispatches.map(runs => {
        const whole = runs.every(Boolean);
        return [
          ...runs.map(run => ({ text: run ? '✓' : '✗', tone: run ? 'good' as const : 'bad' as const, shade: .55 })),
          { text: whole ? 'yes' : 'no', tone: whole ? 'warm' as const : 'dim' as const, shade: whole ? .7 : .25, mark: whole },
        ];
      })} />
    <Bars max={1}
      label={'Share of dispatches passed at least once: ' + say(once / count) + '. Share of single runs passed: ' + say(passed / tries)
        + '. Share passed every run: ' + say(wanted) + '. ' + (!check ? 'Cast to see your share.'
          : Number.isNaN(got) ? 'Your spell gave no number.' : 'Your spell says ' + say(got) + '.')}
      rows={[
        { name: 'any run', value: once / count, tone: 'dim' },
        { name: 'per run', value: passed / tries, tone: 'cool' },
        { name: 'yours', value: Math.max(0, Math.min(1, got)), goal: wanted, tone: tone(check),
          ...off && { text: Math.abs(got) < 1e6 ? say(got) : got.toExponential(1).replace('-', '−'), note: 'off the scale' } },
      ]} />
  </Frame>;
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

export const voiceRuns: Replay = {
  score: 'logs are scored right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a share from 0 to 1');
    if (problem) return problem;
    const { dispatches, wanted } = read(cases[index]);
    const { count, clean, once, passed, tries } = tally(dispatches);
    const truth = clean + ' of ' + count + (count === 1 ? ' dispatch' : ' dispatches') + ' passed every run, so the share is ' + say(wanted) + '.';
    if (check.ok) return truth + ' Your spell agrees.';
    const got = num(check.value);
    const sent = truth + ' Your spell sent ' + say(got) + '.';
    // A bare 1 could be a count or a share, so say what it claims instead of guessing how it was made.
    if (near(got, 1)) return sent + ' A share of 1 would mean every dispatch passed every run.';
    if (near(got, passed / tries)) return sent + ' That is the share of single runs that passed, ' + passed + ' of ' + tries + '.';
    if (near(got, once / count)) return sent + ' That is the share that passed at least once.';
    if (near(got, clean)) return sent + ' That is how many dispatches came through clean, not their share.';
    if (wanted > 0 && near(got, 100 * wanted)) return sent + ' That is a percent. The rule asks for a share from 0 to 1.';
    if (Math.abs(got - wanted) < .01) return sent + ' That is close but not exact, so send the share without rounding it.';
    return sent;
  },
  View: Choir,
};
