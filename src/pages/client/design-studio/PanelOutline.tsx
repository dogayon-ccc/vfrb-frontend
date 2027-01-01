import { SHADE_OPACITY } from './studioAssets';
// One side's flat pieces as SVG, under the artwork canvas: seams, pocket backings, filled parts and the selection tint.
import { frameSize, panelTransform, pocketBackings, envelopeOf, type PanelSide, type SvgPanel } from './pilotPanels';
import { edgeFor, DETAIL_PARTS, POCKET_PARTS, seamPanels, SEAM_FILL } from './panelFlat';
import type { UvBakedAsset } from './studioAssets';
import { TEX_W } from './panelCommon';

export default function PanelOutline({ asset, side, panels, selPart, partColor, hidden, sheetW, shade }: { asset: UvBakedAsset; side: PanelSide; panels: SvgPanel[]; selPart: string; partColor: (n: string) => string; hidden: (n: string) => boolean; sheetW: number; shade?: string }) {
  const shown = panels.filter(p => !hidden(p.part)), { w, h } = frameSize(asset.frames[side]);
  return (
    <svg className="ps-outline" viewBox={`0 0 ${frameSize(asset.frames[side]).w} ${frameSize(asset.frames[side]).h}`} preserveAspectRatio="none" aria-hidden="true">
      <g transform={panelTransform(asset.frames[side])}>
        {!asset.exactOutline && seamPanels(panels).filter(p => !hidden(p.part)).map(p => <path key={`seam-${p.id}`} d={p.d} className="ps-seam" fill="none" stroke={partColor(p.part)} style={{ strokeWidth: (SEAM_FILL * sheetW) / TEX_W }} vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
        <clipPath id={`ps-body-${side}`}><path d={envelopeOf(panels.find(p => p.part === 'body')?.d ?? '')} /></clipPath>
        <g clipPath={`url(#ps-body-${side})`}>
          {pocketBackings(panels.filter(p => !hidden(p.part)), POCKET_PARTS).map((b, i) => <rect key={`under-${i}`} x={b.x0} y={b.y0 - 0.03} width={b.x1 - b.x0} height={b.y1 - b.y0 + 0.06} fill={partColor('body')} pointerEvents="none" />)}
        </g>
        {panels.filter(p => !hidden(p.part)).map(p => (
          <path key={p.id} d={p.d} data-part={p.part} fill={partColor(p.part)} stroke={DETAIL_PARTS.has(p.part) ? edgeFor(partColor(p.part)) : partColor(p.part)} className={DETAIL_PARTS.has(p.part) ? 'ps-detail' : undefined} vectorEffect="non-scaling-stroke" />
        ))}
        {/* The body ring runs around the pockets, so an outline on it looks like a tear. */}
        {panels.filter(p => p.part === selPart && p.part !== 'body' && !hidden(p.part)).map(p => (
          <path key={`sel-${p.id}`} d={p.d} className="is-selected" fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ))}
      </g>
      {/* Relief from the 3D mesh's own normals, multiplied over the colours and clipped to the pieces. Skipped when the asset has none. */}
      {shade && (
        <>
          <clipPath id={`ps-shade-${side}`}>{shown.map(p => <path key={p.id} d={p.d} transform={panelTransform(asset.frames[side])} />)}</clipPath>
          <image href={shade} x={0} y={0} width={w} height={h} preserveAspectRatio="none" clipPath={`url(#ps-shade-${side})`} style={{ mixBlendMode: 'multiply' }} opacity={SHADE_OPACITY} pointerEvents="none" />
        </>
      )}
    </svg>
  );
}
