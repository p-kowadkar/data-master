import type { Fixture } from '../../../workshop/exercises';
import { Frame, Matrix, Note, Tokens, say, show, unusable } from '../../kit';
import type { Cell, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { hair, near } from './near';

const parts = ([[weights, values, family]]: Fixture) => ({
  weights: weights as number[], values: values as number[], family: family as 'encoder' | 'decoder',
});
const may = (family: string, reader: number, message: number) => family !== 'decoder' || message <= reader;
const made = (check?: WorkshopCheck) => Array.isArray(check?.value) ? check.value as unknown[] : undefined;
const upTo = (count: number) => count === 1 ? 'only message 1' : 'messages 1 to ' + count;
const join = (items: number[]) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

/** The answers a sealed encoder or decoder gives. */
function truth(weights: number[], values: number[], family: string) {
  return values.map((_, reader) => {
    const seen = values.map((_, i) => i).filter(i => may(family, reader, i));
    const total = seen.reduce((sum, i) => sum + weights[i], 0);
    return seen.reduce((sum, i) => sum + weights[i] * values[i], 0) / total;
  });
}

/** One message rewritten: a new value, and a louder voice. */
function rewrite(fixture: Fixture, message: number) {
  const { weights, values, family } = parts(fixture);
  return [weights.map((weight, i) => i === message ? weight + 3 : weight),
    values.map((value, i) => i === message ? value + 10 : value), family] as const;
}

/** For each rewritten message, the answers the player's spell gave. */
function probes(index: number, cases: Fixture[], painted?: WorkshopCheck[]) {
  if (!painted) return undefined;
  const from = cases.slice(0, index).reduce((sum, fixture) => sum + parts(fixture).values.length, 0);
  return parts(cases[index]).values.map((_, message) => made(painted[from + message]));
}

/** Which answers moved when each message was rewritten. Unknown and missing answers stay undefined. */
function heard(index: number, cases: Fixture[], checks?: WorkshopCheck[], painted?: WorkshopCheck[]) {
  const before = made(checks?.[index]);
  const after = probes(index, cases, checks && painted);
  if (!before || !after) return undefined;
  return parts(cases[index]).values.map((_, reader) => after.map(answers =>
    !answers || (before[reader] === undefined && answers[reader] === undefined) ? undefined : !near(answers[reader], before[reader])));
}

/** What one rewrite did to one answer, set against what it should have done. */
function judge(fixture: Fixture, reader: number, message: number, moved: boolean) {
  const { weights, values, family } = parts(fixture);
  const [w, v] = rewrite(fixture, message);
  const should = !near(truth(w, v, family)[reader], truth(weights, values, family)[reader]);
  return moved ? should ? 'moves' : 'leak' : should ? 'deaf' : 'still';
}

const SQUARES = {
  moves: { text: 'moves', tone: 'good', shade: .5 },
  still: { text: 'still', tone: 'dim', shade: .1 },
  leak: { text: 'leak', tone: 'bad', shade: .9, mark: true },
  deaf: { text: 'deaf', tone: 'bad', shade: .7 },
} satisfies Record<string, Cell>;

function Mask(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { weights, values, family } = parts(cases[selected]);
  const want = truth(weights, values, family);
  const got = made(checks?.[selected]);
  const moves = heard(selected, cases, checks, painted);
  const cells: Cell[][] = values.map((_, reader) => values.map((_, message): Cell => {
    if (!moves) return may(family, reader, message) ? { text: 'read', tone: 'cool', shade: .45 } : { text: 'sealed', tone: 'dim', shade: .1 };
    const moved = moves[reader][message];
    return moved === undefined ? { text: '?', tone: 'dim' } : SQUARES[judge(cases[selected], reader, message, moved)];
  }));
  const rule = 'This is ' + (family === 'encoder' ? 'an encoder: every answer may read every message.' : 'a decoder: each answer may read its own message and earlier ones.');
  const seen = moves?.map((row, reader) => {
    if (row.every(moved => moved === undefined)) return 'answer ' + (reader + 1) + ' is missing';
    const list = row.flatMap((moved, message) => moved ? [message + 1] : []);
    return 'answer ' + (reader + 1) + ' moves with ' + (list.length ? (list.length > 1 ? 'messages ' : 'message ') + join(list) : 'nothing');
  });
  return <Frame {...props} label="Dispatches"
    detail={([args]) => <>{String(args[2])}<br />{show(args[1], 18)}</>}
    keys={moves ? 'Each column rewrites one message. “leak” moved but must not. “deaf” should have moved.' : 'Rows are answers, columns are messages.'}>
    <Tokens label={'Messages: ' + (values.length ? values.map((value, i) => 'value ' + say(value) + ' with weight ' + say(weights[i])).join(', ') : 'none') + '.'}
      rows={[{ name: 'messages', items: values.map((value, i) => ({ text: say(value), sub: 'weight ' + say(weights[i]), tone: 'warm' })), empty: 'no messages' }]} />
    {values.length ? <Matrix label={rule + (seen ? ' In your spell, ' + seen.join('; ') + '.' : '')} corner={family}
      rows={values.map((_, i) => 'ans ' + (i + 1))} cols={values.map((_, i) => 'msg ' + (i + 1))} cells={cells} />
      : <Note>No messages, so there is nothing to seal.</Note>}
    <Tokens label={'Answers should be ' + show(want, 60) + '.' + (checks ? ' Your spell sent back ' + (got ? show(got, 60) : 'no list') + '.' : ' Cast to see yours.')}
      rows={[{
        name: checks ? 'your answers' : 'answers needed',
        items: want.map((value, i) => !checks ? { text: say(value), tone: 'plain' } : near(got?.[i], value)
          ? { text: show(got?.[i], 10), tone: 'good' }
          : { text: !got ? '?' : i < got.length ? show(got[i], 10) : 'none', sub: hair(got?.[i], value) ? 'a hair off' : 'need ' + say(value), tone: 'bad' }),
        empty: 'none',
      }]} />
  </Frame>;
}

export const transmission: Replay = {
  score: 'transmissions came out right.',
  samples: cases => cases.flatMap(fixture => parts(fixture).values.map((_, message) => [...rewrite(fixture, message)])),
  explain(index, cases, checks, painted) {
    const problem = unusable(checks[index], Array.isArray, 'a list with one number per position');
    if (problem) return problem;
    const { values, family } = parts(cases[index]);
    const want = cases[index][1] as number[];
    const got = checks[index].value as unknown[];
    if (checks[index].ok) {
      if (!values.length) return 'No messages, so an empty list is right.';
      return family === 'decoder' ? 'Each decoder answer used only its own message and earlier ones: ' + show(want, 60) + '.'
        : 'Each encoder answer read the whole dispatch: ' + show(want, 60) + '.';
    }
    if (got.length !== want.length) return (want.length === 1 ? 'There is 1 position here, so 1 answer'
      : 'There are ' + want.length + ' positions here, so ' + want.length + ' answers') + ' should come out. Yours sent ' + got.length + '.';
    const k = want.findIndex((value, i) => !near(got[i], value) && !hair(got[i], value));
    if (k < 0) return 'Your answers match to three decimals but are not exact. Look for a tiny extra number, such as an epsilon, in what you divide by.';
    const row = heard(index, cases, checks, painted)?.[k] ?? [];
    const find = (verdict: string) => row.findIndex((moved, message) => moved !== undefined && judge(cases[index], k, message, moved) === verdict);
    const leak = find('leak');
    const deaf = find('deaf');
    return (family === 'encoder'
      ? 'In an encoder, answer ' + (k + 1) + ' reads ' + (want.length === 1 ? 'the only message' : 'all ' + want.length + ' messages') + ' and should be '
      : 'Decoder answer ' + (k + 1) + ' may use ' + upTo(k + 1) + ', so it should be ')
      + say(want[k]) + '. Yours is ' + show(got[k]) + '.'
      + (leak >= 0 ? ' Rewriting message ' + (leak + 1) + ' moves it, so the future still leaks in.'
        : deaf >= 0 ? ' Rewriting message ' + (deaf + 1) + ' does not move it, though it should.' : '');
  },
  View: Mask,
};
