/*
 * Sprint B — Pyodide runtime, lazy-loaded from the CDN on first use, never on
 * page load. A single shared promise means every caller in the session (the
 * Forge check here, and later the real Attention gate) waits on the same
 * load rather than re-fetching the runtime per component.
 *
 * Pyodide moved from the old 0.2x scheme to a Python-version-based scheme
 * after 0.29 -- 314.x tracks CPython 3.14. Pin the stable release explicitly
 * rather than "latest", so a Pyodide release doesn't silently change our
 * cold-start numbers or break the gate underneath us.
 */
const PYODIDE_VERSION = '314.0.4';
const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInterface>;
  }
}

export interface PyodideInterface {
  runPython: (code: string) => unknown;
  loadPackage: (names: string | string[]) => Promise<void>;
}

let scriptPromise: Promise<void> | null = null;
let pyodidePromise: Promise<PyodideInterface> | null = null;

function loadPyodideScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `${PYODIDE_CDN_BASE}pyodide.js`;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Failed to load Pyodide script from ${el.src}`));
    document.head.appendChild(el);
  });
  return scriptPromise;
}

/*
 * Lazily loads and initializes Pyodide exactly once per session, with numpy
 * pre-loaded -- every L5 block in the corpus (and the gate itself) is
 * numpy-based, so every real caller needs it. numpy ships IN the Pyodide
 * distribution but isn't imported into the base runtime automatically; it
 * must be loaded explicitly via loadPackage before `import numpy` works.
 */
export function getPyodide(): Promise<PyodideInterface> {
  if (!pyodidePromise) {
    pyodidePromise = loadPyodideScript()
      .then(() => {
        if (!window.loadPyodide) throw new Error('pyodide.js loaded but window.loadPyodide is missing');
        return window.loadPyodide({ indexURL: PYODIDE_CDN_BASE });
      })
      .then(async (pyodide) => {
        await pyodide.loadPackage('numpy');
        return pyodide;
      });
  }
  return pyodidePromise;
}
