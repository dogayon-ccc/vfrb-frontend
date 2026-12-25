import { createContext, useContext, useId, useLayoutEffect, useState, type CSSProperties, type ReactElement } from 'react';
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
  // The panel is always portalled out to the shell: page headers and heroes use overflow:hidden and transforms,
  // which would clip it or break position:fixed. On phones CSS makes it a bottom sheet; from 768px up it is placed
  // under the "?" button from the button's measured position and re-measured on scroll and resize.
  const phone = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 767px)').matches;
  const [spot, setSpot] = useState<CSSProperties | undefined>();
  useLayoutEffect(() => {
    if (!open || phone) return undefined;
    const measure = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(400, window.innerWidth - 32);
      const top = Math.min(r.bottom + 10, window.innerHeight - 200);
      setSpot({ top, left: Math.max(16, Math.min(r.left, window.innerWidth - width - 16)), width, maxHeight: window.innerHeight - top - 16 });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, phone, trigger]);
  const place = (node: ReactElement) => createPortal(node, (root.current?.closest('.cm-shell') as HTMLElement | null) ?? document.body);
  return (
    <div className="ui-help" ref={root} data-on={onDark ? 'dark' : undefined}>
      <button ref={trigger} type="button" className="ui-help-btn" aria-expanded={open} aria-controls={id}
        aria-label={`About this page: ${entry.title}`} onClick={() => setOpen(o => !o)}>
        <CircleHelp size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && place(
        <div ref={panel} id={id} className="ui-help-panel" style={phone ? undefined : spot} role="region" aria-label={`About ${entry.title}`}>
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
