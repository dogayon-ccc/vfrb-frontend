// "10.0000" -> "10", "1500.5" -> "1,500.5"
export function fmtQty(v: unknown): string {
  const n = Number(v);
  return v !== null && v !== '' && Number.isFinite(n) ? n.toLocaleString('en-PH', { maximumFractionDigits: 2 }) : String(v ?? '');
}

// "2026-11-16" -> "Nov 16, 2026"; empty or invalid -> the fallback
export function fmtDay(v: unknown, fallback = '—'): string {
  const d = v ? new Date(String(v)) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : fallback;
}

// "net_30" -> "Net 30", "cash" -> "Cash"; already-readable text passes through
export function fmtTerms(v: unknown): string {
  const t = String(v ?? '').trim();
  if (!t) return '';
  if (/[A-Z ]/.test(t)) return t;
  return t.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
