import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { explain, quests } from './quests';
import type { Quest } from './quests';
import { Dialogue, SpellEditor, coded } from './Dialogue';
import { loadJourney, saveJourney } from './journey';
import BellwoodRoad from './BellwoodRoad';
import { canTravel, isRoadSpell, locations, roadQuests } from './bellwood';
import type { RoadPlace, RoadSave } from './bellwood';
import { Icon, Scene } from './Scene';
import { Ward } from './Ward';
import { useMagic } from './magic';
import type { Reading, RoadSpell, Spell } from './magic';
import { chime } from './music';
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource-variable/nunito-sans';
import './emberfall.css';

const lessons: Record<Spell, ReactNode> = {
  demon: <>A lesser demon! Only the words <strong>demon destructo</strong> can stop it.<br />
    Your wand speaks Python. <code>print("spark")</code> makes it say “spark”. Change the words inside the quotes, then cast.</>,
  echo: <>This imp keeps changing its weakness! Each time, I’ll put the right word in a box called <strong>rune</strong>.<br />
    With quotes, <code>"rune"</code> is just the word “rune”. Without quotes, <code>rune</code> opens the box. Say what’s inside it.</>,
  swarm: <>So many! Each imp needs one <strong>spark</strong>. A loop repeats the lines under it, so you only write the spell once.<br />
    <code>range(2)</code> repeats it 2 times. <code>count</code> holds the number of imps. Make the loop repeat that many times.</>,
  floor: <>Careful! A step burns when its heat is <strong>5 or more</strong>. Say <strong>jump</strong> if it burns, and <strong>walk</strong> if it doesn’t.<br />
    <code>if</code> asks a question, and <code>else</code> covers every other case. Try my spell. I think it gets one step wrong…</>,
};

function Book({ level, current, wisp, road, onClose, jump, travel, onLibrary, onCampaign, onWorkshop, onExpeditions }: {
  level: number; current: number; wisp: boolean; onClose: () => void; jump: (at: number) => void;
  road: RoadSave; travel: (place: RoadPlace) => void;
  onLibrary: () => void; onCampaign: () => void; onWorkshop: () => void; onExpeditions: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Before the book leaves the page, hand the keyboard back to whatever opened it.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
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
          <p>{coded(quest.insight)}</p>
          {quest.example && <pre>{quest.example}</pre>}
        </details>}
      </div>)}
      {level === quests.length && <>
        <p><strong>Bellwood Road</strong></p>
        <button className="other-route" onClick={() => travel(road.place)}>Continue Bellwood Road <Icon name="arrow" /></button>
        <div className="road-book">
          {(Object.keys(roadQuests) as RoadSpell[]).filter(id => canTravel(id, road)).map((id) =>
            <div className="entry" key={id}>
              <button className="book-quest" onClick={() => travel(id)}>
                <Icon name={road.cleared.includes(id) ? 'check' : 'wand'} />
                <span>{roadQuests[id].name}<small>{roadQuests[id].skill}</small></span>
                <b>{road.cleared.includes(id) ? 'Replay' : 'Visit'}</b>
              </button>
              {road.cleared.includes(id) && <details>
                <summary>What I learned</summary>
                <p>{coded(roadQuests[id].insight)}</p>
                <pre>{roadQuests[id].answer}</pre>
              </details>}
            </div>
          )}
        </div>
      </>}
      <p>{wisp ? '✦ Moon wisp found. It travels with you.' : 'A villager whispers, “Have you looked at the moon?”'}</p>
      <div className="road-actions">
        <button className="other-route" onClick={onLibrary}>Open the Library <Icon name="arrow" /></button>
        <button className="other-route" onClick={onWorkshop}>Visit the Workshop <Icon name="arrow" /></button>
        <button className="other-route" onClick={onExpeditions}>Open the Expedition Atlas <Icon name="arrow" /></button>
        {road.cleared.includes('toll') && <button className="other-route" onClick={onCampaign}>Continue The Second Bell <Icon name="arrow" /></button>}
      </div>
    </div>
  </dialog>;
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
  const victory = useRef<HTMLParagraphElement>(null);
  // The spell editor is gone once the fight is won, so the keyboard goes to what comes of it.
  useEffect(() => { if (won) victory.current?.focus({ preventScroll: true }); }, [won]);
  const told = useRef<HTMLDivElement>(null);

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
        <p ref={victory} tabIndex={-1}>{quest.victory}</p>
        <p className="insight"><strong>{quest.skill}</strong> · {coded(quest.insight)}</p>
        <button className="cast-btn" onClick={onNext}>{quest.next} <Icon name="arrow" /></button>
      </div> : <>
        {quest.id !== 'ward' ? <>
          <div role="status" ref={told} tabIndex={-1}>
            {moon ? <p>Something is blinking back! Print <strong>moonlight</strong> to call it here. Tap the moon again to return.</p>
              : hint === 2 ? <pre className="answer">{quest.example}</pre>
              : hint ? <p>{coded(quest.hint)}</p>
              : message ? <div className="feedback">
                {reading && <div className="reading"><span>You said </span>
                  <code>{reading.spoken ? reading.spoken.split('\n').join(' ↵ ') : '(nothing)'}</code>
                </div>}
                <p>{message} <button className="text-btn" onClick={() => {
                  setMessage('');
                  // This link goes with the message, so the keyboard goes to the quest it brings back.
                  told.current?.focus({ preventScroll: true });
                }}>Quest</button></p>
              </div> : <p>{lessons[quest.id]}</p>}
          </div>
          <SpellEditor quest={quest} busy={busy} cast={run} reading={reading} />
        </> : <>
          {hint > 0 && <p className="insight">{coded(quest.hint)}</p>}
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

export default function Adventure({ active, onLibrary, onCampaign, onWorkshop, onExpeditions }: {
  active: boolean; onLibrary: () => void; onCampaign: () => void; onWorkshop: () => void; onExpeditions: () => void;
}) {
  const cast = useMagic(active);
  const [busy, setBusy] = useState(false);
  const [journey, setJourney] = useState(loadJourney);
  const [at, setAt] = useState(journey.cleared);
  const [drafts, setDrafts] = useState<Partial<Record<RoadSpell, string>>>({});
  const [book, setBook] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const quest = quests[at];
  const vault = quest && at >= 3;
  useEffect(() => saveJourney(journey), [journey]);
  function jump(i: number) {
    setBook(false);
    setAt(i);
    window.scrollTo(0, 0);
    // Whatever was pressed is gone, so the keyboard goes to the name of the place.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  const study = () => { setBook(false); onLibrary(); };
  const expedition = () => { setBook(false); onCampaign(); };
  function travel(place: RoadPlace) {
    if (busy || journey.cleared < quests.length || !canTravel(place, journey.road)) return;
    setJourney(state => ({ ...state, road: { ...state.road, place } }));
    jump(quests.length);
  }
  function play(sound: Parameters<typeof chime>[0]) {
    if (journey.sound) chime(sound);
  }
  const place = journey.road.place;

  return <main className={'emberfall' + (vault ? ' vault' : '') + (!quest ? ' bellwood' : '')}>
    <header className="quest-hud">
      <div className="location">
        <h1 tabIndex={-1} ref={heading}><Icon name="pin" />{quest ? (vault ? 'The Sunken Vault' : 'Emberfall Village') : locations[place]}</h1>
        <span>{quest ? 'Quest ' + (at + 1) + ' · ' + quest.name : isRoadSpell(place) ? roadQuests[place].objective : 'Bellwood Road'}</span>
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
      play={play}
      onWin={() => setJourney(j => ({ ...j, cleared: Math.max(j.cleared, at + 1) }))}
      onNext={() => jump(at + 1)} />
      : <BellwoodRoad road={journey.road} wisp={journey.wisp} busy={busy} setBusy={setBusy}
        travel={travel} cast={cast} play={play} onCampaign={expedition} drafts={drafts}
        draft={(id, source) => setDrafts(previous => ({ ...previous, [id]: source }))}
        clear={id => setJourney(state => ({
          ...state, road: { ...state.road, cleared: [...new Set([...state.road.cleared, id])] },
        }))}
        clue={item => setJourney(state => ({
          ...state, road: { ...state.road, clues: [...new Set([...state.road.clues, item])] },
        }))} />}
    {book && <Book level={journey.cleared} current={at} wisp={journey.wisp} road={journey.road}
      onClose={() => setBook(false)} jump={jump} travel={travel}
      onLibrary={study} onCampaign={expedition} onWorkshop={() => { setBook(false); onWorkshop(); }}
      onExpeditions={() => { setBook(false); onExpeditions(); }} />}
  </main>;
}
