// Every replay must draw whatever a player's spell can send back, including nonsense.
// Set QUESTS=r4a,r4b to check only those folders.
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const only = (process.env.QUESTS ?? '').split(',').filter(Boolean);
const folders = readdirSync('src/campaign/quests').filter(name => (!only.length || only.includes(name))
  && existsSync('src/campaign/quests/' + name + '/scrolls.json'));
const nonsense = ['return None', 'return "x"', 'return 1000000000', 'return -7', 'return 0', 'return []',
  'return [1, "a", None]', 'return {}', 'return True', 'return float("nan")', 'return float("inf")',
  'return 1 / 0', 'return [[1]]', 'return [[0, 0], [0, 0]]', 'return ["a", "b"]', 'return {"a": 1}'];

const python = requests => JSON.parse(execFileSync('python', ['-B', 'tools/spell_results.py'],
  { input: JSON.stringify(requests), maxBuffer: 1 << 29, encoding: 'utf-8' }));
const load = async (server, path) => server.ssrLoadModule(path);
const exercises = new Map(readFileSync('src/workshop/exercises.txt', 'utf-8').split(/\r?\n/)
  .filter(line => line && !line.startsWith('#')).map(line => {
    const [id, signature, , , fixtures] = line.split('|');
    return [id, { parameters: signature.split(', '), cases: JSON.parse(fixtures) }];
  }));

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const problems = [];
let drawn = 0;
try {
  const jobs = [];
  for (const folder of folders) {
    const base = '/src/campaign/quests/' + folder;
    const scrolls = JSON.parse(readFileSync('.' + base + '/scrolls.json', 'utf-8'));
    const replays = (await load(server, base + '/replays.tsx')).default;
    for (const [id, scroll] of Object.entries(scrolls)) {
      if (!replays[id]) { problems.push(id + ' has no replay'); continue; }
      const parameters = scroll.parameters ?? exercises.get(id).parameters;
      const known = scroll.known ?? exercises.get(id).cases;
      const cases = [...known, ...scroll.cases];
      const header = 'def solve(' + parameters.join(', ') + '):\n    ';
      const spells = [scroll.starter, scroll.answer, ...nonsense.map(body => header + body),
        header + 'return ' + parameters[0]];
      jobs.push({ id, replay: replays[id], parameters, known, cases, spells });
    }
  }
  const request = (job, spell, cases) => ({ parameters: job.parameters, spell, cases });
  const results = python(jobs.flatMap(job => job.spells.map(spell => request(job, spell, job.cases))));
  const sampled = python(jobs.flatMap(job => {
    const samples = job.replay.samples?.(job.cases);
    return samples ? job.spells.map(spell => request(job, spell, samples.map(sample => [sample, null]))) : [];
  }));
  let r = 0;
  let s = 0;
  for (const job of jobs) {
    for (const spell of job.spells) {
      const { checks, error } = results[r++];
      const painted = job.replay.samples?.(job.cases) ? sampled[s++]?.checks : undefined;
      if (error) continue;
      const where = job.id + ' with ' + JSON.stringify(spell.split('\n').at(-1).trim());
      for (const state of [{ cases: job.known }, { cases: job.cases, checks, painted }]) {
        for (let selected = 0; selected < state.cases.length; selected++) {
          for (const select of [() => {}, undefined]) {
            try {
              const html = renderToStaticMarkup(createElement(job.replay.View, { ...state, selected, select }));
              drawn++;
              const bad = html.match(/.{0,60}(NaN|undefined|\[object Object\]).{0,20}/);
              if (bad) problems.push(where + ' case ' + selected + ' draws ' + bad[0]);
              // A table keeps its own role, so a drawing that is one counts when it has a name.
              if (!state.checks && !/role="img"|role="group"|<table[^>]* aria-label=/.test(html)) problems.push(where + ' has no labelled drawing');
            } catch (failure) { problems.push(where + ' case ' + selected + ' throws ' + failure.message); }
          }
          if (!state.checks || checks[selected].error) continue;
          try {
            const text = job.replay.explain(selected, job.cases, checks, painted);
            if (!text || /NaN|undefined|\[object/.test(text)) problems.push(where + ' case ' + selected + ' explains "' + text + '"');
          } catch (failure) { problems.push(where + ' case ' + selected + ' explain throws ' + failure.message); }
        }
      }
    }
  }
  const unique = [...new Set(problems)];
  console.log(unique.slice(0, 60).join('\n'));
  console.log(jobs.length + ' replays, ' + drawn + ' drawings, ' + unique.length + ' problems.');
  process.exitCode = unique.length ? 1 : 0;
} finally {
  await server.close();
}
