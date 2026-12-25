import { Frame, answer, list, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const PITCH = 27;
const ROW = 36;
const LEFT = 15;

function read([[travellers, decay], wanted]: Fixture) {
  return { travellers: travellers as number[][], decay: Number(decay), wanted: wanted as number[] };
}
// The same tolerance as the checker, so a number is never called right here and wrong there.
const same = (got: unknown, want: number) => Math.abs(num(got) - want) <= Math.max(1e-8, 1e-7 * Math.abs(want));
/** The checker passes on at most this many entries of a list. */
const counted = (sent: unknown[]) => (sent.length >= 64 ? '64 or more slates' : sent.length + (sent.length === 1 ? ' slate' : ' slates'));
const spaced = (heard: number[]) => heard.map(say).join(', ');

/** Three decimals can hide a difference the checker sees, so say that rather than "4, not 4". */
const reading = (got: unknown, want: number) => show(got, 10) === say(want) ? 'very slightly off ' + say(want) : show(got, 10);

/** The true slate after every post. */
function slates(heard: number[], decay: number) {
  let slate = 0;
  return heard.map(value => slate = decay * slate + value);
}

// To see the slate at every post, the spell is run again on each night cut short there. A first
// post is also run with nobody ahead of it, which shows whether an earlier traveller leaks in.
function plan(fixture: Fixture) {
  const { travellers, decay } = read(fixture);
  return travellers.flatMap((heard, t) => [
    ...heard.map((_, i) => ({ key: t + ':' + i, args: [[...travellers.slice(0, t), heard.slice(0, i + 1)], decay] })),
    ...(t && heard.length ? [{ key: 'alone' + t, args: [[heard.slice(0, 1)], decay] }] : []),
  ]);
}

/** What the player's spell holds at each post, read back from those extra runs. */
function held(cases: Fixture[], selected: number, painted?: WorkshopCheck[]) {
  const start = cases.slice(0, selected).reduce((sum, fixture) => sum + plan(fixture).length, 0);
  const keys = plan(cases[selected]).map(step => step.key);
  // A run counts only if it gave one slate for each traveller in it. Otherwise entry number
  // `slot` may not be that traveller's slate at all.
  const at = (key: string, slot: number) => {
    const i = keys.indexOf(key);
    const sent = i < 0 ? [] : list(painted?.[start + i]?.value);
    return sent.length === slot + 1 ? sent[slot] : undefined;
  };
  return {
    post: (t: number, i: number) => at(t + ':' + i, t),
    leaked: (t: number) => {
      const here = at(t + ':0', t);
      const alone = at('alone' + t, 0);
      return here !== undefined && alone !== undefined && show(here) !== show(alone);
    },
  };
}

function Watch(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { travellers, decay, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const sent = Array.isArray(value) ? value as unknown[] : undefined;
  const yours = held(cases, selected, painted);
  const columns = Math.max(3, ...travellers.map(heard => heard.length));
  const end = LEFT + columns * PITCH;
  const width = end + 35;
  const tally = sent && sent.length !== travellers.length && travellers.length
    ? 'Your list has ' + counted(sent) + ', not ' + travellers.length + '.' : '';
  const height = 11 + Math.max(1, travellers.length) * ROW + (tally ? 9 : 0);
  const top = Math.max(1, ...travellers.flatMap(heard => slates(heard, decay)).map(Math.abs));
  const final = (t: number) => !sent ? '?' : t < sent.length ? show(sent[t], 6) : 'none';
  const tone = (got: unknown, want: number) => got === undefined ? 'dim' : same(got, want) ? 'good' : 'bad';
  const center = (i: number) => LEFT + i * PITCH + 12;
  const label = 'Night watch with decay ' + say(decay) + '. ' + (travellers.length ? travellers.map((heard, t) =>
    'Traveller ' + (t + 1) + (heard.length ? ' is heard as ' + spaced(heard) : ' passes no posts') + ' and should end with ' + say(wanted[t])
    + (check ? ', your spell gives ' + final(t) : '') + (yours.leaked(t) ? ', with an earlier traveller leaking in' : '')).join('. ') + '.'
    : 'Nobody passed tonight, so the list should be empty.') + (tally && ' ' + tally)
    + (check ? '' : ' Cast to see your slates.');
  return <Frame {...props} label="Nights" wide keys="The number above each box is what that post hears. The box is the slate your spell holds after it."
    detail={([[all, keep]]) => <>decay {String(keep)}<br />{(all as number[][]).length
      ? (all as number[][]).map(heard => '[' + heard.join(' ') + ']').join(' ') : 'nobody'}</>}>
    <svg className="watch-row" viewBox={'0 0 ' + width + ' ' + height} style={{ maxWidth: width * 2.5 }} role="img" aria-label={label}>
      {Array.from({ length: columns }, (_, i) => <text className="watch-head" key={i} x={center(i)} y="6">post {i + 1}</text>)}
      <text className="watch-head" x={end + 18} y="6">final</text>
      {!travellers.length && <>
        <text className="watch-heard" x={width / 2 - 14} y="28">Nobody passed tonight.</text>
        <text x={end + 18} y="28">{sent ? (sent.length ? show(sent, 8) : '[ ]') : '?'}</text>
      </>}
      {travellers.map((heard, t) => {
        const y = 11 + t * ROW;
        const truth = slates(heard, decay);
        const got = sent ? sent[t] : undefined;
        const ending = !check ? 'dim' : same(got, wanted[t]) ? 'good' : 'bad';
        // A leak comes from the latest traveller who passed a post, not from an empty night.
        const from = travellers.slice(0, t).map(night => night.length > 0).lastIndexOf(true);
        const before = center(Math.max(0, (travellers[from]?.length ?? 1) - 1));
        return <g key={t}>
          <text className="watch-head" x="6" y={y + 18}>#{t + 1}</text>
          {yours.leaked(t) && from >= 0 && <>
            <path className="watch-leak" d={'M' + (before - 11) + ' ' + (11 + from * ROW + 19) + 'C' + (before - 20) + ' ' + (y - 5) + ' ' + center(0) + ' ' + (y - 13) + ' ' + center(0) + ' ' + (y + 5)} />
            <path className="watch-leak-tip" d={'M' + center(0) + ' ' + (y + 9) + 'l-2.4-4.4h4.8z'} />
          </>}
          {!heard.length && <text className="watch-heard" x={center(1)} y={y + 18}>passed no posts</text>}
          {heard.map((sound, i) => {
            const mine = yours.post(t, i);
            const x = center(i);
            return <g key={i}>
              <text className={'watch-heard' + (sound ? ' loud' : '')} x={x + (!i && yours.leaked(t) ? 8 : 0)} y={y + 6}>{say(sound)}</text>
              {i > 0 && <><path className="watch-pass" d={'M' + (x - 16) + ' ' + (y + 15.5) + 'h3'} />
                <path className="watch-tip" d={'M' + (x - 11) + ' ' + (y + 15.5) + 'l-3.4-2.4v4.8z'} /></>}
              <g className={'watch-slate tone-' + tone(mine, truth[i])}>
                <rect className="watch-bed" x={x - 11} y={y + 9} width="22" height="13" rx="2" />
                {Math.abs(num(mine)) > 0 && <rect className="watch-glow" x={x - 11} y={y + 9} width="22" height="13" rx="2"
                  fillOpacity={.5 * Math.min(1, Math.abs(num(mine)) / top)} />}
                <text x={x} y={y + 18}>{mine === undefined ? '?' : show(mine, 6)}</text>
              </g>
              {mine !== undefined && !same(mine, truth[i]) && <text className="watch-need" x={x} y={y + 29}>needs {say(truth[i])}</text>}
            </g>;
          })}
          <g className={'watch-slate tone-' + ending}>
            <rect className="watch-bed" x={end + 3} y={y + 7} width="30" height="17" rx="2" />
            <text x={end + 18} y={y + 18}>{final(t)}</text>
          </g>
          {ending === 'bad' && <text className="watch-need" x={end + 18} y={y + 31}>needs {say(wanted[t])}</text>}
        </g>;
      })}
      {tally && <text className="watch-tally" x={width / 2} y={height - 3}>{tally}</text>}
    </svg>
  </Frame>;
}

export const watch: Replay = {
  score: 'nights tallied right.',
  samples: cases => cases.flatMap(fixture => plan(fixture).map(step => step.args)),
  // The delayed horn, then a quiet first post for the next traveller.
  showcase: 3,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return the final slates as a list.';
    const problem = unusable(check, Array.isArray, 'a list of final slates, one for each traveller');
    if (problem) return problem;
    const { travellers, decay, wanted } = read(cases[index]);
    const truth = travellers.length
      ? 'With decay ' + say(decay) + ', the final slates should be ' + show(wanted, 40) + '.'
      : 'Nobody passed, so there are no slates and the list is empty.';
    if (check.ok) return truth + ' Your Watch agrees.';
    const sent = check.value as unknown[];
    if (sent.length !== travellers.length) {
      return truth + ' There ' + (travellers.length === 1 ? 'is 1 traveller' : 'are ' + travellers.length + ' travellers')
        + ' and your spell sent ' + counted(sent) + '.';
    }
    const t = Math.max(0, wanted.findIndex((slate, i) => !same(sent[i], slate)));
    const heard = travellers[t] ?? [];
    const who = 'traveller ' + (t + 1);
    const yours = held(cases, index, painted);
    const due = slates(heard, decay);
    const post = due.findIndex((slate, i) => yours.post(t, i) !== undefined && !same(yours.post(t, i), slate));
    const fault = yours.leaked(t) && !same(yours.post(t, 0), due[0])
      ? 'At the first post for ' + who + ' your slate reads ' + reading(yours.post(t, 0), due[0]) + ', but it should read ' + say(due[0]) + ': an earlier traveller leaked in.'
      : post >= 0 ? 'For ' + who + ', the slate after post ' + (post + 1) + ' should read ' + say(due[post]) + ' and yours reads ' + reading(yours.post(t, post), due[post]) + '.'
        : !heard.length ? 'Traveller ' + (t + 1) + ' passed no posts, so that slate is 0, not ' + reading(sent[t], 0) + '.'
          : 'For ' + who + ', the slate should end at ' + say(wanted[t] ?? 0) + ' and yours ends ' + reading(sent[t], wanted[t] ?? 0) + '.';
    return truth + ' ' + fault;
  },
  View: Watch,
};
