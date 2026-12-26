import { useEffect, useRef, useState } from 'react';
import { useMagic } from '../rpg/magic';
import type { ProjectCheck } from '../rpg/magic';
import { keepFile } from './records';
import type { RecordEntry } from './records';
import evaluation from './evaluate.py?raw';
import harness from './project.py?raw';
import './workshop.css';

const components = [
  ['9.1', 'Find the right source'],
  ['9.3', 'Use current evidence or abstain'],
  ['9.4', 'Recover a timed-out action'],
  ['9.6', 'Remember an update and honor deletion'],
  ['A.4', 'Coordinate the scouting crew'],
  ['11.1', 'Audit who the rescue missed'],
  ['A.10', 'Launch only an approved, confident order'],
];

function exportProject(spells: Record<string, string>) {
  const data = JSON.stringify(JSON.stringify(spells));
  const main = "\n\nif __name__ == '__main__':\n" +
    '    import json\n    spells = json.loads(' + data + ')\n' +
    "    result = run_apprentice(spells, compile_solution, call_solution, matches, describe)\n" +
    "    print(json.dumps(result, indent=2, ensure_ascii=False))\n" +
    "    if 'error' in result or any(not item['ok'] for item in result['projectChecks']):\n        raise SystemExit(1)\n";
  keepFile('atlas-apprentice.py',
    '# Run locally with Python 3.11 or newer. Requires only the standard library.\n' +
    evaluation.trimEnd() + '\n\n' + harness.trimEnd() + main);
}

export default function Apprentice({ records, open }: {
  records: Record<string, RecordEntry>; open: (id: string) => void;
}) {
  const cast = useMagic(false);
  const active = useRef(true);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<ProjectCheck[]>();
  const spells = Object.fromEntries(components.flatMap(([id]) =>
    records[id]?.verifiedCode ? [[id, records[id].verifiedCode]] : []));
  const ready = Object.keys(spells).length;
  const passed = checks?.every(check => check.ok);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setChecks(undefined);
    try {
      const result = await cast({ chapter: 'apprentice', spells });
      if (!active.current) return;
      if ('projectChecks' in result) setChecks(result.projectChecks);
      else if ('error' in result) setError(result.error);
    } catch {
      if (active.current) setError('The apprentice could not run. Try again.');
    } finally {
      running.current = false;
      if (active.current) setBusy(false);
    }
  }

  return <section className="apprentice-project">
    <h2>Build your apprentice</h2>
    <p>The second bell has sent a rescue party to the wrong pier. Assemble your verified Python spells, then run the apprentice on a new set of rescue incidents.</p>
    <ul className="apprentice-modules">
      {components.map(([id, label]) => <li key={id}>
        <div><strong>{label}</strong><small>{id} · {spells[id] ? 'Ready' : 'Needs a verified spell'}</small></div>
        <button className="academy-btn" onClick={() => open(id)}>{spells[id] ? 'Review spell' : 'Write spell'}</button>
      </li>)}
    </ul>
    <div className="library-actions">
      <button className="academy-btn bench-primary" disabled={ready !== components.length} aria-disabled={busy} onClick={() => void run()}>
        {busy ? 'Running the apprentice…' : 'Run the rescue rehearsal'}
      </button>
      {passed && <button className="academy-btn" onClick={() => exportProject(spells)}>Export runnable Python project</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {/* The region has to be on the page before the result is, or the result is not read out. */}
    <section className="bench-feedback" aria-live="polite">
      {checks && <>
        <p><strong>{passed ? 'The apprentice passed the rehearsal' : checks.filter(check => check.ok).length + ' / ' + checks.length + ' incidents handled'}</strong></p>
        {checks.map(check => <details key={check.title} open={!check.ok || undefined}>
          <summary>{check.ok ? 'Pass' : 'Review'} · {check.title}</summary>
          <p>{check.error ?? 'Observed ' + check.actual}</p>
          {check.expected && <p>Expected {check.expected}</p>}
        </details>)}
      </>}
    </section>
  </section>;
}
