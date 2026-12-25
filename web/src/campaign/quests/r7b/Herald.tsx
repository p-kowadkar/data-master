import { unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, capital, clip, isText, joined, plural } from './shared';

function read([args, wanted]: Fixture) {
  const [pieces, stop, cap] = args as [string[], string, number];
  const heard = pieces.slice(0, cap).join('');
  return { pieces, stop, cap, heard, at: heard.indexOf(stop), wanted: wanted as string };
}
/** A line break is drawn as a sign, so it can be seen. */
const visible = (text: string) => text.replace(/\n/g, '↵');
const quote = (text: string) => {
  const shown = visible(text);
  return '“' + (shown.length > 34 ? shown.slice(0, 16) + '…' + shown.slice(-16) : shown) + '”';
};
const ending = (text: string) => !text ? 'nothing' : '“' + (text.length > 11 ? '…' + visible(text.slice(-10)) : visible(text)) + '”';
/** The pieces that hold at least one letter of the first stop. */
function holders(pieces: string[], from: number, length: number) {
  let start = 0;
  return pieces.filter(piece => {
    const first = start;
    start += piece.length;
    return first < from + length && start > from;
  });
}
/** How much two texts share from the start. */
function common(a: string, b: string) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** The herald's pieces in the order they arrive, and the message the spell delivered. */
function Speech(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { pieces, stop, cap, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const text = isText(check) ? check!.value as string : undefined;
  const found = pieces.join('').indexOf(stop);
  const starts = pieces.map((_, i) => pieces.slice(0, i).join('').length);
  const shared = text === undefined ? 0 : common(text, wanted);
  const label = 'The herald sends ' + plural(pieces.length, 'piece') + ': ' + pieces.map(quote).join(', ') + '. The stop string is '
    + quote(stop) + ' and the cap is ' + plural(cap, 'piece') + '.'
    + (!check ? ' Cast to see the message.'
      : (text === undefined ? ' Your spell delivered no text.' : ' Your message reads ' + quote(text) + '.')
        + (check.ok ? '' : ' It should read ' + quote(wanted) + '.'));
  return <Stage {...props} label="Messages"
    keys="Gold letters spell the first stop, even across pieces. Faded pieces lie past the cap. Struck words should not be there, and a dashed box holds words left out."
    detail={([args]) => <>stop {quote(args[1] as string)}<br />cap {plural(Number(args[2]), 'piece')}</>}
    verdict={(fixture, result) => {
      const need = ending(read(fixture).wanted);
      if (!result) return 'Needs ' + need;
      if (result.ok) return need;
      return isText(result) ? 'Sent ' + ending(result.value as string) : 'No answer';
    }}>
    <div className="r7b-herald" role="group" aria-label={label}>
      <p className="r7b-title">Heard, piece by piece</p>
      <p className="r7b-pieces">
        {pieces.slice(0, 24).map((piece, i) => <span key={i} className={'r7b-piece' + (i >= cap ? ' r7b-past' : '') + (i === cap ? ' r7b-cap' : '')}>
          {piece.split('').map((letter, j) => {
            const place = starts[i] + j;
            const inStop = found >= 0 && place >= found && place < found + stop.length;
            return inStop ? <mark key={j}>{visible(letter)}</mark> : <span key={j}>{visible(letter)}</span>;
          })}
        </span>)}
      </p>
      <p className="r7b-title">Message delivered</p>
      <p className={'r7b-letter ' + (!check ? '' : check.ok ? 'r7b-sealed' : 'r7b-spoiled')}>
        {!check ? <em>not sent yet</em> : text === undefined ? <em>no message</em> : <>
          {visible(text.slice(0, shared))}
          {text.length > shared && <del>{visible(clip(text.slice(shared), 60))}</del>}
          {wanted.length > shared && <ins>{visible(wanted.slice(shared))}</ins>}
          {!text && !wanted && <em>an empty message</em>}
        </>}
      </p>
    </div>
  </Stage>;
}

export const herald: Replay = {
  score: 'messages arrive clean.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { pieces, stop, cap, heard, at, wanted } = read(cases[index]);
    const problem = unusable(check, () => isText(check), 'the message as text');
    if (problem) return problem;
    const text = check.value as string;
    const held = at < 0 ? [] : holders(pieces.slice(0, cap), at, stop.length);
    const where = at < 0 ? ''
      : held.length > 1 ? quote(stop) + ' is split over ' + joined(held.map(quote))
        : held[0] === stop ? quote(stop) + ' arrives as one piece' : quote(stop) + ' is buried in the piece ' + quote(held[0]);
    const capped = cap < pieces.length;
    const unheard = 'No whole ' + quote(stop) + (capped ? ' appears within ' + plural(cap, 'piece') : ' ever comes');
    if (check.ok) {
      return at >= 0 ? capital(where) + ', and the message ends just before it.' : unheard + ', so everything read is delivered.';
    }
    if (at >= 0 && text.startsWith(heard.slice(0, at + stop.length))) {
      return capital(where) + '. The message must end before it, but yours runs straight into it.';
    }
    const limit = at < 0 && capped ? ' Only the first ' + plural(cap, 'piece') + ' may be read.' : '';
    if (!wanted) return 'The stop comes first, so the message should be empty. Yours reads ' + quote(text) + '.';
    if (text.startsWith(wanted) && text.length > wanted.length) {
      return 'The message should read ' + quote(wanted) + '. Yours carries on with ' + quote(text.slice(wanted.length)) + '.' + limit;
    }
    if (wanted.startsWith(text)) {
      const missing = wanted.slice(text.length);
      const space = /^ +$/.test(missing);
      return 'Yours is cut short. It is missing ' + (!space ? quote(missing) : missing.length > 1 ? 'spaces' : 'a space')
        + ' from the end.' + (at < 0 && stop.startsWith(missing) ? ' ' + unheard + ', so that half stop stays.' : '');
    }
    return 'It should read ' + quote(wanted) + '. Yours reads ' + quote(text) + '.' + limit;
  },
  View: Speech,
};
