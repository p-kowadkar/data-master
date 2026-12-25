import { Frame, Tokens, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Crew = [string, number, number];

function read([[crews, lam], wanted]: Fixture) {
  return { crews: crews as Crew[], lam: Number(lam), wanted: String(wanted) };
}
const score = ([, accuracy, cost]: Crew, lam: number) => accuracy / (1 + lam * cost);
/** A spell's answer only counts as a name when Python sent a string, not a NaN or another value. */
const named = (value: unknown, check?: WorkshopCheck): value is string => typeof value === 'string' && /^['"]/.test(check?.actual ?? '');

/** Crews that would be crowned over the pick: a higher score, or a tie listed earlier. */
function above(crews: Crew[], lam: number, pick: Crew) {
  const mark = score(pick, lam);
  const place = crews.indexOf(pick);
  return crews.filter((crew, i) => score(crew, lam) > mark || (score(crew, lam) === mark && i < place));
}

const X0 = 22;
const X1 = 112;
const Y0 = 14;
const Y1 = 80;

type Box = { l: number; r: number; t: number; b: number };
const touches = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

/** A spot beside each dot where its name covers no other dot, name or stretch of the line. */
function place(dots: { x: number; y: number; text: string }[], blocked: Box[]) {
  const taken: Box[] = [...blocked, ...dots.map(dot => ({ l: dot.x - 3.5, r: dot.x + 3.5, t: dot.y - 3.5, b: dot.y + 3.5 }))];
  return dots.map(dot => {
    const wide = dot.text.length * 3.5;
    const spots = [[0, -5.5, 0], [5.5, 2, 1], [-5.5, 2, -1], [0, 10, 0], [5, -5, 1], [-5, -5, -1], [5, 9, 1], [-5, 9, -1], [0, -13, 0], [0, 17, 0]]
      .map(([dx, dy, side]) => {
        const start = dot.x + dx - (side === 0 ? wide / 2 : side < 0 ? wide : 0);
        const l = Math.max(X0 + 1, Math.min(129 - wide, start));
        const y = dot.y + dy;
        return { x: l, y, box: { l, r: l + wide, t: y - 4.8, b: y + 1.3 } };
      });
    const spot = spots.find(item => item.box.t > 7 && item.box.b < Y1 + 1 && !taken.some(other => touches(item.box, other))) ?? spots[0];
    taken.push(spot.box);
    return spot;
  });
}

function PriceChart(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { crews, lam, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const pick = named(value, check) ? crews.find(crew => crew[0] === value) : undefined;
  const beating = pick ? above(crews, lam, pick) : [];
  const most = Math.max(...crews.map(crew => crew[2])) || 1;
  const low = Math.max(0, Math.min(...crews.map(crew => crew[1])) - .12);
  const high = Math.min(1, Math.max(...crews.map(crew => crew[1])) + .07);
  const px = (cost: number) => X0 + 7 + (X1 - X0 - 7) * cost / most;
  const py = (accuracy: number) => Y1 - (Y1 - Y0) * (accuracy - low) / (high - low);
  // Every point on this line has the pick's score: accuracy = score * (1 + lam * cost).
  let rule = '';
  const crossed: Box[] = [];
  if (pick) {
    const mark = score(pick, lam);
    const slope = mark * lam;
    const reach = (X1 - X0) / (X1 - X0 - 7) * most;
    const from = slope ? Math.max(0, (low - mark) / slope) : 0;
    const to = slope ? Math.min(reach, (high - mark) / slope) : mark >= low && mark <= high ? reach : -1;
    if (from < to) {
      rule = 'M' + px(from) + ' ' + py(mark + slope * from) + 'L' + px(to) + ' ' + py(mark + slope * to);
      for (let i = 0; i <= 60; i++) {
        const cost = from + (to - from) * i / 60;
        const [x, y] = [px(cost), py(mark + slope * cost)];
        crossed.push({ l: x - .6, r: x + .6, t: y - .6, b: y + .6 });
      }
    }
  }
  const names = place(crews.map(crew => ({ x: px(crew[2]), y: py(crew[1]), text: crew[0] })), crossed);
  const tint = (crew: Crew) => crew === pick ? (pick[0] === wanted ? 'good' : 'bad') : beating.includes(crew) ? 'warm' : 'cool';
  const label = 'Crews by cost and accuracy, with lam ' + say(lam) + '. '
    + crews.map(crew => crew[0] + ': accuracy ' + say(crew[1]) + ', cost ' + say(crew[2])
      + (check ? ', score ' + say(score(crew, lam)) : '') + '.').join(' ')
    + (pick ? ' Your spell picked ' + pick[0] + '. ' + (beating.length ? beating.map(crew => crew[0]).join(' and ') + ' should be crowned over it.' : 'No crew beats it.')
      : check ? ' Your spell named no crew here.' : ' Cast to draw the line through your pick.');
  return <Frame {...props} label="Contests" keys="Dashed line: everything that scores the same as your pick. A crew above it scores higher."
    detail={([args]) => <>{(args[0] as Crew[]).map(([who, accuracy, cost]) => who + ' ' + say(accuracy) + ' for ' + say(cost)).join(', ')}<br />lam {say(Number(args[1]))}</>}>
    <svg className="ra3-price" viewBox="0 0 130 100" role="img" aria-label={label}>
      <path className="ra3-axis" d={'M' + X0 + ' ' + (Y0 - 4) + 'V' + Y1 + 'H128'} />
      <text x="2" y="6">accuracy</text>
      <text x="128" y="6" textAnchor="end">lam {say(lam)}</text>
      <text x={X0 - 2} y={Y0 + 2} textAnchor="end">{say(+high.toFixed(2))}</text>
      <text x={X0 - 2} y={Y1} textAnchor="end">{say(+low.toFixed(2))}</text>
      <text x={px(0)} y={Y1 + 8} textAnchor="middle">0</text>
      <text x={px(most)} y={Y1 + 8} textAnchor="middle">{say(most)}</text>
      <text x="66" y={Y1 + 17} textAnchor="middle">cost per dispatch</text>
      {rule && <g className={pick![0] === wanted ? 'tone-good' : 'tone-bad'}><path className="ra3-rule" d={rule} /></g>}
      {crews.map((crew, i) => <g key={i} className={'tone-' + tint(crew)}>
        {(crew === pick || beating.includes(crew)) && <circle className="ra3-halo" cx={px(crew[2])} cy={py(crew[1])} r="4.6" />}
        <circle cx={px(crew[2])} cy={py(crew[1])} r="2.6" />
        <text className="ra3-name" x={names[i].x} y={names[i].y}>{crew[0]}</text>
      </g>)}
    </svg>
    {check && <Tokens label={'Scores: ' + crews.map(crew => crew[0] + ' ' + say(score(crew, lam))).join(', ') + '.'}
      rows={[{ name: 'score after cost', items: crews.map(crew => ({ text: crew[0], sub: say(score(crew, lam)), tone: tint(crew), mark: crew === pick })) }]} />}
  </Frame>;
}

export const priceLine: Replay = {
  score: 'contests are judged right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => named(value, check), 'a crew’s name');
    if (problem) return problem;
    const { crews, lam, wanted } = read(cases[index]);
    const best = crews.find(crew => crew[0] === wanted)!;
    const truth = 'With lam ' + say(lam) + ', ' + wanted + ' wins with a score of ' + say(score(best, lam)) + '.';
    if (check.ok) return truth + ' Your spell named it.';
    const pick = crews.find(crew => crew[0] === check.value);
    if (!pick) return truth + ' No crew here is called ' + show(check.value, 16) + '.';
    if (score(pick, lam) === score(best, lam)) return truth + ' Your pick, ' + pick[0] + ', ties it, but a tie goes to the crew listed first.';
    return truth + ' Your pick, ' + pick[0] + ', scores ' + say(score(pick, lam)) + ': accuracy ' + say(pick[1]) + ' divided by ' + say(1 + lam * pick[2]) + '.';
  },
  View: PriceChart,
};
