import { Frame, answer, list, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

/** A word of the letter, or null where a wax blot hides it. */
type Word = string | null;
const wordsOf = (fixture: Fixture) => fixture[0][0] as Word[];
const listsOf = (fixture: Fixture) => fixture[0][1] as Record<string, string[]>;
const wantedOf = (fixture: Fixture) => fixture[1] as [number, number];
/** Each word after the first, with the word before it. A blot at either end means the link can't be checked. */
const linksOf = (fixture: Fixture) => wordsOf(fixture).slice(1).map((word, i) => {
  const last = wordsOf(fixture)[i];
  const readable = last !== null && word !== null;
  const green = last !== null && word !== null && (listsOf(fixture)[last] ?? []).includes(word);
  return { last, word, readable, green };
});
/** The words on either side of each run of blots. */
const gapsOf = (fixture: Fixture) => {
  const words = wordsOf(fixture);
  return words.flatMap((word, from) => {
    if (word === null || words[from + 1] !== null) return [];
    const to = words.findIndex((next, i) => i > from && next !== null);
    return to < 0 ? [] : [{ from, to }];
  });
};
/** What the spell is also run on: every link alone, then every stretch that crosses a blot. */
const piecesOf = (fixture: Fixture) => [
  ...linksOf(fixture).map(link => [link.last, link.word]),
  ...gapsOf(fixture).map(({ from, to }) => wordsOf(fixture).slice(from, to + 1)),
];
const piecesBefore = (cases: Fixture[], index: number) =>
  cases.slice(0, index).reduce((sum, fixture) => sum + piecesOf(fixture).length, 0);
/** The two counts in an answer, each NaN unless the spell sent exactly two numbers. */
const tally = (value: unknown) => {
  const items = list(value);
  return items.length === 2 ? [num(items[0]), num(items[1])] : [NaN, NaN];
};
const favors = (words: string[]) => words.length ? 'favors ' + words.join(', ') : 'favors nothing';
const named = (word: Word) => word ?? 'a blot';

/** A number that fits the drawing, without cutting digits off a long one. */
const fit = (value: number) => Number.isNaN(value) ? '?' : say(value).length > 7 ? value.toExponential(1) : say(value);
const pair = ([green, total]: number[]) => fit(green) + ' of ' + fit(total);
const ROW = 17;
const rowTop = (i: number) => 2 + i * ROW;

function Letter(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const words = wordsOf(cases[selected]);
  const lists = listsOf(cases[selected]);
  const links = linksOf(cases[selected]);
  const wanted = wantedOf(cases[selected]);
  const got = tally(answer(checks?.[selected]));
  const from = piecesBefore(cases, selected);
  const read = checks && painted?.slice(from, from + piecesOf(cases[selected]).length).map(check => tally(check.value));
  // A stretch across a blot holds no link at all, so any link the spell counts there is one it made up.
  const joins = gapsOf(cases[selected]).filter((_, i) => (read?.[links.length + i]?.[1] ?? 0) > 0);
  const base = rowTop(words.length);
  const wax = (y: number, [green, total]: number[]) => links.slice(0, total > 0 ? Math.floor(total) : 0).map((_, i) =>
    <circle key={i} className={'r11b-wax' + (i < green ? ' full' : '')} cx={46 + i * 8} cy={y} r="2.8" />);
  return <Frame {...props} label="Letters" detail={([args]) => <>{(args[0] as Word[]).map(word => word ?? '[blot]').join(' ')}</>}
    keys="Filled wax is a green link. “Alone” is your spell given only those two words. A red arc joins words your spell treats as neighbors across a blot.">
    <svg className="r11b-letter" viewBox={'0 0 130 ' + (base + (checks ? 18 : 0))} role="img" aria-label={'A letter reading '
      + words.map(named).join(' ') + '. '
      + [...new Set(words)].flatMap(word => word === null ? [] : ['After ' + word + ' the engine ' + favors(lists[word] ?? [])]).join('. ') + '.'
      + (checks ? ' Links that can be checked: ' + wanted[1] + ', green ' + wanted[0] + '. Your spell says ' + pair(got) + ' green.' : '')
      + joins.map(gap => ' Across the blot it joins ' + words[gap.from] + ' to ' + words[gap.to] + '.').join('')
      + (read?.length && links.length ? ' Given each pair alone it says ' + read.slice(0, links.length).map(pair).join(', ') + '.' : '')}>
      {words.map((word, i) => {
        const y = rowTop(i);
        const link = links[i - 1];
        const alone = link && read?.[i - 1];
        const right = !!alone && alone[0] === Number(link.green) && alone[1] === Number(link.readable);
        const look = !checks || !link ? 'cool' : link.green ? 'good' : 'dim';
        return <g key={i}>
          {link && <g className={'tone-' + look}>
            <ellipse className={'r11b-oval' + (checks && !link.green ? ' loose' : '')} cx="28" cy={y - 3.5} rx="3" ry="4.6" />
          </g>}
          {link && checks && <text x="35" y={y - 1.7}>{!link.readable ? 'can’t check' : link.green ? 'green' : 'not green'}</text>}
          {/* Under a blot there is nothing to say unless the spell counted something there. */}
          {alone && (link.readable || !right) && <text className={'mark tone-' + (right ? 'good' : 'bad')}
            x="128" y={y - 1.7} textAnchor="end">alone: {pair(alone)}</text>}
          <rect className={word === null ? 'r11b-blot' : 'r11b-bead'} x="10" y={y} width="36" height="10" rx="4" />
          {word === null && <><circle className="r11b-blot" cx="12" cy={y + 8.5} r="2.2" /><circle className="r11b-blot" cx="44" cy={y + 2} r="2.6" /></>}
          <text className="strong" x="28" y={y + 6.8} textAnchor="middle">{word ?? 'blot'}</text>
          <text x="50" y={y + 6.8}>{word === null ? 'list unknown' : favors(lists[word] ?? [])}</text>
        </g>;
      })}
      {joins.map(gap => {
        const top = rowTop(gap.from) + 5;
        const end = rowTop(gap.to) + 5;
        return <g key={gap.from}>
          <path className="r11b-join" d={'M10 ' + top + 'C0 ' + top + ' 0 ' + end + ' 10 ' + end} />
          <path className="r11b-join head" d={'M6.5 ' + (end - 2.8) + 'L10 ' + end + 'L6 ' + (end + 1.8)} />
          <text className="warn" x="128" y={rowTop(gap.from + 1) + 6.8} textAnchor="end">you join across</text>
        </g>;
      })}
      {checks && <g>
        <text className="strong" x="2" y={base + 6}>true count</text>
        <g className="tone-good">{wax(base + 4, wanted)}</g>
        <text className="strong" x="128" y={base + 6} textAnchor="end">{pair(wanted)}</text>
        <text className="strong" x="2" y={base + 15}>your count</text>
        <g className={'tone-' + tone(checks[selected])}>{wax(base + 13, got)}</g>
        <text className={'mark tone-' + tone(checks[selected])} x="128" y={base + 15} textAnchor="end">{pair(got)}</text>
      </g>}
    </svg>
  </Frame>;
}

export const letter: Replay = {
  score: 'letters are read right.',
  samples: cases => cases.flatMap(fixture => piecesOf(fixture).map(words => [words, listsOf(fixture)])),
  explain(index, cases, checks, painted) {
    const words = wordsOf(cases[index]);
    const links = linksOf(cases[index]);
    const [green, total] = wantedOf(cases[index]);
    const problem = unusable(checks[index], value => tally(value).every(count => !Number.isNaN(count)), 'two numbers, [green, total]');
    if (problem) return problem;
    const truth = total ? 'Links that can be checked: ' + total + ', and green among them: ' + green + '.'
      : 'No link here has two readable words, so both counts are 0.';
    if (checks[index].ok) return truth + ' Your spell agrees.';
    const [got, seen] = tally(checks[index].value);
    const said = truth + ' Your spell sent [' + say(got) + ', ' + say(seen) + '].';
    if (!painted) return said;
    const from = piecesBefore(cases, index);
    const read = piecesOf(cases[index]).map((_, i) => tally(painted[from + i]?.value));
    const gap = gapsOf(cases[index]).find((_, i) => read[links.length + i][1] > 0);
    if (gap) return said + ' It joins “' + words[gap.from] + '” to “' + words[gap.to] + '” across the blot. Those two never touched: “'
      + words[gap.to] + '” was drawn from the list of a word nobody can read.';
    const slip = links.findIndex((link, i) => !Number.isNaN(read[i][0] + read[i][1])
      && (read[i][0] !== Number(link.green) || read[i][1] !== Number(link.readable)));
    if (slip >= 0) {
      const { last, word, readable } = links[slip];
      const alone = ' Given only “' + named(last) + '” then “' + named(word) + '” it says ' + pair(read[slip]) + ' green, ';
      if (readable) return said + alone + 'but that link is ' + (links[slip].green ? '' : 'not ') + 'green: “' + word + '” is '
        + (links[slip].green ? '' : 'not ') + 'on the list after “' + last + '”, and it counts once in the total.';
      return said + alone + 'but nothing there can be checked: ' + (word === null ? 'there is no word to look for.' : 'there is no list to look in.');
    }
    // Every link alone reads right, so name the familiar slip the totals match.
    const distinct = new Set(links.filter(link => link.green).map(link => link.last + ' ' + link.word)).size;
    if (got === distinct && distinct < green) return said + ' That matches counting each green pair once, but every repeat counts.';
    if (seen < total) return said + ' The total misses links that can be checked. A blot takes only the links that touch it.';
    return said + ' Two words at a time it reads every link right, so look at how it adds them up along the letter.';
  },
  View: Letter,
};
