import { say, show, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import { Stage, close, listed, row } from './Stage';

type Case = [[number[], number[]], number[]];
const read = (fixture: unknown) => fixture as Case;

const total = (shares: number[]) => shares.reduce((sum, share) => sum + share, 0);
const picked = (shares: number[]) => shares.flatMap((share, i) => share > 0 ? [i] : []);
const and = (items: (number | string)[]) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
const height = (share: number) => Math.max(0, Math.min(1, share)) * 100 + '%';
/** A share that still fits on a narrow bench. */
const short = (share: number) => Math.abs(share) >= 1000 ? 'huge' : say(share);
const who = (masters: number[]) => (masters.length > 1 ? 'masters ' : 'master ') + and(masters);
/** Every share is the right one cut to a few decimals. */
const onlyRounded = (got: number[], wanted: number[]) => got.every((share, i) =>
  [2, 3, 4, 5, 6].some(places => close(share, +wanted[i].toFixed(places))));

function Guild(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[gates, room], wanted] = read(cases[selected]);
  const check = checks?.[selected];
  const got = listed(check, gates.length);
  // Anything past a whole order shrinks the bar, so the mark for one order moves left.
  const handed = got ? total(got.map(share => Math.max(0, share))) : 0;
  const scale = Math.max(1, handed);
  return <Stage {...props} label="Orders"
    detail={fixture => <>gate {read(fixture)[0][0].map(short).join(' ')}<br />room {read(fixture)[0][1].join(' ')}</>}
    verdict={(fixture, result) => {
      const goal = picked(read(fixture)[1]);
      if (!result) return 'To ' + (goal.length ? goal.map(i => '#' + i).join(' and ') : 'nobody');
      if (result.ok) return 'Split right';
      return listed(result, read(fixture)[0][0].length) ? 'Wrong split' : 'No split';
    }}
    keys="A tall column is a big share of the order. The pale mark is the share each master should get.">
    <div role="img" aria-label={'Masters numbered from 0. Gate shares ' + row(gates) + ', free benches ' + row(room)
      + '. They should get ' + row(wanted) + '. ' + (got ? 'Your spell gives ' + row(got) + '.'
        : check ? 'Your spell sent no usable shares.' : 'Cast to split the order.')}>
      <div className="r8b-masters" style={{ gridTemplateColumns: 'repeat(' + gates.length + ', minmax(0, 1fr))' }}>
        {gates.map((gate, i) => {
          const mine = got?.[i];
          const fine = mine !== undefined && close(mine, wanted[i]);
          return <div className={'r8b-master' + (room[i] > 0 ? '' : ' full')} key={i}>
            <span className="r8b-id">#{i}</span>
            <small>gate<br />{short(gate)}</small>
            <span className={'r8b-column ' + (fine ? 'tone-good' : 'tone-bad')}>
              {mine !== undefined && <i style={{ height: height(mine) }} />}
              <b style={{ bottom: height(wanted[i]) }} />
            </span>
            <span className="r8b-share">{mine === undefined ? '?' : short(mine)}</span>
            <small>{room[i] > 0 ? room[i] + ' free' : 'full'}</small>
          </div>;
        })}
      </div>
      <div className="r8b-order">
        {got?.map((share, i) => share > 0 && <i key={i} className={close(share, wanted[i]) ? 'tone-good' : 'tone-bad'}
          style={{ width: share / scale * 100 + '%' }}>#{i}</i>)}
        {scale > 1 && <b style={{ left: 100 / scale + '%' }} />}
      </div>
      <p className="kit-note">{!got ? 'The order, not yet handed out' : handed >= 1000 ? 'Handed out: far more than 1 order'
        : 'Handed out: ' + show(Math.round(handed * 1000) / 1000, 12) + ' of 1 order'}</p>
    </div>
  </Stage>;
}

/** What is wrong with a list of shares, finishing the sentence "Your spell …". */
function fault(got: number[], wanted: number[], full: number[]) {
  if (got.some(share => share < 0)) return 'gives a master a negative share.';
  const barred = full.filter(i => !close(got[i], 0));
  if (barred.length) return 'gives work to ' + who(barred) + ', with no free bench.';
  if (onlyRounded(got, wanted)) return 'sends rounded shares. Return each one in full, without round.';
  const sum = total(got);
  if (!picked(wanted).length || close(sum, 1)) return 'gives ' + row(got) + '.';
  if (close(sum, 0)) return 'hands out none of the order.';
  if (sum < 1) return 'hands out ' + say(sum) + ' of the order, not all of it.';
  return 'hands out ' + (sum >= 1000 ? 'far' : 'shares adding to ' + say(sum) + ',') + ' more than the one order there is.';
}

export const guild: Replay = {
  score: 'orders split right.',
  showcase: 2,
  explain(index, cases, checks) {
    const [[gates, room], wanted] = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, () => !!listed(check, gates.length), 'a list of ' + gates.length + ' shares, one per master');
    if (problem) return problem;
    const got = check.value as number[];
    const goal = picked(wanted);
    const full = picked(gates).filter(i => !(room[i] > 0));
    const busy = full.length ? (full.length > 1 ? 'Masters ' : 'Master ') + and(full) + (full.length > 1 ? ' are' : ' is') + ' full. ' : '';
    const truth = !goal.length ? 'No master has a free bench, so every share should be 0.'
      : busy + (goal.length === 1 ? 'Only master ' + goal[0] + ' can take it, so they get the whole order.'
        : 'The order goes to masters ' + and(goal) + ', whose gate shares ' + and(goal.map(i => say(gates[i])))
          + ' rescale to ' + and(goal.map(i => say(wanted[i]))) + '.');
    return check.ok ? truth : truth + ' Your spell ' + fault(got, wanted, full);
  },
  View: Guild,
};
