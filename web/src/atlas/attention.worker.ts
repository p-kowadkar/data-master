import type { TrialMessage, TrialVariant } from './pyodide';

const RUNTIME_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.4/full/';
const LOADER_URL = RUNTIME_URL + 'pyodide.mjs';

interface PythonRuntime {
  globals: { set(name: string, value: string): void; delete(name: string): void };
  loadPackage(name: string): Promise<void>;
  runPython(code: string): string;
}

const CHECK_SOURCE = `
import json
import math
import numpy as np

def softmax(scores):
    exp = np.exp(scores - scores.max(axis=-1, keepdims=True))
    return exp / exp.sum(axis=-1, keepdims=True)

def check(expression, variant):
    try:
        repair = compile(expression, "<repair>", "eval")
    except SyntaxError as error:
        return {"outcome": "syntax-error", "cases": [], "detail": error.msg}

    if variant == "return":
        shapes = [(2, 25), (6, 25), (6, 12), (5, 11), (7, 4)]
        rng = np.random.default_rng(314)
    else:
        shapes = [(3, 4), (3, 8), (4, 16), (4, 9), (5, 7)]
        rng = np.random.default_rng(42)
    cases = []
    for tokens, width in shapes:
        Q, K, V = [rng.normal(size=(tokens, width)) for _ in range(3)]
        scores = Q @ K.T
        want = softmax(scores / np.sqrt(width)) @ V
        try:
            scope = dict(Q=Q, K=K, V=V, scores=scores, d_k=width, np=np, math=math)
            adjusted = np.asarray(eval(repair, {"__builtins__": {"len": len, "float": float, "pow": pow}}, scope))
            if adjusted.shape != scores.shape:
                raise ValueError("Return a matrix with the same shape as scores.")
            got = softmax(adjusted) @ V
        except Exception as error:
            return {"outcome": "evaluation-error", "cases": cases, "detail": str(error)}
        cases.append({"tokens": tokens, "width": width, "ok": bool(np.allclose(got, want, atol=1e-6, rtol=1e-4))})
    return {"outcome": "pass" if all(case["ok"] for case in cases) else "mismatch", "cases": cases}
`;

async function loadRuntime(): Promise<PythonRuntime> {
  const { loadPyodide } = await import(/* @vite-ignore */ LOADER_URL);
  const runtime: PythonRuntime = await loadPyodide({ indexURL: RUNTIME_URL });
  await runtime.loadPackage('numpy');
  runtime.runPython(CHECK_SOURCE);
  return runtime;
}

let runtime: Promise<PythonRuntime> | undefined;
const send = (message: TrialMessage) => self.postMessage(message);

self.addEventListener('message', async (event: MessageEvent<{ expression: string; variant: TrialVariant }>) => {
  let python: PythonRuntime;
  try {
    runtime ??= loadRuntime();
    python = await runtime;
  } catch {
    send({ result: {
      outcome: 'runtime-error',
      cases: [],
      detail: 'Python could not load. Check your connection and try the repair again.',
    } });
    return;
  }

  send({ stage: 'checking' });
  python.globals.set('repair_source', event.data.expression);
  python.globals.set('trial_variant', event.data.variant);
  try {
    send({ result: JSON.parse(python.runPython('json.dumps(check(repair_source, trial_variant))')) });
  } catch {
    send({ result: {
      outcome: 'runtime-error',
      cases: [],
      detail: 'The Python worker stopped unexpectedly. Try the repair again.',
    } });
  } finally {
    python.globals.delete('repair_source');
    python.globals.delete('trial_variant');
  }
});
