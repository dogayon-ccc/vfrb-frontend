// src/pages/client/design-studio/garmentCatalog.js
//
// THE canonical garment catalog. Before this file, "which garments exist" was answered by
// cross-referencing four separate places by hand: dsShared.js's CATS (category -> garment
// names) and SLEEVE_OPTS (garment -> sleeve list), garmentPaths.js's BASE_PATHS (which
// garments actually have a 2D definition), and garmentCapabilities.js's get3DCapabilities()
// (which garments have a real GLB, and what that model supports). Adding or checking a
// garment meant knowing to look in all four. This file assembles those into ONE structure;
// none of the underlying facts change — this is consolidation, not new data. CATS/SLEEVE_OPTS/
// FIT_GARMENTS in dsShared.js are now derived from CATALOG (see bottom of that file) so
// nothing that already imports them from there needs to change.
//
// Hierarchy: CATEGORY -> FAMILY (a garment name; "T-Shirt", "Polo Shirt", ...) -> FIT (male/
// female, only for families with a real multi-fit 3D model) -> STYLE (a sleeve length). A
// family's fit/style options and 3D status are read once, here, from the real capability data
// — never guessed, never invented for a garment that doesn't have it.
import { photoFits, assetFor, templateIdFor, vectorFits } from './garmentAssets';
import { glbSlotFor, slotLive, slotEditable3D, CAP3D } from './glbSlots';
import { BASE_PATHS, getGarmentPaths } from './garmentPaths';
import { get3DCapabilities, fitsFor, sleeves3DFor, has3DModel, has3DFor } from './garmentCapabilities';
import { uvBakedAssetFor } from './studioAssets';
import { realTrimFor, colorsForGarment } from './colorRules';
import { bakedCombosFor } from './studioAssets';
import { DERIVED_FAMILIES, DERIVED_BY_NAME, REMOVED_GARMENT, SUPERSEDED_DERIVED } from './derivedFamilies';
import { CUSTOM_GARMENTS, CUSTOM_TOP, CUSTOM_BOTTOM, CUSTOM_SKIRT, PARAM_FAMILIES, isParametric, normalizeCustom } from './customGarment';

// Category -> its garments, in display order. Source: the VFRB interview's garment list
// (unchanged from the previous CATS in dsShared.js — moved, not altered).
// PE/Sports removed per VFRB_ENGINEERING_CONSTITUTION.md ("Target categories" list / "NO
// SPORTS / PE CATEGORY") — it is a hard-locked business rule, not a style choice. 'Track
// Pants' had a real 2D path (garmentPaths.js) but appeared in no other category, so it is
// dropped from the catalog along with it rather than invented a new home to keep it visible.
const BASE_CATEGORY_DEFS = [
  { id: 'School Uniform',      icon: 'school',      garments: ['Polo Shirt', 'Round Neck', 'Pants', 'Shorts', 'Skirt', 'Pleated Skirt'] },
  { id: 'Corporate',           icon: 'corporate',   garments: ['Polo Shirt', 'Button-Down', 'Blouse', 'Blazer', 'Collarless Blazer', 'Mandarin Collar', 'T-Shirt', 'Dress', 'Notched Sheath Dress', 'Keyhole Belted Dress', 'V-Neck Button Jacket', 'Scarf-Tie Blouse', 'Double-Breasted Blazer', 'Keyhole Blouse', 'Vest Blouse', 'Ankle Trousers', 'Pants', 'Skirt'] },
  { id: 'Medical / Scrubs',    icon: 'medical',     garments: ['Scrub Top', 'Mandarin Wrap Tunic', 'Jogger Scrub Pants', 'Lab Coat', 'Lab Coverall', 'Pants'] },
  { id: 'Hospitality / Service', icon: 'hospitality', garments: ['Mandarin Collar', 'Mandarin Wrap Tunic', 'V-Neck Button Jacket', 'Button-Down', 'Polo Shirt', 'Blouse', 'Dress', 'Keyhole Belted Dress', 'Pants', 'Skirt'] },
  { id: 'Industrial / Work',   icon: 'industrial',  garments: ['Utility Shirt', 'Button-Down', 'Polo Shirt', 'T-Shirt', 'Lab Coverall', 'Pants', 'Shorts'] },
];
// Derived families join their category after its own garments (the picker groups them under "From reference").
// Rebuilt parametric families (customGarment PARAM_FAMILIES) join their category the same way.
const CATEGORY_DEFS = BASE_CATEGORY_DEFS.map(c => ({ ...c, garments: [...c.garments, ...Object.entries(PARAM_FAMILIES).filter(([, f]) => f.category === c.id).map(([name]) => name),
  ...DERIVED_FAMILIES.filter(d => d.category === c.id && !SUPERSEDED_DERIVED.has(d.id)).map(d => d.name)] }));

// Sleeve styles VFRB really offers per garment. One row to edit if the client adds a style; every consumer reads FAMILIES.
const SLEEVE_OPTS = {
  'Polo Shirt': ['Short', 'Long'],
  'T-Shirt': ['Short'],
  'Round Neck': ['Short', 'Long'],
  'Mandarin Collar': ['Short', 'Long'],
  'Button-Down': ['Short', 'Long'],
  'Scrub Top': ['Short'],
  'Lab Coat': ['Long'],
  'Lab Coverall': ['Long'],
  'Blazer': ['Long'],
  'Collarless Blazer': ['Long', 'Short'],
  'Blouse': ['Short'],
  'Dress': ['Short'],
  'Notched Sheath Dress': [],
  'V-Neck Button Jacket': ['Long'],
  'Utility Shirt': ['Long'],
  'Scarf-Tie Blouse': [],
  'Keyhole Blouse': [],
  'Vest Blouse': [],
  'Ankle Trousers': [],
  'Double-Breasted Blazer': [],
  'Mandarin Wrap Tunic': ['Short'],
  'Keyhole Belted Dress': [],
  'Pants': [], 'Shorts': [], 'Skirt': [], 'Pleated Skirt': [], 'Jogger Scrub Pants': [],
  // Build your own (customGarment.js): the top offers every sleeve the generator draws, including none.
  [CUSTOM_TOP]: ['Short', 'Sleeveless', 'Long'], [CUSTOM_BOTTOM]: [], [CUSTOM_SKIRT]: [],
  // A derived template is one traced outline: its sleeve is part of the shape, not a style choice.
  ...Object.fromEntries(DERIVED_FAMILIES.map(d => [d.name, []])),
  ...Object.fromEntries(Object.entries(PARAM_FAMILIES).map(([name, f]) => [name, f.sleeves ?? []])),
};

// Garment names retired as duplicates: 'School Polo' was an exact copy of 'Polo Shirt'; 'V-Neck Shirt' duplicated 'Scrub Top'. Old saved designs still carry the name.
// Removed derived pieces (derivedFamilies REMOVED_GARMENT) open their nearest authored template.
export const LEGACY_GARMENT = { 'School Polo': 'Polo Shirt', 'V-Neck Shirt': 'Scrub Top', ...REMOVED_GARMENT };

// Every distinct garment name across all categories, in first-seen order (a name can appear in
// more than one category — e.g. "Polo Shirt" is both School Uniform and Corporate — it's the
// same family either way, not a duplicate to invent apart).
// Build-your-own garments are families too (sleeve, fit and pieces resolve the same way) but belong to no category: the picker offers them
// as its own first card, never inside a category list.
const FAMILY_NAMES = [...new Set([...CATEGORY_DEFS.flatMap(c => c.garments), ...CUSTOM_GARMENTS, ...DERIVED_FAMILIES.filter(d => SUPERSEDED_DERIVED.has(d.id)).map(d => d.name)])];

// One entry per family: everything real and verified about it, nothing guessed.
const FAMILIES = Object.fromEntries(FAMILY_NAMES.map(name => {
  const has2D = !!BASE_PATHS[name] || isParametric(name);
  const cap = get3DCapabilities(name);
  const styles = SLEEVE_OPTS[name] ?? [];
  // supported: real GLB, matches this session's verified list (T-Shirt). partial: real GLB but
  // an approximate/incomplete region mapping (Polo, per garmentCapabilities.js's own
  // `regionAccuracy: 'approximate'`). none: no real GLB — 2D-only, honestly labelled as such,
  // never a fake preview.
  const baked = bakedCombosFor(name); // flat panels with matching 3D: such a family is always offered, even if traced or 2D-only otherwise
  const status3D = !cap.supported ? (baked.length ? 'partial' : 'none') : cap.regionAccuracy?.startsWith('approx') ? 'partial' : 'supported';
  // A family's supported zones, at its default (first) style — the real per-style zone set
  // (zonesFor(name, sleeve) in dsShared.js) can differ by sleeve length for a couple of
  // garments; this is the catalog-level summary, not a replacement for that per-style check.
  const sampleZones = has2D ? Object.entries(getGarmentPaths(name, styles[0] ?? 'Short'))
    .filter(([k, v]) => ['body', 'collar', 'sleeveL', 'sleeveR', 'pocket'].includes(k) && v)
    .map(([k]) => (k === 'sleeveL' || k === 'sleeveR' ? 'sleeve' : k)) : [];
  return [name, {
    id: name,
    displayName: name,
    has2D,
    // A fit with a registered vector template (Scrub Top unisex) is offered too: it is the sketch "Start from scratch" opens.
    fits: [...new Set([...(cap.supported ? fitsFor(name) : photoFits(name)), ...vectorFits(name), ...baked.map(c => c.fit)])],
    styles,
    defaultStyle: styles[0] ?? null,
    sleeves3D: cap.supported ? sleeves3DFor(name) : [], // styles any 3D model of this family has (any fit); per-selection checks use sleeves3DFor(name, fit)
    status3D,
    // A GLB counts as verified only when its capability entry carries an explicit `verification: { method, date }` record. None do today.
    verified3D: !!cap.supported && !!cap.verification,
    model3D: cap.supported ? cap.model : null,
    zones: [...new Set(sampleZones)],
    patterns: cap.supported ? (cap.patterns?.ids ?? []) : null, // null = no 3D pattern constraint known; 2D pattern list (dsShared.PATTERNS) still applies
    supportsText: cap.supported ? !!cap.text : null,
    supportsLogo: cap.supported ? !!cap.logo : null,
    frontBack: cap.supported ? !!cap.frontBack : null,
    derived: !!DERIVED_BY_NAME[name] && !baked.length, // outline traced from a reference model and no panel editor
  }];
}));

// The full CATEGORY -> FAMILY tree, for browsing UI.
export const CATALOG = CATEGORY_DEFS.map(cat => ({
  id: cat.id,
  icon: cat.icon,
  families: cat.garments.map(name => FAMILIES[name]),
}));

// Flat lookup by garment name, for anything that already has a name and just wants its facts
// (badges, validation) without walking the category tree.
export const FAMILY_BY_NAME = FAMILIES;

// Which half of a uniform set a family is. Full-body garments (Lab Coverall) never join a set.
export const PIECE_OF = {
  'Polo Shirt': 'top', 'T-Shirt': 'top', 'Round Neck': 'top', 'Mandarin Collar': 'top', 'Button-Down': 'top', 'Scrub Top': 'top', 'Lab Coat': 'top',
  'Blouse': 'top', 'V-Neck Button Jacket': 'top', 'Utility Shirt': 'top', 'Scarf-Tie Blouse': 'top', 'Keyhole Blouse': 'top', 'Vest Blouse': 'top', 'Ankle Trousers': 'bottom', 'Double-Breasted Blazer': 'top', 'Mandarin Wrap Tunic': 'top', 'Blazer': 'top', 'Collarless Blazer': 'top',
  'Pants': 'bottom', 'Shorts': 'bottom', 'Skirt': 'bottom', 'Pleated Skirt': 'bottom', 'Jogger Scrub Pants': 'bottom',
  [CUSTOM_TOP]: 'top', [CUSTOM_BOTTOM]: 'bottom', [CUSTOM_SKIRT]: 'bottom',
  ...Object.fromEntries(DERIVED_FAMILIES.filter(d => d.role).map(d => [d.name, d.role])),
  ...Object.fromEntries(Object.entries(PARAM_FAMILIES).map(([name, f]) => [name, f.role])),
};
export const pieceOf = garment => PIECE_OF[garment] ?? null;
// A dress or coverall is the whole uniform: no matching piece is offered or needed ("Dress Slacks" is a bottom, never one).
export const isCompleteOutfit = garment => !!garment && !pieceOf(garment) && /\b(dress|coverall)\b/i.test(garment) && !/slack|pant|trouser|skirt|short/i.test(garment);
export const COMPLETE_OUTFIT = 'Complete outfit';

// Browse facets, derived from the same facts (never a second list to keep in step): what kind of piece a family is, and who its fits are
// for. Gender is a filter and a recommendation, never a restriction: a family with a unisex sketch (or no fit at all) is for anyone.
export const PIECE_FACETS = [['top', 'Tops'], ['bottom', 'Trousers & shorts'], ['skirt', 'Skirts'], ['onepiece', 'Dresses & one-piece']];
export const GENDER_FACETS = [['female', "Women's"], ['male', "Men's"], ['unisex', 'Unisex']];
export function pieceFacet(garment) {
  const role = pieceOf(garment);
  if (!role) return 'onepiece';
  return role === 'bottom' && /skirt/i.test(garment) ? 'skirt' : role;
}
export function genderFacets(fam) {
  const fits = fam?.fits ?? [];
  const derivedFit = DERIVED_BY_NAME[fam?.id]?.fit ?? PARAM_FAMILIES[fam?.id]?.fit;
  const set = new Set(derivedFit ? [derivedFit] : fits.filter(f => f === 'male' || f === 'female'));
  if (!derivedFit && (!fits.length || fits.includes('unisex') || fits.length === 1)) set.add('unisex');
  return set;
}
// Families that complete a set with this garment (a top's bottoms, a bottom's tops), the browsed category's first. None for a one-piece.
export function counterpartsFor(garment, category = null) {
  const role = pieceOf(garment);
  if (!role) return [];
  const want = role === 'top' ? 'bottom' : 'top';
  const all = [...new Map(CATALOG.flatMap(c => c.families).map(f => [f.id, f])).values()].filter(f => pieceOf(f.id) === want && f.has2D);
  const home = new Set((CATALOG.find(c => c.id === category)?.families ?? []).map(f => f.id));
  return [...all.filter(f => home.has(f.id)), ...all.filter(f => !home.has(f.id))];
}

export function familyFor(garment) {
  return FAMILIES[garment] ?? null;
}

// The one place that decides which sleeve value a design may carry. A family with no sleeve styles (Pants / Shorts / Skirt)
// carries `null` — never a stale value from the previously selected garment, and never an invented 'Short'. A family with styles
// keeps the current sleeve when it is one of them, otherwise falls back to its real default. Blank designs (no garment) pass through.
export function resolveSleeve(garment, sleeve) {
  const fam = FAMILIES[garment];
  if (!fam) return sleeve ?? null;
  if (fam.styles.length === 0) return null;
  return fam.styles.includes(sleeve) ? sleeve : fam.defaultStyle;
}

// Fit is only meaningful for a family whose 3D model ships several fits. Everything else carries `null`, so a fit left over from
// a previous garment can never reach a save, an order, or the 3D loader.
export function resolveFit(garment, fit) {
  const fam = FAMILIES[garment];
  if (!fam || fam.fits.length < 2) return null;
  return fam.fits.includes(fit) ? fit : fam.fits[0];
}

// The one place a garment change is applied to a design, so sleeve and fit are always re-resolved against the NEW garment.
// `next` may carry a sleeve/fit request (from a photo design); both are validated, never trusted.
export function applyGarment(cfg, garment, next = {}) {
  const fam = FAMILIES[garment];
  if (!fam) return { ...cfg, garment: garment ?? null };
  const sleeve = resolveSleeve(fam.id, next.sleeve ?? (fam.styles.includes(cfg.sleeve) ? cfg.sleeve : null));
  let fit = resolveFit(fam.id, next.fit ?? cfg.fit);
  // A fit carried over from another garment (not asked for) must not land the new garment on a variant with neither a photo base nor a
  // 3D model when another fit has one (e.g. the default 'male' on Mandarin Collar / Short, whose real variant is the female tunic).
  const real = f => !!assetFor(fam.id, sleeve, 'front', f) || has3DModel(fam.id, sleeve, f);
  if (!next.fit && fit && fam.id !== cfg.garment && !real(fit)) fit = fam.fits.find(real) ?? fit;
  const photoBase = !!assetFor(fam.id, sleeve, 'front', fit);
  // Only a real garment trim gets its own colour; otherwise the collar keeps following the base colour (colorRules.js).
  const colors = cfg.colors && fam.id !== cfg.garment ? colorsForGarment(cfg.colors, realTrimFor(cfg.garment, cfg.sleeve, cfg.fit), realTrimFor(fam.id, sleeve, fit)) : cfg.colors;
  return {
    ...cfg,
    ...(colors ? { colors } : {}),
    category: next.category ?? cfg.category,
    garment: fam.id,
    sleeve,
    fit,
    ...(photoBase ? { patterns: {}, patternParams: {} } : {}),
    // The gallery photo a design was opened from; any other garment drops it so a design never claims the wrong photo.
    inspirationId: next.inspirationId ?? (fam.id === cfg.garment ? cfg.inspirationId ?? null : null),
    // Spec shape (build-your-own or a rebuilt family): kept while the garment stays the same, clamped; any other garment carries none.
    custom: isParametric(fam.id) ? normalizeCustom(next.custom ?? (fam.id === cfg.garment ? cfg.custom : null), fam.id) : null,
  };
}

// Neighbour family within the same category, for Previous/Next browsing. dir: -1 or 1. Wraps.
export function neighborFamily(category, garment, dir) {
  const cat = CATALOG.find(c => c.id === category) ?? CATALOG[0];
  const list = cat.families;
  const i = list.findIndex(f => f.id === garment);
  if (list.length === 0) return null;
  const next = list[(((i < 0 ? 0 : i) + dir) % list.length + list.length) % list.length];
  return next;
}

// The Studio's 3D label for one design (garment, sleeve, fit, inspiration), always from has3DFor. No model is verified yet.
// 3D capability of a design: verified | approx | none. has3DFor decides whether a model renders; only a verification record makes it verified.
export const cap3D = d => (has3DFor(d) ? (resolveTarget(d.garment, d.sleeve, d.fit)?.edit3D ? 'verified' : 'approx') : 'none');
export const label3D = d => CAP3D[cap3D(d)];

// ONE answer to "what exactly does (garment, sleeve, fit, face) resolve to": family + variant (2D asset id) + zones + 3D + honest status.
// Gallery, Studio, Order Wizard and both Order Detail pages read this instead of re-deriving it. Status says 'verified' only for a GLB with a verification record.
export function resolveTarget(garment, sleeve, fit, face = 'front') {
  const fam = FAMILIES[garment];
  if (!fam) return null;
  const s = resolveSleeve(garment, sleeve), f = resolveFit(garment, fit);
  const asset = assetFor(garment, s, face, f);
  const exactGlb = asset && slotLive(glbSlotFor(asset.id)) ? glbSlotFor(asset.id).file : null; // the photo base's own garment-only GLB
  const sleeve3D = fam.status3D !== 'none' && (!s || sleeves3DFor(garment, f).includes(s));
  const panel3D = !!uvBakedAssetFor(garment, s, f); // flat-panel asset: its own approximate 3D
  const edit3D = exactGlb ? slotEditable3D(glbSlotFor(asset.id)) : sleeve3D && fam.verified3D; // full 3D editing: verified GLBs only
  return {
    family: fam.id, sleeve: s, fit: f, face, assetId: asset?.id ?? null, templateId: templateIdFor(garment, s, f), photo: !!asset,
    zones: asset ? asset.zones : fam.zones, limitations: asset?.limitations ?? [],
    glb: exactGlb ?? (sleeve3D ? get3DCapabilities(garment, f, s).model : null),
    glbSlot: asset ? glbSlotFor(asset.id) : null, // reserved path for a future garment-only GLB of this exact photo base; never implies a model exists
    glbSrc: exactGlb, // the exact GLB of this photo base, only while its slot is live
    glbStatus: asset ? (glbSlotFor(asset.id)?.state ?? 'none') : 'none',
    edit3D, label3D: edit3D ? CAP3D.verified : sleeve3D || exactGlb || panel3D ? CAP3D.approx : null, // anything not verified stays read-only
    status: statusFor({ editable2D: fam.has2D || !!asset, has3D: sleeve3D || !!exactGlb || panel3D, verified3D: edit3D }),
  };
}

// The status taxonomy, in one place: reference < editable-2d < 2d-3d-approx < 2d-3d (verified). `verified3D` must come from a recorded verification, never from a guess.
export function statusFor({ editable2D, has3D, verified3D }: any) {
  if (!editable2D) return 'reference';
  if (!has3D) return 'editable-2d';
  return verified3D ? '2d-3d' : '2d-3d-approx';
}
