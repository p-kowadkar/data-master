import { Frame, Note, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { apart, close, fmt, isNumber, sum } from './shared';

const CUTS = [1, 2, 3, 4];
function read([args, wanted]: Fixture) {
  const [nlls, words] = args as [number[], number];
  return { nlls, words, total: sum(nlls), wanted: Number(wanted) };
}
/** The same guesses from a finer tokenizer: each piece split into equal parts, with the same total surprise. */
const cut = (nlls: number[], parts: number) => nlls.flatMap(x => Array<number>(parts).fill(x / parts));
const scores = (painted: ReplayProps['painted'], selected: number) =>
  painted ? CUTS.map((_, i) => num(painted[selected * CUTS.length + i]?.value)) : undefined;

/** A shared line of words, and the champion's pieces cut finer row by row, each with the score the spell gave. */
function Crumbs(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { nlls, words, total, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = num(answer(check));
  const rows = scores(painted, selected);
  const label = 'A text of ' + words + (words === 1 ? ' word' : ' words') + ' read as ' + nlls.length + ' pieces with surprise ' + nlls.map(say).join(', ')
    + ', ' + say(total) + ' in total. ' + (check ? 'The score per word is ' + say(wanted) + ', however finely the pieces are cut. ' : '')
    + (rows ? 'Your scores for the same guesses with each piece cut into 1, 2, 3 and 4 parts are ' + rows.map(fmt).join(', ') + '.'
      : check ? 'Your answer gives ' + (Number.isNaN(sent) ? 'no number' : fmt(sent)) + '.' : 'Cast to see your scores.');
  return <Frame {...props} label="Claims"
    keys="Top: the words of the shared text. Below: the same guesses, each piece cut into 1, 2, 3 and 4 parts, with your score for each."
    detail={fixture => <>{read(fixture).nlls.length} pieces<br />{read(fixture).words} {read(fixture).words === 1 ? 'word' : 'words'}</>}>
    <svg className="r5b-crumbs" viewBox="0 0 130 102" role="img" aria-label={label}>
      <rect className="r5b-night" x=".5" y=".5" width="129" height="101" rx="4" />
      <text className="r5b-small" x="5" y="7.500">the text: {words} {words === 1 ? 'word' : 'words'}</text>
      {Array.from({ length: Math.min(30, words) }, (_, i) => {
        const wide = 86 / Math.min(30, words);
        return <g key={i}>
          <rect className="r5b-word" x={5 + i * wide + .5} y="10" width={wide - 1} height="9" rx="1.500" />
          {wide >= 14 && <text x={5 + (i + .5) * wide} y="16.200">word</text>}
        </g>;
      })}
      {check && <text className="r5b-small" x="97" y="16">needs {fmt(wanted)}</text>}
      {CUTS.map((parts, row) => {
        const pieces = cut(nlls, parts);
        const wide = 86 / pieces.length;
        const y = 27 + row * 19;
        const score = rows ? rows[row] : row === 0 ? sent : NaN;
        return <g key={parts}>
          <text className="r5b-small" x="5" y={y - 1.500}>{pieces.length} pieces</text>
          {pieces.map((surprise, i) => <g key={i}>
            <rect className={'r5b-piece' + (Math.floor(i / parts) % 2 ? ' odd' : '')} x={5 + i * wide} y={y} width={wide} height="10" />
            {parts === 1 && wide >= 9 && <text className="r5b-inside" x={5 + (i + .5) * wide} y={y + 6.500}>{+surprise.toFixed(1)}</text>}
          </g>)}
          <text className={'r5b-score tone-' + (!check ? 'cool' : close(score, wanted) ? 'good' : 'bad')} x="97" y={y + 7}>
            {!check ? '·' : fmt(score)}
          </text>
        </g>;
      })}
    </svg>
    <Note>Total surprise {say(total)} on every row. Only the number of pieces changes.</Note>
  </Frame>;
}

export const crumbs: Replay = {
  score: 'claims audited.',
  samples: cases => cases.flatMap(([args]) => CUTS.map(parts => [cut(args[0] as number[], parts), args[1]])),
  showcase: 1,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const problem = unusable(check, isNumber, 'one number, the perplexity per word');
    if (problem) return problem;
    const { nlls, words, total, wanted } = read(cases[index]);
    const sent = num(check.value);
    const [got, needed] = apart(sent, wanted);
    const truth = 'A total surprise of ' + say(total) + ' over ' + words + (words === 1 ? ' word' : ' words') + ' is '
      + say(total / words) + ' per word, and exp of that is ' + needed + '.';
    const rows = scores(painted, index);
    const known = !!rows && rows.every(Number.isFinite);
    if (check.ok) {
      // A spell can be right here by luck, when there is one piece per word, and still move under the knife.
      return truth + (!known ? ' Yours matches.' : rows.every(score => close(score, wanted))
        ? ' Yours stays there however finely the pieces are cut.'
        : ' Yours matches here, but moves to ' + fmt(rows[3]) + ' when each piece is cut in four.');
    }
    const piece = close(sent, Math.exp(total / nlls.length)) ? ', the figure per piece' : '';
    const moves = known && !close(rows[3], rows[0])
      ? ', and it moves to ' + fmt(rows[3]) + ' when each piece is cut in four, with not one guess changed' : '';
    return truth + ' Your spell sent ' + got + piece + moves + '.';
  },
  View: Crumbs,
};
