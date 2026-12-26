import { Frame, Tokens, list, num, show, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';

type Call = [number, string, string];
type Levers = Record<string, string[]>;

const and = (names: string[]) => names.length < 2 ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
const tag = (id: number) => '#' + id;
const clip = (text: string) => text.length > 24 ? text.slice(0, 23) + '…' : text;

function read([inputs, expected]: Fixture) {
  const calls = inputs[0] as Call[];
  const levers = inputs[1] as Levers;
  const log = inputs[2] as number[];
  const wanted = expected as number[];
  const offered = (tool: string) => Object.prototype.hasOwnProperty.call(levers, tool);
  const valid = ([, tool, target]: Call) => offered(tool) && levers[tool].includes(target);
  /** The row whose request should move a lever, for each id that should be sent. */
  const due = new Map(wanted.map(id => [id, calls.findIndex(call => call[0] === id && valid(call))]));
  return { calls, levers, log, wanted, offered, valid, due };
}

/** How many times each row's lever moved. A second copy of an id goes to the next row that carries it. */
function moves({ calls, due }: ReturnType<typeof read>, sent: number[]) {
  const times = calls.map(() => 0);
  const seen = new Map<number, number>();
  sent.forEach(id => {
    const rows = calls.flatMap((call, i) => call[0] === id ? [i] : []);
    if (!rows.length) return;
    const first = due.get(id) ?? rows[0];
    const order = [first, ...rows.filter(row => row !== first)];
    const turn = seen.get(id) ?? 0;
    times[order[turn % order.length]]++;
    seen.set(id, turn + 1);
  });
  return times;
}

function fault(story: ReturnType<typeof read>, sent: number[]) {
  const { calls, log, wanted, offered, valid } = story;
  const again = sent.find(id => log.includes(id));
  if (again !== undefined) return 'Your spell sent ' + tag(again) + ' again, though the log says it was already carried out.';
  const stranger = sent.find(id => !calls.some(call => call[0] === id));
  if (stranger !== undefined) return 'Your spell sent ' + tag(stranger) + ', which is not one of the requests.';
  const bad = sent.find(id => !calls.some(call => call[0] === id && valid(call)));
  if (bad !== undefined) {
    const [, tool, target] = calls.find(call => call[0] === bad)!;
    return offered(tool) ? tag(bad) + ' aims ' + tool + ' at ' + target + ', which is not on ' + tool + '’s own list.'
      : tag(bad) + ' asks for ' + tool + ', a tool that is not on offer.';
  }
  const twice = sent.find((id, i) => sent.indexOf(id) !== i);
  if (twice !== undefined) {
    const refused = calls.find(call => call[0] === twice && !valid(call));
    return 'Your spell sent ' + tag(twice) + ' twice. ' + (refused ? 'Refuse ' + refused[1] + ' to ' + refused[2] + ' and send only the corrected call.'
      : 'A retry keeps its id so that you can catch it.');
  }
  const held = wanted.find(id => !sent.includes(id));
  if (held !== undefined) return 'Your spell held ' + tag(held) + ', which names an offered tool and a listed target and has not been carried out.';
  return 'The ids are right, but send them in the order the requests arrived.';
}

function Box(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const story = read(cases[selected]);
  const { calls, levers, log, due } = story;
  const check = checks?.[selected];
  const answered = Array.isArray(check?.value);
  const sent = list(check?.value).map(num).filter(Number.isFinite);
  const times = moves(story, sent);
  const rows = calls.map((call, i) => {
    const [id] = call;
    const should = due.get(id) === i ? 1 : 0;
    const right = times[i] === should;
    const word = !answered ? (log.includes(id) ? 'in the log' : 'waiting')
      : times[i] > 1 ? 'moved ' + times[i] + ' times' : times[i] === 1 ? 'moved'
        : log.includes(id) ? 'left alone' : 'held';
    return { call, word, moved: times[i] > 0, shade: !answered ? 'cool' : !right ? 'bad' : times[i] ? 'good' : 'dim' };
  });
  const asked = calls.map(([id, tool, target]) => tag(id) + ' ' + tool + ' to ' + target).join(', ') || 'none';
  const label = 'Requests: ' + asked + '. '
    + (answered ? rows.map(row => tag(row.call[0]) + ' ' + row.word).join(', ') + '.' : 'No levers have moved.');
  const height = Math.max(1, rows.length) * 22 + 4;

  return <Frame {...props} label="Requests to the levers" detail={([args]) => <>{(args[0] as Call[]).map(call => tag(call[0])).join(' ') || 'no requests'}
    <br />log: {(args[2] as number[]).map(tag).join(' ') || 'empty'}</>}
    keys="A tipped lever moved. Teal moved rightly, coral is wrong, and dim was rightly left alone.">
    <svg className="lever-frame" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      {!rows.length && <text className="lever-name" x="4" y="15">no requests tonight</text>}
      {rows.map(({ call: [id, tool, target], word, moved, shade }, i) => <g key={i} className={'lever-row tone-' + shade}
        transform={'translate(0 ' + (i * 22 + 2) + ')'}>
        <rect x="1" y="1" width="128" height="19" rx="3" />
        <text className="lever-name" x="5" y="9">{clip(tag(id) + ' ' + tool + ' → ' + target)}</text>
        <text className="lever-word" x="5" y="17">{word}</text>
        <path className="lever-slot" d="M106 16h17" />
        <path className="lever-arm" d={moved ? 'M114.5 16l7 -11' : 'M114.5 16l-7 -11'} />
        <circle cx={moved ? 121.5 : 107.5} cy="5" r="2.6" />
      </g>)}
    </svg>
    <Tokens label={'Levers on offer: ' + Object.entries(levers).map(([tool, targets]) => tool + ' to ' + and(targets)).join('; ')
      + '. Already carried out: ' + (log.map(tag).join(', ') || 'nothing') + '.'} rows={[
      { name: 'levers on offer', items: Object.entries(levers).map(([tool, targets]) => ({ text: tool, sub: targets.join(', '), tone: 'plain' })) },
      { name: 'already in the log', empty: 'nothing yet', items: log.map(id => ({ text: tag(id), tone: 'warm' })) },
    ]} />
  </Frame>;
}

export const levers: Replay = {
  score: 'nights go by without a wrong lever.',
  explain(index, cases, checks) {
    const story = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.every(id => typeof id === 'number'), 'a list of request ids');
    if (problem) return problem;
    const sent = check.value as number[];
    if (check.ok) return sent.length ? 'Sent ' + and(sent.map(tag)) + ', once each. Everything else was rightly left alone.'
      : 'Nothing here was safe and new, so no lever moved.';
    return fault(story, sent) + ' Your spell sent ' + show(sent, 40) + '.';
  },
  View: Box,
};
