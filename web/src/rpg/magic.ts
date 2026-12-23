import { useEffect, useRef } from 'react';

export type Spell = 'demon' | 'echo' | 'swarm' | 'floor';
export type Cast = { quest: Spell; code: string } | { quest: 'ward'; hidden: number };
export type Reading = { values: Record<string, string | number>; spoken: string; target: string };
export type Stone = { gems: [number, number]; trap: boolean; score: number; signals: number[] };
export type Training = { examples: Stone[]; trials: (Stone & { actual: boolean })[]; bridge: Stone[][] };
export type Result = { error: string } | { readings: Reading[] } | Training;

function start() {
  const worker = new Worker(new URL('./spell.worker.ts', import.meta.url), { type: 'module' });
  let ready = false;
  let pending: ((value: Result) => void) | undefined;
  let timer = 0;
  let stopped = false;

  function finish(result: Result) {
    clearTimeout(timer);
    pending?.(result);
    pending = undefined;
  }

  function stop() {
    stopped = true;
    worker.terminate();
    finish({ error: 'The spell fizzled. Check your code and cast again to restart Python.' });
  }

  function run(request: Cast) {
    timer = window.setTimeout(stop, 5000);
    worker.postMessage(request);
  }

  let waiting: Cast | undefined;
  worker.onmessage = ({ data }) => {
    if (data === 'failed') return stop();
    if (data === 'ready') {
      ready = true;
      if (waiting) run(waiting);
      waiting = undefined;
    } else finish(data);
  };
  worker.onerror = stop;
  worker.postMessage({ path: new URL('./python/', document.baseURI).href });

  return {
    stop,
    get stopped() { return stopped; },
    cast(request: Cast) {
      return new Promise<Result>((resolve) => {
        pending = resolve;
        if (ready) run(request);
        else {
          waiting = request;
          timer = window.setTimeout(stop, 30000);
        }
      });
    },
  };
}

// Start loading while Sage speaks. A stopped worker is replaced on the next cast.
export function useMagic() {
  const runtime = useRef<ReturnType<typeof start>>();
  useEffect(() => {
    runtime.current = start();
    return () => runtime.current?.stop();
  }, []);
  return (request: Cast) => {
    if (!runtime.current || runtime.current.stopped) runtime.current = start();
    return runtime.current.cast(request);
  };
}
