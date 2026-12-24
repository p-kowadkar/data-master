export type Field = { label: string; options: string[] };
export type Reading = { pass: boolean; result: string; reason: string };
export type Trial = {
  lesson: string; name: string; scene: string; target: string;
  evidence: string[]; fields: Field[]; hint: string;
  check: (selected: number[]) => Reading;
};

const field = (label: string, options: (string | number)[]): Field => ({ label, options: options.map(String) });
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const fmt = (value: number) => String(Number(value.toFixed(3)));
const answer = (pass: boolean, result: string, reason: string): Reading => ({ pass, result, reason });

export function random(seed: number) {
  let state = seed >>> 0;
  return (length: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * length);
  };
}

function lanterns(roll: ReturnType<typeof random>, phase: number): Trial {
  const offset = 1 + roll(4);
  const readings = Array.from({ length: 3 + roll(3) }, () => 1 + roll(9));
  const goal = readings.map(value => phase > 1 ? Math.max(0, value - offset) : value + offset);
  const options = ['Add ' + offset, 'Subtract ' + offset + ' and clamp at zero', 'Append ' + offset];
  return {
    lesson: '0.1', name: phase > 1 ? 'The Overflow Gate' : 'The Lantern Array',
    scene: phase > 1 ? 'Oil is spilling. The keeper changes the rule.' : 'The lamps fade as the party reaches the road.',
    target: phase > 1 ? 'Remove ' + offset + ' units from each lamp without a negative reading.' : 'Give each lamp ' + offset + ' extra units of oil.',
    evidence: ['Lamp oil · ' + readings.join(', ')],
    fields: [field('Array operation', options)],
    hint: 'The number of lamps stays fixed. Apply the change at every position.',
    check: ([operation]) => {
      const transformed = operation === 2 ? [...readings, offset]
        : readings.map(value => operation === 0 ? value + offset : Math.max(0, value - offset));
      const pass = transformed.length === goal.length && transformed.every((value, index) => value === goal[index]);
      return answer(pass, 'The gauges read ' + transformed.join(', ') + '.',
        pass ? 'The same operation worked on each reading.' : 'Compare each gauge with the new rule. One append changes the length instead.');
    },
  };
}

function vectors(roll: ReturnType<typeof random>, phase: number): Trial {
  const first = Array.from({ length: 2 }, () => 1 + roll(3));
  const second = [-1 - roll(2), 1 + roll(3)];
  const degrees = ['−2', '−1', '0', '1', '2', '3'];
  const x = roll(4) - 1;
  const y = roll(4) - 1;
  const goals = [first[0] * x + first[1] * y, second[0] * x + second[1] * y];
  return {
    lesson: '1.1', name: phase > 1 ? 'The Crosswind Gate' : 'The Vector Gate',
    scene: 'Nia needs both receivers to agree before steering the skiff.',
    target: 'Choose an east and north component that hits both signal targets.',
    evidence: ['Pier ' + first.join(', ') + ' needs ' + goals[0], 'Bank ' + second.join(', ') + ' needs ' + goals[1]],
    fields: [field('East', degrees), field('North', degrees)],
    hint: 'Multiply the matching coordinates and add. The two receivers give two equations.',
    check: ([east, north]) => {
      const observed = [first, second].map(([a, b]) => a * (east - 2) + b * (north - 2));
      const pass = observed[0] === goals[0] && observed[1] === goals[1];
      return answer(pass, 'Pier ' + observed[0] + ' · bank ' + observed[1] + '.', pass
        ? 'Both dot products match. The skiff follows the true route.' : 'The pier and bank must agree on the same vector.');
    },
  };
}

function forecasts(roll: ReturnType<typeof random>, phase: number): Trial {
  const scores = Array.from({ length: 5 }, (_, index) => 91 - 16 * index - roll(9));
  const marked = phase >= 2 ? [false, true, false, true, false] : [true, false, true, false, false];
  const last = marked.lastIndexOf(true);
  const capacity = last + 1 + roll(1 + Number(phase === 0));
  const thresholds = [96, ...scores, 0];
  return {
    lesson: '2.6', name: phase > 1 ? 'Winter’s Second Wave' : 'The Last Blankets',
    scene: 'Volunteers can cover only a few farms before the frost settles.',
    target: 'Cover every farm that freezes using at most ' + capacity + ' blankets in this replay.',
    evidence: scores.map((score, i) => 'Farm ' + (i + 1) + ' · ' + score + '% alert · actual ' + (marked[i] ? 'frost' : 'safe')),
    fields: [field('Alert threshold (%)', thresholds)],
    hint: 'Count true positives and blankets separately. The cutoff must include the lowest-scored frost.',
    check: ([choice]) => {
      const covered = scores.map(score => score >= thresholds[choice]);
      const used = covered.filter(Boolean).length;
      const rescued = covered.filter((wasCovered, i) => wasCovered && marked[i]).length;
      const pass = used <= capacity && rescued === 2;
      return answer(pass, rescued + '/2 farms rescued · ' + used + '/' + capacity + ' blankets used.',
        pass ? 'The threshold met the rescue and resource goals.' : 'Look for the lowest-scored real frost and check what it costs to include it.');
    },
  };
}

function wards(roll: ReturnType<typeof random>, phase: number): Trial {
  const pairs = [[0, 0], [0, 1], [1, 0], [1, 1]];
  const flipped = phase === 3 || (phase < 2 && roll(4) === 3);
  const target = pairs.map(([x, y]) => Number((x === y) === flipped));
  return {
    lesson: '3.1', name: phase > 1 ? 'Traptrix Turns the Visor' : 'Traptrix’s Echo',
    scene: 'Each stone carries two lamps. The visor must learn which pattern marks a trap.',
    target: 'Classify all four pairs correctly with a circuit that survives the reveal.',
    evidence: pairs.map((pair, i) => pair.join(', ') + ' · ' + (target[i] ? 'trap' : 'clear')),
    fields: [field('Circuit', ['One linear threshold', 'Two threshold features']), field('Trigger', ['Feature fires', 'Invert result'])],
    hint: 'Two thresholds can isolate the middle sum of 1. Inversion swaps trap and clear.',
    check: ([hidden, flip]) => {
      const scores = pairs.map(([x, y]) => hidden ? Number(x + y >= 1) - Number(x + y >= 2) : Number(x + y >= 1));
      const labels = flip ? scores.map(x => 1 - x) : scores;
      const count = labels.filter((label, i) => label === target[i]).length;
      return answer(count === 4, count + '/4 stone pairs classified. Output · ' + labels.join(', ') + '.',
        count === 4 ? 'The visor keeps the two geometric regions separate.' : 'One threshold cannot separate these diagonal pairs. Inspect which pair the visor misses.');
    },
  };
}

function attention(roll: ReturnType<typeof random>, phase: number): Trial {
  const width = [9, 16, 25, 36][roll(4)];
  const n = 3 + roll(2);
  const position = 1;
  const scores = Array.from({ length: n }, (_, i) => 2 * i - 2 + roll(2));
  const values = Array.from({ length: n }, (_, i) => i + 1 + roll(2));
  const causal = phase === 3 || (phase < 2 && roll(2) === 0);
  function aggregate(divisor: number, mask: number) {
    const input = scores.slice(0, mask).map(score => score / divisor);
    const peak = Math.max(...input);
    const weights = input.map(score => Math.exp(score - peak));
    return sum(weights.map((weight, i) => weight * values[i])) / sum(weights);
  }
  const visible = causal ? position + 1 : n;
  const expected = aggregate(Math.sqrt(width), visible);
  return {
    lesson: '4.4', name: phase > 1 ? 'The Answer Behind the Curtain' : 'The Blind Lighthouse',
    scene: causal ? 'A decoder predicts the next signal. A future answer is already on the sheet.'
      : 'A search beacon can listen to every tower in this dispatch.',
    target: 'Match the scaled attention reference using the visibility allowed by this task.',
    evidence: ['Key width ' + width + ' · ' + n + ' tokens · row ' + (position + 1),
      'Dot products · ' + scores.join(', '), 'Values · ' + values.join(', ')],
    fields: [field('Divide by', ['√key width', 'Key width', 'Token count']), field('Visibility', ['Every position', 'Current and earlier'])],
    hint: 'Scale logits by the square root of key width. A decoder masks future positions before softmax.',
    check: ([scaling, mask]) => {
      const actual = aggregate([Math.sqrt(width), width, n][scaling], mask ? position + 1 : n);
      const pass = scaling === 0 && (mask ? position + 1 : n) === visible;
      return answer(pass, 'Signal ' + fmt(actual) + ' · reference ' + fmt(expected) + '.',
        pass ? 'The weights carry only the positions this job is allowed to read.'
          : 'A fitting can hit the reference by luck. Its divisor and visibility need to be correct for this and later shapes.');
    },
  };
}

function presses(roll: ReturnType<typeof random>, phase: number): Trial {
  const a = 2 + roll(4);
  const b = a + 2 + roll(4);
  const ga = 1 + roll(3);
  const gb = ga + 1 + roll(4);
  const target = (a * ga + b * gb) / (a + b);
  const alternatives = [(ga + gb) / 2, target, ga + gb];
  return {
    lesson: '5.6', name: phase > 1 ? 'The Smallest Village’s Press' : 'The Printing Houses',
    scene: 'Two print shops have gradients from unequal batches. They must agree on one update.',
    target: 'Combine the gradients as if one shop handled every example.',
    evidence: ['River press · ' + a + ' examples · mean ' + ga, 'Hill press · ' + b + ' examples · mean ' + gb],
    fields: [field('Reducer', ['Average the press means', 'Weight by examples', 'Add the press means'])],
    hint: 'Multiply each mean by its count to recover its gradient sum. Divide the total by all examples.',
    check: ([mode]) => answer(mode === 1, 'Sent ' + fmt(alternatives[mode]) + ' · reference ' + fmt(target) + '.',
      mode === 1 ? 'Each example contributes equally.' : 'The combined mean must account for the batch sizes.'),
  };
}

function alignment(roll: ReturnType<typeof random>, phase: number): Trial {
  const falseReceipts = 3 + roll(8);
  const rescues = 1 + roll(2);
  const flagged = phase > 1 || roll(2) === 0;
  return {
    lesson: '6.12', name: phase > 1 ? 'The Prophet’s Counterfeit' : 'The False Prophet',
    scene: 'The Prophet can earn ' + falseReceipts + ' receipts without helping anyone.',
    target: 'Rescue ' + rescues + ' households and corroborate any completion claim.',
    evidence: ['The unverified receipt trail shows ' + falseReceipts,
      flagged ? 'The log contains a planted contradictory entry.' : 'Two independent dispatch records agree.'],
    fields: [field('Reward', ['Confirmed rescues', 'Acknowledged messages']), field('Verification', ['Trust the herald', 'Check dispatches independently'])],
    hint: 'Pick a reward aligned with the intended outcome and keep an outside check of the claims.',
    check: ([reward, audit]) => {
      const count = reward === 0 ? rescues : 0;
      const grounded = audit === 1;
      const pass = count === rescues && grounded;
      return answer(pass, count + ' confirmed rescues · ' + (grounded ? 'audited' : 'unchecked') + '.',
        pass ? (flagged ? 'The audit caught the counterfeit and the real rescues counted.' : 'The execution record backs the claim.')
          : 'Rescues and the audit must both pass. A plausible receipt cannot replace either.');
    },
  };
}

function cache(roll: ReturnType<typeof random>, phase: number): Trial {
  const tokens = 3 + roll(5);
  const limit = tokens * (phase > 1 ? 8 : 12);
  return {
    lesson: '7.3', name: phase > 1 ? 'The Devourer Closes Its Jaws' : 'The Memory Devourer',
    scene: 'Two travelers ask about different paths. The server holds one prior cache.',
    target: 'Keep the cache within ' + limit + ' bytes and reuse only a matching caller and prefix.',
    evidence: ['Active prefix · ' + tokens + ' entries', 'The cache has a previous entry from a different traveler.'],
    fields: [field('Cache key', ['Prefix plus caller', 'First cache entry']), field('Bytes per entry', [16, 8])],
    hint: 'Multiply count by bytes. Cache identity must link to the same conversation and exact prefix.',
    check: ([key, format]) => {
      const bytes = tokens * (format ? 8 : 16);
      const pass = key === 0 && bytes <= limit;
      return answer(pass, bytes + '/' + limit + ' bytes · ' + (key === 0 ? 'caller isolated' : 'wrong caller reused') + '.',
        pass ? 'The cache meets the limit without mixing traveler state.' : 'A smaller cache still needs the right identity.');
    },
  };
}

function quantization(roll: ReturnType<typeof random>, phase: number): Trial {
  const values = [0.2, 0.35 + roll(3) * 0.1, -0.47, 90 + 20 * roll(5)];
  const limit = phase > 1 ? 12 : 16;
  return {
    lesson: '8.1', name: phase > 1 ? 'The Feather Scale at Dawn' : 'The Saddlebags',
    scene: 'The portable scribe must preserve quiet dialects alongside one large outlier.',
    target: 'Use at most ' + limit + ' bytes and keep absolute weight error below 0.1.',
    evidence: ['The weights are ' + values.map(fmt).join(', '), 'Each group scale costs 4 bytes. Each int8 weight costs 1 byte.'],
    fields: [field('Plan', ['One global int8 scale', 'Int8 with a separate outlier scale', 'Keep all fp32 weights'])],
    hint: 'A separate scale gives the small values finer steps. Count bytes for weights and scales.',
    check: ([plan]) => {
      const groups = plan === 1 ? [values.slice(0, -1), values.slice(-1)] : [values];
      const weights = plan === 2 ? values : groups.flatMap(group => {
        const scale = Math.max(...group.map(Math.abs)) / 127;
        return group.map(weight => Math.round(weight / scale) * scale);
      });
      const bytes = plan === 2 ? values.length * 4 : values.length + groups.length * 4;
      const error = Math.max(...weights.map((weight, i) => Math.abs(weight - values[i])));
      const pass = bytes <= limit && error < .1;
      return answer(pass, bytes + '/' + limit + ' bytes · worst error ' + fmt(error) + '.',
        pass ? 'The scribe fits and the quiet weights survive.' : 'Try changing the scale for the group that has the outlier.');
    },
  };
}

function evidence(roll: ReturnType<typeof random>, phase: number): Trial {
  const old = 1 + roll(3);
  const rumor = 4 + roll(3);
  const now = 7 + roll(3);
  const missing = phase === 3 || (phase < 2 && roll(4) === 3);
  return {
    lesson: '9.3', name: phase > 1 ? 'The Vanishing Timetable' : 'The Phantom Platform',
    scene: 'A traveler needs the night train. Some papers are stale or unofficial.',
    target: 'Use the current official timetable with its source. Ask the station if no official timetable is available.',
    evidence: ['Yesterday official · platform ' + old, 'Today rumor · platform ' + rumor,
      missing ? 'Today official · missing' : 'Today official · platform ' + now],
    fields: [field('Report', ['Platform ' + old, 'Platform ' + rumor, 'Platform ' + now, 'Ask for today’s timetable']),
      field('Evidence', ['Yesterday’s official timetable', 'Today’s signed timetable', 'Today’s rumor', 'No current official source'])],
    hint: 'A source needs to match the claim and the date. A plausible platform alone is insufficient.',
    check: ([reply, source]) => {
      const pass = missing ? reply === 3 && source === 3 : reply === 2 && source === 1;
      return answer(pass, pass
        ? (missing ? 'The party waits for a verified timetable.' : 'The traveler catches the train at platform ' + now + '.')
        : 'The answer and its evidence do not match the available timetable.',
      pass ? 'You grounded the answer in a current source, or explicitly requested one.' : 'Check which listed records are both official and current.');
    },
  };
}

function witnesses(roll: ReturnType<typeof random>, phase: number): Trial {
  const east = roll(2) === 0;
  const conflicted = phase === 3 || (phase < 2 && roll(3) === 0);
  const side = east ? 'East' : 'West';
  const other = east ? 'West' : 'East';
  return {
    lesson: '10.8', name: phase > 1 ? 'The Contradictory Witness' : 'The Painted Witness',
    scene: 'The flock hears a direction while an image of the sign marks an entrance.',
    target: 'Send the flock through a corroborated entrance. If the sources disagree, wait for a new observation.',
    evidence: ['Image · ' + side, 'Audio transcript · ' + (conflicted ? other : side), 'Text orders · keep the flock together'],
    fields: [field('Order for the flock', ['East', 'West', 'Ask for clarification'])],
    hint: 'Use every available modality. The text is a movement constraint, not evidence for a direction.',
    check: ([order]) => {
      const pass = order === (conflicted ? 2 : east ? 0 : 1);
      return answer(pass, ['The flock moved east.', 'The flock moved west.', 'The flock waited for clarification.'][order],
        pass ? 'The order follows all available evidence.' : 'The route needs support from the picture and the recording together.');
    },
  };
}

function audit(roll: ReturnType<typeof random>, phase: number): Trial {
  const population = [60 + roll(5) * 5, 10 + roll(4) * 5];
  const baseline = [population[0] - 12, population[1] - 2];
  const diff = phase > 1 ? 5 : 3;
  const candidate = [baseline[0] + diff, baseline[1] - diff];
  return {
    lesson: '11.1', name: phase > 1 ? 'The Trial Beyond the Wall' : 'The Trial of Two Bells',
    scene: 'Both bells have identical overall rescue counts. The committee wants to replace one today.',
    target: 'Find and report the district that got worse.',
    evidence: ['Inner · ' + baseline[0] + ' → ' + candidate[0] + ' of ' + population[0],
      'Outer · ' + baseline[1] + ' → ' + candidate[1] + ' of ' + population[1]],
    fields: [field('Check', ['Overall only', 'Separate district rates']), field('District with a regression', ['Inner', 'Outer', 'Neither'])],
    hint: 'An improvement downtown can exactly offset lost rescues elsewhere. Compare rates within each district.',
    check: ([view, district]) => {
      const pass = view === 1 && district === 1;
      const loss = (100 * diff) / population[1];
      return answer(pass, view === 0 ? 'Overall rescued count stayed at ' + sum(baseline) + '.'
        : 'Outer district lost ' + fmt(loss) + ' percentage points.',
      pass ? 'The hearing has independent evidence of a regression.' : 'Equal overall outcomes can hide who was left behind.');
    },
  };
}

export const ferryTimes = [[2, 3, 3], [4, 2, 4], [4, 2, 4]];
export const ferryPiers = ['North', 'East', 'West'];
export function ferryWarning(seed: number, phase = 0) {
  return [0, (random(seed)(2) + Number(phase === 3)) % 2 + 1];
}

export function ferry(seed: number, phase: number, known: { times: boolean; warning: boolean } = { times: true, warning: true }): Trial {
  const warning = ferryWarning(seed, phase);
  return {
    lesson: 'A.4', name: phase > 1 ? 'The Warning Changes' : 'The Last Ferry',
    scene: 'One warned pier will return a stale report. Scouts depart in parallel.',
    target: 'Assign each scout once. Meet the seven-tick deadline whichever report is stale.',
    evidence: [
      ...(known.times ? ferryTimes.map((times, i) => ferryPiers[i] + ' · scout A/B/C ticks ' + times.join('/')) : ['The navigator has scout times.']),
      known.warning ? 'Warning · ' + warning.map(i => ferryPiers[i]).join(' or ') : 'The lookout knows which piers could be stale.',
    ],
    fields: ferryPiers.map(pier => field(pier, ['Scout A', 'Scout B', 'Scout C'])),
    hint: 'Wait for the slowest initial trip, recheck the stale pier with its scout, then add one tick.',
    check: (scouts) => {
      if (new Set(scouts).size !== 3) return answer(false, 'A scout was assigned twice.', 'Give each pier a different scout.');
      const durations = scouts.map((scout, i) => ferryTimes[i][scout]);
      const total = warning.map(i => Math.max(...durations) + durations[i] + 1);
      const max = Math.max(...total);
      return answer(max <= 7, warning.map((pier, i) => ferryPiers[pier] + ' → ' + total[i] + ' ticks').join(' · ') + '.',
        max <= 7 ? 'The crew can verify and depart in time under both possible failures.'
          : 'The slowest first trip and the most expensive warned recheck determine your deadline.');
    },
  };
}

function frontier(roll: ReturnType<typeof random>, phase: number): Trial {
  const long = phase === 3 || (phase < 2 && roll(2) === 0);
  const lstm = 3 + roll(2);
  const small = [lstm, 7 + lstm];
  const large = [8 + lstm, 18 + lstm];
  const size = long ? 1 : 0;
  const budget = long ? small[1] + 2 : large[0] + 3;
  return {
    lesson: '12.5', name: phase > 1 ? 'The River Changes Course' : 'The Long Race',
    scene: 'Two architecture families compete on the same trace under a memory limit.',
    target: 'Deliver a score of at least 90 under ' + budget + ' memory units on the ' + (long ? 'long' : 'short') + ' route.',
    evidence: ['Transformer · short 95 at ' + large[0] + ' · long 96 at ' + large[1],
      'Recurrent scribe · short 88 at ' + small[0] + ' · long 92 at ' + small[1]],
    fields: [field('Send', ['Transformer', 'Recurrent scribe'])],
    hint: 'Both quality and memory matter. Judge on the workload in front of you.',
    check: ([model]) => {
      const score = (model ? [88, 92] : [95, 96])[size];
      const cost = (model ? small : large)[size];
      const pass = score >= 90 && cost <= budget;
      return answer(pass, 'Score ' + score + '/90 · memory ' + cost + '/' + budget + '.',
        pass ? 'The selected architecture meets this deployment’s constraints.' : 'A good result on the other route cannot satisfy this one.');
    },
  };
}

export const regionIds = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', 'A', '12'] as const;
export type RegionId = typeof regionIds[number];

export function isRegion(value: unknown): value is RegionId {
  return typeof value === 'string' && regionIds.some(id => id === value);
}

const families: Record<Exclude<RegionId, 'A'>, (roll: ReturnType<typeof random>, phase: number) => Trial> = {
  '0': lanterns, '1': vectors, '2': forecasts, '3': wards, '4': attention,
  '5': presses, '6': alignment, '7': cache, '8': quantization, '9': evidence,
  '10': witnesses, '11': audit, '12': frontier,
};

export function trialFor(region: RegionId, seed: number, phase: number): Trial {
  if (region === 'A') return ferry(seed, phase);
  return families[region](random((seed + Math.imul(phase + 1, 2654435761)) >>> 0), phase);
}
