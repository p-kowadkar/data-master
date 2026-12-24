import plan from '../../../plan/CAMPAIGN.md?raw';
import index from '../../../plan/CONTENT_INDEX.md?raw';
import cards from './cases.txt?raw';

const volumes = import.meta.glob<string>('../../../volumes/{Part*,AppendixA_*}.md', {
  query: '?raw', import: 'default',
});

export type Outcome = { action: string; result: string; works: boolean };
export type Lesson = {
  id: string; topic: string; name: string; action: string; goal: string;
  region: string; source: string; brief: string; options: Outcome[];
};
export type Region = {
  id: string; name: string; intro: string; exit: string; story: string[]; lessons: Lesson[]; act: string;
};

const cases = new Map(cards.trim().split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => {
  const [id, brief, success, effect, error, failure] = line.split('|');
  const options: Outcome[] = [
    { action: success, result: effect, works: true },
    { action: error, result: failure, works: false },
  ];
  if ([...id].reduce((sum, digit) => sum + digit.charCodeAt(0), 0) % 2 === 0) options.reverse();
  return [id, { brief, options }];
}));

const regions: Region[] = [];
let region: Region | undefined;
let act = '';
let source = '';
for (const line of plan.split(/\r?\n/)) {
  const heading = line.match(/^## Act (\S+) · (.+)$/);
  if (heading) act = 'Act ' + heading[1] + ' · ' + heading[2];
  const section = line.match(/^### (\d+|A) · (.+)$/);
  if (section) {
    region = { id: section[1], name: section[2], intro: '', exit: '', story: [], lessons: [], act };
    regions.push(region);
  }
  if (!region) continue;
  const path = line.match(/^\*\*Story path\*\* · (.+?)\. (.+)$/);
  if (path) {
    region.story = path[1].split(' → ');
    region.intro = path[2].replace(/\*\*/g, '');
  }
  const exit = line.match(/^\*\*Exit and return\*\* · (.+)$/);
  if (exit) region.exit = exit[1].slice(0, exit[1].indexOf('. ') + 1 || exit[1].length);
  const link = line.match(/^\[Source volume\]\(\.\.\/volumes\/(.+)\)$/);
  if (link) source = link[1];
  const row = line.match(/^\| ((?:\d+|A)\.\d+) (.*?) \| (.*?) \| (.*?) \| (.*?) \|$/);
  if (row) {
    const [, id, topic, name, action, goal] = row;
    const details = cases.get(id);
    if (!details) throw new Error('Missing encounter for lesson ' + id);
    region.lessons.push({ id, topic, name, action, goal, source, region: region.id, ...details });
  }
}
export { regions };
export const lessons = regions.flatMap(item => item.lessons);
export const story = regions.flatMap(item => item.story);
export const glossary = index.split(/^## Appendix B -- Glossary\s*$/m)[1]?.split(/^---\s*$/m)[0]?.trim() ?? '';

const sourcePromises = new Map<string, Promise<string>>();
export function readVolume(file: string) {
  const load = volumes['../../../volumes/' + file];
  if (!load) return Promise.reject(new Error('Source volume is unavailable.'));
  const pending = sourcePromises.get(file) ?? load();
  sourcePromises.set(file, pending);
  return pending.catch((error: unknown) => {
    sourcePromises.delete(file);
    throw error;
  });
}

export function readLesson(volume: string, lesson: Lesson) {
  const sections = [...volume.matchAll(/^## (?:(\d+\.\d+|A\.\d+)|Chapter (\d+))(?=[\s:–—-]).*$/gm)];
  const i = sections.findIndex(section => (section[1] ?? '4.' + section[2]) === lesson.id);
  if (i === -1) return { full: '', levels: {} as Record<string, string> };
  const section = sections[i];
  const full = volume.slice(section.index! + section[0].length, sections[i + 1]?.index).trim();
  const markers = [...full.matchAll(/^### (L[1-5])(?:\s*[-–—]{1,2}.*)?\s*$/gm)];
  const levels: Record<string, string> = {};
  markers.forEach((marker, level) => {
    levels[marker[1]] = full.slice(marker.index! + marker[0].length, markers[level + 1]?.index).trim();
  });
  return { full, levels };
}
