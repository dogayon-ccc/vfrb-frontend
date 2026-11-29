import { familyFor } from './garmentCatalog';

// The flat-piece editor's way to another sleeve; without it a customer could not get back to a sleeve edited on the silhouette.
export default function PanelSleeveSwitch({ garment, sleeve, onPick, disabled = false }: any) {
  const styles: string[] = familyFor(garment)?.styles ?? [];
  if (styles.length < 2) return null;
  return (
    <div className="ps-seg" role="group" aria-label="Sleeve style">
      {styles.map(s => (
        <button key={s} type="button" aria-pressed={s === sleeve} disabled={disabled} onClick={() => { if (s !== sleeve) onPick(s); }}>{s} sleeve</button>
      ))}
    </div>
  );
}
