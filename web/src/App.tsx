import { lazy, Suspense, useState } from 'react';
import Adventure from './rpg/Adventure';

const Coast = lazy(() => import('./Coast'));

export default function App() {
  const [coast, setCoast] = useState(false);
  function travel(next: boolean) {
    setCoast(next);
    window.scrollTo(0, 0);
  }
  return <>
    <div hidden={coast}><Adventure onCoast={() => travel(true)} /></div>
    {coast && <Suspense fallback={<p>Travelling to the coast…</p>}>
      <Coast onBack={() => travel(false)} />
    </Suspense>}
  </>;
}
