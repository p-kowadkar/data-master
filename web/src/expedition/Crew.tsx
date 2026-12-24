import { useState } from 'react';
import { ferry, ferryPiers, ferryTimes, ferryWarning } from './trials';
import type { Reading } from './trials';
import { freshSeed } from './save';
import { isSeed } from './engine';
import { Icon } from '../rpg/Scene';

type Role = 'navigator' | 'lookout';
type CrewBriefing = { seed: number; role: Role };

export function crewFromHash(): CrewBriefing | undefined {
  const match = window.location.hash.match(/^#expeditions\/crew\/(\d+)\/(navigator|lookout)$/);
  if (!match || !isSeed(Number(match[1]))) return undefined;
  return { seed: Number(match[1]), role: match[2] === 'navigator' ? 'navigator' : 'lookout' };
}

export default function Crew({ briefing, onClose }: { briefing?: CrewBriefing; onClose: () => void }) {
  const [seed, setSeed] = useState(() => briefing?.seed ?? freshSeed());
  const [role, chooseRole] = useState<Role>(briefing?.role ?? 'navigator');
  const [solo, setSolo] = useState(false);
  const [picked, setPicked] = useState<number[]>([-1, -1, -1]);
  const [result, setResult] = useState<Reading>();
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [accepted, accept] = useState(false);
  const [notice, setNotice] = useState('');
  const other = role === 'navigator' ? 'lookout' : 'navigator';
  const link = new URL(window.location.href);
  link.hash = 'expeditions/crew/' + seed + '/' + other;
  const reportId = seed.toString(36).toUpperCase() + '-' + role.toUpperCase();
  const acceptedBriefing = seed.toString(36).toUpperCase() + '-' + other.toUpperCase();
  const warning = ferryWarning(seed).map(i => ferryPiers[i]).join(' or ');
  const trial = ferry(seed, 0, { times: solo || role === 'navigator' || accepted, warning: solo || role === 'lookout' || accepted });

  function reset(nextRole: Role, nextSeed = seed) {
    chooseRole(nextRole);
    setSeed(nextSeed);
    setResult(undefined);
    setPicked([-1, -1, -1]);
    accept(false);
    setNote('');
    setNotice('');
    setCopied(false);
    setSolo(false);
  }

  return <section className="voyage-card crew-card" aria-labelledby="crew-heading">
    <header><div><p className="voyage-kicker">Agent Kingdoms</p><h2 id="crew-heading">The Last Ferry · Crew Dispatch</h2></div>
      <button className="voyage-secondary" onClick={onClose}>Return to the atlas</button></header>
    <p>Split the briefing with a friend. The navigator receives scout times and the lookout gets the warning. Compare the reports before you dispatch.</p>
    <div className="voyage-actions">
      <button className="voyage-secondary" aria-pressed={role === 'navigator'} onClick={() => reset('navigator')}>Navigator</button>
      <button className="voyage-secondary" aria-pressed={role === 'lookout'} onClick={() => reset('lookout')}>Lookout</button>
      <button className="voyage-secondary" aria-pressed={solo} onClick={() => { setSolo(!solo); setResult(undefined); }}>Inspect both roles solo</button>
    </div>
    <div className="crew-briefing">
      {(solo || role === 'navigator' || accepted) && <div>
        <h3>Navigator’s scout times</h3>
        <ul>{ferryTimes.map((times, i) => <li key={i}>{ferryPiers[i]} · A/B/C {times.join(' / ')} ticks</li>)}</ul>
      </div>}
      {(solo || role === 'lookout' || accepted) && <div><h3>Lookout’s warning</h3><p>Either <strong>{warning}</strong> will be stale.</p></div>}
    </div>
    {!solo && <details className="voyage-share">
      <summary>Send the other briefing</summary>
      <label>Partner link<input value={link.href} readOnly onFocus={event => event.target.select()} /></label>
      <button className="voyage-secondary" onClick={async () => {
        try { await navigator.clipboard.writeText(link.href); setCopied(true); } catch { /* The link remains selectable. */ }
      }}>{copied ? 'Copied' : 'Copy partner link'}</button>
      <p>Give your partner this report code <strong>{reportId}</strong>.</p>
      <form className="voyage-actions" onSubmit={event => {
        event.preventDefault();
        const valid = note.trim().toUpperCase() === acceptedBriefing;
        accept(valid);
        setNotice(valid ? 'Partner report received for this rescue.' : 'This code does not match the other role on this rescue.');
      }}>
        <label>Partner’s report code<input value={note} maxLength={32} onChange={event => setNote(event.target.value)} /></label>
        <button className="voyage-secondary">Read partner report</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </details>}
    <p>{trial.target}</p>
    <form className="dungeon-controls" onSubmit={event => { event.preventDefault(); setResult(trial.check(picked)); }}>
      {trial.fields.map((item, i) => <label key={item.label}>{item.label}<select value={picked[i]} onChange={event =>
        setPicked(previous => previous.map((value, index) => index === i ? Number(event.target.value) : value))}>
        <option value={-1}>Assign a scout</option>
        {item.options.map((name, index) => <option key={name} value={index}>{name}</option>)}
      </select></label>)}
      <button className="voyage-primary" disabled={picked.some(value => value < 0) || !(solo || accepted)}><Icon name="wand" /> Dispatch the crew</button>
    </form>
    {result && <div className="voyage-report" data-pass={result.pass} role="status">
      <strong>{result.pass ? 'The ferry departs' : 'The ferry stays at the quay'}</strong>
      <div>{result.result} {result.reason}</div>
      {result.pass && <button className="voyage-secondary" onClick={() => reset(role, freshSeed())}>Try a different warning</button>}
    </div>}
  </section>;
}
