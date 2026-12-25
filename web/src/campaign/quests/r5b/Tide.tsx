import { Frame, Note, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { fmt, isNumber } from './shared';

type Loss = number | null;
function read([args, wanted]: Fixture) {
  const [losses, maximum] = args as [Loss[], number];
  return { losses, maximum, wanted: Number(wanted), bad: losses.findIndex(loss => loss === null || loss > maximum) };
}
const shown = (loss: Loss) => loss === null ? 'None' : say(loss);
/** Is this a step the press could wind back to? -1 means before the first step. */
const real = (step: number, count: number) => Number.isInteger(step) && step >= -1 && step < count;
const stepName = (step: number) => step === -1 ? '−1, before the first step' : 'step ' + fmt(step);

/** The run's loss step by step, the flood that follows the first bad one, and where the spell winds back. */
function Tide(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { losses, maximum, wanted, bad } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = num(answer(check));
  const count = losses.length;
  const width = 100 / Math.max(1, count);
  const centre = (step: number) => step < 0 ? 13 : 24 + (step + .5) * width;
  const top = Math.max(maximum, ...losses.flatMap(loss => loss === null ? [] : [loss]), 1e-9) * 1.1;
  const height = (value: number) => Math.max(.8, 46 * value / top);
  const wall = 66 - height(maximum);
  const bar = Math.min(11, width - 3);
  const there = real(sent, count);
  const tone = !check ? 'cool' : check.ok ? 'good' : 'bad';
  const label = 'Loss at each step. ' + losses.map((loss, i) => 'Step ' + i + ': ' + shown(loss) + '.').join(' ')
    + ' The maximum is ' + say(maximum) + '. '
    + (check ? (bad < 0 ? 'No step is bad.' : 'The first bad step is ' + bad + '.') + ' The press should wind back to ' + stepName(wanted) + '. '
      + (Number.isNaN(sent) ? 'Your answer names no step.' : 'Your spell named ' + stepName(sent) + '.')
      : 'Cast to see where your spell winds back to.');
  return <Frame {...props} label="Print runs"
    keys="The dashed box is −1, before step 0. The triangle is where your spell winds back to and the ring is where it should go. Purple ink covers the first bad step onward."
    detail={fixture => <>{read(fixture).losses.map(shown).join(', ')}<br />max {say(read(fixture).maximum)}</>}>
    <svg className="r5b-tide" viewBox="0 0 130 96" role="img" aria-label={label}>
      <rect className="r5b-night" x=".5" y=".5" width="129" height="95" rx="4" />
      {check && bad >= 0 && <rect className="r5b-flood" x={24 + bad * width} y="6" width={(count - bad) * width + 2} height="70" />}
      <rect className="r5b-start" x="7" y="50" width="12" height="16" />
      <text x="13" y="73">−1</text>
      <path className="r5b-ground" d="M5 66H126" />
      {losses.map((loss, i) => <g key={i}>
        {loss === null ? <>
          <rect className="r5b-blot" x={centre(i) - bar / 2} y="48" width={bar} height="18" rx="4" />
          <text className="r5b-value" x={centre(i)} y="59">?</text>
        </> : <rect className={'r5b-column' + (loss > maximum ? ' over' : '')} x={centre(i) - bar / 2} y={66 - height(loss)}
          width={bar} height={height(loss)} />}
        <text x={centre(i)} y="73">{i}</text>
      </g>)}
      <path className="r5b-wall" d={'M20 ' + wall + 'H127'} />
      {losses.map((loss, i) => <text key={i} className="r5b-value" x={centre(i)}
        y={loss === null ? 45 : 63.500 - height(loss)}>{shown(loss)}</text>)}
      <text className="r5b-name" x="6" y="11">loss by step</text>
      <text className="r5b-limit" x="126" y="11">dashed: max {say(maximum)}</text>
      {check && <circle className="r5b-wanted" cx={centre(wanted)} cy="71.300" r="4.600" />}
      {check && there && <path className={'r5b-back tone-' + tone} d={'M' + centre(sent) + ' 77l-4 6h8z'} />}
      <text className={'r5b-read tone-' + tone} x="65" y="91">
        {!check ? 'the press is waiting' : check.ok ? 'wound back to ' + fmt(sent) : Number.isNaN(sent) ? 'the press does not move'
          : 'went to ' + fmt(sent) + ', needs ' + fmt(wanted)}
      </text>
    </svg>
    {check && !Number.isNaN(sent) && !there && <Note>There is no step {fmt(sent)} to wind back to.</Note>}
  </Frame>;
}

export const tide: Replay = {
  score: 'runs recovered.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isNumber, 'a step number, or -1');
    if (problem) return problem;
    const { losses, maximum, wanted, bad } = read(cases[index]);
    const why = bad < 0 ? '' : losses[bad] === null ? 'its loss is missing' : 'its loss ' + shown(losses[bad]) + ' is over ' + say(maximum);
    const truth = bad < 0 ? 'No step is bad, so the press keeps the last one, step ' + wanted + '.'
      : bad === 0 ? 'Step 0 is already bad, since ' + why + ', so nothing safe exists and the answer is −1.'
        : 'Step ' + bad + ' is the first bad one, since ' + why + ', so the press restores step ' + wanted + '.';
    if (check.ok) return truth + ' Your spell agrees.';
    const sent = num(check.value);
    const note = !real(sent, losses.length) ? ', and there is no such step'
      : sent === bad ? ', the bad step itself'
        : bad >= 0 && sent > bad ? ', a step printed after the flood began'
          : sent < wanted ? ', which throws away clean work' : '';
    return truth + ' Your spell sent ' + fmt(sent) + note + '.';
  },
  View: Tide,
};
