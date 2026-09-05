import { useEffect, useMemo, useState } from 'react';
import type { ConceptsFile, Concept, NodeType } from './atlas/types';
import AtlasMap from './atlas/AtlasMap';
import DetailPanel from './atlas/DetailPanel';
import LearningChamber from './atlas/LearningChamber';
import { LandmarkGlyph, LANDMARK_LABEL } from './atlas/glyphs';
import { routeOrder } from './atlas/layout';

const CURRENT_ID = 'attention';
const CAPITAL_ID = 'transformers';
const STORAGE_KEY = 'ai-atlas-attention-campaign-v1';

const VIEWS: { id: string; label: string; viewBox: string }[] = [
  { id: 'world', label: 'World', viewBox: '0 0 1600 1000' },
  { id: 'mathematical-foundations', label: 'Foundations', viewBox: '40 520 520 440' },
  { id: 'foundation-model-empire', label: 'Empire', viewBox: '440 80 1120 760' },
];

const LEGEND_ORDER: NodeType[] = ['foundation', 'representation', 'mechanism', 'structure', 'architecture'];
type Screen = 'map' | 'chamber';
type CampaignProgress = { visitedDepths: string[]; gateCleared: boolean };
const EMPTY_PROGRESS: CampaignProgress = { visitedDepths: [], gateCleared: false };

function loadProgress(): CampaignProgress {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return EMPTY_PROGRESS;
    const parsed = JSON.parse(stored) as Partial<CampaignProgress>;
    return { visitedDepths: Array.isArray(parsed.visitedDepths) ? parsed.visitedDepths : [], gateCleared: Boolean(parsed.gateCleared) };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export default function App() {
  const [data, setData] = useState<ConceptsFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('map');
  const [view, setView] = useState('world');
  const [depth, setDepth] = useState<'L1' | 'L2' | 'L3' | 'L4' | 'L5'>('L1');
  const [progress, setProgress] = useState<CampaignProgress>(() => loadProgress());

  useEffect(() => {
    fetch('/concepts.json')
      .then((response) => { if (!response.ok) throw new Error(`concepts.json ${response.status}`); return response.json(); })
      .then((contents: ConceptsFile) => setData(contents))
      .catch((reason) => setError(String(reason)));
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [progress]);

  const selected: Concept | null = useMemo(() => data?.concepts.find((concept) => concept.id === selectedId) ?? null, [data, selectedId]);
  const ordered = useMemo(() => (data ? routeOrder(data.concepts) : []), [data]);
  const viewBox = VIEWS.find((item) => item.id === view)?.viewBox ?? VIEWS[0].viewBox;
  const mapCurrentId = progress.gateCleared ? 'transformer-block' : CURRENT_ID;

  const markDepth = (nextDepth: string) => {
    setProgress((current) => ({ ...current, visitedDepths: Array.from(new Set([...current.visitedDepths, nextDepth])) }));
  };

  const enterChamber = (id: string) => {
    setSelectedId(id);
    setDepth('L1');
    setScreen('chamber');
  };

  if (screen === 'chamber' && selected) {
    return (
      <div className="app chamber-app">
        <LearningChamber
          concept={selected}
          depth={depth}
          visitedDepths={progress.visitedDepths}
          gateCleared={progress.gateCleared}
          onDepth={setDepth}
          onGateCleared={() => setProgress((current) => ({ ...current, gateCleared: true, visitedDepths: Array.from(new Set([...current.visitedDepths, 'L5'])) }))}
          onBack={() => setScreen('map')}
        />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">✶</span>
          <div><div className="brand-name">AI ATLAS</div><div className="brand-sub">The Broken Signal · Attention Observatory</div></div>
        </div>
        <div className="campaign-state"><span className="state-dot" /> {progress.gateCleared ? 'Signal restored · Road open' : 'Expedition in progress'}</div>
        <div className="provenance">{data ? `${data.concepts.length} destinations · campaign 01` : 'loading atlas…'}</div>
      </header>

      <div className="stage">
        <div className="map-wrap">
          {error && <div className="error">Failed to load: {error}</div>}
          {data && <AtlasMap concepts={data.concepts} selectedId={selectedId} currentId={mapCurrentId} capitalId={CAPITAL_ID} onSelect={(id) => setSelectedId((current) => current === id ? null : id)} viewBox={viewBox} />}
          <div className="player-hud"><div className="player-token">✦</div><div><strong>THE WAYFINDER</strong><span>{progress.gateCleared ? 'The road answers your signal.' : 'Find the source of the broken signal.'}</span></div></div>
          {!progress.gateCleared && <button className="npc-mission" onClick={() => enterChamber('attention')}><span className="npc-avatar mira">M</span><span><b>Mira Venn · Attention Engineer</b><small>“The observatory is losing focus. I need someone who can read the numbers.”</small></span><i>Enter mission →</i></button>}
          {progress.gateCleared && <div className="unlock-banner"><span>✦</span><div><b>OBSERVATORY REPAIRED</b><small>The road to the Transformer Block is open.</small></div></div>}
          <div className="zoom-controls">{VIEWS.map((item) => <button key={item.id} className={'zoom-btn' + (view === item.id ? ' active' : '')} onClick={() => setView(item.id)}>{item.label}</button>)}</div>
          <div className="legend"><div className="legend-title">Landmarks</div><div className="legend-grid">{LEGEND_ORDER.map((type) => <div className="legend-item" key={type}><svg viewBox="-14 -14 28 28" className="legend-glyph"><LandmarkGlyph type={type} /></svg><span>{LANDMARK_LABEL[type]}</span></div>)}</div><div className="legend-keys"><div className="legend-key"><span className="swatch road" /> charted route</div><div className="legend-key"><span className="swatch fog" /> uncharted road</div><div className="legend-key"><span className="swatch current" /> player objective</div></div></div>
        </div>
        {selected && <DetailPanel selected={selected} ordered={ordered} currentId={mapCurrentId} capitalId={CAPITAL_ID} gateCleared={progress.gateCleared} visitedDepths={progress.visitedDepths} onSelect={(id) => setSelectedId((current) => current === id ? null : id)} onEnter={enterChamber} onClose={() => setSelectedId(null)} />}
        {!selected && <DetailPanel selected={null} ordered={ordered} currentId={mapCurrentId} capitalId={CAPITAL_ID} gateCleared={progress.gateCleared} visitedDepths={progress.visitedDepths} onSelect={(id) => setSelectedId((current) => current === id ? null : id)} onEnter={enterChamber} onClose={() => setSelectedId(null)} />}
      </div>
    </div>
  );
}
