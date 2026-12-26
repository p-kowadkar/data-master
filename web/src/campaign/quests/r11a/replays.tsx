import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { clerk } from './ClerkWindow';
import { witness } from './GlassWitness';
import { line } from './Line';
import { settle } from './Settle';
import { bells } from './TwoBells';
import './style.css';

export default {
  '11.1a': settle,
  '11.1': bells,
  '11.2': witness,
  '11.3a': line,
  '11.3': clerk,
} satisfies Record<keyof typeof scrolls, Replay>;
