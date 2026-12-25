import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import type { Fixture } from '../../../workshop/exercises';
import type { ReplayProps, WorkshopCheck } from '../../kit';

/** The usual layout, with each region quest wording its own case cards. */
export function Board({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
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

/** A whole number the spell sent back, or NaN for anything else. */
export const whole = (value: unknown) => typeof value === 'number' && Number.isInteger(value) ? value : NaN;
