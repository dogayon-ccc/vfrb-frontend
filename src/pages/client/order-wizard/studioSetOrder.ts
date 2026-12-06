// Design Studio order: ONE parent order for a complete set (top + bottom) or one full-length garment (dress, coverall).
// Pure logic, no React: builds the multipart body of POST /api/customer/orders, mirrors the server's size rules so the customer is told
// before submitting, and turns every failure the server can return into a clear message. The server stays the authority on garment
// names, roles and approved pairs; nothing here decides them. Uploaded-reference orders are a separate path (setOrder.ts).
import { STD_SIZES, MIN_ORDER_QTY, sizeTotal } from '../../../utils/orderQuantity';

export type Slot = 'top' | 'bottom' | 'full';
export interface StudioPiece { slot: Slot; garment: string; cfg: any; form: any; previewPng?: string | null }
export interface Built { fields: Record<string, string>; previews: Partial<Record<Slot, string>>; snapshot: string | null; reference?: File | null }
export type Failure = {
  kind: 'auth' | 'duplicate' | 'busy' | 'invalid' | 'too_large' | 'rate' | 'server' | 'network' | 'unconfirmed';
  message: string;
  orderId?: number | null;
  /** Wizard step (0 design, 1 sizes, 2 delivery) that holds the field the server rejected. */
  step?: number;
};

const SET_SLOTS: Slot[] = ['top', 'bottom'];
// The server stores no reference file on a Design Studio order (client_design_ref_file stays empty), so no screen may say it was sent.
export const REFERENCE_NOT_STORED = 'VFRB does not receive this file with a Design Studio order yet. Keep your copy and describe what matters in your order notes.';
// Server limit for the studio_set field; a design this large is refused before it is sent.
export const STUDIO_SET_MAX = 600000;

export const slotsOf = (pieces: StudioPiece[]): Slot[] => SET_SLOTS.filter(s => pieces.some(p => p.slot === s)).length === 2 ? SET_SLOTS : pieces.some(p => p.slot === 'full') && pieces.length === 1 ? ['full'] : [];

// What the order is, from the pieces the Studio handed in: a complete set, one full-length garment, or not orderable yet.
export function orderKind(pieces: StudioPiece[]): 'set' | 'full' | 'incomplete' {
  const slots = slotsOf(pieces);
  return slots.length === 2 ? 'set' : slots[0] === 'full' ? 'full' : 'incomplete';
}

export const INCOMPLETE_COPY = 'VFRB makes complete uniforms: a top with its matching bottom, or a dress or coverall on its own. Add the matching piece in the Design Studio, then come back.';

const bySlot = (pieces: StudioPiece[], s: Slot) => pieces.find(p => p.slot === s)!;

/** One size distribution per piece, only sizes with pieces in them: { top: { M: 100 }, bottom: { M: 100 } }. */
export function sizeMatrix(pieces: StudioPiece[]): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const slot of slotsOf(pieces)) {
    const f = bySlot(pieces, slot).form;
    out[slot] = Object.fromEntries(STD_SIZES.filter(s => Number(f.sizes?.[s]) > 0).map(s => [s, Number(f.sizes[s])]));
  }
  return out;
}

const pieceName = (s: Slot) => (s === 'top' ? 'Top' : s === 'bottom' ? 'Bottom' : 'Garment');

/** Messages for sizes, shaped like the server's rules (100 per piece, tops equal bottoms, standard sizes only). Empty = fine. */
export function sizeProblems(pieces: StudioPiece[]): string[] {
  const slots = slotsOf(pieces), out: string[] = [];
  for (const s of slots) {
    const f = bySlot(pieces, s).form;
    if (f.sizing_type === 'custom') out.push(`${pieceName(s)}: custom measurements cannot be sent with a Design Studio order yet. Use standard sizes; VFRB confirms final measurements with you.`);
    const n = sizeTotal(f.sizes);
    if (n < MIN_ORDER_QTY) out.push(`${pieceName(s)}: minimum ${MIN_ORDER_QTY} pieces, add ${MIN_ORDER_QTY - n} more.`);
  }
  if (slots.length === 2) {
    const t = sizeTotal(bySlot(pieces, 'top').form.sizes), b = sizeTotal(bySlot(pieces, 'bottom').form.sizes);
    if (t !== b) out.push(`A full set needs as many bottoms as tops: ${t} tops and ${b} bottoms (${Math.abs(t - b)} apart).`);
  }
  return out;
}

const stripPreview = (cfg: any) => { const { previewPng, uniformSet, ...rest } = cfg ?? {}; return rest; }; // eslint-disable-line @typescript-eslint/no-unused-vars

/** The studio_set field: each piece's garment name and its saved design, without the render or the old per-piece set link. */
export function studioSetJson(pieces: StudioPiece[]): string {
  const out: Record<string, { garment: string; studio_config: any }> = {};
  for (const slot of slotsOf(pieces)) { const p = bySlot(pieces, slot); out[slot] = { garment: p.garment, studio_config: stripPreview(p.cfg) }; }
  return JSON.stringify({ pieces: out });
}

/** Everything that blocks a submit, in the order the customer should fix it. Empty = ready. */
export function checkStudioOrder(pieces: StudioPiece[]): string[] {
  if (orderKind(pieces) === 'incomplete') return [INCOMPLETE_COPY];
  const out = sizeProblems(pieces);
  if (studioSetJson(pieces).length > STUDIO_SET_MAX) out.push('This design is too large to send. Remove or shrink large images in the Design Studio, then order again.');
  return out;
}

const filled = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)]));

/** The order's plain fields and the preview renders to attach. Delivery, PO, notes and fabric come from the shared (first) form. */
export function buildStudioOrder(pieces: StudioPiece[], colour = '', snapshot: string | null = null, reference: File | null = null): Built {
  const slots = slotsOf(pieces), first = bySlot(pieces, slots[0]), shared = first.form;
  const design = slots.map(s => { const f = bySlot(pieces, s).form; const t = [f.client_design_notes?.trim(), f.extra_notes?.trim()].filter(Boolean).join(' '); return slots.length > 1 && t ? `${pieceName(s)}: ${t}` : t; }).filter(Boolean).join('\n');
  const fields = filled({
    studio_set: studioSetJson(pieces),
    size_matrix: JSON.stringify(sizeMatrix(pieces)),
    quantity_ordered: sizeTotal(first.form.sizes),
    color: colour || first.form.color?.trim(),
    fabric_type: shared.fabric_type,
    delivery_method: shared.delivery_method,
    delivery_address: shared.delivery_method === 'pickup' ? '' : shared.delivery_address?.trim(),
    preferred_date: shared.deadline,
    po_reference: shared.po_reference?.trim(),
    client_design_notes: design,
    special_notes: shared.special_notes?.trim(),
  });
  const previews: Partial<Record<Slot, string>> = {};
  for (const s of slots) { const u = bySlot(pieces, s).previewPng; if (typeof u === 'string' && u.startsWith('data:image/png')) previews[s] = u; }
  return { fields, previews, snapshot: snapshot?.startsWith('data:image/png') ? snapshot : null, reference };
}

const dataUrlBlob = async (url: string) => (await fetch(url)).blob();

/** The multipart body: fields, piece_previews[slot] PNGs and the optional 3D snapshot. */
export async function toFormData(b: Built): Promise<FormData> {
  const fd = new FormData();
  Object.entries(b.fields).forEach(([k, v]) => fd.append(k, v));
  for (const [slot, url] of Object.entries(b.previews)) fd.append(`piece_previews[${slot}]`, await dataUrlBlob(url as string), `design-${slot}-${Date.now()}.png`);
  if (b.snapshot) fd.append('design_3d_snapshot_file', await dataUrlBlob(b.snapshot), `design-3d-${Date.now()}.png`);
  // A reference photo the customer attached in the Studio keeps riding design_ref_file; it is never a validation (no reference_validation_id).
  if (b.reference) fd.append('design_ref_file', b.reference);
  return fd;
}

const STEP_OF: Record<string, number> = { studio_set: 0, size_matrix: 1, quantity_ordered: 1, color: 1, preferred_date: 2, deadline: 2, delivery_address: 2, delivery_method: 2, po_reference: 2, fabric_type: 2 };

/** A request failure as the customer should read it. `e` is an axios-style error; nothing here reads the network. */
export function explainFailure(e: any): Failure {
  const r = e?.response;
  if (!r) return { kind: 'network', message: 'No connection, so the order was not confirmed. Check your internet and submit again. If it did go through, submitting the same design again is refused and points you to the order.' };
  const d = r.data ?? {}, errs = d.errors && typeof d.errors === 'object' ? d.errors : null;
  const field = errs ? Object.keys(errs)[0] : undefined, msg = (errs && field && errs[field]?.[0]) || d.message;
  if (r.status === 401) return { kind: 'auth', message: 'Your session ended before the order was placed. Nothing was submitted. Sign in again, then submit.' };
  if (r.status === 409) {
    const id = Number(d.order_id) || null;
    return id
      ? { kind: 'duplicate', orderId: id, message: `This design was already submitted as order #${id}. No second order was created.` }
      : { kind: 'busy', message: 'Your previous submission is still being processed. Wait a moment, then check My Orders before submitting again.' };
  }
  if (r.status === 413) return { kind: 'too_large', message: 'The design or its previews are too large to send. Remove large images in the Design Studio and try again.', step: 0 };
  if (r.status === 429) return { kind: 'rate', message: 'Too many attempts. Wait a minute and submit again.' };
  if (r.status === 422) return { kind: 'invalid', message: msg || 'The order could not be submitted. Check the details and try again.', step: field ? STEP_OF[field.split('.')[0]] ?? 0 : 0 };
  return { kind: 'server', message: 'Something went wrong on our side and the order was not confirmed. Wait a moment, then check My Orders before submitting again; submitting the same design twice is blocked.' };
}

export type Post = (fd: FormData) => Promise<{ data: any }>;
export type Result = { ok: true; order: any } | { ok: false; failure: Failure };

/** One POST for the whole set. Success only when the server answers with an order id; anything else is a failure the customer can read. */
export async function submitStudioOrder(post: Post, pieces: StudioPiece[], opts: { colour?: string; snapshot?: string | null; reference?: File | null } = {}): Promise<Result> {
  const problems = checkStudioOrder(pieces);
  if (problems.length) return { ok: false, failure: { kind: 'invalid', message: problems[0] } };
  try {
    const res = await post(await toFormData(buildStudioOrder(pieces, opts.colour, opts.snapshot ?? null, opts.reference ?? null)));
    const order = res?.data?.order;
    if (!order?.order_id) return { ok: false, failure: { kind: 'unconfirmed', message: 'The server did not confirm the order. Check My Orders before submitting again.' } };
    return { ok: true, order };
  } catch (e) { return { ok: false, failure: explainFailure(e) }; }
}

/** While a call is running a second call gets the same promise, so a double click can never send two requests. */
export function onceAtATime<A extends any[], R>(fn: (...a: A) => Promise<R>): (...a: A) => Promise<R> {
  let running: Promise<R> | null = null;
  return (...a: A) => running ?? (running = fn(...a).finally(() => { running = null; }));
}
