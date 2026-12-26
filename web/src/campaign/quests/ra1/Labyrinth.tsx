import { Tokens, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Layout, clip, plural } from './shared';

type Routes = Record<string, string | null>;
function read([[routes, start, budget], wanted]: Fixture) {
  const [status, trail] = wanted as [string, string[]];
  return { routes: routes as Routes, start: String(start), budget: Number(budget), status, trail };
}
/** The [status, trail] pair a spell sent, or undefined when it sent something else. */
function report(check?: WorkshopCheck) {
  const value = check?.value;
  return Array.isArray(value) && value.length === 2 && Array.isArray(value[1]) && check?.actual?.startsWith('[')
    ? { status: value[0] as unknown, trail: value[1] as unknown[] } : undefined;
}
const name = (item: unknown) => typeof item === 'string' ? clip(item, 8) : show(item, 8);

/** A case's route in initials. It tells apart cards that share a start and a budget. */
function chain(routes: Routes, start: string) {
  const path = [start];
  for (let next = routes[start]; next; next = routes[next]) {
    const again = path.includes(next);
    path.push(next);
    if (again) break;
  }
  return path.map(scout => scout[0]).join('›');
}

/** Scouts in the order the ticket would reach them, set around a circle. */
function places(routes: Routes, start: string) {
  const order: string[] = [];
  for (let here: string | null = start; here && !order.includes(here); here = routes[here]) order.push(here);
  order.push(...Object.keys(routes).filter(scout => !order.includes(scout)));
  return new Map(order.map((scout, i): [string, [number, number]] => {
    if (order.length < 3) return [scout, [order.length === 1 ? 60 : 30 + 60 * i, 48]];
    const angle = Math.PI + i * 2 * Math.PI / order.length;
    return [scout, [60 + 36 * Math.cos(angle), 46 + 31 * Math.sin(angle)]];
  }));
}

/** An arrow from one scout to the next, bowed so that a pair can point both ways. */
function way(from: [number, number], to: [number, number]) {
  if (from === to) {
    const [x, y] = from;
    return { d: 'M' + (x - 6) + ' ' + (y - 9) + 'C' + (x - 20) + ' ' + (y - 34) + ' ' + (x + 20) + ' ' + (y - 34) + ' ' + (x + 7) + ' ' + (y - 11),
      tip: [x + 7, y - 11], angle: 118, mid: [x, y - 28] };
  }
  const bend = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * .18, (from[1] + to[1]) / 2 - (to[0] - from[0]) * .18];
  const toward = (end: [number, number], far: number) => {
    const length = Math.hypot(bend[0] - end[0], bend[1] - end[1]) || 1;
    return [end[0] + (bend[0] - end[0]) / length * far, end[1] + (bend[1] - end[1]) / length * far];
  };
  const a = toward(from, 11);
  const b = toward(to, 12.5);
  return { d: 'M' + a.join(' ') + 'Q' + bend.join(' ') + ' ' + b.join(' '), tip: b,
    angle: Math.atan2(b[1] - bend[1], b[0] - bend[0]) * 180 / Math.PI,
    mid: [(a[0] + 2 * bend[0] + b[0]) / 4, (a[1] + 2 * bend[1] + b[1]) / 4] };
}

function InfiniteLabyrinth(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { routes, start, budget } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = report(check);
  const at = places(routes, start);
  const held = mine?.trail ?? [];
  const visits = (scout: string) => held.flatMap((item, i) => item === scout ? [i + 1] : []);
  const used = (from: string, to: string) => held.filter((item, i) => item === from && held[i + 1] === to).length;
  const plan = 'Routes: ' + Object.entries(routes).map(([from, to]) => to === null ? from + ' settles it'
    : from + ' hands to ' + (to === from ? 'itself' : to)).join(', ') + '. The ticket starts with ' + start
    + ' and at most ' + plural(budget, 'scout') + ' may hold it.';
  const state = !check ? ' The ticket has not moved yet.' : !mine ? ' Your spell sent no trail to draw.'
    : ' Your status is ' + show(mine.status, 10) + ' and your trail is ' + (held.slice(0, 12).map(name).join(', ') || 'empty')
      + (held.length > 12 ? ' and more, ' + held.length + ' in all' : '') + '.';
  const chips: Chip[] = held.map((item, i) => {
    const again = held.slice(0, i).includes(item);
    return { text: name(item), sub: again ? 'again' : String(i + 1), tone: again ? 'bad' : check?.ok ? 'good' : 'warm' };
  });
  return <Layout {...props} label="Labyrinths" detail={fixture => <>{chain(read(fixture).routes, read(fixture).start)}<br />budget {read(fixture).budget}</>}
    verdict={(fixture, result) => {
      const { status } = read(fixture);
      if (!result) return 'Needs ' + status;
      if (result.ok) return status;
      const sent = report(result);
      return !sent ? 'No report' : sent.status === status ? 'Wrong trail' : 'Sent ' + show(sent.status, 10);
    }}
    keys="The gold ticket marks the start, a double ring a scout who settles it. Badges count the holds in your trail. Cards show the route by initials.">
    <svg className="ra1-art" role="img" aria-label={plan + state}
      viewBox={at.size === 1 ? '0 16 120 46' : at.size === 2 ? '0 28 120 36' : '0 0 120 92'}>
      {Object.entries(routes).map(([from, to]) => {
        if (to === null) return null;
        const laps = used(from, to);
        const line = way(at.get(from)!, at.get(to)!);
        return <g key={from} className={'tone-' + (laps > 1 ? 'bad' : laps ? 'warm' : mine ? 'dim' : 'cool')}>
          <path className="ra1-way" d={line.d} />
          <path className="ra1-way-head" d="M2 0-4-3.4-4 3.4z" transform={'translate(' + line.tip.join(' ') + ') rotate(' + line.angle + ')'} />
        </g>;
      })}
      {[...at].map(([scout, [x, y]]) => {
        const seen = visits(scout);
        const badge = seen.length > 1 ? '×' + seen.length : String(seen[0]);
        // The badge hangs on the far side from the middle, where no arrow runs. A loop takes the top.
        const [dx, dy] = at.size < 3 ? [x > 60 || at.size === 1 ? 1 : -1, 0] : routes[scout] === scout ? [0, 1] : [x - 60, y - 46];
        const reach = 13 / (Math.hypot(dx, dy) || 1);
        const bx = Math.max(6, Math.min(114, x + dx * reach)) - x;
        const by = Math.max(5, Math.min(87, y + dy * reach)) - y;
        return <g key={scout} transform={'translate(' + x + ' ' + y + ')'}>
          <circle className={'ra1-scout tone-' + (seen.length > 1 ? 'bad' : seen.length ? 'warm' : 'cool')} r="10.5" />
          {routes[scout] === null && <circle className="ra1-settles" r="13" />}
          <text className="ra1-name" y="2.6">{clip(scout, 4)}</text>
          {scout === start && <path className="ra1-ticket" d="M-16-13h11v3a2 2 0 0 0 0 3v3h-11v-3a2 2 0 0 0 0-3z" />}
          {seen.length > 0 && <g className={'ra1-badge tone-' + (seen.length > 1 ? 'bad' : 'warm')}>
            <rect x={bx - 5.5} y={by - 4.5} width="11" height="9" rx="4.5" />
            <text x={bx} y={by + 2.1}>{badge}</text>
          </g>}
        </g>;
      })}
    </svg>
    <Tokens label={!mine ? 'No trail yet.' : 'Your trail: ' + (held.slice(0, 32).map(name).join(', ') || 'empty') + '. Status ' + show(mine.status, 10) + '.'}
      rows={[{ name: mine ? 'your trail, status ' + show(mine.status, 10) : 'your trail', items: chips, empty: !check ? 'not cast yet' : 'nothing' }]} />
  </Layout>;
}

export const labyrinth: Replay = {
  score: 'tickets are stopped right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!report(check), 'a list [status, trail], with trail itself a list');
    if (problem) return problem;
    const { routes, budget, status, trail } = read(cases[index]);
    const last = trail[trail.length - 1];
    const next = routes[last];
    const path = trail.length > 1 ? 'The ticket goes ' + trail.join(', ') + '. ' : 'The ticket starts with ' + last + '. ';
    const truth = path + (status === 'done' ? last + ' settles it: done.'
      : status === 'loop' ? last + (next === last ? ' would hand it straight back to ' + last + ': loop.'
        : ' would hand it to ' + next + ', who has held it: loop.')
        : next + ' is new, but the budget of ' + plural(budget, 'holder') + ' is used up: budget.');
    if (check.ok) return truth + ' Your spell reports just that.';
    const mine = report(check)!;
    const twice = mine.trail.find((item, i) => mine.trail.indexOf(item) < i);
    if (twice !== undefined) return truth + ' Your trail lists ' + show(twice, 10) + ' twice, and your status is ' + show(mine.status, 10) + '.';
    if (mine.status !== status) return truth + ' Yours says ' + show(mine.status, 10) + '.';
    return truth + ' Your trail is ' + show(mine.trail, 40) + '.';
  },
  View: InfiniteLabyrinth,
};
