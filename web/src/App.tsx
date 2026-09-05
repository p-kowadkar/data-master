import { useEffect, useMemo, useState } from 'react';
import type { ConceptsFile, Concept, NodeType } from './atlas/types';
import AtlasMap from './atlas/AtlasMap';
import DetailPanel from './atlas/DetailPanel';
import LearningChamber from './atlas/LearningChamber';
import { LandmarkGlyph, LANDMARK_LABEL } from './atlas/glyphs';
import { routeOrder } from './atlas/layout';
import CampaignWorld from './campaign/CampaignWorld';
import CampaignChamber from './campaign/CampaignChamber';
import Capstone from './campaign/Capstone';
import type { CampaignChapter, CampaignData, CampaignNode, CampaignProgress } from './campaign/types';
import { DEFAULT_CAMPAIGN_PROGRESS } from './campaign/types';

const CURRENT_ID = 'attention';
const CAPITAL_ID = 'transformers';
const STORAGE_KEY = 'ai-atlas-attention-campaign-v1';
const CAMPAIGN_STORAGE_KEY = 'ai-atlas-full-campaign-v1';

const VIEWS: { id: string; label: string; viewBox: string }[] = [
  { id: 'world', label: 'World', viewBox: '0 0 1600 1000' },
  { id: 'mathematical-foundations', label: 'Foundations', viewBox: '40 520 520 440' },
  { id: 'foundation-model-empire', label: 'Empire', viewBox: '440 80 1120 760' },
];
const LEGEND_ORDER: NodeType[] = ['foundation', 'representation', 'mechanism', 'structure', 'architecture'];
type Screen = 'map' | 'chamber' | 'campaign' | 'campaign-chamber' | 'capstone';
type AttentionProgress = { visitedDepths: string[]; gateCleared: boolean };
const EMPTY_ATTENTION_PROGRESS: AttentionProgress = { visitedDepths: [], gateCleared: false };

function loadStored<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? { ...fallback as object, ...JSON.parse(value) } as T : fallback; } catch { return fallback; }
}

export default function App() {
  const [data, setData] = useState<ConceptsFile | null>(null);
  const [campaign, setCampaign] = useState<CampaignData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('map');
  const [view, setView] = useState('world');
  const [depth, setDepth] = useState<'L1' | 'L2' | 'L3' | 'L4' | 'L5'>('L1');
  const [attentionProgress, setAttentionProgress] = useState<AttentionProgress>(() => loadStored(STORAGE_KEY, EMPTY_ATTENTION_PROGRESS));
  const [campaignProgress, setCampaignProgress] = useState<CampaignProgress>(() => loadStored(CAMPAIGN_STORAGE_KEY, DEFAULT_CAMPAIGN_PROGRESS));
  const [campaignChapter, setCampaignChapter] = useState<CampaignChapter | null>(null);
  const [campaignNode, setCampaignNode] = useState<CampaignNode | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/concepts.json').then((response) => { if (!response.ok) throw new Error(`concepts.json ${response.status}`); return response.json() as Promise<ConceptsFile>; }),
      fetch('/campaign.json').then((response) => { if (!response.ok) throw new Error(`campaign.json ${response.status}`); return response.json() as Promise<CampaignData>; }),
    ]).then(([concepts, fullCampaign]) => { setData(concepts); setCampaign(fullCampaign); }).catch((reason) => setError(String(reason)));
  }, []);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(attentionProgress)); }, [attentionProgress]);
  useEffect(() => { localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(campaignProgress)); }, [campaignProgress]);

  const selected: Concept | null = useMemo(() => data?.concepts.find((concept) => concept.id === selectedId) ?? null, [data, selectedId]);
  const ordered = useMemo(() => (data ? routeOrder(data.concepts) : []), [data]);
  const viewBox = VIEWS.find((item) => item.id === view)?.viewBox ?? VIEWS[0].viewBox;
  const mapCurrentId = attentionProgress.gateCleared ? 'transformer-block' : CURRENT_ID;
  const campaignClearedCount = campaignProgress.clearedNodes.length;
  const campaignNodeCount = campaign?.nodeCount ?? 0;

  const enterChamber = (id: string) => { setSelectedId(id); setDepth('L1'); setScreen('chamber'); };
  const openCampaignNode = (chapter: CampaignChapter, node: CampaignNode) => { setCampaignChapter(chapter); setCampaignNode(node); setCampaignProgress((current) => ({ ...current, selectedChapter: chapter.id, selectedNode: node.id })); setScreen('campaign-chamber'); };
  const clearCampaignNode = () => { if (!campaignNode || !campaignChapter) return; setCampaignProgress((current) => { const nodes = Array.from(new Set([...current.clearedNodes, campaignNode.id])); const chapterDone = campaignChapter.nodes.every((node) => nodes.includes(node.id)); return { ...current, clearedNodes: nodes, clearedChapters: chapterDone ? Array.from(new Set([...current.clearedChapters, campaignChapter.id])) : current.clearedChapters }; }); };

  if (screen === 'campaign' && campaign) return <CampaignWorld chapters={campaign.chapters} clearedNodes={campaignProgress.clearedNodes} selectedChapterId={campaignProgress.selectedChapter} onSelectChapter={(id) => setCampaignProgress((current) => ({ ...current, selectedChapter: id }))} onOpenNode={openCampaignNode} onBack={() => setScreen('map')} onOpenCapstone={() => setScreen('capstone')} />;
  if (screen === 'campaign-chamber' && campaignChapter && campaignNode) return <CampaignChamber chapter={campaignChapter} node={campaignNode} cleared={campaignProgress.clearedNodes.includes(campaignNode.id)} onClose={() => setScreen('campaign')} onClear={clearCampaignNode} />;
  if (screen === 'capstone' && campaign) return <Capstone nodeCount={campaignNodeCount} clearedCount={campaignClearedCount} complete={campaignProgress.capstoneComplete} onComplete={() => setCampaignProgress((current) => ({ ...current, capstoneComplete: true }))} onClose={() => setScreen('campaign')} />;
  if (screen === 'chamber' && selected) return <div className="app chamber-app"><LearningChamber concept={selected} depth={depth} visitedDepths={attentionProgress.visitedDepths} gateCleared={attentionProgress.gateCleared} onDepth={setDepth} onGateCleared={() => setAttentionProgress((current) => ({ ...current, gateCleared: true, visitedDepths: Array.from(new Set([...current.visitedDepths, 'L5'])) }))} onBack={() => setScreen('map')} /></div>;

  return <div className="app">
    <header className="topbar"><div className="brand"><span className="brand-mark">✶</span><div><div className="brand-name">AI ATLAS</div><div className="brand-sub">The Broken Signal · Attention Observatory</div></div></div><div className="campaign-state"><span className="state-dot" /> {attentionProgress.gateCleared ? 'Signal restored · Road open' : 'Expedition in progress'}</div><button className="campaign-launch" onClick={() => setScreen('campaign')}>Open full campaign →</button><div className="provenance">{data ? `${data.concepts.length} route nodes · ${campaignNodeCount} mapped` : 'loading atlas…'}</div></header>
    <div className="stage"><div className="map-wrap">{error && <div className="error">Failed to load: {error}</div>}{data && <AtlasMap concepts={data.concepts} selectedId={selectedId} currentId={mapCurrentId} capitalId={CAPITAL_ID} onSelect={(id) => setSelectedId((current) => current === id ? null : id)} viewBox={viewBox} />}<div className="player-hud"><div className="player-token">✦</div><div><strong>THE WAYFINDER</strong><span>{attentionProgress.gateCleared ? 'The road answers your signal.' : 'Find the source of the broken signal.'}</span></div></div>{!attentionProgress.gateCleared ? <button className="npc-mission" onClick={() => enterChamber('attention')}><span className="npc-avatar mira">M</span><span><b>Mira Venn · Attention Engineer</b><small>“The observatory is losing focus. I need someone who can read the numbers.”</small></span><i>Enter mission →</i></button> : <div className="unlock-banner"><span>✦</span><div><b>OBSERVATORY REPAIRED</b><small>The road to the Transformer Block is open.</small></div></div>}<div className="zoom-controls">{VIEWS.map((item) => <button key={item.id} className={'zoom-btn' + (view === item.id ? ' active' : '')} onClick={() => setView(item.id)}>{item.label}</button>)}</div><div className="legend"><div className="legend-title">Landmarks</div><div className="legend-grid">{LEGEND_ORDER.map((type) => <div className="legend-item" key={type}><svg viewBox="-14 -14 28 28" className="legend-glyph"><LandmarkGlyph type={type} /></svg><span>{LANDMARK_LABEL[type]}</span></div>)}</div><div className="legend-keys"><div className="legend-key"><span className="swatch road" /> charted route</div><div className="legend-key"><span className="swatch fog" /> uncharted road</div><div className="legend-key"><span className="swatch current" /> player objective</div></div></div></div><DetailPanel selected={selected} ordered={ordered} currentId={mapCurrentId} capitalId={CAPITAL_ID} gateCleared={attentionProgress.gateCleared} visitedDepths={attentionProgress.visitedDepths} onSelect={(id) => setSelectedId((current) => current === id ? null : id)} onEnter={enterChamber} onClose={() => setSelectedId(null)} /></div>
  </div>;
}
