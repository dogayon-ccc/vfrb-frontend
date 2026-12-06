// Combobox that lists orders on open and filters as the admin types; typing a bare order id still works.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fetchResource, resourceKey } from '../../utils/adminResources';
import { cacheGet } from '../../utils/cache';
import { filterOrders } from '../../utils/orderPicker';
import { NavIcon } from '../ui/icons';

const day = (d?: string) => (d ? new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const label = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export default function OrderPicker({ value, onChange, onPick, onEnter, id }: any) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [orders, setOrders] = useState<any[] | null>(() => cacheGet(resourceKey('orders'))?.list ?? null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(orders ? 'ready' : 'loading');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);

  const load = () => {
    setState('loading');
    fetchResource('orders').then((r: any) => { setOrders(r.list); setState('ready'); }).catch(() => setState('error'));
  };
  useEffect(() => { if (!orders) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const rows = useMemo(() => filterOrders(orders ?? [], value), [orders, value]);
  const pick = (o: any) => { onPick(String(o.order_id)); setOpen(false); setActive(-1); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, rows.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter') { e.preventDefault(); if (open && rows[active]) pick(rows[active]); else onEnter(); }
  };

  return (
    <div className="op" ref={wrap}>
      <input id={id} className="adm-input op-in" role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${uid}-o${active}` : undefined} autoComplete="off" inputMode="search"
        value={value} placeholder="Search by order number or customer"
        onChange={e => { onChange(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {open && (
        <ul id={listId} role="listbox" aria-label="Orders" className="op-list">
          {state === 'loading' && <li className="op-note" role="presentation" aria-live="polite">Loading orders…</li>}
          {state === 'error' && (
            <li className="op-note" role="presentation"><span role="alert">Orders could not be loaded.</span>
              <button type="button" className="adm-btn" onClick={load}>Try again</button></li>
          )}
          {state === 'ready' && rows.length === 0 && (
            <li className="op-note" role="presentation">{value.trim() ? 'No matching order. A whole order number still loads directly.' : 'No orders yet.'}</li>
          )}
          {state === 'ready' && rows.map((o, i) => (
            <li key={o.order_id} id={`${uid}-o${i}`} role="option" aria-selected={i === active} className="op-opt"
              data-active={i === active || undefined} onMouseDown={e => e.preventDefault()} onClick={() => pick(o)}>
              <span className="op-id">#{o.order_id}</span>
              <span className="op-main"><strong>{o.customer_name || 'Customer'}</strong>
                <small>{[o.garment_type, o.quantity_ordered ? `${o.quantity_ordered} qty` : '', day(o.created_at)].filter(Boolean).join(' · ')}</small></span>
              <span className="op-st">{label(o.status)}</span>
            </li>
          ))}
        </ul>
      )}
      <NavIcon name="search" size={14} color="currentColor" style={{ position: 'absolute', right: 14, top: 14, pointerEvents: 'none', opacity: .55 }} />
    </div>
  );
}
