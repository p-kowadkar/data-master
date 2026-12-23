import { useEffect, useMemo, useState } from 'react';
import type { ConceptsFile } from './atlas/types';
import AtlasMap from './atlas/AtlasMap';
import DetailPanel from './atlas/DetailPanel';
import CampaignMission from './atlas/CampaignMission';
import { LandmarkGlyph } from './atlas/glyphs';
import { routeOrder, computeLockedIds } from './atlas/layout';
import { getPassedGateConceptIds } from './atlas/progress';
import { CHAPTERS, loadCompletedChapters, saveCompletedChapters } from './atlas/campaign';
import type { ChapterId } from './atlas/campaign';

const CURRENT_ID = 'attention';
const CAPITAL_ID = 'transformers';
const VIEWS = [
  { id: 'world', label: 'World', viewBox: '0 0 1600 1000' },
  { id: 'math', label: 'Math Foundations', viewBox: '40 520 520 440' },
  { id: 'empire', label: 'Foundation Model Empire', viewBox: '440 80 1120 760' },
];

export default function Coast({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<ConceptsFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState(VIEWS[0]);
  const [page, setPage] = useState<'expedition' | 'map' | 'mission'>('expedition');
  const [active, setActive] = useState<ChapterId | null>(null);
  const [passedGateIds, setPassedGateIds] = useState(getPassedGateConceptIds);
  const [completed, setCompleted] = useState(loadCompletedChapters);

  useEffect(() => {
    fetch('concepts.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Map download returned ${response.status}.`);
        return response.json();
      })
      .then((concepts: ConceptsFile) => setData(concepts))
      .catch((reason) => setError(String(reason)));
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, active]);

  const ordered = useMemo(() => data ? routeOrder(data.concepts) : [], [data]);
  const lockedIds = useMemo(() => computeLockedIds(ordered, passedGateIds), [ordered, passedGateIds]);
  const nextIndex = CHAPTERS.findIndex(({ id }) => !isComplete(id));
  const current = active ? CHAPTERS.findIndex(({ id }) => id === active) : -1;
  const nextChapter = current >= 0 ? CHAPTERS[current + 1] : undefined;
  const selected = data?.concepts.find((concept) => concept.id === (page === 'mission' ? active : selectedId)) ?? null;
  const restoredCount = CHAPTERS.filter(({ id }) => isComplete(id)).length;

  function isComplete(id: ChapterId) {
    return id === CURRENT_ID ? passedGateIds.has(id) : completed.has(id);
  }

  function visit(id: ChapterId) {
    const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
    if (!data || index < 0 || (nextIndex >= 0 && index > nextIndex && !isComplete(id))) return;
    setActive(id);
    setPage('mission');
  }

  function complete(id: ChapterId) {
    const next = new Set(completed).add(id);
    setCompleted(next);
    saveCompletedChapters(next);
  }

  function navigateMap(id: string) {
    if (lockedIds.has(id)) return;
    setSelectedId((currentId) => currentId === id ? null : id);
  }

  function passLighthouse(id: string) {
    setPassedGateIds((previous) => new Set(previous).add(id));
  }

  function goToExpedition() {
    setPage('expedition');
    setActive(null);
  }

  return (
    <div className={`app atlas-app atlas-page-${page}`}>
      <header className="topbar atlas-topbar">
        <button type="button" className="atlas-brand" onClick={goToExpedition}><span aria-hidden="true">✧</span> AI ATLAS</button>
        <nav aria-label="Game screens">
          <button type="button" onClick={onBack}>Emberfall</button>
          {page === 'map' && <button type="button" onClick={goToExpedition}>Back to game</button>}
          {page !== 'map' && <button type="button" onClick={() => setPage('map')}>Field guide</button>}
        </nav>
        {restoredCount > 0 && <span className="atlas-count" aria-label={`${restoredCount} of ${CHAPTERS.length} missions complete`}>{restoredCount}/{CHAPTERS.length}</span>}
      </header>

      {page === 'expedition' && (
        <main className="atlas-expedition">
          <section className={`expedition-hero${nextIndex === -1 ? ' expedition-finished' : ''}`}>
            <div className="expedition-hero-content">
              <h1>{nextIndex === -1 ? 'The coast is listening.' : 'Light the coast.'}</h1>
              <p className="expedition-lede">{nextIndex === -1
                ? 'Your signal reached the capital. Expedition complete.'
                : restoredCount ? `Your next stop is ${CHAPTERS[nextIndex].name}.`
                : 'Learn how AI works by fixing old machines. Start by aiming a beacon.'}</p>
              {error ? <p role="alert">{error}</p> : nextIndex >= 0 ? (
                <button className="atlas-primary expedition-start" disabled={!data} onClick={() => visit(CHAPTERS[nextIndex].id)}>
                  {!data ? 'Loading…' : restoredCount ? 'Continue playing →' : 'Start at the beacon →'}
                </button>
              ) : <button className="atlas-primary expedition-start" onClick={() => visit('transformers')}>Replay the transmission →</button>}
            </div>
          </section>
          <details className="expedition-route">
            <summary>Mission list</summary>
            <ol className="chapter-list">
              {CHAPTERS.map((chapter, index) => {
                const cleared = isComplete(chapter.id);
                const locked = nextIndex >= 0 && index > nextIndex && !cleared;
                const type = data?.concepts.find(({ id }) => id === chapter.id)?.type;
                return (
                  <li key={chapter.id}>
                    <button className={`chapter-card chapter-${chapter.id}${cleared ? ' cleared' : ''}`} disabled={locked || !data}
                      aria-current={index === nextIndex ? 'step' : undefined} onClick={() => visit(chapter.id)}>
                      <div className="chapter-picture">
                        {type && <svg viewBox="-14 -14 28 28" width="28" aria-hidden="true"><LandmarkGlyph type={type} /></svg>}
                        <span>{cleared ? 'Restored' : locked ? 'Locked' : 'Ready'}</span>
                      </div>
                      <div className="chapter-copy"><span>{chapter.skill}</span><strong>{chapter.name}</strong><p>{chapter.description}</p></div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </details>
        </main>
      )}

      {page === 'mission' && active && active !== 'attention' && (
        <CampaignMission key={active} id={active} completed={isComplete(active)}
          onComplete={() => complete(active)} onExit={goToExpedition}
          onNext={nextChapter ? () => visit(nextChapter.id) : undefined} />
      )}

      {page === 'mission' && active === 'attention' && (
        <div className="stage campaign-lighthouse">
          <DetailPanel key="campaign-attention" selected={selected} ordered={ordered} currentId={CURRENT_ID}
            capitalId={CAPITAL_ID} lockedIds={lockedIds} passedGateIds={passedGateIds}
            onSelect={() => visit('transformer-block')} onGatePassed={passLighthouse} onClose={goToExpedition}
            startLighthouse />
        </div>
      )}

      {page === 'map' && (
        <div className="stage">
          <div className="map-wrap">
            {error && <div className="error" role="alert">{error}</div>}
            {data && <AtlasMap concepts={data.concepts} selectedId={selectedId} currentId={CURRENT_ID}
              capitalId={CAPITAL_ID} lockedIds={lockedIds} onSelect={navigateMap} viewBox={view.viewBox} />}
            <div className="zoom-controls">
              {VIEWS.map((entry) => <button key={entry.id} className={`zoom-btn${view.id === entry.id ? ' active' : ''}`}
                aria-pressed={view.id === entry.id} onClick={() => setView(entry)}>{entry.label}</button>)}
            </div>
          </div>
          <DetailPanel key={selected?.id ?? 'expedition'} selected={selected} ordered={ordered} currentId={CURRENT_ID}
            capitalId={CAPITAL_ID} lockedIds={lockedIds} passedGateIds={passedGateIds}
            onSelect={navigateMap} onGatePassed={passLighthouse} onClose={() => setSelectedId(null)} />
        </div>
      )}
    </div>
  );
}
