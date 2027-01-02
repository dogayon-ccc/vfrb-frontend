// Uniform fabrics: the printed and woven looks real uniform suppliers carry (shirting stripes, checks, school plaid, work-wear grids).
// Original geometry in the same 0..1 tile units as textiles.ts; none of it reproduces a named tartan, school or company cloth.
import type { Textile, Shape } from './textiles';

type Role = 'a' | 'b' | 'bg';
type Pt = [number, number];
const R = (x: number, y: number, w: number, h: number, c: Role, o?: number): Shape => ({ t: 'r', x, y, w, h, c, o });
const C = (x: number, y: number, r: number, c: Role, o?: number): Shape => ({ t: 'c', x, y, r, c, o });
const P = (pts: Pt[], c: Role, o?: number): Shape => ({ t: 'p', pts, c, o });
const L = (pts: Pt[], w: number, c: Role, o?: number): Shape => ({ t: 'l', pts, w, c, o });
const U = 'Uniform fabrics';
const T = (id: string, label: string, note: string, w: number, h: number, shapes: Shape[]): Textile => ({ id, label, cat: U, note, w, h, shapes });
const tooth = (cells: number): Shape[] => Array.from({ length: cells * cells }, (_, k) => { const i = k % cells, j = Math.floor(k / cells), s = 1 / cells, x = i * s, y = j * s;
  return (i + j) % 2 === 0 ? R(x, y, s, s, 'a') : P([[x, y], [x + s, y], [x + s, y + s]], 'b'); });

export const UNIFORM_CATEGORY = U;
export const UNIFORM_TEXTILES: Textile[] = [
  T('u-seersucker', 'Seersucker stripe', 'Flat stripe beside a lighter puckered one: summer shirting', 22, 8, [R(0.05, 0, 0.4, 1, 'a', 0.55), R(0.55, 0, 0.4, 1, 'b', 0.18)]),
  T('u-pinpoint', 'Pinpoint stripe', 'Two hairlines in each repeat: office shirts', 18, 8, [R(0.3, 0, 0.035, 1, 'a'), R(0.67, 0, 0.035, 1, 'a')]),
  T('u-chalk', 'Chalk stripe', 'Soft wide line on a plain ground: suiting and blazers', 34, 8, [R(0.42, 0, 0.12, 1, 'a', 0.6)]),
  T('u-shadow', 'Shadow stripe', 'Tone-on-tone bars that show in the light', 22, 8, [R(0, 0, 0.16, 1, 'a', 0.22), R(0.5, 0, 0.16, 1, 'a', 0.22)]),
  T('u-banker', 'Banker stripe', 'One bold bar with a fine partner: corporate shirting', 30, 8, [R(0.1, 0, 0.2, 1, 'a', 0.5), R(0.52, 0, 0.04, 1, 'a')]),
  T('u-bengal', 'Bengal stripe', 'Even bars in two colours', 26, 8, [R(0, 0, 0.5, 1, 'a', 0.75), R(0.5, 0, 0.5, 1, 'b', 0.35)]),
  T('u-glen', 'Glen check', 'Broken check with fine overcheck: office suiting', 40, 40, [...tooth(2), R(0.49, 0, 0.025, 1, 'b', 0.8), R(0, 0.49, 1, 0.025, 'b', 0.8)]),
  T('u-nailhead', 'Nailhead', 'Tiny dots on a grid: tailoring', 14, 14, [C(0.25, 0.25, 0.07, 'a'), C(0.75, 0.75, 0.07, 'a')]),
  T('u-birdseye', 'Birdseye', 'Offset small diamonds: suiting and aprons', 12, 12, [P([[0.25, 0.1], [0.4, 0.25], [0.25, 0.4], [0.1, 0.25]], 'a'), P([[0.75, 0.6], [0.9, 0.75], [0.75, 0.9], [0.6, 0.75]], 'a')]),
  T('u-school-plaid', 'School plaid', 'Large two-colour plaid with fine overchecks: skirts and jumpers', 64, 64, [R(0, 0, 0.38, 1, 'a', 0.65), R(0, 0, 1, 0.38, 'a', 0.65), R(0.62, 0, 0.06, 1, 'b', 0.9), R(0, 0.62, 1, 0.06, 'b', 0.9), R(0.82, 0, 0.02, 1, 'a'), R(0, 0.82, 1, 0.02, 'a')]),
  T('u-school-gingham', 'School gingham', 'Small even check: pinafores and blouses', 16, 16, [R(0, 0, 0.5, 1, 'a', 0.55), R(0, 0, 1, 0.5, 'a', 0.55)]),
  T('u-chambray', 'Chambray cross-hatch', 'Fine woven cross: work shirts', 8, 8, [R(0, 0.46, 1, 0.1, 'a', 0.3), R(0.46, 0, 0.1, 1, 'a', 0.3)]),
  T('u-ripstop', 'Ripstop grid', 'Reinforcing threads in a square grid: work and field wear', 20, 20, [R(0, 0, 0.06, 1, 'a', 0.5), R(0, 0, 1, 0.06, 'a', 0.5)]),
  T('u-gabardine', 'Gabardine twill', 'Steep fine diagonal: trousers and skirts', 8, 8, [L([[-0.1, 1.1], [1.1, -0.1]], 0.12, 'a', 0.5), L([[-0.6, 1.1], [1.1, -0.6]], 0.12, 'a', 0.5)]),
  T('u-hazard', 'Hazard stripe', 'Slanted bars for safety trim', 22, 22, [P([[0, 0.5], [0.5, 0], [1, 0], [0, 1]], 'a'), P([[0.5, 1], [1, 0.5], [1, 1]], 'a')]),
  T('u-tweed-fleck', 'Tweed fleck', 'Scattered flecks of a second yarn: blazers and vests', 18, 18, [C(0.15, 0.2, 0.05, 'a', 0.8), C(0.55, 0.12, 0.04, 'b', 0.8), C(0.8, 0.45, 0.05, 'a', 0.8), C(0.3, 0.6, 0.04, 'b', 0.8), C(0.7, 0.85, 0.05, 'a', 0.8), C(0.1, 0.9, 0.04, 'b', 0.8)]),
  T('u-pique-dot', 'Dotted pique', 'Raised dots on a tight grid: polo shirts', 12, 12, [C(0.25, 0.25, 0.1, 'a', 0.5), C(0.75, 0.75, 0.1, 'a', 0.5)]),
  T('u-herringbone-wool', 'Suiting herringbone', 'Narrow reversing bars: blazers', 16, 16, [P([[0, 0.5], [0.5, 0], [0.5, 0.2], [0, 0.7]], 'a', 0.8), P([[0, 1], [0.5, 0.5], [0.5, 0.7], [0, 1.2]], 'a', 0.8), P([[0.5, 0], [1, 0.5], [1, 0.7], [0.5, 0.2]], 'b', 0.8), P([[0.5, 0.5], [1, 1], [1, 1.2], [0.5, 0.7]], 'b', 0.8)]),
  T('u-scrub-dot', 'Scrub micro-dots', 'Small dots on a grid: scrub tops and caps', 14, 14, [C(0.25, 0.25, 0.06, 'a', 0.7), C(0.75, 0.75, 0.06, 'a', 0.7)]),
  T('u-scrub-leaf', 'Scrub leaf print', 'Small scattered leaves: ward and clinic scrubs', 30, 30, [P([[0.2, 0.3], [0.3, 0.15], [0.4, 0.3], [0.3, 0.42]], 'a', 0.8), P([[0.7, 0.75], [0.8, 0.6], [0.9, 0.75], [0.8, 0.87]], 'b', 0.8), C(0.7, 0.25, 0.03, 'b', 0.8), C(0.25, 0.8, 0.03, 'a', 0.8)]),
  T('u-corduroy', 'Corduroy wale', 'Fine vertical ribs: vests and jackets', 12, 8, [R(0, 0, 0.2, 1, 'a', 0.4), R(0.5, 0, 0.2, 1, 'a', 0.4)]),
  T('u-denim-twill', 'Denim twill', 'Diagonal twill with fine speckle: work wear', 8, 8, [L([[-0.1, 1.1], [1.1, -0.1]], 0.2, 'a', 0.45), L([[-0.6, 1.1], [1.1, -0.6]], 0.2, 'a', 0.45), C(0.3, 0.2, 0.04, 'b', 0.5), C(0.75, 0.7, 0.04, 'b', 0.5)]),
  T('u-apron-stripe', 'Apron stripe', 'Wide stripe with a thin edge line: kitchen and bar aprons', 30, 10, [R(0, 0, 0.45, 1, 'a', 0.7), R(0.5, 0, 0.03, 1, 'b'), R(0.57, 0, 0.03, 1, 'b')]),
  T('u-window-pane', 'Window pane', 'Open check of thin lines: shirting and dresses', 36, 36, [R(0.47, 0, 0.04, 1, 'a', 0.8), R(0, 0.47, 1, 0.04, 'a', 0.8)]),
  T('u-tattersall', 'Tattersall', 'Two alternating fine lines in a grid: shirting', 40, 40, [R(0.2, 0, 0.02, 1, 'a', 0.8), R(0.7, 0, 0.02, 1, 'b', 0.8), R(0, 0.2, 1, 0.02, 'b', 0.8), R(0, 0.7, 1, 0.02, 'a', 0.8)]),
  T('u-jacquard-diamond', 'Jacquard diamond', 'Small woven diamonds: hotel and event wear', 18, 18, [P([[0.5, 0.1], [0.9, 0.5], [0.5, 0.9], [0.1, 0.5]], 'a', 0.5), P([[0.5, 0.3], [0.7, 0.5], [0.5, 0.7], [0.3, 0.5]], 'b', 0.7)]),
];
