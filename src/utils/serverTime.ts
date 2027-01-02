// A raw DB timestamp ("2026-11-08 15:15:47", no zone) is the server's UTC; ISO strings with a zone pass through.
const BARE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;
export const parseServerTime = (ts: any) => new Date(typeof ts === 'string' && BARE.test(ts) ? `${ts.replace(' ', 'T')}Z` : ts);
export const stampOf = (ts: any) => { const n = ts ? parseServerTime(ts).getTime() : NaN; return Number.isFinite(n) ? n : 0; };
