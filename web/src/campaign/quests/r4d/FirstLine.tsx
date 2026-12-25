import { Frame, Tokens, answer, list, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, Tone } from '../../kit';

const PER = 10;
const PITCH = 12.5;
const SPILL = 20;

function read([[lines, size, reply], wanted]: Fixture) {
  return { lines: lines as number[], size: Number(size), reply: Number(reply), wanted: wanted as number[] };
}
/** The player's list, split into line numbers that exist and everything else. */
function unpack(value: unknown, count: number) {
  const exists = (item: unknown): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < count;
  const items = list(value);
  return { sent: items.filter(exists), strays: items.filter(item => !exists(item)) };
}
const cost = (lines: number[], sent: number[]) => sent.reduce((sum, line) => sum + lines[line], 0);
const some = (numbers: number[]) => numbers.slice(0, 10).join(', ') + (numbers.length > 10 ? ', …' : '');
const named = (numbers: number[]) => !numbers.length ? 'no lines' : (numbers.length === 1 ? 'line ' : 'lines ') + some(numbers);

function PackedWindow(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { lines, size, reply, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  const packed = Array.isArray(value) && !check?.actual?.startsWith('A value') ? unpack(value, lines.length) : undefined;
  const sent = packed?.sent ?? [];
  const used = cost(lines, sent);
  const addressed = sent.includes(0);
  // What the sent lines leave for the reply when they take more than their share.
  const over = used > size - reply;
  const left = Math.max(0, size - used);
  const warning = !over ? '' : left ? 'reply gets only ' + left + ' of ' + reply : 'no room left for the reply';
  // One entry for each token slot the sent lines fill, in the order they were sent.
  const filled = sent.flatMap(line => Array.from({ length: lines[line] }, (_, k) => ({ line, first: k === 0 })));
  const spill = Math.min(SPILL, Math.max(0, filled.length - size));
  const unseen = Math.max(0, filled.length - size - SPILL);
  const caption = Math.ceil(size / PER) * PITCH + 7;
  const envelope = caption + 4 + Math.ceil(spill / PER) * PITCH + (spill ? 2 : 0);
  const chips: Chip[] = lines.map((tokens, i) => {
    const mine = sent.includes(i);
    const due = wanted.includes(i);
    const tone: Tone = !packed ? (i ? 'cool' : 'warm') : mine ? (due ? 'good' : 'bad') : due ? 'bad' : 'dim';
    return { text: i ? String(i) : '0 · To', sub: tokens + ' tok' + (packed ? (mine ? ' sent' : ' cut') : ''), tone };
  });
  const label = 'A window of ' + size + ' token slots, the last ' + reply + ' saved for the reply. ' + (packed
    // Only the first 64 entries of an answer reach the replay.
    ? 'Your spell sends ' + named(sent) + ', filling ' + (list(value).length >= 64 ? 'at least ' : '') + used + ' slots. '
      + (over ? 'That spills into the reply’s space: ' + warning + '. ' : '')
      + (packed.strays.length ? 'Some entries are not line numbers. ' : '')
      + (addressed ? 'Line 0 is sent, so the letter is addressed to whoever rings second.' : 'Line 0 is not sent, so the address is blank.')
    : check ? 'Your spell sent back no list.' : 'Nothing is packed yet.');
  return <Frame {...props} label="Letters" keys="Line 0 names who the letter is for. Dashed slots are saved for the reply."
    detail={([[all, holds, free]]) => <>window {String(holds)}<br />reply {String(free)}<br />lines {(all as number[]).join(' ')}</>}>
    <Tokens rows={[{ name: 'lines, oldest first', items: chips }]}
      label={'Lines, oldest first. ' + lines.map((tokens, i) =>
        'Line ' + i + ' has ' + tokens + ' tokens' + (packed ? (sent.includes(i) ? ' and is sent' : ' and is cut') : '')).join('. ') + '.'} />
    <svg className="letter-window" viewBox={'0 0 130 ' + (envelope + (over ? 36 : 27))} role="img" aria-label={label}>
      {Array.from({ length: size + spill }, (_, k) => {
        const outside = k >= size;
        const at = outside ? k - size : k;
        const x = 3 + (at % PER) * PITCH;
        const y = Math.floor(at / PER) * PITCH + (outside ? caption + 3 : 1);
        const slot = filled[k];
        // A reply slot that a line has taken keeps a dashed edge, so the theft shows.
        const tone = !slot ? '' : k >= size - reply ? 'tone-bad' + (outside ? '' : ' letter-eaten')
          : !slot.line ? 'tone-warm' : slot.line % 2 ? 'tone-cool' : 'tone-plain';
        return <g key={k} className={tone || (k >= size - reply ? 'letter-reply' : 'letter-empty')}>
          <rect x={x} y={y} width="11" height="11" rx="1.5" />
          {slot?.first && <text x={x + 5.5} y={y + 8}>{slot.line}</text>}
        </g>;
      })}
      <text className="letter-note" x="65" y={caption}>window {size} · dashed: reply {reply}{unseen > 0 && ' · ' + unseen + ' not drawn'}</text>
      <g className={'letter-envelope ' + (!packed ? 'tone-dim' : addressed && !over ? 'tone-good' : 'tone-bad')}>
        <rect x="10" y={envelope} width="110" height="25" rx="2" />
        <path d={'M10 ' + envelope + 'L65 ' + (envelope + 11) + 'L120 ' + envelope} />
        <text x="65" y={envelope + 20}>{!packed ? 'To: ?' : addressed ? 'To: whoever rings second' : 'To: __________'}</text>
      </g>
      {over && <text className="letter-warning" x="65" y={envelope + 33}>{warning}</text>}
    </svg>
  </Frame>;
}

export const firstLine: Replay = {
  score: 'letters are packed right.',
  explain(index, cases, checks) {
    const check = checks[index];
    // Sets and ranges first: some of them reach us as None.
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of line numbers, oldest first.';
    }
    const problem = unusable(check, Array.isArray, 'a list of line numbers');
    if (problem) return problem;
    const { lines, size, reply, wanted } = read(cases[index]);
    const truth = 'The window holds ' + size + ' and ' + reply + ' stay free, so ' + (size - reply) + ' can be sent. '
      + (wanted.length === 1 ? 'Line 0 uses ' : 'Lines ' + some(wanted) + ' use ') + cost(lines, wanted) + '.';
    if (check.ok) return truth + ' Your spell sent just that.';
    const { sent, strays } = unpack(check.value, lines.length);
    const used = cost(lines, sent);
    const twice = sent.find((line, i) => sent.indexOf(line) !== i);
    const missing = wanted.filter(line => !sent.includes(line));
    const extra = sent.filter(line => !wanted.includes(line));
    const fault = strays.length ? 'Yours includes ' + show(strays[0], 10) + ', which is not a line number here.'
      : !sent.includes(0) ? 'Yours leaves out line 0, so nobody knows who the letter is for.'
        : twice !== undefined ? 'Yours sends line ' + twice + ' twice.'
          : used > size - reply ? 'Yours sends ' + used + ' tokens, ' + (used > size ? 'more than the whole window holds.' : 'so it eats the reply’s space.')
            : extra.length ? 'Yours keeps line ' + extra[0] + ' but drops a newer one, which leaves a hole in the history.'
              : missing.length ? 'Yours cuts line ' + missing[0] + ', and there was room for it.'
                : 'Those are the right lines in the wrong order. Send them oldest first.';
    return truth + ' ' + fault;
  },
  View: PackedWindow,
};
