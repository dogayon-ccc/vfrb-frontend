// Fit rule: only male / female / unisex are offered; a combo with no fit is hidden whenever a real fit exists.
export const withoutFitless = <T extends { fit?: string | null }>(combos: T[]): T[] =>
  combos.some(c => c.fit) ? combos.filter(c => c.fit) : combos;
