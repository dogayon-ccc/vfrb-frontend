import { useEffect, useState } from 'react';
import { pageSlice, PAGE_SIZE } from '../utils/pageSlice';

// Pages a filtered list; `resetKey` changes (search, tab) send the list back to page 1.
export default function usePaged<T>(items: T[], resetKey: string, size = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [resetKey]);
  return { ...pageSlice(items, page, size), setPage };
}
