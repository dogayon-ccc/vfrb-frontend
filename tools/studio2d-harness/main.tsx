import '../../src/main.css';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { useCallback, useMemo, useRef, useState } from 'react';
import DesignStudioStyles from '../../src/pages/client/design-studio/DesignStudioStyles';
import { UV_BAKED_ASSETS, uvBakedAssetFor, type PanelArt } from '../../src/pages/client/design-studio/studioAssets';
import { PanelWorkspace, type Mode, type PanelDetails, type PanelWorkspaceHandle } from '../../src/pages/client/design-studio/PanelWorkspace';

const q = new URLSearchParams(location.search);

function traceSrc() {
  const c = document.createElement('canvas'); c.width = 400; c.height = 480;
  const x = c.getContext('2d')!; x.fillStyle = '#f5d0c5'; x.fillRect(0, 0, 400, 480); x.fillStyle = '#7a1f2b'; x.fillRect(120, 60, 160, 360);
  return c.toDataURL('image/png');
}

function App() {
  const asset = useMemo(() => (q.get('asset') === 'scrub' ? UV_BAKED_ASSETS.find(a => a.slug === 'scrub-top')! : uvBakedAssetFor('T-Shirt', 'Short', 'male')!), []);
  const [colors, setColors] = useState<Record<string, string>>({ body: '#1B2A4A' });
  const [details, setDetails] = useState<PanelDetails>({});
  const [mode, setMode] = useState<Mode>((q.get('mode') as Mode) ?? 'pattern');
  const [trace, setTrace] = useState<any>(() => (q.get('trace') ? { src: traceSrc(), name: 'reference', opacity: 45, scale: 100, x: 0, y: 0, rotate: 0, hidden: false, over: true } : null));
  const initialArt = useMemo<PanelArt | null>(() => { try { return JSON.parse(localStorage.getItem('studio2d.art') ?? 'null'); } catch { return null; } }, []);
  const handle = useRef<PanelWorkspaceHandle>(null);
  const onArt = useCallback((art: PanelArt) => { (window as any).__art = art; return 'saved' as const; }, []);
  (window as any).__ps = { handle, colors };
  (window as any).__state = { colors, details, trace };
  return (
    <>
      <DesignStudioStyles />
      <PanelWorkspace asset={asset} colors={colors} setColors={setColors} details={details} setDetails={setDetails} initialArt={initialArt} onArt={onArt} persist="design"
        embedded={q.get('embedded') !== '0'} handleRef={handle} mode={mode} onMode={setMode} trace={trace} setTrace={setTrace} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<MemoryRouter><App /></MemoryRouter>);
