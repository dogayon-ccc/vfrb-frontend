import { familyFor } from './garmentCatalog';
import { uvBakedAssetFor } from './studioAssets';

// The flat-piece editor's way to another sleeve; without it a customer could not get back to a sleeve edited on the silhouette.
// A sleeve with no flat panels for this fit opens the standard editor, so its pill says so before the customer taps it.
export default function PanelSleeveSwitch({ garment, sleeve, fit = null, onPick, disabled = false }: any) {
  const styles: string[] = familyFor(garment)?.styles ?? [];
  if (styles.length < 2) return null;
  return (
    <div className="ps-seg" role="group" aria-label="Sleeve style">
      {styles.map(s => {
        const standard = !uvBakedAssetFor(garment, s, fit);
        const note = standard ? `${s} sleeve opens in the standard editor: it has no flat panels for this fit yet.` : undefined;
        return (
          <button key={s} type="button" aria-pressed={s === sleeve} disabled={disabled} title={note} aria-description={note} onClick={() => { if (s !== sleeve) onPick(s); }}>
            {s} sleeve{standard && <small className="ps-seg-tag">Standard</small>}
          </button>
        );
      })}
    </div>
  );
}
