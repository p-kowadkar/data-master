// Trusted benchmark only. No file, CLI or player source is accepted as code.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';
const resolve = createRequire(new URL('../.local/m2-pyodide/package.json', import.meta.url)).resolve;
if (isMainThread) {
  const start = performance.now();
  const worker = new Worker(new URL(import.meta.url));
  const timer = setTimeout(() => { worker.terminate(); process.exitCode = 1; }, 15000);
  let request = 0;
  let sent = start;
  worker.on('message', async result => {
    if (result.ready) {
      const files = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'];
      console.log('cold_ms', (performance.now()-start).toFixed(2), 'asset_bytes',
        files.reduce((s, name) => s + statSync(resolve('pyodide/' + name)).size, 0));
    } else {
      const count = [3,2,4][request-1];
      if (result.request !== request || result.events.join() !== Array(count).fill('chime').join()) throw Error('invalid trace');
      console.log('count', count, 'elapsed_ms', (performance.now()-sent).toFixed(2), 'rss', process.memoryUsage().rss);
    }
    if (request === 3) {
      clearTimeout(timer);
      await worker.terminate();
      return;
    }
    sent = performance.now();
    worker.postMessage({ request: ++request, count: [3,2,4][request-1] });
  });
} else {
  const { loadPyodide } = await import(pathToFileURL(resolve('pyodide/pyodide.mjs')));
  const py = await loadPyodide();
  parentPort.on('message', ({request, count}) => {
    py.globals.set('count', count);
    const events = py.runPython(`
events = []
def cast(name):
    events.append(name)
for i in range(count):
    cast("chime")
events`);
    parentPort.postMessage({request, events: events.toJs()});
    events.destroy();
  });
  parentPort.postMessage({ready:true});
}
