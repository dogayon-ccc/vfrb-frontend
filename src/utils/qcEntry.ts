// Pure QC entry rules (mirrors POST /api/admin/orders/{id}/qc): 100% of pieces, tags all-or-none.
export const MAX_ROWS = 500;

export type PieceTag = { component?: string; size_label?: string };
export type FailRow = { piece_no: string; defect_code: string; notes: string; component: string; size_label: string };
export type KnownPiece = { piece_no: number; component?: string | null; size_label?: string | null; current_result?: string };

// "1-20, 25, 30-32" -> sorted unique piece numbers, or an error message.
export function parsePieceList(text: string, max: number) {
  const out = new Set<number>();
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) return { error: `"${part}" is not a piece number or range like 1-20.`, list: [] as number[] };
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a) return { error: `"${part}" is not a valid range.`, list: [] as number[] };
    if (max && b > max) return { error: `Piece ${b} is above the ${max} pieces on this order.`, list: [] as number[] };
    for (let n = a; n <= b; n += 1) { out.add(n); if (out.size > MAX_ROWS) return { error: `Inspect at most ${MAX_ROWS} pieces per entry.`, list: [] as number[] }; }
  }
  return { error: '', list: [...out].sort((x, y) => x - y) };
}

// A piece already tagged in history keeps that tag; otherwise it takes the one given, only if both halves exist.
export function tagFor(known: KnownPiece | undefined, comp: string, size: string): PieceTag {
  if (known?.component) return { component: known.component, size_label: known.size_label ?? '' };
  return comp && size ? { component: comp, size_label: size } : {};
}

// A failed row without its own component takes the passed pieces' tag, so one choice can cover the entry.
export function failTag(f: Pick<FailRow, 'piece_no' | 'component' | 'size_label'>, grp: Required<PieceTag>, byNo: Map<number, KnownPiece>): PieceTag {
  const own = !!f.component;
  return tagFor(byNo.get(Number(f.piece_no)), own ? f.component : grp.component, own ? f.size_label : grp.size_label);
}

export const TAG_RULE_MESSAGE = 'Component and size must be set on every piece in this entry, or on none.';

export function checkQcEntry(i: { passedText: string; required: number; fails: FailRow[]; grp: Required<PieceTag>; byNo: Map<number, KnownPiece>; checksFailed: boolean }) {
  const parsed = parsePieceList(i.passedText, i.required);
  const passed = parsed.list;
  const failRows = i.fails.filter((f) => f.piece_no !== '' || f.defect_code || f.notes);
  const failNos = failRows.map((f) => Number(f.piece_no));
  const locked = (n: number) => i.byNo.get(n)?.current_result === 'pass';
  const problems: string[] = [];
  if (parsed.error) problems.push(parsed.error);
  passed.filter(locked).forEach((n) => problems.push(`Piece ${n} already passed and is final.`));
  failRows.forEach((f) => {
    const n = Number(f.piece_no);
    if (!Number.isInteger(n) || n < 1 || (i.required && n > i.required)) problems.push(`Failed piece "${f.piece_no}" needs a number from 1 to ${i.required || '…'}.`);
    else if (locked(n)) problems.push(`Piece ${n} already passed and is final.`);
    if (!f.defect_code) problems.push(`Choose a defect for failed piece ${f.piece_no || '?'}.`);
    if (f.component && !f.size_label) problems.push(`Failed piece ${f.piece_no || '?'}: choose a size for ${f.component}.`);
    if (!f.component && f.size_label) problems.push(`Failed piece ${f.piece_no || '?'}: choose a component for size ${f.size_label}.`);
  });
  if (new Set(failNos).size !== failNos.length) problems.push('A piece is listed twice as failed.');
  if (failNos.some((n) => passed.includes(n))) problems.push('A piece cannot be both passed and failed in one entry.');
  if ((i.grp.component && !i.grp.size_label) || (!i.grp.component && i.grp.size_label)) problems.push('Choose both component and size for the passed pieces, or neither.');

  const tags = [...passed.map((n) => tagFor(i.byNo.get(n), i.grp.component, i.grp.size_label)), ...failRows.map((f) => failTag(f, i.grp, i.byNo))];
  const tagged = tags.map((t) => !!t.component);
  const halfTagged = tagged.some(Boolean) && !tagged.every(Boolean);
  if (halfTagged) problems.push(`${TAG_RULE_MESSAGE} Set the passed pieces' choice above and each failed piece's own.`);
  if (i.checksFailed && failRows.length === 0) problems.push('A failed check or a measurement over tolerance needs at least one failed piece.');

  const pieces = [
    ...passed.map((n) => ({ piece_no: n, result: 'pass', ...tagFor(i.byNo.get(n), i.grp.component, i.grp.size_label) })),
    ...failRows.map((f) => ({ piece_no: Number(f.piece_no), result: 'fail', defect_code: f.defect_code, notes: f.notes.trim() || null, ...failTag(f, i.grp, i.byNo) })),
  ];
  return { problems, pieces, passed, failRows, failNos, rows: pieces.length, halfTagged };
}

// Server 422/403 text for the QC card: the server's words, every field message, never a generic swap.
export function qcErrorText(e: any, fallback: string) {
  const d = e?.response?.data;
  if (e?.response?.status === 403) return d?.message ?? 'Only QC staff or a manager can record QC. This account is not assigned to the QC station.';
  const all = d?.errors ? (Object.values(d.errors as Record<string, string[]>).flat() as string[]) : [];
  if (all.length) return [...new Set(all)].slice(0, 3).join(' ');
  return d?.message ?? fallback;
}
