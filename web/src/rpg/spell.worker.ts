import source from './spells.py?raw';
import road from './road.py?raw';
import workshop from '../workshop/evaluate.py?raw';
import project from '../workshop/project.py?raw';
import type { Cast } from './magic';

async function init(path: string) {
  const { loadPyodide } = await import(/* @vite-ignore */ path + 'pyodide.mjs');
  const python = await loadPyodide({ indexURL: path, stdLibURL: path + 'stdlib.data' });
  python.runPython(source);
  python.runPython(road);
  python.runPython(workshop);
  python.runPython(project);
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
json.dumps(run_apprentice(request["spells"], compile_solution, call_solution, matches, describe)
           if request.get("chapter") == "apprentice" else
           check_workshop(request["code"], request["parameters"], request["cases"])
           if request.get("chapter") == "workshop" else train(request["hidden"]) if request["quest"] == "ward"
           else check_road(request["code"], request["quest"], request.get("case"))
           if request.get("chapter") == "bellwood" else check_spell(request["code"], request["quest"]))
`);
    self.postMessage(JSON.parse(result));
  } catch {
    self.postMessage('failed');
  }
};
