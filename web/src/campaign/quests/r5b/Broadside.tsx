import { Chart, Frame, Note, Tokens, list, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { close } from './shared';

type Words = (string | number)[];
function read([args]: Fixture) {
  const [mine, target] = args as [Words, Words];
  const hits = target.filter((word, i) => mine[i] === word).length;
  return { mine, target, hits, size: target.length };
}
/** A scribe who gets the first k words right and every later one wrong. */
const scribe = (target: Words, k: number) =>
  target.map((word, i) => i < k ? word : typeof word === 'number' ? -999 : '?');
const ladder = (fixture: Fixture) => {
  const { target } = read(fixture);
  return Array.from({ length: target.length + 1 }, (_, k) => [scribe(target, k), target]);
};
/** A score as a height: True and False are 1 and 0. */
const mark = (value: unknown) => typeof value === 'boolean' ? Number(value) : num(value);
/** What the spell gave each scribe on the selected riddle's ladder, as [exact, share] heights. */
function rungs(cases: Fixture[], painted: ReplayProps['painted'], selected: number) {
  if (!painted) return undefined;
  const from = cases.slice(0, selected).reduce((total, fixture) => total + read(fixture).size + 1, 0);
  return Array.from({ length: read(cases[selected]).size + 1 }, (_, k) => {
    const pair = list(painted[from + k]?.value);
    return pair.length === 2 ? [mark(pair[0]), mark(pair[1])] : [NaN, NaN];
  });
}
const told = (values: number[]) => values.map(value => Number.isNaN(value) ? 'nothing' : say(value)).join(', ');
const points = (values: number[]) => values.map((y, x) => [x, y] as [number, number]);
const written = (words: Words) => words.map(word => typeof word === 'number' ? say(word) : word).join(' ');
/** The answer as the spell sent it. NaN and infinity arrive as text, and are shown without quotes. */
const sentBack = (value: unknown) => '[' + list(value).map(item =>
  typeof item === 'string' && /^-?(nan|inf)$/.test(item) ? item : show(item, 10)).join(', ') + ']';

function Broadside(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { mine, target, hits, size } = read(cases[selected]);
  const steps = rungs(cases, painted, selected);
  const exact = steps?.map(step => step[0]) ?? [];
  const share = steps?.map(step => step[1]) ?? [];
  const wantExact = Array.from({ length: size + 1 }, (_, k) => Number(k === size));
  const wantShare = Array.from({ length: size + 1 }, (_, k) => k / size);
  const check = checks?.[selected];
  const label = 'Two scores for scribes who get 0 to ' + size + ' of this riddle’s words right. '
    + 'Exact should stay at 0 until every word is right, then be 1. The share should climb evenly from 0 to 1. '
    + (steps ? 'Your exact line reads ' + told(exact) + '. Your share line reads ' + told(share) + '. '
      : check ? 'Your spell drew no lines. ' : 'Cast to draw your two lines. ')
    + 'This riddle’s scribe has ' + hits + ' of ' + size + ' right.';
  return <Frame {...props} label="Riddles"
    keys="Blue is your share. Gold, drawn on top, is your exact score. Both run from no words right to all of them. White dashes show where each should go."
    detail={fixture => <>{read(fixture).hits} of {read(fixture).size}<br />{read(fixture).size === 1 ? 'word' : 'words'} right</>}>
    <div className="r5b-riddle">
      <Tokens label={'The riddle reads: ' + written(target) + '. The scribe wrote: ' + written(mine) + '.'} rows={[
        { name: 'riddle', items: target.map(word => ({ text: typeof word === 'number' ? say(word) : word, tone: 'plain' })) },
        { name: 'scribe', items: mine.map((word, i) => ({
          text: typeof word === 'number' ? say(word) : word, tone: word === target[i] ? 'good' : 'bad',
        })) },
      ]} />
    </div>
    <div className="r5b-lines">
      <Chart label={label} x={[0, size]} y={[0, 1]} xName="words right" yName="score"
        series={[
          { points: points(wantExact), tone: 'plain', dashed: true },
          { points: points(wantShare), tone: 'plain', dashed: true },
          { points: points(share), tone: 'cool', dots: true },
          { points: points(exact), tone: 'warm', dots: true },
        ]}
        dots={[{ x: hits, y: hits / size, ring: true }]} />
    </div>
    <Note>The ring is this scribe, with {hits} of {size} right.
      {check && !check.error && check.value !== undefined && <> Your spell gave it {Array.isArray(check.value) ? sentBack(check.value) : show(check.value, 30)}.</>}
      {[...exact, ...share].some(value => value < 0 || value > 1) && <> Scores outside 0 to 1 are pinned to the edge.</>}
    </Note>
  </Frame>;
}

export const broadside: Replay = {
  score: 'riddles scored right.',
  samples: cases => cases.flatMap(ladder),
  showcase: 3,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'two things in a list, [exact, share]');
    if (problem) return problem;
    const { hits, size } = read(cases[index]);
    const [exact, share] = cases[index][1] as [boolean, number];
    const truth = 'Words matching in place: ' + hits + ' of ' + size + ', so exact is ' + (exact ? 'True' : 'False')
      + ' and the share is ' + say(share) + '.';
    if (check.ok) return truth + (!exact && share > 0 ? ' The all-or-nothing score alone would have hidden that.' : '');
    const [sentExact, sentShare] = list(check.value);
    const rung = rungs(cases, painted, index)?.map(step => step[1]);
    const note = typeof sentExact !== 'boolean' ? ', whose first item is not True or False'
      : typeof sentShare === 'number' && say(sentShare) === say(share) && !close(sentShare, share)
        ? ', whose share is close but rounded'
        : size > 1 && rung && rung.includes(0) && rung.includes(1) && rung.every(value => value === 0 || value === 1)
          ? ', and down the whole ladder of scribes your share only ever says 0 or 1, like a second pass mark' : '';
    return truth + ' Your spell sent ' + sentBack(check.value) + note + '.';
  },
  View: Broadside,
};
