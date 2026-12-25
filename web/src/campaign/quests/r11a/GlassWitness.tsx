import { Bars, Frame, answer, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([[ib, ia, cb, ca], wanted]: Fixture) {
  const [before, after, controlBefore, controlAfter] = [ib, ia, cb, ca].map(Number);
  return {
    before, after, controlBefore, controlAfter,
    shift: after - before, drift: controlAfter - controlBefore, wanted: Number(wanted),
  };
}
const signed = (value: number) => value > 0 ? '+' + say(value) : say(value);

function Witness(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const run = read(cases[selected]);
  const { before, after, controlBefore, controlAfter, shift, drift, wanted } = run;
  const check = checks?.[selected];
  const got = num(answer(check));
  const expected = before + drift;
  const top = Math.max(5, before, after, controlBefore, controlAfter, expected);
  // The player's effect is measured from the drift line, so a right one ends on top of the after bar.
  const reach = expected + got;
  // The scale stretches for a modest overshoot. Only a wild one leaves the drawing.
  const most = reach > top && reach <= top * 1.5 ? reach : top;
  const y = (count: number) => 72 - 52 * Math.max(0, Math.min(1, count / most));
  const tip = Number.isFinite(got) ? Math.max(14, Math.min(76, 72 - 52 * reach / most)) : NaN;
  const off = !Number.isFinite(got) ? '' : reach < 0 ? 'below zero' : reach > most ? 'off scale' : '';
  const start = y(expected);
  const head = Math.abs(tip - start) < 4 ? '' : tip < start
    ? 'M57 ' + tip + 'l3.6 5h-7.2z' : 'M57 ' + tip + 'l3.6-5h-7.2z';

  const label = 'Times the witness said lantern. Marker doused: ' + say(before) + ' before, ' + say(after)
    + ' after. Spare spark doused: ' + say(controlBefore) + ' before, ' + say(controlAfter)
    + ' after. On the control’s drift alone the marker group would end at ' + say(expected) + '.'
    + (!check ? '' : Number.isFinite(got)
      ? ' Your effect of ' + signed(got) + ', measured from there, reaches ' + say(reach) + '.'
      : ' Your spell gave no number.');
  const bar = (left: number, count: number, kind: string) => <g className={'witness-bar ' + kind}>
    <rect x={left} y={y(count)} width="16" height={Math.max(.8, 72 - y(count))} />
    <text x={left + 8} y={y(count) - 2.5}>{say(count)}</text>
  </g>;

  return <Frame {...props} label="Dousings"
    keys="Dashed line: where the marker group would end on drift alone. The arrow from it is your effect. The pale mark on your effect’s bar is the true one."
    detail={([args]) => <>marker {say(Number(args[0]))}→{say(Number(args[1]))}<br />
      control {say(Number(args[2]))}→{say(Number(args[3]))}</>}>
    <svg className="witness-chart" viewBox="0 0 132 88" role="img" aria-label={label}>
      <text className="witness-title" x="33" y="7">marker doused</text>
      <text className="witness-title" x="99" y="7">spare doused</text>
      <path className="witness-split" d="M66 10V84" />
      <path className="witness-floor" d="M4 72H62M70 72H128" />
      {bar(8, before, 'old')}
      {bar(32, after, 'marker')}
      {bar(78, controlBefore, 'old')}
      {bar(102, controlAfter, 'control')}
      <path className="witness-drift" d={'M26 ' + start + 'H61'} />
      {Number.isFinite(tip) && <g className={'witness-effect tone-' + tone(check)}>
        {/* The shaft stops inside the head, or its square end would poke out past the point. */}
        <path className="witness-shaft" d={'M57 ' + start + 'V' + (head ? tip + (tip < start ? 4 : -4) : tip)} />
        {head ? <path d={head} /> : <circle cx="57" cy={tip} r="2" />}
        {off && <text x="50" y="86">{off}</text>}
      </g>}
      <text className="witness-when" x="16" y="79">before</text>
      <text className="witness-when" x="40" y="79">after</text>
      <text className="witness-when" x="86" y="79">before</text>
      <text className="witness-when" x="110" y="79">after</text>
    </svg>
    <Bars label={'Changes, after minus before. Marker group ' + signed(shift) + ', control group ' + signed(drift) + '. '
      + (!check ? 'Cast to see your effect.' : Number.isFinite(got) ? 'Your effect is ' + signed(got) + '.' : 'Your spell gave no number.')
      + ' The marker’s own effect is ' + signed(wanted) + '.'}
      max={Math.max(1, Math.abs(shift), Math.abs(drift), Math.abs(wanted))}
      rows={[
        { name: 'marker change', value: shift, tone: 'warm' },
        { name: 'control change', value: drift, tone: 'cool' },
        { name: 'your effect', value: got, goal: wanted, tone: tone(check) },
      ]} />
  </Frame>;
}

export const witness: Replay = {
  score: 'effects are measured right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number');
    if (problem) return problem;
    const { after, controlAfter, shift, drift, wanted } = read(cases[index]);
    const truth = 'The marker group changed by ' + signed(shift) + ' and the control by ' + signed(drift)
      + ', so the marker’s own effect is ' + signed(wanted) + '.';
    if (check.ok) return truth;
    const got = num(check.value);
    // Say what the number equals, never how the spell got it: two sums can land on the same number.
    const note = got === shift ? (shift === drift ? ' Both groups moved that much, so nothing is left for the marker.'
      : ' Your number equals the marker group’s whole change, drift included.')
      : got === after - controlAfter ? ' Your number equals the gap between the two finishing counts.' : '';
    return truth + ' Your spell says ' + signed(got) + '.' + note;
  },
  View: Witness,
};
