import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import DepthViewer from '../atlas/DepthViewer';
import { glossary, lessons, readLesson, readVolume, regions } from './content';
import type { Lesson, Region } from './content';

const subjectTerms: Record<string, string> = {
  '0': 'python numpy torch pytorch programming',
  '1': 'maths mathematics statistics',
  '2': 'machine learning ml',
  '3': 'deep learning neural network networks nn mlp',
  '4': 'transformers attention large language models llm llms',
  '5': 'pretraining large language models llm llms',
  '6': 'post training alignment large language models llm llms',
  '7': 'inference deployment large language models llm llms',
  '8': 'efficiency compression large language models llm llms',
  '9': 'retrieval rag tools memory large language models llm llms',
  '10': 'multimodal audio image speech vision video',
  '11': 'evaluation evals safety reliability',
  A: 'multi agent agents orchestration langgraph langchain crewai pydantic nvidia nooa noca',
  '12': 'research emerging frontier',
};

export default function Library({ suggested, onBack, onPractice, onWorkshop }: {
  suggested?: Lesson; onBack: () => void; onPractice: (id: string) => void; onWorkshop: (id?: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [selected, select] = useState(suggested);
  const [view, setView] = useState<'levels' | 'source' | 'glossary'>('levels');
  const [source, setSource] = useState<{ lesson: string; text: string }>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const closed = useRef(false);
  // "All lessons" goes away with the lesson. An open lesson takes the keyboard itself.
  useEffect(() => {
    if (!closed.current) return;
    closed.current = false;
    heading.current?.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setError(false);
    readVolume(selected.source).then(
      text => { if (active) setSource({ lesson: selected.id, text }); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [selected, attempt]);

  function open(lesson?: Lesson) {
    closed.current = !lesson;
    select(lesson);
    setView('levels');
    window.scrollTo(0, 0);
  }

  const search = query.toLowerCase().trim().split(/\s+/);
  const matches = lessons.filter(entry => (!filter || entry.region === filter) &&
    search.every(word => [entry.id, entry.topic, entry.name, entry.action, subjectTerms[entry.region]]
      .join(' ').toLowerCase().includes(word)));
  return <main className="academy">
    <header className="academy-header">
      <div><p>AI Atlas</p><h1 ref={heading} tabIndex={-1}>The Library</h1></div>
      <div className="library-actions">
        <button className="academy-btn" onClick={() => onWorkshop(selected?.id)}>Visit the Workshop</button>
        <button className="academy-btn" onClick={onBack}>Return to the game</button>
      </div>
    </header>
    <div className="academy-main">
      {!selected ? <>
        <div className="library-search">
          <label>Find a lesson<input type="search" placeholder="Try attention, gradients, or 4.4"
            value={query} onChange={event => { setQuery(event.target.value); setView('levels'); }} /></label>
          <label>Region<select value={filter} onChange={event => { setFilter(event.target.value); setView('levels'); }}>
            <option value="">Every region</option>
            {regions.map(region => <option key={region.id} value={region.id}>{region.name}</option>)}
          </select></label>
          <button className="academy-btn" onClick={() => setView(view === 'glossary' ? 'levels' : 'glossary')}>
            {view === 'glossary' ? 'Show lessons' : 'Glossary'}
          </button>
        </div>
        {view === 'glossary' ? <article className="academy-paper"><ReactMarkdown>{glossary}</ReactMarkdown></article> : <>
          <p className="result-count" role="status">{matches.length} lessons</p>
          {regions.map(region => <LessonList key={region.id} region={region}
            entries={matches.filter(lesson => lesson.region === region.id)} open={open} />)}
          {!matches.length && <p>Try a broader term or choose every region.</p>}
        </>}
      </> : <>
        <div className="library-actions">
          <button className="academy-btn" onClick={() => open()}>All lessons</button>
          <button className="academy-btn" onClick={() => onPractice(selected.id)}>Play the encounter</button>
          <button className="academy-btn" onClick={() => setView(view === 'source' ? 'levels' : 'source')}>
            {view === 'source' ? 'Lesson depths' : 'Whole source volume'}
          </button>
        </div>
        {error ? <p role="alert">The volume could not load. <button className="academy-btn" onClick={() => setAttempt(i => i + 1)}>Retry</button></p>
          : source?.lesson !== selected.id ? <p role="status">Opening the volume…</p>
          : view === 'source' ? <article className="academy-paper"><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{source.text}</ReactMarkdown></article>
          : <DepthViewer key={selected.id} conceptId={selected.id} conceptName={selected.id + ' · ' + selected.topic}
            levels={readLesson(source.text, selected).levels} initialLevel="L1" onClose={() => open()} backLabel="All lessons" />}
      </>}
    </div>
  </main>;
}

function LessonList({ region, entries, open }: { region: Region; entries: Lesson[]; open: (lesson: Lesson) => void }) {
  if (!entries.length) return null;
  return <section className="library-region">
    <h2>{region.name}</h2>
    <div>{entries.map(lesson => <button key={lesson.id} onClick={() => open(lesson)}>
      <span>{lesson.id}</span>{lesson.topic}
    </button>)}</div>
  </section>;
}
