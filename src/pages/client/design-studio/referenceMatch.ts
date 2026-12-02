// Closest-match suggestions for the reference-image start path. The customer answers three plain questions about the garment in their
// picture; this ranks the garments VFRB really has by those answers. It never reads the image and never invents a garment.
export type Piece = 'top' | 'bottom' | 'skirt' | 'onepiece' | 'coat';
export type SleeveAnswer = 'Short' | 'Long' | '3/4' | 'None';
export type NeckAnswer = 'collar' | 'mandarin' | 'round' | 'vneck' | 'lapel' | 'none';
export interface Answers { piece: Piece; sleeve: SleeveAnswer; neck: NeckAnswer }
export interface Match { garment: string; score: number; why: string[] }

interface Feature { piece: Piece; sleeves: SleeveAnswer[]; necks: NeckAnswer[] }
// What each garment the catalog ships looks like; custom and traced pieces are matched by piece only.
const FEATURES: Record<string, Feature> = {
  'Polo Shirt': { piece: 'top', sleeves: ['Short', 'Long'], necks: ['collar'] },
  'T-Shirt': { piece: 'top', sleeves: ['Short'], necks: ['round'] },
  'Round Neck': { piece: 'top', sleeves: ['Short', 'Long'], necks: ['round'] },
  'Mandarin Collar': { piece: 'top', sleeves: ['Short', 'Long'], necks: ['mandarin'] },
  'Button-Down': { piece: 'top', sleeves: ['Short', 'Long'], necks: ['collar'] },
  'Blouse': { piece: 'top', sleeves: ['Short'], necks: ['collar', 'round'] },
  'Scrub Top': { piece: 'top', sleeves: ['Short', '3/4'], necks: ['vneck'] },
  'Blazer': { piece: 'coat', sleeves: ['Long', '3/4'], necks: ['lapel'] },
  'Collarless Blazer': { piece: 'coat', sleeves: ['Long', 'Short'], necks: ['none', 'round'] },
  'Lab Coat': { piece: 'coat', sleeves: ['Long'], necks: ['collar', 'lapel'] },
  'Lab Coverall': { piece: 'onepiece', sleeves: ['Long'], necks: ['collar'] },
  'Dress': { piece: 'onepiece', sleeves: ['Short'], necks: ['round', 'collar'] },
  'Pants': { piece: 'bottom', sleeves: ['None'], necks: ['none'] },
  'Shorts': { piece: 'bottom', sleeves: ['None'], necks: ['none'] },
  'Jogger Scrub Pants': { piece: 'bottom', sleeves: ['None'], necks: ['none'] },
  'Skirt': { piece: 'skirt', sleeves: ['None'], necks: ['none'] },
  'Pleated Skirt': { piece: 'skirt', sleeves: ['None'], necks: ['none'] },
};
const WORD: Record<NeckAnswer, string> = { collar: 'a collar', mandarin: 'a mandarin collar', round: 'a round neck', vneck: 'a V-neck', lapel: 'lapels', none: 'no collar' };

export const hasOwnFeatures = (garment: string) => garment in FEATURES;
export const PIECE_QUESTION: [Piece, string][] = [['top', 'Shirt or top'], ['coat', 'Jacket or coat'], ['onepiece', 'Dress or coverall'], ['bottom', 'Pants or shorts'], ['skirt', 'Skirt']];
export const SLEEVE_QUESTION: [SleeveAnswer, string][] = [['Short', 'Short'], ['3/4', 'Three-quarter'], ['Long', 'Long'], ['None', 'None']];
export const NECK_QUESTION: [NeckAnswer, string][] = [['collar', 'Folded collar'], ['mandarin', 'Mandarin (stand-up)'], ['round', 'Round neck'], ['vneck', 'V-neck'], ['lapel', 'Lapels'], ['none', 'No collar']];
// Garments with no sleeve or collar need no such question.
export const needsSleeve = (p: Piece) => p === 'top' || p === 'coat' || p === 'onepiece';
export const needsNeck = needsSleeve;

// Rank the garments in `available` (catalog names). Ties keep catalog order. Garments of another piece are dropped, so an empty list means nothing close exists.
export function closestMatches(a: Answers, available: string[], limit = 4): Match[] {
  const out: Match[] = [], order = new Map<string, number>();
  for (const g of new Set(available)) {
    order.set(g, order.size);
    const f = FEATURES[g]; if (!f || f.piece !== a.piece) continue;
    const why: string[] = [`It is a ${PIECE_QUESTION.find(p => p[0] === f.piece)![1].toLowerCase()}`];
    let score = 10;
    if (needsSleeve(a.piece)) {
      if (f.sleeves.includes(a.sleeve)) { score += 4; why.push(`comes with ${a.sleeve.toLowerCase()} sleeves`); } else why.push(`sleeves differ (${f.sleeves.join(', ').toLowerCase()} here)`);
      if (f.necks.includes(a.neck)) { score += 5; why.push(`has ${WORD[a.neck]}`); } else why.push(`neckline differs (${f.necks.map(n => WORD[n]).join(' or ')} here)`);
    }
    out.push({ garment: g, score, why });
  }
  return out.sort((x, y) => y.score - x.score || order.get(x.garment)! - order.get(y.garment)!).slice(0, limit);
}

// Garment names of a catalog tree (category -> families), in display order.
export function catalogNames(catalog: { families: { id?: string }[] }[]): string[] {
  const out: string[] = [];
  for (const c of catalog) for (const f of c.families) if (f?.id) out.push(f.id);
  return out;
}
