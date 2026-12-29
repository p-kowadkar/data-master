import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SpellEditor, coded } from '../rpg/Dialogue';
import { useMagic } from '../rpg/magic';
import type { WorkshopCheck } from '../rpg/magic';
import type { chime } from '../rpg/music';
import { pythonValue } from '../workshop/exercises';
import type { Repair as Scroll } from './repairs';

function explainError(error: string) {
  const name = error.match(/name '(\w+)' is not defined/)?.[1];
  if (name === 'true' || name === 'false') return 'Python writes ' + name[0].toUpperCase() + name.slice(1) + ' with a capital letter.';
  const early = error.match(/cannot access local variable '(\w+)'/)?.[1];
  if (early) return 'Your spell uses ' + early + ' before giving it a value. Set it on a line above.';
  if (error.includes('division by zero')) return 'Your spell divided by zero here.';
  if (error.includes('math range error')) return 'A number grew too large to hold here. Shrink it before calling exp.';
  if (error.includes('math domain error')) return 'log needs a number above zero, and sqrt can’t take a negative one.';
  if (name) return 'Sage can’t find anything named “' + name + '”. Check the spelling, or give it a value on an earlier line.';
  // The Workshop writes its own limits as sentences. Python's errors arrive as fragments.
  return /^[A-Z].*\.$/.test(error) ? error : 'Python says ' + error + '.';
}

export default function Repair({ id, scroll, draft, onDraft, help, closeHelp, carried, won, onWin, play, children }: {
  id: string; scroll: Scroll; draft?: string; onDraft: (code: string) => void; help: number; closeHelp: () => void;
  carried: boolean; won: boolean; onWin: () => void; play: typeof chime; children?: ReactNode;
}) {
  const { replay } = scroll;
  const cast = useMagic();
  const alive = useRef(true);
  const outcome = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  // The height of the line under the spell, held while it reads "Casting…" so the drawing stays put.
  const line = useRef<HTMLParagraphElement>(null);
  const [held, hold] = useState(0);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<WorkshopCheck[]>();
  const [painted, setPainted] = useState<WorkshopCheck[]>();
  const [selected, select] = useState(0);
  const cases = checks ? [...scroll.known, ...scroll.cases] : scroll.known;
  const [inputs] = cases[selected];
  const check = checks?.[selected];
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (!checks && !error) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const whole = outcome.current;
    // A result taller than the screen would not scroll at all, so show the news and the way on.
    const news = whole && whole.offsetHeight > window.innerHeight - 32 && whole.querySelector('.quest-clear');
    (news || whole)?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [checks, error, won]);

  async function attempt(code: string) {
    if (busy) return;
    hold(line.current?.offsetHeight ?? 0);
    setBusy(true);
    closeHelp();
    play('cast');
    const request = { chapter: 'workshop' as const, code, parameters: scroll.parameters };
    const result = await cast({ ...request, cases: [...scroll.known, ...scroll.cases] });
    if (!alive.current) return;
    if ('checks' in result) {
      // A spell that never answers, or never finishes, has nothing more to show.
      const silent = result.checks.every(entry => entry.error) || result.checks.some(entry => entry.error?.includes('too many steps'));
      const samples = silent ? undefined : replay.samples?.([...scroll.known, ...scroll.cases]);
      const map = samples && await cast({ ...request, cases: samples.map(sample => [sample, null]) });
      if (!alive.current) return;
      const best = replay.showcase ?? 0;
      const miss = result.checks[best].ok ? result.checks.findIndex(entry => !entry.ok) : best;
      setError('');
      setChecks(result.checks);
      setPainted(map && 'checks' in map ? map.checks : undefined);
      select(Math.max(0, miss));
      play(miss < 0 ? 'clear' : 'miss');
      if (miss < 0) onWin();
    } else {
      setChecks(undefined);
      setPainted(undefined);
      select(0);
      setError('error' in result ? result.error : 'The spell fizzled. Cast it again.');
      play('miss');
    }
    setBusy(false);
  }

  if (won) return <div className="repair-won" ref={outcome}>
    {children}
    <replay.View cases={cases} checks={checks} painted={painted} selected={replay.showcase ?? 0} />
  </div>;
  return <>
    <div className="brief">
      <p>{coded(scroll.story)}</p>
      <div className="brief-example">
        <h3>Example</h3>
        <pre>{scroll.parameters.map((name, i) => name + ' = ' + pythonValue(scroll.example.inputs[i])).join('\n')}</pre>
        <p>{coded(scroll.example.text)}</p>
        <pre className="brief-result">{'return ' + pythonValue(scroll.example.result)}</pre>
      </div>
      <h3>Your job</h3>
      <p>{coded(scroll.job)}</p>
      {scroll.rules && <>
        <h3>Rules</h3>
        <ul>{scroll.rules.map(rule => <li key={rule}>{coded(rule)}</li>)}</ul>
      </>}
    </div>
    {carried && !checks && <p className="insight">Your Workshop spell is on the scroll. This encounter may ask more of it.</p>}
    <div role="status">{help > 0 && (help === 3 ? <pre className="answer">{scroll.answer}</pre> : <p className="insight">{coded(scroll.hints[help - 1])}</p>)}</div>
    <SpellEditor quest={{ id, starter: scroll.starter }} busy={busy} limit={3600}
      inputs={scroll.parameters.map((name, i) => name + ' = ' + pythonValue(inputs[i])).join('\n')}
      cast={attempt} draft={draft ?? scroll.starter} onDraft={onDraft} />
    <div className="repair-outcome" ref={outcome}>
      <p role="status" ref={line} style={busy ? { minHeight: held } : undefined}>{busy ? 'Casting…' : error || (check && checks ? <>
        {checks.some(entry => !entry.error) && <><strong>{checks.filter(entry => entry.ok).length}/{checks.length} {replay.score}</strong>{' '}</>}
        {check.error ? explainError(check.error) : replay.explain(selected, cases, checks, painted)}
      </> : coded(scroll.nudge))}</p>
      <replay.View cases={cases} checks={checks} painted={painted} selected={selected} select={select} />
    </div>
  </>;
}
