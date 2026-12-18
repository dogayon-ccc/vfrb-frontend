import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Card, Button, Field, Badge, NavIcon, Skeleton } from '../../../components/ui';
import { useToast, fmtDate } from '../../../components/customer/kit';
import { phPhoneError, compactPhone } from '../../../utils/phPhone';
import LoadError from './LoadError';
import ProfilePhotoField from '../../../components/ProfilePhotoField';
import { readUser } from '../../../utils/authRoute';
import { PASSWORD_RULE_TEXT, passwordOk, passwordLevel, levelLabel } from '../../../utils/passwordRules';


export function ProfileSection() {
  const [form, setForm] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const [photo, setPhoto] = useState(() => readUser()?.avatar ?? null);

  // A failed load must not leave a blank, saveable form: saving it would overwrite the stored profile with empty fields.
  const load = useCallback(() => {
    setLoading(true); setFailed(false);
    axios.get('/api/customer/profile')
      .then(r => { const u = r.data?.user ?? r.data ?? {}; setForm(u); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const phoneErr = phPhoneError(form.contact_number);

  const save = async () => {
    if (failed) return;
    if (phoneErr) { show(phoneErr, 'error'); return; }
    setSaving(true);
    try {
      const phone = compactPhone(form.contact_number) || null;
      await axios.put('/api/customer/profile', {
        name: form.name, contact_number: phone, address: form.address,
        organization_name: form.organization_name, client_type: form.client_type,
      });
      const u = JSON.parse(localStorage.getItem('vfrb_user') || '{}');
      localStorage.setItem('vfrb_user', JSON.stringify({ ...u, name: form.name }));
      show('Profile updated.');
    } catch (e) {
      show(e.response?.data?.message ?? 'Failed to update profile.', 'error');
    } finally { setSaving(false); }
  };

  if (failed) return <div className="st-stack"><LoadError what="your profile" onRetry={load}/></div>;

  return (
    <div className="st-stack">
      <Card>
        {loading ? (
          <Skeleton variant="block" count={4} height={44} gap={14} label="Loading profile" />
        ) : (
          <div className="st-stack">
            <ProfilePhotoField avatar={photo} name={(form as any).name} onChange={setPhoto} />
            <div style={{ borderTop: '1px solid var(--border)' }} />
            <div className="st-2col">
              <Field label="Full name" value={form.name ?? ''} onChange={e => set('name', e.target.value)} placeholder="Your full name" />
              <Field label="Email address" value={form.email ?? ''} disabled />
              <Field label="Mobile number" value={form.contact_number ?? ''} onChange={e => set('contact_number', e.target.value)} placeholder="09XXXXXXXXX" inputMode="tel" autoComplete="tel"
                error={phoneErr || undefined} aria-invalid={!!phoneErr} />
              <Field label="Organization or school name" value={form.organization_name ?? ''} onChange={e => set('organization_name', e.target.value)} placeholder="e.g. Southville International School" />
            </div>
            <Field label="Address" value={form.address ?? ''} onChange={e => set('address', e.target.value)} placeholder="City, Province" />
            <Button variant="primary" className="st-save" icon="save" loading={saving} onClick={save}>{saving ? 'Saving…' : 'Save changes'}</Button>
          </div>
        )}
      </Card>

      <Card tone="subtle" padding="sm">
        <div className="st-meta">
          <span>Member since <b>{fmtDate(form.created_at, { year: 'numeric', month: 'long', day: 'numeric' })}</b></span>
          {form.email_verified_at
            ? <Badge tone="success" icon="success">Email verified</Badge>
            : <Badge tone="warning" icon="warning">Email not verified</Badge>}
        </div>
      </Card>
      {toast}
    </div>
  );
}

function PwField({ label, value, onChange, placeholder, auto }: any) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <Field label={label} type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={auto} style={{ paddingRight: 48 }} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
        className="st-eye"><NavIcon name={show ? 'hide' : 'show'} size={16} /></button>
    </div>
  );
}

const BLANK = { current_password: '', password: '', password_confirmation: '' };

export function PasswordSection() {
  const [pw, setPw] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();
  const on = (k) => (e) => setPw(f => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (pw.password !== pw.password_confirmation) return show('Passwords do not match.', 'error');
    if (!passwordOk(pw.password)) return show(PASSWORD_RULE_TEXT, 'error');
    setSaving(true);
    try {
      await axios.put('/api/customer/profile/password', pw);
      setPw(BLANK); show('Password changed.');
    } catch (e) {
      show(e.response?.data?.message ?? 'Failed to change password.', 'error');
    } finally { setSaving(false); }
  };

  const level = passwordLevel(pw.password);
  return (
    <div className="st-stack">
      <Card title="Change password">
        <div className="st-stack">
          <PwField label="Current password" value={pw.current_password} onChange={on('current_password')} placeholder="Enter current password" auto="current-password" />
          <PwField label="New password" value={pw.password} onChange={on('password')} placeholder="8+ chars, Aa, number, symbol" auto="new-password" />
          <PwField label="Confirm new password" value={pw.password_confirmation} onChange={on('password_confirmation')} placeholder="Repeat new password" auto="new-password" />
          {pw.password && (
            <div className="st-meter" aria-live="polite">
              {[1, 2, 3, 4].map(i => <i key={i} data-on={i <= level} data-l={level} />)}
              <span>{levelLabel(level)}</span>
            </div>
          )}
          <Button variant="primary" className="st-save" icon="lock" loading={saving} onClick={save}>{saving ? 'Changing…' : 'Change password'}</Button>
        </div>
      </Card>
      <Card tone="subtle" padding="sm">
        <p className="st-privt" style={{ margin: 0 }}>Can't remember your current password? <Link to="/forgot-password" state={{ from: '/settings?tab=password' }} style={{ color: 'var(--teal)', fontWeight: 700 }}>Reset it by email</Link>.</p>
      </Card>
      <Card title="Google sign-in">
        <p className="st-privt" style={{ margin: 0 }}>Use Sign in with Google on the login page with this account's email.</p>
      </Card>
      <Card title="Close account">
        <p className="st-privt" style={{ margin: '0 0 12px' }}>To close your account or remove your data, message the VFRB team.</p>
        <Link to="/messages" className="cx-btn cx-btn-s" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>Message VFRB</Link>
      </Card>
      <Card tone="subtle" padding="sm">
        <p className="st-priv"><NavIcon name="lock" size={13} /> Data privacy (RA 10173)</p>
        <p className="st-privt">Your information is used only to process your orders and communicate with VFRB Enterprise. Passwords are encrypted, and your data is never shared with third parties.</p>
      </Card>
      {toast}
    </div>
  );
}
