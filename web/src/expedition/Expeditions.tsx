import { useEffect, useRef, useState } from 'react';
import { lessons, regions } from '../campaign/content';
import type { Lesson } from '../campaign/content';
import { Icon } from '../rpg/Scene';
import { chime } from '../rpg/music';
import { keepFile } from '../workshop/records';
import { challenge, readExpedition, replay, startExpedition, step, tools } from './engine';
import type { Command, Expedition, Gear, Moment } from './engine';
import { archive, freshSeed, readSave, requestFromHash, storeSave, today, unlocked } from './save';
import type { RegionId } from './trials';
import type { Trial } from './trials';
import Crew, { crewFromHash } from './Crew';
import './expeditions.css';

type Page = 'atlas' | 'dungeon' | 'journal' | 'crew';
type ChallengeLink = { region: RegionId; seed: number; gear: Gear; summit: boolean };
type CrewLink = Parameters<typeof Crew>[0]['briefing'];

const landmarks: Record<RegionId, { place: string; location: [number, number]; guardian: string; forecast: string }> = {
  '0': { place: 'Launchpad', location: [13, 65], guardian: 'The Overflow Warden', forecast: 'Spare oil and a gate that changes the array rule.' },
  '1': { place: 'Math Isles', location: [8, 39], guardian: 'The Crosswind Gate', forecast: 'Two receivers guard the only crossing.' },
  '2': { place: 'Frostlands', location: [22, 23], guardian: 'The Eternal Winter', forecast: 'Rescue farms without overspending the blankets.' },
  '3': { place: 'Neural Vault', location: [24, 52], guardian: 'Traptrix’s Echo', forecast: 'The general can reverse the rule on his last stones.' },
  '4': { place: 'Lighthouse', location: [33, 70], guardian: 'The Blind Lighthouse', forecast: 'The beacon changes key width and visibility between waves.' },
  '5': { place: 'Presses', location: [34, 34], guardian: 'The Iron Scribe', forecast: 'Several presses disagree about how to count the examples.' },
  '6': { place: 'Court', location: [44, 55], guardian: 'The False Prophet', forecast: 'The herald earns receipts while real rescues go uncounted.' },
  '7': { place: 'Harbor Queue', location: [51, 79], guardian: 'The Memory Devourer', forecast: 'Protect the cache from both memory pressure and the wrong caller.' },
  '8': { place: 'Foundry', location: [53, 38], guardian: 'The Feather Scale', forecast: 'Fit a scribe into a bag without erasing quiet dialects.' },
  '9': { place: 'Night Railway', location: [62, 61], guardian: 'The Phantom Platform', forecast: 'Find evidence for a platform or ask for a current timetable.' },
  '10': { place: 'Aviary', location: [68, 26], guardian: 'The Painted Witness', forecast: 'Check a recording against a map before moving the flock.' },
  '11': { place: 'Observatory', location: [72, 51], guardian: 'The Second Bell', forecast: 'Find the village that lost help even when the average stayed steady.' },
  A: { place: 'Ferry', location: [82, 70], guardian: 'The Thousand Voices', forecast: 'Send three scouts and plan for tomorrow’s changed warning.' },
  '12': { place: 'Frontier', location: [88, 38], guardian: 'The Knowledge Thief', forecast: 'Test competing scribes on two workloads under a strict budget.' },
};

function name(id: RegionId) {
  return regions.find(region => region.id === id)?.name ?? landmarks[id].place;
}

function Loot({ state }: { state: Moment }) {
  return <div className="voyage-vitals" aria-label="Party resources">
    <span title="Supplies remaining"><b aria-hidden="true">✦</b> {state.supply} supplies</span>
    <span title="The ward protects your party"><b aria-hidden="true">♥</b> {state.ward} ward</span>
    <span title="Free Sage inspections left"><b aria-hidden="true">◈</b> {state.scouts} free clues</span>
  </div>;
}

function RunControls({ trial, state, command }: { trial: Trial; state: Moment; command: (value: Command) => void }) {
  const [selected, choose] = useState(trial.fields.map(() => -1));
  const inspected = state.clues.includes(state.index);
  return <>
    <p>{trial.scene}</p>
    <p className="voyage-target">{trial.target}</p>
    <ul className="voyage-evidence">{trial.evidence.map((clue, i) => <li key={i}>{clue}</li>)}</ul>
    <form className="dungeon-controls" onSubmit={event => {
      event.preventDefault();
      if (!selected.includes(-1)) command({ kind: 'cast', choices: selected });
    }}>
      {trial.fields.map((item, i) => <label key={item.label}>{item.label}
        <select value={selected[i]} onChange={event => choose(previous =>
          previous.map((value, at) => at === i ? Number(event.target.value) : value))}>
          <option value={-1}>Choose…</option>
          {item.options.map((label, option) => <option key={option} value={option}>{label}</option>)}
        </select>
      </label>)}
      <button className="voyage-primary" type="submit" disabled={selected.includes(-1)}><Icon name="wand" /> Cast the spell</button>
    </form>
    <div className="voyage-actions">
      {!inspected && <button className="voyage-secondary" disabled={state.supply < 2 && !state.scouts}
        onClick={() => command({ kind: 'inspect' })}><Icon name="hint" /> Ask Sage · {state.scouts ? 'Free' : '1 supply'}</button>}
    </div>
    {inspected && <p className="voyage-hint"><strong>Sage</strong> {trial.hint}</p>}
  </>;
}

function Dungeon({ run, state, command, restart, leave, study }: {
  run: Expedition; state: Moment; command: (value: Command) => void; restart: () => void;
  leave: () => void; study: (id: string) => void;
}) {
  const lesson = challenge(run, state);
  const room = state.rooms[state.index];
  const terminal = state.status === 'won' || state.status === 'lost';
  const [showLink, setShowLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = new URL(location.href);
  url.hash = 'expeditions/' + run.region + '/' + run.seed + '/' + run.gear + (run.summit ? '/summit' : '');
  const title = state.status === 'map' ? 'Choose your route'
    : state.status === 'won' ? run.summit ? 'The atlas is restored' : 'District restored'
    : state.status === 'lost' ? 'The party retreats'
    : state.status === 'camp' ? 'Shelter in the Hollow'
    : lesson?.name ?? landmarks[run.region].guardian;

  const currentRegion = room?.type === 'gate' || room?.type === 'guardian' ? room.region ?? run.region : run.region;
  return <div className={'dungeon-page expedition-region-' + currentRegion}>
    <div className="dungeon-stage">
      <div className="dungeon-cast" aria-hidden="true">
        <div className="sprite hero-sprite dungeon-hero" />
        <div className={'sprite ' + (room?.type === 'guardian' ? 'boss-sprite' : 'imp-sprite') +
          (state.status === 'map' || state.status === 'camp' ? ' dungeon-hidden' : '') + (state.status === 'won' ? ' dungeon-banished' : '')} />
        {state.last?.pass && <span className="dungeon-bolt" key={state.history.length}>✦</span>}
      </div>
      <Loot state={state} />
    </div>
    <section className="voyage-card dungeon-card" aria-labelledby="room-heading">
      <header>
        <div>
          <p className="voyage-kicker">{run.summit ? 'The Second Bell · ' : ''}{name(currentRegion)}{room ? ' · ' + (room.type === 'guardian' ? 'Guardian' : room.type === 'camp' ? 'Camp' : 'Gate') : ''}</p>
          <h2 id="room-heading">{title}</h2>
        </div>
        <button className="voyage-secondary" onClick={leave}>Return to the atlas</button>
      </header>
      {state.rooms.length > 0 && <ol className="voyage-path" aria-label="Expedition rooms">
        {state.rooms.map((item, i) => <li key={i} data-state={i < state.index ? 'passed' : i === state.index ? 'current' : 'ahead'}
          aria-current={i === state.index ? 'step' : undefined}>
          {i < state.index && <Icon name="check" />}
          {item.type === 'camp' ? 'Camp' : item.type === 'guardian'
            ? 'Guardian ' + state.rooms.slice(0, i + 1).filter(chamber => chamber.type === 'guardian').length : 'Gate'}
        </li>)}
      </ol>}
      {state.note && <p className="voyage-note" role="status">{state.note}</p>}
      {state.status === 'map' && <>
        <p>{run.summit
          ? 'Four guardians stand between the party and the second bell. Carry one kit from the Math Isles through the Frontier.'
          : landmarks[run.region].forecast} A correct cast costs one supply. A miss costs two supplies and one ward.</p>
        <div className="voyage-routes">
          <button onClick={() => command({ kind: 'route', route: 'ridge' })}><strong>Cross the ridge</strong>
            <span>One gate, then {run.summit ? 'four guardians' : 'two guardian phases'}. There’s no camp.</span></button>
          <button onClick={() => command({ kind: 'route', route: 'hollow' })}><strong>Explore the hollow</strong>
            <span>Two gates, a camp, and a cache you can carry home.</span></button>
        </div>
      </>}
      {state.status === 'camp' && <>
        <p>The trail forks around a fallen tree. Refill, or follow the faint glow behind the roots.</p>
        <div className="voyage-actions">
          <button className="voyage-primary" onClick={() => command({ kind: 'rest', choice: 'refill' })}>Refill three supplies</button>
          <button className="voyage-secondary" onClick={() => command({ kind: 'rest', choice: 'search' })}>Search for the hidden cache</button>
        </div>
      </>}
      {state.status === 'chamber' && lesson && <RunControls key={state.index} trial={lesson} state={state} command={command} />}
      {state.last && <div className="voyage-report" data-pass={state.last.pass} role="status">
        <strong>{state.last.pass ? 'The spell holds' : 'The ward flickers'}</strong>
        <div>{state.last.result} {state.last.reason}</div>
      </div>}
      {state.status === 'review' && <button className="voyage-primary" onClick={() => command({ kind: 'continue' })}>
        {state.index === state.rooms.length - 1 ? run.summit ? 'Ring the second bell' : 'Restore the district' : 'Go deeper'} <Icon name="arrow" />
      </button>}
      {terminal && <>
        <p>{state.status === 'won'
          ? (run.summit ? 'The bell rings from the Frontier. Nia and Arin return to the inn with the apprentice.'
            : state.cache ? 'You brought the hidden cache home. Your expedition journal records the restored district.' : 'You restored the district. Its seal now appears on the atlas.')
          : 'Compare your last spell with Sage’s goal. You can retry this same route with a fresh kit.'}</p>
        <div className="voyage-actions">
          <button className="voyage-primary" onClick={restart}>{state.status === 'won' ? 'Replay this expedition' : 'Retry with a fresh kit'}</button>
          <button className="voyage-secondary" onClick={() =>
            keepFile('atlas-expedition-' + run.region + '-' + run.seed + '.json', JSON.stringify(run, null, 2), 'application/json')}>Save replay</button>
        </div>
      </>}
      <div className="voyage-actions">
        {lesson && <button className="voyage-link" onClick={() => study(lesson.lesson)}>Study the encounter’s lesson</button>}
        <button className="voyage-link" onClick={() => setShowLink(!showLink)}>{showLink ? 'Hide scenario link' : 'Share this scenario'}</button>
      </div>
      {showLink && <div className="voyage-share">
        <label>Scenario link<input value={url.href} readOnly onFocus={event => event.target.select()} /></label>
        <button className="voyage-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(url.href); setCopied(true); } catch { /* The field supports manual copy. */ }
        }}>{copied ? 'Copied' : 'Copy scenario link'}</button>
      </div>}
    </section>
  </div>;
}

function Journal({ replays, onClose, study }: {
  replays: Expedition[]; onClose: () => void; study: (id: string) => void;
}) {
  const [opened, show] = useState<Expedition>();
  const [error, setError] = useState('');
  const state = opened && replay(opened);
  return <section className="voyage-card replay-journal" aria-labelledby="replay-heading">
    <header><div><p className="voyage-kicker">See what caused a rescue or a retreat</p><h2 id="replay-heading">Expedition Journal</h2></div>
      <button className="voyage-secondary" onClick={onClose}>Return to the atlas</button></header>
    <label className="voyage-import">Open a replay file<input type="file" accept=".json,application/json" onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (file.size > 25000) throw new Error('Invalid size');
        const expedition = readExpedition(JSON.parse(await file.text()));
        if (!expedition) throw new Error('Invalid replay');
        show(expedition);
        setError('');
      } catch { setError('This file could not be replayed with the current rules.'); }
    }} /></label>
    {error && <p className="voyage-report" role="alert">{error}</p>}
    {state && opened && <section className="museum">
      <h3>{opened.summit ? 'The Second Bell' : name(opened.region)} · seed {opened.seed}</h3>
      <p>{state.status === 'won' ? 'Restored' : state.status === 'lost' ? 'Retreated' : 'In progress'} · {state.misses} missed casts · {tools[opened.gear].name}</p>
      {state.history.length === 0 && <p>This expedition has no casts yet.</p>}
      {state.history.map((event, i) => <details key={i}>
        <summary>{event.review.pass ? 'Pass' : 'Miss'} · {event.title}</summary>
        <p>{event.review.result} {event.review.reason}</p>
        <button className="voyage-link" onClick={() => study(event.lesson)}>Review the lesson</button>
      </details>)}
    </section>}
    <h3>Recent expeditions</h3>
    {replays.length === 0 && <p>Finish an expedition to see its outcomes here.</p>}
    <div className="voyage-replays">
      {replays.slice(0, 12).map((run, i) => <button className="voyage-secondary" key={i} onClick={() => show(run)}>
        {run.summit ? 'The Second Bell' : landmarks[run.region].place} · {replay(run)?.status === 'won' ? 'Restored' : 'Retreated'} · {run.seed}
      </button>)}
    </div>
  </section>;
}

export default function Expeditions({ wisp, sound, onBack, onStudy }: {
  wisp: boolean; sound: boolean; onBack: () => void; onStudy: (lesson: Lesson) => void;
}) {
  const [linked] = useState<ChallengeLink | undefined>(requestFromHash);
  const [crew] = useState<CrewLink>(crewFromHash);
  const [save, setSave] = useState(readSave);
  const [page, setPage] = useState<Page>(() => crew ? 'crew' : 'atlas');
  const [selected, select] = useState<RegionId>(linked?.region ?? save.active?.region ?? '0');
  const [pending, setPending] = useState(linked);
  const [gear, setGear] = useState<Gear>(linked?.gear ?? save.gear);
  const [music, setMusic] = useState(sound);
  const [sequence, setSequence] = useState(0);
  const card = useRef<HTMLElement>(null);
  const daily = today();
  const activeState = save.active && replay(save.active);
  const completed = activeState && ['won', 'lost'].includes(activeState.status);

  useEffect(() => storeSave(save), [save]);

  function move(next: Page) {
    setPage(next);
    window.scrollTo(0, 0);
  }

  function enter(run: Expedition) {
    setSave(previous => ({ ...previous, active: run }));
    setSequence(i => i + 1);
    setPending(undefined);
    move('dungeon');
  }

  function cast(action: Command) {
    const active = save.active;
    if (!active || !activeState) return;
    const next = step(active, activeState, action);
    if (!next) return;
    if (music && action.kind === 'cast') chime(next.last?.pass ? 'clear' : 'miss');
    if (music && action.kind === 'rest' && action.choice === 'search') chime('find');
    const updated = { ...active, commands: [...active.commands, action] };
    setSave(previous => archive({ ...previous, active: updated }, updated));
  }

  function choose(id: RegionId, focus = false) {
    select(id);
    setPending(undefined);
    if (focus) requestAnimationFrame(() => {
      card.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView({ block: 'nearest' });
    });
  }

  function study(id: string) {
    const lesson = lessons.find(entry => entry.id === id);
    if (lesson) onStudy(lesson);
  }

  return <main className="voyage">
    <header className="voyage-top">
      <div className="voyage-brand"><Icon name="pin" /><div><p>AI Atlas</p><h1>{page === 'atlas' ? 'The Expedition Atlas' : page === 'dungeon' ? 'Into the wilds' : page === 'crew' ? 'Crew board' : 'Expedition Journal'}</h1></div></div>
      <nav aria-label="Expedition navigation">
        {page !== 'atlas' && <button className="voyage-secondary" onClick={() => move('atlas')}>Atlas</button>}
        {page !== 'crew' && <button className="voyage-secondary" onClick={() => move('crew')}>Crew</button>}
        {page !== 'journal' && <button className="voyage-secondary" onClick={() => move('journal')}><Icon name="book" /> Journal</button>}
        <button className="voyage-secondary" aria-label={music ? 'Mute expedition sound' : 'Enable expedition sound'} onClick={() => setMusic(!music)}>
          <Icon name={music ? 'sound' : 'mute'} />
        </button>
        <button className="voyage-secondary voyage-exit" onClick={onBack}>Return to the story</button>
      </nav>
    </header>
    {page === 'dungeon' && save.active && activeState && <Dungeon key={sequence} run={save.active} state={activeState}
      command={cast} leave={() => move('atlas')} study={study}
      restart={() => save.active && enter(startExpedition(save.active.region, save.active.seed, save.active.gear, save.active.summit))} />}
    {page === 'journal' && <Journal replays={save.replays} onClose={() => move('atlas')} study={study} />}
    {page === 'crew' && <Crew briefing={crew} onClose={() => move('atlas')} />}
    {page === 'atlas' && <>
      <div className="voyage-map">
        <div className="voyage-map-caption">
          <p>Choose a district to explore.</p><strong>{save.restored.length} / 14 districts restored</strong>
        </div>
        <div className="voyage-markers" aria-label="World map">
          {regions.map(region => {
            const id = region.id as RegionId;
            const landmark = landmarks[id];
            const restored = save.restored.includes(id);
            return <button key={id} style={{ left: landmark.location[0] + '%', top: landmark.location[1] + '%' }}
              aria-label={region.name + (restored ? ', restored' : '')} aria-pressed={selected === id}
              data-restored={restored} onClick={() => choose(id, true)}>
              <span className="map-pin">{restored ? '✓' : '◆'}</span><span className="map-label">{landmark.place}</span>
            </button>;
          })}
        </div>
      </div>
      <section className="voyage-card map-brief" ref={card} tabIndex={-1} aria-labelledby="destination-heading">
        <header>
          <div><p className="voyage-kicker">{pending ? 'Shared scenario · ' + pending.seed : landmarks[selected].place}</p><h2 id="destination-heading">
            {pending?.summit ? 'The Second Bell' : name(selected)}</h2></div>
          {save.active && !completed && <button className="voyage-secondary" onClick={() => move('dungeon')}>Resume {landmarks[save.active.region].place}</button>}
        </header>
        <p>{landmarks[selected].forecast}</p>
        <div className="voyage-actions">
          {!pending && <label>Equip<select value={gear} onChange={event => {
            const item = event.target.value as Gear;
            if (unlocked(save, wisp, item)) { setGear(item); setSave(previous => ({ ...previous, gear: item })); }
          }}>
            {(Object.keys(tools) as Gear[]).map(id => <option key={id} value={id} disabled={!unlocked(save, wisp, id)}>
              {tools[id].name}{unlocked(save, wisp, id) ? '' : ' · Locked'}
            </option>)}
          </select></label>}
          <button className="voyage-primary" onClick={() => enter(startExpedition(selected, pending?.seed ?? freshSeed(), pending?.gear ??
            (unlocked(save, wisp, gear) ? gear : 'compass'), pending?.summit))}>
            {pending ? 'Enter the shared scenario' : 'Lead the expedition'} <Icon name="arrow" />
          </button>
        </div>
        <p className="voyage-hint">{pending ? tools[pending.gear].name + ' is part of this shared scenario.' : tools[gear].story}</p>
        <details className="voyage-share">
          <summary>All destinations</summary>
          <div className="voyage-actions">{regions.map(region => <button className="voyage-secondary" key={region.id}
            onClick={() => choose(region.id as RegionId)}>{region.name}</button>)}</div>
        </details>
      </section>
      {save.restored.length === 14 && <section className="voyage-card daily-expedition">
        <header><div><p className="voyage-kicker">Fourteen seals gathered</p><h2>{save.summit ? 'The Second Bell is restored' : 'The Second Bell'}</h2></div>
          <button className="voyage-primary" onClick={() => enter(startExpedition('12', freshSeed(),
            unlocked(save, wisp, gear) ? gear : 'compass', true))}>
            {save.summit ? 'Replay the final expedition' : 'Enter the final expedition'} <Icon name="arrow" />
          </button></header>
        <p>Carry one kit through vectors, masked attention, grounded retrieval, a risky ferry dispatch and a model deployment under a memory limit.</p>
      </section>}
      <section className="voyage-card daily-expedition">
        <header><div><p className="voyage-kicker">Sage’s daily expedition</p><h2>{name(daily.region)}</h2></div>
          <button className="voyage-secondary" onClick={() => enter(startExpedition(daily.region, daily.seed))}>Play today’s scenario</button></header>
        <p>The scouting board changes at midnight UTC. Today’s seed and Copper Compass give every party the same starting conditions.</p>
      </section>
    </>}
  </main>;
}
