import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SpellEditor } from '../rpg/Dialogue';
import { useMagic } from '../rpg/magic';
import type { WorkshopCheck } from '../rpg/magic';
import type { chime } from '../rpg/music';
import { pythonValue } from '../workshop/exercises';
import type { Repair as Scroll } from './repairs';
import { explainStone, VisorMap, visorSamples } from './VisorMap';

function explainError(error: string) {
  const name = error.match(/name '(\w+)' is not defined/)?.[1];
  if (name === 'true' || name === 'false') return 'Python writes ' + name[0].toUpperCase() + name.slice(1) + ' with a capital letter.';
  if (name) return 'Sage can’t find anything named “' + name + '”. Check the spelling, or give it a value on an earlier line.';
  // The Workshop writes its own limits as sentences. Python's errors arrive as fragments.
  return /^[A-Z].*\.$/.test(error) ? error : 'Python says ' + error + '.';
}

export default function Repair({ id, scroll, draft, onDraft, help, closeHelp, carried, won, onWin, play, children }: {
  id: string; scroll: Scroll; draft?: string; onDraft: (code: string) => void; help: number; closeHelp: () => void;
  carried: boolean; won: boolean; onWin: () => void; play: typeof chime; children?: ReactNode;
}) {
  const cast = useMagic();
  const alive = useRef(true);
  const outcome = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<WorkshopCheck[]>();
  const [painted, setPainted] = useState<WorkshopCheck[]>();
  const [selected, select] = useState<number>();
  const cases = checks ? [...scroll.known, ...scroll.cases] : scroll.known;
  const [inputs] = cases[selected ?? 0];
  const check = checks?.[selected ?? 0];
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (!checks && !error) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    outcome.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [checks, error, won]);

  async function attempt(code: string) {
    if (busy) return;
    setBusy(true);
    closeHelp();
    play('cast');
    const request = { chapter: 'workshop' as const, code, parameters: scroll.parameters };
    const result = await cast({ ...request, cases: [...scroll.known, ...scroll.cases] });
    if (!alive.current) return;
    if ('checks' in result) {
      // A spell that failed to finish on a stone would fail across the map too.
      const map = result.checks.some(entry => entry.error) ? undefined
        : await cast({ ...request, cases: visorSamples.map(sample => [sample, null]) });
      if (!alive.current) return;
      const miss = result.checks.findIndex(entry => !entry.ok);
      setError('');
      setChecks(result.checks);
      setPainted(map && 'checks' in map ? map.checks : undefined);
      select(miss < 0 ? undefined : miss);
      play(miss < 0 ? 'clear' : 'miss');
      if (miss < 0) onWin();
    } else {
      setChecks(undefined);
      setPainted(undefined);
      select(undefined);
      setError('error' in result ? result.error : 'The spell fizzled. Cast it again.');
      play('miss');
    }
    setBusy(false);
  }

  if (won) return <div className="repair-won" ref={outcome}>
    <VisorMap cases={cases} checks={checks} painted={painted} />
    {children}
  </div>;
  return <>
    <p>{scroll.prompt}</p>
    {carried && !checks && <p className="insight">Your Workshop spell is on the scroll. These stones may ask more of it.</p>}
    {help > 0 && (help === 3 ? <pre className="answer">{scroll.answer}</pre> : <p className="insight">{scroll.hints[help - 1]}</p>)}
    <SpellEditor quest={{ id, starter: scroll.starter }} busy={busy} limit={3600}
      inputs={scroll.parameters.map((name, i) => name + ' = ' + pythonValue(inputs[i])).join('\n')}
      cast={attempt} draft={draft ?? scroll.starter} onDraft={onDraft} />
    <div className="repair-outcome" ref={outcome}>
      <p role="status">{error || (check && checks ? check.error ? explainError(check.error) : <>
        <strong>{checks.filter(entry => entry.ok).length}/{checks.length} stones read correctly.</strong>{' '}
        {explainStone(cases[selected ?? 0], check)}
      </> : scroll.nudge)}</p>
      <VisorMap cases={cases} checks={checks} painted={painted} selected={selected} select={select} />
    </div>
  </>;
}
