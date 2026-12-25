import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import { show } from '../../kit';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

/** The kit's layout with cards that word their own answers, since a list or dictionary cut at 14 characters says nothing. */
export function Board({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; keys: string; detail: (fixture: Fixture) => ReactNode;
  verdict: (fixture: Fixture, check?: WorkshopCheck) => string;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>} verdict={verdict} />
      {props.select && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}

/** Keeps a card's last line short enough to read. */
export const clip = (text: string) => text.length > 40 ? text.slice(0, 39) + '…' : text;
/** A card's last line when the spell sent back something of the wrong kind. */
export const stray = (check: WorkshopCheck) => check.error || check.value === undefined ? 'No answer' : 'Sent ' + show(check.value, 14);
