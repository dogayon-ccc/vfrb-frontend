// Stage helpers for the flat panels: side-by-side layout and undo keys.
import { useEffect, useState } from 'react';

// Front and back sit side by side only where each still gets a working width.
export function usePair(query = '(min-width: 1280px)') {
  const [pair, setPair] = useState(() => window.matchMedia(query).matches);
  useEffect(() => { const m = window.matchMedia(query), f = () => setPair(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [query]);
  return pair;
}

// Ctrl/Cmd+Z and Ctrl+Y (or Shift+Z), leaving text fields their own undo.
export function bindUndoKeys(back: () => void, forward: () => void) {
  const f = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase(), t = e.target as HTMLElement | null;
    if (!(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y') || t?.tagName === 'TEXTAREA' || (t as HTMLInputElement | null)?.type === 'text') return;
    e.preventDefault(); if (k === 'y' || e.shiftKey) forward(); else back();
  };
  window.addEventListener('keydown', f);
  return () => window.removeEventListener('keydown', f);
}
