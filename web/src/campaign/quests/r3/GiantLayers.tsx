import type { ReactNode } from 'react';
import type { Fixture } from '../../../workshop/exercises';
import { CaseCards, numberVerdict, numeric, say, strange } from '../../replay';
import type { Replay, ReplayProps } from '../../replay';

const TOP = 13;
const WIDTHS = [48, 60, 66, 62, 56, 64, 58, 62];
const layers = (fixture: Fixture) => fixture[0][0] as number[];

/** How strong the call is after each layer, from his head down. */
function fade(gains: number[]) {
  let signal = 1;
  return gains.map(gain => signal *= gain);
}

function listGains(gains: number[]) {
  return gains.length > 4 && new Set(gains).size === 1 ? gains.length + ' layers of ' + gains[0] : gains.map(say).join(', ');
}

/** The giant's body, one stone per layer. A stone glows with whatever is left of the call. */
function Body({ gains, strengths, label, note, floor = 0, children }: {
  gains: number[]; strengths?: number[]; label: string; note: string[]; floor?: number;
  children?: (middle: (layer: number) => number, end: number) => ReactNode;
}) {
  const step = Math.min(18, 84 / gains.length);
  const end = TOP + step * gains.length;
  return <figure>
    <svg className="giant-layers" viewBox="0 0 130 116" role="img" aria-label={label}>
      <text x="56" y="8">call 1</text>
      {gains.map((gain, i) => {
        const width = WIDTHS[i % WIDTHS.length];
        const y = TOP + i * step;
        const stone = 'M' + (59 - width / 2) + ' ' + y + 'h' + (width - 6) + 'l3 3v' + (step - 8) + 'l-3 3h' + (6 - width) + 'l-3-3v' + (8 - step) + 'z';
        const strength = strengths?.[i];
        const lit = strength === undefined || !(strength >= floor) ? 0 : Math.min(1, Math.abs(strength)) ** 0.6;
        const reading = strength === undefined ? '× ' + say(gain) : Number.isNaN(strength) ? '?' : say(strength);
        return <g key={i}>
          <path className="giant-stone" d={stone} />
          <path className="giant-call" d={stone} opacity={lit} />
          {i === 0 && <path className="giant-eyes" d={'M45 ' + (y + step / 2 - 1) + 'h6m9 0h6'} />}
          {/* Only 38 units remain to the right of the stones, so a long number is squeezed to fit. */}
          <text className={'giant-strength' + (strength !== undefined && lit === 0 ? ' faded' : '')} x="92" y={y + step / 2 + 1.5}
            textLength={reading.length > 8 ? 37 : undefined} lengthAdjust="spacingAndGlyphs">{reading}</text>
        </g>;
      })}
      {children?.(layer => TOP + (layer + .5) * step - 1, end)}
      {note.map((line, i) => <text key={i} className="giant-note" x="56" y={end + 7 + i * 9}>{line}</text>)}
    </svg>
  </figure>;
}

const faded = (fixture: Fixture) => Number(fixture[1]);

function FadingCall(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const gains = layers(cases[selected]);
  const floor = Number(cases[selected][0][1]);
  const goal = faded(cases[selected]);
  const struck = numeric(checks?.[selected]);
  const tone = checks?.[selected].ok ? '' : ' missed';
  const strengths = checks && fade(gains);
  const claim = Number.isNaN(struck) ? '' : struck < 0 ? 'you said it never fades' : 'you struck layer ' + say(struck);
  return <div className="replay">
    <Body gains={gains} strengths={strengths} floor={floor} note={claim ? ['floor ' + floor, claim] : ['floor ' + floor]}
      label={'A giant with ' + gains.length + ' stone layers. ' + (strengths
        ? 'After each one the call is ' + strengths.map(say).join(', ') + '. The floor is ' + floor + '. ' + (claim && 'Your answer: ' + claim + '.')
        : 'Their gains are ' + gains.map(say).join(', ') + '.')}>
      {middle => <>
        {gains.map((_, i) => <text key={i} x="19" y={middle(i) + 2.4}>{i}</text>)}
        {checks && goal >= 0 && <circle className="replay-goal" cx="19" cy={middle(goal)} r="5" />}
        {Number.isInteger(struck) && struck >= 0 && struck < gains.length &&
          <path className={'giant-strike' + tone} transform={'translate(3 ' + middle(struck) + ')'} d="M0-4 8 0 0 4z" />}
      </>}
    </Body>
    <div className="replay-side">
      <CaseCards {...props} label="Giants" detail={fixture => <small>{listGains(layers(fixture))}<br />floor {String(fixture[0][1])}</small>}
        verdict={(fixture, check) => {
          const name = (layer: number) => layer < 0 ? 'Never' : 'Layer ' + say(layer);
          const answer = numeric(check);
          return !check || check.ok ? name(faded(fixture)) : Number.isNaN(answer) ? 'No answer' : answer < 0 ? 'Said never' : 'Struck ' + say(answer);
        }} />
      {select && checks && <p className="replay-key"><span><i className="key-goal" /> where the call fades</span>
        {' '}<span><b className={'key-strike' + tone} aria-hidden="true">▶</b> where you struck</span></p>}
    </div>
  </div>;
}

export const fading: Replay = {
  score: 'strikes landed.',
  explain(index, cases, checks) {
    const goal = faded(cases[index]);
    const floor = cases[index][0][1];
    const strengths = fade(layers(cases[index]));
    const answer = numeric(checks[index]);
    if (Number.isNaN(answer)) return strange(checks[index], 'This spell needs to return a layer’s number.');
    const truth = goal < 0 ? 'The call never drops below ' + floor + '. It ends at ' + say(strengths[strengths.length - 1]) + '.'
      : 'The call is down to ' + say(strengths[goal]) + ' at layer ' + goal + ', below the floor of ' + floor + '.';
    return truth + (checks[index].ok ? goal < 0 ? ' Your spell agrees.' : ' Your spell struck that layer.'
      : answer < 0 ? ' Your spell says it never fades.' : ' Your spell struck layer ' + say(answer) + '.');
  },
  View: FadingCall,
};

function CallAround(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const gains = layers(cases[selected]);
  const skip = cases[selected][0][1] === true;
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + layers(fixture).length, 0);
  const strengths = checks && painted?.slice(from, from + gains.length).map(numeric);
  const arrives = numeric(checks?.[selected]);
  // The way around is open once the spell brings more than what came through the stone.
  const open = !!strengths && Math.abs(arrives - strengths[strengths.length - 1] - 1) < 1e-6;
  return <div className="replay">
    <Body gains={gains} strengths={strengths} note={[Number.isNaN(arrives) ? 'arrives: ?' : 'arrives: ' + say(arrives)]}
      label={'A giant with ' + gains.length + ' stone layers and ' + (skip ? 'a path around him.' : 'no path around him.')
        + (strengths ? ' Through the stone, the call becomes ' + strengths.map(value => Number.isNaN(value) ? 'no answer' : say(value)).join(', ')
          + '. ' + (Number.isNaN(arrives) ? 'Nothing' : say(arrives)) + ' arrives.' : '')}>
      {(_, end) => skip && <>
        <path className={'giant-around' + (open ? ' open' : '')} d={'M42 5.5H11V' + (end + 4.5) + 'H25'} />
        <path className={'giant-tip' + (open ? ' open' : '')} d={'M24 ' + (end + 1.5) + 'l5 3-5 3z'} />
        <text className={'giant-extra' + (open ? ' open' : '')} x="19" y={(TOP + end) / 2 + 2}>+1</text>
      </>}
    </Body>
    <div className="replay-side">
      <CaseCards {...props} label="Giants" verdict={numberVerdict}
        detail={fixture => <small>{listGains(layers(fixture))}<br />skip {fixture[0][1] ? 'True' : 'False'}</small>} />
      {select && <p className="replay-key">The brighter the stone, the more of the call is left.</p>}
    </div>
  </div>;
}

export const around: Replay = {
  score: 'calls arrived right.',
  samples: cases => cases.flatMap(fixture => layers(fixture).map((_, i) => [layers(fixture).slice(0, i + 1), false])),
  explain(index, cases, checks) {
    const [[, skip], wanted] = cases[index];
    const strengths = fade(layers(cases[index]));
    const through = say(strengths[strengths.length - 1]);
    const answer = numeric(checks[index]);
    if (Number.isNaN(answer)) return strange(checks[index]);
    if (checks[index].ok) return skip ? through + ' made it through the stone and 1 went around, so ' + say(Number(wanted)) + ' arrives.'
      : 'There’s no way around this time, so only ' + through + ' arrives.';
    return (skip ? through + ' makes it through the stone and 1 should go around, so ' : 'There’s no way around this time, so only ')
      + say(Number(wanted)) + ' should arrive. Yours brings ' + say(answer) + '.';
  },
  showcase: 3,
  View: CallAround,
};
