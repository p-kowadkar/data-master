import { Frame, answer, list, num, say, show, unusable } from '../../kit';
import { printed } from '../../replay';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
/** A number short enough to sit under a word, however large a spell makes it. */
const short = (x: number) => !Number.isFinite(x) ? '?' : Math.abs(x) >= 1e4 ? x.toExponential(0).replace(/-/g, '−') : say(x);
const plural = (count: number, noun: string) => say(count) + ' ' + noun + (count === 1 ? '' : 's');

// Phase one: how much of a caller's cache still holds, and the values a fresh reading would make.

type Stored = Record<string, [string[], number[]]>;
type Weights = Record<string, number>;
function readTape([args, wanted]: Fixture) {
  const [caller, prefix, cache, weight] = args as [string, string[], Stored, Weights];
  const [own, saved] = has(cache, caller) ? cache[caller] : [undefined, [] as number[]];
  const others = Object.entries(cache).filter(([name]) => name !== caller).map(([name, [words]]) => [name, words] as const);
  let total = 0;
  const fresh = prefix.map(word => total += weight[word]);
  return { caller, prefix, weight, own, saved, others, fresh, wanted: (wanted as [number, number[]])[0] };
}
/** The count and the values the spell sent. A set arrives as a list too, so the type name has to rule it out. */
function sentReuse(check?: WorkshopCheck) {
  const pair = check?.actual?.includes('A value of type') ? [] : list(answer(check));
  return pair.length === 2 ? { got: num(pair[0]), made: Array.isArray(pair[1]) ? pair[1].map(num) : undefined } : { got: NaN };
}
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
function reuseStory({ caller, prefix, own, wanted }: ReturnType<typeof readTape>) {
  if (!own) return caller + ' has no cache yet, so nothing can be reused.';
  if (wanted < own.length && wanted < prefix.length) {
    return 'The first change is at word ' + (wanted + 1) + ', where ' + own[wanted] + ' became ' + prefix[wanted]
      + ', so ' + (wanted ? 'only ' + plural(wanted, 'position') : 'nothing') + ' can be reused.';
  }
  return 'The two agree until one of them ends, so ' + plural(wanted, 'position') + ' can be reused.';
}

function Tapes(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const tape = readTape(cases[selected]);
  const { caller, prefix, own, saved, others, fresh, wanted } = tape;
  const check = checks?.[selected];
  const { got, made } = sentReuse(check);
  const claim = Number.isInteger(got) && got >= 0 ? Math.min(got, prefix.length) : undefined;
  const longest = Math.max(prefix.length, own?.length ?? 0, ...others.map(([, words]) => words.length), 1);
  const slot = Math.min(22, 118 / longest);
  const x = (i: number) => 6 + i * slot;
  const changed = !!own && wanted < Math.min(own.length, prefix.length);
  const box = (text: string, i: number, y: number, style: string, high = 12) => <g key={i} className={style}>
    <rect x={x(i) + .6} y={y} width={slot - 1.2} height={high} rx="2" />
    <text x={x(i) + slot / 2} y={y + high / 2 + 2} textLength={text.length * 3.2 > slot - 3 ? slot - 3 : undefined}
      lengthAdjust="spacingAndGlyphs">{text}</text>
  </g>;
  const under = (values: number[], y: number, tone = (_: number) => '') => values.map((value, i) =>
    <text key={i} className={'r7a-value' + tone(i)} x={x(i) + slot / 2} y={y}>{short(value)}</text>);
  const label = (own ? 'Cached for ' + caller + ': ' + (own.join(' ') || 'nothing') + ', with values ' + saved.map(say).join(', ') + '. ' : caller + ' has no cache. ')
    + 'New request: ' + prefix.join(' ') + '. A fresh reading makes values ' + fresh.map(say).join(', ') + '. '
    + reuseStory(tape) + ' '
    + others.map(([name, words]) => name + ' has a separate cache: ' + words.join(' ') + '.').join(' ')
    + (!check ? ' Not cast yet.' : Number.isNaN(got) ? ' Your spell gave no count.' : ' Your spell reuses ' + say(got) + '.')
    + (made ? ' Its values are ' + (made.map(short).join(', ') || 'none') + '.' : '');
  const height = 85 + others.length * 19;

  return <Frame {...props} label="Callers"
    keys="Teal words can be reused, blue ones need new work, coral ones you reused by mistake. The numbers under a word are its value: needed, then yours."
    detail={([args]) => <>{String(args[0])} asks<br />{(args[1] as string[]).join(' ')}</>}>
    <svg className="r7a-tapes" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <text className="r7a-start" x="6" y="6">{own ? 'cached for ' + caller : caller + ': nothing cached'}</text>
      {own?.map((text, i) => box(text, i, 8.5, 'r7a-old'))}
      {own && under(saved, 26)}
      {own && prefix.slice(0, own.length).map((text, i) => {
        const mid = x(i) + slot / 2;
        const same = own[i] === text;
        return same
          ? <path key={i} className={'r7a-link' + (i < wanted ? '' : ' stale')} d={'M' + mid + ' 28V33'} />
          : <path key={i} className="r7a-break" d={'M' + (mid - 2.2) + ' 28.500l4.400 4.400m0-4.400-4.400 4.400'} />;
      })}
      {prefix.map((text, i) => box(text, i, 34,
        i < wanted ? 'r7a-keep' : claim !== undefined && i < claim ? 'r7a-stale' : 'r7a-redo'))}
      {changed && <path className="r7a-bite" d={'M' + x(wanted) + ' 8l-2 5 4 5-4 5 4 5-4 5 4 5-4 5 2 5'} />}
      {claim !== undefined && <path className={check?.ok ? 'r7a-claim' : 'r7a-claim missed'}
        d={claim ? 'M' + (x(0) + .6) + ' 47.500v3h' + Math.max(1, claim * slot - 1.2) + 'v-3' : 'M' + (x(0) + .6) + ' 47.500v5'} />}
      {under(fresh, 57)}
      {made && under(made.slice(0, longest), 66, i => i < fresh.length && close(made[i], fresh[i]) ? ' right' : ' missed')}
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y="78">
        {!check ? 'the new request is waiting' : Number.isNaN(got) || !made ? 'no count and values came back'
          : !Number.isInteger(got) ? 'that is not a whole count' : got < 0 ? 'a count cannot be negative'
            : got > prefix.length ? 'more than the request holds'
              : check.ok ? 'reused ' + got + ', same values as fresh'
                : got === wanted ? 'right count, wrong values' : 'you reuse ' + got + ', not ' + wanted}
      </text>
      {others.map(([name, words], row) => <g key={name} transform={'translate(0 ' + (87 + row * 19) + ')'}>
        <text className="r7a-start r7a-soft" x="6" y="4">{name}’s cache, not {caller}’s</text>
        {words.map((text, i) => box(text, i, 6, 'r7a-other', 9))}
      </g>)}
    </svg>
  </Frame>;
}

export const reuse: Replay = {
  score: 'requests are answered from the right cache.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value) && value.length === 2, 'a pair: [number reused, values]');
    if (problem) return problem;
    const tape = readTape(cases[index]);
    const { prefix, weight, saved, fresh, wanted } = tape;
    const told = reuseStory(tape);
    if (check.ok) return told + ' Yours agrees, and its values match a fresh reading.';
    const { got, made } = sentReuse(check);
    if (Number.isNaN(got) || !made) return told + ' Yours sent ' + printed(check) + '. Return a count, then a plain list of values.';
    if (got < 0) return told + ' Yours says ' + say(got) + ', and a count cannot be negative.';
    if (got > prefix.length) return told + ' Yours says ' + say(got) + ', more than the whole request holds.';
    if (got > wanted) return told + ' Yours reuses ' + say(got) + ', so it trusts values that do not belong to this request.';
    if (got < wanted) return told + ' Yours reuses only ' + say(got) + ', so it redoes work it already had.';
    if (made.length !== prefix.length) return told + ' The request has ' + plural(prefix.length, 'word') + ' and yours sends ' + plural(made.length, 'value') + '. Send one for each word.';
    const at = fresh.findIndex((value, i) => !close(made[i], value));
    if (at < 0) return told + ' Yours has the right values. Send them back as one plain list.';
    let total = 0;
    const restarted = prefix.slice(wanted).map(word => total += weight[word]);
    return told + ' The value for ' + prefix[at] + ', word ' + (at + 1) + ', should be ' + say(fresh[at]) + ', and yours is ' + short(made[at]) + '.'
      + (wanted && restarted.every((value, i) => close(made[wanted + i], value))
        ? ' Your new values start again from 0, and the last one you kept is ' + say(saved[wanted - 1]) + '.' : '');
  },
  View: Tapes,
};

// Phase two: whole pages, and who has to leave.

type Held = [string, number];
function readBelly([args, wanted]: Fixture) {
  const [held, need, limit, size] = args as [Held[], number, number, number];
  const pages = (tokens: number) => Math.ceil(tokens / size);
  return { held, need, limit, size, pages, wanted: wanted as string[] };
}
/** The spell's list. A set arrives as a list too, so the type name has to rule it out. */
const sentList = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;
const named = (names: string[]) => !names.length ? 'nobody' : names.length === 1 ? names[0]
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

function Belly(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { held, need, limit, size, pages, wanted } = readBelly(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  // Only a list of these callers' names says who stays. Anything else moves nobody.
  const kept = sent?.every(name => held.some(([caller]) => caller === name)) ? sent : undefined;
  const stays = kept ? held.filter(([name]) => kept.includes(name)) : held;
  const gone = held.filter(entry => !stays.includes(entry)).map(([name]) => name);
  const callers = [
    ...stays.map(entry => ({ name: entry[0], tokens: entry[1], style: 'r7a-c' + held.indexOf(entry) % 4 })),
    { name: 'new', tokens: need, style: 'r7a-new' },
  ];
  const filled = callers.flatMap(caller => Array.from({ length: pages(caller.tokens) }, (_, k) => ({
    style: caller.style, name: k ? '' : caller.name, tokens: Math.min(size, caller.tokens - k * size),
  })));
  const rows = Math.max(limit, filled.length);
  const slot = 92 / size;
  const top = (row: number) => 11 + row * 9 + (row >= limit ? 5 : 0);
  const over = filled.length - limit;
  const foot = top(rows - 1) + 21;
  const label = 'Memory of ' + plural(limit, 'page') + ', ' + size + ' tokens each. Callers, least recently used first: '
    + held.map(([name, tokens]) => name + ' ' + tokens + ' tokens on ' + plural(pages(tokens), 'page')).join(', ')
    + '. The newcomer needs ' + need + ' tokens, ' + plural(pages(need), 'page') + '. '
    + (kept ? 'Your spell keeps ' + named(stays.map(([name]) => name)) + ' and evicts ' + named(gone) + '. '
      : check ? 'Your spell sent no list of these caller names, so the picture moves nobody. ' : 'Nobody has left yet. ')
    + plural(filled.length, 'page') + ' wanted, ' + (over > 0 ? plural(over, 'page') + ' more than fit.' : 'so everything fits.');

  return <Frame {...props} label="Newcomers"
    keys="Each caller starts on a fresh page. Rows below the dashed line do not fit."
    detail={([args]) => <>{(args[0] as Held[]).map(([name, tokens]) => name + ' ' + tokens).join(', ')}<br />
      new {String(args[1])}<br />{String(args[2])} pages of {String(args[3])}</>}>
    <svg className="r7a-belly" viewBox={'0 0 130 ' + foot} role="img" aria-label={label}>
      <text className="r7a-start" x="4" y="7">belly: {limit} pages of {size}</text>
      {Array.from({ length: rows }, (_, row) => {
        const page = filled[row];
        return <g key={row} className={(page?.style ?? 'r7a-free') + (row >= limit ? ' r7a-spill' : '')}>
          {page?.name && <text className="r7a-owner" x="4" y={top(row) + 5.8}>{page.name}</text>}
          {Array.from({ length: size }, (_, i) => <rect key={i} className={page && i < page.tokens ? 'r7a-used' : 'r7a-bare'}
            x={30 + i * slot + .4} y={top(row)} width={slot - .8} height="7.5" rx="1" />)}
        </g>;
      })}
      <path className={'r7a-rim' + (over > 0 ? ' burst' : '')} d={'M2 ' + (top(limit - 1) + 10) + 'H128'} />
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y={foot - 2}>
        {!check ? plural(filled.length, 'page') + ' wanted before anyone leaves' : !sent ? 'no list of names came back'
          : !kept ? 'those are not caller names' : over > 0 ? 'the belly bursts: ' + plural(over, 'page') + ' over' : 'out: ' + (gone.join(', ') || 'nobody')}
      </text>
    </svg>
  </Frame>;
}

export const belly: Replay = {
  score: 'rooms are cleared right.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, Array.isArray, 'a list of caller names');
    if (problem) return problem;
    const sent = sentList(check);
    if (!sent) return 'Your spell sent back ' + printed(check) + '. Return the kept names as a list.';
    const { held, need, limit, pages, wanted } = readBelly(cases[index]);
    const names = held.map(([name]) => name);
    const all = pages(need) + held.reduce((sum, [, tokens]) => sum + pages(tokens), 0);
    const told = 'With everyone in, ' + plural(all, 'page') + ' are wanted and ' + limit + ' exist, so '
      + (wanted.length === names.length ? 'everyone can stay.'
        : wanted.length ? 'only ' + named(wanted) + ' can stay.' : 'every cached caller has to go.');
    if (check.ok) return told + ' Yours does.';
    const stray = sent.findIndex(name => typeof name !== 'string' || !names.includes(name));
    if (stray >= 0) {
      const item = sent[stray];
      return told + (Array.isArray(item) && names.includes(item[0] as string)
        ? ' Yours returns [caller, tokens] pairs. Return only the names.'
        : ' Yours includes ' + show(item, 12) + ', which is not a caller here.');
    }
    if (new Set(sent).size < sent.length) return told + ' Yours names a caller twice.';
    const used = pages(need) + held.filter(([name]) => sent.includes(name)).reduce((sum, [, tokens]) => sum + pages(tokens), 0);
    if (used > limit) return told + ' Yours needs ' + plural(used, 'page') + ' with the newcomer, so it spills.';
    const early = names.find(name => !wanted.includes(name) && sent.includes(name));
    const lost = names.find(name => wanted.includes(name) && !sent.includes(name));
    if (early && lost) return told + ' Yours evicts ' + lost + ' but keeps ' + early + ', whose cache has sat unused longer.';
    if (lost) return told + ' Yours evicts ' + lost + ', and there was room to keep that cache.';
    if (early) {
      const later = names.slice(names.indexOf(early) + 1).find(name => !sent.includes(name));
      return told + ' Yours keeps ' + early + ' but evicts ' + later + ', who was used more recently. Callers leave from the front.';
    }
    return told + ' Yours has the right callers in the wrong order.';
  },
  View: Belly,
};
