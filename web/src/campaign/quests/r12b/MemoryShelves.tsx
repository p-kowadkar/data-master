import { Tokens, answer, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Board, clip, stray } from './Cards';

type Memory = Record<string, unknown>;

const isMemory = (value: unknown): value is Memory => typeof value === 'object' && value !== null && !Array.isArray(value);
const has = (memory: Memory, key: string) => Object.prototype.hasOwnProperty.call(memory, key);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const version = (value: unknown) => typeof value === 'string' ? value : show(value, 14);
const pairs = (memory: Memory) => Object.entries(memory).map(([key, law]) => key + ' = ' + version(law)).join(', ') || 'empty';
const ids = (memory: Memory) => Object.keys(memory).join(', ') || 'nothing';

function read([[oldTasks, newTasks, forget], wanted]: Fixture) {
  return { old: oldTasks as Memory, fresh: newTasks as Memory, forget: forget as string[], right: wanted as Memory };
}

/** A card names the IDs that stayed, and says so when the IDs are right but a version is not. */
function card([, wanted]: Fixture, check?: WorkshopCheck) {
  const right = wanted as Memory;
  if (!check) return 'Keep ' + clip(ids(right));
  if (check.ok) return 'Kept ' + clip(ids(right));
  const value = check.value;
  if (!isMemory(value)) return stray(check);
  const sameIds = Object.keys(value).length === Object.keys(right).length && Object.keys(right).every(key => has(value, key));
  return sameIds ? 'Wrong version' : 'Kept ' + clip(ids(value));
}

function Shelves(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { old, fresh, forget, right } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const mine = isMemory(value) ? value : undefined;

  const shelf = (memory: Memory, tone: 'cool' | 'warm'): Chip[] => Object.entries(memory).map(([key, law]) => ({
    text: forget.includes(key) ? <s>{key}</s> : key, sub: version(law), tone,
  }));
  const verdictOn = (key: string, law: unknown) => forget.includes(key) ? 'erased!' : !has(right, key) ? 'unknown ID'
    : same(law, right[key]) ? '' : 'wrong version';
  const built: Chip[] = !mine ? [] : [
    ...Object.entries(mine).map(([key, law]): Chip => {
      const wrong = verdictOn(key, law);
      return { text: key, sub: wrong ? version(law) + ' · ' + wrong : version(law), tone: wrong ? 'bad' : 'good', mark: forget.includes(key) };
    }),
    ...Object.keys(right).filter(key => !has(mine, key)).map((key): Chip => ({ text: key, sub: 'missing', tone: 'dim' })),
  ];
  const said = !check ? 'Not cast yet.' : !mine ? 'Your spell gave no dictionary.'
    : 'Your memory: ' + (Object.entries(mine).map(([key, law]) => {
      const wrong = verdictOn(key, law);
      return key + ' = ' + version(law) + (wrong ? ' (' + wrong + ')' : '');
    }).join(', ') || 'empty') + '.' + Object.keys(right).filter(key => !has(mine, key)).map(key => ' ' + key + ' is missing.').join('');

  return <Board {...props} label="Shelves"
    keys="A struck ID is on the erase list. Coral on your shelf is wrong. A dashed chip should be there."
    verdict={card}
    detail={([args]) => {
      const [was, next, gone] = args as [Memory, Memory, string[]];
      return <>old: {Object.keys(was).join(', ') || 'none'}<br />new: {Object.keys(next).join(', ') || 'none'}<br />
        erase: {gone.join(', ') || 'none'}</>;
    }}>
    <div className="shelf-stack">
      <Tokens label={'Old shelf: ' + pairs(old) + '. New batch: ' + pairs(fresh) + '. Erase list: ' + (forget.join(', ') || 'empty')
        + '. ' + said} rows={[
        { name: 'old shelf', items: shelf(old, 'cool'), empty: 'empty' },
        { name: 'new batch', items: shelf(fresh, 'warm'), empty: 'empty' },
        { name: 'erase list', items: forget.map((key): Chip => ({ text: key, tone: 'plain' })), empty: 'no requests' },
        { name: 'your memory', items: built, empty: !check ? 'cast to fill this shelf' : mine ? 'empty' : 'no dictionary came back' },
      ]} />
    </div>
  </Board>;
}

export const shelves: Replay = {
  score: 'shelves are rebuilt right.',
  // The first hidden case, where all three lists matter. A winning cast always has it to show.
  showcase: 3,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isMemory, 'a dictionary of tasks by ID');
    if (problem) return problem;
    const { fresh, forget, right } = read(cases[index]);
    const value = check.value as Memory;
    if (check.ok) {
      const back = forget.find(key => has(fresh, key));
      return back === undefined ? 'Every ID that may stay is there at its newest version, and nothing on the erase list is.'
        : '“' + back + '” is on the erase list and arrives again in the new batch. Your memory keeps it out.';
    }
    const erased = forget.find(key => has(value, key));
    if (erased !== undefined) {
      return '“' + erased + '” is on the erase list, but your memory holds it.'
        + (has(fresh, erased) ? ' The new batch carries it too, so the erasing has to reach that copy as well.' : '');
    }
    const missing = Object.keys(right).find(key => !has(value, key));
    if (missing !== undefined) return '“' + missing + '” is not on the erase list, so it belongs in memory. Your spell left it out.';
    const stale = Object.keys(right).find(key => !same(value[key], right[key]));
    if (stale !== undefined) {
      return '“' + stale + '” should hold ' + show(right[stale]) + ', the newest version. Your memory holds ' + show(value[stale]) + '.';
    }
    return 'The memory to build is ' + show(right, 60) + '. Your spell sent ' + show(value, 60) + '.';
  },
  View: Shelves,
};
