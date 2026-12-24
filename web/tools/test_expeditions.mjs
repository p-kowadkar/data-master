import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null } })
try {
  const trials = await server.ssrLoadModule('/src/expedition/trials.ts')
  const engine = await server.ssrLoadModule('/src/expedition/engine.ts')
  const storage = await server.ssrLoadModule('/src/expedition/save.ts')
  const allMoves = trial => trial.fields.reduce((moves, field) => moves.flatMap(move =>
    field.options.map((_, value) => [...move, value])), [[]])
  const winningMove = trial => allMoves(trial).find(move => trial.check(move).pass)
  const seeds = [...Array.from({ length: 192 }, (_, i) => (1 + Math.imul(i, 2654435761)) >>> 0), 0xffffffff]
  let count = 0
  let expeditions = 0
  for (const region of trials.regionIds) {
    for (const seed of seeds) {
      for (const phase of [0, 1, 2, 3]) {
        const trial = trials.trialFor(region, seed, phase)
        const cases = allMoves(trial).map(move => trial.check(move))
        assert(cases.some(item => item.pass) && cases.some(item => !item.pass), region + ':' + seed + ':' + phase)
        count++
      }
    }
    for (const route of ['ridge', 'hollow']) {
      const run = engine.startExpedition(region, 155388636)
      const apply = command => {
        run.commands.push(command)
        const state = engine.replay(run)
        assert(state)
        return state
      }
      let state = apply({ kind: 'route', route })
      for (let turn = 0; turn < 12 && state.status !== 'won'; turn++) {
        if (state.status === 'camp') state = apply({ kind: 'rest', choice: 'search' })
        else {
          const trial = engine.challenge(run, state)
          assert(trial)
          state = apply({ kind: 'cast', choices: winningMove(trial) })
          assert.equal(state.status, 'review')
          state = apply({ kind: 'continue' })
        }
      }
      assert.equal(state.status, 'won')
      assert.equal(state.cache, route === 'hollow')
      assert.deepEqual(engine.replay(engine.readExpedition(JSON.parse(JSON.stringify(run)))), state)
      const saved = storage.archive(storage.emptySave(), run)
      assert.deepEqual(saved.restored, [region])
      assert.equal(storage.unlocked(saved, false, 'lantern'), true)
      assert.equal(storage.unlocked(saved, false, 'wisp'), route === 'hollow')
      assert.equal(engine.readExpedition({ ...run, commands: [...run.commands, { kind: 'continue' }] }), null)
      assert.equal(engine.readExpedition({ ...run, version: 12 }), null)
      expeditions++
    }
  }
  const run = engine.startExpedition('4', 1054)
  run.commands.push({ kind: 'route', route: 'hollow' })
  assert.equal(engine.readExpedition({ ...run, commands: [...run.commands, { kind: 'cast', choices: [99, 0] }] }), null)
  let state = engine.replay(run)
  state = engine.step(run, state, { kind: 'inspect' })
  assert.equal(state.supply, 7)
  assert.equal(engine.step(run, state, { kind: 'inspect' }), null)
  const failedMove = allMoves(engine.challenge(run, state)).find(move => !engine.challenge(run, state).check(move).pass)
  for (let i = 0; i < 3; i++) state = engine.step(run, state, { kind: 'cast', choices: failedMove })
  assert.equal(state.status, 'lost')
  assert.equal(state.ward, 0)
  assert.equal(state.history.length, 3)
  assert.notDeepEqual(trials.ferryWarning(59, 2), trials.ferryWarning(59, 3))
  assert.deepEqual(storage.today(new Date('2026-12-23T01:00:00Z')), storage.today(new Date('2026-12-23T23:00:00Z')))
  assert(trials.trialFor('4', 5, 2).scene.includes('every tower'))
  assert(trials.trialFor('4', 5, 3).scene.includes('decoder'))
  assert(trials.trialFor('9', 5, 3).evidence.includes('Today official · missing'))
  for (const route of ['ridge', 'hollow']) {
    const summit = engine.startExpedition('12', 31337, 'compass', true)
    summit.commands.push({ kind: 'route', route })
    let state = engine.replay(summit)
    const visited = new Set()
    while (state.status !== 'won') {
      assert.notEqual(state.status, 'lost')
      if (state.status === 'camp') summit.commands.push({ kind: 'rest', choice: 'refill' })
      else if (state.status === 'review') summit.commands.push({ kind: 'continue' })
      else {
        const trial = engine.challenge(summit, state)
        assert(trial)
        visited.add(trial.lesson)
        summit.commands.push({ kind: 'cast', choices: winningMove(trial) })
      }
      state = engine.replay(summit)
      assert(state)
    }
    for (const lesson of ['1.1', '4.4', '9.3', 'A.4', '12.5']) assert(visited.has(lesson))
    const saved = storage.archive(storage.emptySave(), summit)
    assert.equal(saved.summit, true)
    assert.equal(saved.restored.length, 0)
    assert.deepEqual(engine.readExpedition(JSON.parse(JSON.stringify(summit))), summit)
    assert.equal(engine.readExpedition({ ...summit, region: '0' }), null)
  }
  console.log('Expedition checks passed for ' + count + ' generated rooms and ' + expeditions + ' full routes.')
  console.log('Both routes through the five-subject final expedition passed.')
} finally {
  await server.close()
}
