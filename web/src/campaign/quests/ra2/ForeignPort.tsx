import { Frame, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';

/** The words that call the clerk home, and why. */
const HOME: Record<string, string> = {
  completed: 'so the errand is done',
  failed: 'so no result is coming',
  canceled: 'so no result is coming',
  rejected: 'so no result is coming',
  'input-required': 'so the port is waiting on you',
};

function read([[reports], wanted]: Fixture) {
  return { reports: reports as string[], wanted: Number(wanted) };
}
/** A whole number of checks, or NaN for anything else. */
const count = (value: unknown) => {
  const n = num(value);
  return Number.isInteger(n) && n >= 0 ? n : NaN;
};
const times = (n: number) => say(n) + (n === 1 ? ' check' : ' checks');
/** Neighboring repeats share a line, so a case card can show every reply. */
const folded = (states: string[]) => states.reduce<{ state: string; repeats: number }[]>((lines, state) => {
  const last = lines[lines.length - 1];
  if (last?.state === state) last.repeats += 1;
  else lines.push({ state, repeats: 1 });
  return lines;
}, []);

function Crossing(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { reports, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const made = count(answer(check));
  const counted = !Number.isNaN(made);
  const stops = HOME[reports[wanted - 1]] !== undefined;
  const height = 34 + reports.length * 13;
  const tally = !check ? 'each arrow is one check' : !counted ? 'no count of checks came back'
    : 'you made ' + show(made, 8) + ' · needed ' + wanted;
  const label = 'What each status check shows, in order: ' + reports.map((state, i) => (i + 1) + ' ' + state).join(', ') + '. '
    + (!check ? 'No checks made yet.' : (counted ? 'Your spell made ' + times(made) + '.' : 'Your spell returned no count of checks.')
      + ' The right number is ' + wanted + '.');
  return <Frame {...props} label="Errands" keys="After a cast, a gold frame marks the word that should bring your clerk home."
    detail={([[all]]) => <>{folded(all as string[]).map((line, i) => <span className="port-line" key={i}>
      {line.state}{line.repeats > 1 ? ' ×' + line.repeats : ''}</span>)}</>}>
    <svg className="port-log" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <g className="port-post">
        <rect x="1" y="1" width="42" height="13" rx="2" />
        <text x="22" y="10">your clerk</text>
        <rect x="72" y="1" width="57" height="13" rx="2" />
        <text x="100.5" y="10">foreign port</text>
      </g>
      {reports.map((state, i) => {
        const step = i + 1;
        const y = 25 + i * 13;
        const went = counted && step <= made;
        const due = step <= wanted;
        const tone: Tone = !counted ? 'dim' : went ? (due ? 'good' : 'bad') : due ? 'bad' : 'dim';
        const word = !counted || went === due ? '' : went ? 'extra' : 'skipped';
        const flag: Tone = check && !due ? 'dim' : state === 'input-required' ? 'warm'
          : HOME[state] !== undefined ? 'plain' : 'cool';
        return <g key={i}>
          <g className={'port-way tone-' + tone + (went ? '' : ' unmade')}>
            <text className="port-step" x="6" y={y + 2.3}>{step}</text>
            <path d={'M12 ' + y + 'H65'} />
            <path className="port-tip" d={'M70 ' + y + 'l-5-2.6v5.2z'} />
            {word && <text x="40" y={y - 2}>{word}</text>}
          </g>
          <g className={'port-flag tone-' + flag}>
            <rect x="72" y={y - 5.5} width="56" height="11" rx="2" />
            <text x="100" y={y + 2.3}>{state}</text>
          </g>
          {check && stops && step === wanted && <rect className="port-home" x="70.8" y={y - 6.7} width="58.4" height="13.4" rx="3" />}
        </g>;
      })}
      <text className={'port-tally ' + (!check ? '' : check.ok ? 'tone-good' : 'tone-bad')} x="65" y={height - 3}>
        {tally}
      </text>
    </svg>
  </Frame>;
}

export const port: Replay = {
  score: 'errands are tracked right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number of checks');
    if (problem) return problem;
    const { reports, wanted } = read(cases[index]);
    const state = reports[wanted - 1];
    const stops = HOME[state] !== undefined;
    const truth = stops ? 'Check ' + wanted + ' shows ' + state + ', ' + HOME[state] + '.'
      : 'Nothing in this list calls you home, so all ' + times(wanted) + ' are due.';
    if (check.ok) return truth + (stops ? ' Your clerk came home right there.' : ' Your clerk made every one.');
    const made = count(check.value);
    if (Number.isNaN(made)) return truth + ' Your spell says ' + say(num(check.value)) + ', which is not a count of checks.';
    if (made > reports.length) {
      return truth + ' Your spell counts ' + times(made) + ', but this list only has '
        + reports.length + (reports.length === 1 ? ' reply.' : ' replies.');
    }
    if (made > wanted) return truth + ' Your clerk kept going, ' + times(made) + ' in all.';
    if (!made) return truth + ' Your clerk never went out.';
    return truth + ' Your clerk quit after ' + times(made) + (stops ? ', before that word arrived.' : ', with replies still to hear.');
  },
  showcase: 1,
  View: Crossing,
};
