import type { RoadReading, RoadSpell } from './magic';

export type RoadPlace = RoadSpell | 'inn' | 'camp' | 'wagon' | 'launch';
export type Clue = 'boot' | 'drawing' | 'arin' | 'lantern';
export type RoadSave = { place: RoadPlace; cleared: RoadSpell[]; clues: Clue[] };

export type RoadQuest = {
  name: string;
  skill: string;
  objective: string;
  prompt: string;
  starter: string;
  hints: [string, string];
  answer: string;
  victory: string;
  insight: string;
};

const tollHeader = 'def toll(arrivals, fares):\n';
const allFares = '    total = 0\n    for tag in arrivals:\n        if tag in fares:\n            total += fares[tag]\n    return total';
export const roadQuests: Record<RoadSpell, RoadQuest> = {
  sign: {
    name: 'The Broken Sign', skill: 'List indexing', objective: 'Read the last stop on the wagon’s list.',
    prompt: 'The sign is broken, and Nia doesn’t know which way to turn. `stops` lists where the wagon stopped, in order. Python counts from 0, so `stops[0]` is the first stop. Say the last one.',
    starter: 'print(stops[0])',
    hints: ['The number in brackets picks a place in the list. Don’t count to the end yourself, because the next wagon may have more or fewer stops.', 'Python can also count from the end. `-1` means the last item, so write `stops[-1]`.'],
    answer: 'print(stops[-1])',
    victory: 'The arrow swings toward the ford. Nia finds a fresh hoofprint and the lights of a camp beyond.',
    insight: 'A list keeps things in order. The number that picks an item is called its index. `-1` always picks the last item, however long the list is.',
  },
  tree: {
    name: 'The Hollow Tree', skill: 'Dictionary lookup', objective: 'Use the tag to recover a traveler’s name.',
    prompt: 'Rain washed the names off the caravan tags. The tree still remembers who owns each one, in `owners`. For example, `owners["fox"]` gives the name of whoever owns the fox tag. `tag` holds the tag in Nia’s hand. Say its owner’s name.',
    starter: 'print(owners["fox"])',
    hints: ['Your spell asks for fox every time, but Nia may be holding another tag.', '`tag` already holds the right word. Put it between the brackets, without quotes: `owners[tag]`.'],
    answer: 'print(owners[tag])',
    victory: 'A name lights up in the bark. The traveler can sign the register again.',
    insight: 'This kind of lookup table is called a dictionary. You give it a key, like a tag, and it gives back the value stored there, like a name.',
  },
  lamps: {
    name: 'The Lantern Shed', skill: 'Loops and conditions', objective: 'Call for oil only when a lamp is below its limit.',
    prompt: 'Some lamps are running low. `lamps` lists how much oil each one has. If a lamp has less than `limit`, say “oil”. With readings 1, 3 and 2 and a limit of 3, you would say it twice. Stay quiet for the others, because those families are asleep.',
    starter: 'for light in lamps:\n    print(light)',
    hints: ['Your spell speaks for every lamp. It should speak only for the low ones. A lamp exactly at the limit has enough oil.', 'Inside the loop, add `if light < limit:`. Under it, move four more spaces in and write `print("oil")`.'],
    answer: 'for light in lamps:\n    if light < limit:\n        print("oil")',
    victory: 'The right lanterns brighten. Their wagon shadows point to the toll gate.',
    insight: 'The loop looks at every lamp, and the `if` decides whether to speak. You will use this pair all the time. If the list is empty, the loop does nothing, and that is right.',
  },
  fare: {
    name: 'The Keeper’s Apprentice', skill: 'Function return values', objective: 'Give Pip the fare as a returned number.',
    prompt: 'Each wagon pays 1 coin, plus 2 for every passenger. So 4 passengers pay 2 × 4 + 1 = 9. Your spell says the price out loud, but Pip’s till can’t hear. It needs the number handed over.',
    starter: 'def fare(passengers):\n    print(2 * passengers + 1)',
    hints: ['`print` only writes on the scroll. To hand a number back to whoever asked for it, a function uses `return`.', 'Keep the first line. On the second, write `return` and then the same sum: `return 2 * passengers + 1`.'],
    answer: 'def fare(passengers):\n    return 2 * passengers + 1',
    victory: 'The coin slot clicks. Pip tries a second wagon and pockets its ticket. He can price the convoy now.',
    insight: 'A function is a named piece of code that others can use. `print` shows a value to people. `return` hands it back to the code that asked, so that code can keep working with it.',
  },
  toll: {
    name: 'The Keeper with Two Ledgers', skill: 'Sets and deduplication', objective: 'Charge each arriving wagon once and skip unknown fares.',
    prompt: 'The phantom charges a wagon again each time its tag comes up. `arrivals` lists the tags, and `fares` holds the price for each tag. If fox costs 3 and comes up twice, it should still pay just 3. Return the total, charging each wagon once. Skip any tag that has no fare.',
    starter: tollHeader + allFares,
    hints: ['Fox comes up twice, but it is one wagon. Your spell needs to remember which tags have already paid.', 'Before the loop, write `seen = set()`. Charge only `if tag in fares and tag not in seen`. After you add the fare, write `seen.add(tag)`.'],
    answer: tollHeader + '    seen = set()\n    total = 0\n    for tag in arrivals:\n        if tag in fares and tag not in seen:\n            total += fares[tag]\n            seen.add(tag)\n    return total',
    victory: 'The phantom’s books snap shut. The missing wagons roll back into camp. Nia and Pip wave you through the gate.',
    insight: 'A set is a bag that holds each thing only once. It is quick to ask whether something is already in it. That makes it perfect for skipping copies.',
  },
  bakery: {
    name: 'The Baker’s Second Delivery', skill: 'Adapting a rule', objective: 'Pay for every known delivery, including repeat visits.',
    prompt: 'This time a wagon brings bread twice, and the baker pays for every delivery. If fox earns 3 and comes twice, it gets 6. Here is your spell from the gate. Change it so repeat visits count too.',
    starter: '',
    hints: ['Fox comes up twice again. This time that means two deliveries, so both should be paid.', 'You don’t need `seen` any more. Take it out, and keep only `if tag in fares`.'],
    answer: tollHeader + allFares,
    victory: 'Every delivery earns its coins. The baker sends a warm loaf back to the inn with Nia.',
    insight: 'Skip copies only when they stand for the same thing. At the gate, two fox tags were one wagon. At the bakery, they are two deliveries. So first ask what a repeat means.',
  },
};
roadQuests.bakery.starter = roadQuests.toll.answer;

export const locations: Record<RoadPlace, string> = {
  inn: 'Emberfall Inn', sign: 'Bellwood Road', tree: 'The Hollow Tree', camp: 'Caravan Camp',
  lamps: 'The Lantern Shed', fare: 'Pip’s Till', toll: 'The Bellwood Toll Gate',
  wagon: 'The Hidden Wagon', bakery: 'Emberfall Bakery', launch: 'The Launch House',
};

export const initialCases = {
  sign: { stops: ['inn', 'oak', 'ford'] },
  tree: { owners: { fox: 'Nia', owl: 'Pip' }, tag: 'owl' },
  lamps: { lamps: [1, 3, 2, 5], limit: 3 },
  fare: { passengers: 4 },
  toll: { arrivals: ['fox', 'owl', 'fox'], fares: { fox: 3, owl: 9 } },
  bakery: { arrivals: ['fox', 'owl', 'fox'], fares: { fox: 3, owl: 9 } },
} satisfies Record<RoadSpell, RoadReading['values']>;

export function isRoadSpell(place: string): place is RoadSpell {
  return Object.prototype.hasOwnProperty.call(roadQuests, place);
}

export function canTravel(place: RoadPlace, road: RoadSave) {
  if (place === 'inn' || place === 'sign') return true;
  if (place === 'wagon') return road.cleared.includes('sign') && road.clues.includes('drawing') && road.clues.includes('arin');
  if (place === 'launch' || place === 'bakery') return road.cleared.includes('toll');
  return road.cleared.includes('sign');
}

export function explainRoad(id: RoadSpell, reading: RoadReading) {
  if (reading.issue) return reading.issue;
  if (reading.ok) return 'That worked on this wagon.';
  const { actual, target, values, spoken } = reading;
  if (id === 'sign') return 'The arrow says ' + (actual || 'nothing') + '. Nia needs the last stop, ' + target + '.';
  if (id === 'tree') return 'The ' + values.tag + ' tag belongs to ' + target + '. Use the current tag as the key.';
  if (id === 'lamps') {
    const calls = typeof actual === 'string' && actual ? actual.split('\n') : [];
    const need = typeof target === 'string' && target ? target.split('\n').length : 0;
    if (calls.some(call => call !== 'oil')) return 'Say “oil” once per lamp that needs it. The reading itself is only a clue.';
    return 'You made ' + calls.length + ' oil calls. For these readings we need ' + need + '. Check every reading against ' + values.limit + '.';
  }
  if (actual === null) return spoken
    ? 'The scroll said ' + spoken + '. The till received nothing. Give it a number with return.'
    : 'Pip received no number. Return the total from your function.';
  if (typeof actual !== 'number') return 'Pip needs the fare as a whole number.';
  if (id === 'toll' && actual > Number(target)) return 'The ledger asked for ' + actual + ' coins. This convoy owes ' + target + '. Look for a tag that got charged twice or a wagon that never arrived.';
  if (id === 'bakery' && actual < Number(target)) return 'The baker owes ' + target + ' coins. Your spell paid only ' + actual + '. Two visits from the same wagon both count.';
  return 'Pip expected ' + target + ' coins for these inputs. Check how your spell got ' + actual + '.';
}
