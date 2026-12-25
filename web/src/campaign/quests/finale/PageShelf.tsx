import { show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { CaseCards } from '../../replay';
import { cut, entries } from './said';

type Check = [string, string, boolean];
type Page = { text: string; note: string; tone: Tone; open?: boolean };
const read = ([[history, author, text, checks], wanted]: Fixture) => ({
  history: history as string[], author: String(author), text: String(text),
  checks: checks as Check[], wanted: wanted as string[],
});
const line = (value: unknown) => typeof value === 'string' ? value : show(value, 26);
const called = (author: string) => author === 'demon' ? 'the demon' : author;

/** The pages the spell returned, each compared with the page that belongs in that place. */
function pages(fixture: Fixture, got: unknown[]): Page[] {
  const { history, wanted } = read(fixture);
  return Array.from({ length: Math.max(got.length, wanted.length) }, (_, i): Page => {
    if (i >= got.length) return { text: wanted[i], note: 'missing from yours', tone: 'bad', open: true };
    if (got[i] === wanted[i]) return i < history.length ? { text: wanted[i], note: 'kept', tone: 'plain' }
      : { text: wanted[i], note: 'checked and added', tone: 'good' };
    const note = i < history.length ? (got.includes(history[i]) ? 'old page moved' : 'old page lost')
      : i < wanted.length ? 'wrong line' : 'not earned';
    return { text: line(got[i]), note, tone: 'bad' };
  });
}

const STEP = 20;
function PageShelf(props: ReplayProps) {
  const { cases, checks: results, selected, select } = props;
  const fixture = cases[selected];
  const { history, author, text, checks } = read(fixture);
  const check = results?.[selected];
  const got = entries(check);
  const shelf: Page[] = got ? pages(fixture, got) : history.map(old => ({ text: old, note: 'on the shelf', tone: 'plain' }));
  const shown = shelf.slice(0, 6);
  const seals = checks.slice(0, 6);
  const sealsEnd = 31 + Math.max(1, Math.ceil(seals.length / 3)) * 40;
  const height = sealsEnd + 10 + shown.length * STEP + (shelf.length > 6 ? 9 : 0);
  const signed = checks.map(([kind, who, ok]) => kind + ' by ' + who + (ok ? ' passed' : ' failed')).join(', ') || 'none';
  const title = !check ? 'The Library now' : got ? 'Your Library' : 'The Library (no list came back)';
  const label = 'A correction from ' + called(author) + ': ' + text + '. Checks: ' + signed + '. ' + title + ': '
    + (shown.map((page, i) => 'version ' + (i + 1) + ' ' + page.text + ', ' + page.note).join('; ') || 'empty') + '.';
  return <div className="replay">
    <figure>
      <svg className="fin-art" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
        <text className="fin-start" x="2" y="6">{cut(called(author), 10)} brings</text>
        <g className="tone-warm fin-open">
          <rect className="fin-page" x="2" y="10" width="126" height="13" rx="2" />
          <text className="fin-page-text" x="65" y="19">{cut(text, 30)}</text>
        </g>
        {!seals.length && <text x="65" y="50">no checks at all</text>}
        {seals.map(([kind, who, ok], i) => {
          const x = 22 + (i % 3) * 43;
          const y = 42 + Math.floor(i / 3) * 40;
          const own = who === author;
          return <g key={i} className={own ? 'tone-dim fin-open' : ok ? 'tone-good' : 'tone-bad'}>
            <circle className="fin-seal" cx={x} cy={y} r="12" />
            <text className="fin-seal-text" x={x} y={y + 2}>{cut(kind, 7)}</text>
            <text x={x} y={y + 19}>{cut(who, 9)}</text>
            <text className="fin-small" x={x} y={y + 25.5}>{(ok ? 'passed' : 'failed') + (own ? ', own work' : '')}</text>
          </g>;
        })}
        <text className="fin-start" x="2" y={sealsEnd + 6}>{title}</text>
        {shown.map((page, i) => {
          const y = sealsEnd + 10 + i * STEP;
          return <g key={i} className={'tone-' + page.tone + (page.open ? ' fin-open' : '')}>
            <rect className="fin-page" x="2" y={y} width="126" height="18" rx="2" />
            <text className="fin-page-text fin-start" x="6" y={y + 8}>v{i + 1} · {cut(page.text, 28)}</text>
            <text className="fin-page-text fin-end fin-small" x="124" y={y + 15}>{page.note}</text>
          </g>;
        })}
        {shelf.length > 6 && <text x="65" y={height - 2}>+{shelf.length - 6} more pages</text>}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Corrections"
        detail={([[, from, words]]) => <small>“{cut(String(words), 16)}”<br />from {called(String(from))}</small>}
        verdict={([[old], wanted], result) => {
          const grows = (wanted as string[]).length > (old as string[]).length;
          if (!result) return grows ? 'Needs adding' : 'Needs keeping out';
          if (result.ok) return grows ? 'Added' : 'Kept out';
          return result.error ? 'No answer' : 'Wrong pages';
        }} />
      {select && <p className="replay-key">A dashed seal is the author checking their own work.</p>}
    </div>
  </div>;
}

export const shelf: Replay = {
  score: 'corrections are handled right.',
  showcase: 1,
  explain(index, cases, results) {
    const check = results[index];
    const problem = unusable(check, () => entries(check) !== undefined, 'the list of versions');
    if (problem) return problem;
    const { history, author, text, checks } = read(cases[index]);
    const good = (wanted: string) => checks.some(([kind, who, ok]) => kind === wanted && ok && who !== author);
    const tested = good('test');
    const reviewed = good('review');
    const grows = tested && reviewed;
    const missing = !tested && !reviewed ? 'test or review' : !tested ? 'test' : 'review';
    const truth = grows
      ? 'A test and a review both passed, each by someone other than ' + called(author) + ', so “' + text
        + '” becomes version ' + (history.length + 1) + ' and the old pages stay.'
      : 'There is no passing ' + missing + ' by anyone but ' + called(author) + ', so the Library stays as it was.';
    if (check.ok) return truth + ' Yours does just that.';
    const got = entries(check)!;
    const inside = got.includes(text);
    const harmed = history.some((old, i) => got[i] !== old);
    // With no old page harmed, whatever is wrong sits after them.
    const extra = got.slice(history.length);
    const fault = !grows && inside ? 'Yours lets the correction in' + (harmed ? ' and disturbs an old page.' : '.')
      : harmed ? (inside ? 'Yours adds it, but an old page is written over or moved.' : 'Yours changes or drops an old page.')
        : !extra.length ? 'Yours never adds it.'
          : !grows ? 'Yours adds a version that was not earned.'
            : extra.length > 1 ? 'Yours adds more than one new version.'
              : 'Yours adds ' + show(extra[0], 24) + ' instead of the correction.';
    return truth + ' ' + fault;
  },
  View: PageShelf,
};
