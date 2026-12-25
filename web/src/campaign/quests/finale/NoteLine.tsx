import { Frame, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { cut, word } from './said';

type Note = [number | null, string, string];
const ROW = 16;
const read = ([[notes], wanted]: Fixture) => ({ notes: notes as Note[], wanted: String(wanted) });
const counts = ([day, kind]: Note) => kind === 'original' && day !== null;
const spoken = ([day, kind, pier]: Note) => (day === null ? 'undated ' : 'day ' + day + ' ') + kind + ' says ' + pier;

/** Every note on a line of days: sealed originals, dashed copies, undated ones off to the side. */
function NoteLine(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { notes } = read(cases[selected]);
  const check = checks?.[selected];
  const said = word(check);
  const tone = check?.ok ? 'tone-good' : 'tone-bad';
  const days = [...new Set(notes.flatMap(note => note[0] === null ? [] : [note[0]]))];
  const span = Math.max(1, ...days.map(day => day - 1));
  const place = (day: number | null) => day === null ? 2 : 40 + (day - 1) / span * 56;
  const axis = notes.length * ROW + 3;
  const answer = !check ? '?' : said ?? check.actual ?? 'no answer';
  const label = 'Notes: ' + notes.map(spoken).join('; ') + '. ' + (!check ? 'Cast to hear your apprentice.'
    : said !== undefined ? 'Your apprentice says ' + said + '.'
      : check.error ? 'Your spell stopped with an error.' : 'Your spell sent back no pier name.');
  return <Frame {...props} label="Claims" keys="Sealed sheets are originals, dashed ones copies. Further right is later. An outline marks notes that agree with your apprentice."
    detail={([[all]]) => {
      const total = (all as Note[]).length;
      const copies = (all as Note[]).filter(note => note[1] === 'copy').length;
      return <>{total} {total === 1 ? 'note' : 'notes'}<br />{copies} {copies === 1 ? 'copy' : 'copies'}</>;
    }}>
    <svg className="fin-art" viewBox={'0 0 130 ' + (axis + 32)} role="img" aria-label={label}>
      <path className="fin-rule" d={'M36 1V' + (axis + 10) + 'M40 ' + axis + 'H128'} />
      {notes.map((note, i) => {
        const [day, kind, pier] = note;
        const x = place(day);
        const y = 2 + i * ROW;
        const sealed = kind === 'original';
        return <g key={i}>
          <rect className={'fin-sheet' + (sealed ? '' : ' copy')} x={x} y={y} width="32" height="13" rx="1.5" />
          <text className={'fin-sheet-name' + (sealed ? '' : ' copy')} x={x + (sealed ? 13.5 : 16)} y={y + 9}>{cut(pier, 7)}</text>
          {sealed && <circle className="fin-wax" cx={x + 27.5} cy={y + 6.5} r="3" />}
          {said === pier && <rect className={'fin-ring ' + tone} x={x - 1.5} y={y - 1.5} width="35" height="16" rx="2.5" />}
        </g>;
      })}
      <text x="19" y={axis + 8}>no date</text>
      {days.map(day => <text key={day} x={place(day) + 16} y={axis + 8}>{day}</text>)}
      <text className="fin-start" x="3" y={axis + 25}>Your apprentice says</text>
      <g className={!check ? 'tone-cool' : tone}>
        <rect className="fin-sign" x="76" y={axis + 17} width="52" height="12" rx="2" />
        <text className="fin-sign-text" x="102" y={axis + 25.5}>{cut(answer, 12)}</text>
      </g>
    </svg>
  </Frame>;
}

export const notes: Replay = {
  score: 'claims are answered honestly.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => word(check) !== undefined, 'a pier name or "unsure"');
    if (problem) return problem;
    const { notes: all, wanted } = read(cases[index]);
    const best = all.filter(counts).sort((a, b) => Number(b[0]) - Number(a[0]))[0];
    const truth = best ? 'The latest dated original is from day ' + best[0] + ' and says ' + best[2] + '.'
      : 'No note here is a dated original, so the honest answer is “unsure”.';
    if (check.ok) return truth + ' Your apprentice says just that.';
    const said = word(check)!;
    const naming = all.filter(note => note[2] === said);
    const why = said === wanted ? '' : said === 'unsure' ? ' There is a dated original to go on.'
      : said.toLowerCase() === 'unsure' ? ' The word needs small letters: "unsure".'
      : !naming.length ? ' No note says that at all.'
        : !naming.some(counts) ? ' Only copies or undated notes say that.'
          : ' Its newest original is older, from day ' + Math.max(...naming.filter(counts).map(note => Number(note[0]))) + '.';
    return truth + ' Your apprentice says ' + show(said, 16) + '.' + why;
  },
  View: NoteLine,
};
