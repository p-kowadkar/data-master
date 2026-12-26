import { Bars, Frame, Note, Tokens, list, num, say, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';
import { apart, close, fmt, sum } from './shared';

type Paper = [string, number[]];
function read([args, wanted]: Fixture) {
  const [champ, rival, seen] = args as [Paper[], Paper[], string[]];
  return { champ, rival, seen, wanted: wanted as number[] | null };
}
const words = (text: string) => text.split(' ').length;
const surprise = (side: Paper[]) => sum(side.map(([, nlls]) => sum(nlls)));
const pieces = (side: Paper[]) => sum(side.map(([, nlls]) => nlls.length));
const count = (side: Paper[]) => sum(side.map(([text]) => words(text)));
const titles = (side: Paper[]) => side.map(([text]) => text);
const sameTexts = (one: Paper[], two: Paper[]) => JSON.stringify(titles(one).sort()) === JSON.stringify(titles(two).sort());
/** Why a contest cannot count. Empty when it can. */
function flaw(champ: Paper[], rival: Paper[], seen: string[]) {
  if (!sameTexts(champ, rival)) return 'The two sides did not score the same texts.';
  const read = titles(champ).find(text => seen.includes(text));
  return read ? '“' + read + '” was in the training data, so a score on it partly reflects memory.' : '';
}
const pair = (value: unknown) => Array.isArray(value) && value.length === 2;

/** The texts each side scored, the ones seen in training, and the two perplexities per word. */
function Papers(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { champ, rival, seen, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = list(check?.value);
  const sheet = (side: Paper[], other: Paper[]) => side.map(([text, nlls]): Chip => ({
    text, sub: nlls.length + (nlls.length === 1 ? ' piece, ' : ' pieces, ') + say(sum(nlls)),
    tone: seen.includes(text) ? 'bad' : titles(other).includes(text) ? 'cool' : 'warm',
  }));
  const label = 'Champion scored ' + champ.map(([text, nlls]) => '“' + text + '” in ' + nlls.length + ' pieces, total ' + say(sum(nlls))).join('; ')
    + '. Rival scored ' + rival.map(([text, nlls]) => '“' + text + '” in ' + nlls.length + ' pieces, total ' + say(sum(nlls))).join('; ')
    + '. In training data: ' + (seen.length ? seen.join(', ') : 'nothing') + '.';
  const bar = (name: string, i: number) => ({
    name, value: num(sent[i]), goal: wanted?.[i],
    tone: wanted && close(num(sent[i]), wanted[i]) ? 'good' as const : 'bad' as const,
  });

  return <Frame {...props} label="Contests"
    keys="Under each text: its pieces and total surprise. Coral was in training. Gold was scored by one side only."
    detail={([args]) => <>champion: {(args[0] as unknown[]).length}<br />rival: {(args[1] as unknown[]).length}<br />in training: {(args[2] as unknown[]).length}</>}>
    <Tokens label={label} rows={[
      { name: 'champion’s texts', items: sheet(champ, rival) },
      { name: 'rival’s texts', items: sheet(rival, champ) },
      { name: 'in training data', items: seen.map((text): Chip => ({ text, tone: 'dim' })) },
    ]} />
    <Bars label="Your two perplexities per word against the fair ones" rows={[bar('champion', 0), bar('rival', 1)]} />
    {check && <Note>{wanted ? 'A fair contest: the pale marks are the scores per word.'
      : 'This contest is void: the answer is None.'} Your spell sent {check.value === null ? 'None' : show(check.value, 40)}.</Note>}
  </Frame>;
}

export const crumbs: Replay = {
  score: 'contests audited.',
  showcase: 0,
  explain(index, cases, checks) {
    const check = checks[index];
    const { champ, rival, seen, wanted } = read(cases[index]);
    if (check.value === null) return wanted
      ? 'Both scored the same texts and none was in training, so this contest counts. Your spell returned None.'
      : flaw(champ, rival, seen) + ' Your spell threw the contest out.';
    if (!wanted) return flaw(champ, rival, seen) + ' The contest cannot count: return None, not ' + show(check.value, 40) + '.';
    const problem = unusable(check, pair, '[champion, rival], two perplexities per word, or None');
    if (problem) return problem;
    const sent = list(check.value).map(num);
    const sides = [champ, rival];
    if (check.ok) return 'Both sides scored the same texts, and none was in training. Per word, the champion scores ' + fmt(wanted[0]) + ' and the rival ' + fmt(wanted[1])
      + ', however finely either one cuts.';
    if (close(sent[0], wanted[1]) && close(sent[1], wanted[0])) return 'The two are the wrong way round: champion first.';
    const i = close(sent[0], wanted[0]) ? 1 : 0;
    const side = sides[i];
    const [got, needed] = apart(sent[i], wanted[i]);
    const truth = (i ? 'The rival' : 'The champion') + '’s total surprise ' + say(surprise(side)) + ' over ' + count(side)
      + ' words gives ' + needed + '.';
    const why = close(sent[i], Math.exp(surprise(side) / pieces(side))) ? ', the figure per piece, which falls when a tokenizer cuts finer'
      : close(sent[i], sum(side.map(([text, nlls]) => Math.exp(sum(nlls) / words(text)))) / side.length)
        ? ', an average of one perplexity per text. Add all the surprise and all the words first'
        : close(sent[i], Math.exp(surprise(side) / sum(side.map(([text]) => text.length)))) ? ', which divides by letters, not words' : '';
    return truth + ' Your spell sent ' + got + why + '.';
  },
  View: Papers,
};
