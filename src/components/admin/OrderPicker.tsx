import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fetchAllPages } from '../../utils/fetchAllPages';

const LABEL: Record<string, string> = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', for_delivery: 'For delivery', in_production: 'In production' };
const stateOf = (s: string) => LABEL[s] ?? (s ? s[0].toUpperCase() + s.slice(1) : '');
export const matchOrder = (o: any, q: string) => !q || [o.order_id, o.customer_name, o.po_reference, o.garment_type, o.color].some((v) => String(v ?? '').toLowerCase().includes(q));

type Props = { value: string; onChange: (v: string) => void; onPick: (id: string) => void; onEnter: () => void; inputId?: string };

export default function OrderPicker({ value, onChange, onPick, onEnter, inputId }: Props) {
  const [orders, setOrders] = useState<any[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const list = useId();

  useEffect(() => {
    let off = false;
    fetchAllPages('/api/admin/orders').then((rows) => { if (!off) setOrders(rows.filter((o) => o.status !== 'cancelled').sort((a, b) => b.order_id - a.order_id)); })
      .catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, []);

  useEffect(() => {
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const q = value.trim().toLowerCase();
  const shown = useMemo(() => orders.filter((o) => matchOrder(o, q)).slice(0, 8), [orders, q]);
  const pick = (o: any) => { setOpen(false); setActive(-1); onChange(String(o.order_id)); onPick(String(o.order_id)); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(shown.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter') { e.preventDefault(); if (open && shown[active]) pick(shown[active]); else onEnter(); }
  };

  return (
    <div className="adm-pick" ref={box}>
      <input id={inputId} className="adm-input" role="combobox" aria-expanded={open} aria-controls={list} aria-autocomplete="list" autoComplete="off"
        aria-activedescendant={active >= 0 ? `${list}-${active}` : undefined} value={value} placeholder="Search order, customer or PO"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKey} style={{ width: '100%' }} />
      {open && (
        <ul id={list} role="listbox" className="adm-pick-list" aria-label="Matching orders">
          {shown.map((o, i) => (
            <li key={o.order_id} id={`${list}-${i}`} role="option" aria-selected={i === active} className="adm-pick-opt"
              onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setActive(i)}>
              <span className="adm-pick-main"><b>#{o.order_id} {o.customer_name}</b><span>{[o.po_reference, o.garment_type, o.color].filter(Boolean).join(', ') || 'No details'}</span></span>
              <span className="adm-pick-state">{stateOf(o.status)}</span>
            </li>
          ))}
          {shown.length === 0 && <li className="adm-pick-empty" role="presentation">{failed ? 'Orders could not be loaded. Type the order number and press Load Order.' : orders.length ? 'No order matches. Check the number, customer or PO.' : 'Loading orders…'}</li>}
        </ul>
      )}
    </div>
  );
}
