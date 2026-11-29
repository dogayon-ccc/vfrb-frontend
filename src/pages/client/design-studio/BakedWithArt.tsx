// A baked garment for read-only 3D views (order preview, set view): draws the saved panel artwork, then maps it onto the model.
import { useEffect, useState } from 'react';
import UvBakedGarmentMesh, { type UvBakedGarmentMeshProps } from './UvBakedGarmentMesh';
import { renderArtLayer } from './panelFlat';
import type { PanelArt } from './studioAssets';
import { loadPreview } from './previewLook';

export default function BakedWithArt({ art, ...mesh }: UvBakedGarmentMeshProps & { art: PanelArt | null }) {
  const [panels, setPanels] = useState<UvBakedGarmentMeshProps['panels']>(null);
  const [preview] = useState(loadPreview);
  const key = art ? JSON.stringify(art) : '';
  useEffect(() => {
    let stale = false;
    if (!art) { setPanels(null); return; }
    Promise.all([renderArtLayer(mesh.asset, art, 'front'), renderArtLayer(mesh.asset, art, 'back')])
      .then(([front, back]) => { if (!stale) setPanels({ front: front ?? undefined, back: back ?? undefined }); })
      .catch(e => console.error('BakedWithArt: the saved artwork could not be drawn', e));
    return () => { stale = true; };
  }, [mesh.asset, key]); // eslint-disable-line react-hooks/exhaustive-deps -- key covers the artwork
  return <UvBakedGarmentMesh {...mesh} panels={panels} preview={preview} />;
}
