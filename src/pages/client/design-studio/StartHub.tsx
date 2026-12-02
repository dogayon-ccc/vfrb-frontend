// The start screen on an empty canvas: four ways to begin and the way back to earlier work. All of them end in the same editor and design format.
import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import ModelLibrary from './ModelLibrary';
import GarmentThumb from './GarmentThumb';
import { getGarmentPaths } from './garmentPaths';
import { ENTRIES } from './designGallery';
import { CATALOG } from './garmentCatalog';
import { modelLibrary } from './modelCatalog';
import { closestMatches, catalogNames, needsSleeve, PIECE_QUESTION, SLEEVE_QUESTION, NECK_QUESTION, type Answers } from './referenceMatch';
import { prepareUpload, fitForCanvas } from './uploadGuard';
import { peekStudioCategory } from '../../../utils/studioIntent';
import './startHub.css';

export type StartPath = 'scratch' | 'template' | 'reference' | 'model';
const BLANK = { body: '#e8ebf2', collar: '#cfd5e1', sleeve: '#dde1ea', pocket: '#cfd5e1' };

const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result as string);
  r.onerror = () => reject(r.error ?? new Error('Could not read the file.'));
  r.readAsDataURL(file);
});

function Bar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="ds-hub-bar">
      <button type="button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true"/>All ways to start</button>
      <h2>{title}</h2>
    </header>
  );
}

interface Props {
  // The garment picker, opened on one view; `back` returns here from its header.
  renderPicker: (view: 'inspiration' | 'templates', back: () => void) => ReactNode;
  skip?: boolean; // an upload or a uniform set is waiting for a garment: go straight to the picker
  draft?: any; onRestore: () => void; onExit: () => void;
  trace?: any; setTrace?: (v: any) => void; // null when reference tools are switched off
  onOpenModel: (card: any, category: string, fit: string | null) => void;
}

export default function StartHub({ renderPicker, skip = false, draft = null, onRestore, onExit, trace = null, setTrace, onOpenModel }: Props) {
  const [path, setPath] = useState<StartPath | null>(() => {
    const c = peekStudioCategory();
    return c && CATALOG.some((x: any) => x.id === c) ? 'scratch' : null;
  });
  const [tracing, setTracing] = useState(false); // reference chosen, now picking the garment it guides
  const [asking, setAsking] = useState(false); // reference chosen, answering the three garment questions
  const [answers, setAnswers] = useState<Answers>({ piece: 'top', sleeve: 'Short', neck: 'collar' });
  const [match, setMatch] = useState<string[]>([]); // closest garment names, shown while picking
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const home = () => { setPath(null); setTracing(false); setAsking(false); setMatch([]); };
  const names = () => catalogNames(CATALOG as any);
  const go = (use: boolean) => { setMatch(use ? closestMatches(answers, names()).map(m => m.garment) : []); setAsking(false); setTracing(true); };

  if (skip) return <>{renderPicker('templates', onExit)}</>;
  if (path === 'scratch') return <>{renderPicker('templates', home)}</>;
  if (path === 'template') return <>{renderPicker('inspiration', home)}</>;

  const takeReference = async (file?: File) => {
    if (!file || !setTrace) return;
    setBusy(true); setProblem('');
    try {
      const prep: any = await prepareUpload(file, 'artwork');
      if (!prep.ok) { setProblem(prep.message); return; }
      const src = await readDataUrl(await fitForCanvas(prep.file, 'logo'));
      setTrace({ src, name: file.name });
    } catch { setProblem('Could not read that image. Try another file.'); } finally { setBusy(false); }
  };

  if (path === 'reference' && asking && trace) {
    const guess = closestMatches(answers, names());
    const set = (k: keyof Answers, v: string) => setAnswers(a => ({ ...a, [k]: v } as Answers));
    const Opts = ({ k, list }: { k: keyof Answers; list: [string, string][] }) => (
      <div className="ds-hub-opts" role="radiogroup">{list.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={answers[k] === v} className={`ds-btn${answers[k] === v ? ' ds-btn--primary' : ''}`} onClick={() => set(k, v)}>{l}</button>))}</div>);
    return (
      <div className="ds-hub">
        <Bar title="What is in your picture?" onBack={() => setAsking(false)}/>
        <div className="ds-hub-ask">
          <img src={trace.src} alt="Your reference image"/>
          <div>
            <fieldset><legend>What kind of garment?</legend><Opts k="piece" list={PIECE_QUESTION}/></fieldset>
            {needsSleeve(answers.piece) && <fieldset><legend>Sleeves</legend><Opts k="sleeve" list={SLEEVE_QUESTION}/></fieldset>}
            {needsSleeve(answers.piece) && <fieldset><legend>Neckline</legend><Opts k="neck" list={NECK_QUESTION}/></fieldset>}
            <p className="ds-hub-note" role="status">{guess.length ? `Closest garments: ${guess.map(g => g.garment).join(', ')}.` : 'No garment here is close to that. You can still browse them all.'}</p>
            <div className="ds-hub-actions">
              <button type="button" className="ds-btn ds-btn--primary" onClick={() => go(true)}>Show garments</button>
              <button type="button" className="ds-btn" onClick={() => go(false)}>Skip, browse all</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (path === 'reference' && tracing && trace) return (
    <div className="ds-hub-withref">
      <div className="ds-hub-refbar" role="status">
        <img src={trace.src} alt=""/>
        <span><strong>Pick the garment to trace over.</strong> Your image stays a separate guide.
          {match.length > 0 && <> Closest to your picture: <strong>{match.join(', ')}</strong>.</>}
</span>
      </div>
      <div className="ds-hub-refpick">{renderPicker('templates', () => setTracing(false))}</div>
    </div>
  );

  if (path === 'reference') return (
    <div className="ds-hub">
      <Bar title="Start from a reference image" onBack={home}/>
      <div className="ds-hub-ref">
        <div className="ds-hub-drop" onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={e => { e.preventDefault(); e.stopPropagation(); takeReference(e.dataTransfer.files?.[0]); }}>
          {trace ? <img src={trace.src} alt={`Preview of ${trace.name}`}/> : <ImagePlus size={40} aria-hidden="true"/>}
          <button type="button" className="ds-btn ds-btn--primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Reading image…' : trace ? 'Choose another image' : 'Upload a reference image'}
          </button>
          <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; takeReference(f); }}/>
          <p className="ds-hub-note">PNG, JPG, WEBP or SVG, up to 5 MB. You can also drop a file here.</p>
          {problem && <p role="alert" className="ds-hub-error">{problem}</p>}
        </div>
        <div className="ds-hub-about">
          <p>The image is a tracing guide beside your design. In the editor you can move, resize, rotate, hide, fade and remove it, and it stays in place while you draw.</p>
          <p>It does not become editable garment parts, and it is not saved with the design, exported or sent with your order. It stays in this browser tab.</p>
          {trace && (
            <div className="ds-hub-actions">
              <button type="button" className="ds-btn ds-btn--primary" onClick={() => setAsking(true)}>Use as guide and pick a garment</button>
              <button type="button" className="ds-btn" onClick={() => setTrace?.(null)}>Remove image</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (path === 'model') return (
    <div className="ds-hub">
      <Bar title="Start from a 3D model" onBack={home}/>
      <ModelLibrary onOpen={onOpenModel}/>
    </div>
  );

  const template: any = ENTRIES.find((e: any) => e.thumb);
  const polo = getGarmentPaths('Polo Shirt', 'Short', 'front', 'male');
  const cards: [StartPath, string, string, ReactNode][] = [
    ['scratch', 'Build from scratch', 'Pick a category and a blank garment, then add colours, text and logos.',
      polo ? <GarmentThumb paths={polo} colors={BLANK} size={104}/> : null],
    ['template', 'Use a template', 'Open a VFRB uniform design as your own copy.', template ? <img src={template.thumb} alt=""/> : null],
    ...(setTrace ? [['reference', 'Start from a reference', 'Trace over your own photo or sketch.', <ImagePlus size={56} strokeWidth={1.4} aria-hidden="true"/>] as [StartPath, string, string, ReactNode]] : []),
    ['model', 'Start from a 3D model', 'Browse the garment models and see what each one supports.', <img src={modelLibrary().find(c => c.family === 'Blazer')?.thumb} alt=""/>],
  ];

  return (
    <div className="ds-hub">
      <header className="ds-hub-bar">
        <button type="button" onClick={onExit}><ArrowLeft size={18} aria-hidden="true"/>Dashboard</button>
        <h2>How do you want to start?</h2>
      </header>
      <ul className="ds-hub-cards">
        {cards.map(([id, title, text, art]) => (
          <li key={id}>
            <button type="button" data-start={id} onClick={() => setPath(id)}>
              <span className="ds-hub-art" aria-hidden="true">{art}</span>
              <strong>{title}</strong>
              <span>{text}</span>
            </button>
          </li>
        ))}
      </ul>
      <section className="ds-hub-recent" aria-label="Earlier work">
        {draft && <button type="button" className="ds-btn ds-btn--primary" onClick={onRestore}>Continue recent design{draft.studio_config?.name ? `: ${draft.studio_config.name}` : ''}</button>}
        <Link className="ds-btn" to="/my-designs">Open My Designs</Link>
      </section>
    </div>
  );
}
