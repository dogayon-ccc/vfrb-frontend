// Shared customer-portal building blocks (status, thumbnails, KPI, chips, steppers, states, swatches, toast).
import { useEffect, useState, useCallback, useId } from 'react';
import { RotateCw } from 'lucide-react';
import UiPageHeader from '../ui/PageHeader';
import StatTile from '../ui/StatTile';
import UiStepper from '../ui/Stepper';
import UiEmptyState from '../ui/EmptyState';
import UiSkeleton from '../ui/Skeleton';
import StatusChip from '../ui/StatusChip';
import { MiniPreview } from '../../pages/client/design-studio/InspoGallery';
import { BASE_PATHS } from '../../pages/client/design-studio/garmentPaths';
import { setOrders, ROLE_LABEL } from '../../pages/client/design-studio/uniformSet';
import { savedDesignName, garmentLabel } from '../../utils/designName';
import { humanize } from '../../utils/humanize';
import { parseServerTime } from '../../utils/serverTime';
import { studioPieces } from '../../utils/orderPieces';
import { probeBlank } from '../../utils/blankImage';

// Derived set garments (e.g. Midi Pencil Skirt) have no silhouette of their own; use the base Skirt, not the Polo fallback.
const thumbGarment = (g) => (BASE_PATHS[g] || !/skirt/i.test(g ?? '') ? g : 'Skirt');

// Real orders.status enum → customer label + icon. Colour comes from StatusChip's group tokens.
export const STATUS = {
  pending:     { label: 'Pending',     icon: 'pending' },
  confirmed:   { label: 'Confirmed',   icon: 'success' },
  // All 7 production stages collapse to one customer label; stage names never reach the customer.
  in_production: { label: 'In production', icon: 'success' },
  pattern:     { label: 'In production', icon: 'success' },
  segregation: { label: 'In production', icon: 'success' },
  cutting:     { label: 'In production', icon: 'success' },
  sewing:      { label: 'In production', icon: 'success' },
  qc:          { label: 'In production', icon: 'success' },
  pressing:    { label: 'In production', icon: 'success' },
  packing:     { label: 'In production', icon: 'success' },
  completed:   { label: 'Completed',   icon: 'success' },
  cancelled:   { label: 'Cancelled',   icon: 'error' },
};
export const IN_PRODUCTION = ['in_production', 'pattern', 'segregation', 'cutting', 'sewing', 'qc', 'pressing', 'packing'];

// Filter groups shown as chips (each maps onto real statuses only).
export const GROUPS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'pending', label: 'Pending', test: s => s === 'pending' },
  { id: 'confirmed', label: 'Confirmed', test: s => s === 'confirmed' },
  { id: 'prod', label: 'In production', test: s => IN_PRODUCTION.includes(s) },
  { id: 'done', label: 'Completed', test: s => s === 'completed' },
  { id: 'cancelled', label: 'Cancelled', test: s => s === 'cancelled' },
];

// Customer-facing 5-step lifecycle derived from the real status (no new data). An order always has its design.
export const LIFECYCLE = ['Designed', 'Submitted', 'Confirmed', 'In production', 'Completed'];
export function lifecycleIndex(status) {
  if (status === 'completed') return LIFECYCLE.length; // every step done
  if (IN_PRODUCTION.includes(status)) return 3;
  if (status === 'confirmed') return 2;
  return 1;
}

// "What happens next" copy for an order, from its real status and proposal state only.
export function nextStep(order) {
  const s = order?.status;
  if (!order) return { title: 'Design, then order', body: 'Upload a picture or drawing of the complete uniform, the top and the bottom, then add sizes for each. VFRB reviews every order before production.' };
  if (s === 'cancelled') return { title: 'This order was cancelled', body: 'Open the order to see the reason, or message VFRB if you have questions.' };
  if (s === 'completed') return { title: 'Your order is complete', body: 'Delivery details are on the order page. You can reorder the same design from My Designs.' };
  if (IN_PRODUCTION.includes(s)) return { title: 'Your uniforms are being made', body: 'Nothing is needed from you right now. This page updates when the order is complete.' };
  if (s === 'confirmed') return { title: 'Your order is confirmed', body: 'Production begins once VFRB receives the down payment. This page shows Completed when your uniforms are done.' };
  if (order.proposal_status === 'pending') return { title: 'VFRB is waiting for your reply', body: 'Open the order to review the proposed delivery date, then accept or send a message.' };
  return { title: 'VFRB is reviewing your order', body: 'The VFRB team checks your design, sizes and quantity, then proposes a delivery date for you to accept.' };
}

// Orders grouped for display: pieces of one legacy uniform set (shared uniformSet.id) sit together; every order keeps its own record and link.
export function groupOrders(orders) {
  const seen = new Set(), out = [];
  for (const o of orders) {
    if (seen.has(o.order_id)) continue;
    const pieces = setOrders(o, orders);
    pieces.forEach(p => seen.add(p.order_id));
    out.push({ key: pieces.map(p => p.order_id).join('-'), pieces });
  }
  return out;
}

export const fmtDate = (d?: string | number | Date | null, o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  d ? new Date(d).toLocaleDateString('en-PH', o) : '—';
// The customer's saved design name (studio_config.name; the order API has no separate name field), else the garment.
export const orderTitle = (o) => garmentLabel(savedDesignName(o?.studio_config) || humanize(o?.garment_type)?.trim()) || 'Custom Order';
// "Top of a uniform set · with #181 Pants" on each piece of a set (its partner orders from `orders`); null for a single garment.
export function setMateLine(o, orders) {
  const mates = setOrders(o, orders).filter(m => m.order_id !== o.order_id);
  if (!mates.length) return null;
  const role = parseCfg(o).uniformSet?.role;
  return `${ROLE_LABEL[role] ? `${ROLE_LABEL[role]} of a uniform set` : 'Uniform set'} · with ${mates.map(m => `#${m.order_id} ${orderTitle(m)}`).join(', ')}`;
}
export const parseCfg = (o) => {
  const raw = o?.studio_config;
  if (!raw) return {};
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return {}; }
};
export { parseServerTime };
export function reltime(ts, now = Date.now()) {
  if (!ts) return '';
  const s = (now - parseServerTime(ts).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(ts, { month: 'short', day: 'numeric' });
}

export function StatusPill({ status }: any) {
  // Shared U1 chip: customer-facing label, group colour + icon.
  const c = STATUS[status] ?? STATUS.pending;
  return <StatusChip status={STATUS[status] ? status : 'pending'} label={c.label} />;
}

// Garment thumbnail from the order's real studio_config; swatch fallback from order.color.
// fit: real-scale factor for a set piece (setScale.pieceFits), 1 alone.
export function OrderThumb({ order, size = 52, fit = 1 }: any) {
  const cfg = parseCfg(order);
  const scale = size / 66 * fit;
  // A Studio set is one order with two garments: show both, never only the first.
  const pair = studioPieces(cfg);
  if (pair.length === 2) {
    return (
      <div className="cx-thumb cx-thumb-pair" style={{ width: size, height: size }} aria-hidden="true">
        {pair.map(p => (
          <span key={p.role} style={{ transform: `scale(${scale * 0.55})`, lineHeight: 0 }}>
            <MiniPreview garment={thumbGarment(p.garment)} colors={p.config.colors ?? {}} />
          </span>
        ))}
      </div>
    );
  }
  // Upload orders carry no Studio design: show the ordered garment's own silhouette (colour from order.color when valid), never a blank swatch.
  const typed = !cfg.garment && order?.garment_type && BASE_PATHS[order.garment_type] ? order.garment_type : null;
  const shown = cfg.garment || typed;
  const tint = /^#[0-9a-f]{3,8}$/i.test(order?.color ?? '') ? { body: order.color } : {};
  return (
    <div className="cx-thumb" style={{ width: size, height: size }} aria-hidden="true">
      {shown ? (
        <div style={{ transform: `scale(${scale * 0.9})`, transformOrigin: 'center', lineHeight: 0 }}>
          <MiniPreview garment={thumbGarment(shown)} colors={cfg.garment ? (cfg.colors ?? {}) : tint} />
        </div>
      ) : (
        <div style={{ width: '55%', height: '55%', borderRadius: 8,
          background: /^#[0-9a-f]{3,8}$/i.test(order?.color ?? '') ? order.color : 'var(--teal)' }} />
      )}
    </div>
  );
}

// Thumbnail of a saved design. `src` is the persisted artwork (a draft's preview_dataurl, or the order artwork an archived design
// keeps as photo_path) and is shown as the design. Without one, or if it fails to load, the garment silhouette in the design's
// colours stands in, framed and labelled so it never passes for the saved artwork. data-kind: preview | loading | fallback.
// fit scales the silhouette only: saved previews are framed per export (one face or a front/back sheet).
export function DesignThumb({ src, garment, colors, name, compact = false, scale = 1, fit = 1, style, what = 'Saved preview', onKind }: any) {
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(null);
  const [blank, setBlank] = useState(null); // src whose pixels are empty: treated like a failed load
  const usable = !!src && failed !== src && blank !== src;
  const kind = !usable ? 'fallback' : loaded === src ? 'preview' : 'loading';
  const why = src ? `${what} unavailable` : `No ${what.toLowerCase()}`;
  useEffect(() => { onKind?.(kind, why); }, [kind, why]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = kind === 'fallback' ? `${why}: garment colours only${name ? ` for ${name}` : ''}` : `${what}${name ? ` of ${name}` : ''}`;
  return (
    <div className={`cx-dthumb${compact ? ' cx-dthumb--sm' : ''}`} data-kind={kind} role="img" aria-label={label} title={kind === 'fallback' ? `${why} — garment colours only` : undefined} style={style}>
      {usable && <img key={src} src={src} alt="" loading="lazy" decoding="async" onLoad={() => { setLoaded(src); probeBlank(src).then(b => b && setBlank(src)); }} onError={() => setFailed(src)}/>}
      {kind === 'loading' && <span className="cx-dthumb-wait" aria-hidden="true"/>}
      {kind === 'fallback' && <>
        <span className="cx-dthumb-sil" style={{ transform: `scale(${scale * fit})` }} aria-hidden="true"><MiniPreview garment={thumbGarment(garment)} colors={colors ?? {}}/></span>
        {!compact && <span className="cx-dthumb-note" aria-hidden="true">Colours only</span>}
      </>}
    </div>
  );
}

// Shared page header (ui/PageHeader).
export function PageHeader({ title, subtitle, meta, back, children }: any) {
  return <UiPageHeader title={title} subtitle={subtitle} meta={meta} back={back} actions={children} />;
}

// KPI on the shared stat tile. Tone follows what the figure means (pending = amber attention);
// a caller's per-page `color` prop is ignored so the palette stays semantic.
const KPI_TONE = { pending: 'attention', success: 'success', settings: 'info', error: 'danger' };
export function Kpi({ icon, value, label, to, loading, tone }: any) {
  return <StatTile icon={icon} value={value} label={label} to={to} loading={loading} tone={tone ?? KPI_TONE[icon] ?? 'default'} />;
}

export function Chips({ items, value, onChange, label }: any) {
  return (
    <div className="cx-chips" role="group" aria-label={label}>
      {items.map(i => (
        <button key={i.id} className="cx-chip" aria-pressed={value === i.id} onClick={() => onChange(i.id)}>
          {i.label}{i.count != null && <small>({i.count})</small>}
        </button>
      ))}
    </div>
  );
}

// Order progress on the shared stepper (ui/Stepper).
export function Stepper({ steps, current, blocked, label = 'Order progress' }: any) {
  return <UiStepper steps={steps} current={current} blocked={blocked} label={label} />;
}

// Older call shape (h/w/circle) on the shared ui/Skeleton.
export function Skeleton({ h = 16, w = '100%', circle = false, style }: any) {
  return <UiSkeleton variant={circle ? 'circle' : 'block'} height={h} width={circle ? h : w} style={style} />;
}

// Titled page section; the heading labels the region.
export function Section({ title, subtitle, action, children, className = '' }: any) {
  const id = useId();
  return (
    <section className={`cx-sec ${className}`.trim()} aria-labelledby={title ? id : undefined}>
      {title && <div className="cx-sec-h"><div><h2 id={id}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>}
      {children}
    </section>
  );
}

// Nothing to show yet: say what is missing and offer the next step (ui/EmptyState).
export function EmptyState({ icon, title, children, action }: any) {
  return <UiEmptyState boxed icon={icon} title={title} action={action}>{children}</UiEmptyState>;
}

// Load failure with a retry; announced to assistive tech.
export function ErrorState({ title = 'This didn’t load', children = 'Check your connection, then try again.', onRetry, retrying = false }: any) {
  return (
    <UiEmptyState boxed tone="error" title={title}
      action={onRetry && <button type="button" className="cx-btn cx-btn-s" onClick={onRetry} disabled={retrying}><RotateCw size={15} strokeWidth={2} aria-hidden="true" />{retrying ? 'Trying again…' : 'Try again'}</button>}>
      {children}
    </UiEmptyState>
  );
}

// Fabric-swatch colour chip; selectable when onSelect is given (stitched ring marks the selection). size="dot" keeps only the dot, named for assistive tech and on hover.
export function SwatchChip({ color, name, selected = false, onSelect, size = 'md', disabled = false }: any) {
  const dot = size === 'dot';
  const body = <><span className="cx-swatch-dot" style={{ '--sw': color }} aria-hidden="true" /><span className={dot ? 'sr-only' : undefined}>{name}</span></>;
  return onSelect
    ? <button type="button" className="cx-swatch" data-size={size} aria-pressed={selected} onClick={onSelect} disabled={disabled} title={dot ? name : undefined}>{body}</button>
    : <span className="cx-swatch" data-size={size} title={dot ? name : undefined}>{body}</span>;
}

// Staggered entrance for list items: spread onto an element; CSS disables it under reduced motion.
export const rise = (i, className = '') => ({ className: `cx-rise ${className}`.trim(), style: { '--i': Math.min(i, 6) } });

type ToastState = { msg: string; type: string } | null;

export function useToast() {
  const [t, setT] = useState<ToastState>(null);
  useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), t.type === 'error' ? 7000 : 3200); return () => clearTimeout(id); }, [t]);
  const show = useCallback((msg: string, type = 'success') => setT({ msg, type }), []);
  // Both live regions stay mounted so a message is announced when it appears; failures interrupt (alert), confirmations wait (status).
  const bubble = (type: string) => t?.type === type && <div className="cx-toast" style={{ background: type === 'error' ? 'var(--danger)' : 'var(--teal)' }}>{t.msg}</div>;
  const node = (
    <>
      <div role="status" aria-live="polite">{t && t.type !== 'error' && bubble(t.type)}</div>
      <div role="alert">{bubble('error')}</div>
    </>
  );
  return [node, show] as const;
}
