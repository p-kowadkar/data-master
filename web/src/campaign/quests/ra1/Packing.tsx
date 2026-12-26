import { Bars, Tokens, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';
import { Layout, clip, listed, plural } from './shared';

type Note = [string, string, number, number];
type Packed = [unknown[], unknown[], unknown[]];

const read = ([[notes, budget], wanted]: Fixture) => ({ notes: notes as Note[], budget: Number(budget), wanted: wanted as Packed });
const isPacked = (value: unknown): value is Packed => Array.isArray(value) && value.length === 3 && value.every(Array.isArray);
const name = (item: unknown) => typeof item === 'string' ? clip(item, 22) : show(item, 14);
const tokens = (notes: Note[], packed: unknown[]) => packed.reduce<number>((sum, item) => sum + (notes.find(note => note[0] === item)?.[3] ?? 0), 0);

function Satchel(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { notes, budget, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = check?.value;
  const mine = isPacked(value) ? value : undefined;
  const author = (item: unknown) => notes.find(note => note[0] === item)?.[1];
  // A note is judged by the list it belongs in, so one stray does not spoil the notes after it.
  const pile = (items: unknown[], at: number): Chip[] => {
    const here = items.filter((item, i) => (wanted[at] as unknown[]).includes(item) && items.indexOf(item) === i);
    const due = wanted[at].filter(item => here.includes(item));
    return items.map((item, i) => {
      const by = author(item);
      const home = wanted.findIndex(list => list.includes(item));
      const fault = by === undefined ? 'no such note' : at === 0 && by !== 'captain' ? 'not an order'
        : items.indexOf(item) !== i ? 'listed twice'
          : home !== at ? (home === 2 ? 'no room for it' : at === 2 ? 'still fits' : 'an order')
            : here.indexOf(item) !== due.indexOf(item) ? 'out of order' : '';
      return { text: name(item), sub: [by, fault].filter(Boolean).join(', '), tone: fault ? 'bad' : 'good' };
    });
  };
  const used = mine ? tokens(notes, [...mine[0], ...mine[1]]) : 0;
  const lost = mine ? notes.map(note => note[0]).filter(words => !mine.flat().includes(words)) : [];
  const out: Chip[] = !mine ? [] : [...pile(mine[2], 2), ...lost.map((words): Chip => ({ text: name(words), sub: 'not listed', tone: 'bad' }))];
  const said = !check ? ' Not packed yet.' : !mine ? ' Your spell did not send back orders, quoted and left.'
    : ' Your orders: ' + (mine[0].map(name).join(', ') || 'none') + '. Quoted: ' + (mine[1].map(name).join(', ') || 'none')
      + '. Left out: ' + (out.map(chip => chip.text + ' (' + chip.sub + ')').join(', ') || 'none') + '.';
  return <Layout {...props} label="Satchels"
    detail={fixture => <>budget {read(fixture).budget}<br />{plural(read(fixture).notes.length, 'note')}</>}
    verdict={(_, result) => !result ? 'to pack' : result.ok ? 'packed' : isPacked(result.value) ? 'mispacked' : 'No answer'}
    keys="Each note shows who wrote it, then its value and token cost. Gold notes are the captain’s.">
    <Tokens label={'A budget of ' + budget + ' tokens. Notes: ' + notes.map(([words, by, worth, cost]) =>
      words + ', by ' + by + ', value ' + worth + ', cost ' + cost).join('; ') + '.' + said} rows={[{
      name: 'notes on the table',
      items: notes.map(([words, by, worth, cost]): Chip =>
        ({ text: name(words), sub: by + ' · ' + worth + ' for ' + cost, tone: by === 'captain' ? 'warm' : 'cool' })),
    }, ...(!check ? [] : [
      { name: 'orders', items: pile(mine?.[0] ?? [], 0), empty: mine ? 'none' : 'nothing came back' },
      { name: 'quoted', items: pile(mine?.[1] ?? [], 1), empty: mine ? 'none' : 'nothing came back' },
      { name: 'left out', items: out, empty: mine ? 'none' : 'nothing came back' },
    ])]} />
    {mine && <Bars label={'Your satchel uses ' + used + ' of ' + budget + ' tokens.'} max={Math.max(budget, used, 1)}
      rows={[{ name: 'tokens used', value: used, goal: budget, tone: used > budget ? 'bad' : 'cool', text: used + ' of ' + budget }]} />}
  </Layout>;
}

export const packing: Replay = {
  score: 'satchels are filled right.',
  // The first satchel where a poster’s shout passes for an order.
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, isPacked, '[orders, quoted, left], three lists');
    if (problem) return problem;
    const { notes, budget, wanted } = read(cases[index]);
    const [orders, quoted, left] = check.value as Packed;
    if (check.ok) {
      const heard = wanted[1] as string[];
      return 'Packed by value per token. Only the captain’s words are orders'
        + (heard.length ? ', and ' + listed(heard.map(words => '“' + words + '”')) + (heard.length === 1 ? ' stays' : ' stay') + ' quoted.' : '.')
        + (wanted[2].length ? ' What did not fit is listed, so the choice can be checked later.' : '');
    }
    const note = (words: unknown) => notes.find(item => item[0] === words);
    const shouted = orders.map(note).find(item => item && item[1] !== 'captain');
    if (shouted) {
      return '“' + shouted[0] + '” was written by the ' + shouted[1] + ', not the captain, so it is quoted text, however much it sounds like an order.';
    }
    const demoted = quoted.map(note).find(item => item && item[1] === 'captain');
    if (demoted) return '“' + demoted[0] + '” is the captain’s own, so it is an order.';
    const packed = [...orders, ...quoted];
    const used = tokens(notes, packed);
    if (used > budget) return 'Those notes cost ' + used + ' tokens, over the budget of ' + budget + '.';
    const due = [...wanted[0], ...wanted[1]];
    const missed = notes.find(([words]) => due.includes(words) && !packed.includes(words));
    if (missed) {
      return '“' + missed[0] + '” gives ' + missed[2] + ' for ' + plural(missed[3], 'token')
        + ' and still fits when its turn by value per token comes. Yours left it out.';
    }
    const silent = notes.find(([words]) => !packed.includes(words) && !left.includes(words));
    if (silent) return '“' + silent[0] + '” did not fit, and your spell never says so. It belongs in left.';
    return 'Check the three lists and their order: highest value per token first, and in left only the notes that did not fit.';
  },
  View: Satchel,
};
