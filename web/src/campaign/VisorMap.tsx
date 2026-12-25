import type { WorkshopCheck } from '../rpg/magic';
import type { Fixture } from '../workshop/exercises';

const SIZE = 20;
/** The center of every cell on the brightness map, one row at a time from the dark edge up. */
export const visorSamples = Array.from({ length: SIZE * SIZE }, (_, i) =>
  [(i % SIZE + 0.5) / SIZE, (Math.floor(i / SIZE) + 0.5) / SIZE]);

const says = (check?: WorkshopCheck) => check?.actual === 'True' ? 'Trap' : check?.actual === 'False' ? 'Safe' : 'No answer';

export function explainStone([[left, right], trap]: Fixture, check: WorkshopCheck) {
  const gems = [Number(left), Number(right)];
  const faint = gems.some(gem => gem > 0 && gem < 1) ? ' A gem counts as lit above 0.5.' : '';
  const rule = trap ? 'Exactly one gem is lit, so this stone is a trap.'
    : gems[0] > 0.5 ? 'Both gems are lit, so this stone is safe.' : 'Both gems are dark, so this stone is safe.';
  if (check.actual === 'None') return 'Your spell sent nothing back. End it with return and an answer.';
  if (says(check) === 'No answer') return 'Your spell sent back ' + check.actual + '. The visor only understands True or False.';
  return rule + faint + ' Your visor says ' + says(check).toLowerCase() + '.';
}

export function VisorMap({ cases, checks, painted, selected, select }: {
  cases: Fixture[]; checks?: WorkshopCheck[]; painted?: WorkshopCheck[]; selected?: number; select?: (index: number) => void;
}) {
  const traps = painted?.map((cell, i) => cell.actual === 'True'
    ? 'M' + i % SIZE + ' ' + (SIZE - 1 - Math.floor(i / SIZE)) + 'h1v1h-1z' : '').join('');
  const right = checks?.filter(check => check.ok).length;
  return <div className="visor">
    <figure className="visor-map">
      <svg viewBox="-2 -2 24 24" role="img" aria-label={checks
        ? 'Map of gem brightness. Your visor reads ' + right + ' of ' + cases.length + ' stones correctly.'
          + (painted ? ' It calls ' + Math.round(100 * painted.filter(cell => cell.actual === 'True').length / painted.length) + '% of the map a trap.' : '')
        : 'Map of gem brightness, waiting for your visor to color it.'}>
        <rect className={painted ? 'visor-safe' : 'visor-blank'} width={SIZE} height={SIZE} />
        {traps && <path className="visor-trap" d={traps} shapeRendering="crispEdges" />}
        {cases.map(([[left, right], trap], i) => {
          const missed = checks && !checks[i].ok;
          return <g key={i} transform={'translate(' + Number(left) * SIZE + ' ' + (1 - Number(right)) * SIZE + ')'}
            className={'visor-stone' + (missed ? ' missed' : '')}>
            {selected === i && <circle className="visor-focus" r="1.75" />}
            {trap ? <path d="M0-1.05 1.05.85h-2.1z" /> : <circle r=".85" />}
          </g>;
        })}
      </svg>
      <figcaption><span>Left gem →</span><span>Right gem ↑</span></figcaption>
    </figure>
    <div className="visor-side">
      {select && <div className="wagon-cards visor-stones" aria-label="Stones">{cases.map(([[left, right], trap], i) => {
        const check = checks?.[i];
        const verdict = !check || check.ok ? trap ? 'Trap' : 'Safe'
          : says(check) === 'Trap' ? 'False alarm' : says(check) === 'Safe' ? 'Missed trap' : 'No answer';
        return <button type="button" key={i} aria-pressed={selected === i} className={check && !check.ok ? 'disputed' : ''}
          onClick={() => select(i)}>
          <span className="gems" aria-hidden="true">{[left, right].map((gem, side) =>
            <i key={side} style={{ background: 'rgb(255 220 112 / ' + Number(gem) * 100 + '%)' }} />)}</span>
          <small>{String(left)} and {String(right)}</small>
          <span>{verdict}{check?.ok && <span aria-hidden="true"> ✓</span>}</span>
        </button>;
      })}</div>}
      <p className="visor-key"><span aria-hidden="true">▲</span> trap <span aria-hidden="true">●</span> safe
        {painted && <> <i aria-hidden="true" /> where your visor says trap</>}</p>
    </div>
  </div>;
}
