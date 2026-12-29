import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Quest } from './quests';
import { Dialogue, coded } from './Dialogue';
import { Icon } from './Scene';
import { Gems } from './Ward';
import { Boxes, WalkScene } from './Walk';

type Sound = (sound: 'cast' | 'find' | 'miss') => void;
type Stage = { speech?: string; mood?: string; part?: number };
type Try = { play: Sound; show: (stage: Stage) => void; reach: (goal: number) => void };

/** Each lesson's idea, done by hand. There is no code to write and no way to lose. */
const goals: Record<Quest['id'], string[]> = {
  demon: ['Make the wand say two different things'],
  echo: ['Say two different words with `print(rune)`', 'Cast `print("rune")` and hear the difference'],
  swarm: ['Give every imp a spark yourself', 'Run the loop with another number'],
  floor: ['Cross all five steps'],
  ward: ['Get all four stones right'],
  duel: [],
};

const wait = (time: number) => new Promise(resolve => window.setTimeout(resolve,
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : time));

const weather: Record<string, string> = { rain: 'mood-rain', snow: 'mood-snow', fire: 'mood-fire' };

function TryWords({ play, show, reach }: Try) {
  const [text, setText] = useState('');
  const said = useRef(new Set<string>());
  const [last, setLast] = useState<string>();
  function say(words: string) {
    setText(words);
    setLast(words);
    play('cast');
    show({ speech: words, mood: weather[words.trim().toLowerCase()] });
    if (words) said.current.add(words);
    if (said.current.size > 1) reach(0);
  }
  return <>
    <p role="status">{last === undefined ? 'Put any words between the quotes, then cast. You can write your own.'
      : !last ? 'Empty quotes, so the wand said nothing at all. Give it some words.'
      : said.current.size < 2 ? <>The wand said it letter for letter. Now try something else.</>
      : <>Only the words changed. <code>print</code>, the brackets and the quotes stayed the same.</>}</p>
    <form className="try-line" onSubmit={e => { e.preventDefault(); say(text); }}>
      <label className="code-slot"><span>print("</span><input value={text} maxLength={18} aria-label="Words to say" size={Math.max(6, text.length + 1)}
        spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" onChange={e => setText(e.target.value.replace(/["\\]/g, ''))} /><span>")</span></label>
      <button className="cast-btn" type="submit"><Icon name="wand" />Cast</button>
    </form>
    <div className="tiles">{['rain', 'snow', 'fire', 'Hello, Sage!'].map(word =>
      <button key={word} className="hand-tile" onClick={() => say(word)}>{word}</button>)}</div>
  </>;
}

function TryBox({ play, show, reach }: Try) {
  const [rune, setRune] = useState('');
  const said = useRef(new Set<string>());
  const [note, setNote] = useState<ReactNode>('The box is empty. Pick a word to put inside, then cast a spell on it.');
  function open() {
    if (!rune) return setNote(<>There is nothing in the box yet. Put a word in first.</>);
    play('cast');
    show({ speech: rune });
    said.current.add(rune);
    if (said.current.size > 1) reach(0);
    setNote(said.current.size < 2 ? <>Python opened the box and said {rune}. Now put another word in, and cast the same spell.</>
      : <>The same spell, and a new word each time. That is why we use a box.</>);
  }
  return <>
    <p role="status">{note}</p>
    <div className="try-box">
      <Boxes boxes={{ rune }} />
      <div className="tiles" role="group" aria-label="Words for the box">{['frost', 'ember', 'mist', 'toad'].map(word =>
        <button key={word} className="hand-tile" aria-pressed={rune === word} onClick={() => {
          setRune(word);
          setNote(<>Now <code>rune = "{word}"</code>. {rune ? 'The old word is gone.' : 'The word is in the box.'}</>);
        }}>{word}</button>)}</div>
    </div>
    <div className="tiles">
      <button className="hand-tile spell" onClick={open}><Icon name="wand" />print(rune)</button>
      <button className="hand-tile spell" onClick={() => {
        play('cast');
        show({ speech: 'rune' });
        reach(1);
        setNote(<>With quotes, the wand says the word rune. It never looks in the box.</>);
      }}><Icon name="wand" />print("rune")</button>
    </div>
  </>;
}

function TryLoop({ play, show, reach }: Try) {
  const [count, setCount] = useState(4);
  const [trips, setTrips] = useState(0);
  const [byHand, setByHand] = useState(true);
  const [running, setRunning] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const done = trips === count;
  function trip(number: number) {
    setTrips(number);
    play('cast');
    show({ speech: 'spark' });
  }
  async function run() {
    if (running) return;
    setRunning(true);
    setTrips(0);
    for (let i = 1; i <= count; i++) {
      await wait(430);
      if (!alive.current) return;
      trip(i);
    }
    setRunning(false);
    if (count !== 4) reach(1);
  }
  return <>
    <p role="status">{byHand
      ? !trips ? <>You are the loop. Cast the line once for each imp, and watch the number <code>i</code>.</>
        : !done ? <>That was trip number {trips - 1}. On the next trip, <code>i</code> is {trips}.</>
        : <>Four trips: 0, 1, 2 and 3. Now let the loop do the work. Change the number and run it.</>
      : running ? 'Look at it go!'
      : done ? <>{count} {count === 1 ? 'trip' : 'trips'}, and you wrote the line only once.</> : 'Pick how many imps there are, then run the loop.'}</p>
    <div className="imp-row" role="img" aria-label={trips + ' of ' + count + ' imps have a spark'}>
      {Array.from({ length: count }, (_, i) => <span key={i} className={i < trips ? 'zapped' : ''}><i className="sprite imp-sprite" /><small>{i}</small></span>)}
    </div>
    <div className="try-loop">
      <pre className="mini-code"><span>for i in range({count}):</span><span className="here">    print("spark")</span></pre>
      {byHand && !done
        ? <button className="cast-btn" onClick={() => {
          trip(trips + 1);
          if (trips + 1 === count) reach(0);
        }}><Icon name="wand" />Cast for imp {trips}</button>
        : <>
          <div className="neuron-control"><span>Imps</span>
            {[-1, 1].map(change => {
              const off = running || count + change < 1 || count + change > 6;
              const button = <button key={change} aria-label={change < 0 ? 'One imp fewer' : 'One imp more'} aria-disabled={off}
                onClick={() => { if (!off) { setCount(count + change); setTrips(0); setByHand(false); } }}>{change < 0 ? '−' : '+'}</button>;
              return change < 0 ? [button, <b key="count">{count}</b>] : button;
            })}
          </div>
          <button className="cast-btn" aria-disabled={running} onClick={() => { setByHand(false); void run(); }}><Icon name="wand" />Run the loop</button>
        </>}
    </div>
  </>;
}

const steps = [8, 2, 5, 4, 6];
function TryIf({ play, show, reach }: Try) {
  const [at, setAt] = useState(0);
  const [slip, setSlip] = useState(false);
  const heat = steps[at];
  function choose(jump: boolean) {
    if (jump !== heat >= 5) {
      play('miss');
      show({ speech: jump ? 'jump' : 'Ouch!', part: at / steps.length });
      return setSlip(true);
    }
    play('cast');
    show({ speech: jump ? 'jump' : 'walk', part: (at + 1) / steps.length });
    setSlip(false);
    setAt(at + 1);
    if (at + 1 === steps.length) reach(0);
  }
  if (at === steps.length) return <p role="status">All five steps crossed! You asked the same question every time: is the heat 5 or more? That is all an <code>if</code> does.</p>;
  return <>
    <p role="status">{slip
      ? heat >= 5 ? <>That one burns! Ask again: is {heat} the same as 5, or more?</> : <>No need to jump. {heat} is less than 5, so this step is cold. Try again.</>
      : at === 0 ? <>You are the <code>if</code>. A step burns when its heat is <strong>5 or more</strong>. Jump over the hot ones, and walk on the others.</>
      : <>Good. Here comes the next step.</>}</p>
    <div className="step-row">{steps.map((value, i) =>
      <span key={i} className={i < at ? 'past ' + (value >= 5 ? 'hot' : 'cold') : i === at ? 'now' : ''}>{i > at ? '?' : value}</span>)}</div>
    <div className="try-if">
      <strong>heat = {heat}</strong>
      <button className="cast-btn" onClick={() => choose(true)}>Jump</button>
      <button className="cast-btn" onClick={() => choose(false)}>Walk</button>
    </div>
  </>;
}

const stones = [[0, 0], [0, 1], [1, 0], [1, 1]];
function TryNeurons({ play, reach }: Try) {
  const [least, setLeast] = useState(2);
  const [most, setMost] = useState(2);
  const calls = stones.map(([left, right]) => {
    const lit = left + right;
    return { a: lit >= least, b: lit <= most, trap: lit === 1 };
  });
  const right = calls.filter(({ a, b, trap }) => (a && b) === trap).length;
  function turn(set: (value: number) => void, value: number, other: number, isLeast: boolean) {
    set(value);
    const [l, m] = isLeast ? [value, other] : [other, value];
    const all = stones.every(([x, y]) => (x + y >= l && x + y <= m) === (x + y === 1));
    play(all ? 'find' : 'cast');
    if (all) reach(0);
  }
  const dial = (name: string, words: string, value: number, change: (next: number) => void) =>
    <div className="neuron-dial"><span className="dial-name"><b>{name}</b> {words}</span>
      <div className="tiles" role="group" aria-label={'Neuron ' + name + ': ' + words}>{[0, 1, 2].map(n =>
        <button key={n} className="hand-tile" aria-pressed={value === n} onClick={() => change(n)}>{n}</button>)}</div>
      <span>lit {value === 1 ? 'gem' : 'gems'}</span></div>;
  return <>
    <p role="status">{right === 4
      ? <><strong>4 of 4!</strong> You just did by hand what training does by itself. It tries, sees the mistakes, and shifts the neurons.</>
      : <>Set the two neurons. The ward says trap only when both are on. Right now it gets <strong>{right} of 4</strong> stones right.</>}</p>
    <div className="samples hand-stones">{stones.map((gems, i) => {
      const { a, b, trap } = calls[i];
      const ok = (a && b) === trap;
      return <div key={i} className={ok ? '' : 'mistake'}><Gems values={gems} />
        <span className="lamps"><i className={'neuron' + (a ? ' on' : '')} />A<i className={'neuron' + (b ? ' on' : '')} />B</span>
        <span>{a && b ? 'Trap' : 'Safe'} {ok ? '✓' : '✗'}</span></div>;
    })}</div>
    {dial('A', 'is on for at least', least, value => turn(setLeast, value, most, true))}
    {dial('B', 'is on for at most', most, value => turn(setMost, value, least, false))}
  </>;
}

const tries: Record<Quest['id'], ((props: Try) => JSX.Element) | undefined> = {
  demon: TryWords, echo: TryBox, swarm: TryLoop, floor: TryIf, ward: TryNeurons, duel: undefined,
};

export function HandsOn({ quest, wisp, play, onDone }: { quest: Quest; wisp: boolean; play: Sound; onDone: () => void }) {
  const [stage, setStage] = useState<Stage>({});
  const [reached, setReached] = useState<number[]>([]);
  const Try = tries[quest.id]!;
  const list = goals[quest.id];
  const ready = reached.length === list.length;
  const lead = useRef<HTMLHeadingElement>(null);
  useEffect(() => lead.current?.focus({ preventScroll: true }), []);
  return <>
    <WalkScene part={stage.part ?? 1} still wisp={wisp} speech={stage.speech} mood={stage.mood} />
    <Dialogue heading={lead}>
      <Try play={play} show={setStage} reach={goal => setReached(now => now.includes(goal) ? now : [...now, goal])} />
      <div className="try-end">
        <ul className="goals">{list.map((goal, i) => <li key={goal} className={reached.includes(i) ? 'done' : ''}>
          <span aria-hidden="true">{reached.includes(i) ? '✓' : '○'}</span><span>{coded(goal)}{reached.includes(i) && <span className="visually-hidden"> Done.</span>}</span></li>)}</ul>
        {ready && <button className="cast-btn" onClick={onDone}>I’m ready <Icon name="arrow" /></button>}
      </div>
    </Dialogue>
  </>;
}
