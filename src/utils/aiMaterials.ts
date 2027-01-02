// Customer AI Materials API (docs/AI_MATERIALS_API.md in vfrb-capstone). Parsing and error mapping only: no UI, no state.
// Recommendation only. The API never carries quantity, yardage, price, cost or stock, so nothing here reads or invents them.
import axios from 'axios';

export type Source = 'ai' | 'cache' | 'catalog_default';
// 'none' = no list yet · 'awaiting' = list waits for the customer (API status "ready"/"pending") · answered by the customer.
// 'generating' = the server is rebuilding the list; the stored rows are the previous list and cannot be answered meanwhile.
export type Decision = 'none' | 'awaiting' | 'accepted' | 'rejected' | 'generating';
export type ColourMatch = 'exact' | 'near' | 'other' | null;
export type DecisionAction = 'accept' | 'reject';

export interface MaterialLine {
  key: string;
  recId: number | null;
  materialId: number | null;
  name: string;
  category: string;
  unit: string;
  reason: string;
  description: string;
  materialCode: string | null;
  imageUrl: string | null;
  colourMatch: ColourMatch;
  specFit: unknown;
}

export interface Snapshot {
  lines: MaterialLine[];
  summary: string;
  source: Source | null;
  decision: Decision;
}

export const EMPTY_SNAPSHOT: Snapshot = { lines: [], summary: '', source: null, decision: 'none' };

export type ErrorKind =
  | 'network' | 'timeout' | 'unauthorized' | 'forbidden' | 'not_found' | 'locked' | 'busy'
  | 'conflict' | 'invalid' | 'rate_limited' | 'server' | 'contract';

export class AiError extends Error {
  kind: ErrorKind;
  status: number | null;
  currentDecision: Decision | null;
  constructor(kind: ErrorKind, message: string, status: number | null = null, currentDecision: Decision | null = null) {
    super(message);
    this.name = 'AiError';
    this.kind = kind;
    this.status = status;
    this.currentDecision = currentDecision;
  }
}

const SOURCES: Source[] = ['ai', 'cache', 'catalog_default'];
const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const colour = (v: unknown): ColourMatch => (v === 'exact' || v === 'near' || v === 'other' ? v : null);
const source = (v: unknown): Source | null => (SOURCES.includes(v as Source) ? (v as Source) : null);

// The status can also be generating / failed / not_requested while earlier rows still exist. The server still enforces every answer.
export function decisionFromStatus(status: unknown): Decision | null {
  if (status === 'generating') return 'generating';
  if (status === 'ready' || status === 'pending' || status === 'failed' || status === 'not_requested') return 'awaiting';
  if (status === 'accepted') return 'accepted';
  if (status === 'rejected') return 'rejected';
  return null;
}

// keyName is the object key from materials_json (the backend writes the material name there), or null for array items and
// generation results. An array position is never a name.
function toLine(raw: Record<string, any>, keyName: string | null, index: number): MaterialLine {
  const category = str(raw.category) || 'Other';
  const name = str(raw.material_name) || str(raw.name) || (keyName ?? '').trim() || `${category} material (name not recorded)`;
  const recId = num(raw.rec_id);
  return {
    key: `${recId ?? 'row'}-${index}-${name}`,
    recId,
    materialId: num(raw.material_id) ?? num(raw.id),
    name,
    category,
    unit: str(raw.unit),
    reason: str(raw.ai_note) || str(raw.note),
    description: str(raw.description),
    materialCode: str(raw.material_code) || null,
    imageUrl: str(raw.image_url) || null,
    colourMatch: colour(raw.colour_match),
    specFit: raw.spec_fit ?? null,
  };
}

const contract = (what: string) => new AiError('contract', `The server sent an answer we could not read (${what}). Please try again.`);

// POST /ai/recommend-materials → { recommendation, source, materials[] }. A new list always starts awaiting the customer.
export function parseRecommend(data: unknown): Snapshot {
  if (!isObj(data) || !Array.isArray(data.materials)) throw contract('materials');
  const lines = data.materials.filter(isObj).map((m, i) => toLine(m, null, i));
  if (data.materials.length > 0 && lines.length === 0) throw contract('materials');
  const status = data.materials.find((m) => isObj(m) && m.status)?.status;
  return {
    lines,
    summary: str(data.recommendation),
    source: source(data.source),
    decision: lines.length === 0 ? 'none' : decisionFromStatus(status) ?? 'awaiting',
  };
}

// GET /orders/{id}/ai-recommendation → { recommendation: null } or the stored list keyed by material name.
export function parseShow(data: unknown): Snapshot {
  if (!isObj(data) || !('recommendation' in data)) throw contract('recommendation');
  const rec = data.recommendation;
  if (rec === null) return EMPTY_SNAPSHOT;
  if (!isObj(rec)) throw contract('recommendation');
  const decision = decisionFromStatus(rec.status);
  if (!decision) throw contract('status');
  let json: unknown = rec.materials_json;
  if (typeof json === 'string') { try { json = JSON.parse(json); } catch { throw contract('materials_json'); } }
  if (json != null && typeof json !== 'object') throw contract('materials_json');
  // PHP encodes an array with sequential numeric keys as a JSON list, so both shapes are valid.
  const entries: Array<[string | null, unknown]> = Array.isArray(json) ? json.map((v) => [null, v]) : Object.entries((json as object) ?? {});
  const lines = entries.filter(([, v]) => isObj(v)).map(([k, v], i) => toLine(v as Record<string, any>, k, i));
  if (entries.length > 0 && lines.length === 0) throw contract('materials_json');
  return { lines, summary: '', source: source(rec.source), decision: lines.length ? decision : 'none' };
}

const TEXT: Record<ErrorKind, string> = {
  network: 'We could not reach VFRB. Check your connection and try again.',
  timeout: 'This is taking longer than expected. Nothing was changed. Please try again.',
  unauthorized: 'Your session has ended. Please sign in again.',
  forbidden: 'This page is for customer accounts only.',
  not_found: 'We could not find that order on your account.',
  locked: 'These materials are locked because VFRB has already started work on this order.',
  busy: 'A suggestion list is already being prepared for this order. Wait a moment, then check again.',
  conflict: 'You already gave a different answer for this list.',
  invalid: 'This request could not be processed.',
  rate_limited: 'Too many requests. Wait a minute, then try again.',
  server: 'Something went wrong on our side. Please try again.',
  contract: 'The server sent an answer we could not read. Please try again.',
};

// Maps any axios failure to one AiError. Server text is used only for 422 field problems; everything else is our own wording.
export function toAiError(err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (!axios.isAxiosError(err)) return new AiError('server', TEXT.server);
  const res = err.response;
  if (!res) {
    const timedOut = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
    return new AiError(timedOut ? 'timeout' : 'network', TEXT[timedOut ? 'timeout' : 'network']);
  }
  const body = isObj(res.data) ? res.data : {};
  const message = str(body.message);
  switch (res.status) {
    case 401: return new AiError('unauthorized', TEXT.unauthorized, 401);
    case 403: return new AiError('forbidden', TEXT.forbidden, 403);
    case 404: return new AiError('not_found', TEXT.not_found, 404);
    case 409: {
      if (body.already_accepted === true) return new AiError('conflict', 'You already accepted these materials, so they cannot be declined.', 409, 'accepted');
      if (body.already_rejected === true) return new AiError('conflict', 'You already declined these materials, so they cannot be accepted.', 409, 'rejected');
      if (/locked/i.test(message)) return new AiError('locked', TEXT.locked, 409);
      return new AiError('busy', TEXT.busy, 409);
    }
    case 422: {
      const fieldMsg = isObj(body.errors) ? Object.values(body.errors).flat().map(str).find(Boolean) : '';
      return new AiError('invalid', fieldMsg || message || TEXT.invalid, 422);
    }
    case 429: return new AiError('rate_limited', TEXT.rate_limited, 429);
    default: return new AiError('server', res.status >= 500 ? TEXT.server : TEXT.invalid, res.status);
  }
}

const SLOW = 60_000; // the model can take a while; nothing is saved if we give up
const FAST = 20_000;

export async function recommendMaterials(orderId: number): Promise<Snapshot> {
  try {
    const { data } = await axios.post('/api/customer/ai/recommend-materials', { order_id: orderId }, { timeout: SLOW });
    return parseRecommend(data);
  } catch (e) { throw toAiError(e); }
}

export async function fetchRecommendation(orderId: number): Promise<Snapshot> {
  try {
    const { data } = await axios.get(`/api/customer/orders/${orderId}/ai-recommendation`, { timeout: FAST });
    return parseShow(data);
  } catch (e) { throw toAiError(e); }
}

export interface DecisionResult { decision: 'accepted' | 'rejected'; repeated: boolean }

// POST /orders/{id}/accept-materials | reject-materials. The first answer wins; the same answer again is a 200 no-op.
export async function sendDecision(orderId: number, action: DecisionAction, notes: string): Promise<DecisionResult> {
  const path = action === 'accept' ? 'accept-materials' : 'reject-materials';
  const body = notes.trim() ? { notes: notes.trim().slice(0, 1000) } : {};
  try {
    const { data } = await axios.post(`/api/customer/orders/${orderId}/${path}`, body, { timeout: FAST });
    const d = isObj(data) ? data : {};
    return {
      decision: action === 'accept' ? 'accepted' : 'rejected',
      repeated: d.already_accepted === true || d.already_rejected === true,
    };
  } catch (e) { throw toAiError(e); }
}

// Whether a decision can still be made from the current decision state.
export const canDecide = (d: Decision) => d === 'awaiting';
export const decisionLabel = (d: Decision) =>
  d === 'accepted' ? 'Accepted by you' : d === 'rejected' ? 'Declined by you' : d === 'awaiting' ? 'Waiting for your answer' : d === 'generating' ? 'Being refreshed' : 'No suggestions yet';

export const SOURCE_COPY: Record<Source, { label: string; detail: string }> = {
  ai: { label: 'AI suggestion', detail: 'The AI read your order and picked these from the VFRB materials catalogue just now.' },
  cache: { label: 'AI suggestion (saved)', detail: 'An earlier AI answer for the same order details was reused.' },
  catalog_default: { label: 'Standard VFRB materials', detail: 'The AI was unavailable, so this is VFRB’s standard list for this kind of garment.' },
};

export interface CatalogMaterial { id: number; name: string; category: string }

// GET /materials-catalog → VFRB-owned materials only (no stock, no cost).
export async function fetchCatalog(): Promise<CatalogMaterial[]> {
  try {
    const { data } = await axios.get('/api/customer/materials-catalog', { timeout: FAST });
    if (!isObj(data) || !Array.isArray(data.materials)) throw contract('materials');
    return data.materials
      .filter(isObj)
      .map((m) => ({ id: num(m.material_id) as number, name: str(m.material_name), category: str(m.category) || 'Other' }))
      .filter((m) => m.id !== null && m.name);
  } catch (e) { throw toAiError(e); }
}

// POST /orders/{id}/select-materials: the customer's own picks from the VFRB catalogue.
export async function selectOwnMaterials(orderId: number, materialIds: number[], notes: string): Promise<void> {
  try {
    await axios.post(`/api/customer/orders/${orderId}/select-materials`,
      { material_ids: materialIds, ...(notes.trim() ? { notes: notes.trim().slice(0, 1000) } : {}) }, { timeout: FAST });
  } catch (e) { throw toAiError(e); }
}
