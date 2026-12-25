import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { glassblower } from './Glassblower';
import { relayForge } from './RelayForge';
import { transmission } from './Transmission';
import './style.css';

export default {
  '4.6': glassblower,
  '4.7': relayForge,
  '4.8': transmission,
} satisfies Record<keyof typeof scrolls, Replay>;
