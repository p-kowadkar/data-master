import { Frame, Matrix, Tokens, answer, say, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';

type Run = [string, string, number];

function read([inputs, expected]: Fixture) {
  const [to, day, seat] = inputs[0] as [string, string, number];
  const runs = inputs[1] as Run[];
  const match = runs.find(run => run[0] === to && run[1] === day);
  return {
    to, day, seat, runs, match,
    wanted: expected === true,
    stops: [...new Set([...runs.map(run => run[0]), to])],
    days: [...new Set([...runs.map(run => run[1]), day])],
    listed: runs.some(run => run[0] === to),
    dated: runs.some(run => run[1] === day),
    somewhere: runs.some(run => seat >= 1 && seat <= run[2]),
    real: match !== undefined && seat >= 1 && seat <= match[2],
  };
}

/** What the timetable says about this ticket, whatever the spell thought of it. */
function truth(ticket: ReturnType<typeof read>) {
  const { to, day, seat, match, real, listed, dated } = ticket;
  if (real) return 'The ' + day + ' train to ' + to + ' has seats 1 to ' + match![2] + ', so seat ' + say(seat) + ' is real.';
  if (match) return 'The ' + day + ' train to ' + to + ' has seats 1 to ' + match[2] + ', so seat ' + say(seat) + ' is not on it.';
  return 'No train goes to ' + to + ' on ' + day
    + (listed && dated ? ', though ' + to + ' and ' + day + ' both appear in the timetable.' : '.');
}

function Platform(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const ticket = read(cases[selected]);
  const { to, day, seat, match, real } = ticket;
  const check = checks?.[selected];
  const got = answer(check);
  const boarded = got === true;
  const stamp = boarded ? 'BOARD' : got === false ? 'REFUSED' : '?';
  const ruling = !check ? 'Waiting for your spell.' : got === undefined ? 'Your inspector gave no ruling.'
    : boarded ? 'Your inspector let the passenger board.'
    : got === false ? 'Your inspector turned the passenger away.'
      : 'Your inspector gave ' + check.actual?.slice(0, 40) + ' instead of a ruling.';
  const seats = match ? Array.from({ length: Math.min(match[2], 10) }, (_, i) => i + 1) : [];
  // Seat 0 waits before the first carriage seat, and a seat past the end stands clear of the back.
  const past = match !== undefined && seat > match[2];
  const place = seat < 1 ? 3 : Math.max(17 + Math.min(seat - 1, 10) * 10, past ? seats.length * 10 + 22 : 0);

  return <Frame {...props} label="Tickets" detail={([args]) => {
    const [stop, date, number] = args[0] as [string, string, number];
    return <>{stop}, {date}<br />seat {say(number)}</>;
  }} keys="The table shows the seats on each train. The framed square is what the ticket asks for.">
    <svg className="ticket-platform" viewBox="0 0 130 56" role="img"
      aria-label={'Ticket to ' + to + ' on ' + day + ', seat ' + say(seat) + '. ' + truth(ticket) + ' ' + ruling}>
      <text className="ticket-title" x="2" y="7">{to} · {day}</text>
      <text className="ticket-title" x="2" y="15">seat {say(seat)}</text>
      <g className={'ticket-stamp tone-' + (check ? tone(check) : 'dim')}>
        <rect x="85" y="2" width="43" height="14" rx="2" />
        <text x="106.5" y="11.8">{stamp}</text>
      </g>
      <path className="ticket-rail" d="M1 45H129" />
      <path className="ticket-sleepers" d="M2 47H129" />
      {match ? <g>
        <rect className="ticket-car" x="14" y="26" width={seats.length * 10 + 5} height="15" rx="3" />
        <circle className="ticket-wheel" cx="21" cy="42" r="2.6" />
        <circle className="ticket-wheel" cx={seats.length * 10 + 12} cy="42" r="2.6" />
        {seats.map(number => <g key={number} className={'ticket-seat' + (number === seat ? ' asked' : '')}>
          <rect x={7 + number * 10} y="29" width="8" height="9" rx="1.5" />
          <text x={11 + number * 10} y="35.6">{number}</text>
        </g>)}
      </g> : <text className="ticket-empty" x="65" y="37">no train that day</text>}
      {match && !real && <g className="ticket-seat ghost">
        <rect x={place} y="29" width="8" height="9" rx="1.5" />
        <text x={place + 4} y="35.6">{say(seat).slice(0, 3)}</text>
      </g>}
      {boarded && <g className={'ticket-passenger tone-' + (real ? 'good' : 'bad')}>
        <circle cx={match ? place + 4 : 65} cy="19.5" r="2.6" />
        <path d={'M' + (match ? place + 4 : 65) + ' 22.5l4 6h-8z'} />
      </g>}
      <text className="ticket-caption" x="65" y="54.5">{!check ? 'the platform' : boarded ? (real ? 'aboard' : 'stranded')
        : got === false ? (real ? 'left behind with a good ticket' : 'turned away') : 'no ruling'}</text>
    </svg>
    <Matrix label={'Timetable. ' + ticket.runs.map(run => run[0] + ' on ' + run[1] + ' has ' + run[2] + ' seats').join('; ') + '.'}
      rows={ticket.stops} cols={ticket.days}
      cells={ticket.stops.map(stop => ticket.days.map(date => {
        const run = ticket.runs.find(item => item[0] === stop && item[1] === date);
        const asked = stop === to && date === day;
        return {
          text: run ? '1–' + run[2] : 'none', mark: asked, shade: run || asked ? .55 : .15,
          tone: asked ? (real ? 'good' : 'bad') : run ? 'cool' : 'dim',
        };
      }))} />
    <Tokens label={'Each field looked up by itself: station ' + (ticket.listed ? 'listed' : 'not listed') + ', day ' + (ticket.dated ? 'listed' : 'not listed')
      + ', seat number ' + (ticket.somewhere ? 'found on some train' : 'on no train') + '. All on one train: ' + (real ? 'yes.' : 'no.')}
      rows={[
        { name: 'each on some train', items: [
          { text: 'station ' + (ticket.listed ? '✓' : '✗'), tone: ticket.listed ? 'good' : 'bad' },
          { text: 'day ' + (ticket.dated ? '✓' : '✗'), tone: ticket.dated ? 'good' : 'bad' },
          { text: 'seat ' + (ticket.somewhere ? '✓' : '✗'), tone: ticket.somewhere ? 'good' : 'bad' },
        ] },
        { name: 'all on one train', items: [{ text: real ? 'yes ✓' : 'no ✗', tone: real ? 'good' : 'bad' }] },
      ]} />
  </Frame>;
}

export const inspector: Replay = {
  score: 'tickets are ruled right.',
  showcase: 1,
  explain(index, cases, checks) {
    const ticket = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, value => typeof value === 'boolean', 'True or False');
    if (problem) return problem;
    if (check.ok) return truth(ticket);
    return truth(ticket) + (ticket.wanted ? ' Your spell turned a good ticket away.' : ' Your spell let the passenger board.');
  },
  View: Platform,
};
