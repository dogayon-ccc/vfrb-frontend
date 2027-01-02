import { SHADE_OPACITY } from './studioAssets';
// One side's flat pieces as SVG, under the artwork canvas: seams, pocket backings, filled parts and the selection tint.
import { frameSize, panelTransform, pocketBackings, envelopeOf, type PanelSide, type SvgPanel } from './pilotPanels';
import { edgeFor, DETAIL_PARTS, POCKET_PARTS, seamPanels, SEAM_FILL } from './panelFlat';
import type { UvBakedAsset } from './studioAssets';
import { TEX_W } from './panelCommon';
import { smoothPath } from './smoothPath';

const TINY = new Set(['neck_band', 'drawstring', 'fly']);

export default function PanelOutline({ asset, side, panels, selPart, partColor, hidden, sheetW, shade }: { asset: UvBakedAsset; side: PanelSide; panels: SvgPanel[]; selPart: string; partColor: (n: string) => string; hidden: (n: string) => boolean; sheetW: number; shade?: string }) {
  const smooth = panels.map(p => (p.part.startsWith('sleeve') ? { ...p, d: smoothPath(p.d) } : p));
  const shown = smooth.filter(p => !hidden(p.part)), { w, h } = frameSize(asset.frames[side]);
  return (
    <svg className="ps-outline" viewBox={`0 0 ${frameSize(asset.frames[side]).w} ${frameSize(asset.frames[side]).h}`} preserveAspectRatio="none" aria-hidden="true">
      <g transform={panelTransform(asset.frames[side])}>
        {!asset.exactOutline && seamPanels(panels).filter(p => !hidden(p.part)).map(p => <path key={`seam-${p.id}`} d={p.d} className="ps-seam" fill="none" stroke={partColor(p.part)} style={{ strokeWidth: (SEAM_FILL * sheetW) / TEX_W }} vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
        <clipPath id={`ps-body-${side}`}><path d={envelopeOf(panels.find(p => p.part === 'body')?.d ?? '')} /></clipPath>
        <g clipPath={`url(#ps-body-${side})`}>
          {pocketBackings(panels.filter(p => !hidden(p.part)), POCKET_PARTS).map((b, i) => <rect key={`under-${i}`} x={b.x0} y={b.y0 - 0.03} width={b.x1 - b.x0} height={b.y1 - b.y0 + 0.06} fill={partColor('body')} pointerEvents="none" />)}
        </g>
        {shown.map((p, i) => {
          const clip = `ps-piece-${side}-${i}`, fill = partColor(p.part);
          return (
            <g key={p.id}>
              <path d={p.d} data-part={p.part} fill={partColor(p.part)} stroke={DETAIL_PARTS.has(p.part) ? edgeFor(partColor(p.part)) : partColor(p.part)} className={DETAIL_PARTS.has(p.part) ? 'ps-detail' : undefined} vectorEffect="non-scaling-stroke" />
              {/* Topstitch and seam allowance: a dashed thread just inside the edge, then the edge falling into shade. Small trims stay plain. */}
              {!TINY.has(p.part) && (
                <g clipPath={`url(#${clip})`} fill="none" pointerEvents="none">
                  <clipPath id={clip}><path d={p.d} /></clipPath>
                  <path d={p.d} className="ps-stitch" stroke={edgeFor(fill)} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 11, strokeDasharray: '4 2.5' }} />
                  <path d={p.d} stroke={fill} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 9 }} />
                  <path d={p.d} stroke="#0a1420" strokeOpacity={0.07} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 7 }} />
                  <path d={p.d} stroke="#0a1420" strokeOpacity={0.1} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
                </g>
              )}
            </g>
          );
        })}
        {/* The body ring runs around the pockets, so an outline on it looks like a tear. */}
        {smooth.filter(p => p.part === selPart && p.part !== 'body' && !hidden(p.part)).map(p => (
          <path key={`sel-${p.id}`} d={p.d} className="is-selected" fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ))}
      </g>
      {/* A fine twill so flat colour reads as cloth, not plastic. */}
      <pattern id={`ps-weave-${side}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 1H5" stroke="#0a1420" strokeWidth="1.4" /><path d="M1 0V5" stroke="#fff" strokeWidth="1" /></pattern>
      <clipPath id={`ps-cloth-${side}`}>{shown.map(p => <path key={p.id} d={p.d} transform={panelTransform(asset.frames[side])} />)}</clipPath>
      <rect x={0} y={0} width={w} height={h} fill={`url(#ps-weave-${side})`} clipPath={`url(#ps-cloth-${side})`} opacity={0.07} pointerEvents="none" />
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
