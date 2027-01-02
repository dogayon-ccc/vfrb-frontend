// Contract tests for the AI Materials service. Mocked HTTP (axios-mock-adapter): these prove parsing and error mapping
// against the documented contract, not the live backend.
import { describe, it, expect, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import {
  AiError, EMPTY_SNAPSHOT, fetchRecommendation, parseRecommend, parseShow, recommendMaterials, sendDecision, toAiError,
} from './aiMaterials';

const http = new MockAdapter(axios);
afterEach(() => http.reset());

const line = (over = {}) => ({
  rec_id: 2994, order_id: 9, material_id: 2, material_name: 'Cotton-Poly Blend Fabric (Navy)', category: 'Fabric', unit: 'yard',
  ai_note: 'Durable and keeps its colour.', display_order: 0, status: 'pending', customer_accepted: false,
  id: 2, name: 'Cotton-Poly Blend Fabric (Navy)', note: 'Durable and keeps its colour.', image_url: null, description: null,
  material_code: 'MAT-FAB-002', colour_match: 'near', spec_fit: null, ...over,
});

describe('parseRecommend', () => {
  it('maps the documented response and starts awaiting the customer', () => {
    const s = parseRecommend({ recommendation: 'Suits the polo.', source: 'ai', materials: [line()] });
    expect(s.source).toBe('ai');
    expect(s.summary).toBe('Suits the polo.');
    expect(s.decision).toBe('awaiting');
    expect(s.lines[0]).toMatchObject({ recId: 2994, name: 'Cotton-Poly Blend Fabric (Navy)', category: 'Fabric', unit: 'yard', reason: 'Durable and keeps its colour.', colourMatch: 'near' });
  });
  it.each(['ai', 'cache', 'catalog_default'])('accepts source %s', (source) => {
    expect(parseRecommend({ recommendation: '', source, materials: [line()] }).source).toBe(source);
  });
  it('drops an unknown source instead of showing a made-up label', () => {
    expect(parseRecommend({ recommendation: '', source: 'gpt', materials: [line()] }).source).toBeNull();
  });
  it('never carries quantity, price, stock or estimates even if the server sent them', () => {
    const s = parseRecommend({ recommendation: '', source: 'ai', materials: [line({ quantity: 9, price: 5, quantity_in_stock: 3, estimated_range: '10-20', unit_cost: 1 })] });
    expect(Object.keys(s.lines[0]).join(' ')).not.toMatch(/quantity|price|stock|estimated|cost|yardage/i);
  });
  it('falls back to the note field, skips non-objects, and labels a nameless entry instead of dropping it', () => {
    const s = parseRecommend({ recommendation: '', source: 'ai', materials: [line({ ai_note: undefined, note: 'From note.' }), 'bad', { category: 'Fabric' }] });
    expect(s.lines).toHaveLength(2);
    expect(s.lines[0].reason).toBe('From note.');
    expect(s.lines[1].name).toBe('Fabric material (name not recorded)');
  });
  it('keeps duplicate names as separate lines with unique keys', () => {
    const s = parseRecommend({ recommendation: '', source: 'ai', materials: [line({ rec_id: 1 }), line({ rec_id: 2 })] });
    expect(s.lines).toHaveLength(2);
    expect(new Set(s.lines.map((l) => l.key)).size).toBe(2);
  });
  it('a non-empty list with nothing readable is a contract error, not an empty result', () => {
    expect(() => parseRecommend({ recommendation: '', source: 'ai', materials: ['x', 3] })).toThrow(AiError);
  });
  it('rejects a body without a materials array', () => {
    expect(() => parseRecommend({ recommendation: 'x' })).toThrow(AiError);
    expect(() => parseRecommend(null)).toThrow(AiError);
  });
  it('treats an unknown colour_match as absent', () => {
    expect(parseRecommend({ recommendation: '', source: 'ai', materials: [line({ colour_match: 'perfect' })] }).lines[0].colourMatch).toBeNull();
  });
});

describe('parseShow', () => {
  const stored = (status: string) => ({ recommendation: { rec_id: 1, status, customer_accepted: status === 'accepted', source: 'cache', notes: '', materials_json: {
    'Navy Thread': { category: 'Thread', unit: 'cone', id: 4, name: 'Navy Thread', note: 'Matches the fabric.', image_url: null, description: null, material_code: 'MAT-THR-004', colour_match: 'exact', spec_fit: null },
  } } });
  it('returns an empty snapshot when there is no recommendation', () => {
    expect(parseShow({ recommendation: null })).toEqual(EMPTY_SNAPSHOT);
  });
  it.each([['ready', 'awaiting'], ['accepted', 'accepted'], ['rejected', 'rejected']])('status %s → %s', (status, decision) => {
    const s = parseShow(stored(status));
    expect(s.decision).toBe(decision);
    expect(s.lines[0]).toMatchObject({ name: 'Navy Thread', reason: 'Matches the fabric.', colourMatch: 'exact', unit: 'cone' });
    expect(s.source).toBe('cache');
  });
  const entry = (extra = {}) => ({ category: 'Fabric', unit: 'yard', note: 'Why.', ...extra });
  const shown = (materials_json: unknown) => parseShow({ recommendation: { status: 'ready', source: 'ai', materials_json } });

  describe('materials_json shapes', () => {
    it('object keyed by material name: the entry name wins, the key is the fallback', () => {
      const s = shown({ 'Cotton-Poly Blend Fabric (Navy)': entry({ id: 2, name: 'Cotton-Poly Blend Fabric (Navy)' }), 'Navy Thread': entry({ category: 'Thread' }) });
      expect(s.lines.map((l) => l.name)).toEqual(['Cotton-Poly Blend Fabric (Navy)', 'Navy Thread']);
    });
    it('entry name beats a different key', () => {
      expect(shown({ 'old key': entry({ name: 'Catalogue Name' }) }).lines[0].name).toBe('Catalogue Name');
    });
    it('array (PHP list serialization): uses each item name and never the position', () => {
      const s = shown([entry({ name: 'Cotton Fabric' }), entry({ name: 'Navy Thread', category: 'Thread' })]);
      expect(s.lines.map((l) => l.name)).toEqual(['Cotton Fabric', 'Navy Thread']);
      expect(s.lines.map((l) => l.name).join(' ')).not.toMatch(/(^|\s)[01](\s|$)/);
    });
    it('array item without a name is labelled, not shown as 0 or 1', () => {
      expect(shown([entry()]).lines[0].name).toBe('Fabric material (name not recorded)');
    });
    it('numeric-looking object key is a real name when the entry has no name', () => {
      expect(shown({ '2024': entry() }).lines[0].name).toBe('2024');
    });
    it('numeric key never overrides the entry name', () => {
      expect(shown({ '0': entry({ name: 'Navy Thread' }) }).lines[0].name).toBe('Navy Thread');
    });
    it('empty object and empty array both mean no list', () => {
      expect(shown({}).lines).toHaveLength(0);
      expect(shown([]).lines).toHaveLength(0);
      expect(shown([]).decision).toBe('none');
    });
    it('duplicate names inside an array are all kept with unique keys', () => {
      const s = shown([entry({ name: 'Navy Thread' }), entry({ name: 'Navy Thread' })]);
      expect(s.lines).toHaveLength(2);
      expect(new Set(s.lines.map((l) => l.key)).size).toBe(2);
    });
    it('keeps the reason for every entry in either shape', () => {
      expect(shown([entry({ name: 'A', note: 'Because A.' })]).lines[0].reason).toBe('Because A.');
      expect(shown({ B: entry({ note: 'Because B.' }) }).lines[0].reason).toBe('Because B.');
    });
    it('rejects entries that are all unreadable instead of showing an empty list', () => {
      expect(() => shown(['x'])).toThrow(AiError);
      expect(() => shown({ A: 'x' })).toThrow(AiError);
    });
  });
  it.each([['generating', 'generating'], ['failed', 'awaiting'], ['not_requested', 'awaiting']])('backend status %s with stored rows → %s, not an error', (status, decision) => {
    expect(parseShow(stored(status)).decision).toBe(decision);
    expect(parseShow(stored(status)).lines).toHaveLength(1);
  });
  it('rejects an unknown status rather than guessing a decision', () => {
    expect(() => parseShow(stored('approved'))).toThrow(AiError);
  });
  it('rejects a malformed body', () => {
    expect(() => parseShow({})).toThrow(AiError);
    expect(() => parseShow({ recommendation: 5 })).toThrow(AiError);
  });
});

describe('toAiError', () => {
  const fail = async (status: number, data: unknown = {}) => {
    http.onGet('/x').reply(status, data);
    try { await axios.get('/x'); } catch (e) { return toAiError(e); }
    throw new Error('expected failure');
  };
  it('maps 401, 403, 404, 429 and 5xx', async () => {
    expect((await fail(401)).kind).toBe('unauthorized');
    expect((await fail(403)).kind).toBe('forbidden');
    expect((await fail(404)).kind).toBe('not_found');
    expect((await fail(429)).kind).toBe('rate_limited');
    expect((await fail(500, { message: 'SQLSTATE[HY000] leaked' })).message).not.toMatch(/SQLSTATE/);
  });
  it('409 with already_accepted / already_rejected names the current decision', async () => {
    const a = await fail(409, { message: 'x', materials_accepted: true, already_accepted: true });
    expect([a.kind, a.currentDecision]).toEqual(['conflict', 'accepted']);
    const r = await fail(409, { message: 'x', materials_accepted: false, already_rejected: true });
    expect([r.kind, r.currentDecision]).toEqual(['conflict', 'rejected']);
  });
  it('409 locked and 409 generating are different outcomes', async () => {
    expect((await fail(409, { message: 'Materials for this order are locked.' })).kind).toBe('locked');
    expect((await fail(409, { message: 'A recommendation is already being generated.' })).kind).toBe('busy');
  });
  it('422 uses the first field message, then the server message', async () => {
    expect((await fail(422, { message: 'The given data was invalid.', errors: { order_id: ['The order id field is required.'] } })).message).toBe('The order id field is required.');
    expect((await fail(422, { message: 'This order cannot be recommended for.' })).message).toBe('This order cannot be recommended for.');
  });
  it('distinguishes timeout from network failure', async () => {
    http.onGet('/t').timeout(); http.onGet('/n').networkError();
    const t = (await axios.get('/t').catch(toAiError)) as AiError; const n = (await axios.get('/n').catch(toAiError)) as AiError;
    expect(t.kind).toBe('timeout'); expect(n.kind).toBe('network');
  });
});

describe('API calls', () => {
  it('recommendMaterials posts only the order id', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply((c) => {
      expect(JSON.parse(c.data)).toEqual({ order_id: 9 });
      return [200, { recommendation: 's', source: 'ai', materials: [line()] }];
    });
    expect((await recommendMaterials(9)).lines).toHaveLength(1);
  });
  it('fetchRecommendation surfaces a contract error for garbage', async () => {
    http.onGet('/api/customer/orders/9/ai-recommendation').reply(200, 'nope');
    await expect(fetchRecommendation(9)).rejects.toMatchObject({ kind: 'contract' });
  });
  it('sendDecision: first answer, repeated answer, and conflict', async () => {
    http.onPost('/api/customer/orders/9/accept-materials').replyOnce(200, { message: 'm', materials_accepted: true, already_accepted: false });
    expect(await sendDecision(9, 'accept', '')).toEqual({ decision: 'accepted', repeated: false });
    http.onPost('/api/customer/orders/9/accept-materials').replyOnce(200, { message: 'm', materials_accepted: true, already_accepted: true });
    expect((await sendDecision(9, 'accept', '')).repeated).toBe(true);
    http.onPost('/api/customer/orders/9/reject-materials').replyOnce(200, { message: 'm', materials_accepted: false, already_rejected: true });
    expect(await sendDecision(9, 'reject', '')).toEqual({ decision: 'rejected', repeated: true });
    http.onPost('/api/customer/orders/9/reject-materials').replyOnce(409, { message: 'm', materials_accepted: true, already_accepted: true });
    await expect(sendDecision(9, 'reject', '')).rejects.toMatchObject({ kind: 'conflict', currentDecision: 'accepted' });
  });
  it('sends trimmed notes capped at 1000 characters and omits empty notes', async () => {
    const bodies: any[] = [];
    http.onPost(/accept-materials/).reply((c) => { bodies.push(JSON.parse(c.data)); return [200, { message: 'm', materials_accepted: true, already_accepted: false }]; });
    await sendDecision(9, 'accept', '   ');
    await sendDecision(9, 'accept', ` ${'a'.repeat(1200)} `);
    expect(bodies[0]).toEqual({});
    expect(bodies[1].notes).toHaveLength(1000);
  });
  it('422 on decide means no recommendation yet', async () => {
    http.onPost(/accept-materials/).reply(422, { message: 'No recommendation to accept.' });
    await expect(sendDecision(9, 'accept', '')).rejects.toMatchObject({ kind: 'invalid', status: 422 });
  });
});
