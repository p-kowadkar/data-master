import type { ReactNode } from 'react';
import type { WorkshopCheck } from '../../../rpg/magic';
import { show } from '../../kit';
import type { Fixture, ReplayProps } from '../../kit';
import { CaseCards } from '../../replay';

/** The kit's copy of a value, with Python's nan and inf left unquoted. */
export const shown = (value: unknown, limit = 24) =>
  value === 'nan' || value === 'inf' || value === '-inf' ? value : show(value, limit);
/** A value inside a list. A range or zip in there arrives as null, so null can't be called None. */
export const inCell = (value: unknown, limit: number) => value === null ? '?' : shown(value, limit);
export const count = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');
/** A set reaches the replay as a sorted list, so only Python's printout gives it away. */
export const hasSet = (check?: WorkshopCheck) => Boolean(check && !check.ok && check.actual?.includes('A value of type set'));

/** The kit's layout, for answers too large to print on a case card. */
export function Board({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; keys: ReactNode;
  detail: (fixture: Fixture) => ReactNode; verdict: (fixture: Fixture, check?: WorkshopCheck) => string;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>} verdict={verdict} />
      {props.select && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}
