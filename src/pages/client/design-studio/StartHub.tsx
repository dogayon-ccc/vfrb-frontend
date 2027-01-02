// Blank Builder, the one start screen on an empty canvas: continue earlier work or begin a new design. All paths end in the same editor and design format.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import ModelLibrary from './ModelLibrary';
import GarmentThumb from './GarmentThumb';
import { getGarmentPaths, customPaths } from './garmentPaths';
import { CUSTOM_TOP, DEFAULT_CUSTOM } from './customGarment';
import { CATALOG } from './garmentCatalog';
import ReferencePicker from './ReferencePicker';
import ContinueWork, { type DraftState } from './ContinueWork';
import { modelLibrary } from './modelCatalog';
import ReferenceViews from './ReferenceViews';
import { peekStudioCategory } from '../../../utils/studioIntent';
import PanelThumb from './PanelThumb';
import { uvBakedAssetFor } from './studioAssets';
import { FULL_SETS, type FullSet } from './fullSets';
import './startHub.css';

export type StartPath = 'scratch' | 'template' | 'reference' | 'model';
const BLANK = { body: '#e8ebf2', collar: '#cfd5e1', sleeve: '#dde1ea', pocket: '#cfd5e1' };

function Bar({ title, onBack, backLabel = 'All ways to start' }: { title: string; onBack: () => void; backLabel?: string }) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [title]); // a new step is announced and keyboard order restarts here
  return (
    <header className="ds-hub-bar">
      <button type="button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true"/>{backLabel}</button>
      <h2 ref={head} tabIndex={-1}>{title}</h2>
    </header>
  );
}

interface Props {
  // The garment picker, opened on one view; `back` returns here from its header.
  renderPicker: (view: 'inspiration' | 'templates' | 'byo', back: () => void) => ReactNode;
  skip?: boolean; // an upload or a uniform set is waiting for a garment: go straight to the picker
  draft?: any; draftState?: DraftState; onRetryDraft?: () => void; onDiscardDraft?: () => void; onHome?: (shown: boolean) => void; onRestore: () => void; onExit: () => void;
  trace?: any; setTrace?: (v: any) => void; // null when reference tools are switched off
  onOpenModel: (card: any, category: string, fit: string | null) => void;
  onPickGarment: (garment: string, category: string, sleeve: string | null) => void;
  onPickSet: (set: FullSet) => void;
}

export default function StartHub({ renderPicker, skip = false, draft = null, draftState = 'ready', onRetryDraft, onDiscardDraft, onHome, onRestore, onExit, trace = null, setTrace, onOpenModel, onPickGarment, onPickSet }: Props) {
  const [path, setPath] = useState<StartPath | null>(() => {
    const c = peekStudioCategory();
    return c && CATALOG.some((x: any) => x.id === c) ? 'template' : null;
  });
  const [tracing, setTracing] = useState(false); // reference chosen, now picking the garment it guides
  const [asking, setAsking] = useState(false); // reference chosen, answering the three garment questions
  const atHome = !skip && path === null;
  useEffect(() => { onHome?.(atHome); return () => onHome?.(false); }, [atHome, onHome]);
  const home = () => { setPath(null); setTracing(false); setAsking(false); };
  const browse = () => { setAsking(false); setTracing(true); };

  if (skip) return <>{renderPicker('templates', onExit)}</>;
  if (path === 'scratch') return <>{renderPicker('byo', home)}</>;
  if (path === 'template') return <>{renderPicker('templates', home)}</>;

  if (path === 'reference' && asking && trace) return (
    <div className="ds-hub">
      <Bar title="What is in your picture?" onBack={() => setAsking(false)} backLabel="Back to the image"/>
      <ReferencePicker trace={trace} onUse={onPickGarment} onBrowse={browse}/>
    </div>
  );

  if (path === 'reference' && tracing && trace) return (
    <div className="ds-hub-withref">
      <div className="ds-hub-refbar" role="status">
        {[trace, trace.other].filter(Boolean).map((p: any) => <img key={p.src} src={p.src} alt=""/>)}
        <span><strong>Pick the garment to trace over.</strong> Your pictures stay a separate guide.</span>
      </div>
      <div className="ds-hub-refpick">{renderPicker('templates', () => setTracing(false))}</div>
    </div>
  );

  if (path === 'reference') return (
    <div className="ds-hub">
      <Bar title="Start from a reference image" onBack={home}/>
      <div className="ds-hub-ref">
        <ReferenceViews trace={trace} setTrace={setTrace!}/>
        <div className="ds-hub-about">
          <p>Your pictures are tracing guides beside the design. In the editor you can move, resize, rotate, hide, fade and remove each one.</p>
          <p>They do not become editable garment parts, and they are not saved with the design, exported or sent with your order. They stay in this browser tab, and your files are not changed.</p>
          {trace && (
            <div className="ds-hub-actions">
              <button type="button" className="ds-btn ds-btn--primary" onClick={() => setAsking(true)}>Use as guide and pick a garment</button>
              <button type="button" className="ds-btn" onClick={() => setTrace?.(null)}>Remove all pictures</button>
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

  // A set is offered only when both halves open in the panel editor in this build.
  const half = (h: FullSet['top']) => uvBakedAssetFor(h.garment, h.sleeve, h.fit);
  const sets = FULL_SETS.flatMap(set => { const top = half(set.top), bottom = half(set.bottom); return top && bottom ? [{ set, top, bottom }] : []; });
  const polo = getGarmentPaths('Polo Shirt', 'Short', 'front', 'male');
  const cards: [StartPath, string, string, ReactNode][] = [
    ['template', 'Use a template', 'Ready VFRB garments. Pick the garment, Men, Women or Unisex, and the sleeve, then edit each piece in 2D with a matching 3D preview where one exists.',
      polo ? <GarmentThumb paths={polo} colors={BLANK} size={104}/> : null],
    ['scratch', 'Build from scratch', 'Build your own top, trousers or skirt: choose the neckline, sleeves, buttons and pockets. Custom sketch, 2D only.',
      <GarmentThumb paths={customPaths(CUSTOM_TOP, DEFAULT_CUSTOM.top, 'Short')} colors={BLANK} size={104}/>],
    ...(setTrace ? [['reference', 'Start from a reference photo', 'Answer a few questions, pick a close garment and trace over your picture.', <ImagePlus size={56} strokeWidth={1.4} aria-hidden="true"/>] as [StartPath, string, string, ReactNode]] : []),
  ];

  return (
    <div className="ds-hub">
      <Bar title="Blank Builder" onBack={onExit} backLabel="Dashboard"/>
      <ContinueWork draft={draft} state={draftState} onRestore={onRestore} onRetry={onRetryDraft} onDiscard={onDiscardDraft}/>
      <section aria-labelledby="ds-new-title" className="ds-hub-new">
        <h3 id="ds-new-title">Start a new design</h3>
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
      </section>
      {sets.length > 0 && (
        <section aria-labelledby="ds-sets-title" className="ds-hub-new">
          <h3 id="ds-sets-title">Full uniform sets</h3>
          <ul className="ds-hub-sets">
            {sets.map(({ set, top, bottom }) => (
              <li key={set.id}>
                <button type="button" data-set-id={set.id} onClick={() => onPickSet(set)}>
                  <span className="ds-hub-setart" aria-hidden="true">
                    <PanelThumb asset={top} colors={BLANK} fallback={null}/>
                    <PanelThumb asset={bottom} colors={BLANK} fallback={null}/>
                  </span>
                  <strong>{set.name}</strong>
                  <span>{set.who}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
