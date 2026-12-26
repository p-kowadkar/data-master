import { Tokens, say, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, close, count, entries } from './Stage';

type Case = [[number[][], number[][], number[][]], number[][]];
function read(fixture: Fixture) {
  const [[patches, weights, question], wanted] = fixture as Case;
  return { patches, weights, question, wanted };
}
const same = (item: unknown, token: number[]) => Array.isArray(item) && item.length === token.length
  && item.every((value, k) => typeof value === 'number' && close(value, token[k]));
const written = (token: number[]) => '[' + token.map(say).join(', ') + ']';
/** The token that the average of every patch would make. */
const blurred = (patches: number[][], weights: number[][]) => weights.map(row =>
  row.reduce((sum, w, k) => sum + w * patches.reduce((total, patch) => total + patch[k], 0) / patches.length, 0));
const plan = (patches: number, asked: number) => count(patches, 'patch token')
  + (asked ? ', then ' + count(asked, 'question token') : ' and no question tokens');
const looks = ([red, blue, crack]: number[]) => (red > 0 ? 'bird' : blue > 0 ? 'sky' : '') + (crack > 0 ? ' cracked' : '');
/** The copy of an answer stops at 64 entries, so a list that long may be longer still. */
const COPIED = 64;
/** More tokens than any painting needs. */
const SHOWN = 12;
const tally = (many: number) => many >= COPIED ? 'at least ' + COPIED + ' tokens' : count(many, 'token');

/** The painting, one square for each patch: red is a bird, blue is sky, and a crack is a break. */
export function Painting({ patches, frame }: { patches: number[][]; frame?: (patch: number) => string }) {
  const cols = patches.length <= 3 ? patches.length : patches.length === 4 ? 2 : 3;
  const left = (130 - cols * 42 + 2) / 2;
  return <svg className="r10b-painting" viewBox={'0 0 130 ' + (Math.ceil(patches.length / cols) * 42)} role="img"
    aria-label={'The painting in ' + patches.length + (patches.length === 1 ? ' patch. ' : ' patches. ')
      + patches.map(([red, blue, crack], i) => 'Patch ' + i + ': red ' + say(red) + ', blue ' + say(blue) + ', crack ' + say(crack) + '.').join(' ')}>
    {patches.map(([red, blue, crack], i) => <g key={i}
      transform={'translate(' + (left + (i % cols) * 42) + ' ' + (1 + Math.floor(i / cols) * 42) + ')'}>
      <rect className={'r10b-patch' + (blue > 0 ? ' sky' : '')} width="40" height="40" rx="3" />
      {red > 0 && <path className="r10b-bird"
        d="M5 25 13 21C14 14 22 13 26 16C27 10 36 10 35 17L39 19 34 20C34 29 24 32 15 28L5 31 9 27Z" />}
      {crack > 0 && <path className="r10b-crack" d="M16 13 22 18 18 22 25 29" />}
      <text x="20" y="8">patch {i}</text>
      <text className="r10b-strong" x="20" y="37">{written([red, blue, crack])}</text>
      {frame?.(i) && <rect className={'r10b-pick ' + frame(i)} x="1.4" y="1.4" width="37.2" height="37.2" rx="2.5" />}
    </g>)}
  </svg>;
}

function Witness(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { patches, question, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = entries(check);
  const source = (i: number) => i < patches.length ? 'patch ' + i : 'question';
  let items: Chip[];
  if (!check) {
    items = [{ text: '?', sub: 'painting', tone: 'dim' },
      ...question.map((token): Chip => ({ text: written(token), sub: 'question', tone: 'plain' }))];
  } else if (!got) {
    items = [{ text: check.value === undefined ? '?' : show(check.value, 18), sub: 'not a list', tone: 'bad' }];
  } else {
    items = got.slice(0, SHOWN).map((item, i): Chip => {
      const right = i < wanted.length && same(item, wanted[i]);
      return { text: show(item, 18), sub: right ? source(i) : 'slot ' + i, tone: right ? 'good' : 'bad' };
    });
    if (got.length > SHOWN) items.push({ text: '…', sub: 'and more', tone: 'bad' });
    if (got.length < wanted.length) items.push({ text: '+' + (wanted.length - got.length), sub: 'missing', tone: 'dim' });
  }
  const label = !check ? 'The witness has not read the painting yet.' + (question.length ? ' The question tokens are '
    + question.map(written).join(', ') + '.' : ' There is no question.')
    : !got ? 'Your spell sent back no list of tokens.'
      : 'Your witness reads ' + tally(got.length) + (got.length ? ': ' + got.slice(0, SHOWN).map((item, i) =>
        show(item, 18) + (i < wanted.length && same(item, wanted[i]) ? ' is right' : ' is wrong')).join(', ') : '')
        + '. It should read ' + plan(patches.length, question.length) + '.';

  return <Stage {...props} label="Paintings"
    detail={fixture => {
      const painting = read(fixture);
      return <>
        <span className="r10b-dabs" aria-hidden="true">{painting.patches.map((patch, i) => <i key={i} className={looks(patch)} />)}</span>
        {painting.patches.length} {painting.patches.length === 1 ? 'patch' : 'patches'}<br />
        {count(painting.question.length, 'question token')}
      </>;
    }}
    verdict={(fixture, result) => {
      const goal = read(fixture).wanted;
      if (!result) return 'Needs ' + count(goal.length, 'token');
      if (result.ok) return count(goal.length, 'token');
      if (result.value === null) return 'Sent None';
      const mine = entries(result);
      if (!mine) return result.error ? 'No answer' : 'Not a list';
      if (mine.length === goal.length) return 'Wrong tokens';
      return 'Sent ' + (mine.length >= COPIED ? COPIED + '+ tokens' : count(mine.length, 'token'));
    }}
    keys="A patch’s numbers are red (a bird), blue (sky) and crack. A teal token is the right one in its place.">
    <Painting patches={patches} />
    <Tokens label={label} rows={[{ name: 'the witness reads, in order', items }]} />
  </Stage>;
}

export const witness: Replay = {
  score: 'paintings read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!entries(check), 'a list of tokens');
    if (problem) return problem;
    const { patches, weights, question, wanted } = read(cases[index]);
    const got = entries(check)!;
    const asked = plan(patches.length, question.length);
    if (check.ok) return 'The witness reads ' + asked + '. Every patch keeps a token of its own, in order.';
    // Only a token that no single patch makes can point to an average.
    const blur = blurred(patches, weights);
    if (got.length === question.length + 1 && same(got[0], blur)
      && !wanted.slice(0, patches.length).some(token => same(token, blur))) {
      return 'Your first token, ' + written(blur) + ', matches the average of all ' + patches.length
        + ' patches, so they blur into one. The witness needs ' + asked + '.';
    }
    if (got.length !== wanted.length) {
      return 'The witness should read ' + asked + ', ' + wanted.length + ' in all. Yours reads '
        + (got.length >= COPIED ? 'at least ' : '') + got.length + '.';
    }
    const i = wanted.findIndex((token, j) => !same(got[j], token));
    if (i < 0) return 'The witness should read ' + asked + '. Yours does not match that list.';
    const other = wanted.findIndex(token => same(got[i], token));
    const found = other < 0 ? '' : other < patches.length
      ? ', which matches the token for patch ' + other : ', which matches a question token';
    return 'Slot ' + i + ' should hold ' + written(wanted[i]) + ', '
      + (i < patches.length ? 'the token for patch ' + i : 'a question token') + '. Yours holds ' + show(got[i], 24) + found + '.';
  },
  showcase: 2,
  View: Witness,
};
