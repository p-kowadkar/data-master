import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import { say, show } from '../../kit';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

/** The spell's list. A set also arrives as a list, so the type name has to rule it out. */
export const listOf = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;
/** True when the answer holds something the game cannot copy faithfully, such as a set or a range. */
export const odd = (check: WorkshopCheck) => !!check.actual?.includes('A value of type');
/** A real Python string. A NaN or an infinity also arrives as text, so check what Python printed. */
export const isText = (check?: WorkshopCheck) => typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '');
export const plural = (count: number, word: string) => say(count) + ' ' + word + (count === 1 ? '' : 's');
export const joined = (items: string[]) => items.length < 2 ? items.join('')
  : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** One entry of a returned list. Python's nan and inf arrive as words, not numbers. */
export const brief = (value: unknown, limit = 10) =>
  value === 'nan' || value === 'inf' || value === '-inf' ? value : show(value, limit);
/** Text cut to fit a small box. */
export const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, Math.max(1, limit - 1)) + '…' : text;

/** A drawing with its case cards beside it. Each quest writes its own last line for a card. */
export function Stage({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; detail: (fixture: Fixture) => ReactNode;
  verdict: (fixture: Fixture, check?: WorkshopCheck) => string; keys?: ReactNode;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>} verdict={verdict} />
      {props.select && keys && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}
