import { exercises, findScroll } from './exercises';

const key = 'aiatlas:workshop:v1';
export type RecordEntry = {
  code: string;
  solved: boolean;
  revealed: boolean;
  verifiedCode?: string;
  verifiedAt?: string;
  /** On a scroll that has changed, the parameters it asked for when this was written. */
  signature?: string;
};

// Scrolls that now ask a different question, by the parameters they used to take.
const retired: Record<string, string> = {
  '11.4': 'events', '11.5': 'sources,start', 'A.8': 'events', 'A.9': 'reports,minimum_date', 'A.10': 'calls,allowed,budget',
};
const asked = (id: string) => retired[id] === undefined ? undefined : exercises.get(id)!.parameters.join(',');
/** Whether the code has a solve that takes these parameters, however its header is laid out. */
function takes(code: string, parameters: string) {
  // Python allows comments, line breaks, backslashes and a trailing comma inside a header.
  const bare = code.replace(/#.*/g, '').replace(/\\\r?\n/g, ' ');
  return [...bare.matchAll(/^def\s+solve\s*\(([^)]*)\)/gm)]
    .some(found => found[1].split(',').map(name => name.trim()).filter(Boolean).join(',') === parameters);
}

// A write the browser refuses waits here, so a change of screen keeps it for the rest of the visit.
let unsaved: string | undefined;

export function loadRecords(): Record<string, RecordEntry> {
  try {
    const saved: unknown = JSON.parse(unsaved ?? localStorage.getItem(key) ?? 'null');
    if (!saved || typeof saved !== 'object') return {};
    const entries: [string, RecordEntry][] = [];
    for (const [id, entry] of Object.entries(saved)) {
      if (!findScroll(id) || typeof entry?.code !== 'string') continue;
      const code = entry.code.slice(0, 3600);
      const verifiedCode = typeof entry.verifiedCode === 'string' ? entry.verifiedCode.slice(0, 3600) : undefined;
      const now = asked(id);
      const signature = entry.signature === now ? now : undefined;
      // A pass counts only for the question the scroll asks now.
      if (now && !(verifiedCode && takes(verifiedCode, now))) {
        // An unmarked record is from before the change, and its old draft goes with it. Anything typed on
        // the scroll as it reads now stays, even an old spell pasted in to be rewritten.
        if (signature || takes(code, now) || !takes(code, retired[id])) {
          entries.push([id, { code, solved: false, revealed: Boolean(signature) && entry.revealed === true, signature }]);
        }
        continue;
      }
      entries.push([id, {
        code,
        solved: entry.solved === true,
        revealed: entry.revealed === true,
        verifiedCode,
        verifiedAt: typeof entry.verifiedAt === 'string' ? entry.verifiedAt : undefined,
        signature,
      }]);
    }
    return Object.fromEntries(entries);
  } catch { return {}; }
}

export function writeRecord(id: string, update: RecordEntry) {
  const records = loadRecords();
  const previous = records[id];
  records[id] = {
    ...update, solved: update.solved || Boolean(previous?.solved),
    revealed: update.revealed || Boolean(previous?.revealed),
    verifiedAt: update.verifiedAt ?? previous?.verifiedAt,
    verifiedCode: update.verifiedCode ?? previous?.verifiedCode,
    signature: asked(id),
  };
  const text = JSON.stringify(records);
  try { localStorage.setItem(key, text); unsaved = undefined; } catch { unsaved = text; }
}

export function keepFile(name: string, value: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
