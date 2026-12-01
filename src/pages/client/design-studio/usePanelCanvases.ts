// The two Fabric canvases of the flat pieces: created per garment, saved artwork restored, disposed on change.
import { useEffect } from 'react';
import { Canvas as FabricCanvas } from 'fabric';
import { canvasSize } from './pilotPanels';
import { ensureFonts } from './studioFonts';
import { SIDES, TEX_W, styleControls } from './panelCommon';
import { attachSnap } from './panelSnap';

export function usePanelCanvases({ frames, fcs, fabricRoots, loading, hydrated, takeRef, initialArtRef, recordRef, resetRef, bump, setCounts, setArtTick, setSel, setSelPart, setNotice, setPanelsVersion, setBusy, syncSelection, touch3d, paintTex }: any) {
  useEffect(() => {
    let cancelled = false; // this run's canvases are disposed on cleanup: a restore still in flight must stop, not report a failure (StrictMode and late-arriving frames both re-run this effect)
    const made: FabricCanvas[] = [], detach: (() => void)[] = [];
    for (const s of SIDES) {
      const host = fabricRoots.current[s]; if (!host) continue;
      const el = document.createElement('canvas'), { width, height } = canvasSize(frames[s], TEX_W);
      host.appendChild(el);
      const c = new FabricCanvas(el, { width, height, enableRetinaScaling: false, preserveObjectStacking: true, selection: true, selectionKey: 'shiftKey', selectionColor: 'rgba(2, 195, 154, 0.14)', selectionBorderColor: '#016a77', selectionLineWidth: 1, backgroundColor: '' });
      fcs.current[s] = c; made.push(c);
      const changed = () => { if (loading.current) return; setCounts(n => ({ ...n, [s]: c.getObjects().length })); setArtTick(t => t + 1); };
      c.on('after:render', touch3d);
      detach.push(attachSnap(c, () => (c.lowerCanvasEl.getBoundingClientRect().width / c.getWidth()) || 1));
      for (const ev of ['object:moving', 'object:scaling', 'object:rotating']) c.on(ev as never, () => setBusy(true));
      c.on('mouse:up', () => setBusy(false));
      c.on('object:added', changed); c.on('object:removed', changed); c.on('object:modified', () => { changed(); syncSelection(s); });
      c.on('selection:created', () => syncSelection(s)); c.on('selection:updated', () => syncSelection(s)); c.on('selection:cleared', () => setSel(null));
      c.on('mouse:down', (o: any) => {
        if (o.target || !o.e) return;
        const pt = o.e.touches?.[0] ?? o.e, hit = document.elementsFromPoint(pt.clientX, pt.clientY).find(e => (e as HTMLElement).dataset?.part) as HTMLElement | undefined;
        if (hit?.dataset.part && !takeRef.current(hit.dataset.part)) setSelPart(hit.dataset.part);
      });
    }

    (async () => {
      const init = initialArtRef.current;
      if (init && (init.front.length || init.back.length)) {
        loading.current = true;
        let restored = true;
        try {
          // Text is measured when it is created, so every face the saved art uses must be loaded first or it is laid out in the fallback font.
          const faces = new Set<string>();
          for (const s of SIDES) for (const o of (init[s] ?? []) as any[]) if (typeof o?.fontFamily === 'string') faces.add(`${o.fontWeight ?? 'normal'} ${o.fontStyle ?? 'normal'} 64px ${o.fontFamily}`);
          await ensureFonts(SIDES.flatMap(s => (init[s] ?? []) as any[]));
          await Promise.all([...faces].map(f => document.fonts.load(f).catch(() => [])));
          if (cancelled) return;
          for (const s of SIDES) {
            const objs = init[s] ?? [], c = fcs.current[s];
            if (!objs.length || !c) continue;
            await c.loadFromJSON({ objects: objs });
            if (cancelled) return;
            c.getObjects().forEach(o => { styleControls(o); o.setCoords(); }); c.requestRenderAll();
          }
          setCounts({ front: fcs.current.front?.getObjects().length ?? 0, back: fcs.current.back?.getObjects().length ?? 0 });
          paintTex(); setPanelsVersion(v => v + 1);
        } catch (e) {
          if (cancelled) return;
          restored = false;
          console.error('PanelWorkspace: saved artwork could not be restored', e);
          setNotice('The saved artwork could not be opened and was left untouched.');
        }
        if (cancelled) return;
        loading.current = false;
        // A failed restore leaves the canvases empty: autosave stays off so it cannot replace the saved artwork with nothing.
        if (!restored) return;
      }
      if (!cancelled) { hydrated.current = true; recordRef.current(); }
    })();

    return () => {
      cancelled = true;
      hydrated.current = false; loading.current = false; resetRef.current();
      detach.forEach(f => f());
      made.forEach(c => { c.off(); c.dispose(); });
      SIDES.forEach(s => fabricRoots.current[s]?.replaceChildren());
      fcs.current = {};
      if (bump.current.timer != null) window.clearTimeout(bump.current.timer);
    };
  }, [frames, syncSelection, touch3d, paintTex]);
}
