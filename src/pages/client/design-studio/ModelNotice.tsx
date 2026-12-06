// Says what happened when a 3D model file cannot load. Drawn over the viewer; the 2D design is never touched.
import './studioSplit.css';
const MODEL_BASE_SET = Boolean(import.meta.env.VITE_MODEL_BASE_URL);
export interface ModelProblem { url: string; kind: 'missing' | 'substitute'; garment: string }

export default function ModelNotice({ problems, attempt, onRetry }: { problems: ModelProblem[]; attempt: number; onRetry: () => void }) {
  if (!problems.length) return null;
  const missing = problems.filter(p => p.kind === 'missing');
  const names = (list: ModelProblem[]) => [...new Set(list.map(p => p.garment))].join(' and ');
  return (
    <div className="ds-model-notice" role="alert" data-kind={missing.length ? 'missing' : 'substitute'}>
      <p>{missing.length
        ? `The 3D model for ${names(missing)} could not load. Your design is safe and you can keep working in 2D.`
        : `The detailed 3D model for ${names(problems)} could not load. This is the approximate model, and it may not show your panel artwork.`}</p>
      {!MODEL_BASE_SET && <p className="ds-model-notice__hint">VITE_MODEL_BASE_URL is not set, so model files are requested from this site and are not found. Copy .env.example to .env.local and restart Vite.</p>}
      <button type="button" className="ds-btn ds-btn--primary" onClick={attempt >= 2 ? () => window.location.reload() : onRetry}>
        {attempt >= 2 ? 'Reload page' : 'Try the 3D model again'}
      </button>
    </div>
  );
}
