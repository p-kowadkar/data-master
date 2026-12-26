import { Frame, Tokens, say, show, unusable } from '../../kit';
import { printed } from '../../replay';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Grammar = Record<string, Record<string, string>>;
type Step = Record<string, number>;
const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const moves = (grammar: Grammar, state?: string): Record<string, string> =>
  state !== undefined && has(grammar, state) ? grammar[state] : {};
const choices = (names: string[]) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' or ' + names[names.length - 1];

function read([args, wanted]: Fixture) {
  const [grammar, scores] = args as [Grammar, Step[]];
  return { grammar, scores, wanted: wanted as string[] };
}
/** Follows an order through the lock. After a word the lock refuses, there is no state to go on from. */
function walk(grammar: Grammar, words: unknown[]) {
  let state: string | undefined = 'start';
  return words.map(word => {
    const at: string | undefined = state;
    const legal = moves(grammar, at);
    const ok = typeof word === 'string' && has(legal, word);
    state = ok ? legal[word as string] : undefined;
    return { word, at, ok, next: state };
  });
}
/** The spell's list. A set arrives as a list too, so the type name has to rule it out. */
const sentList = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;

function Lock(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { grammar, scores, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const mine = sent && walk(grammar, sent);
  const right = walk(grammar, wanted);
  const refused = mine?.findIndex(step => !step.ok) ?? -1;
  // The lock opens only for the wanted order. A grammar lets many others through.
  const opens = !!check?.ok && !!mine?.length && mine[mine.length - 1].next === 'done';
  const onPath = !!sent && sent.every((word, i) => i >= wanted.length || word === wanted[i]);
  const count = Math.max(1, Math.min(5, Math.max(wanted.length, sent?.length ?? 0)));
  const wide = Math.min(30, 110 / count);
  const from = 65 - wide * count / 2;
  const status = !check ? 'the order plate is blank' : !mine ? 'no order came back'
    : check.ok ? opens ? 'complete: the lock opens' : 'right: the order stops here'
      : refused >= 0 ? 'jammed at word ' + (refused + 1)
        : !onPath ? 'allowed words, but not the best'
          : sent!.length < wanted.length ? 'stopped too soon' : 'more words than steps';
  const label = 'A brass lock. ' + (!check ? 'No order yet. ' : !mine ? 'Your spell sent back no list. '
    : (sent!.length ? 'Your order: ' + sent!.slice(0, 8).map(word => show(word, 12)).join(', ') + '. ' : 'Your order is empty. ')
    + (check.ok ? opens ? 'That is the wanted order, and the lock opens. ' : 'That is the wanted order, and it stops here. '
      : refused >= 0 ? 'The lock refuses word ' + (refused + 1) + '. ' : 'The lock stays shut: ' + status + '. '))
    + 'The needed order is ' + (wanted.join(', ') || 'empty') + '.';

  const states = scores.map((_, i) => i < wanted.length ? right[i].at : right.length ? right[right.length - 1].next : 'start');
  const rows = scores.map((step, i) => {
    const legal = moves(grammar, states[i]);
    const items: Chip[] = Object.entries(step).map(([word, score]) => {
      const isMine = sent?.[i] === word;
      const isRight = i < wanted.length && wanted[i] === word;
      return {
        text: word, sub: say(score), mark: isMine,
        tone: check && isRight ? 'good' : isMine ? 'bad' : has(legal, word) ? 'cool' : 'dim',
      };
    });
    const open = Object.keys(legal).length;
    return { name: 'step ' + (i + 1) + (open ? ', lock at ' + states[i] : ', nothing can follow ' + states[i]), items };
  });
  const scored = 'Scores by step. ' + scores.map((step, i) => {
    const legal = Object.keys(moves(grammar, states[i]));
    return 'Step ' + (i + 1) + ' allows ' + (choices(legal) || 'nothing') + '. Scores: '
      + Object.entries(step).map(([word, score]) => word + ' ' + say(score)).join(', ') + '.';
  }).join(' ');

  return <Frame {...props} label="Orders" keys="Dim words are refused at that step. A ring marks your word. After a cast, teal is the word to write."
    detail={([args]) => {
      const steps = args[1] as Step[];
      const tops = steps.map(step => Object.keys(step).reduce((best, word) => step[word] > step[best] ? word : best));
      return <>model wants<br />{tops.join(' ')}</>;
    }}>
    <svg className="r7a-lock" viewBox="0 0 130 62" role="img" aria-label={label}>
      <path className="r7a-shackle" d={opens ? 'M46 17V9a19 8 0 0 1 38 0V11' : 'M46 20V13a19 9 0 0 1 38 0V20'} />
      <rect className="r7a-brass" x="6" y="18" width="118" height="30" rx="5" />
      {Array.from({ length: count }, (_, i) => {
        const step = mine?.[i];
        const state = !step ? 'empty' : !step.ok ? 'bad' : step.word === wanted[i] ? 'good' : 'warm';
        const text = !step ? '?' : typeof step.word === 'string' ? step.word.slice(0, 9) : show(step.word, 6);
        const x = from + i * wide;
        return <g key={i} className={'r7a-tumbler ' + state}>
          <rect x={x + 1} y="24" width={wide - 2} height="18" rx="3" />
          <text x={x + wide / 2} y="35" textLength={text.length * 3.3 > wide - 4 ? wide - 4 : undefined}
            lengthAdjust="spacingAndGlyphs">{text}</text>
          {state === 'bad' && <path d={'M' + (x + wide / 2 - 2) + ' 24l3 4-4 2 3 3'} />}
        </g>;
      })}
      {(sent?.length ?? 0) > count && <text className="r7a-more" x="121" y="46">+{sent!.length - count}</text>}
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y="58">{status}</text>
    </svg>
    <Tokens rows={rows} label={scored} />
  </Frame>;
}

export const lock: Replay = {
  score: 'orders come out right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, Array.isArray, 'a list of words');
    if (problem) return problem;
    const sent = sentList(check);
    if (!sent) return 'Your spell sent back ' + printed(check) + '. Return the words as a list, in order.';
    const { grammar, scores, wanted } = read(cases[index]);
    const told = 'The lock should write ' + (wanted.join(', then ') || 'nothing') + '.';
    if (check.ok) return told + ' Yours does.';
    const mine = walk(grammar, sent);
    const bad = mine.findIndex(step => !step.ok);
    if (bad >= 0) {
      const legal = Object.keys(moves(grammar, mine[bad].at));
      return told + ' Your word ' + (bad + 1) + ' is ' + show(mine[bad].word, 12) + ', and the lock refuses it there. '
        + (legal.length ? 'At that point it takes only ' + choices(legal) + '.' : 'Nothing can follow at that point.');
    }
    const other = sent.findIndex((word, i) => i < wanted.length && word !== wanted[i]);
    if (other >= 0) {
      const got = String(sent[other]);
      return told + ' At step ' + (other + 1) + ' you wrote ' + got + ' (' + (has(scores[other] ?? {}, got) ? say(scores[other][got]) : 'no score')
        + '), but ' + wanted[other] + ' (' + say(scores[other][wanted[other]]) + ') is allowed and scores higher.';
    }
    if (sent.length < wanted.length) {
      const state = walk(grammar, wanted)[sent.length].at;
      return told + (sent.length ? ' Yours stops after ' + sent.length + (sent.length === 1 ? ' word' : ' words') : ' Yours wrote nothing')
        + ', but the lock still takes '
        + choices(Object.keys(moves(grammar, state))) + ', and ' + wanted[sent.length] + ' scores highest of those.';
    }
    return told + ' Yours has more words than there are steps of scores.';
  },
  View: Lock,
};
