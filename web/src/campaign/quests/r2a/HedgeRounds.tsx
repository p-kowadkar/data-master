import { answer, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';
import { Board, whole } from './Board';

const read = (fixture: Fixture) => {
  const [losses, patience] = fixture[0] as [number[], number];
  return { losses, patience };
};

/** The last round that runs, and whether patience ran out there or the rounds simply ended. */
function lastRound({ losses, patience }: ReturnType<typeof read>) {
  let low = losses[0];
  let wait = 0;
  for (let i = 1; i < losses.length; i++) {
    wait = losses[i] < low ? 0 : wait + 1;
    low = Math.min(low, losses[i]);
    if (wait >= patience) return { stop: i, out: true };
  }
  return { stop: losses.length - 1, out: false };
}

function Hedge(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const run = read(cases[selected]);
  const { losses, patience } = run;
  const want = Number(cases[selected][1]);
  const { stop, out } = lastRound(run);
  const check = checks?.[selected];
  const kept = whole(answer(check));
  const real = kept >= 0 && kept < losses.length;
  const tallest = Math.max(1, ...losses);
  const columns = Math.max(6, losses.length);
  const width = 8 + columns * 15 + 6;
  // Short runs sit in the middle of the ground.
  const x = (i: number) => 15 + (columns - losses.length) * 7.5 + i * 15;
  const top = (loss: number) => 70 - 8 - 42 * Math.max(0, loss) / tallest;
  const cut = x(stop) + 7.5;

  const label = 'Validation loss round by round, counting from 0: ' + losses.join(', ') + '. Patience is ' + patience + '.'
    + (!check ? '' : (out ? ' Patience runs out after round ' : ' The run ends at round ') + stop + '. The round to keep is ' + want + '. Your spell '
      + (real ? 'kept round ' + kept + '.' : 'named no round of this run.'));

  return <Board {...props} label="Training runs"
    keys="The jar is the round your spell kept, the dashed ring the one to keep. Shears mark where patience ran out. Pale bushes never ran."
    detail={fixture => <>{read(fixture).losses.join(' ')}<br />patience {read(fixture).patience}</>}
    verdict={(fixture, result) => {
      const sent = whole(answer(result));
      return !result ? 'Needs round ' + String(fixture[1]) : result.ok ? 'Round ' + String(fixture[1])
        : result.error || result.value === undefined ? 'No answer'
          : Number.isNaN(sent) ? 'Sent ' + show(result.value, 12) : 'Kept ' + say(sent);
    }}>
    <svg className="ml-hedge" viewBox={'0 0 ' + width + (check && !real ? ' 106' : ' 98')} role="img" aria-label={label}>
      <text className="ml-hedge-title" x="4" y="7">loss, patience {patience}</text>
      <path className="ml-ground" d={'M4 70H' + (width - 4)} />
      {losses.map((loss, i) => {
        const y = top(loss);
        return <g key={i} className={check && i > stop ? 'ml-bush unrun' : 'ml-bush'}>
          <path d={'M' + (x(i) - 5.5) + ' 70V' + (y + 3) + 'q0-4 3.7-3q1.8-3.5 3.6 0q3.7-1 3.7 3V70z'} />
          <text x={x(i)} y={y - 3}>{loss}</text>
          <text className="ml-round" x={x(i)} y="77">{i}</text>
        </g>;
      })}
      {check && out && <g className="ml-shears">
        <path className="ml-cut" d={'M' + cut + ' 14V70'} />
        <path d={'M' + (cut - 3) + ' 10l6-7M' + (cut + 3) + ' 10l-6-7'} />
        <circle cx={cut - 3} cy="11.5" r="1.7" />
        <circle cx={cut + 3} cy="11.5" r="1.7" />
      </g>}
      {check && <circle className="ml-wanted" cx={x(want)} cy="87" r="8" />}
      {real && <g className={'ml-jar ' + (check?.ok ? 'right' : 'missed')} transform={'translate(' + x(kept) + ' 87)'}>
        <path d="M-3.5-7.5h7v2h-7zM-3-5.5h6v1.5l2 2.5v6q0 1.5-1.5 1.5h-7q-1.5 0-1.5-1.5v-6l2-2.5z" />
      </g>}
      {check && !real && <text className="ml-hedge-none" x={width / 2} y="104">no round kept</text>}
    </svg>
  </Board>;
}

export const hedge: Replay = {
  score: 'checkpoints kept right.',
  explain(index, cases, checks) {
    const run = read(cases[index]);
    const { losses } = run;
    const problem = unusable(checks[index], value => !Number.isNaN(whole(value)), 'a round’s number');
    if (problem) return problem;
    const want = Number(cases[index][1]);
    const kept = whole(checks[index].value);
    const { stop, out } = lastRound(run);
    const fact = (out ? 'Patience runs out after round ' : 'The run ends at round ') + stop + '.'
      + ' The best loss that ran is ' + losses[want] + ', first reached in round ' + want + '.';
    if (checks[index].ok) return fact + ' Your spell kept it.';
    if (!(kept >= 0 && kept < losses.length)) return fact + ' There is no round ' + say(kept) + ' in this run.';
    if (kept > stop) return fact + ' Round ' + kept + ' never ran, so there are no weights to keep from it.';
    if (losses[kept] === losses[want]) return fact + ' Round ' + kept + ' only ties it, and a tie does not save a new copy.';
    return fact + ' Your spell kept round ' + kept + ', whose loss is ' + losses[kept] + '.'
      + (kept === stop ? ' Those are the newest weights, not the best.' : '');
  },
  View: Hedge,
};
