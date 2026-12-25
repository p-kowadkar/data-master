import { answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Board, clip, stray } from './Cards';

type Runner = [string, number, number, number];
type Heat = [number, Runner[]];

function read([[races, room, bar], wanted]: Fixture) {
  return { heats: races as Heat[], room: room as number, bar: bar as number, winners: wanted as (string | null)[] };
}

const long = (length: number) => say(length) + 'k tokens';
const out = ([, gb, , score]: Runner, room: number, bar: number) => gb > room ? 'too big' : score < bar ? 'under bar' : '';
const facts = ([, gb, ms, score]: Runner) => say(ms) + ' ms, ' + say(gb) + ' GB, ' + say(score) + '%';
/** A name reads bare. Anything else, the text "None" included, keeps the marks that show what it is. */
const pickName = (value: unknown) => typeof value === 'string' && value !== 'None'
  ? (value.length > 16 ? value.slice(0, 15) + '…' : value) : show(value, 14);
const names = (picks: unknown[]) => picks.map(pickName).join(', ') || 'no picks';

function card([, wanted]: Fixture, check?: WorkshopCheck) {
  const right = names(wanted as unknown[]);
  if (!check) return 'Needs ' + clip(right);
  if (check.ok) return right;
  return Array.isArray(check.value) ? 'Sent ' + clip(names(check.value)) : stray(check);
}

function Race(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { heats, room, bar, winners } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const picks = Array.isArray(value) ? value : undefined;
  const slowest = Math.max(1, ...heats.flatMap(([, runners]) => runners.map(runner => runner[2])));
  const sent = (i: number) => !picks ? 'no list' : i >= picks.length ? 'nothing' : pickName(picks[i]);

  const label = 'Delay, memory and accuracy of each runner at each length. Room ' + say(room) + ' GB, accuracy bar ' + say(bar) + '%. '
    + heats.map(([length, runners], i) => 'At ' + long(length) + ': ' + runners.map(runner => {
      const why = out(runner, room, bar);
      return runner[0] + ' ' + facts(runner) + (why ? ', ' + why : ', qualifies');
    }).join('; ') + (check ? '. Your pick: ' + sent(i) + '.' : '.')).join(' ')
    + (picks && picks.length > heats.length ? ' Your spell sent ' + picks.length + ' picks for ' + heats.length + ' heats.' : '');

  return <Board {...props} label="Race cards"
    keys="Bar: delay per token, shorter is faster. A struck runner does not qualify. The flag is your pick."
    verdict={card}
    detail={([args]) => {
      const [races, gb, score] = args as [Heat[], number, number];
      return <>{races.map(([length]) => say(length) + 'k').join(', ')}<br />room {say(gb)} GB, bar {say(score)}%</>;
    }}>
    <div className="race-board" role="group" aria-label={label}>
      <p className="race-rule">Room <b>{say(room)} GB</b> · bar <b>{say(bar)}%</b></p>
      {heats.map(([length, runners], i) => {
        const right = picks !== undefined && i < picks.length && picks[i] === winners[i];
        return <div className="race-heat" key={i}>
          <div className="race-head">
            <b>{long(length)}</b>
            {check && <span className={'tone-' + (right ? 'good' : 'bad')}>you: {sent(i)}</span>}
          </div>
          {runners.map((runner, r) => {
            const [name, gb, ms, score] = runner;
            const why = out(runner, room, bar);
            const mine = picks?.[i] === name;
            return <div key={r} className={'race-run' + (why ? ' out' : '') + (mine ? ' mine tone-' + (right ? 'good' : 'bad') : '')}>
              <span className="race-name">{mine && '⚑ '}{name}</span>
              <span className="race-track"><i style={{ width: Math.max(2, ms / slowest * 100) + '%' }} /></span>
              <span className="race-ms">{say(ms)} ms</span>
              <span className="race-stats">{say(gb)} GB · {say(score)}%{why && <em> {why}</em>}</span>
            </div>;
          })}
        </div>;
      })}
    </div>
  </Board>;
}

export const race: Replay = {
  score: 'race cards are called right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value), 'a list with one name for each heat');
    if (problem) return problem;
    const { heats, room, bar, winners } = read(cases[index]);
    const value = check.value as unknown[];
    if (check.ok) {
      const different = new Set(winners.map(name => name ?? 'nobody')).size > 1;
      return 'By length the picks are ' + heats.map(([length], i) => (winners[i] ?? 'nobody') + ' at ' + say(length) + 'k').join(', ')
        + (different ? '. No single answer serves every heat.' : '. That result holds for these lengths only.');
    }
    if (value.length !== heats.length) {
      return 'There are ' + heats.length + ' heats here, so send ' + heats.length + ' picks. Your spell sent ' + value.length + '.';
    }
    const i = winners.findIndex((name, at) => value[at] !== name);
    if (i < 0) return 'Your spell sent ' + show(value, 40) + '.';
    const [length, runners] = heats[i];
    const winner = runners.find(runner => runner[0] === winners[i]);
    const truth = winner ? 'At ' + long(length) + ' the fastest qualifier is ' + winner[0] + ': ' + facts(winner) + '.'
      : 'At ' + long(length) + ' no runner both fits in ' + say(room) + ' GB and reaches ' + say(bar) + '%, so the pick is None.';
    const mine = runners.find(runner => runner[0] === value[i]);
    if (!mine) return truth + (value[i] === null ? ' Your spell picked nobody there.' : ' Your spell sent ' + show(value[i]) + ' there.');
    const [name, gb, ms, score] = mine;
    return truth + ' Your spell picked ' + name + ', which ' + (gb > room ? 'needs ' + say(gb) + ' GB there.'
      : score < bar ? 'scores only ' + say(score) + '% there.'
        : winner && ms === winner[2] ? 'ties on delay but is listed later.' : 'takes ' + say(ms) + ' ms there.');
  },
  View: Race,
};
