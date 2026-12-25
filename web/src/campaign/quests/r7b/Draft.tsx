import { unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, brief, clip, joined, listOf, odd, plural } from './shared';

function read([args, wanted]: Fixture) {
  const [draft, picks] = args as [string[], string[]];
  const at = draft.findIndex((word, i) => word !== picks[i]);
  return { draft, picks, miss: at, wanted: wanted as string[] };
}
const quote = (word: string) => '“' + word + '”';
const word = (value: unknown) => typeof value === 'string' ? quote(clip(value, 12)) : brief(value, 12);
const words = (values: unknown[]) => values.length
  ? values.slice(0, 8).map(value => typeof value === 'string' ? clip(value, 10) : brief(value)).join(' ') + (values.length > 8 ? ' …' : '')
  : 'nothing';

/** The draft, the main scribe's one pass under it, and what the spell wrote. A column is one word of the text. */
function Desk(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { draft, picks, miss, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const out = listOf(check);
  const columns = picks.length;
  const wide = Math.min(24, 104 / columns);
  const x = (i: number) => 24 + i * wide;
  const size = Math.max(3, Math.floor((wide - 2) / 2.7));
  const hidden = out ? out.length - columns : 0;
  const height = !check ? 50 : hidden > 0 ? 79 : 72;
  const box = (key: number, column: number, top: number, text: string, kind: string) => <g key={key} className={'r7b-word r7b-' + kind}>
    <rect x={x(column) + .8} y={top} width={wide - 1.6} height="12" rx="2" />
    <text x={x(column) + wide / 2} y={top + 8}>{clip(text, size)}</text>
  </g>;
  const label = 'The apprentice drafted ' + (draft.length ? joined(draft.map(quote)) : 'nothing') + '. In one pass the main scribe picked '
    + joined(picks.map(quote)) + ', each after reading the draft words before it.'
    + (!check ? ''
      : (!draft.length ? ' There is no draft to check.'
        : miss < 0 ? ' Every draft word matches his pick.'
          : ' Draft word ' + (miss + 1) + ' misses, so any later pick followed a word he rejected.')
        + (out ? ' You wrote ' + words(out) + '.' : ' Your spell sent back no list of words.')
        + (check.ok ? '' : ' Needed: ' + words(wanted) + '.'));
  return <Stage {...props} label="Drafts"
    keys="Each slanted line shows what he had just read when he made a pick. After a miss, the faded picks followed a word he rejected."
    detail={([args]) => <>draft: {(args[0] as string[]).join(' ') || 'empty'}<br />{plural((args[1] as string[]).length, 'pick')}</>}
    verdict={(fixture, result) => {
      const need = words(read(fixture).wanted);
      if (!result) return 'Needs ' + need;
      if (result.ok) return need;
      const mine = listOf(result);
      return mine ? 'Sent ' + clip(words(mine), 30) : 'No answer';
    }}>
    <svg className="r7b-desk" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r7b-night" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      <text className="r7b-head" x="3" y="12">draft</text>
      <text className="r7b-head" x="3" y="34">main</text>
      <text className="r7b-head" x="3" y="41">scribe</text>
      {draft.map((_, i) => <path key={i} className={'r7b-read' + (check && miss >= 0 && i >= miss ? ' r7b-stale' : '')}
        d={'M' + (x(i) + wide * .7) + ' 16L' + (x(i + 1) + wide * .3) + ' 30'} />)}
      {draft.map((text, i) => box(i, i, 4, text, 'drafted' + (check && miss >= 0 && i > miss ? ' r7b-faded' : '')))}
      <text className="r7b-head r7b-mid" x={x(draft.length) + wide / 2} y="12">extra</text>
      {picks.map((text, i) => box(i, i, 30, text,
        !check ? 'pick' : miss >= 0 && i > miss ? 'pick r7b-faded' : i === miss ? 'pick r7b-missed' : 'pick'))}
      {check && <g>
        <text className="r7b-head" x="3" y="62">you</text>
        {(out ?? []).slice(0, columns).map((value, i) =>
          box(i, i, 54, typeof value === 'string' ? value : brief(value), value === wanted[i] ? 'right' : 'wrong'))}
        {wanted.map((_, i) => i >= (out?.length ?? 0) && box(i, i, 54, '?', 'owed'))}
        {hidden > 0 && <text className="r7b-head r7b-end" x="126" y="74">+{plural(hidden, 'more word')}</text>}
      </g>}
    </svg>
  </Stage>;
}

export const draft: Replay = {
  score: 'rounds are written right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { draft: drafted, picks, miss, wanted } = read(cases[index]);
    const problem = unusable(check, () => !!listOf(check), 'a list of words');
    if (problem) return problem;
    const out = listOf(check)!;
    const extra = 'his extra pick ' + quote(picks[drafted.length]);
    if (check.ok) {
      if (miss >= 0) {
        return (miss ? 'He agrees with ' + plural(miss, 'word') + ', then picks ' : 'At the very first word he picks ')
          + quote(picks[miss]) + ' over ' + quote(drafted[miss]) + '. That pick ends the round: ' + plural(wanted.length, 'word')
          + ' from one pass.';
      }
      return drafted.length
        ? 'The whole draft agrees, so ' + extra + ' counts too: ' + plural(wanted.length, 'word') + ' from one pass.'
        : 'There is no draft, so this pass settles just his own pick, ' + quote(picks[0]) + '.';
    }
    if (odd(check)) return 'Your list holds something other than words. Send back a plain list of words.';
    const at = wanted.findIndex((value, i) => out[i] !== value);
    if (at < 0) {
      if (out.length === wanted.length) return 'The words look right. Send them back as a plain list.';
      const rest = quote(clip(words(out.slice(wanted.length)), 24));
      return miss >= 0
        ? 'The round should stop at ' + quote(picks[miss]) + '. Yours goes on with ' + rest
          + ', but nothing past a miss is settled: his later picks followed ' + quote(drafted[miss]) + ', not ' + quote(picks[miss]) + '.'
        : 'These picks settle ' + plural(wanted.length, 'word') + ' and no more. Yours goes on with ' + rest + '.';
    }
    if (at >= out.length) {
      if (miss < 0 && at === drafted.length) {
        return (drafted.length ? 'The whole draft agrees, so ' + extra + ' is settled too.'
          : 'There is no draft to check, but his own pick ' + quote(picks[0]) + ' is still settled.') + ' Yours stops before it.';
      }
      if (at === miss) {
        return 'At word ' + (at + 1) + ' he picks ' + quote(picks[at]) + ' instead of ' + quote(drafted[at])
          + '. That pick is sound, so write it. Yours stops before it.';
      }
      return (out.length ? 'Yours stops after ' + plural(out.length, 'word') : 'Yours is empty') + '. This round writes '
        + quote(words(wanted)) + '.';
    }
    return 'Word ' + (at + 1) + ' should be ' + quote(wanted[at]) + ', his pick there. Yours is ' + word(out[at]) + '.';
  },
  View: Desk,
};
