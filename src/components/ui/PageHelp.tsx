import { createContext, useContext, useId } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { CircleHelp, X, ArrowRight } from 'lucide-react';
import useDisclosure from '../../hooks/useDisclosure';
import type { PageHelpEntry } from '../../pages/client/guides/pageHelp';

// The customer shell provides the entry for the current route; pages without one (and Admin) render nothing.
export const PageHelpContext = createContext<PageHelpEntry | null>(null);

// Outer gate: pages without an entry (and all of Admin) render nothing and need no router.
export default function PageHelp({ onDark = false }: { onDark?: boolean }) {
  const entry = useContext(PageHelpContext);
  return entry ? <HelpButton entry={entry} onDark={onDark} /> : null;
}

function HelpButton({ entry, onDark }: { entry: PageHelpEntry; onDark: boolean }) {
  const { open, setOpen, close, root, trigger, panel } = useDisclosure();
  const id = useId();
  // On phones the panel is a bottom sheet (position: fixed). Page containers animate with transforms, which would
  // make fixed relative to them, so it is portalled up to the shell. On wider screens it stays beside the title.
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
  const place = (node: React.ReactElement) => {
    const host = phone ? root.current?.closest('.cm-shell') : null;
    return host ? createPortal(node, host) : node;
  };
  return (
    <div className="ui-help" ref={root} data-on={onDark ? 'dark' : undefined}>
      <button ref={trigger} type="button" className="ui-help-btn" aria-expanded={open} aria-controls={id}
        aria-label={`About this page: ${entry.title}`} onClick={() => setOpen(o => !o)}>
        <CircleHelp size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && place(
        <div ref={panel} id={id} className="ui-help-panel" role="region" aria-label={`About ${entry.title}`}>
          <div className="ui-help-top"><b>{entry.title}</b>
            <button type="button" className="ui-help-x" onClick={() => close(true)} aria-label="Close help"><X size={18} aria-hidden="true" /></button>
          </div>
          <p className="ui-help-what">{entry.what}</p>
          <ol className="ui-help-steps">{entry.steps.map(s => <li key={s}>{s}</li>)}</ol>
          {entry.tip && <p className="ui-help-tip"><b>Tip.</b> {entry.tip}</p>}
          <div className="ui-help-links">
            {entry.guide && <Link to={`/guides/${entry.guide}`}>Read the full guide <ArrowRight size={14} aria-hidden="true" /></Link>}
            <Link to="/guides">Help &amp; Support</Link>
          </div>
        </div>
      )}
    </div>
  );
}
