// src/layouts/CustomerLayout.jsx — customer shell: top bar + bell + rail (desktop), collapsing header + bottom nav (mobile), Studio FAB.
import { useState, useEffect, useLayoutEffect, useRef, Suspense } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useVisiblePoll } from '../hooks/useVisiblePoll';
import { useHideOnScroll } from '../hooks/useHideOnScroll';
import { asList } from '../utils/asList';
import PageErrorBoundary from '../components/PageErrorBoundary';
import { signOut, USER_CHANGE_EVENT } from '../utils/session';
import logo from '../assets/company-logo.jpg';
import { useAppearance } from '../hooks/useAppearance';
import { useUnreadMessages } from '../hooks/useUnreadMessages';
import { CustomerPageSkeleton, Late } from '../components/PageSkeletons';
import { haptic } from '../utils/haptics';
import NavBadge from '../components/ui/NavBadge';
import useDisclosure from '../hooks/useDisclosure';
import useActiveOrder from '../hooks/useActiveOrder';
import { LIFECYCLE, lifecycleIndex, orderTitle, fmtDate } from '../components/customer/kit';
import { Button } from '../components/ui';
import { PageHelpContext } from '../components/ui/PageHelp';
import { pageHelpFor } from '../pages/client/guides/pageHelp';
import ProfileMenu from '../components/customer/ProfileMenu';
import '../styles/customer-shell.css';
import '../styles/customer-atelier-nav.css';
import { LayoutDashboard, ClipboardList, MessageSquare, Shirt, Bell, Plus, LifeBuoy, PanelLeftOpen, PanelLeftClose } from 'lucide-react';

const NAV = [
  { to:'/dashboard',  icon:LayoutDashboard, label:'Dashboard',  short:'Home',    end:true  },
  { to:'/my-designs', icon:Shirt,           label:'My Designs', short:'Designs', end:false },
  { to:'/orders',     icon:ClipboardList,   label:'My Orders',  short:'Orders',  end:false },
  // AI Materials has no nav entry — it's the blocking MaterialsReveal screen after order submit, not a standalone page.
  { to:'/messages',   icon:MessageSquare,   label:'Messages',   short:'Messages', end:false },
  { to:'/guides',     icon:LifeBuoy,        label:'Help & Support', short:'Help', end:false },
];
// Bottom nav shows the same five destinations as the rail. Settings and Sign out live in the account menu only.
const MOB_NAV = NAV;

// Rail state is remembered per device; with no saved choice it starts open on wide screens and collapsed elsewhere.
const RAIL_KEY = 'vfrb_cx_rail';
const initialRail = () => { try { const v = localStorage.getItem(RAIL_KEY); if (v) return v === 'open'; } catch { /* private mode */ } return typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1280px)').matches; };
// One Create order entry (Studio or an uploaded reference): rail on desktop, this FAB on phones (main tabs only, so it never covers a composer or action bar).
const FAB_ROUTES = ['/dashboard', '/my-designs', '/orders'];
const readUser = () => { try { return JSON.parse(localStorage.getItem('vfrb_user') || '{}'); } catch { return {}; } };

export default function CustomerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('Customer');
  const [unread, setUnread] = useState(0);
  const [railOpen, setRailOpen] = useState(initialRail);
  const toggleRail = () => setRailOpen(o => { const next = !o; try { localStorage.setItem(RAIL_KEY, next ? 'open' : 'closed'); } catch { /* private mode */ } return next; });
  const activeOrder = useActiveOrder();
  const stage = activeOrder ? Math.min(lifecycleIndex(activeOrder.status), LIFECYCLE.length - 1) : 0;
  const bell = useDisclosure();
  const bellOpen = bell.open;
  const [notifs, setNotifs] = useState(null);
  const [notifsErr, setNotifsErr] = useState(false);
  const [me, setMe] = useState(readUser);
  useAppearance(me.user_id);
  const barHidden = useHideOnScroll(location.pathname);
  // The Studio button appears once the page's own Studio action (Start designing / New design / New order) has scrolled away.
  const [pastTop, setPastTop] = useState(false);
  useEffect(() => {
    const on = () => setPastTop(window.scrollY > 320);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [location.pathname]);
  const msgUnread = useUnreadMessages('/api/customer/messages/unread-count');
  const badgeFor = (to) => (to === '/messages' ? msgUnread : 0);

  // Customer tokens and base styles apply only while this shell is mounted (portals included).
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.cx = '';
    return () => { delete root.dataset.cx; };
  }, []);

  useEffect(() => {
    // A new profile photo or name from Settings shows in the bar at once.
    const onUser = (e) => setMe(e.detail ?? readUser());
    window.addEventListener(USER_CHANGE_EVENT, onUser);
    return () => window.removeEventListener(USER_CHANGE_EVENT, onUser);
  }, []);
  useEffect(() => { setName(readUser().name || 'Customer'); }, [location.pathname]);

  // Visibility-aware, non-overlapping poll — no request stacking when the tab is hidden or the server is slow.
  useVisiblePoll(async () => {
    const r = await axios.get('/api/customer/notifications/summary');
    setUnread(r.data?.unread_count ?? 0);
  }, 60000);

  const loadNotifs = async () => {
    setNotifsErr(false);
    try {
      const l = asList((await axios.get('/api/customer/notifications?per_page=20')).data);
      setNotifs(l); setUnread(l.filter(n => !n.is_read).length);
    } catch { setNotifsErr(true); }
  };
  const toggleBell = () => { if (!bellOpen) loadNotifs(); bell.setOpen(o => !o); };
  const markRead = async (id) => {
    setNotifs(p => p.map(n => (n.notif_id ?? n.id) === id ? { ...n, is_read: 1 } : n));
    setUnread(u => Math.max(0, u - 1));
    try { await axios.patch(`/api/customer/notifications/${id}/read`); } catch { loadNotifs(); }
  };
  const markAllRead = async () => {
    setNotifs(p => p.map(n => ({ ...n, is_read: 1 })));
    setUnread(0);
    try { await axios.post('/api/customer/notifications/read-all'); } catch { loadNotifs(); }
  };

  const logout = () => { signOut(); navigate('/login', { replace: true }); };
  const createOrder = () => navigate('/new-order');
  const initials = name ? name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() : 'C';
  const bellLabel = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
  const fab = FAB_ROUTES.includes(location.pathname);

  // One delegated handler: a tick on nav links, tabs and buttons, a snap on primary actions.
  const onTap = (e: React.PointerEvent) => {
    const t = (e.target as HTMLElement).closest?.('a,button,[role=tab]') as HTMLElement | null;
    if (!t || (t as HTMLButtonElement).disabled) return;
    haptic(t.matches('.ui-btn[data-v=primary],.btn-primary,.cx-fab') ? 'snap' : 'tick', t);
  };

  return (
    <div className="cm-shell" data-rail={railOpen ? 'open' : 'closed'} onPointerDown={onTap}>
      <a href="#cm-main" className="skip-link" onClick={e => { e.preventDefault(); document.getElementById('cm-main')?.focus(); }}>Skip to content</a>
      <header className="cx-bar" data-hidden={barHidden}>
        <Link to="/dashboard" className="cx-brand" title="Back to dashboard">
          <img src={logo} alt="" />
          <span><b>VFRB</b>{' '}<small>Customer portal</small></span>
        </Link>
        <div className="cx-bar-sp" />
        <div className="cx-bell" ref={bell.root}>
          <button ref={bell.trigger} type="button" className="cx-icon-btn" onClick={toggleBell} aria-label={bellLabel}
            aria-expanded={bellOpen} aria-controls="cx-bell-panel">
            <Bell size={19} strokeWidth={1.9} aria-hidden="true" />
            {unread > 0 && <b className="cx-bell-n" aria-hidden="true">{unread > 9 ? '9+' : unread}</b>}
          </button>
          {bellOpen && (
            <div ref={bell.panel} className="cx-bell-panel" id="cx-bell-panel" role="region" aria-label="Notifications">
              <div className="cx-bell-h">
                <b>Notifications</b>
                {unread > 0 && <button type="button" className="cx-link" onClick={markAllRead}>Mark all read</button>}
              </div>
              <div className="cx-bell-list" aria-busy={notifs === null && !notifsErr}>
                {notifsErr && !notifs?.length ? (
                  <div className="cx-bell-empty" role="alert">Unable to load notifications.
                    <Button size="sm" onClick={loadNotifs}>Retry</Button></div>
                ) : notifs === null ? (
                  <p className="cx-bell-empty">Loading…</p>
                ) : notifs.length === 0 ? (
                  <p className="cx-bell-empty">You're all caught up.</p>
                ) : notifs.map(n => {
                  const id = n.notif_id ?? n.id;
                  return (
                    <button key={id} type="button" className="cx-bell-item" data-unread={!n.is_read || undefined}
                      onClick={() => !n.is_read && markRead(id)} aria-label={n.is_read ? n.message : `Mark as read: ${n.message}`}>
                      <i aria-hidden="true" />
                      <span><span className="cx-bell-msg">{n.message}</span>
                        {n.date_sent && <small>{new Date(n.date_sent).toLocaleString('en-PH', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' })}</small>}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <ProfileMenu name={name} email={me.email} initials={initials} avatar={me.avatar} onSignOut={logout} />
      </header>

      {/* Collapsed icon rail by default; the toggle pins it open and pushes the page over, so it never covers content. Hidden on phones. */}
      <aside className="cx-rail" aria-label="Main navigation">
        <button type="button" className="cx-rail-link cx-rail-toggle" onClick={toggleRail} aria-expanded={railOpen} aria-controls="cx-rail-nav"
          title={railOpen ? 'Collapse menu' : 'Expand menu'}>
          {railOpen ? <PanelLeftClose size={18} strokeWidth={1.9} aria-hidden="true" /> : <PanelLeftOpen size={18} strokeWidth={1.9} aria-hidden="true" />}
          <span className="cx-rail-label">{railOpen ? 'Collapse menu' : 'Expand menu'}</span>
        </button>
        <nav id="cx-rail-nav" aria-label="Customer pages">
          <Link to="/new-order" className="cx-rail-link cx-rail-create" title="Create order">
            <Plus size={18} strokeWidth={2.2} aria-hidden="true" /><span className="cx-rail-label">Create order</span>
          </Link>
          {NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className="cx-rail-link" title={item.label}>
              <span className="nav-ico-wrap">
                <item.icon size={18} strokeWidth={1.9} aria-hidden="true" />
                <NavBadge n={badgeFor(item.to)} corner />
              </span>
              <span className="cx-rail-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        {activeOrder && (
          <Link to={`/orders/${activeOrder.order_id}`} className="cx-rail-order" title={`Active order: step ${stage + 1} of ${LIFECYCLE.length}`}>
            <span className="cx-ro-k">Active order</span>
            <span className="cx-ro-t">{orderTitle(activeOrder)}</span>
            <span className="cx-ro-dots" aria-hidden="true">{LIFECYCLE.map((s, i) => <i key={s} data-s={i < stage ? 'done' : i === stage ? 'now' : 'todo'} />)}</span>
            <span className="cx-ro-s">{LIFECYCLE[stage]}{activeOrder.target_delivery_date ? ` · Due ${fmtDate(activeOrder.target_delivery_date, { month: 'short', day: 'numeric' })}` : ''}</span>
            <span className="cx-ro-mini" aria-hidden="true">{stage + 1}/{LIFECYCLE.length}</span>
            <span className="sr-only">. Step {stage + 1} of {LIFECYCLE.length}. Open order.</span>
          </Link>
        )}
        <ProfileMenu placement="rail" name={name} email={me.email} initials={initials} avatar={me.avatar} onSignOut={logout} />
      </aside>

      <main id="cm-main" tabIndex={-1} className="cm-main">
        <div className="cm-content" data-fab={fab || undefined}>
          <div key={location.pathname} className="vfrb-page thread-page">
              {/* Keyed on pathname, so a page crash resets with navigation and never takes the shell down. */}
              <PageErrorBoundary resetKey={location.pathname}>
                <PageHelpContext.Provider value={pageHelpFor(location.pathname)}>
                  <Suspense fallback={<Late><CustomerPageSkeleton/></Late>}><Outlet/></Suspense>
                </PageHelpContext.Provider>
              </PageErrorBoundary>
          </div>
        </div>
      </main>

      {/* Tucks away while scrolling down (same signal as the header), so it never sits on a card's buttons mid-scroll. */}
      {fab && <button type="button" className="cm-studio-fab" data-hidden={barHidden || !pastTop} onClick={createOrder} aria-label="Create order"><Plus size={26} strokeWidth={2.2} aria-hidden="true" /></button>}

      <nav className="cx-nav" aria-label="Mobile navigation">
        {MOB_NAV.map(item => (
          <NavLink key={item.to} to={item.to} end={item.end} className="cx-nav-item">
            <span className="cx-nav-ico"><span className="nav-ico-wrap"><item.icon size={21} strokeWidth={1.9} aria-hidden="true" /><NavBadge n={badgeFor(item.to)} corner /></span></span>
            {item.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
