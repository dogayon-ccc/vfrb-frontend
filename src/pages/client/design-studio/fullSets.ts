// VFRB full sets: a ready top and bottom pair. Each half is an ordinary panel garment and stays separately editable.
export interface FullSet { id: string; name: string; who: string; category: string; top: Half; bottom: Half }
export interface Half { garment: string; fit: 'male' | 'female' | 'unisex'; sleeve?: 'Short' | 'Long' }

const set = (id: string, name: string, who: string, category: string, top: Half, bottom: Half): FullSet => ({ id, name, who, category, top, bottom });
const t = (garment: string, fit: Half['fit'], sleeve?: Half['sleeve']): Half => ({ garment, fit, sleeve });

export const FULL_SETS: FullSet[] = [
  set('office-blazer', 'Double-breasted office set', 'Women', 'Corporate', t('Double-Breasted Blazer', 'female'), t('Ankle Trousers', 'female')),
  set('office-keyhole', 'Notch-neck blouse and trousers', 'Women', 'Corporate', t('Keyhole Blouse', 'female'), t('Ankle Trousers', 'female')),
  set('office-scarf', 'Scarf blouse and pencil skirt', 'Women', 'Corporate', t('Scarf-Tie Blouse', 'female'), t('Midi Pencil Skirt', 'female')),
  set('office-vest', 'Vest blouse and pencil skirt', 'Women', 'Corporate', t('Vest Blouse', 'female'), t('Midi Pencil Skirt', 'female')),
  set('polo-men', 'Polo and slacks', 'Men', 'Corporate', t('Polo Shirt', 'male', 'Short'), t("Men's Slacks", 'male')),
  set('scrub-women', 'Scrub set', 'Women', 'Medical / Scrubs', t('Scrub Top', 'female', 'Short'), t('Jogger Scrub Pants', 'unisex')),
  set('scrub-men', 'Scrub set', 'Men', 'Medical / Scrubs', t('Scrub Top', 'male', 'Short'), t('Jogger Scrub Pants', 'unisex')),
  set('work-men', 'Utility work set', 'Men', 'Industrial / Work', t('Utility Shirt', 'male', 'Long'), t('Pants', 'unisex')),
  set('school', 'School polo set', 'Unisex', 'School Uniform', t('Polo Shirt', 'unisex', 'Short'), t('Pants', 'unisex')),
];
