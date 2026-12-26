// The spacing rules for patrols.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const DAY = 86_400_000;
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
try {
  const { firstPatrol, patrolled, readPatrols, daysUntil, blankScroll } = await server.ssrLoadModule('/src/campaign/patrol.ts');
  let patrol = firstPatrol(0);
  assert.equal(patrol.due, DAY);
  for (const gap of [3, 7, 14, 30, 30]) {
    patrol = patrolled(patrol, false, 0);
    assert.equal(patrol.due, gap * DAY);
  }
  assert.deepEqual(patrolled({ passes: 3, due: 0 }, true, 0), { passes: 3, due: DAY });
  const known = id => id !== 'gone';
  assert.deepEqual(readPatrols({ a: { passes: 2, due: 5 }, gone: { passes: 1, due: 1 }, b: null, c: { passes: 'x', due: 1 } }, ['a', 'b', 'gone'], known, 0),
    { a: { passes: 2, due: 5 }, b: firstPatrol(0) });
  assert.deepEqual(readPatrols(undefined, [], known, 0), {});
  // A pass count that is not a whole number of passes is dropped, or the next due date is not a number.
  assert.deepEqual(readPatrols({ a: { passes: -2, due: 5 }, b: { passes: 1.5, due: 5 } }, [], known, 0), {});
  assert.equal(daysUntil({ passes: 0, due: 1 }, 0), 1);
  assert.equal(blankScroll(['a', 'b']), 'def solve(a, b):\n    return None');
  // Every quest's blank scroll keeps its names in order and fits a small phone.
  const { repairs } = await server.ssrLoadModule('/src/campaign/repairs.ts');
  assert.ok(repairs.size > 115);
  for (const { parameters } of repairs.values()) {
    const scroll = blankScroll(parameters);
    assert.deepEqual(scroll.match(/\(([^)]*)\)/)[1].split(',').map(name => name.trim()), parameters);
    for (const line of scroll.split('\n')) assert.ok(line.length <= 34, line);
  }
  console.log('Patrol spacing checks passed.');
} finally {
  await server.close();
}
