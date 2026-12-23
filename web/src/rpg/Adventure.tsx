import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { explain, loadJourney, quests, saveJourney } from './quests';
import type { Quest } from './quests';
import { Icon, Scene } from './Scene';
import { Ward } from './Ward';
import { useMagic } from './magic';
import type { Reading, Spell } from './magic';
import { chime } from './music';
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource-variable/nunito-sans';
import './emberfall.css';

const lessons: Record<Spell, ReactNode> = {
  demon: <>A lesser demon! Quick, cast <strong>demon destructo</strong> to save the village!<br />
    In Python, <code>print("spark")</code> says “spark”. Change the words inside the quotes.</>,
  echo: <>This imp changes its weakness! I’ll store each new word in <strong>rune</strong>.<br />
    Print the value of <code>rune</code>. A name without quotes gives you the value it holds.</>,
  swarm: <>One <strong>spark</strong> per imp! A loop repeats the indented spell. <code>range(2)</code> fires twice.
    Make it fire once for each imp, even when <code>count</code> changes.</>,
  floor: <>These stairs burn at <strong>5 or hotter</strong>. If the step burns, print <strong>jump</strong>. Otherwise, print <strong>walk</strong>.
    Try my spell. I think I missed a step…</>,
};

function SpellEditor({ quest, busy, cast, reading }: {
  quest: Quest; busy: boolean; cast: (code: string) => void; reading?: Reading;
}) {
  const [code, setCode] = useState(quest.starter);
  const input = useRef<HTMLTextAreaElement>(null);
  const first = useRef(true);
  const rows = quest.starter.split('\n').length;
  const example = reading && Object.entries(reading.values)[0];
  function keyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (rows === 1 && !e.shiftKey))) {
      e.preventDefault();
      if (!busy) cast(code);
    } else if (e.key === 'Enter' && rows > 1 && !e.shiftKey) {
      const el = e.currentTarget;
      if (code.slice(0, el.selectionStart).trimEnd().endsWith(':')) {
        e.preventDefault();
        el.setRangeText('\n    ', el.selectionStart, el.selectionEnd, 'end');
        setCode(el.value);
      }
    }
  }
  return <form className="spell-form" onSubmit={e => { e.preventDefault(); if (!busy) cast(code); }}>
    <div className="incantation">
      {quest.setup && <div className="given">
        {example ? example[0] + ' = ' + JSON.stringify(example[1]) : quest.setup}<small>From Sage</small>
      </div>}
      <div className="spell-line">
        <span aria-hidden="true">❯</span>
        <textarea ref={input} rows={Math.min(6, Math.max(rows, code.split('\n').length))} aria-label="Python spell"
          readOnly={busy} value={code} maxLength={300} spellCheck={false} autoCapitalize="off" autoCorrect="off"
          onChange={e => setCode(e.target.value)} onKeyDown={keyDown}
          onFocus={e => {
            if (first.current && quest.id === 'demon') {
              const el = e.target;
              requestAnimationFrame(() => { if (el.value === quest.starter) el.setSelectionRange(7, 12); });
            }
            first.current = false;
          }} />
        <button className="reset-code" type="button" aria-label="Restore starter spell" disabled={busy}
          title="Restore starter spell" onClick={() => { setCode(quest.starter); input.current?.focus(); }}>
          <Icon name="reset" />
        </button>
      </div>
    </div>
    <button type="submit" className="cast-btn" disabled={busy}><Icon name="wand" />{busy ? 'Casting…' : 'Cast spell'}</button>
  </form>;
}

function Book({ level, current, wisp, onClose, jump, onCoast }: {
  level: number; current: number; wisp: boolean; onClose: () => void; jump: (at: number) => void; onCoast: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="spellbook" aria-labelledby="book-title" ref={ref} onCancel={onClose}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div>
      <header><h2 id="book-title">Spellbook</h2><button onClick={onClose} aria-label="Close spellbook"><Icon name="close" /></button></header>
      <p>Emberfall · {level} of {quests.length} quests cleared</p>
      {quests.map((quest, i) => <div className="entry" key={quest.id}>
        <button className="book-quest" disabled={level < i} onClick={() => i === current ? onClose() : jump(i)}>
          {i === level ? <Icon name="wand" /> : <Icon name={level < i ? 'lock' : 'check'} />}
          <span>{quest.name}<small>{quest.skill}</small></span>
          <b>{i === current ? 'Playing' : i < level ? 'Replay' : i === level ? 'Start' : 'Locked'}</b>
        </button>
        {i < level && <details><summary>What I learned</summary>
          <p>{quest.insight}</p>
          {quest.example && <pre>{quest.example}</pre>}
        </details>}
      </div>)}
      <p>{wisp ? '✦ Moon wisp found. It travels with you.' : 'A villager whispers, “Have you looked at the moon?”'}</p>
      <button className="other-route" onClick={onCoast}>Explore the Attention Route <Icon name="arrow" /></button>
    </div>
  </dialog>;
}

function Dialogue({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return <section className="dialogue" aria-label="Sage’s guidance">
    <div className="sage-frame"><div className="sprite sage-sprite" role="img" aria-label="Sage" /></div>
    <div className="dialogue-body">
      <header><h2>Sage</h2><span className="rule" />{hint}</header>
      {children}
    </div>
  </section>;
}

function Encounter({ quest, wisp, discover, play, onWin, onNext, cast, busy, setBusy }: {
  quest: Quest; wisp: boolean; discover: () => void; play: typeof chime; onWin: () => void; onNext: () => void;
  cast: ReturnType<typeof useMagic>; busy: boolean; setBusy: (value: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const [won, setWon] = useState(false);
  const [hint, setHint] = useState(0);
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState<Reading>();
  const [effect, setEffect] = useState('');
  const [moon, setMoon] = useState(false);

  function win() {
    setWon(true);
    setHint(0);
    setEffect('won');
    play('clear');
    onWin();
  }

  async function run(code: string) {
    if (busy || quest.id === 'ward') return;
    setBusy(true);
    play('cast');
    setHint(0);
    setMoon(false);
    setMessage('');
    setReading(undefined);
    const result = await cast({ quest: quest.id, code });
    if ('error' in result) {
      setBusy(false);
      setMessage(result.error);
      play('miss');
    } else if ('readings' in result) {
      // Play each successful test in sequence so the player sees one spell
      // handle several disguises, wave sizes or temperatures.
      if (result.readings.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const turn of result.readings) {
          if (turn.spoken !== turn.target) break;
          setReading(turn);
          play('cast');
          await new Promise(resolve => window.setTimeout(resolve, 660));
        }
      }
      setBusy(false);
      const last = result.readings[result.readings.length - 1];
      setReading(last);
      const feedback = explain(quest.id, result.readings);
      if (!feedback) { win(); return; }
      if (last.spoken === 'moonlight') {
        discover();
        play('find');
        setMessage('A moon wisp! It’ll follow you from now on. Let’s finish this fight.');
      } else {
        setMessage(feedback);
        setEffect(String(Date.now()));
        play('miss');
      }
    } else setBusy(false);
  }

  const help = !won && <button className="hint-btn" disabled={busy} onClick={() => {
    setMoon(false);
    setHint(hint === 0 ? 1 : hint === 1 && quest.example ? 2 : 0);
  }}><Icon name="hint" />{!hint ? 'Hint' : hint === 1 && quest.example ? 'Show spell' : 'Back'}</button>;

  return <>
    <Scene quest={quest} won={won} wisp={wisp} effect={effect} step={step} reading={reading}
      onMoon={!busy && !won && !wisp && ['demon', 'echo', 'swarm'].includes(quest.id)
        ? () => { setMoon(!moon); setHint(0); } : undefined} />
    <Dialogue hint={help}>
      {won ? <div className="won-copy">
        <p role="status">{quest.victory}</p>
        <p className="insight"><strong>{quest.skill}</strong> · {quest.insight}</p>
        <button className="cast-btn" onClick={onNext}>{quest.next} <Icon name="arrow" /></button>
      </div> : <>
        {quest.id !== 'ward' ? <>
          <div role="status">
            {moon ? <p>Something is blinking back! Print <strong>moonlight</strong> to call it here. Tap the moon again to return.</p>
              : hint === 2 ? <pre className="answer">{quest.example}</pre>
              : hint ? <p>{quest.hint}</p>
              : message ? <div className="feedback">
                {reading && <div className="reading"><span>You said </span>
                  <code>{reading.spoken ? reading.spoken.split('\n').join(' ↵ ') : '(nothing)'}</code>
                </div>}
                <p>{message} <button className="text-btn" onClick={() => setMessage('')}>Quest</button></p>
              </div> : <p>{lessons[quest.id]}</p>}
          </div>
          <SpellEditor quest={quest} busy={busy} cast={run} reading={reading} />
        </> : <>
          {hint > 0 && <p className="insight">{quest.hint}</p>}
          {message && <p role="alert">{message}</p>}
          <Ward busy={busy} step={step} advance={() => { setStep(step + 1); play('cast'); }} train={async hidden => {
            setBusy(true);
            setHint(0);
            setMessage('');
            play('cast');
            const result = await cast({ quest: 'ward', hidden });
            setBusy(false);
            if ('trials' in result) {
              play(result.trials.every(t => t.actual === t.trap) ? 'find' : 'miss');
              return result;
            }
            if ('error' in result) setMessage(result.error);
          }} onWin={win} onMiss={() => play('miss')} />
        </>}
      </>}
    </Dialogue>
  </>;
}

export default function Adventure({ onCoast }: { onCoast: () => void }) {
  const cast = useMagic();
  const [busy, setBusy] = useState(false);
  const [journey, setJourney] = useState(loadJourney);
  const [at, setAt] = useState(journey.cleared);
  const [book, setBook] = useState(false);
  const quest = quests[at];
  const vault = quest && at >= 3;
  useEffect(() => saveJourney(journey), [journey]);
  function jump(i: number) {
    setBook(false);
    setAt(i);
    window.scrollTo(0, 0);
  }
  const leave = () => { setBook(false); onCoast(); };

  return <main className={'emberfall' + (vault ? ' vault' : '')}>
    <header className="quest-hud">
      <div className="location">
        <h1><Icon name="pin" />{vault ? 'The Sunken Vault' : 'Emberfall Village'}</h1>
        <span>{quest ? 'Quest ' + (at + 1) + ' · ' + quest.name : 'Chapter complete'}</span>
      </div>
      <nav aria-label="Game controls">
        <button className="hud-btn" disabled={busy} onClick={() => setBook(true)}><Icon name="book" />Spellbook</button>
        <button className="hud-btn" aria-label={journey.sound ? 'Mute sounds' : 'Enable sounds'}
          onClick={() => {
            if (!journey.sound) chime('find');
            setJourney(j => ({ ...j, sound: !j.sound }));
          }}><Icon name={journey.sound ? 'sound' : 'mute'} /></button>
      </nav>
    </header>
    {quest ? <Encounter key={at} quest={quest} wisp={journey.wisp} cast={cast} busy={busy} setBusy={setBusy}
      discover={() => setJourney(j => ({ ...j, wisp: true }))}
      play={sound => { if (journey.sound) chime(sound); }}
      onWin={() => setJourney(j => ({ ...j, cleared: Math.max(j.cleared, at + 1) }))}
      onNext={() => jump(at + 1)} />
      : <>
        <Scene won={false} wisp={journey.wisp} effect="" />
        <Dialogue>
          <p><strong>Emberfall is safe.</strong> You’ve learned five skills, from speaking a spell to training a neural network.
            A boat waits for us on the coast. Or shall we tell the tale again?</p>
          <div className="closing">
            <button className="cast-btn" onClick={leave}>Sail to the Attention Route <Icon name="arrow" /></button>
            <button className="text-btn" onClick={() => jump(0)}>Replay the story</button>
          </div>
        </Dialogue>
      </>}
    {book && <Book level={journey.cleared} current={at} wisp={journey.wisp}
      onClose={() => setBook(false)} jump={jump} onCoast={leave} />}
  </main>;
}
