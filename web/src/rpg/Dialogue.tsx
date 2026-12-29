import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, Ref } from 'react';
import type { Reading } from './magic';
import { Icon } from './Scene';

/** Words in backticks are code. */
export const coded = (text: string) => text.split('`').map((part, i) => i % 2 ? <code key={i}>{part}</code> : part);

export function SpellEditor({ quest, busy, cast, reading, draft, onDraft, inputs, limit = inputs ? 420 : 300 }: {
  quest: { id: string; starter: string; setup?: string }; busy: boolean; cast: (code: string) => void;
  reading?: Reading; draft?: string; onDraft?: (source: string) => void; inputs?: string; limit?: number;
}) {
  const [local, setLocal] = useState(quest.starter);
  const code = draft ?? local;
  const setCode = onDraft ?? setLocal;
  const input = useRef<HTMLTextAreaElement>(null);
  const first = useRef(true);
  // A reset throws the spell away, so keep it until the player types again.
  const [replaced, setReplaced] = useState<{ id: string; code: string }>();
  const undo = replaced?.id === quest.id && code === quest.starter ? replaced.code : undefined;
  const resetLabel = undo === undefined ? 'Restore starter spell' : 'Undo reset';
  const rows = quest.starter.split('\n').length;
  const multiLine = rows > 1 || code.includes('\n');
  const given = reading && Object.entries(reading.values).map(([name, value]) => name + ' = ' + JSON.stringify(value)).join('   ');
  // A code scroll is as tall as its code, including the lines a narrow screen has to wrap.
  function fit() {
    const el = input.current;
    if (!inputs || !el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }
  useLayoutEffect(fit, [code, inputs]);
  useEffect(() => {
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  });
  function reset() {
    if (undo !== undefined) {
      setCode(undo);
      setReplaced(undefined);
    } else if (code !== quest.starter) {
      setReplaced({ id: quest.id, code });
      setCode(quest.starter);
    }
    input.current?.focus();
  }
  function keyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (!multiLine && !e.shiftKey))) {
      e.preventDefault();
      if (!busy) cast(code);
    } else if (e.key === 'Enter' && multiLine && !e.shiftKey) {
      const el = e.currentTarget;
      const line = code.slice(0, el.selectionStart).split('\n').pop() ?? '';
      const spaces = line.match(/^ */)?.[0] ?? '';
      if (spaces || line.trimEnd().endsWith(':')) {
        e.preventDefault();
        const indent = spaces + (line.trimEnd().endsWith(':') ? '    ' : '');
        el.setRangeText('\n' + indent, el.selectionStart, el.selectionEnd, 'end');
        setCode(el.value);
      }
    }
  }
  return <form className="spell-form" onSubmit={e => { e.preventDefault(); if (!busy) cast(code); }}>
    <div className="incantation">
      {inputs && <pre className="road-inputs">{inputs}</pre>}
      {quest.setup && <div className="given">
        {given ?? quest.setup}<small>From Sage</small>
      </div>}
      <div className="spell-line">
        <span aria-hidden="true">❯</span>
        <textarea ref={input} rows={Math.min(inputs ? 9 : 6, Math.max(rows, code.split('\n').length))} aria-label="Python spell"
          wrap={inputs ? 'off' : undefined}
          readOnly={busy} value={code} maxLength={limit} spellCheck={false} autoCapitalize="off" autoCorrect="off"
          onChange={e => { setReplaced(undefined); setCode(e.target.value); }} onKeyDown={keyDown}
          onFocus={e => {
            if (first.current && quest.id === 'demon') {
              const el = e.target;
              requestAnimationFrame(() => { if (el.value === quest.starter) el.setSelectionRange(7, 12); });
            }
            first.current = false;
          }} />
        <button className={'reset-code' + (undo === undefined ? '' : ' undo')} type="button" aria-label={resetLabel}
          disabled={busy} title={resetLabel} onClick={reset}>
          <Icon name="reset" />{undo !== undefined && 'Undo reset'}
        </button>
      </div>
    </div>
    {/* Not disabled: a disabled button drops the keyboard back to the top of the page. */}
    <button type="submit" className="cast-btn" aria-disabled={busy}><Icon name="wand" />{busy ? 'Casting…' : 'Cast spell'}</button>
  </form>;
}

export function Dialogue({ children, hint, speaker = 'Sage', heading }: {
  children: ReactNode; hint?: ReactNode; speaker?: 'Sage' | 'Nia' | 'Pip' | 'Traptrix';
  /** Lets a screen move the keyboard to whoever is talking. */
  heading?: Ref<HTMLHeadingElement>;
}) {
  return <section className="dialogue" aria-label={speaker + "’s dialogue"}>
    <div className="sage-frame" aria-hidden="true"><div className={speaker === 'Sage' ? 'sprite sage-sprite' : speaker === 'Traptrix' ? 'sprite boss-sprite' : 'road-portrait ' + speaker.toLowerCase()} /></div>
    <div className="dialogue-body">
      <header><h2 ref={heading} tabIndex={heading ? -1 : undefined}>{speaker}</h2><span className="rule" />{hint}</header>
      {children}
    </div>
  </section>;
}

