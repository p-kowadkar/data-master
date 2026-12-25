import { Frame, answer, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

const wordsOf = (fixture: Fixture) => fixture[0][0] as string[];
const listsOf = (fixture: Fixture) => fixture[0][1] as Record<string, string[]>;
/** Each word after the first, with the word before it and whether that word favors it. */
const linksOf = (fixture: Fixture) => wordsOf(fixture).slice(1).map((word, i) => {
  const last = wordsOf(fixture)[i];
  return { last, word, green: (listsOf(fixture)[last] ?? []).includes(word) };
});
const favors = (list: string[]) => list.length ? 'favors ' + list.join(', ') : 'favors nothing';

/** A number that fits the drawing, without cutting digits off a long one. */
const fit = (value: number) => say(value).length > 7 ? value.toExponential(1) : say(value);
const ROW = 17;

function Letter(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const words = wordsOf(cases[selected]);
  const lists = listsOf(cases[selected]);
  const links = linksOf(cases[selected]);
  const wanted = Number(cases[selected][1]);
  const got = num(answer(checks?.[selected]));
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + linksOf(fixture).length, 0);
  const alone = checks && painted?.slice(from, from + links.length).map(check => num(check.value));
  const base = 2 + words.length * ROW;
  const heard = (value: number) => Number.isNaN(value) ? 'nothing usable' : say(value);
  const wax = (y: number, count: number, look: string) => links.map((_, i) =>
    <circle key={i} className={'r11b-wax ' + look + (i < count ? ' full' : '')} cx={42 + i * 8} cy={y} r="2.8" />);
  return <Frame {...props} label="Letters" detail={([args]) => <>{(args[0] as string[]).join(' ')}</>}
    keys="A link is green when the next word is one the word before it favors. “Alone” is your spell given only those two words.">
    <svg className="r11b-letter" viewBox={'0 0 130 ' + (base + (checks ? 18 : 0))} role="img" aria-label={'A letter reading '
      + words.join(' ') + '. ' + [...new Set(words)].map(word => 'After ' + word + ' the engine ' + favors(lists[word] ?? [])).join('. ') + '.'
      + (checks ? ' Green links: ' + wanted + ' of ' + links.length + '. Your spell counts ' + heard(got) + '.' : '')
      + (alone?.length ? ' Given each pair alone it says ' + alone.map(heard).join(', ') + '.' : '')}>
      {words.map((word, i) => {
        const y = 2 + i * ROW;
        const link = links[i - 1];
        const read = alone?.[i - 1];
        return <g key={i}>
          {link && <g className={'tone-' + (!checks ? 'cool' : link.green ? 'good' : 'dim')}>
            <ellipse className={'r11b-oval' + (checks && !link.green ? ' loose' : '')} cx="20" cy={y - 3.5} rx="3" ry="4.6" />
          </g>}
          {link && checks && <text x="27" y={y - 1.7}>{link.green ? 'green' : 'not green'}</text>}
          {link && read !== undefined && <text className={'mark tone-' + (read === (link.green ? 1 : 0) ? 'good' : 'bad')}
            x="128" y={y - 1.7} textAnchor="end">alone: {Number.isNaN(read) ? '?' : fit(read)}</text>}
          <rect className="r11b-bead" x="2" y={y} width="36" height="10" rx="4" />
          <text className="strong" x="20" y={y + 6.8} textAnchor="middle">{word}</text>
          <text x="42" y={y + 6.8}>{favors(lists[word] ?? [])}</text>
        </g>;
      })}
      {checks && <g>
        <text className="strong" x="2" y={base + 6}>green links</text>
        <g className="tone-good">{wax(base + 4, wanted, '')}</g>
        <text className="strong" x="128" y={base + 6} textAnchor="end">{say(wanted)}</text>
        <text className="strong" x="2" y={base + 15}>your count</text>
        <g className={'tone-' + tone(checks[selected])}>{wax(base + 13, got, '')}</g>
        <text className={'mark tone-' + tone(checks[selected])} x="128" y={base + 15} textAnchor="end">
          {Number.isNaN(got) ? '?' : fit(got)}</text>
      </g>}
    </svg>
  </Frame>;
}

export const letter: Replay = {
  score: 'letters are read right.',
  samples: cases => cases.flatMap(fixture => linksOf(fixture).map(link => [[link.last, link.word], listsOf(fixture)])),
  explain(index, cases, checks, painted) {
    const words = wordsOf(cases[index]);
    const links = linksOf(cases[index]);
    const wanted = Number(cases[index][1]);
    const problem = unusable(checks[index], value => !Number.isNaN(num(value)), 'a count');
    if (problem) return problem;
    const truth = links.length ? 'Green links: ' + wanted + ' of ' + links.length + ', so the count is ' + wanted + '.'
      : 'A one-word letter has no word before it, so the count is 0.';
    if (checks[index].ok) return truth + ' Your spell agrees.';
    const got = num(checks[index].value);
    const said = truth + ' Your spell counted ' + say(got) + '.';
    if (!painted || !links.length) return said;
    const from = cases.slice(0, index).reduce((sum, fixture) => sum + linksOf(fixture).length, 0);
    const read = links.map((_, i) => num(painted[from + i]?.value));
    const slip = read.findIndex((value, i) => !Number.isNaN(value) && value !== (links[i].green ? 1 : 0));
    if (slip >= 0) {
      const { last, word, green } = links[slip];
      return said + ' Given only “' + last + ' ' + word + '” it says ' + say(read[slip]) + ', but that pair should count '
        + (green ? '1' : '0') + ', since “' + word + '” is ' + (green ? '' : 'not ') + 'on the list after “' + last + '”.';
    }
    if (!read.every((value, i) => value === (links[i].green ? 1 : 0))) return said;
    // Every pair reads right, so name the familiar slip the total matches, if any.
    const distinct = new Set(links.filter(link => link.green).map(link => link.last + ' ' + link.word)).size;
    if (got === distinct && distinct < wanted) return said + ' That matches counting each green pair once, but every repeat counts.';
    if (got === wanted + 1 && (listsOf(cases[index])[words[words.length - 1]] ?? []).includes(words[0]))
      return said + ' That matches counting the first word too, though nothing comes before it.';
    if (got === wanted / links.length) return said + ' That matches the share of links that are green, but the spell should return how many.';
    return said + ' Two words at a time it reads every link right, so look at how it moves along the letter.';
  },
  View: Letter,
};
