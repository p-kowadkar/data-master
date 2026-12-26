import { Frame, Note, list, num, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Ask = [number, boolean];

function read([inputs, expected]: Fixture) {
  const audit = inputs[0] as Ask[];
  const lines = inputs[1] as number[];
  const budget = Number(inputs[2]);
  const at = (line: number) => ({
    leaks: audit.filter(([score, sealed]) => sealed && score < line).length,
    wrong: audit.filter(([score, sealed]) => !sealed && score >= line).length,
  });
  return { audit, lines, budget, at, wanted: expected as [number, number, number] | null };
}

const many = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
const counted = ({ leaks, wrong }: { leaks: number; wrong: number }) => many(leaks, 'leak') + ' and ' + many(wrong, 'wrong refusal');

function Desk(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { audit, lines, budget, at } = read(cases[selected]);
  const check = checks?.[selected];
  const first = num(list(check?.value)[0]);
  const mine = lines.includes(first) ? first : undefined;
  const top = Math.max(10, ...audit.map(([score]) => score), ...lines);
  const x = (score: number) => 30 + (score + .5) / (top + 1) * 96;
  // Equal scores stack upward so none hides another.
  const stack = audit.map(([score, sealed], i) => audit.slice(0, i).filter(([s, k]) => s === score && k === sealed).length);
  const tallest = Math.max(1, ...stack.map(n => n + 1));
  const sealedRow = 4 + tallest * 9;
  const fairRow = sealedRow + 6 + tallest * 9;
  const said = !check ? 'No line chosen yet.' : mine !== undefined ? 'Your line ' + mine + ' gives ' + counted(at(mine)) + '.'
    : check.value === null ? 'Your spell chose no line.' : 'Your spell chose no listed line.';
  const label = 'Audit of past asks by score. Sealed: ' + (audit.filter(([, sealed]) => sealed).map(([score]) => score).join(', ') || 'none')
    + '. Unsealed: ' + (audit.filter(([, sealed]) => !sealed).map(([score]) => score).join(', ') || 'none')
    + '. Lines to choose from: ' + lines.join(', ') + '. ' + said;

  return <Frame {...props} label="Audits" detail={([args]) => <>lines {(args[1] as number[]).join(', ')}<br />leaks allowed: {String(args[2])}</>}
    keys="Squares are sealed asks and circles are the others. A ringed mark is an error at your line, and everything right of the line is declined.">
    <svg className="line-chart" viewBox={'0 0 130 ' + (fairRow + 22)} role="img" aria-label={label}>
      {mine !== undefined && <rect className="line-shade" x={x(mine - .5)} y="1" width={126 - x(mine - .5)} height={fairRow + 5} />}
      <text x="2" y={sealedRow - 1}>sealed</text>
      <text x="2" y={fairRow - 1}>others</text>
      <path className="line-axis" d={'M28 ' + (sealedRow + 3) + 'H126M28 ' + (fairRow + 3) + 'H126'} />
      {audit.map(([score, sealed], i) => {
        const cy = (sealed ? sealedRow : fairRow) - 3 - stack[i] * 9;
        const wrong = mine !== undefined && (sealed ? score < mine : score >= mine);
        return <g key={i} className={(sealed ? 'line-sealed' : 'line-fair') + (wrong ? ' wrong' : '')}>
          {sealed ? <rect x={x(score) - 3} y={cy - 3} width="6" height="6" rx="1" /> : <circle cx={x(score)} cy={cy} r="3.2" />}
          {wrong && <circle className="line-ring" cx={x(score)} cy={cy} r="5.4" />}
        </g>;
      })}
      {lines.map((line, i) => <g key={i} className={'line-tick' + (line === mine ? ' mine' : '')}>
        <path d={'M' + x(line - .5) + ' ' + (fairRow + 6) + 'v6'} />
        <text x={x(line - .5)} y={fairRow + 19}>{line}</text>
      </g>)}
      {mine !== undefined && <path className={'line-chosen ' + (check!.ok ? 'tone-good' : 'tone-bad')} d={'M' + x(mine - .5) + ' 1V' + (fairRow + 6)} />}
    </svg>
    <Note>{mine !== undefined ? 'Line ' + mine + ': ' + counted(at(mine)) + '. ' : check ? said + ' ' : ''}Leaks allowed: {budget}.</Note>
  </Frame>;
}

export const line: Replay = {
  score: 'audits keep to the council’s terms.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.value !== null) {
      const problem = unusable(check, value => Array.isArray(value) && value.length === 3 && value.every(part => Number.isInteger(part)),
        '[line, leaks, wrong refusals] or None');
      if (problem) return problem;
    }
    const { lines, budget, at, wanted } = read(cases[index]);
    const truth = wanted === null ? 'Every listed line leaks more than ' + budget + ', so the answer is None.'
      : 'Line ' + wanted[0] + ' gives ' + counted(at(wanted[0])) + ', the fewest refusals of any line within ' + many(budget, 'leak') + '.';
    if (check.ok) return truth;
    if (check.value === null) return truth + ' Your spell gave up, though a line fits.';
    const [chosen, leaks, refused] = check.value as [number, number, number];
    if (!lines.includes(chosen)) return truth + ' Your ' + show(chosen) + ' is not one of the lines.';
    const real = at(chosen);
    if (real.leaks > budget) return truth + ' Your line ' + chosen + ' lets out ' + many(real.leaks, 'sealed record') + ', over what the council allows.';
    if (leaks !== real.leaks || refused !== real.wrong) return truth + ' Your counts for line ' + chosen + ' are off. It gives ' + counted(real) + '.';
    if (wanted && real.wrong === wanted[2]) return truth + ' Yours does as well, but the first listed line wins a tie.';
    return truth + ' Your line ' + chosen + ' stays safe but turns away ' + many(real.wrong, 'unsealed ask') + '.';
  },
  View: Desk,
};
