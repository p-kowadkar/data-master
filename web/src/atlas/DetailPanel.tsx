import type { Concept } from './types';
import { LANDMARK_LABEL, LandmarkGlyph } from './glyphs';
import { prettyTarget } from './layout';

interface Props {
  selected: Concept | null;
  ordered: Concept[];
  currentId: string;
  capitalId: string;
  gateCleared: boolean;
  visitedDepths: string[];
  onSelect: (id: string) => void;
  onEnter: (id: string) => void;
  onClose: () => void;
}

export default function DetailPanel({ selected, ordered, currentId, capitalId, gateCleared, visitedDepths, onSelect, onEnter, onClose }: Props) {
  if (!selected) return <ExpeditionLog ordered={ordered} currentId={currentId} capitalId={capitalId} gateCleared={gateCleared} onSelect={onSelect} onEnter={onEnter} />;

  const concept = selected;
  const arrivals = concept.roads.filter((road) => road.direction === 'prerequisite');
  const departures = concept.roads.filter((road) => road.direction === 'unlock');
  const isAttention = concept.id === 'attention';

  return (
    <aside className="panel dossier-panel">
      <button className="panel-close" onClick={onClose} aria-label="Close destination dossier">×</button>
      <div className="bearings">{concept.territory.replace(/-/g, ' ')} · bearing {concept.nodeRef}</div>
      <h2 className="panel-title">{concept.name}</h2>
      <div className="flavor">{LANDMARK_LABEL[concept.type]} · <span>a {concept.type} district</span>{concept.id === capitalId && <em> · capital of the empire</em>}{concept.id === currentId && <em> · current objective</em>}</div>
      <p className="lede">{concept.summary}</p>

      {isAttention && <div className="npc-brief"><div className="npc-avatar mira">M</div><div><b>Mira Venn</b><span>Attention Engineer</span><p>“The machine is looking everywhere and understanding nothing. Help me repair its focus.”</p></div></div>}

      {concept.gate && <div className={`trial ${gateCleared ? 'cleared' : ''}`}><b>{gateCleared ? '✓ Trial cleared' : '⚑ A trial guards the road onward'}</b><span>{gateCleared ? 'The observatory signal is stable. The next road is open.' : 'A real execution gate awaits inside the Forge.'}</span></div>}

      <button className="enter-destination" onClick={() => onEnter(concept.id)}>{isAttention ? (gateCleared ? 'Return to the repaired Observatory →' : 'Enter the Observatory →') : `Enter ${concept.name} →`}</button>

      <section className="dossier-block"><h3>The roads</h3><ul className="roads-prose">{arrivals.map((road) => <li key={'a' + road.to}><span className="arrow">←</span> arrives from <b>{prettyTarget(road.to)}</b>{!road.inSlice && <span className="uncharted"> (uncharted)</span>}</li>)}{departures.map((road) => <li key={'d' + road.to}><span className="arrow">→</span> {road.to === 'multi-head-attention' ? 'branches to' : 'continues to'} <b>{prettyTarget(road.to)}</b>{!road.inSlice && <span className="uncharted"> (uncharted{road.to === 'multi-head-attention' ? ' district' : ''})</span>}</li>)}</ul></section>

      <section className="dossier-block"><h3>Records & sightings</h3><ul className="records">{concept.artifacts.map((artifact) => <li key={artifact.id}><span className="rec-title">{artifact.title}</span><span className="rec-meta">{artifact.authors}{artifact.year ? `, ${artifact.year}` : ''} · {artifact.kind}</span></li>)}</ul></section>

      <section className="dossier-block"><h3>Depth progress</h3><div className="depth-progress">{['L1', 'L2', 'L3', 'L4', 'L5'].map((level) => <span key={level} className={visitedDepths.includes(level) ? 'filled' : ''}>{level}</span>)}</div><p className="quiet">{isAttention ? 'Descend through the chambers to earn the right to repair the signal.' : 'This destination is mapped for the next campaign chapter.'}</p></section>
    </aside>
  );
}

function ExpeditionLog({ ordered, currentId, capitalId, gateCleared, onSelect, onEnter }: { ordered: Concept[]; currentId: string; capitalId: string; gateCleared: boolean; onSelect: (id: string) => void; onEnter: (id: string) => void }) {
  const current = ordered.find((concept) => concept.id === currentId) ?? ordered.find((concept) => concept.id === 'attention');
  const nextRoad = current?.roads.find((road) => road.inSlice && road.direction === 'unlock');
  const next = nextRoad ? ordered.find((concept) => concept.id === nextRoad.to) : undefined;
  const uncharted = Array.from(new Set(ordered.flatMap((concept) => concept.roads.filter((road) => !road.inSlice).map((road) => road.to))));
  const currentIdx = ordered.findIndex((concept) => concept.id === current?.id);

  return <aside className="panel expedition">
    <div className="exp-head">Expedition Log</div>
    <div className="exp-route">The Attention Route · {ordered.length} districts</div>
    <div className="player-card"><div className="player-emblem">✦</div><div><b>The Wayfinder</b><span>{gateCleared ? 'Signal-restorer' : 'Novice engineer-explorer'}</span></div><div className="mastery-pips"><i className="lit" /><i className={gateCleared ? 'lit' : ''} /><i /><i /><i /></div></div>
    {current && <button className="here-card" onClick={() => onSelect(current.id)}><div className="here-tag">Current objective</div><div className="here-name">{current.name}</div><div className="here-sum">{gateCleared ? 'The road ahead answers your signal.' : 'The observatory is losing focus.'}</div></button>}

    <section className="dossier-block"><h3>Itinerary</h3><ol className="itinerary">{ordered.map((concept, index) => { const state = concept.id === current?.id ? 'now' : index < currentIdx ? 'behind' : 'ahead'; return <li key={concept.id} className={'itin ' + state} onClick={() => onSelect(concept.id)}><svg viewBox="-14 -14 28 28" className="itin-glyph"><LandmarkGlyph type={concept.type} /></svg><span className="itin-name">{concept.name}</span>{concept.id === current?.id && <span className="itin-flag">now</span>}{concept.id === capitalId && <span className="itin-flag cap">capital</span>}</li>; })}</ol></section>
    {next && <section className="dossier-block"><h3>Next waypoint</h3><button className="next-card" onClick={() => gateCleared ? onEnter(next.id) : onSelect(next.id)}><span className="arrow">→</span> {next.name}<span className="next-sum">{gateCleared ? 'The road is open. Enter the next district.' : 'Reach the Observatory gate to open this road.'}</span></button></section>}
    <section className="dossier-block"><h3>Mission brief</h3><p className="mission-copy">Find Mira Venn at the Attention Observatory. Descend into the mechanism, execute the repair, and restore the broken signal.</p><button className="mission-enter" onClick={() => onEnter('attention')}>{gateCleared ? 'Revisit the Observatory' : 'Begin the mission →'}</button></section>
    <section className="dossier-block"><h3>Uncharted roads</h3><ul className="uncharted-list">{uncharted.map((target) => <li key={target}><span className="dots">···</span> {prettyTarget(target)}{target === 'multi-head-attention' && <em> (district off Attention)</em>}</li>)}</ul></section>
  </aside>;
}
