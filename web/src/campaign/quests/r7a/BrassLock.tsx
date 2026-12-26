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
  const [grammar, scores, gates] = args as [Grammar, Step[], string[]];
  const [words, verdict] = wanted as [string[], string];
  return { grammar, scores, gates, words, verdict };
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
/** The spell's words and verdict, as far as it sent them. A set arrives as a list too, so the type name has to rule it out. */
function sentPair(check?: WorkshopCheck) {
  const pair = Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : [];
  return {
    sent: pair.length === 2 && Array.isArray(pair[0]) ? pair[0] as unknown[] : undefined,
    said: pair.length === 2 && typeof pair[1] === 'string' ? pair[1] : undefined,
  };
}

function Lock(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { grammar, scores, gates, words, verdict } = read(cases[selected]);
  const check = checks?.[selected];
  const { sent, said } = sentPair(check);
  const mine = sent && walk(grammar, sent);
  const right = walk(grammar, words);
  const refused = mine?.findIndex(step => !step.ok) ?? -1;
  // The lock opens only for a finished order through a gate that is open.
  const opens = !!check?.ok && verdict === 'send';
  const onPath = !!sent && sent.every((word, i) => i >= words.length || word === words[i]);
  const count = Math.max(1, Math.min(5, Math.max(words.length, sent?.length ?? 0)));
  const wide = Math.min(30, 110 / count);
  const from = 65 - wide * count / 2;
  const status = !check ? 'the order plate is blank' : !mine || said === undefined ? 'no words and verdict came back'
    : check.ok ? verdict === 'send' ? 'right: the lock opens' : verdict === 'closed' ? 'right: hold it, gate shut' : 'right: hold it, unfinished'
      : refused >= 0 ? 'jammed at word ' + (refused + 1)
        : !onPath ? 'allowed words, but not the best'
          : sent!.length < words.length ? 'stopped too soon'
            : sent!.length > words.length ? 'more words than steps' : 'right words, wrong verdict';
  const label = 'A brass lock. ' + (!check ? 'No order yet. ' : !mine ? 'Your spell sent back no list of words. '
    : (sent!.length ? 'Your order: ' + sent!.slice(0, 8).map(word => show(word, 12)).join(', ') + '. ' : 'Your order is empty. ')
    + (said === undefined ? 'No verdict came with it. ' : 'Your verdict: ' + show(said, 14) + '. ')
    + (check.ok ? opens ? 'That is right, and the lock opens. ' : 'That is right, and the order is held. '
      : refused >= 0 ? 'The lock refuses word ' + (refused + 1) + '. ' : 'The lock stays shut: ' + status + '. '))
    + 'Gates open tonight: ' + (gates.join(', ') || 'none') + '. The needed order is ' + (words.join(', ') || 'empty')
    + ', with the verdict ' + verdict + '.';

  const states = scores.map((_, i) => i < words.length ? right[i].at : right.length ? right[right.length - 1].next : 'start');
  const rows = scores.map((step, i) => {
    const legal = moves(grammar, states[i]);
    const items: Chip[] = Object.entries(step).map(([word, score]) => {
      const isMine = sent?.[i] === word;
      const isRight = i < words.length && words[i] === word;
      return {
        text: word, sub: say(score), mark: isMine,
        tone: check && isRight ? 'good' : isMine ? 'bad' : has(legal, word) ? 'cool' : 'dim',
      };
    });
    const open = Object.keys(legal).length;
    return {
      name: 'step ' + (i + 1) + (i === 1 && open ? ', the gate' : '')
        + (open ? ', lock at ' + states[i] : ', nothing can follow ' + states[i]), items,
    };
  });
  const gateRow = { name: 'gates open tonight', items: gates.map((gate): Chip => ({ text: gate, tone: 'warm' })), empty: 'none' };
  const scored = 'Gates open tonight: ' + (gates.join(', ') || 'none') + '. Scores by step. ' + scores.map((step, i) => {
    const legal = Object.keys(moves(grammar, states[i]));
    return 'Step ' + (i + 1) + ' allows ' + (choices(legal) || 'nothing') + '. Scores: '
      + Object.entries(step).map(([word, score]) => word + ' ' + say(score)).join(', ') + '.';
  }).join(' ');

  return <Frame {...props} label="Orders"
    keys="Dim words are refused at that step. A ring marks your word. After a cast, teal is the word to write. The stamp is your verdict."
    detail={([args]) => {
      const steps = args[1] as Step[];
      const open = args[2] as string[];
      const tops = steps.map(step => Object.keys(step).reduce((best, word) => step[word] > step[best] ? word : best));
      return <>model wants<br />{tops.join(' ')}<br />open: {open.join(' ') || 'none'}</>;
    }}>
    <svg className="r7a-lock" viewBox="0 0 130 62" role="img" aria-label={label}>
      <path className="r7a-shackle" d={opens ? 'M46 17V9a19 8 0 0 1 38 0V11' : 'M46 20V13a19 9 0 0 1 38 0V20'} />
      <rect className="r7a-brass" x="6" y="18" width="118" height="30" rx="5" />
      {Array.from({ length: count }, (_, i) => {
        const step = mine?.[i];
        const state = !step ? 'empty' : !step.ok ? 'bad' : step.word === words[i] ? 'good' : 'warm';
        const text = !step ? '?' : typeof step.word === 'string' ? step.word.slice(0, 9) : show(step.word, 6);
        const x = from + i * wide;
        return <g key={i} className={'r7a-tumbler ' + state}>
          <rect x={x + 1} y="24" width={wide - 2} height="18" rx="3" />
          <text x={x + wide / 2} y="35" textLength={text.length * 3.3 > wide - 4 ? wide - 4 : undefined}
            lengthAdjust="spacingAndGlyphs">{text}</text>
          {state === 'bad' && <path d={'M' + (x + wide / 2 - 2) + ' 24l3 4-4 2 3 3'} />}
        </g>;
      })}
      {count > 1 && <text className="r7a-more" x={from + wide * 1.5} y="46.5">gate</text>}
      {(sent?.length ?? 0) > count && <text className="r7a-more" x="121" y="46">+{sent!.length - count}</text>}
      {said !== undefined && <g className={'r7a-stamp ' + (said === verdict ? 'right' : 'missed')}>
        <rect x="90" y="3" width="36" height="12" rx="2" />
        <text x="108" y="11" textLength={said.length > 9 ? 32 : undefined} lengthAdjust="spacingAndGlyphs">{said.slice(0, 12)}</text>
      </g>}
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y="58">{status}</text>
    </svg>
    <Tokens rows={[gateRow, ...rows]} label={scored} />
  </Frame>;
}

export const lock: Replay = {
  score: 'orders are handled right.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'a pair: [words, verdict]');
    if (problem) return problem;
    const { sent, said } = sentPair(check);
    if (!sent || said === undefined) {
      return 'Your spell sent back ' + printed(check) + '. Return [words, verdict]: a list of words, then "send", "closed" or "unfinished".';
    }
    const { grammar, scores, words, verdict } = read(cases[index]);
    const told = 'The lock should write ' + (words.join(', then ') || 'nothing') + ' and report ' + verdict + '.';
    if (check.ok) return told + ' Yours does.';
    const mine = walk(grammar, sent);
    const bad = mine.findIndex(step => !step.ok);
    if (bad >= 0) {
      const legal = Object.keys(moves(grammar, mine[bad].at));
      return told + ' Your word ' + (bad + 1) + ' is ' + show(mine[bad].word, 12) + ', and the lock refuses it there. '
        + (legal.length ? 'At that point it takes only ' + choices(legal) + '.' : 'Nothing can follow at that point.');
    }
    const other = sent.findIndex((word, i) => i < words.length && word !== words[i]);
    if (other >= 0) {
      const got = String(sent[other]);
      return told + ' At step ' + (other + 1) + ' you wrote ' + got + ' (' + (has(scores[other] ?? {}, got) ? say(scores[other][got]) : 'no score')
        + '), but ' + words[other] + ' (' + say(scores[other][words[other]]) + ') is allowed and scores higher. The mask follows the grammar only.';
    }
    const right = walk(grammar, words);
    const end = right.length ? right[right.length - 1].next : 'start';
    if (sent.length < words.length) {
      return told + (sent.length ? ' Yours stops after ' + sent.length + (sent.length === 1 ? ' word' : ' words') : ' Yours wrote nothing')
        + ', but the lock still takes ' + choices(Object.keys(moves(grammar, right[sent.length].at)))
        + ', and ' + words[sent.length] + ' scores highest of those.';
    }
    if (sent.length > words.length) return told + ' Yours has more words than there are steps of scores.';
    if (verdict === 'unfinished') {
      return told + ' The words are right, but they stop in the state ' + end + ', not done. '
        + (Object.keys(moves(grammar, end)).length ? 'The steps ran out first.' : 'Nothing can follow there, and that is not the same as finished.')
        + ' Yours says ' + show(said, 14) + '.';
    }
    if (verdict === 'closed') {
      return told + ' The order is well formed, but it names the ' + words[1]
        + ' gate, and open_gates does not list it. The grammar only checks the shape. Yours says ' + show(said, 14) + '.';
    }
    return told + ' The order reaches done and the ' + words[1] + ' gate is open. Yours says ' + show(said, 14) + '.';
  },
  View: Lock,
};
