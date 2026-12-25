import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Dialogue } from '../rpg/Dialogue';
import { Icon } from '../rpg/Scene';
import { chime } from '../rpg/music';
import { labs } from './labs';
import Repair from './Repair';
import { phases, repairs } from './repairs';
import { blankScroll, daysUntil, firstPatrol, patrolled, readPatrols } from './patrol';
import type { Patrol } from './patrol';
import { loadRecords } from '../workshop/records';
import type { Lab, Reading } from './labs';
import { lessons, regions, story } from './content';
import type { Lesson, Region } from './content';

const storageKey = 'aiatlas:campaign:v1';
type Save = {
  cleared: string[]; relics: string[]; current: string; sound: boolean; drafts: Record<string, string>;
  patrols: Record<string, Patrol>;
  /** The spells that won the finale, by phase. They are the apprentice's rules. */
  commission: Record<string, string>;
};

function readSave(): Save {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (saved && Array.isArray(saved.cleared) && Array.isArray(saved.relics)) {
      const allowed = new Set([...lessons.map(lesson => lesson.id), ...repairs.keys(), 'capstone', 'ferry-return']);
      const cleared = [...new Set<string>(saved.cleared.filter((id: string) => allowed.has(id)))];
      return {
        cleared,
        patrols: readPatrols(saved.patrols, cleared, id => repairs.has(id), Date.now()),
        relics: regions.map(region => region.id).filter(id => saved.relics.includes(id)),
        // A finale phase is not a place of its own. Open the fight it belongs to.
        current: phases('capstone').includes(saved.current) ? 'capstone' : allowed.has(saved.current) ? saved.current : '',
        sound: saved.sound !== false,
        drafts: Object.fromEntries(Object.entries(saved.drafts ?? {}).flatMap(([id, code]) =>
          repairs.has(id) && typeof code === 'string' ? [[id, code.slice(0, 3600)]] : [])),
        commission: Object.fromEntries(Object.entries(saved.commission ?? {}).flatMap(([id, code]) =>
          phases('capstone').includes(id) && cleared.includes(id) && typeof code === 'string' && code.trim()
            ? [[id, code.slice(0, 3600)]] : [])),
      };
    }
  } catch { /* Playable with storage unavailable. */ }
  return { cleared: [], relics: [], current: '', sound: true, drafts: {}, patrols: {}, commission: {} };
}

function remember(save: Save) {
  try { localStorage.setItem(storageKey, JSON.stringify(save)); } catch { /* In-memory session. */ }
}

/** Downloads the apprentice's rules as the player wrote them. */
function keepReport(commission: Record<string, string>) {
  const report = {
    version: 2,
    quest: 'Become the Sage',
    rules: phases('capstone').map(id => {
      const { skill, prompt, known, cases } = repairs.get(id)!;
      return { decision: skill, rule: prompt, spell: commission[id], casesPassed: known.length + cases.length };
    }),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'emberfall-sage-commission.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const relicStories: Record<string, string> = {
  '0': 'In the copper plate, Nia finds an old drawing of the first bell.',
  '1': 'The low tide reveals a knot from Arin’s ferry coat.',
  '2': 'Someone tucked a corrected harvest ledger under the last blanket.',
  '3': 'A piece of Traptrix’s visor still answers when the gems light up.',
  '4': 'A letter under the beacon bears a seal cut in two.',
  '5': 'The scribe hid a proof sheet with the smallest village’s name intact.',
  '6': 'The herald kept a canceled rescue receipt behind the throne.',
  '7': 'The queue log records a message that got through after the bell.',
  '8': 'A portable scribe carries the missing half of the ferry seal.',
  '9': 'A dated timetable holds a note written in Arin’s hand.',
  '10': 'A painted bird sings a chime from the night Arin disappeared.',
  '11': 'A clerk kept the original correction under the witness stand.',
  'A': 'A bottle names a different stale pier. You can replay the second crossing now.',
  '12': 'On the back of the recovered page is a blank space for a new author.',
};

// The plan's prose is also the game's. Leave out what it says to its own authors.
const told = (text: string) => text.replace(/ See the \[.*?\]\(.*?\)[^.]*\./, '').replace(/the player['’]s own/, 'your own');
// Encounters that are not lessons open with their own words, not their region's.
const openings: Record<string, string> = {
  capstone: 'A boat is back from past the edge of the charts with a claim nobody can agree on, and a lesser demon is at the door with a correction. Sage says the next page is yours to write. Teach your apprentice three rules, one at a time.',
  'ferry-return': 'A bottle washed up with a different warning, so yesterday’s sailing order will not do. Read today’s harbor before you send the ferry out again.',
};

const encounters = () => {
  const earlier = new Set([...repairs.values()].map(repair => repair.first));
  return [...repairs.keys()].filter(id => !earlier.has(id));
};
function patrolName(id: string) {
  const encounter = encounters().find(key => phases(key).includes(id)) ?? id;
  const lesson = lessons.find(entry => entry.id === encounter);
  const name = lesson?.name ?? (encounter === 'ferry-return' ? 'The Last Ferry · Second Crossing' : 'Become the Sage');
  const fight = phases(encounter);
  return { encounter, step: fight.indexOf(id), name: fight.length > 1 ? name + ' · phase ' + (fight.indexOf(id) + 1) : name,
    topic: lesson?.topic ?? repairs.get(id)!.skill };
}
/** Repairs due for a patrol, the longest waiting first. */
const duePatrols = (patrols: Record<string, Patrol>, now: number) =>
  Object.keys(patrols).filter(id => patrols[id].due <= now).sort((a, b) => patrols[a].due - patrols[b].due);

function SoundButton({ enabled, change }: { enabled: boolean; change: () => void }) {
  return <button className="hud-btn" aria-label={enabled ? 'Mute sounds' : 'Enable sounds'} onClick={change}>
    <Icon name={enabled ? 'sound' : 'mute'} />
  </button>;
}

function QuestBoard({ cleared, next, relics, patrols, close, open, patrol, report }: {
  cleared: Set<string>; next?: string; relics: string[]; patrols: Record<string, Patrol>; close: () => void;
  open: (id: string) => void; patrol: (id: string) => void; report: ReactNode;
}) {
  const now = Date.now();
  const due = duePatrols(patrols, now);
  const waiting = Object.values(patrols).filter(entry => entry.due > now);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="spellbook world-board" ref={ref} aria-labelledby="expedition-title" onCancel={close}>
    <div>
      <header><h2 id="expedition-title">Expedition journal</h2>
        <button aria-label="Close journal" onClick={close}><Icon name="close" /></button></header>
      <p>{lessons.filter(lesson => cleared.has(lesson.id)).length} / {lessons.length} lesson encounters cleared · {relics.length} {relics.length === 1 ? 'relic' : 'relics'} found</p>
      {due.length > 0 ? <section className="patrols" aria-labelledby="patrols-title">
        <h3 id="patrols-title">Patrols ready · {due.length}</h3>
        <p>Write a cleared spell again from a blank scroll. Doing it days later is what shows it stuck.</p>
        {due.slice(0, 5).map(id => {
          const { name, topic } = patrolName(id);
          return <button className="book-quest" key={id} onClick={() => patrol(id)}>
            <Icon name="wand" /><span>{name}<small>{topic}</small></span><b>Patrol</b>
          </button>;
        })}
      </section> : waiting.length > 0 && <p className="patrols-next">
        Your next patrol is ready in {Math.min(...waiting.map(entry => daysUntil(entry, now)))} {Math.min(...waiting.map(entry => daysUntil(entry, now))) === 1 ? 'day' : 'days'}.
      </p>}
      {regions.map(region => {
        const finished = region.story.every(id => cleared.has(id));
        const available = finished || region.lessons.some(lesson => lesson.id === next);
        return <details key={region.id} open={region.lessons.some(lesson => lesson.id === next) || undefined}>
          <summary>{region.name} · {finished ? 'Restored' : available ? 'Open' : 'Beyond the current story'}</summary>
          {region.lessons.map(lesson => <button className="book-quest" key={lesson.id} onClick={() => open(lesson.id)}
            disabled={!available && !cleared.has(lesson.id)}>
            <Icon name={cleared.has(lesson.id) ? 'check' : 'wand'} />
            <span>{lesson.name}<small>{lesson.topic}</small></span>
            <b>{cleared.has(lesson.id) ? 'Replay' : region.story.includes(lesson.id) ? 'Story' : 'Side quest'}</b>
          </button>)}
          {relics.includes(region.id) && <p>{relicStories[region.id]}</p>}
        </details>;
      })}
      <div className="road-actions">
        {relics.includes('A') && <button className="text-btn" onClick={() => open('ferry-return')}>Return to the ferry</button>}
        {!next && <button className="text-btn" onClick={() => open('capstone')}>Become the Sage</button>}
        {report}
      </div>
    </div>
  </dialog>;
}

// Encounters that are still choices keep their old backdrops.
const backdrops: Record<string, string> = { '4.4': 'coast', 'A.4': 'coast', '4.7': 'forge', '7.3': 'forge' };
const foes = import.meta.glob<string>('../art/foes/*.webp', { eager: true, query: '?url', import: 'default' });
const foeArt = (name: string) => 'url(' + foes['../art/foes/' + name + '.webp'] + ')';

function Stage({ region, lessonId, restored, health, wisp, secret }: {
  region: Region; lessonId: string; restored: boolean; health: number; wisp: boolean; secret?: () => void;
}) {
  const act = region.act.split(' ')[1];
  const scroll = repairs.get(lessonId);
  const foe = scroll?.foe;
  const standing = foe && !restored;
  return <div className={'battlefield atlas-scene act-' + act + (restored ? ' restored' : '')} data-scene={scroll?.scene ?? backdrops[lessonId]}>
    <div className="stage-actors" aria-hidden="true">
      <div className="actor player"><div className="sprite hero-sprite" />{wisp && <i className="wisp" />}</div>
      {foe?.fallen && restored && <div className="actor fallen" style={{ backgroundImage: foeArt(foe.fallen) }} />}
      {standing && <div className={'actor opponent foe' + (health < 1 ? ' struck' : '')}>
        <div className="foe-tag">{foe.name}<span style={{ transform: 'scaleX(' + health + ')' }} /></div>
        <div className="foe-body" style={{ backgroundImage: foeArt(foe.art) }} />
      </div>}
      {!standing && <div className={'actor atlas-traveler' + (foe?.fallen ? ' atop' : '')}><div className="road-sprite nia" /></div>}
      {restored && !foe && <span className="road-victory"><Icon name="check" /></span>}
    </div>
    {secret && <button className="atlas-secret" onClick={secret} aria-label="Inspect the glint">✧</button>}
  </div>;
}

function Instrument({ lab, onClear, play }: {
  lab: Lab; onClear: () => void; play: (sound: Parameters<typeof chime>[0]) => void;
}) {
  const [inputs, choose] = useState(lab.fields.map(() => 0));
  const [readings, setReadings] = useState<Reading[]>();
  return <form className="expedition-instrument" onSubmit={event => {
    event.preventDefault();
    const run = lab.check(inputs);
    setReadings(run);
    const success = run.length > 0 && run.every(reading => reading.pass);
    play(success ? 'clear' : 'miss');
    if (success) onClear();
  }}>
    <p>{lab.task}</p>
    <div className="instrument-controls">
      {lab.fields.map((item, i) => <label key={item.name}>{item.name}
        <select value={inputs[i]} onChange={event => {
          const next = [...inputs];
          next[i] = Number(event.target.value);
          choose(next);
        }}>{item.options.map((option, value) => <option key={option} value={value}>{option}</option>)}</select>
      </label>)}
      <button className="cast-btn" type="submit"><Icon name="wand" /> Run the test</button>
    </div>
    {readings && <ul className="expedition-readings" aria-label="Test results" aria-live="polite">{readings.map(reading =>
      <li key={reading.name} data-pass={reading.pass}><strong>{reading.pass ? 'Pass' : 'Miss'} · {reading.name}</strong> {reading.output}</li>
    )}</ul>}
  </form>;
}

function SceneActions({ lesson, lab, display, win, play }: {
  lesson?: Lesson; lab?: Lab; display: string; win: () => void; play: (sound: Parameters<typeof chime>[0]) => void;
}) {
  const [result, setResult] = useState('');
  return <>
    {lesson && <p>{lesson.brief}</p>}
    {lab ? <Instrument lab={lab} onClear={win} play={play} />
      : lesson && <div className="scene-actions" aria-label={display + ' actions'}>
        {lesson.options.map(option => <button className="quest-move" key={option.action} onClick={() => {
          setResult(option.works ? '' : option.result);
          play(option.works ? 'clear' : 'miss');
          if (option.works) win();
        }}>{option.action}</button>)}
      </div>}
    {result && <p className="encounter-result" role="status">{result}</p>}
  </>;
}

export default function Campaign({ requested, workshopVerified, onBack, onLibrary, onWorkshop, onExpeditions, wisp }: {
  requested?: string; workshopVerified: boolean; onBack: () => void; onLibrary: (lesson?: Lesson) => void;
  onWorkshop: (lesson?: string) => void; onExpeditions: () => void; wisp: boolean;
}) {
  const [save, update] = useState(() => {
    const previous = readSave();
    if (requested && workshopVerified) {
      // A verified spell still has to be cast where the story has a repair of its own.
      const spell = loadRecords()[requested]?.verifiedCode;
      if (repairs.has(requested)) {
        if (spell && repairs.get(requested)!.carries) previous.drafts[requested] = spell;
      } else if (!previous.cleared.includes(requested)) previous.cleared.push(requested);
    }
    return previous;
  });
  const [journal, setJournal] = useState(false);
  const [intro, setIntro] = useState(() => !requested && save.cleared.length === 0);
  const [current, select] = useState(() => requested || save.current || story.find(id => !save.cleared.includes(id)) || 'capstone');
  const [hint, setHint] = useState(0);
  const [won, setWon] = useState(workshopVerified && !repairs.has(requested ?? ''));
  const [secret, setSecret] = useState('');
  const [turn, setTurn] = useState(0);
  // A boss fight has several phases. Leaving part way resumes at the first one still unwon.
  const resume = (id: string) => save.cleared.includes(id) ? 0 : phases(id).findIndex(phase => !save.cleared.includes(phase));
  const [step, setStep] = useState(() => resume(current));
  const [struck, setStruck] = useState(false);
  // A patrol replays one cleared spell from a blank scroll. Its draft is not kept.
  const [patrol, setPatrol] = useState<{ id: string; draft?: string; assisted: boolean }>();
  const cleared = new Set(save.cleared);
  const next = story.find(id => !cleared.has(id));
  const lesson = lessons.find(entry => entry.id === current);
  const region = regions.find(entry => entry.id === (current === 'ferry-return' ? 'A' : lesson?.region)) ?? regions[regions.length - 1];
  const lab = labs[current];
  const fight = phases(current);
  const repairId = fight[Math.max(0, step)];
  const repair = repairs.get(repairId);
  const last = step === fight.length - 1 || !!patrol;
  const scroll = repair && patrol
    ? { ...repair, starter: blankScroll(repair.parameters), nudge: 'The scroll is blank. Write the spell from the rule.' } : repair;
  const waitingPatrols = duePatrols(save.patrols, Date.now()).length;
  const exercise = lesson?.name ?? (current === 'ferry-return' ? 'The Last Ferry · Second Crossing' : 'Become the Sage');
  const restored = region.story.every(id => cleared.has(id));
  const wonRelic = save.relics.includes(region.id);
  const showExit = !next || lessons.find(entry => entry.id === next)?.region !== region.id;
  const returnedToEnding = current === 'capstone' && cleared.has('capstone') && turn === 0 && !won;

  useEffect(() => remember({ ...save, current }), [save, current]);
  function reset(id = current) {
    setPatrol(undefined);
    setStep(resume(id));
    setStruck(false);
    setWon(false);
    setHint(0);
    setSecret('');
    setTurn(i => i + 1);
  }
  function clear() {
    if (last || !repair) setWon(true);
    else setStruck(true);
    const id = repair ? repairId : current;
    const now = Date.now();
    update(previous => {
      const record = previous.patrols[id];
      const patrols = !repairs.has(id) ? previous.patrols
        : { ...previous.patrols, [id]: patrol && record ? patrolled(record, patrol.assisted, now) : record ?? firstPatrol(now) };
      // The draft is the spell just cast. A patrol keeps its own, so it leaves the report alone.
      const commission = !patrol && phases('capstone').includes(id) && previous.drafts[id]
        ? { ...previous.commission, [id]: previous.drafts[id] } : previous.commission;
      return { ...previous, patrols, commission, cleared: [...new Set([...previous.cleared, id])] };
    });
  }
  function startPatrol(id: string) {
    const { encounter, step } = patrolName(id);
    select(encounter);
    setIntro(false);
    setJournal(false);
    reset(encounter);
    setStep(step);
    setPatrol({ id, assisted: false });
    window.scrollTo(0, 0);
  }
  function play(sound: Parameters<typeof chime>[0]) {
    if (save.sound) chime(sound);
  }

  function open(id: string) {
    const destination = lessons.find(entry => entry.id === id);
    setIntro(destination?.region !== region.id);
    select(id);
    setJournal(false);
    reset(id);
    window.scrollTo(0, 0);
  }

  function recoverRelic() {
    update(previous => ({ ...previous, relics: [...new Set([...previous.relics, region.id])] }));
    play('find');
    setSecret(relicStories[region.id]);
  }

  const reportButton = phases('capstone').every(id => save.commission[id]) &&
    <button className="text-btn" onClick={() => keepReport(save.commission)}>Save the apprentice’s report</button>;
  const lessonLearned = repair && <p className="insight"><strong>{repair.skill}</strong> · {repair.insight}</p>;
  const patrolDue = duePatrols(save.patrols, Date.now()).filter(id => id !== patrol?.id)[0];
  const patrolRecord = patrol && save.patrols[patrol.id];
  const victory = struck ? <div className="quest-clear" role="status">
    <strong>Phase {step + 1} of {fight.length} won</strong>
    <p>{repair?.victory}</p>
    {lessonLearned}
    <button className="cast-btn" onClick={() => { setStep(step + 1); setStruck(false); window.scrollTo(0, 0); }}>
      Start the next phase <Icon name="arrow" />
    </button>
  </div> : won && patrol ? <div className="quest-clear" role="status">
    <strong>Patrol passed</strong>
    <p>{patrol.assisted ? 'You had help this time, so this one comes back tomorrow.'
      : 'Written from a blank scroll. It comes back in ' + (patrolRecord ? daysUntil(patrolRecord, Date.now()) : 1) + ' days.'}</p>
    {lessonLearned}
    <div className="road-actions">
      {patrolDue && <button className="cast-btn" onClick={() => startPatrol(patrolDue)}>Next patrol <Icon name="arrow" /></button>}
      <button className="text-btn" onClick={() => setJournal(true)}>See the journal</button>
      {next && <button className="text-btn" onClick={() => open(next)}>Continue the story</button>}
    </div>
  </div> : won && <div className="quest-clear" role="status">
    <strong>{current === 'capstone' ? 'You became the Sage' : 'Encounter cleared'}</strong>
    {workshopVerified && current === requested && !turn && !repair && <p>Your verified Workshop spell takes effect.</p>}
    {current === 'capstone'
      ? <><p>{repair?.victory}</p>
        <p>Nia lights the new bell. Arin’s name returns to the village register. Your apprentice keeps the first correction and waits for a traveler to challenge it.</p></>
      : <p>{repair?.victory ?? (restored && showExit ? told(region.exit)
        : lesson?.options.find(option => option.works)?.result ?? 'The ferry sails within the deadline.')}</p>}
    {lessonLearned}
    <div className="road-actions">
      {current !== 'capstone' && <button className="cast-btn" onClick={() => open(next ?? 'capstone')}>
        {next ? 'Continue the story' : cleared.has('capstone') ? 'Replay the finale' : 'Start the finale'} <Icon name="arrow" />
      </button>}
      {current === 'capstone' && reportButton}
      <button className="text-btn" onClick={() => setJournal(true)}>See the journal</button>
      <button className="text-btn" onClick={() => reset()}>Replay</button>
    </div>
  </div>;

  return <main className="emberfall atlas-expedition" data-lesson={current}>
    <header className="quest-hud">
      <div className="location"><h1><Icon name="pin" />{current === 'capstone' ? 'Emberfall Inn' : region.name}</h1><span>{patrol ? 'Patrol · ' : ''}{exercise}</span></div>
      <nav aria-label="Expedition controls">
        <button className="hud-btn" onClick={() => setJournal(true)}><Icon name="book" />Journal
          {waitingPatrols > 0 && <b className="due-count" aria-label={waitingPatrols + ' patrols ready'}>{waitingPatrols}</b>}
        </button>
        <SoundButton enabled={save.sound} change={() => update(previous => ({ ...previous, sound: !previous.sound }))} />
      </nav>
    </header>
    <Stage key={region.id} region={region} lessonId={current} restored={won || returnedToEnding} health={1 - (step + Number(struck)) / fight.length} wisp={wisp}
      secret={restored && !wonRelic ? recoverRelic : undefined} />
    <Dialogue speaker={intro || won || struck || returnedToEnding ? 'Nia' : 'Sage'} hint={!won && !struck && !intro && !returnedToEnding && (lesson || repair)
      ? <button className="hint-btn" aria-expanded={hint > 0} onClick={() => {
        const help = (hint + 1) % (repair ? 4 : 2);
        if (help && patrol) setPatrol({ ...patrol, assisted: true });
        setHint(help);
      }}>
        <Icon name="hint" />{repair ? ['Hint', 'Another hint', 'Show spell', 'Back to spell'][hint] : 'Hint'}
      </button> : undefined}>
      {intro ? <>
        <p className="act-label">{region.act}</p>
        <p>{openings[current] ?? told(region.intro)}</p>
        <button className="cast-btn journey-next" onClick={() => setIntro(false)}>Begin the encounter <Icon name="arrow" /></button>
      </> : returnedToEnding ? <div className="quest-clear">
        <strong>You became the Sage</strong>
        <p>Arin is home. The bell calls travelers to the inn, where your apprentice keeps the record of what happened.</p>
        <div className="road-actions">
          <button className="cast-btn" onClick={() => setJournal(true)}>Open the journal <Icon name="book" /></button>
          {reportButton}
          <button className="text-btn" onClick={() => reset()}>Replay the finale</button>
        </div>
      </div> : <>
        {scroll ? <Repair key={repairId + ':' + turn} id={repairId} scroll={scroll} draft={patrol ? patrol.draft : save.drafts[repairId]}
          onDraft={code => patrol ? setPatrol(run => run && { ...run, draft: code })
            : update(previous => ({ ...previous, drafts: { ...previous.drafts, [repairId]: code } }))}
          help={hint} closeHelp={() => setHint(0)} carried={workshopVerified && !!repair?.carries && repairId === requested && !turn}
          won={won || struck} onWin={clear} play={play}>{victory}</Repair>
          : <SceneActions key={current + ':' + turn} lesson={lesson} lab={lab} display={exercise} play={play} win={clear} />}
        {hint > 0 && !repair && <p className="insight">Look for evidence that carries into another case. {lesson?.action}</p>}
        {!repair && victory}
      </>}
      {secret && <p className="relic-discovery" role="status">{secret}</p>}
      <div className="road-actions expedition-links">
        <button className="text-btn" onClick={onExpeditions}>Open the Expedition Atlas</button>
        {!won && cleared.has(current) && next && <button className="text-btn" onClick={() => open(next)}>Resume the story</button>}
        <button className="text-btn" onClick={() => onLibrary(lesson)}>{lesson ? 'Study this lesson' : 'Open the Library'}</button>
        {lesson && <button className="text-btn" onClick={() => onLibrary()}>Search all lessons</button>}
        <button className="text-btn" onClick={() => onWorkshop(current === 'capstone' ? 'apprentice' : lesson?.id)}>
          {current === 'capstone' ? 'Build the apprentice in Python' : 'Write a Python spell'}
        </button>
        <button className="text-btn" onClick={onBack}>Return to Bellwood</button>
      </div>
    </Dialogue>
    {journal && <QuestBoard cleared={cleared} next={next} relics={save.relics} patrols={save.patrols}
      close={() => setJournal(false)} open={open} patrol={startPatrol} report={reportButton} />}
  </main>;
}
