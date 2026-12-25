import { Frame, Tokens, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const STEP = 15;
/** A choice box is taller than a neighbour box, so each needs more room. */
const TALL = 22;

function read([[songs, word, choices], wanted]: Fixture) {
  return { songs: songs as string[][], word: String(word), choices: choices as string[], wanted: String(wanted) };
}
/** Every different word that stands right before or after this one. */
function beside(songs: string[][], name: string) {
  const found = new Set<string>();
  for (const song of songs) {
    song.forEach((word, i) => {
      if (word !== name) return;
      for (const near of [song[i - 1], song[i + 1]]) if (near !== undefined) found.add(near);
    });
  }
  return [...found];
}
/** The word's one list, and the part of it each choice keeps too. */
function compare(fixture: Fixture) {
  const data = read(fixture);
  const mine = beside(data.songs, data.word);
  const shared = data.choices.map(choice => {
    const theirs = beside(data.songs, choice);
    return mine.filter(near => theirs.includes(near));
  });
  return { ...data, mine, shared };
}
const joined = (words: string[]) => words.length < 2 ? words.join('')
  : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
const quote = (text: string) => '“' + text + '”';
/** The word a spell sent. NaN and infinity also arrive as text, but Python prints them unquoted. */
const spoken = (check?: WorkshopCheck) =>
  typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '') ? check.value : undefined;

function Company(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { songs, word, choices, mine, shared } = compare(cases[selected]);
  const check = checks?.[selected];
  const pick = spoken(check);
  const verdict = check?.ok ? 'good' : 'bad';
  const room = Math.max(mine.length * STEP, choices.length * TALL);
  const height = 11 + room;
  const middle = 11 + room / 2;
  const near = (i: number) => middle + (i - (mine.length - 1) / 2) * STEP;
  const other = (c: number) => 11 + (c + .5) * room / choices.length;
  const label = word + ' stands beside ' + (joined(mine) || 'no word') + '. ' + choices.map((choice, c) =>
    choice + ' shares ' + shared[c].length + (shared[c].length ? ', ' + joined(shared[c]) : '')
    + (mine.includes(choice) ? ', and also stands beside ' + word : '')).join('. ') + '. '
    + (!check ? 'Nothing is picked yet.' : pick !== undefined ? 'Your spell picks ' + show(pick, 16) + '.' : 'Your spell sent no word.');
  return <Frame {...props} label="Songs" wide
    keys={<>Gold lines lead to the words beside {word}. A line on to a choice means that word stands beside the choice too. Dashed: the choice itself stands beside {word}.</>}
    detail={([[all, target, others]]) => <>{String(target)}<br />{(others as string[]).join(' or ')}<br />{(all as string[][]).length} songs</>}>
    <div className="kin-songs">
      <Tokens label={'The songs: ' + songs.map(song => song.join(' ')).join('; ') + '.'}
        rows={songs.map(song => ({
          items: song.map((text): Chip => ({
            text, mark: text === pick,
            tone: text === word ? 'warm' : text === pick ? verdict : choices.includes(text) ? 'cool' : 'dim',
          })),
        }))} />
    </div>
    <svg className="kin-map" viewBox={'0 0 156 ' + height} role="img" aria-label={label}>
      <text className="kin-head" x="19" y="7">word</text>
      <text className="kin-head" x="73" y="7">beside it</text>
      <text className="kin-head" x="134" y="7">choices</text>
      {mine.map((text, i) => <path key={text} className="kin-own" d={'M36 ' + middle + 'L55 ' + near(i)} />)}
      {choices.map((choice, c) => <g key={choice} className={'tone-' + (choice === pick ? verdict : 'cool')}>
        {shared[c].map(text => <path key={text} className={'kin-shared' + (choice === pick ? '' : ' faint')}
          d={'M91 ' + near(mine.indexOf(text)) + 'L113 ' + other(c)} />)}
        {mine.includes(choice) && <path className="kin-beside" d={'M91 ' + near(mine.indexOf(choice)) + 'L113 ' + other(c)} />}
      </g>)}
      <g className="kin-word">
        <rect x="2" y={middle - 6.5} width="34" height="13" rx="2" />
        <text x="19" y={middle + 2.3}>{word.slice(0, 9)}</text>
      </g>
      {mine.map((text, i) => <g key={text} className={'kin-near' + (choices.includes(text) ? ' listed' : '')}>
        <rect x="55" y={near(i) - 5.5} width="36" height="11" rx="2" />
        <text x="73" y={near(i) + 2.2}>{text.slice(0, 9)}</text>
      </g>)}
      {choices.map((choice, c) => <g key={choice}
        className={'kin-choice tone-' + (choice === pick ? verdict : 'cool') + (choice === pick ? ' picked' : '')}>
        <rect x="113" y={other(c) - 9} width="41" height="18" rx="2.5" />
        <text x="133.5" y={other(c) - .8}>{choice.slice(0, 9)}</text>
        <text className="kin-count" x="133.5" y={other(c) + 6.2}>shares {shared[c].length}</text>
      </g>)}
    </svg>
  </Frame>;
}

export const dialect: Replay = {
  score: 'words matched to their kin.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) return 'Your spell sent back a' + check.actual.slice(1) + '. Return one of the choices, as a word.';
    const problem = unusable(check, () => spoken(check) !== undefined, 'one of the choices, as a word');
    if (problem) return problem;
    const { word, choices, wanted, mine, shared } = compare(cases[index]);
    const best = shared[choices.indexOf(wanted)] ?? [];
    const list = best.length ? ' (' + joined(best) + ')' : '';
    const kept = quote(wanted) + ' shares ' + best.length + ' of the words beside ' + quote(word) + list;
    if (check.ok) {
      const tie = shared.filter(words => words.length === best.length).length > 1;
      const other = shared.findIndex((words, c) => choices[c] !== wanted && words.length > 1 && !words.some(near => best.includes(near)));
      return kept + (tie ? ', ties for the most and is listed first.' : ', more than any other choice.')
        + (other >= 0 && best.length > 1 ? ' ' + quote(word) + ' has one list for all its songs, so it also matches ' + quote(choices[other]) + ' through quite different words.' : '');
    }
    const pick = check.value as string;
    const c = choices.indexOf(pick);
    if (c < 0) return 'Your spell sent ' + show(pick, 16) + ', which is not one of the choices. ' + kept + '.';
    const count = shared[c].length;
    const beside = !mine.includes(pick) ? '' : count ? ' and also stands beside it' : ' and only stands beside it';
    return 'Your spell picked ' + quote(pick) + ', which shares ' + (count || 'none') + ' of the words beside ' + quote(word) + beside + '. '
      + quote(wanted) + ' shares ' + best.length + ' of them' + list + (count === best.length ? ', and a tie goes to the first listed.' : '.');
  },
  View: Company,
};
