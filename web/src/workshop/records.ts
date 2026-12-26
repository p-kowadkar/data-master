import { findScroll } from './exercises';

const key = 'aiatlas:workshop:v1';
export type RecordEntry = {
  code: string;
  solved: boolean;
  revealed: boolean;
  verifiedCode?: string;
  verifiedAt?: string;
};

// A write the browser refuses waits here, so a change of screen keeps it for the rest of the visit.
let unsaved: string | undefined;

export function loadRecords(): Record<string, RecordEntry> {
  try {
    const saved: unknown = JSON.parse(unsaved ?? localStorage.getItem(key) ?? 'null');
    if (!saved || typeof saved !== 'object') return {};
    const entries: [string, RecordEntry][] = [];
    for (const [id, entry] of Object.entries(saved)) {
      if (!findScroll(id) || typeof entry?.code !== 'string') continue;
      entries.push([id, {
        code: entry.code.slice(0, 3600),
        solved: entry.solved === true,
        revealed: entry.revealed === true,
        verifiedCode: typeof entry.verifiedCode === 'string' ? entry.verifiedCode.slice(0, 3600) : undefined,
        verifiedAt: typeof entry.verifiedAt === 'string' ? entry.verifiedAt : undefined,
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
