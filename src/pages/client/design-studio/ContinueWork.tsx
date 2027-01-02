// Blank Builder: continue an existing design. The account keeps one unfinished draft; saved and ordered designs live in My Designs.
import { useState } from 'react';
import { Link } from 'react-router-dom';

export type DraftState = 'loading' | 'ready' | 'error';
interface Props { draft: any; state: DraftState; onRestore: () => void; onRetry?: () => void; onDiscard?: () => void }

export default function ContinueWork({ draft, state, onRestore, onRetry, onDiscard }: Props) {
  const [asking, setAsking] = useState(false); // discarding asks first, in place
  const name = draft?.studio_config?.name || draft?.label || draft?.studio_config?.garment;
  return (
    <section className="ds-hub-continue" aria-labelledby="ds-continue-title" data-has-draft={draft ? '' : undefined}>
      {draft?.preview_dataurl && <img src={draft.preview_dataurl} alt=""/>}
      <div role="status">
        <h3 id="ds-continue-title">Continue a design</h3>
        {draft ? <>
          <span>{name}</span>
          <span className="ds-hub-note">Your account keeps one unfinished draft. Saving a new design replaces it.</span>
        </> : <span className={state === 'error' ? 'ds-hub-error' : 'ds-hub-note'}>
          {state === 'loading' ? 'Checking for an unfinished draft…'
            : state === 'error' ? 'Your unfinished draft could not be loaded. Check your connection and try again before saving a new design.'
            : 'No unfinished draft. Saved and ordered designs are in My Designs.'}
        </span>}
      </div>
      <div className="ds-hub-actions">
        {draft && !asking && <button type="button" className="ds-btn ds-btn--primary" onClick={onRestore}>Continue recent design</button>}
        {draft && onDiscard && (asking ? <>
          <button type="button" className="ds-btn ds-btn--primary" onClick={() => { setAsking(false); onDiscard(); }}>Discard, it cannot be restored</button>
          <button type="button" className="ds-btn" onClick={() => setAsking(false)}>Keep draft</button>
        </> : <button type="button" className="ds-btn" onClick={() => setAsking(true)}>Discard draft</button>)}
        {!draft && state === 'error' && onRetry && <button type="button" className="ds-btn ds-btn--primary" onClick={onRetry}>Try again</button>}
        <Link className="ds-btn" to="/my-designs">Open My Designs</Link>
      </div>
    </section>
  );
}
