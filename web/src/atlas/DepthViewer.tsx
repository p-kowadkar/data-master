import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { markViewed } from './progress';

type Level = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

const LEVELS: Level[] = ['L1', 'L2', 'L3', 'L4', 'L5'];

const DEPTH_META: Record<Level, { name: string; sub: string }> = {
  L1: { name: 'The Overlook', sub: 'Intuition' },
  L2: { name: 'The Workings', sub: 'Mechanics' },
  L3: { name: 'The Foundations', sub: 'Math' },
  L4: { name: 'The Archives', sub: 'Research' },
  L5: { name: 'The Forge', sub: 'Code' },
};

/*
 * The source markdown writes display equations as single-line `$$formula$$`
 * (never the multi-line fenced form). remark-math only treats `$$...$$` as
 * BLOCK (display) math when the delimiters sit on their own line -- a
 * same-line `$$formula$$` parses as inline math instead, so every display
 * equation would render crammed into paragraph flow instead of centered on
 * its own line. This is a pure rendering normalization (content stays
 * byte-identical in storage and in the provenance check) -- it only ensures
 * remark-math classifies existing $$...$$ spans correctly. Code fences are
 * left untouched so nothing inside ```python blocks is ever rewritten.
 */
function normalizeDisplayMath(markdown: string): string {
  const segments = markdown.split(/(```[\s\S]*?```)/g);
  return segments
    .map((segment, i) => {
      if (i % 2 === 1) return segment; // a fenced code block -- leave as-is
      return segment.replace(/\$\$(.+?)\$\$/g, (_match, formula) => `\n\n$$\n${formula.trim()}\n$$\n\n`);
    })
    .join('');
}

interface Props {
  conceptId: string;
  conceptName: string;
  levels: Record<string, string>;
  initialLevel: string;
  onClose: () => void;
  backLabel?: string;
}

export default function DepthViewer({ conceptId, conceptName, levels, initialLevel, onClose, backLabel = 'Back to dossier' }: Props) {
  const [level, setLevel] = useState<Level>((initialLevel as Level) ?? 'L1');
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => { back.current?.focus(); }, []);

  // Record the source material opened during this browser session.
  useEffect(() => {
    if (levels[level]) markViewed(conceptId, level);
  }, [conceptId, level, levels]);

  return (
    <aside className="panel depth-viewer">
      <button className="depth-back" onClick={onClose} ref={back}>&larr; {backLabel}</button>

      <div className="depth-concept">{conceptName}</div>

      <div className="depth-tabs">
        {LEVELS.map((l) => {
          const present = Boolean(levels[l]);
          return (
            <button
              key={l}
              disabled={!present}
              className={'depth-tab' + (level === l ? ' active' : '')}
              aria-pressed={level === l}
              onClick={() => setLevel(l)}
              title={present ? DEPTH_META[l].name : 'Not charted for this destination yet'}
            >
              <span className="depth-tab-l">{l}</span>
              <span className="depth-tab-name">{DEPTH_META[l].name}</span>
              <span className="depth-tab-sub">{DEPTH_META[l].sub}</span>
            </button>
          );
        })}
      </div>

      <div className="depth-body">
        {levels[level] ? (
          <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex, rehypeHighlight]}>
            {normalizeDisplayMath(levels[level])}
          </ReactMarkdown>
        ) : (
          <p className="quiet">This chamber isn't charted for this destination yet.</p>
        )}
      </div>
    </aside>
  );
}
