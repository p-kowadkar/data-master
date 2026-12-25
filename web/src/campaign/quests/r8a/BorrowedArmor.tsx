import { list, num } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Scene, blank, close, count, drawn, fmtAll, nearly, seen, unreadable } from './shared';

type Traveler = [number[], boolean];
const dot = (p: number[], q: number[]) => p.reduce((sum, value, i) => sum + value * q[i], 0);

function read([args, wanted]: Fixture) {
  const [base, b, a, travelers] = args as [number[][], number[], number[], Traveler[]];
  return { base, b, a, travelers, wanted: wanted as number[][] };
}
/** A reply as numbers, or null when it is not one number per row of weights. */
function replyOf(raw: unknown, rows: number) {
  const values = list(raw).map(num);
  return values.length === rows && values.every(value => !Number.isNaN(value)) ? values : null;
}
const matches = (got: number[] | null, wanted: number[]) => !!got && got.every((value, i) => close(value, wanted[i]));

/** How many copies of the armor a reply carries: base + k × armor. Null when no whole k explains it. */
function copies({ base, b, a }: ReturnType<typeof read>, [x, worn]: Traveler, reply: number[] | null) {
  if (!reply) return null;
  const plain = base.map(row => dot(row, x));
  const push = b.map(lift => lift * dot(a, x));
  const found = push.findIndex(value => value !== 0);
  const k = found < 0 ? Number(worn) : Math.round((reply[found] - plain[found]) / push[found]);
  return reply.every((value, i) => Math.abs(value - plain[i] - k * push[i]) < 1e-6) ? k : null;
}
const carried = (k: number) => k === 0 ? 'no armor' : k === 1 ? 'one set of armor' : k < 0 ? 'the armor taken away' : k + ' sets of armor';
/** The same, short enough to sit after a reply. */
const tag = (k: number) => k === 0 ? 'no armor' : k < 0 ? 'armor removed' : count(k, 'set');

/** A traveler in pixel armor. Every extra set adds another gold shell. */
function Figure({ k, y }: { k: number | null; y: number }) {
  return <g transform={'translate(14 ' + y + ')'}>
    <path className="r8a-skin" d="M-3 4h6v6h-6z" />
    <path className="r8a-cloth" d="M-4.5 11h9v9h-9zM-4 20h3v4h-3zM1 20h3v4h-3z" />
    {k !== null && k > 0 && <path className="r8a-gold" d="M-4 2h8v3h-8zM-5 11h10v3h-10zM-3.500 14h7v5h-7z" />}
    {k !== null && k > 1 && <path className="r8a-shell" d="M-7 1h14v24h-14z" />}
    {k !== null && k > 2 && <path className="r8a-shell" d="M-9.500-.500h19v27h-19z" />}
    {k !== null && k < 0 && <path className="r8a-hole" d="M-5 11h10v8h-10z" />}
    {k === null && <text className="r8a-warm" y="18" textAnchor="middle">?</text>}
  </g>;
}

function Gate(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const scroll = read(cases[selected]);
  const { base, travelers, wanted } = scroll;
  const check = checks?.[selected];
  const rows = travelers.map((traveler, i) => {
    const raw = list(drawn(check))[i];
    const reply = replyOf(raw, base.length);
    return { traveler, raw, reply, right: matches(reply, wanted[i]), k: check ? copies(scroll, traveler, reply) : Number(traveler[1]) };
  });
  const said = (raw: unknown, reply: number[] | null) => reply ? fmtAll(reply) : raw === undefined ? 'nothing' : seen(raw, 18);
  const heard = ({ raw, reply, k }: typeof rows[number]) => raw === undefined ? ' No reply to read.'
    : !reply ? ' The reply is ' + seen(raw, 18) + ', not a list of ' + base.length + ' numbers.'
      : ' The reply is ' + fmtAll(reply) + ', which is ' + (k === null ? 'not the base plus a whole number of armor sets.' : 'the base with ' + carried(k) + '.');
  const label = (check ? 'Travelers in order. ' : 'Travelers waiting at the gate. Nothing is cast yet. ') + rows.map((row, i) =>
    'Traveler ' + (i + 1) + ' brings ' + fmtAll(row.traveler[0]) + ' and asks for ' + (row.traveler[1] ? 'armor' : 'no armor') + '.'
    + (check ? heard(row) + (row.right ? '' : ' It should be ' + fmtAll(wanted[i]) + '.') : '')).join(' ');
  const height = travelers.length * 30 + 2;
  return <Scene {...props} label="Gate queues"
    keys={check ? 'Gold armor shows what each reply carries, worked out from its numbers. A box around it is an extra set.' : 'Gold armor marks a traveler who asks for it.'}
    detail={fixture => <>{read(fixture).travelers.map(([x, worn], i) => <span className="r8a-line" key={i}>{fmtAll(x)} · {worn ? 'armor' : 'plain'}</span>)}</>}
    verdict={(fixture, result) => {
      const none = blank(result);
      if (none || !result) return none;
      if (result.ok) return 'All replies right';
      const want = read(fixture).wanted;
      if (list(result.value).length !== want.length) return 'Wrong count';
      const off = want.filter((reply, i) => !matches(replyOf(list(result.value)[i], reply.length), reply)).length;
      return off ? count(off, 'reply', 'replies') + ' off' : 'Wrong shape';
    }}>
    <svg className="r8a-svg" viewBox={'0 0 120 ' + (height + 1)} role="img" aria-label={label}>
      <rect className="r8a-bg" x=".5" y=".5" width="119" height={height} rx="4" />
      {rows.map((row, i) => {
        const y = 2 + i * 30;
        const line = 'reply ' + said(row.raw, row.reply);
        const extra = !row.right && row.k !== null ? ' · ' + tag(row.k) : '';
        return <g key={i}>
          {i > 0 && <path className="r8a-axis" d={'M4 ' + (y - 1) + 'H116'} />}
          <Figure k={row.k} y={y} />
          <text className="r8a-soft" x="27" y={y + 8}>{i + 1} · x = {fmtAll(row.traveler[0])} · {row.traveler[1] ? 'armor' : 'plain'}</text>
          <text className={'r8a-value' + (!check ? '' : row.right ? ' good' : ' bad')} x="27" y={y + 17}>
            {check ? line + (line.length + extra.length <= 32 ? extra : '') : 'no reply yet'}
          </text>
          {check && !row.right && <text className="r8a-value" x="27" y={y + 26}>needs {fmtAll(wanted[i])}</text>}
          {check && row.right && row.k !== null && <text className="r8a-soft" x="27" y={y + 26}>{carried(row.k)}</text>}
        </g>;
      })}
    </svg>
  </Scene>;
}

export const armor: Replay = {
  score: 'queues answered right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unreadable(check, 'a list of replies, one per traveler');
    if (problem) return problem;
    const scroll = read(cases[index]);
    const { base, travelers, wanted } = scroll;
    const got = list(check.value);
    if (check.ok) return 'Every reply is the frozen base, with the armor added only for travelers who asked for it.';
    if (got.length !== travelers.length) return 'There ' + (travelers.length === 1 ? 'is 1 traveler' : 'are ' + travelers.length + ' travelers')
      + ' here and your spell sent back ' + count(got.length, 'reply', 'replies') + '. Return one reply for each, in order.';
    const i = wanted.findIndex((reply, t) => !matches(replyOf(got[t], base.length), reply));
    if (i < 0) return 'Return one list of numbers for each traveler, in order.';
    const [, worn] = travelers[i];
    const reply = replyOf(got[i], base.length);
    const k = copies(scroll, travelers[i], reply);
    const start = 'Traveler ' + (i + 1) + ' asked for ' + (worn ? 'the armor' : 'no armor') + ', so the reply should be ' + fmtAll(wanted[i])
      + '. Yours is ' + (reply ? fmtAll(reply) : seen(got[i]));
    if (!reply) return start + (list(got[i]).length === base.length ? ', and every entry has to be a finite number.'
      : ', and it needs ' + count(base.length, 'number') + ', one per row.');
    const near = nearly(reply, wanted[i]);
    if (near) return start + '.' + near;
    if (k === null || k === Number(worn)) return start + '.';
    return start + ': that is the base with ' + carried(k) + '.';
  },
  View: Gate,
};
