// src/pages/client/MyDesigns.jsx — customer-facing browsing surface for the customer's
// design work, addressing the gap where "Continue editing" / "order this design again"
// only existed inside the Studio's Inspiration tab (InspoGallery.jsx), not as a page a
// customer could navigate to. Backed by the same two endpoints the Studio already uses:
//   GET /api/customer/drafts/latest — the one in-progress design (one row per user; there
//     is no multi-draft list in this schema, so this page shows at most one "current" card)
//   GET /api/customer/designs       — starter templates (source_order_id null, surfaced in
//     the Studio's own Inspiration tab, not repeated here) + this customer's own designs
//     tied to an order (is_archived true). `locked` ones are view-only with Reorder and
//     "Duplicate to edit" (POST /api/customer/designs/{id}/copy); copies are colour-only.
//   GET /api/customer/orders — a submitted Studio design is archived only when its order completes, so until then it shows from its order.
import { discardDraft, DISCARD_DRAFT } from '../../utils/studioHandoff';
import { getStorageUrl } from '../../utils/fileUrl';
import { studioPieces, reorderSnapshot } from '../../utils/orderPieces';
import { fetchAllPages } from '../../utils/fetchAllPages';
import { setStudioLock } from '../../utils/studioLock';
import { useEffect, useState } from 'react';
import usePageTitle from '../../hooks/usePageTitle';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Palette } from 'lucide-react';
import { startBlankStudio } from '../../utils/designEntry';
import { DESIGN_SORTS, sortDesigns, isStarter, editedLine } from '../../utils/designList';
import '../../styles/customer-entry.css';
import axios from 'axios';
import EmptyState from '../../components/EmptyState';
import { Card, Button, Badge, PageHeader, Skeleton, ActionMenu, ConfirmDialog } from '../../components/ui';
import { Chips, DesignThumb, reltime, fmtDate, STATUS } from '../../components/customer/kit';
import { savedDesignName, garmentLabel } from '../../utils/designName';
import { openDesign, reorderDesign, duplicateDesign } from '../../utils/designActions';
import { normalizeSet, SET_ROLES, ROLE_LABEL } from './design-studio/uniformSet';
import { pieceFits } from './design-studio/setScale';

// Gallery card: big preview, one primary action, one visible secondary, the rest in the "⋯" menu.
function DesignCard({ img, garment, colors, title, meta, badge, tone, primary, secondary, tertiary, i, what, pieces }: any) {
  const more = [tertiary].flat().filter(Boolean);
  return (
    <Card as={motion.article} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}
      padding="none" className="mx-card" bodyClassName="mx-card-in">
      <button type="button" className="mx-stage" onClick={primary?.onClick} disabled={primary?.disabled} aria-label={`${primary?.label ?? 'Open'}: ${title}`} aria-hidden="true" tabIndex={-1}>
        {pieces?.length > 1 ? <SetThumb pieces={pieces} name={title} what={what} />
          : <DesignThumb src={img} garment={garment} colors={colors} name={title} what={what} scale={2.3} />}
        <span className="mx-badge"><Badge tone={tone}>{badge}</Badge></span>
      </button>
      <div className="mx-body">
        <div className="mx-txt"><span className="mx-badge-row"><Badge tone={tone}>{badge}</Badge></span><h2 title={title}>{title}</h2><p>{meta}</p></div>
        <div className="mx-acts">
          {primary && <Button variant="primary" className="mx-primary" onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</Button>}
          {secondary && <Button variant="ghost" onClick={secondary.onClick} disabled={secondary.disabled} aria-label={secondary.ariaLabel}>{secondary.label}</Button>}
          {more.length > 0 && <ActionMenu label={`More actions for ${title}`} items={more} />}
        </div>
      </div>
    </Card>
  );
}

// Both pieces of a uniform set side by side, each labelled with its role.
function SetThumb({ pieces, name, what = 'Saved preview' }: any) {
  const [kinds, setKinds] = useState<Record<string, string>>({});
  const fits = pieceFits(pieces); // scales colour silhouettes only; a saved render keeps its own framing
  const allColours = pieces.length === 2 && pieces.every(p => kinds[p.role] === 'fallback'); // same state on both halves: say it once
  return (
    <span className="mx-set">
      {pieces.map((p, i) => (
        <span key={p.role} className="mx-set-piece">
          <DesignThumb compact src={p.src} garment={p.garment} colors={p.colors} name={`${ROLE_LABEL[p.role]} of ${name}`} what={what} scale={2} fit={fits?.[i] ?? 1}
            onKind={(k: string) => setKinds(m => (m[p.role] === k ? m : { ...m, [p.role]: k }))} />
          {kinds[p.role] === 'fallback' && !allColours && <span className="mx-set-note" aria-hidden="true"><span className="l">{p.src ? 'Preview unavailable' : 'No saved preview'}</span><span className="s">No preview</span></span>}
          <span className="mx-set-tag" aria-hidden="true">{ROLE_LABEL[p.role]}</span>
        </span>
      ))}
      {allColours && <span className="mx-set-all" aria-hidden="true">Colours only</span>}
    </span>
  );
}
// A draft set's pieces, top first; the active piece carries the saved render, the other shows its colours. Null for a single garment.
export function draftPieces(cfg, src) {
  const set = normalizeSet(cfg?.uniformSet);
  if (!set) return null;
  const ps = SET_ROLES.map(r => (r === set.active ? { role: r, src, garment: cfg.garment, sleeve: cfg.sleeve, custom: cfg.custom, colors: cfg.colors } : set.pieces[r]?.garment && { role: r, src: null, garment: set.pieces[r].garment, sleeve: set.pieces[r].sleeve, custom: set.pieces[r].custom, colors: set.pieces[r].colors }));
  return ps.every(Boolean) ? ps : null;
}

// In-order cards grouped by uniform set id: a set's pieces become one card (top first); single garments stay alone.
export function groupSets(items) {
  const out = [], byId = new Map();
  for (const d of items) {
    const u = d.config?.uniformSet, role = u?.role;
    if (!u?.id || !SET_ROLES.includes(role)) { out.push({ ...d, pieces: null }); continue; }
    let g = byId.get(u.id);
    if (!g) { g = { ...d, id: `s${u.id}`, members: [] }; byId.set(u.id, g); out.push(g); }
    g.members.push(d);
  }
  return out.map(g => {
    if (!g.members) return g;
    const m = [...g.members].sort((a, b) => SET_ROLES.indexOf(a.config.uniformSet.role) - SET_ROLES.indexOf(b.config.uniformSet.role));
    if (m.length < 2) return { ...m[0], pieces: null };
    return { ...m[0], members: m, pieces: m.map(x => ({ role: x.config.uniformSet.role, src: x.img, garment: x.config.garment, sleeve: x.config.sleeve, custom: x.config.custom, colors: x.config.colors })) };
  });
}

const sleeveText = s => (s ? `${String(s)[0].toUpperCase()}${String(s).slice(1).toLowerCase()}${/sleeve/i.test(String(s)) ? '' : ' sleeve'}` : null); // 'short' -> 'Short sleeve'
const DRAFT = 'warning';
const ORDERED = 'success';
const INSPO = 'info';
const FINAL = 'neutral';
const parseCfg = c => { try { return typeof c === 'string' ? JSON.parse(c) : c; } catch { return null; } };
// Live orders whose Studio design is not archived yet (not linked to any listed design row).
export function inOrderDesigns(orders, rows) {
  const ids = new Set(rows.map(r => r.id)), linked = new Set(rows.map(r => r.order_id).filter(Boolean));
  return orders.filter(o => o.status !== 'cancelled' && !linked.has(o.order_id) && !(o.design_id && ids.has(o.design_id)))
    .map(o => ({ id: `o${o.order_id}`, order_id: o.order_id, status: o.status, config: parseCfg(o.studio_config), img: getStorageUrl(o.client_design_preview_file), at: o.created_at }))
    .filter(d => d.config?.garment);
}
// A copy can be deleted only when nothing uses it: not locked, orders loaded, and no non-cancelled order points at it.
export function canDeleteCopy(d, orders) {
  if (!d?.is_copy || d.locked || !Array.isArray(orders)) return false;
  return !orders.some(o => o.status !== 'cancelled' && o.design_id != null && Number(o.design_id) === Number(d.id));
}
const DELETE_COPY = { title: 'Delete this copy?', body: 'The copy is removed from My Designs. The original design and your orders are not touched.', confirmLabel: 'Delete copy' };
const STEPS = [['Design', 'Pick a garment in the Design Studio, then set colors, logo and text.'], ['Save', 'Save it to keep your work. You can come back and edit any time.'], ['Order', 'Tell us quantity and sizes. VFRB reviews the order before production.']];

export default function MyDesigns() {
  usePageTitle('My Designs');
  const nav = useNavigate();
  const [draft, setDraft] = useState(null);
  const [past, setPast] = useState([]);
  const [copies, setCopies] = useState([]);
  const [inOrder, setInOrder] = useState([]);
  const [orders, setOrders] = useState(null);
  const [askDelete, setAskDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(null);
  const [actErr, setActErr] = useState('');
  const [tpl, setTpl] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [sp] = useSearchParams();
  const [tab, setTab] = useState(() => ['draft', 'ordered', 'inspo'].includes(sp.get('tab')) ? sp.get('tab') : 'all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('recent');

  const load = () => {
    setLoading(true); setError(false);
    Promise.allSettled([axios.get('/api/customer/drafts/latest'), axios.get('/api/customer/designs'), fetchAllPages('/api/customer/orders')]).then(([d, p, o]) => {
      if (d.status === 'fulfilled' && d.value.data?.draft?.studio_config?.garment) setDraft(d.value.data.draft); else setDraft(null);
      const rows = p.status === 'fulfilled' && Array.isArray(p.value.data) ? p.value.data : [];
      if (p.status === 'fulfilled') {
        setPast(rows.filter(x => x.is_archived && !x.is_copy && x.config?.garment));
        setCopies(rows.filter(x => x.is_copy && x.config?.garment));
        setTpl(rows.filter(isStarter));
      }
      // Only with the design list loaded, so an archived design is never shown twice.
      setInOrder(o.status === 'fulfilled' && p.status === 'fulfilled' ? inOrderDesigns(o.value, rows) : []);
      setOrders(o.status === 'fulfilled' && Array.isArray(o.value) ? o.value : null);
      if (d.status === 'rejected' && p.status === 'rejected') setError(true);
      setLoading(false);
    });
  };
  useEffect(load, []);

  const openStudioBlank = () => startBlankStudio(nav);
  const continueDraft = () => { sessionStorage.setItem('studio_config', JSON.stringify(draft.studio_config)); setStudioLock(null); nav('/design-studio'); };
  // Through the Studio: it applies the full-set rule and renders every piece, so each order carries its own design image.
  const orderDraft = () => { sessionStorage.setItem('studio_config', JSON.stringify(draft.studio_config)); setStudioLock(null); nav('/design-studio', { state: { autoOrder: true } }); };
  const [askDiscard, setAskDiscard] = useState(false);
  const confirmDiscard = async () => {
    setAskDiscard(false); setActErr('');
    try { await discardDraft(); setDraft(null); } catch { setActErr('Could not discard the draft. Check your connection and try again.'); }
  };
  const confirmDelete = async () => {
    const d = askDelete; if (!d || !canDeleteCopy(d, orders)) { setAskDelete(null); return; }
    setDeleting(true); setActErr('');
    try { await axios.delete(`/api/customer/designs/${d.id}`); setCopies(cs => cs.filter(c => c.id !== d.id)); }
    catch (e) { setActErr(e.response?.data?.locked ? 'This copy is part of a confirmed order, so it stays.' : 'Could not delete the copy. Check your connection and try again.'); }
    finally { setDeleting(false); setAskDelete(null); }
  };
  const useTemplate = (d) => { sessionStorage.setItem('studio_config', JSON.stringify(d.config)); setStudioLock(null); nav('/design-studio'); };
  const open = (d) => { setActErr(''); if (!openDesign(studioPieces(d.config).length === 2 ? { ...d, config: reorderSnapshot(d, orders ?? []) } : d, nav)) setActErr('Could not open the design in this browser. Try again.'); };
  const reorder = (d) => { setActErr(''); if (!reorderDesign({ ...d, config: reorderSnapshot(d, orders ?? []) }, nav)) setActErr('Could not start the order in this browser. Try again.'); };
  const duplicate = async (d) => {
    setBusy(d.id); setActErr('');
    try { open(await duplicateDesign(d)); } catch { setActErr('Could not make a copy. Check your connection and try again.'); setBusy(null); }
  };

  const inOrderCards = groupSets(inOrder);
  const nDraft = (draft ? 1 : 0) + copies.length, nOrdered = past.length + inOrderCards.length, nInspo = tpl.length, total = nDraft + nOrdered;
  const hit = (...v: unknown[]) => !q.trim() || v.filter(Boolean).join(' ').toLowerCase().includes(q.trim().toLowerCase());
  const cfg = draft?.studio_config ?? {};
  // Card title: the customer's design name when it has one (archived designs are labelled "<garment> — Order #n" by the backend).
  const titleOf = (c: any, label?: string, fallback?: string) => garmentLabel(savedDesignName(c) || label || fallback);
  // A set is named for both garments, as the Orders list names it, unless the customer named the design.
  const setTitle = (c, names) => (savedDesignName(c) ? titleOf(c, null, '') : names.map(n => garmentLabel(n)).join(' + '));
  const draftTitle = draft ? titleOf(cfg, draft.label, cfg.garment || 'Untitled design') : '';
  const showDraft = draft && (tab === 'all' || tab === 'draft') && hit(draftTitle, cfg.garment, cfg.category);
  const withEdited = (base, d) => [base, editedLine(d, reltime)].filter(Boolean).join(' · ');
  const shownCopies = tab === 'all' || tab === 'draft' ? copies.filter(d => hit(titleOf(d.config, d.label), d.label, d.garment, d.category)) : [];
  const shownPast = past.filter(d => hit(titleOf(d.config, d.label), d.label, d.garment, d.category));
  const showPast = tab === 'all' || tab === 'ordered';
  const shownInOrder = inOrderCards.filter(d => hit(titleOf(d.config), ...(d.members ?? [d]).flatMap(m => [m.config.garment, m.config.category, `#${m.order_id}`])));
  const shownTpl = sortDesigns(tab === 'inspo' ? tpl.filter(d => hit(d.label, d.garment, d.category)) : [], sort);
  const noMatch = q.trim() && !showDraft && !shownCopies.length && !(showPast && (shownPast.length || shownInOrder.length)) && !shownTpl.length;
  const empty = !loading && !error && total === 0;
  const nShown = (showDraft ? 1 : 0) + shownCopies.length + (showPast ? shownPast.length + shownInOrder.length : 0) + shownTpl.length;
  
  const tabEmpty = !loading && !error && total > 0 && ((tab === 'draft' && !nDraft) || (tab === 'ordered' && !nOrdered) || (tab === 'inspo' && !nInspo));

  // Both garments of a Studio set order, from what the server stored (studio_config.studioSet), for the two-garment thumbnail.
  const livePieces = (d) => { const sp = studioPieces(d.config); return sp.length === 2 ? sp.map(p => ({ role: p.role, src: getStorageUrl(p.preview), garment: p.garment, sleeve: p.config.sleeve, custom: p.config.custom, colors: p.config.colors })) : null; };
  const copyCard = (d, i) => (
            <DesignCard key={`c${d.id}`} i={i} img={null} garment={d.garment} colors={d.config?.colors}
              title={titleOf(d.config, d.label, d.garment || 'Design')} meta={withEdited(d.order_id ? `Copy of a design from order #${d.order_id}` : 'Copy', d)}
              badge="Copy" tone={DRAFT} primary={{ label: 'Edit colors', onClick: () => open(d) }} secondary={{ label: 'Order this', onClick: () => reorder(d) }}
              tertiary={canDeleteCopy(d, orders) && { label: 'Delete copy', tone: 'danger', onClick: () => setAskDelete(d) }} />
  );
  const inOrderCard = (d, i) => {
            const st = x => STATUS[x.status]?.label ?? 'Pending';
            if (!d.members) { const sp = livePieces(d); return (
              <DesignCard key={d.id} i={i} img={sp ? undefined : d.img} pieces={sp ?? undefined} garment={d.config.garment} colors={d.config.colors} what="Submitted design"
                title={sp ? setTitle(d.config, sp.map(p => p.garment)) : titleOf(d.config, null, d.config.garment)} meta={`${sp ? 'Uniform set · ' : ''}Order #${d.order_id} · ${st(d)}`}
                badge="In an order" tone={ORDERED}
                primary={{ label: 'View order', onClick: () => nav(`/orders/${d.order_id}`) }}
                secondary={{ label: sp ? 'Reorder the set' : 'Reorder', onClick: () => reorder(d) }} />
            ); }
            const [top, bot] = d.members, sts = [...new Set(d.members.map(st))];
            return (
              <DesignCard key={d.id} i={i} pieces={d.pieces} what="Submitted design"
                title={setTitle(d.config, d.members.map(m => m.config.garment))} meta={`Uniform set · orders #${top.order_id} + #${bot.order_id} · ${sts.join(' / ')}`}
                badge="In an order" tone={ORDERED}
                primary={{ label: 'View top order', ariaLabel: `View top order #${top.order_id}`, onClick: () => nav(`/orders/${top.order_id}`) }}
                secondary={{ label: 'View bottom order', ariaLabel: `View bottom order #${bot.order_id}`, onClick: () => nav(`/orders/${bot.order_id}`) }}
                tertiary={{ label: 'Reorder the set', onClick: () => reorder(top) }} />
            );
  };
  const pastCard = (d, i) => (
            <DesignCard key={`p${d.id}`} i={i} img={livePieces(d) ? undefined : d.photo_path} pieces={livePieces(d) ?? undefined} garment={d.garment} colors={d.config?.colors}
              title={titleOf(d.config, d.label, d.garment || 'Design')} meta={withEdited([d.category, sleeveText(d.sleeve)].filter(Boolean).join(' · '), d) || fmtDate(d.updated_at ?? d.created_at)}
              badge={d.locked ? 'Ordered · view only' : 'Ordered before'} tone={d.locked ? FINAL : ORDERED}
              primary={{ label: 'Reorder', onClick: () => reorder(d) }}
              secondary={{ label: busy === d.id ? 'Copying…' : 'Duplicate to edit', onClick: () => duplicate(d), disabled: !!busy }}
              tertiary={{ label: d.locked ? 'View in Studio' : 'Open in Studio', onClick: () => open(d) }} />
  );
  const gallery = sortDesigns([
    ...shownCopies.map(d => ({ ...d, node: copyCard })),
    ...(showPast ? shownInOrder.map(d => ({ ...d, node: inOrderCard })) : []),
    ...(showPast ? shownPast.map(d => ({ ...d, node: pastCard })) : []),
  ], sort);

  return (
    <div className="cx-page">
      <PageHeader title="My Designs" subtitle={total ? `${total} of your own design${total !== 1 ? 's' : ''}${nInspo ? ` · ${nInspo} inspiration` : ''}` : 'Your work in progress, saved designs and inspiration'}>
        {!empty && draft && <Button variant="primary" icon="designStudio" onClick={continueDraft}>Continue my draft</Button>}
        {!empty && <Button variant={draft ? 'secondary' : 'primary'} icon={draft ? undefined : 'designStudio'} onClick={openStudioBlank}>{draft ? 'New design' : 'Create a design'}</Button>}
      </PageHeader>

      {!loading && !error && (total > 0 || nInspo > 0) && (
        <div className="mx-tools">
          <div className="mx-tools-row">
            <input type="search" className="cx-in mx-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search designs" aria-label="Search designs" />
            <label htmlFor="md-sort" className="sr-only">Sort designs</label>
            <select id="md-sort" className="cx-in cx-sel mx-sort" value={sort} onChange={e => setSort(e.target.value)}>
              {DESIGN_SORTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
          <Chips label="Filter designs" value={tab} onChange={setTab}
            items={[{ id: 'all', label: 'All', count: total }, { id: 'draft', label: 'Drafts', count: nDraft }, { id: 'ordered', label: 'Ordered before', count: nOrdered }, ...(nInspo ? [{ id: 'inspo', label: 'Inspiration', count: nInspo }] : [])]} />
        </div>
      )}

      {loading && (
        <div className="cx-dgrid">{[1, 2, 3].map(i => <Card key={i} padding="none"><Skeleton variant="block" height={200} label="Loading designs" className="mx-sk" /><div className="mx-body"><Skeleton count={2} /></div></Card>)}</div>
      )}

      {error && <EmptyState illustration="error" headline="Couldn't load your designs" sub="Check your connection and try again." cta={{ label: 'Retry', onClick: load }} />}
      {empty && tab !== 'inspo' && (
        <Card padding="lg" className="mx-start" title="Create your first uniform design" subtitle="Designs you save appear here, ready to edit or order in bulk.">
          <Button variant="primary" size="lg" icon="designStudio" onClick={openStudioBlank}>Start a new design</Button>
          <ol className="mx-steps">
            {STEPS.map(([t, d], n) => <li key={t}><span aria-hidden="true">{n + 1}</span><strong>{t}</strong><p>{d}</p></li>)}
          </ol>
        </Card>
      )}
      {tabEmpty && <EmptyState illustration="order" headline={tab === 'draft' ? 'No drafts right now' : tab === 'inspo' ? 'No inspiration yet' : 'No past orders yet'}
        sub={tab === 'draft' ? 'Start a new design in the Design Studio.' : tab === 'inspo' ? 'Starter designs will appear here.' : 'Designs from your orders will show up here.'} cta={{ label: 'Open Design Studio', onClick: openStudioBlank }} />}

      {actErr && <p role="alert" className="mx-err">{actErr}</p>}
      <ConfirmDialog open={askDiscard} {...DISCARD_DRAFT} onCancel={() => setAskDiscard(false)} onConfirm={confirmDiscard}/>
      <ConfirmDialog open={!!askDelete} {...DELETE_COPY} busy={deleting} onCancel={() => setAskDelete(null)} onConfirm={confirmDelete}/>
      {noMatch && <EmptyState illustration="order" headline="No designs match your search" sub="Try a different garment name." />}

      {q.trim() && !loading && !error && nShown > 0 && <p className="mx-count" role="status">{nShown} {nShown === 1 ? 'design matches' : 'designs match'} your search</p>}

      {!loading && !error && (total > 0 || (tab === 'inspo' && nInspo > 0)) && !noMatch && (
        <div className="cx-dgrid">
          {tab !== 'inspo' && <button type="button" className="cx-newtile" onClick={openStudioBlank}>
            <Palette size={22} aria-hidden="true" /> <strong>Start a new design</strong><span>Opens the Design Studio</span>
          </button>}
          {showDraft && (
            <DesignCard i={0} img={draft.preview_dataurl} garment={cfg.garment} colors={cfg.colors} pieces={draftPieces(cfg, draft.preview_dataurl)}
              title={draftTitle} meta={`${cfg.category ?? 'Design'} · edited ${reltime(draft.updated_at)}`}
              badge="Draft" tone={DRAFT} primary={{ label: 'Continue editing', onClick: continueDraft }} secondary={{ label: 'Order this', onClick: orderDraft }} tertiary={{ label: 'Discard draft', tone: 'danger', onClick: () => setAskDiscard(true) }} />
          )}
          {gallery.map((d, i) => d.node(d, i + 1))}
          {shownTpl.map((d, i) => (
            <DesignCard key={`t${d.id}`} i={i} img={d.photo_path} garment={d.garment} colors={d.config?.colors}
              title={garmentLabel(d.label || d.garment) || 'Inspiration'} meta={[d.category, sleeveText(d.sleeve)].filter(Boolean).join(' · ') || 'Starter design'}
              badge="Inspiration" tone={INSPO} what="Starter design photo" primary={{ label: 'Use as starting point', onClick: () => useTemplate(d) }} />
          ))}
        </div>
      )}
    </div>
  );
}
