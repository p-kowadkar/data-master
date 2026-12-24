import source from './exercises.txt?raw';
import returns from './returns.txt?raw';

export type Fixture = [unknown[], unknown];

export type Exercise = {
  id: string;
  parameters: string[];
  task: string;
  starter: string;
  solution: string;
  cases: Fixture[];
};

function parseScrolls(text: string, prefix = '') {
  return new Map(text.trim().split(/\r?\n/)
  .filter(line => line && !line.startsWith('#'))
  .map(line => {
    const [lessonId, args, task, explanation, fixtures] = line.split('|');
    const id = prefix + lessonId;
    const parameters = args.split(', ');
    const header = 'def solve(' + args + '):\n';
    return [id, {
      id, parameters, task,
      starter: header + '    # Write your spell here.\n    return None',
      solution: header + explanation.split('\\n').map(line => '    ' + line).join('\n'),
      cases: JSON.parse(fixtures) as Fixture[],
    } satisfies Exercise];
  }));
}

export const exercises = parseScrolls(source);
export const patrols = parseScrolls(returns, 'return-');
export const findScroll = (id: string) => exercises.get(id) ?? patrols.get(id);

export function pythonValue(value: unknown): string {
  if (value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (Array.isArray(value)) return '[' + value.map(pythonValue).join(', ') + ']';
  if (typeof value === 'object') {
    return '{' + Object.entries(value).map(([key, item]) => JSON.stringify(key) + ': ' + pythonValue(item)).join(', ') + '}';
  }
  return JSON.stringify(value);
}
