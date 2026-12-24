import { sketchInk } from './sketchLine';

// Vector sketch thumbnail. Zone edges and the template's seams and lines (collar, placket, pocket, hem, cuffs, drawstring) are drawn in
// the sketch-line ink over any fill (sketchLine.js), so the garment's detail still reads when every zone is one colour.
// box ({ w, h }): a shared frame, so thumbnails of one garment at different sizes keep one scale (drawn centred in it).
export default function GarmentThumb({ paths, colors, size = 56, box = null }: any) {
  const fw = box?.w ?? paths.w, fh = box?.h ?? paths.h;
  const body = colors.body ?? '#1e3a5f', collar = colors.collar ?? '#c8a96e', sleeve = colors.sleeve ?? body, sleeveR = colors.sleeveR ?? sleeve, pocket = colors.pocket ?? collar;
  const lines = (paths.details ?? []).filter(d => d.kind === 'seam' || d.kind === 'line');
  const line = (over) => lines.filter(d => !!d.over === over).map((d, i) => (
    <path key={`${over}${i}`} d={d.d} fill="none" stroke={sketchInk(body)} strokeWidth={d.kind === 'line' ? 1.4 : 1.2} strokeDasharray={d.kind === 'seam' ? '3 2.5' : undefined}/>
  ));
  return (
    <svg viewBox={`${(paths.w - fw) / 2} 0 ${fw} ${fh}`} width={size} height={Math.round(size * (box ? fh / fw : 1.18))} aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}>
      {paths.body    && <path d={paths.body}    fill={body}   stroke="rgba(15,23,42,.18)" strokeWidth="1.5"/>}
      {line(false)}
      {paths.collar  && <path d={paths.collar}  fill={collar} stroke={sketchInk(collar)} strokeWidth="1.5"/>}
      {paths.waistband && colors.waistband && <path d={paths.waistband} fill={colors.waistband} stroke={sketchInk(colors.waistband)} strokeWidth="1.5"/>}
      {paths.sleeveL && <path d={paths.sleeveL} fill={sleeve} stroke={sketchInk(sleeve)} strokeWidth="1.5"/>}
      {paths.sleeveR && <path d={paths.sleeveR} fill={sleeveR} stroke={sketchInk(sleeveR)} strokeWidth="1.5"/>}
      {paths.pocket  && <path d={paths.pocket}  fill={pocket} stroke={sketchInk(pocket)} strokeWidth="1.2" strokeDasharray="3 2"/>}
      {line(true)}
      {(paths.details ?? []).filter(d => d.kind === 'button').map((d, i) => <path key={`b${i}`} d={d.d} fill="rgba(255,255,255,.9)" stroke="rgba(0,0,0,.35)" strokeWidth="0.8"/>)}
    </svg>
  );
}
