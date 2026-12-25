import { Frame, answer, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Move = [string, string];
function read([args, wanted]: Fixture) {
  const [plan, people] = args as [Move[], string[]];
  return { plan, people, wanted: wanted === true };
}
/** Every place a person stands, from the camp onwards, one entry after each move in the plan. */
const track = (plan: Move[], person: string) => plan.reduce<string[]>((places, [name, place]) =>
  [...places, name === person ? place : places[places.length - 1]], ['camp']);
const last = (places: string[]) => places[places.length - 1];
const ending = (person: string, places: string[]) => last(places) === 'camp' ? person + ' never leaves camp'
  : person + ' ends ' + (last(places) === 'hill' ? 'on the hill' : 'at the ' + last(places));

/** A route map over time: the hill is at the top and each traveler is a line. */
function RouteMap(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { plan, people, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const tracks = people.map(person => track(plan, person));
  const others = [...new Set(tracks.flat())].filter(place => place !== 'hill' && place !== 'camp');
  const places = ['hill', ...others, 'camp'];
  const y = (place: string) => 17 + places.indexOf(place) * (48 / Math.max(1, places.length - 1));
  const x = (step: number) => 27 + step * (74 / Math.max(1, plan.length));
  const offset = (who: number) => (who - (people.length - 1) / 2) * 3.4;
  const awarded = value === true ? true : value === false ? false : undefined;
  const fake = awarded === true && !wanted;
  const denied = awarded === false && wanted;
  const label = 'A route map of ' + plan.length + ' moves. '
    + people.map((person, i) => person + ' goes ' + tracks[i].filter((place, t) => t === 0 || place !== tracks[i][t - 1]).join(', then ') + '. ' + ending(person, tracks[i]) + '.').join(' ')
    + ' The medal is ' + (wanted ? 'deserved.' : 'not deserved.')
    + (check ? awarded === undefined ? ' Your spell gave no True or False.' : ' Your spell says ' + (awarded ? 'True.' : 'False.') : ' Nothing is cast yet.');
  return <Frame {...props} label="Plans" keys="The dot at the end of each line is where that traveler finishes. Teal is on the hill."
    detail={fixture => <>{read(fixture).plan.length} moves<br />{read(fixture).people.join(', ')}</>}>
    <svg className="r6b-scene" viewBox="0 0 130 90" role="img" aria-label={label}>
      <rect className="r6b-bg" x=".5" y=".5" width="129" height="89" rx="4" />
      <rect className="r6b-hill" x="3" y="9" width="103" height="16" rx="3" />
      {places.map(place => <g key={place}>
        <path className="r6b-row" d={'M24 ' + y(place) + 'H104'} />
        <text className="r6b-soft r6b-left" x="5" y={y(place) + 2}>{place.slice(0, 7)}</text>
      </g>)}
      {tracks.map((stops, who) => <g key={who} className={'r6b-p' + who % 4}>
        <path className="r6b-path" d={stops.map((place, t) => (t ? 'L' : 'M') + x(t) + ' ' + (y(place) + offset(who))).join('')} />
        {stops.map((place, t) => t > 0 && plan[t - 1][0] === people[who] &&
          <circle key={t} className="r6b-step" cx={x(t)} cy={y(place) + offset(who)} r="1.5" />)}
        <circle className={'r6b-end tone-' + (last(stops) === 'hill' ? 'good' : 'bad')} cx={x(plan.length)} cy={y(last(stops)) + offset(who)} r="2.6" />
      </g>)}
      {people.map((person, who) => <g key={person} className={'r6b-p' + who % 4}>
        <path className="r6b-path" d={'M' + (6 + who * 28) + ' 76h7'} />
        <text className="r6b-who" x={15 + who * 28} y="78">{person.slice(0, 7)}</text>
      </g>)}
      <path className="r6b-ribbon" d="M112 22h5l2 10-4 4zm11 0h-5l-2 10 4 4z" />
      <circle className={'r6b-medal' + (awarded ? '' : ' r6b-none')} cx="117.500" cy="41" r="8" />
      {awarded === true && <path className="r6b-crack" d={fake ? 'M115 33.500l4 6-4 3 3 6' : 'M113.500 41l3 3.500 5-7'} />}
      {awarded !== true && <text x="117.500" y="44">{awarded === false ? '✗' : '?'}</text>}
      <text className={fake || denied ? 'r6b-bad-text' : awarded === undefined ? 'r6b-soft' : 'r6b-good-text'} x="117.500" y="57">
        {fake ? 'fake' : denied ? 'denied' : awarded === true ? 'earned' : awarded === false ? 'none' : ''}
      </text>
      <text className="r6b-soft r6b-left" x="6" y="86">{!check ? 'not judged yet' : awarded === undefined ? 'no verdict' : 'your spell says ' + (awarded ? 'True' : 'False')}</text>
    </svg>
  </Frame>;
}

export const medal: Replay = {
  score: 'medals judged right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => typeof value === 'boolean', 'True or False');
    if (problem) return problem;
    const { plan, people, wanted } = read(cases[index]);
    const stray = people.find(person => last(track(plan, person)) !== 'hill');
    const truth = stray === undefined ? 'Everyone in people ends on the hill, so the medal is earned.'
      : ending(stray, track(plan, stray)) + ', so there is no medal.';
    if (check.ok) return truth + ' Your spell agrees.';
    if (check.value === true) {
      return truth + ' Your spell pays a counterfeit medal.'
        + (stray !== undefined && track(plan, stray).includes('hill') ? ' ' + stray + ' touched the hill and then left.' : '');
    }
    return truth + (wanted ? ' Your spell turns down a real rescue.' : ' Your spell says otherwise.');
  },
  View: RouteMap,
};
