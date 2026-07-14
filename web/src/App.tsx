import { useEffect, useMemo, useState } from 'react';
import type { ConceptsFile, Concept, NodeType } from './atlas/types';
import AtlasMap from './atlas/AtlasMap';
import DetailPanel from './atlas/DetailPanel';
import { LandmarkGlyph, LANDMARK_LABEL } from './atlas/glyphs';
import { routeOrder } from './atlas/layout';

const CURRENT_ID = 'attention';
const CAPITAL_ID = 'transformers';

const VIEWS: { id: string; label: string; viewBox: string }[] = [
  { id: 'world', label: 'World', viewBox: '0 0 1600 1000' },
  { id: 'mathematical-foundations', label: 'Math. Foundations', viewBox: '40 520 520 440' },
  { id: 'foundation-model-empire', label: 'Foundation Model Empire', viewBox: '440 80 1120 760' },
];

const LEGEND_ORDER: NodeType[] = ['foundation', 'representation', 'mechanism', 'structure', 'architecture'];

export default function App() {
  const [data, setData] = useState<ConceptsFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState('world');

  useEffect(() => {
    fetch('concepts.json')
      .then((r) => { if (!r.ok) throw new Error(`concepts.json ${r.status}`); return r.json(); })
      .then((d: ConceptsFile) => setData(d))
      .catch((e) => setError(String(e)));
  }, []);

  const selected: Concept | null = useMemo(() => data?.concepts.find((c) => c.id === selectedId) ?? null, [data, selectedId]);
  const ordered = useMemo(() => (data ? routeOrder(data.concepts) : []), [data]);
  const viewBox = VIEWS.find((v) => v.id === view)?.viewBox ?? VIEWS[0].viewBox;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">✶</span>
          <div>
            <div className="brand-name">AI ATLAS</div>
            <div className="brand-sub">Foundation Model Empire &middot; The Attention Route</div>
          </div>
        </div>
        <div className="provenance">{data ? `rendered from concepts.json · ${data.concepts.length} nodes · v${data.version}` : 'loading…'}</div>
      </header>

      <div className="stage">
        <div className="map-wrap">
          {error && <div className="error">Failed to load: {error}</div>}
          {data && (
            <AtlasMap
              concepts={data.concepts}
              selectedId={selectedId}
              currentId={CURRENT_ID}
              capitalId={CAPITAL_ID}
              onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
              viewBox={viewBox}
            />
          )}

          <div className="zoom-controls">
            {VIEWS.map((v) => (
              <button key={v.id} className={'zoom-btn' + (view === v.id ? ' active' : '')} onClick={() => setView(v.id)}>{v.label}</button>
            ))}
          </div>

          <div className="legend">
            <div className="legend-title">Landmarks</div>
            <div className="legend-grid">
              {LEGEND_ORDER.map((t) => (
                <div className="legend-item" key={t}>
                  <svg viewBox="-14 -14 28 28" className="legend-glyph"><LandmarkGlyph type={t} /></svg>
                  <span>{LANDMARK_LABEL[t]}</span>
                </div>
              ))}
            </div>
            <div className="legend-keys">
              <div className="legend-key"><span className="swatch road" /> charted route</div>
              <div className="legend-key"><span className="swatch fog" /> beyond the slice</div>
              <div className="legend-key"><span className="swatch current" /> current destination</div>
            </div>
          </div>
        </div>

        <DetailPanel
          selected={selected}
          ordered={ordered}
          currentId={CURRENT_ID}
          capitalId={CAPITAL_ID}
          onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
          onClose={() => setSelectedId(null)}
        />
      </div>
    </div>
  );
}
