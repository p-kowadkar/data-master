export const CHAPTERS = [
  { id: 'linear-algebra', name: 'The Vector Gate', skill: 'Linear algebra', description: 'Align two receivers to open the pass.' },
  { id: 'embeddings', name: 'The Echo Archive', skill: 'Embeddings', description: 'Find the two closest signals in a field of echoes.' },
  { id: 'attention', name: 'The Silent Lighthouse', skill: 'Scaled attention', description: 'Find out why one tower drowns out the rest.' },
  { id: 'transformer-block', name: 'The Relay Forge', skill: 'Residual connections', description: 'Rewire the bypasses around two processing stages.' },
  { id: 'transformers', name: 'The Last Transmission', skill: 'Causal masking', description: 'Keep tomorrow’s signals out of today’s forecast.' },
] as const;

export type ChapterId = typeof CHAPTERS[number]['id'];
export const CAMPAIGN_KEY = 'aiatlas:expedition';

export function loadCompletedChapters(): Set<ChapterId> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) ?? '[]');
    return new Set(CHAPTERS.filter(({ id }) => Array.isArray(data) && data.includes(id)).map(({ id }) => id));
  } catch {
    return new Set();
  }
}

export function saveCompletedChapters(completed: Set<ChapterId>) {
  try {
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify([...completed]));
  } catch {
    // Continue in memory when browser storage is unavailable.
  }
}
