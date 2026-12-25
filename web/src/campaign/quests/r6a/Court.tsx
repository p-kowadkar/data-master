import { Tokens, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import { brief, plural, sentList } from './shared';

const IGNORE = -100;
type Turn = [string, string[]];

function read([args, wanted]: Fixture) {
  const [turns] = args as [Turn[]];
  const flat = turns.flatMap(([role, tokens]) => tokens.map(token => ({ role, token, trains: role === 'assistant' })));
  return { turns, flat, wanted: wanted as (string | number)[], targets: flat.filter(item => item.trains).length };
}
/** How many labels in the list are not the skip mark. */
const kept = (labels: unknown[]) => labels.filter(label => label !== IGNORE).length;
/** A label a loss could practise: a word, as opposed to None, a number or the text "-100". */
const isWord = (label: unknown) => typeof label === 'string' && label !== '-100';

/** What one label does to one token of the lesson. */
function fate(labels: unknown[] | undefined, at: number, token: string, trains: boolean): { tone: Tone; mark: string; said: string } {
  if (!labels) return { tone: 'cool', mark: '?', said: 'has no label yet' };
  if (at >= labels.length) return { tone: 'bad', mark: 'none', said: 'has no label' };
  const label = labels[at];
  if (label === token) return { tone: trains ? 'good' : 'bad', mark: 'learns', said: 'is a target' };
  if (label === IGNORE) return { tone: trains ? 'bad' : 'dim', mark: 'skip', said: 'is skipped' };
  return { tone: 'bad', mark: brief(label, 8), said: 'is labelled ' + brief(label, 12) };
}

function CourtLesson(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { turns, flat } = read(cases[selected]);
  const check = checks?.[selected];
  const labels = sentList(check);
  let at = 0;
  const rows = turns.map(([role, tokens]) => ({ role, chips: tokens.map(token => {
    const item = flat[at];
    return { token, ...fate(labels, at++, token, item.trains) };
  }) }));
  // The words the loss asks the scribe to produce, in order.
  const words: Chip[] = (labels ?? []).flatMap((label, i): Chip[] => label === IGNORE || !isWord(label) ? [] :
    [{ text: brief(label, 14), tone: flat[i]?.trains && flat[i].token === label ? 'good' : 'bad' }]);
  const unread = (labels ?? []).filter(label => label !== IGNORE && !isWord(label)).length;
  const practised: Chip[] = !unread ? words
    : [...words, { text: unread === 1 ? '1 label that is not a word' : unread + ' labels that are not words', tone: 'bad' }];
  const said = practised.map(chip => chip.text).join(', ') || 'nothing';
  const label = (check && !labels ? 'Your spell sent back no list of labels. ' : '') + rows.map((row, i) =>
    'Turn ' + (i + 1) + ', ' + row.role + ': ' + (row.chips.map(chip => chip.token + (labels ? ' ' + chip.said : '')).join(', ') || 'nothing')
    + '.').join(' ') + (labels ? '' : ' Nothing is labelled yet.');
  return <div className="replay wide">
    <figure>
      <div className="r6a-talk" role="group" aria-label={label}>
        {rows.map((row, i) => <div key={i} className={'r6a-turn' + (row.role === 'assistant' ? ' r6a-mine' : '')}>
          <span className="kit-name">{row.role}</span>
          <span className="kit-chips">
            {row.chips.map((chip, j) => <span key={j} className={'kit-chip tone-' + chip.tone}>{chip.token}<small>{chip.mark}</small></span>)}
            {!row.chips.length && <span className="kit-empty">nothing said</span>}
          </span>
        </div>)}
      </div>
      {labels && <Tokens label={'The scribe practises saying: ' + said + '.'}
        rows={[{ name: 'what the loss makes him practise saying', items: practised, empty: 'nothing at all' }]} />}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Lessons" detail={([args]) => <small>
        {(args[0] as Turn[]).map(([role]) => role[0].toUpperCase()).join(' ') }<br />
        {plural((args[0] as Turn[]).reduce((sum, turn) => sum + turn[1].length, 0), 'token')}
      </small>} verdict={(fixture, result?: WorkshopCheck) => {
        const { flat: all, targets } = read(fixture);
        if (!result) return 'Train on ' + targets;
        if (result.ok) return 'Trains ' + targets;
        const sent = sentList(result);
        if (!sent) return 'No labels';
        if (sent.length !== all.length) return plural(sent.length, 'label');
        if (sent.some((value, i) => value !== IGNORE && value !== all[i].token)) return 'Bad labels';
        return kept(sent) === targets ? 'Wrong ones' : 'Trains ' + kept(sent);
      }} />
      {props.select && <p className="replay-key">S, U and A are system, user and assistant turns. Everything is read as context. The loss counts only the labelled words.</p>}
    </div>
  </div>;
}

export const court: Replay = {
  score: 'lessons are masked right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { flat, targets } = read(cases[index]);
    const problem = unusable(check, () => !!sentList(check), 'a list with one label per token');
    if (problem) return problem;
    const labels = sentList(check)!;
    const goal = targets ? 'The assistant wrote ' + targets + ' of the ' + flat.length + ' tokens, so only ' + (targets === 1 ? 'that one keeps its label.' : 'those keep their labels.')
      : 'The assistant says nothing here, so every label is -100.';
    if (check.ok) {
      return 'The scribe reads ' + (flat.length === 1 ? 'the one token' : 'all ' + flat.length + ' tokens') + ' as context and is trained on '
        + (targets ? (targets === 1 ? 'the one' : 'the ' + targets) + ' the assistant wrote.' : 'nothing the user or system said.');
    }
    if (labels.length !== flat.length) return goal + ' Yours has ' + plural(labels.length, 'label') + ' for ' + plural(flat.length, 'token') + '.';
    const odd = flat.findIndex((item, i) => labels[i] !== IGNORE && labels[i] !== item.token);
    if (odd >= 0) {
      return goal + ' Yours labels ' + show(flat[odd].token, 12) + ' as ' + brief(labels[odd], 12) + '. A label is the token itself or the number -100.';
    }
    const leaked = flat.filter((item, i) => !item.trains && labels[i] !== IGNORE);
    const lost = flat.filter((item, i) => item.trains && labels[i] === IGNORE);
    const afterReply = flat.some((item, i) => item.role === 'user' && labels[i] === item.token && flat.slice(0, i).some(other => other.trains));
    if (leaked.length) {
      return goal + ' Yours also trains on ' + plural(leaked.length, 'token') + ' the assistant never wrote, such as ' + show(leaked[0].token, 12)
        + (afterReply ? ', so he learns to write the user’s next line.' : '.');
    }
    return lost.length ? goal + ' Yours skips ' + lost.length + ' of the assistant’s own, such as ' + show(lost[0].token, 12) + '.' : goal;
  },
  showcase: 1,
  View: CourtLesson,
};
