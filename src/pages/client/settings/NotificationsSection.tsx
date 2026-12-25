import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Card, Skeleton } from '../../../components/ui';
import { useToast } from '../../../components/customer/kit';
import { readUser } from '../../../utils/authRoute';
import LoadError from './LoadError';

const URL = '/api/customer/notification-preferences';

// The server stores one switch, email_enabled. It only controls order emails, so that is all this page promises.
export function NotificationsSection() {
  const [on, setOn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();
  const email = readUser()?.email;

  // A failed load must not show a switch: flipping it would save a guess over the real setting.
  const load = useCallback(() => {
    setLoading(true); setFailed(false);
    // The first ever GET creates the row and answers 201 without email_enabled (the database default is not echoed),
    // so read once more before showing a switch. Never guess "off" from a missing value.
    const read = () => axios.get(URL).then((r) => r.data?.email_enabled);
    return read()
      .then((v) => (typeof v === 'boolean' ? v : read()))
      .then((v) => { if (typeof v !== 'boolean') throw new Error('no email_enabled'); setOn(v); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  // The switch moves only after the server confirms, so what you see is what is saved.
  const flip = async (next: boolean) => {
    setSaving(true);
    try {
      const r = await axios.put(URL, { email_enabled: next });
      setOn(!!(r.data?.email_enabled ?? next));
      show(next ? 'Order emails are on.' : 'Order emails are off.');
    } catch (e: any) {
      show(e?.response?.data?.message || 'Couldn’t save. Your setting was not changed.', 'error');
    } finally { setSaving(false); }
  };

  if (loading) return <Card><Skeleton variant="block" height={72} label="Loading notification settings" /></Card>;
  if (failed) return <LoadError what="your notification settings" onRetry={load} />;
  return (
    <Card title="Email">
      {toast}
      <label className="ns-row">
        <span className="ns-text">
          <b>Email me about order updates</b>
          <small>VFRB emails you when your order moves to a new stage{email ? `, at ${email}` : ''}. You can still follow every order in My Orders and Messages.</small>
        </span>
        <input type="checkbox" role="switch" className="ns-switch" checked={on} disabled={saving} onChange={(e) => flip(e.target.checked)} />
      </label>
      <p className="ns-status" role="status">{saving ? 'Saving…' : on ? 'On' : 'Off'}</p>
    </Card>
  );
}
