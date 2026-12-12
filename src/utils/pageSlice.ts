export const PAGE_SIZE = 25;

// One page of a client-side list; the page number is clamped so a shrinking filter never leaves an empty page.
export function pageSlice<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const cur = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const first = (cur - 1) * size;
  return { rows: items.slice(first, first + size), page: cur, pages, total: items.length, from: items.length ? first + 1 : 0, to: Math.min(items.length, first + size) };
}
