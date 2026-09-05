import { useState } from 'react';

type Props = { nodeCount: number; clearedCount: number; complete: boolean; onComplete: () => void; onClose: () => void };

const PARTS = ['Token stream', 'Embedding field', 'Attention lens', 'Residual path', 'Generation loop'];

export default function Capstone({ nodeCount, clearedCount, complete, onComplete, onClose }: Props) {
  const [assembled, setAssembled] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const ready = assembled.length === PARTS.length;
  const assemble = (part: string) => setAssembled((current) => current.includes(part) ? current : [...current, part]);
  const run = () => { if (ready) { setFeedback('The Atlas Beacon is awake. You built a system that can explain itself, test itself, and keep a stable path through uncertainty.'); onComplete(); } else setFeedback('The Beacon is still missing a component. Trace every road before you light it.'); };
  return <div className="capstone-overlay" role="dialog" aria-modal="true"><div className="capstone-modal"><header><div><span className="section-kicker">FINAL EXPEDITION · THE ATLAS BEACON</span><h1>{complete ? 'The Beacon answers' : 'Build the Atlas Beacon'}</h1><p>{complete ? 'The world is connected again. What you built remains yours to inspect.' : 'The Beacon is not a boss. It is a system you must assemble, run, break, and repair.'}</p></div><button className="close-gate" onClick={onClose}>×</button></header><div className="capstone-stats"><div><strong>{clearedCount}</strong><span>nodes mastered</span></div><div><strong>{nodeCount}</strong><span>nodes mapped</span></div><div><strong>{complete ? '100%' : '5 parts'}</strong><span>beacon status</span></div></div><div className="beacon-stage"><div className="beacon-orbit orbit-one" /><div className="beacon-orbit orbit-two" /><div className={`beacon-core ${complete ? 'lit' : ''}`}>✦</div><div className="beacon-label">{complete ? 'SIGNAL RESTORED' : 'ASSEMBLY REQUIRED'}</div></div><div className="assembly-grid">{PARTS.map((part, index) => <button key={part} className={assembled.includes(part) || complete ? 'assembled' : ''} onClick={() => assemble(part)}><span>{index + 1}</span><b>{part}</b><small>{assembled.includes(part) || complete ? 'connected' : 'inspect component'}</small></button>)}</div>{feedback && <div className={`capstone-feedback ${complete ? 'good' : ''}`}>{feedback}</div>}<footer><button className="hint-button" onClick={() => setAssembled(PARTS)}>Assemble the known components</button><button className="run-button" onClick={run}>{complete ? 'Run the Beacon again' : 'Ignite the Beacon →'}</button></footer></div></div>;
}
