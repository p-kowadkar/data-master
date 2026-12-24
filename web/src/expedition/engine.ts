import { isRegion, trialFor } from './trials';
import type { Reading, RegionId } from './trials';

export const rulesVersion = 1;
export const tools = {
  compass: { name: 'Copper Compass', supply: 8, ward: 3, scout: 0, story: 'A balanced kit from the Launchpad.' },
  lantern: { name: 'Arin’s Lantern', supply: 10, ward: 3, scout: 0, story: 'Carry two extra supplies. Earn it by restoring a district.' },
  wisp: { name: 'Moon Wisp', supply: 8, ward: 3, scout: 2, story: 'Inspect two rooms for free. Find the wisp in Emberfall or clear a hidden trail.' },
  visor: { name: 'Traptrix’s Visor', supply: 8, ward: 4, scout: 1, story: 'One extra ward and one free inspection. Earn it after restoring three districts.' },
};
export type Gear = keyof typeof tools;
export type Route = 'ridge' | 'hollow';
export type Command =
  | { kind: 'route'; route: Route }
  | { kind: 'cast'; choices: number[] }
  | { kind: 'inspect' }
  | { kind: 'rest'; choice: 'refill' | 'search' }
  | { kind: 'continue' };

export type Expedition = {
  version: typeof rulesVersion; region: RegionId; seed: number; gear: Gear; summit?: true; commands: Command[];
};
export type Chamber = { type: 'gate' | 'guardian'; phase: number; region?: RegionId } | { type: 'camp' };
export type Moment = {
  status: 'map' | 'chamber' | 'review' | 'camp' | 'won' | 'lost';
  supply: number;
  ward: number;
  scouts: number;
  route?: Route;
  index: number;
  rooms: Chamber[];
  clues: number[];
  misses: number;
  cache: boolean;
  last?: Reading;
  history: { title: string; lesson: string; review: Reading }[];
  note: string;
};

export function isSeed(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 0xffffffff;
}

export function isGear(value: unknown): value is Gear {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(tools, value);
}

export function startExpedition(region: RegionId, seed: number, gear: Gear = 'compass', summit = false): Expedition {
  return { version: rulesVersion, region: summit ? '12' : region, seed, gear, commands: [], ...(summit ? { summit: true as const } : {}) };
}

export function initial(expedition: Expedition): Moment {
  const kit = tools[expedition.gear];
  return {
    status: 'map', supply: kit.supply, ward: kit.ward, scouts: kit.scout, index: 0, rooms: [],
    clues: [], misses: 0, cache: false, history: [], note: '',
  };
}

function arrive(state: Moment, index: number): Moment {
  const room = state.rooms[index];
  return {
    ...state, index, last: undefined,
    status: !room ? 'won' : room.type === 'camp' ? 'camp' : state.supply > 0 ? 'chamber' : 'lost',
    note: !room ? 'The guardian yields and the district bell rings.' : state.supply === 0 ? 'The party ran out of supplies.' : '',
  };
}

export function challenge(expedition: Expedition, state: Moment) {
  const room = state.rooms[state.index];
  if (!room || room.type === 'camp') return undefined;
  return trialFor(room.region ?? expedition.region, expedition.seed, room.phase);
}

export function step(expedition: Expedition, state: Moment, command: Command): Moment | null {
  if (command.kind === 'route' && state.status === 'map') {
    const rooms: Chamber[] = expedition.summit ? [
      { type: 'gate', region: '1', phase: 0 },
      ...(command.route === 'hollow' ? [
        { type: 'camp' as const }, { type: 'gate' as const, region: '3' as const, phase: 1 },
      ] : []),
      { type: 'guardian', region: '4', phase: 3 },
      { type: 'guardian', region: '9', phase: 3 },
      { type: 'guardian', region: 'A', phase: 3 },
      { type: 'guardian', region: '12', phase: 3 },
    ] : [
      { type: 'gate', phase: 0 },
      ...(command.route === 'hollow' ? [{ type: 'camp' as const }, { type: 'gate' as const, phase: 1 }] : []),
      { type: 'guardian', phase: 2 },
      { type: 'guardian', phase: 3 },
    ];
    return arrive({ ...state, route: command.route, rooms }, 0);
  }
  if (command.kind === 'rest' && state.status === 'camp') {
    const found = command.choice === 'search';
    const next = arrive({ ...state, supply: state.supply + (found ? 1 : 3), cache: found }, state.index + 1);
    return {
      ...next,
      note: found ? 'Your party finds a hidden cache and takes one supply.' : 'The party refills three supplies at camp.',
    };
  }
  if (command.kind === 'continue' && state.status === 'review') {
    const next = arrive(state, state.index + 1);
    return expedition.summit && next.status === 'won' ? { ...next, note: '' } : next;
  }
  if (state.status !== 'chamber') return null;
  const trial = challenge(expedition, state);
  if (!trial) return null;
  if (command.kind === 'inspect') {
    if (state.clues.includes(state.index) || (!state.scouts && state.supply < 2)) return null;
    return {
      ...state, supply: state.supply - (state.scouts ? 0 : 1), scouts: Math.max(0, state.scouts - 1),
      clues: [...state.clues, state.index], note: '',
    };
  }
  if (command.kind !== 'cast' || command.choices.length !== trial.fields.length ||
    command.choices.some((option, i) => !Number.isInteger(option) || option < 0 || option >= trial.fields[i].options.length)) {
    return null;
  }
  const report = trial.check(command.choices);
  const supply = Math.max(0, state.supply - (report.pass ? 1 : 2));
  const ward = Math.max(0, state.ward - (report.pass ? 0 : 1));
  return {
    ...state, supply, ward,
    status: report.pass ? 'review' : supply && ward ? 'chamber' : 'lost',
    misses: state.misses + (report.pass ? 0 : 1), last: report, note: '',
    history: [...state.history, { title: trial.name, lesson: trial.lesson, review: report }],
  };
}

export function replay(expedition: Expedition): Moment | null {
  let state = initial(expedition);
  for (const command of expedition.commands) {
    const next = step(expedition, state, command);
    if (!next) return null;
    state = next;
  }
  return state;
}

function readCommand(raw: unknown): Command | null {
  if (!raw || typeof raw !== 'object' || !('kind' in raw)) return null;
  if (raw.kind === 'route' && 'route' in raw && (raw.route === 'ridge' || raw.route === 'hollow')) {
    return { kind: 'route', route: raw.route };
  }
  if (raw.kind === 'rest' && 'choice' in raw && (raw.choice === 'refill' || raw.choice === 'search')) {
    return { kind: 'rest', choice: raw.choice };
  }
  if (raw.kind === 'cast' && 'choices' in raw && Array.isArray(raw.choices) && raw.choices.length <= 4 &&
    raw.choices.every(value => Number.isInteger(value) && value >= 0 && value < 20)) {
    return { kind: 'cast', choices: [...raw.choices] };
  }
  if (raw.kind === 'inspect' || raw.kind === 'continue') return { kind: raw.kind };
  return null;
}

export function readExpedition(raw: unknown): Expedition | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const { region, seed, gear, version, commands, summit } = input;
  if (version !== rulesVersion || !isRegion(region) || !isSeed(seed) || !isGear(gear) ||
    (summit !== undefined && (summit !== true || region !== '12')) ||
    !Array.isArray(commands) || commands.length > 32) return null;
  const list: Command[] = [];
  for (const item of commands) {
    const command = readCommand(item);
    if (!command) return null;
    list.push(command);
  }
  const expedition = { ...startExpedition(region, seed, gear, Boolean(summit)), commands: list };
  return replay(expedition) ? expedition : null;
}
