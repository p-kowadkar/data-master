import type { WorkshopCheck } from '../../../rpg/magic';
import { CaseCards, strange } from '../../replay';
import type { Replay, ReplayProps } from '../../replay';

const SIZE = 20;
const says = (check?: WorkshopCheck) => check?.actual === 'True' ? 'Trap' : check?.actual === 'False' ? 'Safe' : 'No answer';

function VisorMap(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const region = (answer: string) => painted?.map((cell, i) => cell.actual === answer
    ? 'M' + i % SIZE + ' ' + (SIZE - 1 - Math.floor(i / SIZE)) + 'h1v1h-1z' : '').join('');
  const right = checks?.filter(check => check.ok).length;
  return <div className="replay visor">
    <figure>
      <svg viewBox="-2 -2 24 24" role="img" aria-label={checks
        ? 'Map of gem brightness. Your visor reads ' + right + ' of ' + cases.length + ' stones correctly.'
          + (painted ? ' It calls ' + Math.round(100 * painted.filter(cell => cell.actual === 'True').length / painted.length) + '% of the map a trap.' : '')
        : 'Map of gem brightness, waiting for your visor to color it.'}>
        <rect className="visor-blank" width={SIZE} height={SIZE} />
        <path className="visor-safe" d={region('False')} shapeRendering="crispEdges" />
        <path className="visor-trap" d={region('True')} shapeRendering="crispEdges" />
        {cases.map(([[left, right], trap], i) => {
          const missed = checks && !checks[i].ok;
          return <g key={i} transform={'translate(' + Number(left) * SIZE + ' ' + (1 - Number(right)) * SIZE + ')'}
            className={'visor-stone' + (missed ? ' missed' : '')}>
            {select && selected === i && <circle className="visor-focus" r="1.75" />}
            {trap ? <path d="M0-1.05 1.05.85h-2.1z" /> : <circle r=".85" />}
          </g>;
        })}
      </svg>
      <figcaption><span>Left gem →</span><span>Right gem ↑</span></figcaption>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Stones" detail={([gems]) => <>
        <span className="gems" aria-hidden="true">{gems.map((gem, side) =>
          <i key={side} style={{ background: 'rgb(255 220 112 / ' + Number(gem) * 100 + '%)' }} />)}</span>
        <small>{gems.join(' and ')}</small>
      </>} verdict={([, trap], check) => !check || check.ok ? trap ? 'Trap' : 'Safe'
        : says(check) === 'Trap' ? 'False alarm' : says(check) === 'Safe' ? 'Missed trap' : 'No answer'} />
      <p className="replay-key"><span><b aria-hidden="true">▲</b> trap</span> <span><b aria-hidden="true">●</b> safe</span>
        {painted && <> <span><i className="key-trap" /> where your visor says trap</span></>}</p>
    </div>
  </div>;
}

export const visor: Replay = {
  score: 'stones read correctly.',
  // The center of every cell on the brightness map, one row at a time from the dark edge up.
  samples: () => Array.from({ length: SIZE * SIZE }, (_, i) => [(i % SIZE + 0.5) / SIZE, (Math.floor(i / SIZE) + 0.5) / SIZE]),
  explain(index, cases, checks) {
    const [inputs, trap] = cases[index];
    const check = checks[index];
    if (says(check) === 'No answer') return strange(check, 'The visor only understands True or False.');
    const gems = inputs.map(Number);
    const faint = gems.some(gem => gem > 0 && gem < 1) ? ' A gem counts as lit above 0.5.' : '';
    const rule = trap ? 'Exactly one gem is lit, so this stone is a trap.'
      : gems[0] > 0.5 ? 'Both gems are lit, so this stone is safe.' : 'Both gems are dark, so this stone is safe.';
    return rule + faint + ' Your visor says ' + says(check).toLowerCase() + '.';
  },
  View: VisorMap,
};
