import { useEffect, useState } from 'react';
import type { Concept } from './types';
import { LANDMARK_LABEL, LandmarkGlyph } from './glyphs';
import { prettyTarget } from './layout';
import DepthViewer from './DepthViewer';
import GateView from './GateView';
import { hasCompletedReturn } from './progress';
import type { TrialVariant } from './pyodide';

interface Props {
  selected: Concept | null;
  ordered: Concept[];
  currentId: string;
  capitalId: string;
  lockedIds: Set<string>;
  passedGateIds: Set<string>;
  onSelect: (id: string) => void;
  onGatePassed: (id: string) => void;
  onClose: () => void;
  startLighthouse?: boolean;
}

export default function DetailPanel({ selected, ordered, currentId, capitalId, lockedIds, passedGateIds, onSelect, onGatePassed, onClose, startLighthouse = false }: Props) {
  const [depthLevels, setDepthLevels] = useState<Record<string, string> | null>(null);
  const [openLevel, setOpenLevel] = useState<string | null>(null);
  const [trial, setTrial] = useState<TrialVariant | null>(startLighthouse ? 'lighthouse' : null);

  useEffect(() => {
    setDepthLevels(null);
    setOpenLevel(null);
    setTrial(startLighthouse ? 'lighthouse' : null);
    if (!selected) return;
    let cancelled = false;
    fetch(`depths/${selected.id}.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => { if (!cancelled) setDepthLevels(d.levels); })
      .catch(() => { /* no depths file yet for this destination -- stays uninteractive */ });
    return () => { cancelled = true; };
  }, [selected?.id, startLighthouse]);

  if (!selected) {
    return (
      <ExpeditionLog
        ordered={ordered}
        currentId={currentId}
        capitalId={capitalId}
        lockedIds={lockedIds}
        onSelect={onSelect}
      />
    );
  }

  const c = selected;

  if (trial && c.gate) {
    const next = c.roads.find((road) => road.inSlice && road.direction === 'unlock');
    return (
      <>
        <GateView key={trial} conceptId={c.id} gateId={c.gate.id} variant={trial} completed={passedGateIds.has(c.id)}
          returnCompleted={trial === 'return' && hasCompletedReturn(c.id)}
          hidden={Boolean(openLevel && depthLevels)} onClose={startLighthouse ? onClose : () => setTrial(null)}
          exitLabel={startLighthouse ? 'Back to expedition' : 'Back to Attention'}
          onPass={() => onGatePassed(c.id)} onRead={depthLevels ? setOpenLevel : undefined}
          onReturn={() => setTrial('return')}
          onContinue={next && !lockedIds.has(next.to) ? () => onSelect(next.to) : undefined} />
        {openLevel && depthLevels && (
          <DepthViewer conceptId={c.id} conceptName={c.name} levels={depthLevels}
            initialLevel={openLevel} onClose={() => setOpenLevel(null)} backLabel="Return to the lighthouse" />
        )}
      </>
    );
  }

  if (openLevel && depthLevels) {
    return (
      <DepthViewer
        conceptId={c.id}
        conceptName={c.name}
        levels={depthLevels}
        initialLevel={openLevel}
        onClose={() => setOpenLevel(null)}
      />
    );
  }

  const arrivals = c.roads.filter((r) => r.direction === 'prerequisite');
  const departures = c.roads.filter((r) => r.direction === 'unlock');

  return (
    <aside className="panel">
      <button className="panel-close" onClick={onClose} aria-label="Close">✕</button>
      <div className="bearings">{c.territory.replace(/-/g, ' ')} &middot; bearing {c.nodeRef}</div>
      <h2 className="panel-title">{c.name}</h2>
      <div className="flavor">
        {LANDMARK_LABEL[c.type]} &middot; <span>a {c.type} district</span>
        {c.id === capitalId && <em> &middot; capital of the empire</em>}
        {c.id === currentId && <em> &middot; current expedition</em>}
      </div>

      <p className="lede">{c.summary}</p>

      {c.gate && (
        <>
          <button className="trial" onClick={() => setTrial('lighthouse')}>
            {passedGateIds.has(c.id) ? 'Revisit the Silent Lighthouse' : 'Investigate the Silent Lighthouse'}
          </button>
          {passedGateIds.has(c.id) && (
            <button className="trial" onClick={() => setTrial('return')}>
              {hasCompletedReturn(c.id) ? 'Replay the return mission' : 'Try the return mission'}
            </button>
          )}
        </>
      )}

      <section className="dossier-block">
        <h3>The roads</h3>
        <ul className="roads-prose">
          {arrivals.map((r) => (
            <li key={'a' + r.to}><span className="arrow">←</span> arrives from <b>{prettyTarget(r.to)}</b>{!r.inSlice && <span className="uncharted"> (uncharted)</span>}</li>
          ))}
          {departures.map((r) => (
            <li key={'d' + r.to}><span className="arrow">→</span> {r.to === 'multi-head-attention' ? 'branches to' : 'continues to'} <b>{prettyTarget(r.to)}</b>{!r.inSlice && <span className="uncharted"> (uncharted{r.to === 'multi-head-attention' ? ' district' : ''})</span>}</li>
          ))}
        </ul>
      </section>

      <section className="dossier-block">
        <h3>Records &amp; sightings</h3>
        <ul className="records">
          {c.artifacts.map((a) => (
            <li key={a.id}>
              <span className="rec-title">{a.title}</span>
              <span className="rec-meta">{a.authors}{a.year ? `, ${a.year}` : ''} &middot; {a.kind}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="dossier-block">
        <h3>Charted depths</h3>
        {depthLevels ? (
          <div className="depths-enter">
            {c.depths.map((l) => (
              <button key={l} className="depth-chip" onClick={() => setOpenLevel(l)}>{l}</button>
            ))}
          </div>
        ) : (
          <>
            <div className="depths-inline">{c.depths.join('  ·  ')}</div>
            <p className="quiet">Chambers are mapped but not yet enterable.</p>
          </>
        )}
      </section>

      {c.spell.curatedText && (
        <section className="dossier-block">
          <h3>Field note</h3>
          <blockquote className="spell">{c.spell.curatedText}</blockquote>
          <p className="quiet">Carry this to your own AI to descend deeper.</p>
        </section>
      )}
    </aside>
  );
}

function ExpeditionLog({ ordered, currentId, capitalId, lockedIds, onSelect }: { ordered: Concept[]; currentId: string; capitalId: string; lockedIds: Set<string>; onSelect: (id: string) => void }) {
  const current = ordered.find((c) => c.id === currentId);
  const nextRoad = current?.roads.find((r) => r.inSlice && r.direction === 'unlock');
  const next = nextRoad ? ordered.find((c) => c.id === nextRoad.to) : undefined;
  const nextLocked = next ? lockedIds.has(next.id) : false;
  const uncharted = Array.from(new Set(ordered.flatMap((c) => c.roads.filter((r) => !r.inSlice).map((r) => r.to))));
  const currentIdx = ordered.findIndex((c) => c.id === currentId);

  return (
    <aside className="panel expedition">
      <div className="exp-head">Expedition Log</div>
      <div className="exp-route">The Attention Route &middot; {ordered.length} districts</div>

      {current && (
        <button className="here-card" onClick={() => onSelect(current.id)}>
          <div className="here-tag">You are here</div>
          <div className="here-name">{current.name}</div>
          <div className="here-sum">{current.summary.split('.')[0]}.</div>
        </button>
      )}

      <section className="dossier-block">
        <h3>Itinerary</h3>
        <ol className="itinerary">
          {ordered.map((c, i) => {
            const locked = lockedIds.has(c.id);
            const state = c.id === currentId ? 'now' : i < currentIdx ? 'behind' : 'ahead';
            return (
              <li
                key={c.id}
                className={'itin ' + state + (locked ? ' locked' : '')}
              >
                <button className="itin-stop" type="button" disabled={locked} onClick={() => onSelect(c.id)}>
                  <svg viewBox="-14 -14 28 28" className="itin-glyph" aria-hidden="true"><LandmarkGlyph type={c.type} /></svg>
                  <span className="itin-name">{c.name}</span>
                  {c.id === currentId && <span className="itin-flag">expedition</span>}
                  {c.id === capitalId && <span className="itin-flag cap">✦ capital</span>}
                  {locked && <span className="itin-flag lock">🔒 locked</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {next && (
        <section className="dossier-block">
          <h3>Next waypoint</h3>
          {nextLocked ? (
            <div className="next-card locked">
              <span className="arrow">🔒</span> {next.name}
              <span className="next-sum">Clear the trial guarding the road here first.</span>
            </div>
          ) : (
            <button className="next-card" onClick={() => onSelect(next.id)}>
              <span className="arrow">→</span> {next.name}
              <span className="next-sum">{next.summary.split('.')[0]}.</span>
            </button>
          )}
        </section>
      )}

      <section className="dossier-block">
        <h3>Uncharted roads</h3>
        <ul className="uncharted-list">
          {uncharted.map((t) => (
            <li key={t}><span className="dots">···</span> {prettyTarget(t)}{t === 'multi-head-attention' && <em> (a district off Attention)</em>}</li>
          ))}
        </ul>
        <p className="quiet">Roads leading beyond the charted slice.</p>
      </section>
    </aside>
  );
}
