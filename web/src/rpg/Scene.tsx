import type { Quest } from './quests';
import type { Reading } from './magic';

const paths = {
  book: 'M12 6C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2v15',
  sound: 'M11 4 5 9H2v6h3l6 5V4ZM15 8q4 4 0 8M18 5q7 7 0 14',
  mute: 'M11 4 5 9H2v6h3l6 5V4ZM16 9l6 6m0-6-6 6',
  wand: 'm3 21 12-12m-3 3 2 2M5 3v6M2 6h6m10 8v6m-3-3h6M18 2l1.3 2.7L22 6l-2.7 1.3L18 10l-1.3-2.7L14 6l2.7-1.3Z',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  hint: 'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9H9Zm1 3h4m-2-4v-6l2-2m-2 2-2-2',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  close: 'm5 5 14 14M5 19 19 5',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  check: 'M4 13l5 5L21 6',
  lock: 'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function Scene({ quest, won, wisp, effect, onMoon, step = 0, reading }: {
  quest?: Quest; won: boolean; wisp: boolean; effect: string; onMoon?: () => void; step?: number; reading?: Reading;
}) {
  const id = quest?.id;
  const count = Number(reading?.values.count ?? 3);
  const rune = reading?.values.rune ?? 'frost';
  const heat = Number(reading?.values.heat ?? 7);
  const output = reading?.spoken;
  const words = output && output.split('\n');
  const speech = words && words.length > 1 && words.every(w => w === 'spark') ? words.length + ' sparks' : output;
  // Past the traps, but Traptrix still stands, so it is no victory yet.
  const crossed = won && id === 'ward';
  return <div className={'battlefield encounter-' + (id ?? 'home') + (won ? ' is-won' : '')}>
    {onMoon && <button className="secret-moon" onClick={onMoon} aria-label="Inspect the moon">✦</button>}
    <div aria-hidden="true" className="embers">
      {Array.from({ length: 18 }, (_, i) => <i key={i} style={{
        left: (i * 29 % 99) + '%', bottom: (i * 31 % 56) + '%',
        animationDelay: -(i % 9) + 's', animationDuration: (4 + i % 5) + 's',
      }} />)}
    </div>
    <div className={'stage-actors crossing-' + step} aria-hidden="true">
      <div className="actor player">
        {speech && !won ? <span className="spoken" key={speech}>{speech}</span> : <span className="you-marker">You{crossed && ' crossed!'}</span>}
        <div className="sprite hero-sprite" />
        {wisp && <i className="wisp" />}
      </div>
      {quest && <div className="actor opponent">
        <div className="foe-tag">{quest.foe}{id === 'echo' && ' · ' + rune}<span /></div>
        {id === 'floor' ? <div className={'fire-ward' + (heat < 5 ? ' cooled' : '')}>Heat {heat}</div>
          : id === 'swarm' ? <div className="swarm">{Array.from({ length: count }, (_, i) =>
            <div key={i} className="sprite imp-sprite" />)}</div>
          : <div className={'sprite ' + (id === 'ward' || id === 'duel' ? 'boss-sprite' : 'imp-sprite rune-' + rune)} />}
      </div>}
      {effect && <div key={effect} className={won ? 'cast-effect hit' : 'cast-effect miss'}><i /></div>}
      {won && !crossed && <span className="reward">Victory!</span>}
    </div>
  </div>;
}
