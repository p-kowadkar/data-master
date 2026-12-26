import { Tokens, answer, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Board, clip, stray } from './Cards';

type Memory = Record<string, unknown>;
type Parcel = [Memory, string[]];

const isMemory = (value: unknown): value is Memory => typeof value === 'object' && value !== null && !Array.isArray(value);
const has = (memory: Memory, key: string) => Object.prototype.hasOwnProperty.call(memory, key);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const version = (value: unknown) => typeof value === 'string' ? value : show(value, 14);
const pairs = (memory: Memory) => Object.entries(memory).map(([key, law]) => key + ' = ' + version(law)).join(', ') || 'empty';
const ids = (memory: Memory) => Object.keys(memory).join(', ') || 'nothing';

function read([[oldTasks, parcels, drills], wanted]: Fixture) {
  return { old: oldTasks as Memory, parcels: parcels as Parcel[], drills: drills as string[], right: wanted as Memory };
}
/** The first parcel, counting from 0, whose erase list names the ID, or -1. */
const asked = (parcels: Parcel[], key: string) => parcels.findIndex(([, forget]) => forget.includes(key));
/** A later parcel that carries the ID again after it was asked to go, or -1. */
const returns = (parcels: Parcel[], key: string) => {
  const from = asked(parcels, key);
  return from < 0 ? -1 : parcels.findIndex(([fresh], i) => i >= from && has(fresh, key));
};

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
  const { old, parcels, drills, right } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const mine = isMemory(value) ? value : undefined;

  const verdictOn = (key: string, law: unknown) => asked(parcels, key) >= 0 ? 'erased!' : !has(right, key) ? 'unknown ID'
    : same(law, right[key]) ? '' : drills.includes(key) ? 'drill overwritten' : 'wrong version';
  const built: Chip[] = !mine ? [] : [
    ...Object.entries(mine).map(([key, law]): Chip => {
      const wrong = verdictOn(key, law);
      return { text: key, sub: wrong ? version(law) + ' · ' + wrong : version(law), tone: wrong ? 'bad' : 'good', mark: drills.includes(key) };
    }),
    ...Object.keys(right).filter(key => !has(mine, key)).map((key): Chip => ({ text: key, sub: 'missing', tone: 'dim' })),
  ];
  const said = !check ? 'Not cast yet.' : !mine ? 'Your spell gave no dictionary.'
    : 'Your memory: ' + (Object.entries(mine).map(([key, law]) => {
      const wrong = verdictOn(key, law);
      return key + ' = ' + version(law) + (wrong ? ' (' + wrong + ')' : '');
    }).join(', ') || 'empty') + '.' + Object.keys(right).filter(key => !has(mine, key)).map(key => ' ' + key + ' is missing.').join('');
  const arrived = parcels.map(([fresh, forget], i) => ' Parcel ' + (i + 1) + ': ' + pairs(fresh) + ', erase '
    + (forget.join(', ') || 'nothing') + '.').join('');

  return <Board {...props} label="Shelves"
    keys="A marked chip is a drill. A struck ID is being erased. Coral on your shelf is wrong. A dashed chip should be there."
    verdict={card}
    detail={([args]) => {
      const [was, next, kept] = args as [Memory, Parcel[], string[]];
      return <>old: {Object.keys(was).join(', ') || 'none'}<br />{next.length === 1 ? '1 parcel' : next.length + ' parcels'}<br />
        drills: {kept.join(', ') || 'none'}</>;
    }}>
    <div className="shelf-stack">
      <Tokens label={'Old shelf: ' + pairs(old) + '. Drills: ' + (drills.join(', ') || 'none') + '.' + arrived + ' ' + said} rows={[
        {
          name: 'old shelf', empty: 'empty',
          items: Object.entries(old).map(([key, law]): Chip => ({ text: key, sub: version(law), tone: 'cool', mark: drills.includes(key) })),
        },
        ...parcels.map(([fresh, forget], i) => ({
          name: 'parcel ' + (i + 1), empty: 'empty',
          items: [
            ...Object.entries(fresh).map(([key, law]): Chip => ({ text: key, sub: version(law), tone: 'warm' })),
            ...forget.map((key): Chip => ({ text: <s>{key}</s>, sub: 'erase', tone: 'plain' })),
          ],
        })),
        { name: 'your memory', items: built, empty: !check ? 'cast to fill this shelf' : mine ? 'empty' : 'no dictionary came back' },
      ]} />
    </div>
  </Board>;
}

export const shelves: Replay = {
  score: 'shelves are rebuilt right.',
  // The first hidden case, where a drill and an erased ID both come round again. A winning cast always has it to show.
  showcase: 3,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isMemory, 'a dictionary of tasks by ID');
    if (problem) return problem;
    const { old, parcels, drills, right } = read(cases[index]);
    const value = check.value as Memory;
    const named = parcels.flatMap(([, forget]) => forget);
    if (check.ok) {
      const back = named.find(key => returns(parcels, key) >= 0);
      if (back !== undefined) {
        return '“' + back + '” was asked to go, and parcel ' + (returns(parcels, back) + 1) + ' carries it. Your memory keeps it out.';
      }
      const held = drills.find(key => has(right, key) && parcels.some(([fresh]) => has(fresh, key) && !same(fresh[key], right[key])));
      return held === undefined ? 'Every ID that may stay is there at the right version, and nothing on an erase list is.'
        : '“' + held + '” is a drill, so a later version does not replace it. It still reads ' + show(right[held]) + '.';
    }
    const erased = named.find(key => has(value, key));
    if (erased !== undefined) {
      return 'Parcel ' + (asked(parcels, erased) + 1) + ' asks to erase “' + erased + '”, but your memory holds it.'
        + (returns(parcels, erased) > asked(parcels, erased) ? ' A later parcel carries it again, so the erase list has to outlive that update.'
          : returns(parcels, erased) >= 0 ? ' The same parcel carries it too, so the erasing has to reach that copy.' : '');
    }
    const missing = Object.keys(right).find(key => !has(value, key));
    if (missing !== undefined) return 'No parcel asks to erase “' + missing + '”, so it belongs in memory. Your spell left it out.';
    const stale = Object.keys(right).find(key => !same(value[key], right[key]));
    if (stale !== undefined) {
      const drill = drills.includes(stale) && (has(old, stale) || parcels.some(([fresh]) => has(fresh, stale)));
      return '“' + stale + '” should hold ' + show(right[stale]) + (drill ? ', the first version held, because it is a drill.'
        : ', the newest version.') + ' Your memory holds ' + show(value[stale]) + '.';
    }
    return 'The memory to build is ' + show(right, 60) + '. Your spell sent ' + show(value, 60) + '.';
  },
  View: Shelves,
};
