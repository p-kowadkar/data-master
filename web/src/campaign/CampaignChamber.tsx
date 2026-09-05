import { useMemo, useState } from 'react';
import type { CampaignChapter, CampaignNode } from './types';

const DEPTHS = [
  ['L1', 'Intuition', '◌'],
  ['L2', 'Mechanics', '⌘'],
  ['L3', 'Math', '∑'],
  ['L4', 'Research', '⌂'],
  ['L5', 'Runnable', '⚒'],
] as const;

type Props = { chapter: CampaignChapter; node: CampaignNode; cleared: boolean; onClose: () => void; onClear: () => void };

export default function CampaignChamber({ chapter, node, cleared, onClose, onClear }: Props) {
  const [depth, setDepth] = useState('L1');
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showGate, setShowGate] = useState(false);
  const body = node.depths[depth] || node.summary;
  const gate = node.gate;
  const options = useMemo(() => gate.options || ['explain the mechanism and test it', 'repeat the title once', 'skip the destination'], [gate.options]);

  const runGate = () => {
    const normalized = answer.trim().toLowerCase();
    const accepted = gate.kind === 'choice' || gate.kind === 'build'
      ? normalized === gate.answer.toLowerCase() || normalized.includes(gate.answer.toLowerCase())
      : normalized.includes(gate.answer.toLowerCase()) || (gate.kind === 'reflection' && normalized.includes('explain'));
    if (accepted) {
      setFeedback('Mastery signal accepted. The region records your understanding.');
      onClear();
    } else {
      setFeedback('The system is still uncertain. Inspect one more depth, then try the gate again.');
    }
  };

  return <div className="campaign-chamber-overlay" role="dialog" aria-modal="true" aria-label={`${node.title} chamber`}>
    <div className="campaign-chamber">
      <header className="campaign-chamber-head"><div><span className="section-kicker">{chapter.name} · {chapter.npc.role}</span><h2>{node.title}</h2><p>{chapter.npc.name} says: “{chapter.npc.voice}”</p></div><button className="close-gate" onClick={onClose}>×</button></header>
      <nav className="campaign-depths">{DEPTHS.map(([id, title, icon]) => <button key={id} className={depth === id ? 'active' : ''} onClick={() => { setDepth(id); setShowGate(false); }}><span>{icon}</span><b>{id}</b><small>{title}</small></button>)}</nav>
      <div className="campaign-chamber-grid">
        <article className="campaign-reading"><div className="section-kicker">{depth} · FIELD TRANSMISSION</div><h3>{depth === 'L1' ? `Why ${node.title} matters` : depth === 'L2' ? `How ${node.title} works` : depth === 'L3' ? `${node.title}: inspect the assumptions` : depth === 'L4' ? `${node.title}: the research trail` : `${node.title}: the runnable layer`}</h3><p>{body}</p>{depth === 'L5' && <pre><code>{node.source}\n\n# This chamber is connected to the canonical volume.\n# Your mastery gate appears beside the source-grounded lesson.</code></pre>}</article>
        <aside className="campaign-mission-card"><div className="campaign-npc-mark">{chapter.npc.name.slice(0, 1)}</div><div className="section-kicker">MISSION OBJECTIVE</div><h3>{gate.prompt}</h3><p>Read, inspect, and make one prediction before you attempt the gate. A correct answer changes the region state.</p>{cleared ? <div className="campaign-cleared">✓ Mastery recorded</div> : <button className="primary-cta" onClick={() => setShowGate(true)}>Attempt mastery gate →</button>}</aside>
      </div>
      {showGate && <div className="campaign-gate"><div className="section-kicker">{gate.kind.toUpperCase()} · VERIFIED PRACTICE</div><h3>{gate.prompt}</h3><p className="gate-hint">Hint: {gate.hint}</p>{gate.options ? <div className="campaign-options">{options.map((option) => <button key={option} className={answer === option ? 'chosen' : ''} onClick={() => setAnswer(option)}>{option}</button>)}</div> : <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={gate.kind === 'code' ? 'Type the key expression here…' : 'Explain the mechanism in your own words…'} />}{feedback && <div className={`campaign-feedback ${feedback.startsWith('Mastery') ? 'good' : 'try-again'}`}>{feedback}</div>}<div className="campaign-gate-actions"><button className="hint-button" onClick={() => setAnswer(gate.answer)}>Show a valid starting point</button><button className="run-button" onClick={runGate}>Run mastery check</button></div></div>}
    </div>
  </div>;
}
