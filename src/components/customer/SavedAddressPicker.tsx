import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

export type SavedAddress = { shipping_id: number; label?: string; recipient_name?: string; contact_number?: string; address_line?: string; city?: string; province?: string; postal_code?: string | null; is_default?: boolean };

export const addrText = (a: SavedAddress) =>
  [a.address_line, a.city, a.province].filter(Boolean).join(', ') + (a.postal_code ? ` ${a.postal_code}` : '');

// Saved delivery addresses for the order form. It only fills the text the order already sends (delivery_address):
// the default is chosen once when the field is empty, and the customer can pick another or keep typing.
export default function SavedAddressPicker({ value, onPick }: { value: string; onPick: (text: string) => void }) {
  const [list, setList] = useState<SavedAddress[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(() => {
    setState('loading');
    axios.get('/api/customer/shipping-addresses')
      .then((r) => {
        const rows: SavedAddress[] = Array.isArray(r.data) ? r.data : (r.data?.data ?? []);
        setList(rows); setState('ready');
        const d = rows.find((a) => a.is_default);
        if (d && !value.trim()) onPick(addrText(d));
      })
      .catch(() => setState('error'));
    // value/onPick are read once on load on purpose: a later edit must never be overwritten by the default.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  if (state === 'loading') return <p className="sa-note" role="status">Loading your saved addresses…</p>;
  if (state === 'error') return (
    <p className="sa-note sa-error" role="alert">Couldn’t load your saved addresses. You can type one below.{' '}
      <button type="button" className="sa-link" onClick={load}>Try again</button></p>
  );
  if (!list.length) return (
    <p className="sa-note">No saved addresses yet. <Link className="sa-link" to="/settings?tab=shipping">Add one in Settings</Link> to reuse it on every order.</p>
  );
  return (
    <div className="sa">
      <div className="sa-grid" role="group" aria-label="Saved addresses">
        {list.map((a) => (
          <button key={a.shipping_id} type="button" className="sa-card" aria-pressed={value === addrText(a)} onClick={() => onPick(addrText(a))}>
            <span className="sa-top"><b>{a.label || 'Address'}</b>{a.is_default && <span className="sa-badge">Default</span>}</span>
            {(a.recipient_name || a.contact_number) && <span className="sa-who">{[a.recipient_name, a.contact_number].filter(Boolean).join(' · ')}</span>}
            <span className="sa-addr">{addrText(a)}</span>
          </button>
        ))}
      </div>
      <Link className="sa-link sa-manage" to="/settings?tab=shipping">Manage addresses</Link>
    </div>
  );
}
