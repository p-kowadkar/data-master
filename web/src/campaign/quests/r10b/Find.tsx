import { Tokens, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, short } from './Stage';
import { Painting } from './Witness';

function read([inputs, expected]: Fixture) {
  const patches = inputs[0] as number[][];
  const asked = inputs[1] as number[];
  const fits = patches.flatMap((patch, i) => asked.every(k => patch[k] > 0) ? [i] : []);
  return { patches, asked, fits, wanted: expected as number | string };
}

/** What the asked columns are about, in words. */
function subject(asked: number[]) {
  const [bird, sky, crack] = [0, 1, 2].map(k => asked.includes(k));
  const scene = bird && sky ? 'bird against sky' : bird ? 'bird' : sky ? 'sky' : '';
  return scene ? 'a ' + (crack ? 'cracked ' : '') + scene : crack ? 'a crack' : 'a patch';
}
const listed = (patches: number[]) => 'patches ' + patches.slice(0, -1).join(', ') + ' and ' + patches[patches.length - 1];
const panes = (n: number) => n + (n === 1 ? ' patch' : ' patches');
const spoken = (value: unknown) => typeof value === 'number' ? 'patch ' + value
  : value === 'ask' ? 'which one?' : value === 'decline' ? 'not in the painting' : show(value, 14);
const answered = (value: unknown) => Number.isInteger(value) || value === 'ask' || value === 'decline';

function Pointing(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { patches, asked, fits, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = check?.value;
  const frame = (i: number) => got === i ? (check!.ok ? 'right' : 'wrong') : check && !check.ok && wanted === i ? 'due' : '';
  const reply = !check ? '?' : got === undefined ? 'no answer' : spoken(got);
  const label = 'The question asks about ' + subject(asked) + '. '
    + (check ? 'Your witness says: ' + reply + '.' : 'Your witness has not answered yet.');

  return <Stage {...props} label="Questions"
    detail={fixture => {
      const question = read(fixture);
      return <>{panes(question.patches.length)}<br />asks: {subject(question.asked)}</>;
    }}
    verdict={(fixture, result) => {
      const owed = spoken(read(fixture).wanted);
      if (!result) return 'Needs: ' + owed;
      if (result.ok) return owed;
      return result.value === undefined ? 'No answer' : 'Said: ' + short(spoken(result.value), 20);
    }}
    keys="A teal frame is a right pick and coral a wrong one. A gold dotted frame is the patch you should have named.">
    <Painting patches={patches} frame={frame} />
    <Tokens label={label} rows={[
      { name: 'the question', items: [{ text: subject(asked) + '?', sub: (asked.length === 1 ? 'column ' : 'columns ') + asked.join(' and '), tone: 'plain' }] },
      { name: 'your witness says', items: [{ text: reply, tone: !check ? 'dim' : check.ok ? 'good' : 'bad',
        sub: !check ? undefined : fits.length === 1 ? 'one patch fits' : fits.length ? panes(fits.length) + ' fit' : 'nothing fits' }] },
    ]} />
  </Stage>;
}

export const find: Replay = {
  score: 'questions are answered honestly.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, answered, 'a patch number, "ask" or "decline"');
    if (problem) return problem;
    const { patches, asked, fits } = read(cases[index]);
    const about = subject(asked);
    const truth = !fits.length ? 'No patch holds ' + about + ', so the witness should decline.'
      : fits.length === 1 ? 'Only patch ' + fits[0] + ' holds ' + about + '.'
        : listed(fits).replace('p', 'P') + ' each hold ' + about + ', so the witness should ask which is meant.';
    if (check.ok) return truth;
    const got = check.value;
    if (got === 'ask') return truth + (fits.length ? ' Your witness asked, though only one patch fits.' : ' Your witness asked about something that is not there.');
    if (got === 'decline') return truth + ' Your witness declined, though the painting shows it.';
    const i = got as number;
    if (i < 0 || i >= patches.length) return truth + ' There is no patch ' + i + ' in this painting.';
    if (!fits.includes(i)) return truth + ' Your witness pointed at patch ' + i + ', which does not have every asked column.';
    return truth + ' Your witness picked patch ' + i + ' and never mentioned the others.';
  },
  View: Pointing,
};
