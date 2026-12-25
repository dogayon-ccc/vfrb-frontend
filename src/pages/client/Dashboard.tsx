// src/pages/client/Dashboard.jsx — Customer home: navy hero, current order thread, other orders.
import { quantityText, pieceCount } from '../../utils/orderPieces';
import { humanize } from '../../utils/humanize';
import { useState, useEffect, useCallback, useMemo } from 'react';
import usePageTitle from '../../hooks/usePageTitle';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import axios from 'axios';
import { asList } from '../../utils/asList';
import { fetchAllPages } from '../../utils/fetchAllPages';
import { cacheGet, cacheSet, cacheClear, TTL } from '../../utils/cache';
import { Button, Stepper, Skeleton, EmptyState, AlertBanner, ConfirmDialog, AttentionStrip } from '../../components/ui';
import { discardDraft, DISCARD_DRAFT } from '../../utils/studioHandoff';
import PageHelp from '../../components/ui/PageHelp';
import { savedDesignName, garmentLabel } from '../../utils/designName';
import { openDesign } from '../../utils/designActions';
import { startBlankStudio } from '../../utils/designEntry';
import { recentOwnDesigns, inOrderRecents, editedLine } from '../../utils/designList';
import { attentionItems } from '../../utils/orderAttention';
import '../../styles/customer-home.css';
import '../../styles/customer-entry.css';
import heroPhoto from '../../assets/brand/uniforms.webp';
import {
  StatusPill, OrderThumb, DesignThumb, LIFECYCLE, lifecycleIndex, nextStep,
  orderTitle, fmtDate, reltime, setMateLine,
} from '../../components/customer/kit';

function greeting(name) {
  const h = new Date().getHours();
  return `${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}, ${(name || 'there').split(' ')[0]}`;
}

const CONF = ['#028090', '#02C39A', '#fbbf24', '#f472b6', '#60a5fa'];
function Confetti() {
  const ps = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    c: CONF[i % CONF.length], x: Math.random() * 100, d: (Math.random() - .5) * 240,
    r: Math.random() * 720, dl: Math.random() * .5, du: 1.6 + Math.random() * .8, s: 6 + Math.random() * 7,
  })), []);
  return (
    <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none', overflow: 'hidden' }}>
      <style>{`@keyframes cxc{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--dx),75vh) rotate(var(--r));opacity:0}}
        @media(prefers-reduced-motion:reduce){.cx-cf{display:none}}`}</style>
      {ps.map((p, i) => (
        <div key={i} className="cx-cf" style={{ position: 'absolute', top: -10, left: `${p.x}%`, width: p.s, height: p.s,
          background: p.c, borderRadius: i % 2 ? 2 : '50%', '--dx': `${p.d}px`, '--r': `${p.r}deg`,
          animation: `cxc ${p.du}s ease-in ${p.dl}s forwards`, opacity: 0 }} />
      ))}
    </div>
  );
}

// Compact row for the other orders; the whole row opens the order.
function OrderRow({ order, meta, setLine }: any) {
  const nav = useNavigate();
  return (
    <li>
      <button type="button" className="dx-orow" onClick={() => nav(`/orders/${order.order_id}`)}>
        <OrderThumb order={order} size={44} />
        <span className="dx-row-txt"><strong>{orderTitle(order)}</strong><small>{meta}</small>{setLine && <small className="dx-row-set">{setLine}</small>}</span>
        <StatusPill status={order.status} />
      </button>
    </li>
  );
}

const shortDate = (d) => fmtDate(d, { month: 'short', day: 'numeric' });
const openStatus = (o) => o && !['completed', 'cancelled'].includes(o.status);

export default function CustomerDashboard() {
  usePageTitle('Dashboard');
  const nav = useNavigate();
  const location = useLocation();
  const still = useReducedMotion();
  const user = useMemo(() => { try { return JSON.parse(localStorage.getItem('vfrb_user') || '{}'); } catch { return {}; } }, []);
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [draft, setDraft] = useState(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const [discardErr, setDiscardErr] = useState('');
  const confirmDiscard = async () => {
    setDiscardErr('');
    try { await discardDraft(); setDraft(null); setAskDiscard(false); } catch { setDiscardErr('Could not discard the draft. Check your connection and try again.'); }
  };
  const openStudio = () => { try { if (draft?.studio_config) sessionStorage.setItem('studio_config', JSON.stringify(draft.studio_config)); else sessionStorage.removeItem('studio_config'); } catch { /* private mode */ } nav('/design-studio'); };
  const startNew = () => startBlankStudio(nav);
  const [designs, setDesigns] = useState<any[]>([]);
  const [designRows, setDesignRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confetti, setConfetti] = useState(false);

  useEffect(() => {
    if (!location.state?.justCreated) return;
    setConfetti(true);
    cacheClear('orders_list'); cacheClear('customer_dashboard');
    const t = setTimeout(() => setConfetti(false), 3400);
    window.history.replaceState({}, '', location.pathname);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line

  const load = useCallback(async (force = false) => {
    if (force) { cacheClear('orders_list'); cacheClear('customer_dashboard'); }
    setError(false);
    const cs = cacheGet('customer_dashboard'), co = cacheGet('orders_list');
    if (cs) setStats(cs); if (co) setOrders(asList(co));
    if (cs && co) { setLoading(false); }
    const [s, o, d, g] = await Promise.allSettled([
      cs ? null : axios.get('/api/customer/dashboard'),
      co ? null : fetchAllPages('/api/customer/orders'),
      axios.get('/api/customer/drafts/latest'),
      axios.get('/api/customer/designs'),
    ]);
    if (s.status === 'fulfilled' && s.value) { setStats(s.value.data); cacheSet('customer_dashboard', s.value.data, TTL.DASHBOARD); }
    if (o.status === 'fulfilled' && o.value) { const l = o.value; setOrders(l); cacheSet('orders_list', l, TTL.ORDERS); }
    else if (o.status === 'rejected' && !co) setError(true);
    if (d.status === 'fulfilled' && d.value.data?.draft?.studio_config?.garment) setDraft(d.value.data.draft);
    if (g.status === 'fulfilled' && Array.isArray(g.value.data)) { setDesigns(recentOwnDesigns(g.value.data, 5)); setDesignRows(g.value.data); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(() => [...orders].sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()), [orders]);
  const active = sorted.filter(o => !['completed', 'cancelled'].includes(o.status));
  const ordered = useMemo(() => inOrderRecents(orders, designRows, 5), [orders, designRows]);
  const total = orders.length;
  // Same title as My Designs: the customer's design name, else the draft label, else the garment.
  const draftTitle = draft ? garmentLabel(savedDesignName(draft.studio_config) || draft.label || humanize(draft.studio_config.garment)) : '';

  const featured = active[0] ?? sorted[0] ?? null;
  const moreActive = active.slice(1, 3);
  const recent = sorted.filter(o => o !== featured && !moreActive.includes(o)).slice(0, 3);
  const next = nextStep(featured);
  const attention = useMemo(() => attentionItems(orders), [orders]);
  const pcs = (o) => `Order #${o.order_id} · ${quantityText(o)}${o.created_at ? ` · ${fmtDate(o.created_at)}` : ''}`;

  return (
    <div className="cx-page dx">
      {confetti && <Confetti />}
      {confetti && <AlertBanner tone="success" title="Order placed!" style={{ marginBottom: 16 }}>The VFRB team will review and confirm it shortly.</AlertBanner>}

      <motion.section initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}
        className="dx-hero cx-navy" aria-labelledby="dash-hero-t">
        {/* One Create order action. The Studio and an uploaded reference are chosen on that page, so nothing here competes with it. */}
        <div className="dx-hero-txt">
          <div className="dx-hello-row"><h1 className="dx-hello">{greeting(user.name)}</h1><PageHelp onDark /></div>
          <p className="dx-kicker">New uniform-set order</p>
          <h2 id="dash-hero-t" className="dx-title">Create an order</h2>
          <p className="dx-hero-sub">Design your uniform in the Studio, or upload a picture or drawing for VFRB to check. Sizes and delivery come next.</p>
          <div className="dx-hero-acts">
            <Button variant="primary" size="lg" icon="add" className="dx-cta" onClick={() => nav('/new-order')}>Create order</Button>
          </div>
          {draft && <p className="dx-draft-line">Unfinished design: <b>{draftTitle}</b> · edited {reltime(draft.updated_at)}
            <button type="button" className="dx-continue" onClick={openStudio}>Continue design</button>
            <button type="button" className="dx-discard" onClick={() => setAskDiscard(true)}>Discard draft</button></p>}
        </div>
        <div className="dx-stage">
          <img src={heroPhoto} alt="Finished VFRB uniforms on the workshop table" className="dx-stage-photo" width="1600" height="720" {...{ fetchpriority: 'high' } as Record<string, string>} />
        </div>
      </motion.section>
      {/* Outside the navy hero: it must not inherit the hero's light-on-dark colours or be clipped by it. */}
      <ConfirmDialog open={askDiscard} {...DISCARD_DRAFT} body={discardErr || DISCARD_DRAFT.body} onCancel={() => setAskDiscard(false)} onConfirm={confirmDiscard}/>

      {!loading && !error && attention.length > 0 && <AttentionStrip className="dx-attn" title="Needs your reply" items={attention} />}

      <section className="dx-sec" aria-labelledby="ord-h">
        <div className="cx-sec-h"><h2 id="ord-h">{loading || openStatus(featured) ? 'Your orders' : featured ? 'Latest order' : 'How ordering works'}</h2>
          {total > 0 && <Link to="/orders" className="cx-link cx-link-lg">View all {total} {total === 1 ? 'order' : 'orders'}</Link>}</div>
        {loading ? <Skeleton variant="block" count={2} height={88} gap={12} label="Loading orders" />
          : error ? (
            <EmptyState compact tone="error" title="Couldn’t load your orders"
              action={<Button onClick={() => { setLoading(true); load(true); }}>Retry</Button>}>Check your connection and try again.</EmptyState>
          ) : featured ? (
            <div className="dx-board">
              <article className="dx-order">
                <button type="button" className="dx-order-main" onClick={() => nav(`/orders/${featured.order_id}`)}>
                  <OrderThumb order={featured} size={64} />
                  <span className="dx-order-name"><strong>{orderTitle(featured)}</strong>
                    {featured.status === 'pending' && featured.created_at && <small>Waiting for VFRB since {shortDate(featured.created_at)}</small>}
                    {setMateLine(featured, orders) && <small>{setMateLine(featured, orders)}</small>}</span>
                  <StatusPill status={featured.status} />
                </button>
                <dl className="dx-facts">
                  <div><dt>Order</dt><dd>#{featured.order_id}</dd></div>
                  <div><dt>Pieces</dt><dd>{pieceCount(featured)}</dd></div>
                  <div><dt>Due</dt><dd>{featured.target_delivery_date ? shortDate(featured.target_delivery_date) : 'Not set yet'}</dd></div>
                </dl>
                {featured.status !== 'cancelled' && <Stepper className="dx-steps" steps={LIFECYCLE} label={`Order ${featured.order_id} progress`} current={lifecycleIndex(featured.status)} />}
                <p className="dx-next-b"><b>{next.title}.</b> {next.body}</p>
              </article>
              {moreActive.length + recent.length > 0 && (
                <ul className="dx-olist">
                  {[...moreActive, ...recent].map(o => <OrderRow key={o.order_id} order={o} meta={pcs(o)} setLine={setMateLine(o, orders)} />)}
                </ul>
              )}
            </div>
          ) : (
            <div className="dx-order">
              <Stepper className="dx-steps" steps={LIFECYCLE} label="Order steps" current={0} />
              <p className="dx-next-b"><b>{next.title}.</b> {next.body}</p>
            </div>
          )}
      </section>

      {!loading && (
        <section className="dx-sec" aria-labelledby="dz-h">
          <div className="cx-sec-h"><h2 id="dz-h">Recent designs</h2><Link to="/my-designs" className="cx-link cx-link-lg">View all designs</Link></div>
          <ul className="dz-row">
            <li><button type="button" className="cx-newtile" onClick={startNew}>
              <strong>Start a new design</strong><span>Pick a garment and make it yours</span>
            </button></li>
            {draft && (
              <li><button type="button" className="dz-tile" data-draft="" onClick={openStudio}>
                <span className="dz-art" aria-hidden="true"><DesignThumb src={draft.preview_dataurl} garment={draft.studio_config.garment} colors={draft.studio_config.colors} name={draftTitle} scale={1.6} /></span>
                <strong>{draftTitle}</strong><small>Draft · edited {reltime(draft.updated_at)}</small>
              </button></li>
            )}
            {designs.slice(0, draft ? 4 : 5).map((d: any) => {
              const name = garmentLabel(savedDesignName(d.config) || d.label || humanize(d.garment));
              const kind = d.locked ? 'Ordered · view only' : d.is_copy ? 'Copy' : 'Ordered before';
              return (
                <li key={d.id}><button type="button" className="dz-tile" onClick={() => openDesign(d, nav)}>
                  <span className="dz-art" aria-hidden="true"><DesignThumb src={d.is_copy ? null : d.photo_path} garment={d.garment} colors={d.config?.colors} name={name} scale={1.6} /></span>
                  <strong>{name}</strong><small>{[kind, editedLine(d, reltime)].filter(Boolean).join(' · ')}</small>
                </button></li>
              );
            })}
            {ordered.slice(0, Math.max(0, 5 - (draft ? 1 : 0) - designs.length)).map((o: any) => (
              <li key={`o${o.order_id}`}><button type="button" className="dz-tile" onClick={() => nav(`/orders/${o.order_id}`)}>
                <span className="dz-art" aria-hidden="true"><OrderThumb order={o} size={190} /></span>
                <strong>{orderTitle(o)}</strong><small>In an order · #{o.order_id}</small>
              </button></li>
            ))}
          </ul>
          {!draft && designs.length === 0 && ordered.length === 0 && <p className="mx-count">Designs you save in the Studio appear here, ready to continue or order.</p>}
        </section>
      )}
    </div>
  );
}
