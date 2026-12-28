import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';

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
 * its own line. The volumes stay as they are, and only the markdown handed
 * to remark-math changes. Code fences are left untouched so nothing inside
 * ```python blocks is ever rewritten.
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

export default function DepthViewer({ name, levels, onClose }: {
  name: string; levels: Record<string, string>; onClose: () => void;
}) {
  const [level, setLevel] = useState<Level>('L1');
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => { back.current?.focus(); }, []);

  return (
    <aside className="depth-viewer">
      <button className="depth-back" onClick={onClose} ref={back}>&larr; All lessons</button>

      <div className="depth-concept">{name}</div>

      <div className="depth-tabs">
        {LEVELS.map((l) => (
          <button
            key={l}
            className={'depth-tab' + (level === l ? ' active' : '')}
            aria-pressed={level === l}
            onClick={() => setLevel(l)}
            title={DEPTH_META[l].name}
          >
            <span className="depth-tab-l">{l}</span>
            <span className="depth-tab-name">{DEPTH_META[l].name}</span>
            <span className="depth-tab-sub">{DEPTH_META[l].sub}</span>
          </button>
        ))}
      </div>

      <div className="depth-body">
        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex, rehypeHighlight]}>
          {normalizeDisplayMath(levels[level])}
        </ReactMarkdown>
      </div>
    </aside>
  );
}
