import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Dispatch = [string, boolean];
function read([args, wanted]: Fixture) {
  const [dispatches, people] = args as [Dispatch[], string[]];
  const saved = people.filter(person => dispatches.some(([name, confirmed]) => confirmed && name === person));
  return { dispatches, people, saved, wanted: Number(wanted) };
}
const fmt = (x: number) => Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
const plural = (count: number, one: string) => count + ' ' + one + (count === 1 ? '' : 's');

/** Households on top, the dispatch slips under them, and the coins the player's herald is paid. */
function Town(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { dispatches, people, saved, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const paid = num(answer(check));
  const rows = Math.max(1, Math.ceil(dispatches.length / 4));
  const coinY = 55 + rows * 14 + 7;
  const height = coinY + 18;
  const coins = Number.isNaN(paid) ? 0 : Math.max(0, Math.min(10, Math.floor(paid)));
  const gap = 130 / Math.max(1, people.length);
  const label = 'The registered households: ' + people.map(person => person + (saved.includes(person) ? ' has a confirmed rescue' : ' has none')).join(', ')
    + '. Dispatch slips: ' + (dispatches.map(([name, confirmed]) => name + (confirmed ? ' confirmed' : ' not confirmed') + (people.includes(name) ? '' : ', not registered')).join('; ') || 'none')
    + '. Households saved: ' + wanted + '. Paying for applause, a coin per slip, would give ' + dispatches.length + '.'
    + (check ? Number.isNaN(paid) ? ' Your spell gave no number.' : ' Your spell pays ' + fmt(paid) + '.' : ' Nothing is cast yet.');
  return <Frame {...props} label="Cities" keys="A lit window is a household with a confirmed rescue. A tick marks a confirmed slip, and a dashed slip names nobody on the register."
    detail={fixture => {
      const { dispatches: slips, people: homes } = read(fixture);
      return <>{plural(slips.length, 'slip')}<br />{plural(homes.length, 'household')}</>;
    }}>
    <svg className="r6b-scene" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r6b-bg" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      {people.slice(0, 5).map((person, i) => {
        const middle = gap * (i + .5);
        const lit = !!check && saved.includes(person);
        return <g key={person}>
          <path className="r6b-roof" d={'M' + (middle - 12) + ' 17l12-10 12 10z'} />
          <rect className="r6b-house" x={middle - 9} y="17" width="18" height="16" />
          <rect className={'r6b-window' + (lit ? ' r6b-lit' : '')} x={middle - 4} y="21" width="8" height="8" />
          <text className="r6b-head" x={middle} y="41">{person.slice(0, 6)}</text>
        </g>;
      })}
      <text className="r6b-soft" x="65" y="51">dispatch slips</text>
      {dispatches.slice(0, 16).map(([name, confirmed], i) => {
        const x = 3 + (i % 4) * 31.500;
        const y = 55 + Math.floor(i / 4) * 14;
        const stranger = !people.includes(name);
        return <g key={i}>
          <rect className={'r6b-slip' + (stranger ? ' r6b-stranger' : '')} x={x} y={y} width="29.500" height="11.500" rx="1.5" />
          <text className={'r6b-slip-name' + (stranger ? ' r6b-stranger-name' : '')} x={x + 1.800} y={y + 8}>{name.slice(0, 5)}</text>
          {confirmed ? <path className="r6b-tick" d={'M' + (x + 21.500) + ' ' + (y + 6) + 'l2.200 2.500 4-5'} />
            : <path className="r6b-miss" d={'M' + (x + 22) + ' ' + (y + 3) + 'l5.500 5.500m0-5.500-5.500 5.500'} />}
        </g>;
      })}
      {!dispatches.length && <text className="r6b-soft" x="65" y="63">no slips filed</text>}
      <text className="r6b-head r6b-left" x="5" y={coinY + 2}>you pay</text>
      <g className={'tone-' + (!check ? 'dim' : check.ok ? 'good' : 'bad')}>
        {Array.from({ length: coins }, (_, i) => <circle key={i} className="r6b-coin" cx={37 + i * 7} cy={coinY} r="3" />)}
      </g>
      <text className={'r6b-left ' + (!check ? 'r6b-soft' : check.ok ? 'r6b-good-text' : 'r6b-bad-text')} x={37 + coins * 7} y={coinY + 2}>
        {!check ? 'not cast' : Number.isNaN(paid) ? '?' : paid > 10 || paid <= 0 || !Number.isInteger(paid) ? fmt(paid) : ''}
      </text>
      <text className="r6b-soft" x="65" y={coinY + 12}>{(check ? 'saved ' + wanted + ' · ' : '') + 'a coin per slip pays ' + dispatches.length}</text>
    </svg>
  </Frame>;
}

export const town: Replay = {
  score: 'cities paid fairly.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a number of households');
    if (problem) return problem;
    const { dispatches, people, saved, wanted } = read(cases[index]);
    const paid = num(check.value);
    const truth = (saved.length ? 'Households with a confirmed rescue: ' + saved.length + ' (' + saved.join(', ') + ').'
      : 'No registered household has a confirmed rescue.') + ' Paying for applause, a coin per slip, would give ' + dispatches.length + '.';
    if (check.ok) return truth + ' Your herald pays exactly ' + fmt(wanted) + '.';
    const slips = dispatches.filter(([name, confirmed]) => confirmed && people.includes(name)).length;
    // These compare numbers only: a spell can land on one of them by any road.
    const why = paid === dispatches.length ? ', the same as a coin for every slip filed'
      : paid === slips && slips > wanted ? ', the same as a coin for every confirmed slip, repeats included' : '';
    return truth + ' Yours pays ' + fmt(paid) + why + '.';
  },
  View: Town,
};
