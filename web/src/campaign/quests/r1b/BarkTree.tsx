import { Frame, Note, Tokens, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { extra, howMany, near, sentList, told } from './shared';

/** Rows of the tree drawn below the trunk. A longer code still hangs on the last row, very thin. */
const DEEPEST = 5;
const letter = (i: number) => String.fromCharCode(65 + (i % 26));
const read = ([[shares], wanted]: Fixture) => ({ shares: shares as number[], wanted: wanted as number[] });
const percent = (share: number) => say(share * 100) + '%';
const plural = (n: number) => say(n) + (n === 1 ? ' bit' : ' bits');
const names = (list: number[]) => list.slice(0, 8).map(letter).join(', ') + (list.length > 8 ? ', …' : '');
/** A length the bark can be cut to, a whole number of bits and never below 0. NaN for anything else. */
function bits(value: unknown) {
  const n = num(value);
  return n > -1e-8 && near(n, Math.round(n)) ? Math.abs(Math.round(n)) : NaN;
}
const average = (shares: number[], lengths: number[]) => shares.reduce((sum, share, i) => sum + share * lengths[i], 0);
/** The average surprise in bits, which no code that reads only one way can average below. */
const entropy = (shares: number[]) => shares.reduce((sum, share) => sum - share * Math.log2(share), 0);

type Branch = { start: number; width: number; code: string };
/** Hang each warning on the next free branch, shortest code first. A code takes everything under it. */
function hang(lengths: number[]) {
  const order = lengths.map((n, i) => ({ n, i })).filter(item => !Number.isNaN(item.n))
    .sort((a, b) => a.n - b.n || a.i - b.i);
  const placed = new Map<number, Branch>();
  const homeless: number[] = [];
  let used = 0;
  for (const { n, i } of order) {
    const width = 2 ** -n;
    if (used >= 1 || used + width > 1) { homeless.push(i); continue; }
    const code = !n ? 'no bits' : n <= 12 ? Math.round(used / width).toString(2).padStart(n, '0') : plural(n);
    placed.set(i, { start: used, width, code });
    used += width;
  }
  return { placed, homeless: homeless.sort((a, b) => a - b) };
}

function BarkTree(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { shares, wanted } = read(cases[selected]);
  const sent = sentList(checks?.[selected]);
  const lengths = shares.map((_, i) => bits(sent?.[i]));
  const { placed, homeless } = hang(lengths);
  const depth = Math.min(DEEPEST, Math.max(2, ...wanted, ...lengths.filter(n => !Number.isNaN(n))));
  const top = (row: number) => 3 + row * 10;
  const floor = top(depth + 1);
  const deep = shares.map((_, i) => i).filter(i => placed.has(i) && lengths[i] > DEEPEST);
  const complete = sent?.length === shares.length && lengths.every(n => !Number.isNaN(n));
  const ruled = lengths.every((n, i) => n === wanted[i]);
  const state = (i: number): Tone => !checks ? 'cool' : near(lengths[i], wanted[i]) ? 'good' : 'bad';
  const branch = (i: number) => placed.get(i)?.code ?? (homeless.includes(i) ? 'no branch' : checks ? 'no code' : '?');
  const label = 'A code tree for ' + shares.length + (shares.length === 1 ? ' warning' : ' warnings') + ' with shares '
    + shares.map(percent).join(', ') + '. ' + (!checks ? 'No codes are cut yet.'
      : 'Your codes: ' + shares.map((_, i) => letter(i) + ' ' + branch(i)).join(', ') + '.'
        + (homeless.length ? ' No branch is left for ' + names(homeless) + '.' : ''));
  return <Frame {...props} wide label="Winters"
    detail={fixture => {
      const list = read(fixture).shares;
      return <>{list.length > 5 ? list.length + ' warnings' : list.map(percent).join(' ')}</>;
    }}
    keys="Each lit box is a warning’s code. Everything under it is taken, so no other code may start the same way.">
    <svg className="r1b-tree" viewBox={'0 0 120 ' + (floor + (homeless.length ? 12 : 3))} role="img" aria-label={label}>
      {Array.from({ length: depth + 1 }, (_, row) => Array.from({ length: 2 ** row }, (__, k) => {
        const width = 112 / 2 ** row;
        const x = 4 + k * width;
        return <g key={row + ':' + k}>
          <rect className="r1b-cell" x={x} y={top(row)} width={width} height="10" />
          {width >= 6 && <text x={x + width / 2} y={top(row) + 7}>{row ? k % 2 : 'start'}</text>}
        </g>;
      }))}
      {Array.from(placed, ([i, { start, width }]) => {
        const row = Math.min(depth, lengths[i]);
        const x = 4 + 112 * start;
        const w = Math.max(1.4, 112 * width);
        return <g key={i} className={'r1b-taken tone-' + state(i) + (w < 4.5 ? ' r1b-thin' : '')}>
          {row < depth && <rect className="r1b-under" x={x} y={top(row + 1)} width={w} height={floor - top(row + 1)} />}
          <rect className="r1b-box" x={x} y={top(row)} width={w} height="10" />
          {w >= 4.5 && <text x={x + w / 2} y={top(row) + 7.2}>{letter(i)}</text>}
        </g>;
      })}
      {homeless.length > 0 && <text className="r1b-homeless" x="60" y={floor + 8}>
        no branch left for {homeless.length > 4 ? homeless.length + ' warnings' : names(homeless)}</text>}
    </svg>
    <Tokens label={'Warnings, their shares and the codes they got. ' + shares.map((share, i) =>
      'Warning ' + letter(i) + ', ' + percent(share) + ', ' + branch(i)).join('. ') + '.'}
      rows={[{
        name: 'warning, code, share',
        items: [
          ...shares.map((share, i) => ({ text: letter(i) + ' ' + branch(i), sub: percent(share), tone: state(i) })),
          ...(sent && sent.length > shares.length
            ? [{ text: extra(sent, shares.length), sub: 'extra', tone: 'bad' as Tone }] : []),
        ],
      }]} />
    {deep.length > 0 && <Note>Only {DEEPEST} rows are drawn, so a longer code is a sliver on the last one:
      {' '}{names(deep)}.</Note>}
    {complete && !homeless.length && <Note>Your strip averages {plural(average(shares, lengths))} a warning{ruled ? ''
      : ', the rule’s ' + say(average(shares, wanted))}. No code that reads only one way can average under{' '}
      {say(entropy(shares))}, the entropy.</Note>}
    {homeless.length > 0 && <Note>No set of codes with these lengths can stay apart. Some code would have to start another.</Note>}
  </Frame>;
}

export const barkTree: Replay = {
  score: 'bark strips are cut right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const { shares, wanted } = read(cases[index]);
    const sent = sentList(check);
    if (!sent) return unusable(check, () => false, 'a list of code lengths, one for each warning');
    if (sent.length !== shares.length) {
      return 'There ' + (shares.length === 1 ? 'is 1 warning' : 'are ' + shares.length + ' warnings')
        + ' here, so send back ' + shares.length + (shares.length === 1 ? ' length' : ' lengths')
        + '. Yours sent ' + howMany(sent) + '.';
    }
    const lengths = sent.map(bits);
    const odd = lengths.findIndex(Number.isNaN);
    if (odd >= 0) {
      return 'A code is cut in whole bits, never fewer than 0. Warning ' + letter(odd) + ' needs '
        + plural(wanted[odd]) + ', and yours gave it ' + told(sent[odd], 12) + '.';
    }
    if (check.ok) {
      return shares.length === 1 ? 'The one warning is certain, so it needs 0 bits.'
        : 'Every warning hangs on its own branch, and the strip averages ' + plural(average(shares, wanted)) + ' a warning.';
    }
    const slip = lengths.findIndex((n, i) => !near(n, wanted[i]));
    const truth = 'Warning ' + letter(Math.max(0, slip)) + ' has a share of ' + percent(shares[Math.max(0, slip)])
      + ', so it needs ' + plural(wanted[Math.max(0, slip)]) + '.';
    if (slip < 0) return truth + ' Check the other lengths too.';
    const mine = ' Yours gave it ' + say(lengths[slip]) + '.';
    const { homeless } = hang(lengths);
    if (homeless.length) {
      return truth + mine + ' Your lengths cannot all fit on one tree: ' + names(homeless)
        + (homeless.length === 1 ? ' has' : ' have') + ' no branch left.';
    }
    const spent = average(shares, lengths);
    return truth + mine + (spent > average(shares, wanted) + 1e-9
      ? ' Codes of your lengths can stay apart, but they average ' + plural(spent) + ' a warning instead of ' + say(average(shares, wanted)) + '.'
      : ' Your lengths fit on the tree, but they don’t follow the rule.');
  },
  View: BarkTree,
};
