import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Quest } from './quests';
import { Dialogue, coded } from './Dialogue';
import { Icon } from './Scene';
import { Gems } from './Ward';
import lectures from './lectures.json';

/** What Sage's slate shows: a spell, the line he points at, the boxes, and what the wand has said so far. */
type Slate = {
  code?: string; at?: number; boxes?: Record<string, string | number>; out?: string[];
  ward?: { gems: number[]; neurons?: number };
};
type Beat = Slate & { say: string };
export const beats = lectures as Record<Quest['id'], Beat[] | undefined>;

export function Boxes({ boxes }: { boxes: Record<string, string | number> }) {
  return <div className="boxes">{Object.entries(boxes).map(([name, value]) =>
    <span className="name-box" key={name}><b key={value}>{value === '' ? '\u00a0' : value}</b><small>{name}</small></span>)}</div>;
}

function SlateBoard({ code, at, boxes, out, ward }: Slate) {
  if (!code && !ward) return null;
  const lit = ward ? ward.gems[0] + ward.gems[1] : 0;
  const neurons = [lit >= 1, lit <= 1].slice(0, ward?.neurons ?? 0);
  return <div className="slate">
    {code && <pre>{code.split('\n').map((line, i) => <span key={i} className={i + 1 === at ? 'here' : ''}>{line}</span>)}</pre>}
    {ward && <div className="slate-ward">
      <span><Gems values={ward.gems} /><small>Stone</small></span>
      {neurons.map((on, i) => <span key={i}><i className={'neuron' + (on ? ' on' : '')} /><small>{'AB'[i]} {on ? 'on' : 'off'}</small></span>)}
      <strong>{(ward.neurons === undefined ? lit === 1 : neurons.length === 2 && neurons.every(Boolean)) ? 'Trap' : ward.neurons === 1 ? '…' : 'Safe'}</strong>
    </div>}
    {boxes && <Boxes boxes={boxes} />}
    {out && <p className="wand-says"><small>The wand says</small>{out.map((line, i) => <span key={i}>{line}</span>)}</p>}
  </div>;
}

/** The road between fights. The hero and Sage walk, and the village slides past behind them. */
export function WalkScene({ part, wisp, speech, mood = '', still, children }: {
  part: number; wisp: boolean; speech?: string; mood?: string; still?: boolean; children?: ReactNode;
}) {
  return <div className={'battlefield walk ' + (still ? 'still ' : '') + mood} style={{ '--part': part } as React.CSSProperties}>
    <div aria-hidden="true" className="embers">
      {Array.from({ length: 18 }, (_, i) => <i key={i} style={{
        left: (i * 29 % 99) + '%', bottom: (i * 31 % 56) + '%',
        animationDelay: -(i % 9) + 's', animationDuration: (4 + i % 5) + 's',
      }} />)}
    </div>
    <div className="stage-actors" aria-hidden="true">
      <div className="actor player">
        {speech !== undefined ? <span className="spoken" key={speech}>{speech || '…'}</span> : <span className="you-marker">You</span>}
        <div className="sprite hero-sprite" key={part} />
        {wisp && <i className="wisp" />}
      </div>
      <div className="actor guide"><div className="sprite sage-sprite" /></div>
    </div>
    {children}
  </div>;
}

export function Lecture({ quest, wisp, play, onDone }: {
  quest: Quest; wisp: boolean; play: (sound: 'cast') => void; onDone: () => void;
}) {
  const [at, setAt] = useState(0);
  const lines = beats[quest.id]!;
  const beat = lines[at];
  const last = at === lines.length - 1;
  const next = useRef<HTMLButtonElement>(null);
  // Walking on is the only thing to do here, so Enter keeps the walk going.
  useEffect(() => next.current?.focus({ preventScroll: true }), []);
  return <>
    <WalkScene part={at / (lines.length - 1)} wisp={wisp}><SlateBoard {...beat} /></WalkScene>
    <Dialogue hint={<span className="walk-count" aria-label={'Part ' + (at + 1) + ' of ' + lines.length}>{at + 1} / {lines.length}</span>}>
      <p className="lecture" role="status">{coded(beat.say)}</p>
      <div className="walk-nav">
        <button className="text-btn" aria-disabled={at === 0} onClick={() => { if (at) setAt(at - 1); }}>Back</button>
        <button className="cast-btn" ref={next} onClick={() => {
          if (last) return onDone();
          if (lines[at + 1].out && lines[at + 1].out !== beat.out) play('cast');
          setAt(at + 1);
        }}>{last ? 'Try it by hand' : 'Walk on'} <Icon name="arrow" /></button>
      </div>
    </Dialogue>
  </>;
}
