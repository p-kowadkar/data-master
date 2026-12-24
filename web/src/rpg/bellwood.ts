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
    prompt: 'The wagon left its stops in order. The first slot is [0]. Speak the last stop so Nia knows which way to turn.',
    starter: 'print(stops[0])',
    hints: ['The number in brackets picks a position. Another wagon might have fewer stops.', 'In Python, −1 counts one place back from the end. You can also calculate the last index from len(stops).'],
    answer: 'print(stops[-1])',
    victory: 'The arrow swings toward the ford. Nia finds a fresh hoofprint and the lights of a camp beyond.',
    insight: 'A list keeps things in order. Index −1 selects its last item, even as the length changes.',
  },
  tree: {
    name: 'The Hollow Tree', skill: 'Dictionary lookup', objective: 'Use the tag to recover a traveler’s name.',
    prompt: 'The names washed off the caravan tags. The tree’s register remembers who owns each one. Use the tag in Nia’s hand to look up the right name.',
    starter: 'print(owners["fox"])',
    hints: ['Look for the part of your spell that picks fox every time.', 'The variable tag holds the key. Try putting it between the brackets without quotes.'],
    answer: 'print(owners[tag])',
    victory: 'A name lights up in the bark. The traveler can sign the register again.',
    insight: 'A dictionary looks up a value by key. The same expression works when the key or the name changes.',
  },
  lamps: {
    name: 'The Lantern Shed', skill: 'Loops and conditions', objective: 'Call for oil only when a lamp is below its limit.',
    prompt: 'One reading per wagon. Say “oil” for each lamp below the limit. The other families need their sleep.',
    starter: 'for light in lamps:\n    print(light)',
    hints: ['At exactly the limit, a lantern has enough oil.', 'Within the loop, use if light < limit. Indent the print again so it runs only when that condition is true.'],
    answer: 'for light in lamps:\n    if light < limit:\n        print("oil")',
    victory: 'The right lanterns brighten. Their wagon shadows point to the toll gate.',
    insight: 'A loop visits each reading, and a condition decides whether to act. On an empty list, silence is correct.',
  },
  fare: {
    name: 'The Keeper’s Apprentice', skill: 'Function return values', objective: 'Give Pip the fare as a returned number.',
    prompt: 'A wagon costs one coin, plus two per passenger. Pip has heard the price before. He needs a number his till can use.',
    starter: 'def fare(passengers):\n    print(2 * passengers + 1)',
    hints: ['The till can read the value a function returns. Printing only writes on the scroll.', 'Use return followed by the same calculation. Keep the function header so Pip can find it.'],
    answer: 'def fare(passengers):\n    return 2 * passengers + 1',
    victory: 'The coin slot clicks. Pip tries a second wagon and pockets its ticket. He can price the convoy now.',
    insight: 'print displays a value. return passes a value back to the caller so the till can use it.',
  },
  toll: {
    name: 'The Keeper with Two Ledgers', skill: 'Sets and deduplication', objective: 'Charge each arriving wagon once and skip unknown fares.',
    prompt: 'The phantom charges the same wagon every time it appears. Follow the coins. Send back the total for distinct arriving tags that have fares.',
    starter: tollHeader + allFares,
    hints: ['Two fox entries point to one wagon. Remember which tags you already charged.', 'Start with seen = set(). Charge only if tag in fares and tag not in seen. Use seen.add(tag) after adding its fare.'],
    answer: tollHeader + '    seen = set()\n    total = 0\n    for tag in arrivals:\n        if tag in fares and tag not in seen:\n            total += fares[tag]\n            seen.add(tag)\n    return total',
    victory: 'The phantom’s books snap shut. The missing wagons roll back into camp. Nia and Pip wave you through the gate.',
    insight: 'A set remembers paid tags. Membership keeps the second copy from counting, and the fare lookup applies only to known tags.',
  },
  bakery: {
    name: 'The Baker’s Second Delivery', skill: 'Adapting a rule', objective: 'Pay for every known delivery, including repeat visits.',
    prompt: 'A familiar wagon brings bread twice. The baker pays for deliveries, so it earns the fare both times. Adapt the gate’s spell.',
    starter: '',
    hints: ['Look at the two fox entries. They represent two deliveries this time.', 'Check tag in fares. You can remove the seen set and its membership check.'],
    answer: tollHeader + allFares,
    victory: 'Every delivery earns its coins. The baker sends a warm loaf back to the inn with Nia.',
    insight: 'Removing duplicates only makes sense when they represent the same event. Here one wagon can make several deliveries.',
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
