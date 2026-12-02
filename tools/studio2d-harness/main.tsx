import '../../src/main.css';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { useCallback, useMemo, useRef, useState } from 'react';
import { uvBakedAssetFor, type PanelArt } from '../../src/pages/client/design-studio/studioAssets';
import { PanelWorkspace, type Mode, type PanelDetails, type PanelWorkspaceHandle } from '../../src/pages/client/design-studio/PanelWorkspace';

const q = new URLSearchParams(location.search);

function App() {
  const asset = useMemo(() => uvBakedAssetFor('T-Shirt', 'Short', 'male')!, []);
  const [colors, setColors] = useState<Record<string, string>>({ body: '#1B2A4A' });
  const [details, setDetails] = useState<PanelDetails>({});
  const [mode, setMode] = useState<Mode>((q.get('mode') as Mode) ?? 'pattern');
  const initialArt = useMemo<PanelArt | null>(() => { try { return JSON.parse(localStorage.getItem('studio2d.art') ?? 'null'); } catch { return null; } }, []);
  const handle = useRef<PanelWorkspaceHandle>(null);
  const onArt = useCallback((art: PanelArt) => { (window as any).__art = art; return 'saved' as const; }, []);
  (window as any).__ps = { handle, colors };
  return <PanelWorkspace asset={asset} colors={colors} setColors={setColors} details={details} setDetails={setDetails} initialArt={initialArt} onArt={onArt} persist="design" embedded={q.get('embedded') !== '0'} handleRef={handle} mode={mode} onMode={setMode} />;
}

createRoot(document.getElementById('root')!).render(<MemoryRouter><App /></MemoryRouter>);
