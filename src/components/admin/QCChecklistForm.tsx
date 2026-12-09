// QC inspection card: every piece is listed (POST /api/admin/orders/{id}/qc). Used inline in Daily Output Log at the QC stage.
import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { NavIcon } from '../ui/icons';
import { Meter, RecordedBy } from './AdminUI';
import HowTo, { QC_STEPS, QC_FOOTER } from './HowTo';

export const CHECKS = [
  { key: 'stitching_ok', label: 'Stitching', icon: 'qcStitching', desc: 'Uniform, secure, no loose threads' },
  { key: 'color_ok', label: 'Color match', icon: 'qcColor', desc: 'Matches color specified in order + PO swatch' },
  { key: 'size_ok', label: 'Size / fit', icon: 'qcSize', desc: 'Measurements match spec sheet per size' },
  { key: 'label_ok', label: 'Labels', icon: 'qcLabel', desc: 'Size + brand labels correctly attached' },
  { key: 'finish_ok', label: 'Finish', icon: 'qcFinish', desc: 'No raw edges, clean pressing, no stains' },
  { key: 'button_ok', label: 'Buttons / zip', icon: 'qcFastener', desc: 'All fasteners functional', optional: true },
];
const DEVS = [['chest_dev_in', 'Chest'], ['length_dev_in', 'Length'], ['sleeve_dev_in', 'Sleeve'], ['waist_dev_in', 'Waist'], ['shoulder_dev_in', 'Shoulder']];
const DEFECT_LABEL = { stitching: 'Stitching', color: 'Color', size: 'Size', label: 'Label', finish: 'Finish', button: 'Button / zip', other: 'Other' };
const MAX_ROWS = 500;

// "1-20, 25, 30-32" -> sorted unique piece numbers, or an error message.
export function parsePieceList(text: string, max: number) {
  const out = new Set<number>();
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) return { error: `"${part}" is not a piece number or range like 1-20.`, list: [] as number[] };
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a) return { error: `"${part}" is not a valid range.`, list: [] };
    if (max && b > max) return { error: `Piece ${b} is above the ${max} pieces on this order.`, list: [] };
    for (let n = a; n <= b; n += 1) { out.add(n); if (out.size > MAX_ROWS) return { error: `Inspect at most ${MAX_ROWS} pieces per entry.`, list: [] }; }
  }
  return { error: '', list: [...out].sort((x, y) => x - y) };
}

const emptyFail = () => ({ piece_no: '', defect_code: '', notes: '', component: '', size_label: '' });
const errText = (e: any, fallback: string) => {
  const d = e.response?.data;
  if (e.response?.status === 403) return d?.message ?? 'Only QC staff or a manager can record QC. This account is not assigned to the QC station.';
  const first = d?.errors && Object.values(d.errors as Record<string, string[]>)[0]?.[0];
  return first ?? d?.message ?? fallback;
};

function CheckRow({ item, value, onChange }: any) {
  const tone = value === true ? 'pass' : value === false ? 'fail' : '';
  return (
    <div className={`qc-row ${tone}`}>
      <span className="qc-ico"><NavIcon name={item.icon} size={18} color="currentColor" /></span>
      <div className="qc-txt">
        <div style={{ fontWeight: 700, fontSize: 13 }}>
          {item.label}{item.optional && <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-faint)', marginLeft: 6 }}>optional</span>}
          {value === false && <span className="qc-alt">For alteration</span>}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{item.desc}</div>
      </div>
      <div className="qc-toggle" role="group" aria-label={`${item.label} result`}>
        <button aria-pressed={value === true} className="p" onClick={() => onChange(value === true ? null : true)}><NavIcon name="success" size={14} color="currentColor" /> Pass</button>
        <button aria-pressed={value === false} className="f" onClick={() => onChange(value === false ? null : false)}><NavIcon name="close" size={14} color="currentColor" /> Fail</button>
      </div>
    </div>
  );
}

function CompSize({ breakdown, component, size, onChange, disabled, label }: any) {
  const comps = Object.keys(breakdown);
  const sizes = component ? Object.keys(breakdown[component] ?? {}) : [];
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <label style={{ flex: '1 1 110px' }}><span className="adm-field" style={{ fontSize: 10, marginBottom: 3 }}>{label ?? 'Component'}</span>
        <select className="adm-input" disabled={disabled} value={component} onChange={(e) => onChange(e.target.value, '')} aria-label="Component">
          <option value="">None</option>{comps.map((c) => <option key={c} value={c}>{c}</option>)}
        </select></label>
      <label style={{ flex: '1 1 90px' }}><span className="adm-field" style={{ fontSize: 10, marginBottom: 3 }}>Size</span>
        <select className="adm-input" disabled={disabled || !component} value={size} onChange={(e) => onChange(component, e.target.value)} aria-label="Size">
          <option value="">{component ? 'Choose size' : 'None'}</option>{sizes.map((z) => <option key={z} value={z}>{z}</option>)}
        </select></label>
    </div>
  );
}

// onStatus gets { checklist, qc_required, complete } whenever the latest check loads; inline drops the sticky action bar.
export default function QCChecklistForm({ orderId, orderData, onComplete, onClose, onStatus, inline = false }: any) {
  const [checks, setChecks] = useState<Record<string, boolean | null>>({});
  const [devs, setDevs] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [passedText, setPassedText] = useState('');
  const [grp, setGrp] = useState({ component: '', size_label: '' });
  const [fails, setFails] = useState([emptyFail()]);
  const [info, setInfo] = useState<any>(null);       // GET /qc
  const [pieces, setPieces] = useState<any[]>([]);   // GET /qc/pieces
  const [openHist, setOpenHist] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<any>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setErr(''); setInfo(null); setPieces([]);
    if (!orderId) return undefined;
    let live = true;
    axios.get(`/api/admin/orders/${orderId}/qc`).then((r) => {
      if (!live) return;
      setInfo(r.data);
      const prog = r.data?.progress;
      onStatus?.({ checklist: r.data?.checklist ?? null, qc_required: !!r.data?.qc_required, complete: prog ? Number(prog.remaining) === 0 : undefined });
    }).catch(() => live && onStatus?.({ error: true }));
    axios.get(`/api/admin/orders/${orderId}/qc/pieces`).then((r) => live && setPieces(r.data?.pieces ?? [])).catch(() => {});
    return () => { live = false; };
  }, [orderId, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const breakdown: Record<string, Record<string, number>> = info?.breakdown ?? {};
  const hasBreakdown = Object.keys(breakdown).length > 0;
  const progress = info?.progress;
  const required = Number(progress?.required ?? orderData?.quantity_ordered ?? 0);
  const toRedo: number[] = info?.pieces_to_redo ?? [];
  const defectCodes: string[] = info?.defect_codes ?? Object.keys(DEFECT_LABEL);
  const tolerance = Number(info?.tolerance_in ?? 1);
  const byNo = useMemo(() => new Map(pieces.map((p) => [p.piece_no, p])), [pieces]);
  const lockedPass = (n: number) => byNo.get(n)?.current_result === 'pass';

  const parsed = useMemo(() => parsePieceList(passedText, required), [passedText, required]);
  const failRows = fails.filter((f) => f.piece_no !== '' || f.defect_code || f.notes);
  const failNos = failRows.map((f) => Number(f.piece_no));

  const attrsFor = (n: number, comp: string, size: string) => {
    const known = byNo.get(n);
    if (known?.component) return { component: known.component, size_label: known.size_label };
    return comp && size ? { component: comp, size_label: size } : {};
  };
  // A failed row without its own tag takes the passed pieces' tag, so one choice can cover the entry.
  const failAttrs = (f: { piece_no: string; component: string; size_label: string }) => attrsFor(Number(f.piece_no), f.component || grp.component, f.component ? f.size_label : grp.size_label);

  const problems: string[] = [];
  if (parsed.error) problems.push(parsed.error);
  const passed = parsed.list;
  passed.filter(lockedPass).forEach((n) => problems.push(`Piece ${n} already passed and is final.`));
  failRows.forEach((f) => {
    const n = Number(f.piece_no);
    if (!Number.isInteger(n) || n < 1 || (required && n > required)) problems.push(`Failed piece "${f.piece_no}" needs a number from 1 to ${required || '…'}.`);
    else if (lockedPass(n)) problems.push(`Piece ${n} already passed and is final.`);
    if (!f.defect_code) problems.push(`Choose a defect for failed piece ${f.piece_no || '?'}.`);
    if (f.component && !f.size_label) problems.push(`Failed piece ${f.piece_no || '?'}: choose a size for ${f.component}.`);
  });
  if (new Set(failNos).size !== failNos.length) problems.push('A piece is listed twice as failed.');
  if (failNos.some((n) => passed.includes(n))) problems.push('A piece cannot be both passed and failed in one entry.');
  if ((grp.component && !grp.size_label) || (!grp.component && grp.size_label)) problems.push('Choose both component and size for the passed pieces, or neither.');

  // The server wants the whole entry tagged or none of it, so a half-tagged entry is stopped here.
  const tagged = [...passed.map((n) => attrsFor(n, grp.component, grp.size_label)), ...failRows.map(failAttrs)].map((a) => !!(a as any).component);
  if (hasBreakdown && tagged.some(Boolean) && !tagged.every(Boolean)) problems.push('Component and size must be set on every piece in this entry, or on none. Set the passed pieces\' choice above and each failed piece\'s own.');

  const rows = passed.length + failRows.length;
  const requiredChecks = CHECKS.filter((c) => !c.optional);
  const allAnswered = requiredChecks.every((c) => checks[c.key] === true || checks[c.key] === false);
  const anyFailedCheck = CHECKS.some((c) => checks[c.key] === false);
  const overTol = DEVS.filter(([k]) => devs[k] !== undefined && devs[k] !== '' && Math.abs(Number(devs[k])) > tolerance).map(([, l]) => l);
  const needsFailedPiece = (anyFailedCheck || overTol.length > 0) && failRows.length === 0;
  if (needsFailedPiece) problems.push('A failed check or a measurement over tolerance needs at least one failed piece.');
  const canSubmit = allAnswered && rows > 0 && rows <= MAX_ROWS && problems.length === 0 && !saving;

  const setPiece = (n: number, result: 'pass' | 'fail' | 'clear') => {
    const cur = parsePieceList(passedText, 0).list.filter((x) => x !== n);
    if (result === 'pass') cur.push(n);
    setPassedText(cur.sort((a, b) => a - b).join(', '));
    setFails((fs) => {
      const rest = fs.filter((f) => Number(f.piece_no) !== n);
      const known = byNo.get(n);
      const row = { ...emptyFail(), piece_no: String(n), component: known?.component ?? '', size_label: known?.size_label ?? '' };
      const next = result === 'fail' ? [...rest.filter((f) => f.piece_no !== ''), row] : rest;
      return next.length ? next : [emptyFail()];
    });
  };
  const redoState = (n: number) => (failNos.includes(n) ? 'fail' : passed.includes(n) ? 'pass' : '');
  const patchFail = (i: number, patch: object) => setFails((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  const submit = async () => {
    setSaving(true); setErr(''); setDone(null);
    try {
      const body: any = {
        ...checks,
        notes: notes.trim() || null,
        pieces: [
          ...passed.map((n) => ({ piece_no: n, result: 'pass', ...attrsFor(n, grp.component, grp.size_label) })),
          ...failRows.map((f) => {
            return { piece_no: Number(f.piece_no), result: 'fail', defect_code: f.defect_code, notes: f.notes.trim() || null, ...failAttrs(f) };
          }),
        ],
      };
      DEVS.forEach(([k]) => { if (devs[k] !== undefined && devs[k] !== '') body[k] = Number(devs[k]); });
      const res = await axios.post(`/api/admin/orders/${orderId}/qc`, body);
      setDone(res.data);
      setChecks({}); setDevs({}); setNotes(''); setPassedText(''); setFails([emptyFail()]); setGrp({ component: '', size_label: '' });
      onComplete?.(res.data);
      setReload((n) => n + 1);
    } catch (e) { setErr(errText(e, 'Failed to submit QC result.')); }
    finally { setSaving(false); }
  };

  const existing = info?.checklist;
  const pct = progress && required ? Math.round((Number(progress.passed) / required) * 100) : 0;
  const complete = progress && Number(progress.remaining) === 0;

  return (
    <div className="qc-form">
      <div className="qc-head">
        <div>
          <div className="adm-field" style={{ color: 'var(--teal)', marginBottom: 2 }}>QC inspection card</div>
          <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>{orderData?.garment_type ?? 'Garment'} — Order #{orderId}</h3>
          {orderData && <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginTop: 2 }}>{orderData.quantity_ordered ?? 0} pcs · {orderData.color ?? '—'}{orderData.customer_name ? ` · ${orderData.customer_name}` : ''}</div>}
        </div>
        <span className="adm-chip">Every piece</span>
      </div>

      <HowTo id="qc" title="How QC inspection works" steps={QC_STEPS} footer={QC_FOOTER} />

      {progress && (
        <div className={`adm-callout ${complete ? 'ok' : 'info'}`} style={{ marginBottom: 0, display: 'block' }} role="status" aria-live="polite">
          <div className="adm-mrow"><b style={{ margin: 0 }}>{progress.passed}/{required} pieces passed</b><b style={{ margin: 0 }}>{pct}%</b></div>
          <div style={{ margin: '8px 0' }}><Meter pct={pct} tone={complete ? 'ok' : undefined} label="Pieces passed" /></div>
          <div>{complete ? 'Every piece passed. The order moves to Pressing.' : `${progress.remaining} piece${Number(progress.remaining) === 1 ? '' : 's'} still need to pass${Number(progress.failed_total) ? ` · ${progress.failed_total} failed inspection${Number(progress.failed_total) === 1 ? '' : 's'} so far` : ''}.`}</div>
          {Number(progress.aggregate_passed) > 0 && <div style={{ opacity: 0.85, marginTop: 4 }}>{progress.aggregate_passed} counted from older batch records (no piece numbers); {progress.tracked_passed} tracked piece by piece.</div>}
        </div>
      )}

      {done && (
        <div className={`adm-callout ${done.advanced ? 'ok' : done.passed ? 'info' : 'danger'}`} role="status" style={{ marginBottom: 0 }}>
          <NavIcon name={done.advanced ? 'success' : 'warning'} size={16} color="currentColor" />
          <div><b>{done.advanced ? `Saved. Order moved to ${done.new_stage === 'pressing' ? 'Pressing' : done.new_stage}.` : 'Saved. QC is not complete yet.'}</b>
            {done.message}
            {!done.advanced && (done.pieces_to_redo?.length ?? 0) > 0 && <div>Redo and inspect again: pieces {done.pieces_to_redo.join(', ')}.</div>}
            {(done.over_tolerance?.length ?? 0) > 0 && <div>Over tolerance: {done.over_tolerance.join(', ')}.</div>}</div>
        </div>
      )}

      {existing && !done && (
        <div className={`adm-callout ${existing.passed ? 'ok' : 'danger'}`} style={{ marginBottom: 0 }}>
          <NavIcon name={existing.passed ? 'success' : 'warning'} size={16} color="currentColor" />
          <div><b>Latest entry: {existing.passed ? 'no failed pieces' : 'had failed pieces'}{existing.tracking === 'aggregate' ? ' · older batch record' : ''}</b>
            <RecordedBy name={existing.checked_by_name} at={existing.checked_at} label="Recorded by" />
            {existing.tracking === 'aggregate' && <div>Recorded before piece-by-piece QC, so it has no piece numbers.</div>}</div>
        </div>
      )}

      {toRedo.length > 0 && (
        <section>
          <div className="adm-field">Rework queue · inspect again after alteration</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {toRedo.map((n) => {
              const st = redoState(n);
              return (
                <div key={n} className={`qc-row ${st}`}>
                  <div className="qc-txt"><b style={{ fontSize: 13 }}>Piece {n}</b>
                    {byNo.get(n)?.component && <span style={{ fontSize: 11, color: 'var(--text-subtle)', marginLeft: 8 }}>{byNo.get(n).component} · {byNo.get(n).size_label}</span>}</div>
                  <div className="qc-toggle" role="group" aria-label={`Piece ${n} result`}>
                    <button className="p" aria-pressed={st === 'pass'} onClick={() => setPiece(n, st === 'pass' ? 'clear' : 'pass')}><NavIcon name="success" size={14} color="currentColor" /> Pass</button>
                    <button className="f" aria-pressed={st === 'fail'} onClick={() => setPiece(n, st === 'fail' ? 'clear' : 'fail')}><NavIcon name="close" size={14} color="currentColor" /> Fail</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="adm-field">Batch checks</div>
        <div className="qc-list">{CHECKS.map((it) => <CheckRow key={it.key} item={it} value={checks[it.key] ?? null} onChange={(v: boolean | null) => setChecks((c) => ({ ...c, [it.key]: v }))} />)}</div>
      </section>

      <section>
        <div className="adm-field">Pieces that passed</div>
        <input className="adm-input" inputMode="numeric" value={passedText} onChange={(e) => setPassedText(e.target.value)} aria-label="Passed piece numbers"
          placeholder="Piece numbers, e.g. 1-20, 25, 30-32" aria-invalid={!!parsed.error} />
        <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginTop: 4 }}>{passed.length} piece{passed.length === 1 ? '' : 's'} listed. A piece that passed is final, so list it only once.</div>
        {hasBreakdown && (
          <div style={{ marginTop: 10 }}>
            <CompSize breakdown={breakdown} component={grp.component} size={grp.size_label} label="Component (optional; every piece in an entry is tagged or none)"
              onChange={(component: string, size_label: string) => setGrp({ component, size_label })} />
          </div>
        )}
      </section>

      <section>
        <div className="adm-field">Pieces that failed</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {fails.map((f, i) => {
            const n = Number(f.piece_no);
            const known = byNo.get(n);
            return (
              <div key={i} style={{ display: 'grid', gap: 8, padding: 12, border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label style={{ flex: '0 1 100px' }}><span className="adm-field" style={{ fontSize: 10, marginBottom: 3 }}>Piece no.</span>
                    <input className="adm-input" type="number" inputMode="numeric" min={1} max={required || undefined} value={f.piece_no} onChange={(e) => patchFail(i, { piece_no: e.target.value })} /></label>
                  <label style={{ flex: '1 1 140px' }}><span className="adm-field" style={{ fontSize: 10, marginBottom: 3 }}>Defect</span>
                    <select className="adm-input" value={f.defect_code} onChange={(e) => patchFail(i, { defect_code: e.target.value })}>
                      <option value="">Choose defect</option>{defectCodes.map((c) => <option key={c} value={c}>{DEFECT_LABEL[c] ?? c}</option>)}
                    </select></label>
                  <label style={{ flex: '2 1 160px' }}><span className="adm-field" style={{ fontSize: 10, marginBottom: 3 }}>Note{f.defect_code === 'other' ? ' (say what it is)' : ''}</span>
                    <input className="adm-input" maxLength={255} value={f.notes} onChange={(e) => patchFail(i, { notes: e.target.value })} placeholder="e.g. loose hem" /></label>
                </div>
                {hasBreakdown && <CompSize breakdown={breakdown} disabled={!!known?.component} component={known?.component ?? f.component} size={known?.size_label ?? f.size_label}
                  onChange={(component: string, size_label: string) => patchFail(i, { component, size_label })} />}
                <div><button type="button" className="adm-btn" onClick={() => setFails((fs) => (fs.length > 1 ? fs.filter((_, j) => j !== i) : [emptyFail()]))}>Remove row</button></div>
              </div>
            );
          })}
        </div>
        <button type="button" className="adm-btn" style={{ marginTop: 8 }} onClick={() => setFails((fs) => [...fs, emptyFail()])}><NavIcon name="add" size={14} color="currentColor" /> Add failed piece</button>
      </section>

      <section>
        <div className="adm-field">Measurement deviation (inches) <span style={{ textTransform: 'none', fontWeight: 400, letterSpacing: 0 }}>— optional; + is over spec, − is under; tolerance ±{tolerance}</span></div>
        <div className="qc-measures">
          {DEVS.map(([k, label]) => (
            <label key={k}><span className="adm-field" style={{ fontSize: 9, marginBottom: 3 }}>{label}</span>
              <input className="adm-input" type="number" inputMode="decimal" step={0.25} placeholder="0" value={devs[k] ?? ''}
                onChange={(e) => setDevs((m) => ({ ...m, [k]: e.target.value }))} style={{ textAlign: 'center', padding: '0 6px' }} aria-invalid={devs[k] !== undefined && devs[k] !== '' && Math.abs(Number(devs[k])) > tolerance} />
            </label>
          ))}
        </div>
        {overTol.length > 0 && <div className="adm-callout warn" style={{ marginTop: 8, marginBottom: 0 }}><NavIcon name="warning" size={16} color="currentColor" /><div>Over tolerance: {overTol.join(', ')}. The size check fails for this batch.</div></div>}
      </section>

      <section>
        <label className="adm-field" htmlFor="qc-notes">QC notes</label>
        <textarea id="qc-notes" className="adm-input" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observations, alteration instructions…" />
      </section>

      {pieces.length > 0 && (
        <section>
          <button type="button" className="adm-btn" aria-expanded={openHist} onClick={() => setOpenHist((v) => !v)}>{openHist ? 'Hide' : 'Show'} piece history ({pieces.length})</button>
          {openHist && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflow: 'auto' }}>
              <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>Read-only record. A re-test adds a new line; the newest line is current.</div>
              {pieces.map((p) => (
                <div key={p.piece_no} className={`qc-row ${p.current_result === 'pass' ? 'pass' : 'fail'}`} style={{ alignItems: 'flex-start' }}>
                  <div className="qc-txt">
                    <b style={{ fontSize: 13 }}>Piece {p.piece_no}</b>{p.component && <span style={{ fontSize: 11, marginLeft: 8 }}>{p.component} · {p.size_label}</span>}
                    {[...p.inspections].reverse().map((x: any, k: number) => (
                      <div key={x.check_id ?? k} style={{ fontSize: 12, marginTop: 2, opacity: k === 0 ? 1 : 0.7 }}>
                        {x.result === 'pass' ? 'Passed' : `Failed${x.defect_code ? ` · ${DEFECT_LABEL[x.defect_code] ?? x.defect_code}` : ''}${x.notes ? ` · ${x.notes}` : ''}`}
                        {' · '}{x.inspected_by_name ?? 'Staff'} · {x.inspected_at}{k === 0 ? ' (current)' : ''}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {problems.length > 0 && rows > 0 && (
        <div className="adm-callout warn" role="status" style={{ marginBottom: 0 }}><NavIcon name="warning" size={16} color="currentColor" /><div>{problems.map((t) => <div key={t}>{t}</div>)}</div></div>
      )}
      {err && <div className="adm-callout danger" role="alert" style={{ marginBottom: 0 }}><NavIcon name="warning" size={16} color="currentColor" /><div>{err}</div></div>}

      <div className={`adm-actionbar${inline ? '' : ' sticky'} qc-submit`}>
        {onClose && <button className="adm-btn" onClick={onClose}>Cancel</button>}
        <button className={`adm-btn primary${failRows.length > 0 ? ' danger-solid' : ''}`} disabled={!canSubmit} onClick={submit}>
          {saving ? 'Saving…' : !allAnswered ? 'Answer all required checks' : rows === 0 ? 'List the pieces you inspected' : `Save ${rows} piece${rows === 1 ? '' : 's'}${failRows.length ? ` (${failRows.length} for rework)` : ''}`}
        </button>
      </div>
    </div>
  );
}
