import source from './spells.py?raw';
import type { Cast } from './magic';

async function init(path: string) {
  const { loadPyodide } = await import(/* @vite-ignore */ path + 'pyodide.mjs');
  const python = await loadPyodide({ indexURL: path, stdLibURL: path + 'stdlib.data' });
  python.runPython(source);
  return python;
}

let python: Awaited<ReturnType<typeof init>>;
self.onmessage = async ({ data }: MessageEvent<{ path: string } | Cast>) => {
  try {
    if ('path' in data) {
      python = await init(data.path);
      self.postMessage('ready');
      return;
    }
    python.globals.set('request_json', JSON.stringify(data));
    const result = python.runPython(`
request = json.loads(request_json)
json.dumps(train(request["hidden"]) if request["quest"] == "ward"
           else check_spell(request["code"], request["quest"]))
`);
    self.postMessage(JSON.parse(result));
  } catch {
    self.postMessage('failed');
  }
};
