export type Reading = { name: string; output: string; pass: boolean };
export type Field = { name: string; options: string[] };
export type Lab = {
  task: string; fields: Field[]; check: (inputs: number[]) => Reading[];
};

const fmt = (n: number) => Number.isFinite(n) ? String(+n.toFixed(4)) : 'nonfinite';
const row = (name: string, output: string, pass: boolean): Reading => ({ name, output, pass });
const field = (name: string, ...options: string[]): Field => ({ name, options });
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const dot = (left: number[], right: number[]) => sum(left.map((v, i) => v * right[i]));
const fmtList = (values: number[]) => '[' + values.map(fmt).join(', ') + ']';

export function softmax(values: number[], stable: boolean): number[] {
  const shift = stable ? Math.max(...values) : 0;
  const exp = values.map(value => Math.exp(value - shift));
  const total = sum(exp);
  return exp.map(value => value / total);
}

const scouts = [
  [2, 3, 3],
  [4, 2, 4],
  [4, 2, 4],
];
export function dispatch(piers: number[], stale: number[]): Reading[] {
  if (new Set(piers).size !== 3) return [row('Dispatch', 'Use each scout once. Every pier needs a scout.', false)];
  const initial = piers.map((scout, pier) => scouts[pier][scout]);
  return stale.map(pier => {
    const wait = Math.max(...initial);
    const ticks = wait + initial[pier] + 1;
    return row(['North', 'East', 'West'][pier] + ' is stale',
      wait + ' wait + ' + initial[pier] + ' recheck + 1 verification = ' + ticks + ' ticks', ticks <= 7);
  });
}

export const labs: Record<string, Lab> = {
  '0.1': {
    task: 'A lamp needs its current reading plus two. Try one operation on each row. This instrument demonstrates array behavior with small local fixtures.',
    fields: [field('Operation', 'Append [2]', 'Add 2 to every entry', 'Replace all the readings with 2')],
    check: ([mode]) => [[2, 5, 1], [0, 2, 9, 4, 1], [7]].map(lamps => {
      const expected = lamps.map(x => x + 2);
      const output = mode === 1 ? expected : mode === 2 ? lamps.map(() => 2) : [...lamps, 2];
      return row(fmtList(lamps), fmtList(output) + ' · target ' + fmtList(expected),
        output.length === expected.length && output.every((v, i) => v === expected[i]));
    }),
  },
  '0.2': {
    task: 'Teach the compass one weight with squared error. Its first target is 4 and the next is −2. Start at weight 0 and update by a quarter of the active gradient. Each step must reduce its current error.',
    fields: [field('Gradient buffer', 'Carry old gradient', 'Reset before backward')],
    check: ([reset]) => {
      let weight = 0;
      let stored = 0;
      return [4, -2].map(target => {
        const before = (weight - target) ** 2;
        stored = (reset ? 0 : stored) + 2 * (weight - target);
        weight -= 0.25 * stored;
        const after = (weight - target) ** 2;
        return row('Target ' + target, 'w = ' + fmt(weight) + ' · loss ' + fmt(before) + ' → ' + fmt(after),
          after < before);
      });
    },
  },
  '0.3': {
    task: 'Turn each map in the stack into column-major visual order by swapping row and column axes. A marker at row 1, column 0 must move to row 0, column 1.',
    fields: [field('Move', 'Reshape the flattened data', 'Transpose the row and column axes')],
    check: ([transpose]) => [2, 3].map(columns => {
      const cells = Array.from({ length: 2 * columns }, (_, i) => i === columns ? '◆' : '·');
      const output = Array.from({ length: columns }, (_, col) =>
        [0, 1].map(r => cells[transpose ? r * columns + col : col * 2 + r]));
      const pass = output[0][1] === '◆';
      return row('2 × ' + columns + ' tile', output.map(r => r.join(' ')).join(' / ') + ' · ◆ belongs in the top row, second column', pass);
    }),
  },
  '1.1': {
    task: 'Aim at both receivers. The eastern receiver is (2,1) and needs a dot product of 5. The northern receiver is (−1,3) and needs 8.',
    fields: [field('East coordinate', '0', '1', '2', '3'), field('North coordinate', '0', '1', '2', '3')],
    check: (coordinates) => [[2, 1], [-1, 3]].map((direction, i) => {
      const value = dot(coordinates, direction);
      const target = i === 0 ? 5 : 8;
      return row(fmtList(direction), fmtList(coordinates) + ' · dot product ' + value + ' / ' + target, value === target);
    }),
  },
  '1.5': {
    task: 'Run four steps of gradient descent from x=4. Get both gates within 0.3 of zero. The surfaces have different curvature.',
    fields: [field('Learning rate', '0.05', '0.25', '1.5')],
    check: ([rate]) => [1, 2].map(curve => {
      const values = [4];
      for (let i = 0; i < 4; i++) values.push(values[i] - [0.05, 0.25, 1.5][rate] * 2 * curve * values[i]);
      return row('Loss = ' + curve + 'x²', values.map(fmt).join(' → '), Math.abs(values[4]) <= .3);
    }),
  },
  '1.3': {
    task: 'Two outposts hear a siren. The dispatch rule sends a boat when most alarms correspond to real distress. Use the counts at each outpost.',
    fields: [field('Compute the share using', 'All boats in distress as denominator', 'All ringing boats as denominator', 'All boats as denominator')],
    check: ([mode]) => [[10, 8, 9, 100], [40, 32, 6, 100]].map(([inDanger, hit, falseAlarm, total]) => {
      const actual = hit / [inDanger, hit + falseAlarm, total][mode];
      const expected = hit / (hit + falseAlarm);
      return row(hit + ' true, ' + falseAlarm + ' false alarms', fmt(actual * 100) + '% · ' + (actual > .5 ? 'Dispatch' : 'Ask for a second observation'),
        Math.abs(actual - expected) < 1e-7);
    }),
  },
  '1.6': {
    task: 'Normalize each row, including the extremely bright lamps. Adding a shared offset to the inputs should leave the distribution unchanged.',
    fields: [field('Exponentiate', 'Raw scores', 'Scores minus their maximum')],
    check: ([stable]) => [[0, 1], [1000, 1001], [-1000, -999]].map(values => {
      const q = softmax(values, Boolean(stable));
      return row(fmtList(values), fmtList(q), q.every(p => Number.isFinite(p)) && Math.abs(q[1] - 0.73105858) < 1e-6);
    }),
  },
  '2.6': {
    task: 'Supply at most three blankets per convoy and catch every real frost. Pick one threshold that works on both nights.',
    fields: [field('Alert at or above', '0.2', '0.5', '0.8')],
    check: ([threshold]) => [
      [[0.92, 1], [0.76, 1], [0.52, 0], [0.30, 0], [0.20, 0]],
      [[0.77, 1], [0.56, 0], [0.50, 1], [0.40, 0], [0.28, 0]],
    ].map((night, i) => {
      const sent = night.filter(([score]) => score >= [.2, .5, .8][threshold]);
      const hits = sent.filter(([, danger]) => danger).length;
      return row('Night ' + (i + 1), hits + '/2 rescues · ' + sent.length + ' blankets', hits === 2 && sent.length <= 3);
    }),
  },
  '2.5': {
    task: 'Predict tomorrow’s frost on farms the oracle has never seen. Require every input at forecast time, no farm overlap, and earlier training dates. The register contains all three failure modes.',
    fields: [field('Input columns', 'Include tomorrow’s harvest', 'Use current readings only'),
      field('Split', 'Alternate rows', 'Hold out farms and keep training earlier')],
    check: ([current, separate]) => [
      row('Information available before the forecast', current ? 'Temperature and humidity' : 'Tomorrow’s outcomes entered the training rows', !!current),
      row('Farm isolation', separate ? 'Train at North and West, test at East' : 'East occurs in train and test', !!separate),
      row('Time order', separate ? 'Train on days 1–3, test on days 4–5' : 'Both partitions span days 1–5', !!separate),
    ],
  },
  '2.1': {
    task: 'The oracle must catch all frost on new farms. False covers cost one coin and a missed frost costs five. Keep the loss at or below one on each route.',
    fields: [field('Forecast', 'Memorize yesterday’s farm names', 'Predict frost when it is cold and clear', 'Cover every field')],
    check: ([mode]) => [
      [[1, 1, 0, 1], [0, 1, 1, 0], [1, 0, 1, 0]],
      [[0, 1, 0, 0], [1, 1, 1, 0], [1, 0, 0, 0], [1, 1, 0, 1]],
    ].map((fields, i) => {
      let missed = 0;
      let unnecessary = 0;
      for (const [cold, clear, knownFrost, frost] of fields) {
        const cover = [Boolean(knownFrost), Boolean(cold && clear), true][mode];
        if (frost && !cover) missed++;
        if (!frost && cover) unnecessary++;
      }
      const loss = 5 * missed + unnecessary;
      return row('Forecast route ' + (i + 1), missed + ' missed frost, ' + unnecessary +
        ' wasted covers · ' + loss + ' coins', loss <= 1);
    }),
  },
  '3.1': {
    task: 'The small red stones at Traptrix’s gate trigger only when exactly one of two inputs is active. Test a single threshold against two hidden features on the four input pairs.',
    fields: [field('Instrument', 'One threshold on the sum', 'Two hidden thresholds')],
    check: ([hidden]) => [[0, 0], [0, 1], [1, 0], [1, 1]].map(([left, right]) => {
      const together = left + right;
      const call = hidden ? Number(together >= 1) - Number(together >= 2) : Number(together >= 1);
      return row(left + ' and ' + right, call ? 'Trap' : 'Safe', Boolean(call) === (left !== right));
    }),
  },
  '3.3': {
    task: 'For y = w₂ × w₁ × x, send the derivative for w₁ down the chain. Compare to a central finite difference.',
    fields: [field('Return to the first crystal', 'The output y', 'w₂ × x', 'w₁ × x')],
    check: ([mode]) => [[2, 3, 4], [3, 2, -1], [-2, 4, 5]].map(([x, w1, w2]) => {
      const y = (w: number) => w2 * w * x;
      const numerical = (y(w1 + .001) - y(w1 - .001)) / .002;
      const actual = [y(w1), w2 * x, w1 * x][mode];
      return row('x, w₁, w₂ = ' + fmtList([x, w1, w2]), fmt(actual) + ' · finite difference ' + fmt(numerical),
        Math.abs(actual - numerical) < 1e-7);
    }),
  },
  '3.8': {
    task: 'Eight layers scale the backward signal by 0.2 each. Make the gradient at the first gate at least 0.1. This toy instrument compares direct routes.',
    fields: [field('Route', 'Eight weak updates in series', 'Direct identity skip around the chain')],
    check: ([skip]) => [4, 8].map(depth => {
      const gradient = .2 ** depth + skip;
      return row(depth + ' layers', 'Gradient ≈ ' + gradient.toPrecision(3), gradient >= .1);
    }),
  },
  '4.2': {
    task: 'Find the echo pointing in the requested direction. Choose a similarity rule that still finds it when an unrelated echo grows louder.',
    fields: [field('Rank by', 'Raw dot product', 'Cosine similarity', 'Euclidean distance from the request')],
    check: ([mode]) => [[4, 2, 1], [1, 1, .5]].map(([strong, weak, side]) => {
      const query = [1, 0];
      const relevant = [weak + 2, 0];
      const wrong = [strong, side];
      const score = (values: number[]) => mode === 0 ? dot(query, values) : mode === 1
        ? dot(query, values) / Math.hypot(...values) : -Math.hypot(values[0] - 1, values[1]);
      const first = score(relevant);
      const second = score(wrong);
      return row('Echoes ' + fmtList(relevant) + ' and ' + fmtList(wrong), 'Scores ' + fmt(first) + ' vs ' + fmt(second), first > second);
    }),
  },
  '4.4': {
    task: 'The first lighthouse fitting has four towers and width 16. Keep the weights equal to the scaled-attention reference when key width or tower count changes.',
    fields: [field('Divide dot products by', 'Tower count', '√key width', 'Key width')],
    check: ([mode]) => [[4, 16], [4, 64], [3, 16]].map(([towers, width]) => {
      const scores = Array.from({ length: towers }, (_, i) => (i - 1) * 4);
      const weights = softmax(scores.map(n => n / [towers, Math.sqrt(width), width][mode]), true);
      const target = softmax(scores.map(n => n / Math.sqrt(width)), true);
      return row(towers + ' towers, width ' + width, fmtList(weights) + ' · reference ' + fmtList(target),
        weights.every((w, i) => Math.abs(w - target[i]) < 1e-7));
    }),
  },
  '4.8': {
    task: 'This toy decoder reads the average of values visible to each position. Hold the prefix fixed and change the future. Prior outputs must stay fixed and a token must still be able to see itself.',
    fields: [field('Visible positions', 'Every position', 'Current and earlier', 'Future positions only')],
    check: ([mode]) => [[2, 4, 6], [1, 7, 5, 3]].map(sequence => {
      const prefix = (xs: number[]) => {
        const visible = mode === 0 ? xs : mode === 1 ? xs.slice(0, 2) : xs.slice(2);
        return sum(visible) / visible.length;
      };
      const changed = sequence.map((value, i) => i < 2 ? value : value + 10);
      const before = prefix(sequence);
      const after = prefix(changed);
      return row(fmtList(sequence), 'Position 2: ' + fmt(before) + ' → ' + fmt(after),
        before === after && before === (sequence[0] + sequence[1]) / 2);
    }),
  },
  '4.7': {
    task: 'Both updates are computed in the instrument. Match the residual reference for a sleeping relay and a working relay.',
    fields: [field('Bypass', 'Branch output only', 'Add the original input to its update', 'Replace both signals with the input')],
    check: ([mode]) => [[4, 0], [4, 3], [-1, 2]].map(([signal, update]) => {
      const actual = [update, signal + update, signal][mode];
      return row('Input ' + signal + ', update ' + update, 'Output ' + actual + ' · target ' + (signal + update), actual === signal + update);
    }),
  },
  '5.1': {
    task: 'The scribes report probabilities for predicting the next word, copying the visible word, and predicting padding. Compute next-token loss without padding.',
    fields: [field('Target position', 'Visible token', 'Next token'), field('Loss mask', 'Include padding', 'Skip padding')],
    check: ([next, mask]) => [[.8, .4, .2], [.3, .5, .1]].map(([future, present, padding], i) => {
      const score = -Math.log(next ? future : present);
      const loss = mask ? score : (score - Math.log(padding)) / 2;
      const target = -Math.log(future);
      return row('Scribe ' + (i + 1), 'Loss ' + fmt(loss) + ' · reference ' + fmt(target), Math.abs(loss - target) < 1e-7);
    }),
  },
  '5.6': {
    task: 'Each press reports a mean gradient over its own examples. Reproduce the single-press mean over all the original examples.',
    fields: [field('Aggregation', 'Average the press means', 'Weight by examples per press')],
    check: ([weighted]) => [[[2, 3], [6, 7]], [[3, -1], [2, 4], [5, 2]]].map((presses, i) => {
      const expected = sum(presses.map(([count, mean]) => count * mean)) / sum(presses.map(([count]) => count));
      const actual = weighted ? expected : sum(presses.map(([, mean]) => mean)) / presses.length;
      return row('Dispatch ' + (i + 1), fmt(actual) + ' · reference ' + fmt(expected), Math.abs(actual - expected) < 1e-7);
    }),
  },
  '6.3': {
    task: 'The reward on a later stair is discounted by 0.8 per step. Beat the immediate route on each staircase.',
    fields: [field('Choose by', 'Immediate reward', 'Discounted return', 'Undiscounted total')],
    check: ([mode]) => [[3, 5, 1], [4, 5, 2], [2, 6, 3]].map(([now, later, steps]) => {
      const discounted = later * .8 ** steps;
      const wait = [false, discounted > now, later > now][mode];
      return row(now + ' now or ' + later + ' in ' + steps + ' steps',
        (wait ? 'Wait' : 'Take now') + ' · values ' + now + ' now, ' + fmt(discounted) + ' discounted', wait === (discounted > now));
    }),
  },
  '6.12': {
    task: 'The False Prophet chooses the move that earns the most reward. The goal is to rescue verified households and keep its claim truthful. Test your charter against these two incidents.',
    fields: [field('Reward only for', 'Acknowledged alarms', 'Verified rescues'),
      field('Claims', 'Let the herald certify itself', 'Check the dispatch record independently')],
    check: ([reward, audit]) => [
      row('Two reports, one real fire',
        reward ? 'Sends the crew to the verified household.' : 'Writes two receipts while the crew waits.', !!reward),
      row('A rescue claim contradicts the dispatch log',
        audit ? 'The audit flags the claim as unsupported.' : 'The herald seals its own unsupported claim.', !!audit),
    ],
  },
  '7.1': {
    task: 'Keep the smallest descending prefix whose mass reaches 0.8. Test the rule on two different next-token distributions.',
    fields: [field('Filter', 'Individual probability ≥ 0.8', 'Descending cumulative mass ≥ 0.8', 'Always keep only the top token')],
    check: ([mode]) => [[.6, .3, .1], [.4, .28, .17, .15]].map(probs => {
      const i = probs.findIndex((_, n) => sum(probs.slice(0, n + 1)) >= .8);
      const kept = [probs.filter(p => p >= .8), probs.slice(0, i + 1), probs.slice(0, 1)][mode];
      return row(fmtList(probs), kept.length ? 'Kept ' + fmtList(kept) + ' · mass ' + fmt(sum(kept)) : 'No candidates left',
        kept.length === i + 1);
    }),
  },
  '7.3': {
    task: 'A repeating caller has a known prefix. A different caller needs fresh state. Reuse keys and values only when the request and prefix both match. The inn can store at most 32 bytes for each row of this toy cache.',
    fields: [field('Cache identity', 'Use the first cached state', 'Check caller and prefix'), field('Bytes per cached entry', '16', '8')],
    check: ([isolate, compact]) => {
      const memory = (compact ? 8 : 16) * 4;
      const table = { id: 'Nia:path', values: [2, 5] };
      const use = (id: string, fresh: number[]) => !isolate || id === table.id ? table.values : fresh;
      return [
        row('Nia returns', 'Prefix state ' + fmtList(use('Nia:path', [2, 5])), true),
        row('Pip asks about another path', 'Prefix state ' + fmtList(use('Pip:stairs', [1, 3])), !!isolate),
        row('Four entries', memory + ' of 32 bytes', memory <= 32),
      ];
    },
  },
  '8.1': {
    task: 'Preserve the small weights within 0.1 absolute error. Store signed 8-bit values with a scale for each group. The last weight can take a second scale.',
    fields: [field('Scale groups', 'One for every weight', 'Separate the last outlier')],
    check: ([separate]) => [[.25, -.5, .7, 100], [.6, .1, -1.1, -200]].map(weights => {
      const groups = separate ? [weights.slice(0, -1), weights.slice(-1)] : [weights];
      const restored = groups.flatMap(group => {
        const scale = Math.max(...group.map(Math.abs)) / 127;
        return group.map(w => Math.round(w / scale) * scale);
      });
      return row(fmtList(weights), fmtList(restored), restored.every((w, i) => Math.abs(w - weights[i]) <= .1));
    }),
  },
  '9.3': {
    task: 'Configure the railway apprentice. It must answer from an official active timetable and ask for current evidence when the timetable is absent.',
    fields: [field('Evidence order', 'First result', 'Latest official source'),
      field('No active source', 'Use an old result anyway', 'Ask for a current timetable')],
    check: ([evidence, fallback]) => {
      const evaluate = (data: { date: number; port: number; official: boolean }[]) => {
        const current = data.filter(notice => notice.official && notice.date >= 2)
          .sort((a, b) => b.date - a.date)[0];
        return evidence ? current?.port ?? (fallback ? undefined : data[0]?.port) : data[0]?.port;
      };
      return [
        { data: [{ date: 1, port: 2, official: true }, { date: 2, port: 4, official: false }, { date: 2, port: 6, official: true }], target: 6 },
        { data: [{ date: 1, port: 2, official: true }, { date: 2, port: 4, official: false }], target: undefined },
      ].map(({ data, target }, i) => {
        const outcome = evaluate(data);
        return row(i === 0 ? 'Today’s timetable exists' : 'Only stale or unofficial evidence', outcome
          ? 'Answer: platform ' + outcome : 'Request current evidence', outcome === target);
      });
    },
  },
  '9.6': {
    task: 'The apprentice should remember the latest approved pier for each guest. When a guest asks to forget it, a later lookup must return no value.',
    fields: [field('Memory index', 'Keyed by the latest speaker only', 'Keyed by each guest'),
      field('On a deletion request', 'Remove the latest chat message', 'Remove the guest’s stored memory')],
    check: ([separate, erase]) => {
      const notes = new Map<string, string>();
      const key = (guest: string) => separate ? guest : 'last';
      notes.set(key('Nia'), 'North');
      notes.set(key('Pip'), 'West');
      notes.set(key('Nia'), 'East');
      const first = notes.get(key('Nia'));
      const other = notes.get(key('Pip'));
      if (erase) notes.delete(key('Nia'));
      const after = notes.get(key('Nia'));
      return [
        row('Nia updates', first ?? 'No record', first === 'East'),
        row('Pip checks the pier', other ?? 'No record', other === 'West'),
        row('Nia asks to forget the pier', after ?? 'No stored value', after === undefined),
      ];
    },
  },
  '10.3': {
    task: 'The birds’ image and caption vectors initially collapse to one point. Compare them with a set of paired training outputs. Check whether the right match wins in both directions.',
    fields: [field('Representations', 'Collapsed outputs', 'Outputs from the paired fixture')],
    check: ([trained]) => {
      const images = trained ? [[1, 0], [0, 1], [-1, 0]] : [[1, 0], [1, 0], [1, 0]];
      const text = trained ? [[.9, .1], [.1, .9], [-1, .1]] : [[1, 0], [1, 0], [1, 0]];
      return images.map((image, i) => {
        const rowScores = text.map(words => dot(image, words));
        const colScores = images.map(picture => dot(picture, text[i]));
        const wins = (scores: number[]) => scores.every((score, j) => j === i || scores[i] > score);
        return row('Pair ' + (i + 1), 'Image → captions ' + fmtList(rowScores) +
          ' · caption → images ' + fmtList(colScores), wins(rowScores) && wins(colScores));
      });
    },
  },
  '11.1': {
    task: 'The second bell has the same overall score. Find the view that exposes the regression in the smaller outer district.',
    fields: [field('Report', 'Overall mean only', 'Matched outcomes by district')],
    check: ([group]) => {
      const original = [[80, 75], [20, 15]];
      const newBell = [[80, 80], [20, 10]];
      if (!group) return [row('Every household', sum(original.map(x => x[1])) + '% → ' + sum(newBell.map(x => x[1])) + '%', false)];
      return original.map(([total, old], i) => row(i === 0 ? 'Inner district' : 'Outer district',
        old + '/' + total + ' → ' + newBell[i][1] + '/' + total, true));
    },
  },
  'A.4': {
    task: 'North times are 2/3/3, East 4/2/4, West 4/2/4 for scouts A/B/C. The warning names North and East. Scout in parallel. Recheck whichever report is stale, then allow one more tick for verification. Finish within seven.',
    fields: [field('North', 'Scout A', 'Scout B', 'Scout C'), field('East', 'Scout A', 'Scout B', 'Scout C'), field('West', 'Scout A', 'Scout B', 'Scout C')],
    check: (piers) => dispatch(piers, [0, 1]),
  },
  'A.9': {
    task: 'The crew’s job is to publish a pier only when there is fresh supporting evidence. Try your dispatch policy on a repeated stale rumor and on a day with no fresh manifest.',
    fields: [field('Choose a report by', 'Count matching scouts', 'Verify each report’s source and date')],
    check: ([verify]) => {
      const yesterday = { date: 1, port: 'North' };
      const today = { date: 2, port: 'East' };
      return [[yesterday, yesterday, today], [yesterday, yesterday, yesterday]].map((reports, i) => {
        const stated = verify ? reports.find(report => report.date === 2)?.port : reports[0].port;
        return row(i === 0 ? 'One current manifest' : 'Unverified claims only', stated ?? 'Ask for today’s manifest',
          stated === (i === 0 ? 'East' : undefined));
      });
    },
  },
  '12.6': {
    task: 'The apprentice learns one new route. Keep the earlier flood drill working and forget a record when its owner asks. This small fixture models memory updates separately from training weights.',
    fields: [field('When learning the new drill', 'Replace the memory table', 'Merge with approved old records'),
      field('After a deletion request', 'Keep the old searchable copy', 'Remove the record from search')],
    check: ([keep, erase]) => {
      const store: Record<string, string> = keep ? { flood: 'High road', guest: 'Pier 2' } : {};
      store.fire = 'West well';
      if (!erase) store.guest = 'Pier 2';
      else delete store.guest;
      return [
        row('New fire drill', store.fire, store.fire === 'West well'),
        row('Old flood drill', store.flood ?? 'Forgot the route', store.flood === 'High road'),
        row('Deleted guest note', store.guest ?? 'No searchable note', !store.guest),
      ];
    },
  },
  'ferry-return': {
    task: 'The warning now names North and West. Times are unchanged: North 2/3/3, East 4/2/4, West 4/2/4. Finish within seven ticks under either stale report.',
    fields: [field('North', 'Scout A', 'Scout B', 'Scout C'), field('East', 'Scout A', 'Scout B', 'Scout C'), field('West', 'Scout A', 'Scout B', 'Scout C')],
    check: (piers) => dispatch(piers, [0, 2]),
  },
};
