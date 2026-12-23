import { useId, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { Settings, LogOut, ChevronDown } from 'lucide-react';
import useDisclosure from '../../hooks/useDisclosure';

type Props = { name: string; email?: string; initials: string; avatar?: string; onSignOut: () => void; placement?: 'bar' | 'rail' };

// The account control: in the header on phones and touch tablets, at the foot of the sidebar on wider screens (CSS shows
// one of the two). The menu holds the account only: Account settings and Sign out.
export default function ProfileMenu({ name, email, initials, avatar, onSignOut, placement = 'bar' }: Props) {
  const { open, setOpen, root, trigger, panel } = useDisclosure({ arrows: true });
  const id = useId();
  const onSettings = useLocation().pathname.startsWith('/settings');
  const face = <span className="cx-av" aria-hidden="true">{avatar ? <img src={avatar} alt="" /> : initials}</span>;

  // The sidebar clips its overflow, so its menu is portalled up to the shell and positioned beside the sidebar.
  const place = (node: ReactElement) =>
    placement === 'rail' ? createPortal(node, (root.current?.closest('.cm-shell') as HTMLElement | null) ?? document.body) : node;

  return (
    <div className={placement === 'rail' ? 'cx-pm cx-pm-rail' : 'cx-pm'} ref={root}>
      <button ref={trigger} type="button" className="cx-user" data-active={onSettings || undefined}
        aria-expanded={open} aria-controls={id} aria-haspopup="true" onClick={() => setOpen(o => !o)}>
        {face}
        <span className="cx-user-n">{name}</span>
        <ChevronDown className="cx-pm-chev" size={16} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Account menu for {name}</span>
      </button>
      {open && place(
        <div ref={panel} id={id} className={placement === 'rail' ? 'cx-pm-panel cx-pm-panel-rail' : 'cx-pm-panel'} role="group" aria-label="Account">
          <div className="cx-pm-head">{face}<span><b>{name}</b>{email && <small>{email}</small>}</span></div>
          <Link to="/settings" className="cx-pm-item" aria-current={onSettings ? 'page' : undefined}><Settings size={18} strokeWidth={1.9} aria-hidden="true" />Account settings</Link>
          <div className="cx-pm-sep" />
          <button type="button" className="cx-pm-item cx-pm-out" onClick={onSignOut}><LogOut size={18} strokeWidth={1.9} aria-hidden="true" />Sign out</button>
        </div>
      )}
    </div>
  );
}
