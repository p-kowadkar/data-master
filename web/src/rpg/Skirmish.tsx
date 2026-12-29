import { useEffect, useRef, useState } from 'react';
import type { Quest } from './quests';
import { quests } from './quests';
import { Dialogue, coded } from './Dialogue';
import { Icon } from './Scene';
import { Gems } from './Ward';
import data from './strikes.json';

type Kind = 'predict' | 'spot' | 'fill';
/** One question. The first option is the right one, and the screen shuffles them. */
export type Strike = {
  id: string; lesson: Quest['id']; kind: Kind; ask: string; because: string;
  code?: string; options?: string[]; why?: string[];
  stones?: [number, number, string][]; line?: number;
  cases?: [Record<string, string | number>, string][];
};
const strikes = data as unknown as Strike[];
const HEARTS = 3;

function shuffle<T>(items: T[]) {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/** Who asks what. A lesson sends one enemy of each kind. The boss asks once about every lesson, in a new order. */
function lineUp(quest: Quest): { lesson: Quest['id']; kind?: Kind }[] {
  if (quest.id !== 'duel') return (['predict', 'spot', 'fill'] as const).map(kind => ({ lesson: quest.id, kind }));
  return shuffle(quests.filter(other => other.id !== 'duel').map(other => ({ lesson: other.id })));
}

/** A question for this enemy, new to the player if one is left. */
function draw(foe: { lesson: Quest['id']; kind?: Kind }, asked: Set<string>, not?: string) {
  const all = shuffle(strikes.filter(s => s.lesson === foe.lesson && (!foe.kind || s.kind === foe.kind) && s.id !== not));
  const pick = all.find(s => !asked.has(s.id)) ?? all[0];
  asked.add(pick.id);
  return pick;
}

function Lines({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => <span key={i}>{line}</span>)}</>;
}

function Question({ strike, picked, pick }: { strike: Strike; picked?: number; pick: (choice: number) => void }) {
  // A new question brings a new order. The same one keeps its order while the answer is on show.
  const [order] = useState(() => shuffle((strike.options ?? []).map((_, i) => i)));
  const right = strike.kind === 'spot' ? strike.line! : 0;
  const mark = (choice: number) => picked === undefined ? '' : choice === right ? ' right' : choice === picked ? ' wrong' : ' rest';
  const choose = (choice: number) => { if (picked === undefined) pick(choice); };
  const given = strike.cases?.[0][0] ?? {};
  const boxes = Object.entries(given);
  if (strike.stones) return <div className="bridge strike-stones">{strike.stones.map(([left, rightGem, call], i) =>
    <button key={i} className={'stone' + mark(i)} aria-disabled={picked !== undefined} onClick={() => choose(i)}>
      <Gems values={[left, rightGem]} />{call}</button>)}</div>;
  if (strike.kind === 'spot') return <div className="strike-code">
    {boxes.length > 0 && <p className="strike-given">{boxes.map(([name, value]) => name + ' = ' + JSON.stringify(value)).join('  ')}</p>}
    {strike.code!.split('\n').map((line, i) =>
      <button key={i} className={'code-line' + mark(i)} aria-disabled={picked !== undefined} onClick={() => choose(i)}>
        <small aria-label={'Line ' + (i + 1)}>{i + 1}</small><code>{line}</code></button>)}
  </div>;
  return <>
    <pre className="strike-code">{boxes.length > 0 && <span className="strike-given">{boxes.map(([name, value]) => name + ' = ' + JSON.stringify(value)).join('  ')}</span>}
      {strike.code!.split('\n').map((line, i) => <span key={i}>{line.includes('___')
        ? <>{line.split('___')[0]}<b className="gap">{picked === undefined ? '?' : strike.options![0]}</b>{line.split('___')[1]}</> : line}</span>)}</pre>
    <div className="strike-options">{order.map(choice =>
      <button key={choice} className={'hand-tile' + mark(choice)} aria-disabled={picked !== undefined} onClick={() => choose(choice)}>
        <Lines text={strike.options![choice]} /></button>)}</div>
  </>;
}

const orders: Record<Kind, string> = { predict: 'Predict', spot: 'Spot the broken part', fill: 'Fill the gap' };

export function Skirmish({ quest, wisp, play, onDone, onRelearn }: {
  quest: Quest; wisp: boolean; play: (sound: 'cast' | 'miss' | 'find' | 'clear') => void;
  onDone: () => void; onRelearn?: () => void;
}) {
  const boss = quest.id === 'duel';
  const [foes, setFoes] = useState(() => lineUp(quest));
  const [at, setAt] = useState(0);
  const asked = useRef(new Set<string>());
  const [strike, setStrike] = useState<Strike>(() => draw(foes[0], asked.current));
  const [picked, setPicked] = useState<number>();
  const [hearts, setHearts] = useState(HEARTS);
  const [turn, setTurn] = useState(0);
  const right = strike.kind === 'spot' ? strike.line! : 0;
  const won = picked === right;
  const down = hearts === 0;
  const beaten = at + (won ? 1 : 0);
  const verdict = useRef<HTMLDivElement>(null);
  const lead = useRef<HTMLHeadingElement>(null);
  // The keyboard goes to the verdict once a strike lands, and back to the question when a new one comes.
  useEffect(() => { (picked === undefined ? lead : verdict).current?.focus({ preventScroll: true }); }, [picked, turn]);

  function pick(choice: number) {
    setPicked(choice);
    if (choice === right) play('cast');
    else {
      play('miss');
      setHearts(hearts - 1);
    }
  }
  function ask(next: Strike) {
    setStrike(next);
    setPicked(undefined);
    setTurn(turn + 1);
  }
  function goOn() {
    if (down) {
      setHearts(HEARTS);
      if (!boss) return ask(draw(foes[at], asked.current, strike.id));
      // The boss starts over, and asks in another order.
      const again = lineUp(quest);
      setFoes(again);
      setAt(0);
      return ask(draw(again[0], asked.current, strike.id));
    }
    if (!won) return ask(draw(foes[at], asked.current, strike.id));
    if (at + 1 === foes.length) return onDone();
    setAt(at + 1);
    ask(draw(foes[at + 1], asked.current));
  }

  const wrongWay = strike.kind === 'spot'
    ? strike.stones ? 'That stone was called right. Look at its two gems.' : 'That line does its job.'
    : picked !== undefined && !won ? strike.why![picked - 1] : '';
  return <>
    <div className={'battlefield encounter-' + (boss ? 'duel' : 'skirmish') + (picked === undefined ? '' : won ? ' struck' : ' hurt')}>
      <div aria-hidden="true" className="embers">
        {Array.from({ length: 18 }, (_, i) => <i key={i} style={{
          left: (i * 29 % 99) + '%', bottom: (i * 31 % 56) + '%',
          animationDelay: -(i % 9) + 's', animationDuration: (4 + i % 5) + 's',
        }} />)}
      </div>
      <div className="stage-actors" aria-hidden="true">
        <div className="actor player" key={'hero' + turn}>
          <div className="sprite hero-sprite" />
          {wisp && <i className="wisp" />}
        </div>
        <div className="actor opponent">
          {boss ? <>
            <div className="foe-tag">{quest.foe}<span style={{ transform: `scaleX(${1 - beaten / (foes.length + 1)})` }} /></div>
            <div className="sprite boss-sprite" />
          </> : <>
            <div className="foe-tag">{foes.length - beaten} {foes.length - beaten === 1 ? 'imp' : 'imps'} left</div>
            <div className="pack">{foes.map((_, i) =>
              <div key={i} className={'sprite imp-sprite' + (i < beaten ? ' gone' : i === at ? ' front' : '')} />)}</div>
          </>}
        </div>
        {picked !== undefined && won && <div key={turn} className="cast-effect hit"><i /></div>}
      </div>
    </div>
    <Dialogue heading={lead} speaker={boss ? 'Traptrix' : 'Sage'} hint={<>
      <span className="hearts" aria-hidden="true">{Array.from({ length: HEARTS }, (_, i) => <i key={i} className={i < hearts ? 'full' : ''}>♥</i>)}</span>
      {onRelearn && <button className="hint-btn" onClick={onRelearn}><Icon name="book" />Lesson</button>}
    </>}>
      <p className="visually-hidden" role="status">{hearts} of {HEARTS} hearts. {beaten} of {foes.length} {boss ? 'questions answered' : 'imps beaten'}.</p>
      <p className="strike-ask"><strong>{orders[strike.kind]}.</strong> {coded(strike.ask)}</p>
      <Question key={strike.id + turn} strike={strike} picked={picked} pick={pick} />
      {picked !== undefined && <div className={'strike-verdict ' + (won ? 'good' : 'bad')} ref={verdict} tabIndex={-1}>
        <p>{won ? <><strong>Hit!</strong> {coded(strike.because)}</>
          : <><strong>That one hurt.</strong> {coded(wrongWay)} {strike.kind === 'spot' && coded(strike.because)}</>}</p>
        {down && <p>{boss
          ? 'Traptrix throws you off the bridge! Get up. He will ask in a new order, and he will not wait for you.'
          : <>You are out of hearts, but I’ve got you. Remember: {coded(quest.insight)}</>}</p>}
        <button className="cast-btn" onClick={goOn}>{down ? (boss ? 'Climb back up' : 'Get back up')
          : !won ? 'Face it again' : at + 1 < foes.length ? (boss ? 'Next question' : 'Next imp') : boss ? 'Finish him' : 'Look behind them'} <Icon name="arrow" /></button>
      </div>}
    </Dialogue>
  </>;
}
