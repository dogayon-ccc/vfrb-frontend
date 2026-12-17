import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Open/close state for a popover: focus moves in on open, Escape returns it to the trigger,
// an outside press or Tab-away closes it, a route change closes it. `arrows` adds Up/Down between items.
export default function useDisclosure({ arrows = false }: { arrows?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) trigger.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const node = root.current;
    panel.current?.querySelector<HTMLElement>('a,button')?.focus({ preventScroll: true });
    // The panel may be portalled out of `root` (see PageHelp), so count it as inside too.
    const inside = (t: EventTarget | null) => !!t && (!!node?.contains(t as Node) || !!panel.current?.contains(t as Node));
    const onPress = (e: PointerEvent) => { if (!inside(e.target)) close(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
      if (!arrows || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      const items = [...(panel.current?.querySelectorAll<HTMLElement>('a,button') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    };
    const onFocusOut = (e: FocusEvent) => { if (e.relatedTarget && !inside(e.relatedTarget)) close(); };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey, true);
    node?.addEventListener('focusout', onFocusOut);
    const pn = panel.current;
    pn?.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey, true);
      node?.removeEventListener('focusout', onFocusOut);
      pn?.removeEventListener('focusout', onFocusOut);
    };
  }, [open, arrows, close]);

  return { open, setOpen, close, root, trigger, panel, pathname };
}
