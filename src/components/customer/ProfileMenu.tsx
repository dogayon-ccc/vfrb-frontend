import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Settings, LifeBuoy, Megaphone, LogOut, ChevronDown } from 'lucide-react';

type Props = { name: string; email?: string; initials: string; avatar?: string; onSignOut: () => void };

// Avatar button in the customer bar that opens an account menu (settings, help, feedback, sign out).
export default function ProfileMenu({ name, email, initials, avatar, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const { pathname } = useLocation();
  const onSettings = pathname.startsWith('/settings');

  const close = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus) trigger.current?.focus({ preventScroll: true });
  };

  // Close on route change, then listen for outside press, Escape and focus leaving while the menu is open.
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    panel.current?.querySelector<HTMLElement>('a,button')?.focus({ preventScroll: true });
    const onPress = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const items = [...(panel.current?.querySelectorAll<HTMLElement>('a,button') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    };
    const onFocusOut = (e: FocusEvent) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) close(); };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey, true);
    root.current?.addEventListener('focusout', onFocusOut);
    const node = root.current;
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey, true);
      node?.removeEventListener('focusout', onFocusOut);
    };
  }, [open]);

  return (
    <div className="cx-pm" ref={root}>
      <button ref={trigger} type="button" className="cx-user" data-active={onSettings || undefined}
        aria-expanded={open} aria-controls={id} aria-haspopup="true" onClick={() => setOpen(o => !o)}>
        <span className="cx-av" aria-hidden="true">{avatar ? <img src={avatar} alt="" /> : initials}</span>
        <span className="cx-user-n">{name}</span>
        <ChevronDown className="cx-pm-chev" size={16} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Account menu for {name}</span>
      </button>
      {open && (
        <div ref={panel} id={id} className="cx-pm-panel" role="group" aria-label="Account">
          <div className="cx-pm-head">
            <span className="cx-av" aria-hidden="true">{avatar ? <img src={avatar} alt="" /> : initials}</span>
            <span><b>{name}</b>{email && <small>{email}</small>}</span>
          </div>
          <Link to="/settings" className="cx-pm-item" aria-current={onSettings ? 'page' : undefined}><Settings size={18} strokeWidth={1.9} aria-hidden="true" />Account settings</Link>
          <Link to="/guides" className="cx-pm-item"><LifeBuoy size={18} strokeWidth={1.9} aria-hidden="true" />Guides &amp; help</Link>
          <Link to="/settings?tab=feedback" className="cx-pm-item"><Megaphone size={18} strokeWidth={1.9} aria-hidden="true" />Send feedback</Link>
          <div className="cx-pm-sep" />
          <button type="button" className="cx-pm-item cx-pm-out" onClick={onSignOut}><LogOut size={18} strokeWidth={1.9} aria-hidden="true" />Sign out</button>
        </div>
      )}
    </div>
  );
}
