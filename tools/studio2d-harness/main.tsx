import '../../src/main.css';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { useCallback, useMemo, useRef, useState } from 'react';
import { uvBakedAssetFor, type PanelArt } from '../../src/pages/client/design-studio/studioAssets';
import { PanelWorkspace, type PanelDetails, type PanelWorkspaceHandle } from '../../src/pages/client/design-studio/PanelWorkspace';

const q = new URLSearchParams(location.search);

function App() {
  const asset = useMemo(() => uvBakedAssetFor('T-Shirt', 'Short', 'male')!, []);
  const [colors, setColors] = useState<Record<string, string>>({ body: '#1B2A4A' });
  const [details, setDetails] = useState<PanelDetails>({});
  const handle = useRef<PanelWorkspaceHandle>(null);
  const onArt = useCallback((art: PanelArt) => { (window as any).__art = art; return 'saved' as const; }, []);
  (window as any).__ps = { handle, colors };
  return <PanelWorkspace asset={asset} colors={colors} setColors={setColors} details={details} setDetails={setDetails} initialArt={null} onArt={onArt} persist="design" embedded={q.get('embedded') !== '0'} handleRef={handle} mode="pattern" onMode={() => {}} />;
}

createRoot(document.getElementById('root')!).render(<MemoryRouter><App /></MemoryRouter>);
