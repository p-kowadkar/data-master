import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import Adventure from './rpg/Adventure';
import { loadJourney } from './rpg/journey';
import type { Lesson } from './campaign/content';
import './campaign/campaign.css';

const Coast = lazy(() => import('./Coast'));
const Campaign = lazy(() => import('./campaign/Campaign'));
const Library = lazy(() => import('./campaign/Library'));
const Workshop = lazy(() => import('./workshop/Workshop'));
const Expeditions = lazy(() => import('./expedition/Expeditions'));
type Screen = 'home' | 'coast' | 'campaign' | 'library' | 'workshop' | 'expeditions';

const titles: Record<Screen, string> = {
  home: document.title, coast: 'Attention Route · AI Atlas', campaign: 'Story · AI Atlas',
  library: 'The Library · AI Atlas', workshop: 'The Workshop · AI Atlas', expeditions: 'Expedition Atlas · AI Atlas',
};

/** Names the screen in the tab. After a change, it also moves the keyboard to the new screen's heading. */
function Arrive({ screen, last }: { screen: Screen; last: MutableRefObject<Screen> }) {
  useEffect(() => {
    document.title = titles[screen];
    if (last.current === screen) return;
    last.current = screen;
    // Whatever was pressed to get here is gone or hidden. Anything still in view keeps the keyboard.
    if (document.activeElement !== document.body && document.activeElement?.getClientRects().length) return;
    const heading = [...document.querySelectorAll<HTMLElement>('main h1')].find(item => item.getClientRects().length);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [screen, last]);
  return null;
}

function screenFromHash(): Screen {
  if (window.location.hash === '#campaign') return 'campaign';
  if (window.location.hash === '#library') return 'library';
  if (/^#workshop(?:\/|$)/.test(window.location.hash)) return 'workshop';
  if (/^#expeditions(?:\/|$)/.test(window.location.hash)) return 'expeditions';
  return 'home';
}

function lessonFromHash() {
  return window.location.hash.match(/^#workshop\/([\w.-]+)$/)?.[1];
}

export default function App() {
  const [screen, setScreen] = useState(screenFromHash);
  const lastScreen = useRef(screen);
  const [suggested, suggest] = useState<Lesson>();
  const [entry, setEntry] = useState<string>();
  const [verified, setVerified] = useState(false);
  const [libraryFrom, setLibraryFrom] = useState<Screen>('home');
  const [workshopEntry, setWorkshopEntry] = useState(lessonFromHash);
  const [workshopFrom, setWorkshopFrom] = useState<'home' | 'campaign'>('home');
  const [expeditionFrom, setExpeditionFrom] = useState<'home' | 'campaign'>('home');
  const [expeditionKey, setExpeditionKey] = useState(window.location.hash);
  useEffect(() => {
    function readAddress() {
      setScreen(screenFromHash());
      setWorkshopEntry(lessonFromHash());
      setExpeditionKey(window.location.hash);
      setVerified(false);
      setEntry(undefined);
      suggest(undefined);
    }
    window.addEventListener('hashchange', readAddress);
    return () => window.removeEventListener('hashchange', readAddress);
  }, []);
  function travel(next: Screen, workshopId?: string) {
    setScreen(next);
    const hash = next === 'campaign' || next === 'library' || next === 'expeditions' ? '#' + next
      : next === 'workshop' ? '#workshop' + (workshopId ? '/' + workshopId : '') : '';
    window.history.replaceState(null, '', window.location.pathname + window.location.search + hash);
    window.scrollTo(0, 0);
  }
  function study(from: Screen, lesson?: Lesson) {
    suggest(lesson);
    setLibraryFrom(from);
    travel('library');
  }
  function openWorkshop(from: Screen, id?: string) {
    if (from === 'campaign' || (from === 'library' && libraryFrom === 'campaign')) setWorkshopFrom('campaign');
    else if (from !== 'library' || libraryFrom !== 'workshop') setWorkshopFrom('home');
    setWorkshopEntry(id);
    travel('workshop', id);
  }
  function enterCampaign(id?: string, fromWorkshop = false) {
    setEntry(id);
    setVerified(fromWorkshop);
    travel('campaign');
  }
  function openExpeditions(from: 'home' | 'campaign') {
    setExpeditionFrom(from);
    setExpeditionKey('#expeditions');
    travel('expeditions');
  }
  const journey = loadJourney();
  return <>
    <div hidden={screen !== 'home'}><Adventure active={screen === 'home'} onCoast={() => travel('coast')}
      onLibrary={() => study('home')} onCampaign={() => enterCampaign()} onWorkshop={() => openWorkshop('home')}
      onExpeditions={() => openExpeditions('home')} /></div>
    <Suspense fallback={<p role="status">Travelling…</p>}>
      {screen === 'coast' && <Coast onBack={() => travel('home')} />}
      {screen === 'campaign' && <Campaign requested={entry} workshopVerified={verified} wisp={journey.wisp}
        onBack={() => travel('home')} onLibrary={lesson => { setEntry(undefined); setVerified(false); study('campaign', lesson); }}
        onWorkshop={id => { setEntry(undefined); setVerified(false); openWorkshop('campaign', id); }}
        onExpeditions={() => { setEntry(undefined); setVerified(false); openExpeditions('campaign'); }} />}
      {screen === 'library' && <Library suggested={suggested}
        onBack={() => travel(libraryFrom, libraryFrom === 'workshop' ? workshopEntry : undefined)}
        onPractice={id => enterCampaign(id)} onWorkshop={id => openWorkshop('library', id)} />}
      {screen === 'workshop' && <Workshop key={workshopEntry ?? 'workshop'} id={workshopEntry} onBack={() => travel(workshopFrom)}
        onLibrary={lesson => { setWorkshopEntry(lesson.id); study('workshop', lesson); }}
        onEncounter={enterCampaign} />}
      {screen === 'expeditions' && <Expeditions key={expeditionKey} wisp={journey.wisp} sound={journey.sound}
        onBack={() => travel(expeditionFrom)} onStudy={lesson => study('expeditions', lesson)} />}
      {/* Inside Suspense, so it runs once the new screen is on the page. */}
      <Arrive key={screen} screen={screen} last={lastScreen} />
    </Suspense>
  </>;
}
