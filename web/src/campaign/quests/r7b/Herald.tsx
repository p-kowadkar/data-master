import { Tokens, say, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, clip, isText, plural } from './shared';

type Scores = Record<string, number>;
const own = (object: Scores, key: string) => Object.prototype.hasOwnProperty.call(object, key) ? object[key] : 0;

/** The herald's run as it should go: every step he speaks at, with the scores after bias and penalty. */
function read([args, wanted]: Fixture) {
  const [steps, bias, penalty, stop] = args as [Scores[], Scores, number, string];
  const said: { piece: string; scores: Scores; taken: string[] }[] = [];
  let heard = '';
  for (const raw of steps) {
    const taken = said.map(step => step.piece);
    const scores = Object.fromEntries(Object.entries(raw)
      .map(([piece, z]) => [piece, z + own(bias, piece) - (taken.includes(piece) ? penalty : 0)]));
    const piece = Object.keys(scores).reduce((best, next) => scores[next] > scores[best] ? next : best);
    said.push({ piece, scores, taken });
    heard += piece;
    if (heard.includes(stop)) break;
  }
  return { steps, bias, penalty, stop, said, heard, wanted: wanted as string };
}
/** The pieces the spell picked, read back from its text as far as the text reaches. */
function retrace(steps: Scores[], text: string) {
  const picks: string[] = [];
  let rest = text;
  for (const scores of steps) {
    if (!rest) break;
    const pieces = Object.keys(scores).sort((a, b) => b.length - a.length);
    const piece = pieces.find(next => next && rest.startsWith(next)) ?? pieces.find(next => next.startsWith(rest));
    if (piece === undefined) break;
    picks.push(piece);
    rest = rest.slice(piece.length);
  }
  return picks;
}
/** A line break is drawn as a sign, so it can be seen. */
const visible = (text: string) => text.replace(/\n/g, '↵');
const quote = (text: string) => {
  const shown = visible(text);
  return '“' + (shown.length > 34 ? shown.slice(0, 16) + '…' + shown.slice(-16) : shown) + '”';
};
const ending = (text: string) => !text ? 'nothing' : '“' + (text.length > 11 ? '…' + visible(text.slice(-10)) : visible(text)) + '”';
const signed = (value: number) => !value ? '' : (value > 0 ? '+' : '−') + say(Math.abs(value));
/** How much two texts share from the start. */
function common(a: string, b: string) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** The pieces on offer at each step, what the herald should say, and the message the spell delivered. */
function Speech(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { steps, bias, penalty, stop, said, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const text = isText(check) ? check!.value as string : undefined;
  const picks = text === undefined ? [] : retrace(steps, text);
  const shared = text === undefined ? 0 : common(text, wanted);
  const banned = Object.entries(bias).map(([piece, value]) => quote(piece) + ' ' + signed(value));
  const rules = 'Stop ' + quote(stop) + ', penalty ' + say(penalty)
    + (banned.length ? ', bias ' + banned.join(', ') : ', no bias') + '.';
  const label = 'The herald has ' + plural(steps.length, 'step') + ' of pieces. ' + rules + ' '
    + steps.slice(0, 12).map((scores, i) => 'Step ' + (i + 1) + ': '
      + Object.entries(scores).map(([piece, z]) => quote(piece) + ' ' + say(z)).join(', ') + '.').join(' ')
    + (!check ? ' Cast to see the message.'
      : (text === undefined ? ' Your spell delivered no text.' : ' Your message reads ' + quote(text) + '.')
        + (check.ok ? '' : ' It should read ' + quote(wanted) + '.'));
  const rows = steps.slice(0, 12).map((scores, i) => {
    const need = said[i];
    const items = Object.entries(scores).map(([piece, z]): Chip => {
      const off = need?.taken.includes(piece) ? -penalty : 0;
      return {
        text: quote(piece),
        sub: check ? say(z) + signed(own(bias, piece)) + signed(off) : say(z),
        mark: picks[i] === piece,
        tone: !need ? 'dim' : !check ? 'cool' : need.piece === piece ? 'good' : picks[i] === piece ? 'bad' : 'cool',
      };
    });
    return { name: !need ? 'after the stop' : 'step ' + (i + 1), items };
  });

  return <Stage {...props} label="Messages"
    keys="A ring marks the piece your message used. After a cast, teal is the piece he should say, with bias and penalty written beside its score."
    detail={([args]) => <>stop {quote(args[3] as string)}<br />{plural((args[0] as Scores[]).length, 'step')}, penalty {Number(args[2])}</>}
    verdict={(fixture, result) => {
      const need = ending(read(fixture).wanted);
      if (!result) return 'Needs ' + need;
      if (result.ok) return need;
      return isText(result) ? 'Sent ' + ending(result.value as string) : 'No answer';
    }}>
    <div className="r7b-herald">
      <p className="r7b-title r7b-rules">{rules}</p>
      <Tokens rows={rows} label={label} />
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
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const { steps, bias, stop, said, heard, wanted } = read(cases[index]);
    const problem = unusable(check, () => isText(check), 'the message as text');
    if (problem) return problem;
    const text = check.value as string;
    const whole = heard.includes(stop);
    const ends = whole ? 'He stops once the text holds ' + quote(stop) + ', and the message ends just before it.'
      : 'No whole ' + quote(stop) + ' ever comes, so everything he says is delivered.';
    if (check.ok) return ends;
    const picks = retrace(steps, text);
    const at = said.findIndex((step, i) => picks[i] !== undefined && picks[i] !== step.piece
      && !(step.piece.startsWith(picks[i]) || picks[i].startsWith(step.piece)));
    if (at >= 0) {
      const { piece, scores, taken } = said[at];
      const mine = picks[at];
      const why = own(bias, piece) || own(bias, mine) ? ' Add bias.get(piece, 0) to each score before picking.'
        : taken.includes(mine) ? ' Take the penalty off a piece he has already said.'
          : taken.includes(piece) ? ' The penalty comes off once, however often he said the piece.'
            : taken.join('').includes(piece) ? ' He has not said that piece yet. Its letters inside a longer word do not count.' : '';
      return 'At step ' + (at + 1) + ' he should say ' + quote(piece) + ', which scores ' + say(scores[piece]) + ' against '
        + say(scores[mine]) + ' for your ' + quote(mine) + '.' + why;
    }
    if (text.includes(stop)) return ends + ' Yours still holds ' + quote(stop) + ': the stop may be split across pieces.';
    if (text.startsWith(wanted) && text.length > wanted.length) {
      return 'The message should read ' + quote(wanted) + '. Yours carries on with ' + quote(text.slice(wanted.length)) + '. ' + ends;
    }
    if (wanted.startsWith(text)) return 'Yours is cut short. It is missing ' + quote(wanted.slice(text.length)) + ' from the end. ' + ends;
    return 'It should read ' + quote(wanted) + '. Yours reads ' + quote(text) + '.';
  },
  View: Speech,
};
