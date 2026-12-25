import { Note, Tokens, answer, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import './style.css';

function read([[seed, version, stops], wanted]: Fixture) {
  return { seed: Number(seed), version: Number(version), stops: stops as string[], wanted: wanted as string[] };
}

/** The route a spell sent back, or undefined when it sent no list. */
function road(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
}

const stop = (value: unknown) => typeof value === 'string' && value
  ? value.length > 12 ? value.slice(0, 11) + '…' : value : show(value, 12);
const route = (stops: unknown[]) => stops.length
  ? stops.slice(0, 8).map(stop).join(', ') + (stops.length > 8 ? ', …' : '') : 'nowhere';
/** By value, so two runs that send back the same nested list count as the same stop. */
const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);
/** The first place two routes part, or -1 when they match. */
function parting(one: unknown[], other: unknown[]) {
  const length = Math.max(one.length, other.length);
  for (let i = 0; i < length; i++) if (!same(one[i], other[i])) return i;
  return -1;
}
/** A route as chips, teal where Nia went too and ringed where it leaves the player's first run. */
const chips = (stops: unknown[], wanted: unknown[], first = stops): Chip[] => stops.map((value, i) =>
  ({ text: stop(value), sub: i + 1, tone: same(value, wanted[i]) ? 'good' : 'bad', mark: !same(value, first[i]) }));

function Trail(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const { seed, version, stops, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = road(check);
  // The same log once more, with the cards in reverse order.
  const again = got && stops.length > 1 ? road(painted?.[selected]) : undefined;
  const repeats = got && again ? parting(got, again) < 0 : undefined;
  const label = 'The log says seed ' + seed + ' and version ' + version + '. The cards came out as ' + route(stops)
    + '. Nia’s road goes ' + route(wanted) + '.'
    + (got ? ' Your replay goes ' + route(got) + '.' : check ? ' Your spell sent back no route.' : ' Your replay has not been cast yet.')
    + (again ? ' With the cards reversed it goes ' + route(again) + (repeats ? ', the same road.' : ', a different road.') : '');
  return <div className="replay wide">
    <figure>
      <div className="r0b-trail">
        <Tokens label={label} rows={[
          { name: 'the log', items: [{ text: 'seed ' + seed, tone: 'warm' }, { text: 'version ' + version, tone: 'warm' }] },
          { name: 'cards as they came', items: stops.map(value => ({ text: value, tone: 'dim' })), empty: 'no cards' },
          { name: 'Nia’s road', items: wanted.map((value, i) => ({ text: value, sub: i + 1, tone: 'plain' })), empty: 'nowhere to go' },
          { name: 'your replay', items: got ? chips(got, wanted) : [], empty: got ? 'nowhere' : check ? 'no route' : 'waiting for your spell' },
          ...(again ? [{ name: 'your replay, cards reversed', items: chips(again, wanted, got), empty: 'nowhere' }] : []),
        ]} />
      </div>
      {again && <Note>{repeats ? 'Reversing the cards left your road the same.'
        : 'Same log, cards reversed, another road. This run does not repeat.'}</Note>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Logs" detail={fixture => {
        const { seed, version, stops } = read(fixture);
        return <small>seed {seed}, version{'\u00a0'}{version}<br />{stops.join(' ') || 'no cards'}</small>;
      }} verdict={(fixture, check) => {
        const { wanted } = read(fixture);
        if (!check) return wanted.length ? 'First: ' + wanted[0] : 'No stops';
        if (check.ok) return 'Same road';
        const got = road(check);
        if (!got) return 'No route';
        const at = parting(got, wanted);
        return at < 0 ? 'Not the road' : at >= wanted.length ? 'Too long' : at >= got.length ? 'Cut short' : 'Strays at ' + (at + 1);
      }} />
      {select && <p className="replay-key">Teal: Nia went there on that turn. Coral: she did not. A pale ring marks where the reversed run leaves your first one.</p>}
    </div>
  </div>;
}

export const wagon: Replay = {
  score: 'runs replay the same road.',
  // Each log again with its cards in reverse, to see whether the spell takes the same road.
  samples: cases => cases.map(([[seed, version, stops]]) => [seed, version, [...(stops as string[])].reverse()]),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list, which keeps the order.';
    }
    const problem = unusable(check, Array.isArray, 'a list of stop names');
    if (problem) return problem;
    const { seed, version, stops, wanted } = read(cases[index]);
    const got = check.value as unknown[];
    const again = stops.length > 1 ? road(painted?.[index]) : undefined;
    const shaken = !!again && parting(got, again) >= 0;
    const truth = wanted.length ? 'Seed ' + seed + ', version ' + version + ' and alphabetical cards give ' + route(wanted) + '.'
      : 'With no cards, the road is empty.';
    if (check.ok) {
      return truth + (shaken ? ' Yours matches here, but reverse the cards and it takes another road.'
        : again ? ' Yours matches, even with the cards reversed.' : ' Yours matches.');
    }
    const at = parting(got, wanted);
    const slip = at < 0 ? 'Yours is not that road'
      : !got.length ? 'Yours goes nowhere'
        : !wanted.length ? 'Yours still visits ' + stop(got[0])
        : at >= wanted.length ? 'Yours goes on to ' + stop(got[at]) + ' after the last card'
          : at >= got.length ? 'Yours ends before stop ' + (at + 1) + ', ' + wanted[at]
            : 'At stop ' + (at + 1) + ' yours goes to ' + stop(got[at]) + ' instead of ' + wanted[at];
    return truth + ' ' + slip + (shaken ? ', and reversing the cards changes your road.' : '.');
  },
  showcase: 1,
  View: Trail,
};
