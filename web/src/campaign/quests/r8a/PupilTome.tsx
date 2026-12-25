import { list, num } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Scene, blank, close, count, drawn, fmt, fmtAll, nearly, seen, unreadable } from './shared';

function read([args, wanted]: Fixture) {
  const [teacher, truth, blend] = args as [number[], number, number];
  const top = Math.max(...teacher);
  // The Tome's pick, or -1 when two words tie for it.
  const pick = teacher.filter(p => p === top).length === 1 ? teacher.indexOf(top) : -1;
  return { teacher, truth, blend, pick, wanted: wanted as number[] };
}
const mixed = (teacher: number[], truth: number, blend: number) => teacher.map((p, i) => blend * p + (i === truth ? 1 - blend : 0));
const fits = (got: number[], wanted: number[]) => got.length === wanted.length && got.every((value, i) => close(value, wanted[i]));

/** Each word's target as two bars: what it should be, split by where it comes from, and what the spell made. */
function Lantern(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { teacher, truth, blend, pick, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = list(drawn(check)).map(num);
  const wide = (value: number) => Math.max(0, Math.min(1, value)) * 49;
  const label = 'Targets for the pupil, with blend ' + fmt(blend) + '. ' + teacher.map((p, i) =>
    'Word ' + i + (i === truth ? ', the labelled truth' : '') + (i === pick ? ', the Tome’s top pick' : '') + ': the Tome gives ' + fmt(p)
    + ', the target should be ' + fmt(wanted[i])
    + (check ? ', yours is ' + (Number.isFinite(got[i]) ? fmt(got[i]) : 'no number') : '') + '.').join(' ')
    + (check ? '' : ' Nothing is cast yet.');
  const height = teacher.length * 20 + 12;
  return <Scene {...props} label="Lessons"
    keys="Top bar: the target, blue from the Tome and gold from the label. Lower bar: your target."
    detail={fixture => { const lesson = read(fixture); return <>{fmtAll(lesson.teacher)}<br />truth {lesson.truth} · blend {fmt(lesson.blend)}</>; }}
    verdict={(fixture, result) => blank(result) || (result?.ok ? 'Taught right'
      : list(result?.value).length !== read(fixture).wanted.length ? 'Wrong shape' : 'Wrong target')}>
    <svg className="r8a-svg" viewBox={'0 0 120 ' + (height + 1)} role="img" aria-label={label}>
      <rect className="r8a-bg" x=".5" y=".5" width="119" height={height} rx="4" />
      <text className="r8a-warm" x="5" y="9">blend {fmt(blend)}</text>
      <text className="r8a-soft" x="116" y="9" textAnchor="end">{check ? 'need / yours' : 'need'}</text>
      {teacher.map((p, i) => {
        const y = 13 + i * 20;
        const fromTome = wide(blend * p);
        const value = got[i] ?? NaN;
        const tone = close(value, wanted[i]) ? ' good' : ' bad';
        return <g key={i}>
          <text x="5" y={y + 7}>word {i}</text>
          <text className={i === truth ? 'r8a-warm' : 'r8a-blue'} x="5" y={y + 15}>
            {i === truth ? i === pick ? 'true, pick' : 'true' : i === pick ? 'Tome’s pick' : ''}
          </text>
          <path className="r8a-track" d={'M43 ' + (y + 1) + 'h49v6h-49zM43 ' + (y + 10) + 'h49v6h-49z'} />
          <rect className="r8a-tome" x="43" y={y + 1} width={fromTome} height="6" />
          {i === truth && <rect className="r8a-label" x={43 + fromTome} y={y + 1} width={Math.max(0, wide(wanted[i]) - fromTome)} height="6" />}
          {Number.isFinite(value) && <rect className={'r8a-bar' + tone} x="43" y={y + 10} width={wide(value)} height="6" />}
          {/* A target above 1 runs off the end of its track. */}
          {value > 1 && <path className="r8a-bar bad" d={'M92.5 ' + (y + 10) + 'l3 3-3 3z'} />}
          <text className="r8a-value" x="96" y={y + 7}>{fmt(wanted[i])}</text>
          {check && <text className={'r8a-value' + tone} x="96" y={y + 16}>{fmt(value)}</text>}
        </g>;
      })}
    </svg>
  </Scene>;
}

export const lantern: Replay = {
  score: 'lessons taught right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unreadable(check, 'a list of targets, one per word');
    if (problem) return problem;
    const { teacher, truth, blend, pick, wanted } = read(cases[index]);
    const got = list(check.value).map(num);
    const sure = pick >= 0 && pick !== truth;
    const facts = 'The labelled truth is word ' + truth + (sure ? ', though the Tome puts ' + fmt(teacher[pick]) + ' on word ' + pick : '')
      + '. With blend ' + fmt(blend) + ' the targets are ' + fmtAll(wanted) + '.';
    if (check.ok) return facts + ' Yours match.';
    if (got.length !== wanted.length) return facts + ' Yours holds ' + count(got.length, 'entry', 'entries') + '. Return one target for each of the '
      + count(wanted.length, 'word') + '.';
    if (got.some(Number.isNaN)) return facts + ' Yours is ' + seen(check.value, 40) + ', and every entry has to be a number.';
    if (sure && fits(got, mixed(teacher, pick, blend))) return facts + ' Yours are ' + fmtAll(got)
      + ', which gives the label’s share to word ' + pick + ', the Tome’s pick.';
    return facts + (nearly(got, wanted) || ' Yours are ' + fmtAll(got) + '.');
  },
  View: Lantern,
};
