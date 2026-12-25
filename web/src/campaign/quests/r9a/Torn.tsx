import { say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, clip, listOf } from './shared';

// The timetable runs down the page, and each passage is a bar beside the words it holds.

const PLACES = ['platform', 'pier', 'bay', 'gate'];
const SHOWN = 7;
function read([args, wanted]: Fixture) {
  const [words, size, overlap] = args as [string[], number, number];
  return { words, size, overlap, wanted: wanted as string[][] };
}
/** The spell's passages, when it sent a list of lists of words. */
function passages(check?: WorkshopCheck) {
  const sent = listOf(check);
  return sent?.every(part => Array.isArray(part) && part.every(word => typeof word === 'string'))
    ? sent as string[][] : undefined;
}
/** Where each passage starts in the text, or -1 when it is not an unbroken run of it. */
function locate(words: string[], parts: string[][]) {
  let from = 0;
  return parts.map(part => {
    const fits = (start: number) => part.length > 0 && start + part.length <= words.length
      && part.every((word, i) => words[start + i] === word);
    let at = -1;
    for (let start = from; start < words.length && at < 0; start++) if (fits(start)) at = start;
    for (let start = 0; start < from && at < 0; start++) if (fits(start)) at = start;
    if (at >= 0) from = at;
    return at;
  });
}
/** The checker copies at most 64 entries back, so a list that long may have been longer. */
const CAP = 64;
const count = (n: number) => (n < CAP ? n : CAP + ' or more') + (n === 1 ? ' passage' : ' passages');
const quote = (part: string[]) => '“' + clip(part.join(' '), 60) + '”';

function Torn(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { words, size, overlap, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const parts = passages(check);
  const starts = parts ? locate(words, parts) : [];
  const together = (i: number) => !!parts?.some((part, j) => starts[j] >= 0 && starts[j] <= i && i + 1 < starts[j] + part.length);
  const torn = parts ? words.slice(1).map((_, i) => i).filter(i => !together(i)) : [];
  const fact = words.findIndex((word, i) => PLACES.includes(word) && i < words.length - 1);
  const name = fact < 0 ? '' : words[fact] + ' ' + words[fact + 1];
  const whole = fact >= 0 && !!parts && together(fact);
  const lost = starts.filter(start => start < 0).length;
  const columns = Math.min(SHOWN, parts?.length ?? 0);
  const wide = Math.min(16, 77 / Math.max(1, columns));
  const row = 8.4;
  const y = (i: number) => 10 + i * row;
  const foot = y(words.length);
  const extra = lost > 0 || (parts?.length ?? 0) > SHOWN;
  const label = 'The timetable reads: ' + words.join(' ') + '. Passages of ' + size + ' words sharing ' + overlap + '. '
    + (!check ? 'Not cast yet.' : !parts ? 'Your spell sent back no list of passages.'
      : !parts.length ? 'Your spell sent no passages at all.'
      : 'Your ' + count(parts.length) + ': ' + parts.slice(0, SHOWN).map((part, i) => (i + 1) + ', ' + quote(part)).join('; ')
        + (parts.length > SHOWN ? '; and more' : '') + '.'
        + (lost ? ' Not a run of this text: ' + lost + '.' : '')
        + (name ? ' The words ' + name + (whole ? ' stay together.' : ' are torn apart.') : '')
        + (whole && !check.ok ? ' The cuts are wrong.' : '')
        + (torn.length ? ' Cut between ' + torn.slice(0, 4).map(i => words[i] + ' and ' + words[i + 1]).join(', and between ') + '.' : ''));

  return <Stage {...props} label="Timetables"
    keys="Each bar is one passage. A dashed line marks two neighboring words that no passage holds together."
    detail={([args]) => <>{(args[0] as string[]).length} words<br />size {String(args[1])}, share {String(args[2])}</>}
    verdict={(fixture, result) => {
      const need = read(fixture).wanted.length;
      if (!result) return 'Needs ' + count(need);
      if (result.ok) return count(need);
      const mine = passages(result);
      return !mine ? 'No answer' : mine.length === need ? 'Wrong cuts' : 'Sent ' + count(mine.length);
    }}>
    <svg className="r9a-torn" viewBox={'0 0 130 ' + (foot + (extra ? 18 : 11))} role="img" aria-label={label}>
      <text className="r9a-start r9a-soft" x="4" y="7">timetable</text>
      {words.map((word, i) => <g key={i}>
        <rect className={'r9a-line' + (i % 2 ? ' alt' : '')} x="2" y={y(i)} width="126" height={row} />
        <text className={'r9a-start' + (i === fact || i === fact + 1 && fact >= 0
          ? ' r9a-fact ' + (!check ? '' : whole ? 'right' : 'missed') : '')} x="6" y={y(i) + 6}>{word}</text>
      </g>)}
      {parts?.slice(0, columns).map((part, i) => {
        const left = 49 + i * wide;
        return <g key={i} className={'r9a-bar' + (check?.ok ? ' right' : ' missed')}>
          <text x={left + wide / 2} y="7">{i + 1}</text>
          {starts[i] < 0 ? <text className="r9a-reply missed" x={left + wide / 2} y={y(0) + 6}>?</text>
            : <rect x={left + 1.2} y={y(starts[i]) + .8} width={wide - 2.4} height={part.length * row - 1.6} rx="3" />}
        </g>;
      })}
      {torn.map(i => <path key={i} className={'r9a-tear' + (check?.ok ? ' fair' : '')} d={'M4 ' + y(i + 1) + 'H126'} />)}
      <text className={'r9a-reply' + (!check ? '' : check.ok ? ' right' : ' missed')} x="65" y={foot + 8}>
        {!check ? size + ' words each, ' + overlap + ' shared' : !parts ? 'no list of passages came back'
          : !parts.length ? 'no passages at all' : !name ? count(parts.length)
            : !whole ? clip(name, 18) + ' is torn apart' : check.ok ? clip(name, 18) + ' stays whole' : 'the cuts are wrong'}
      </text>
      {extra && <text className="r9a-soft" x="65" y={foot + 15.5}>
        {lost > 0 ? say(lost) + (lost === 1 ? ' passage is' : ' passages are') + ' not from this text'
          : (parts!.length < CAP ? '+' + (parts!.length - SHOWN) + ' ' : '') + 'more not drawn'}
      </text>}
    </svg>
  </Stage>;
}

export const torn: Replay = {
  score: 'timetables are cut right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!passages(check), 'a list of passages, each one a list of words');
    if (problem) return problem;
    const parts = passages(check)!;
    const { size, overlap, wanted } = read(cases[index]);
    const step = size - overlap;
    const told = 'With size ' + size + ' and overlap ' + overlap + ', ' + (wanted.length === 1
      ? 'the first passage already reaches the last word, so there is only one.'
      : 'each passage starts ' + step + (step === 1 ? ' word' : ' words') + ' after the one before, giving '
        + count(wanted.length) + '.');
    if (check.ok) return told + ' Yours match word for word.';
    if (!parts.length) return told + ' Yours returned no passages at all.';
    const at = wanted.findIndex((part, i) => !parts[i] || parts[i].length !== part.length
      || part.some((word, j) => parts[i][j] !== word));
    if (at < 0) {
      return told + (parts.length > wanted.length
        ? ' Yours goes on after reaching the last word, adding ' + quote(parts[wanted.length]) + '.'
        : ' Return them as plain lists of words.');
    }
    if (at >= parts.length) return told + ' Yours stops before passage ' + (at + 1) + ', ' + quote(wanted[at]) + '.';
    return told + ' Passage ' + (at + 1) + ' should be ' + quote(wanted[at]) + ', and yours is ' + quote(parts[at]) + '.';
  },
  View: Torn,
};
