import { Frame, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type District = { was: number; now: number; homes: number; drop: number; fell: boolean };

function read([[before, after, sizes], wanted]: Fixture) {
  const districts = (sizes as number[]).map((homes, i): District => {
    const was = (before as number[])[i];
    const now = (after as number[])[i];
    return { was, now, homes, drop: (was - now) * 100 / homes, fell: (was - now) * 10 >= homes };
  });
  const total = (key: 'was' | 'now' | 'homes') => districts.reduce((sum, d) => sum + d[key], 0);
  const town = { was: total('was'), now: total('now'), homes: total('homes') };
  return { districts, town, wanted: wanted as number[] };
}

const percent = (count: number, homes: number) => say(+(count * 100 / homes).toFixed(1));
const moved = (was: number, now: number, homes: number) => {
  const points = +((now - was) * 100 / homes).toFixed(1);
  return points === 0 ? 'no change' : (points > 0 ? 'up ' : 'down ') + say(Math.abs(points)) + ' points';
};
const townLine = ({ was, now, homes }: { was: number; now: number; homes: number }) =>
  'The whole town went from ' + percent(was, homes) + '% to ' + percent(now, homes) + '%.';

function BellRoad(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { districts, town } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const named = Array.isArray(value) ? value : undefined;
  const flagged = districts.flatMap((_, i) => named?.includes(i) ? [i] : []);
  const x = (count: number, homes: number) => 34 + 70 * Math.max(0, Math.min(1, count / homes));
  const rows = [town, ...districts];
  const height = 14 + rows.length * 20;

  const said = !check ? 'No flags yet.' : !named ? 'Your spell gave no list of districts.'
    : flagged.length ? 'Your spell flagged ' + flagged.map(i => 'district ' + i).join(', ') + '.'
      : named.length ? 'Your spell named no district that is here.' : 'Your spell flagged no district.';
  const label = 'Share of households rescued, old bell then new bell. ' + townLine(town) + ' '
    + districts.map((d, i) => 'District ' + i + ', ' + d.homes + ' homes: ' + percent(d.was, d.homes) + '% to '
      + percent(d.now, d.homes) + '%, ' + moved(d.was, d.now, d.homes) + '.').join(' ') + ' ' + said;

  return <Frame {...props} label="Bell counts"
    keys="Hollow dot: old bell. Solid dot: new bell. A gold line is a fall of 10 points or more. A pennant marks a district your spell named."
    detail={([args]) => {
      const [before, after, sizes] = args as [number[], number[], number[]];
      return <>{before.map((was, i) => <span key={i}>{was}→{after[i]} {'of\u00a0' + sizes[i]}<br /></span>)}</>;
    }}>
    <svg className="bells-chart" viewBox={'0 0 132 ' + height} role="img" aria-label={label}>
      <text className="bells-head" x="69" y="8">rescued: old ○ new ●</text>
      {rows.map((row, r) => {
        const top = 13 + r * 20;
        const i = r - 1;
        const district = i >= 0 ? districts[i] : undefined;
        const isNamed = district !== undefined && flagged.includes(i);
        const missed = district !== undefined && named !== undefined && !isNamed && district.fell;
        const from = x(row.was, row.homes);
        const to = x(row.now, row.homes);
        return <g key={r} className={district ? 'bells-row' : 'bells-row town'}>
          <text className="bells-name" x="2" y={top + 7}>{district ? '#' + i : 'town'}</text>
          <text className="bells-homes" x="2" y={top + 14}>{row.homes} homes</text>
          <text className="bells-rate" x="69" y={top + 6}>{percent(row.was, row.homes)}→{percent(row.now, row.homes)}%</text>
          <path className="bells-track" d={'M34 ' + (top + 12) + 'H104'} />
          <path className={'bells-move' + (district?.fell ? ' fell' : '')} d={'M' + from + ' ' + (top + 12) + 'H' + to} />
          <circle className="bells-old" cx={from} cy={top + 12} r="3" />
          <circle className="bells-new" cx={to} cy={top + 12} r="1.9" />
          {isNamed && <g className={'bells-flag tone-' + (district.fell ? 'good' : 'bad')}>
            <path className="bells-pole" d={'M112 ' + (top + 1) + 'v13'} />
            <path d={'M112 ' + (top + 1) + 'l12 3.5-12 3.5z'} />
            {!district.fell && <text x="121" y={top + 16}>false</text>}
          </g>}
          {missed && <g className="bells-flag missed tone-bad">
            <path d={'M112 ' + (top + 14) + 'v-13l12 3.5-12 3.5'} />
            <text x="121" y={top + 16}>missed</text>
          </g>}
          {r === 0 && <path className="bells-rule" d={'M2 ' + (top + 18) + 'H130'} />}
        </g>;
      })}
    </svg>
  </Frame>;
}

export const bells: Replay = {
  score: 'hearings are flagged right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value), 'a list of district numbers');
    if (problem) return problem;
    const { districts, town, wanted } = read(cases[index]);
    const value = check.value as unknown[];
    const fall = (i: number) => 'District ' + i + ' went from ' + percent(districts[i].was, districts[i].homes) + '% to '
      + percent(districts[i].now, districts[i].homes) + '%, ' + moved(districts[i].was, districts[i].now, districts[i].homes) + '.';
    const truth = (wanted.length ? fall(wanted[0]) : 'No district here fell by 10 points.') + ' ' + townLine(town);
    if (check.ok) return truth + ' Your flags match.';
    const missed = wanted.find(i => !value.includes(i));
    if (missed !== undefined) {
      return fall(missed) + ' ' + townLine(town) + ' Your spell did not name district ' + missed + '.';
    }
    const extra = districts.findIndex((d, i) => !d.fell && value.includes(i));
    if (extra >= 0) return fall(extra) + ' That is not a fall of 10 points or more, yet your spell named it.';
    return (wanted.length ? 'The list to send is ' + show(wanted, 40) + ', each fallen district once and in order.'
      : 'No district fell by 10 points, so the list to send is empty.') + ' Your spell sent ' + show(value, 40) + '.';
  },
  View: BellRoad,
};
