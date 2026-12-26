import { Frame, Tokens, list, show } from '../../kit';
import { printed } from '../../replay';
import type { Chip, Replay, ReplayProps } from '../../kit';
import { notNone } from './problem';

type Vocab = Record<string, number>;
type Passphrase = [[string, Vocab], number[] | null];

const spaced = (piece: string) => piece.replace(/ /g, '␣');
const quoted = (piece: string) => '“' + piece + '”';
// The game keeps only the first 64 entries of a list, so a count that high is a floor.
const coins = (count: number) => count >= 64 ? '64 or more coins' : count + (count === 1 ? ' coin' : ' coins');
/** The first few of a long run, so a runaway spell cannot fill the screen. */
const some = (parts: string[], between: string) => parts.slice(0, 8).join(between) + (parts.length > 8 ? between + 'more' : '');

/** The piece each number stands for, or undefined where the number is not in the vocabulary. */
const pieces = (ids: unknown[], vocab: Vocab) => ids.map(id => Object.keys(vocab).find(piece => vocab[piece] === id));

/** The cuts longest-first makes, and whatever text is left when no piece fits it. */
function longest(text: string, vocab: Vocab) {
  const cuts: string[] = [];
  let rest = text;
  while (rest) {
    const piece = Object.keys(vocab).filter(item => item && rest.startsWith(item)).sort((a, b) => b.length - a.length)[0];
    if (!piece) break;
    cuts.push(piece);
    rest = rest.slice(piece.length);
  }
  return { cuts, rest };
}

function Cuts(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[text, vocab], wanted] = cases[selected] as Passphrase;
  const check = checks?.[selected];
  const got = check?.value;
  const ids = list(got);
  const found = pieces(ids, vocab);
  // A cut is right only while every cut before it was right too.
  let matching = true;
  const yours: Chip[] = ids.map((id, i) => {
    matching = matching && wanted?.[i] === id;
    const piece = found[i];
    return { text: piece === undefined ? '?' : spaced(piece), sub: show(id, 12), tone: matching ? 'good' : 'bad' };
  });
  const { cuts, rest } = longest(text, vocab);
  const truth: Chip[] = cuts.map(piece => ({ text: spaced(piece), sub: String(vocab[piece]), tone: 'warm' }));
  if (rest) truth.push({ text: spaced(rest), sub: 'no piece fits', tone: 'dim', mark: true });
  const other = !check ? '' : check.error ? 'no answer' : notNone(check) || String(check.actual).slice(0, 24);
  const sent = !check ? 'cast to see' : check.actual === 'None' ? 'None, so no toll'
    : Array.isArray(got) ? 'no pieces' : other;
  const said = !check ? 'Cast to see your cuts.'
    : !Array.isArray(got) ? 'Your spell sent ' + other + '.'
      : ids.length ? 'Your cuts, ' + coins(ids.length) + ': ' + some(ids.map((id, i) =>
        found[i] === undefined ? show(id, 12) + ', which numbers no piece' : quoted(found[i]!) + ' numbered ' + show(id, 12)), '; ') + '.'
        : 'Your spell made no cuts.';
  const truly = !check ? '' : ' Longest first: ' + (cuts.map(piece => quoted(piece) + ' numbered ' + vocab[piece]).join(', ') || 'no cuts')
    + (rest ? ', then no piece fits ' + quoted(rest) + ', so None.' : '.');
  const label = 'Passphrase ' + quoted(text) + '. Vocabulary: '
    + Object.entries(vocab).map(([piece, id]) => quoted(piece) + ' is ' + id).join(', ') + '. ' + said + truly;

  return <Frame {...props} label="Passphrases"
    detail={([args]) => <>{quoted(spaced(String(args[0])))}<br />vocab of {Object.keys(args[1] as Vocab).length}</>}
    keys="Each chip is one piece, with its number under it. One coin per chip. ␣ is a space.">
    <Tokens label={label} rows={[
      { name: 'Passphrase', items: text ? [{ text: spaced(text), tone: 'plain' }] : [], empty: 'empty' },
      {
        name: 'Your cuts' + (Array.isArray(got) ? ', ' + coins(ids.length) : ''), empty: sent,
        items: yours.length > 24 ? [...yours.slice(0, 24), { text: '…', tone: 'dim' }] : yours,
      },
      ...(check ? [{ name: 'Longest first', items: truth, empty: 'no pieces' }] : []),
      {
        name: 'Vocabulary, in listed order',
        items: Object.entries(vocab).map(([piece, id]): Chip => ({ text: spaced(piece), sub: String(id), tone: 'cool' })),
      },
    ]} />
  </Frame>;
}

export const toll: Replay = {
  score: 'tolls paid right.',
  showcase: 1,
  explain(index, cases, checks) {
    const [[text, vocab], wanted] = cases[index] as Passphrase;
    const check = checks[index];
    const got = check.value;
    const { cuts, rest } = longest(text, vocab);
    const truth = !text ? 'An empty passphrase needs no pieces, so the answer is [].'
      : wanted === null ? (cuts.length ? 'After ' + cuts.map(quoted).join(' + ') + ', no piece fits ' : 'No piece fits the front of ')
        + quoted(rest) + ', so the answer is None.'
        : 'Longest first cuts ' + quoted(text) + ' into ' + cuts.map(quoted).join(' + ') + ', numbers ' + show(wanted, 40) + '.';
    if (check.ok) return truth + ' Your spell did exactly that.';
    if (check.actual === 'None') return truth + ' Your spell sent back None.';
    if (!Array.isArray(got)) return truth + ' Your spell sent back ' + printed(check) + ', not a list of numbers.';
    const found = pieces(got, vocab);
    if (found.some(piece => piece === undefined)) return truth + ' Your spell sent back ' + printed(check) + '. Every entry should be a number from vocab.';
    return truth + (got.length ? ' Your spell sent ' + show(got, 40) + ', which stands for ' + some(found.map(piece => quoted(piece!)), ' + ') + '.'
      : ' Your spell sent back an empty list.');
  },
  View: Cuts,
};
