// src/pages/client/design-studio/designSerialization.js
//
// Single serialization/deserialization contract for a customer design.
//
// Why this exists: before this file, studio_config was built inline at three
// separate call sites in DesignStudio.jsx (saveDesign, orderThis, the 30s
// autosave debounce) — each producing a slightly different shape (one
// hardcoded pocketType:'left_chest', only orderThis captured
// frontOverlays/backOverlays, autosave and saveDesign only ever captured the
// currently-visible face). Reading back was just as inconsistent: the
// sessionStorage path (INIT_CFG) never re-applied saved canvas overlays at
// all, only the DB-draft path did, and only when sessionStorage was empty.
//
// DesignState (the canonical shape, matches what customers actually design):
//   { name, category, garment, fit, sleeve, colors, patterns, patternParams,
//     details, overlays, frontOverlays, backOverlays }
//
// serializeDesign(cfg, overlaysBundle) -> plain object safe to
//   JSON.stringify into sessionStorage / order_drafts.studio_config /
//   orders.studio_config.
// deserializeDesign(raw) -> { cfg, overlays, frontOverlays, backOverlays },
//   never throws, always returns a fully-defaulted cfg.

import { normalizeLook, DEFAULT_LOOK } from './fabricLooks';
import { resolveSleeve, resolveFit, LEGACY_GARMENT } from './garmentCatalog';
import { startColors } from './colorRules';
import { get3DCapabilities } from './garmentCapabilities';
import { assetFor, templateIdFor, templateKeyById } from './garmentAssets';
import { photoFamilies } from './designGallery';
import { normalizeDetails } from './garmentDetails';
import { normalizeCustom } from './customGarment';
import { setCustomSpec } from './garmentPaths';
import { savedDesignName } from '../../../utils/designName';
import { parsePrintWidth } from './print/printSpec.ts';
import { bakedAssetForDesign, assetRefFor, cleanAssetRef, cleanPanelArt } from './studioAssets';

export function cleanPrintSizes(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const [id, v] of Object.entries(raw).slice(0, 200)) { const w = parsePrintWidth(v); if (w != null && /^[\w-]{1,64}$/.test(id)) out[id] = w; }
  return out;
}

// A gallery photo id is kept only while the design is on a family that photo opens (reference, never geometry): designGallery.photoFamilies.
const inspirationFor = (id, garment) => (typeof id === 'string' && photoFamilies(id).includes(garment) ? id : null);

export const DEFAULT_CFG = {
  name: '',
  category: 'School Uniform',
  garment: null,
  fit: 'male',
  sleeve: 'Short',
  colors:   startColors('#FFFFFF'), // a new design starts plain white, like uncut stock, so folds and trims read (colorRules.ts)
  patterns: { body:'solid', collar:'solid', sleeve:'solid', pocket:'solid' },
  patternParams: {},
  details: {}, // pockets, buttons, closures (garmentDetails.js): only changes from the template
};

// Account draft label (order_drafts.label, max 120): the customer's own design name when set,
// otherwise the older "<garment> — <category>" form. Every save (manual, autosave, Order) uses this one rule.
export function draftLabel(cfg) {
  return (savedDesignName(cfg) || [cfg?.garment, cfg?.category].filter(Boolean).join(' — ')).slice(0, 120);
}

// Legacy producers wrote garmentType/sleeveType alongside garment/sleeve (the
// backend and several read-only consumers — OrderDetail/Orders/Dashboard —
// key off garmentType in older records). Every serialized object still
// carries both so nothing that already reads studio_config.garmentType
// breaks; garment/sleeve remain the canonical field this module reads back.
function withLegacyAliases(cfg) {
  return {
    ...cfg,
    garmentType: cfg.garment,
    sleeveType:  cfg.sleeve,
    collarType:  null, // Design Studio has no separate collar-style picker
    pocketType:  null, // Design Studio has no separate pocket-type picker
  };
}

// ── serializeDesign ──────────────────────────────────────────────────────
// cfg: the live editor state (garment/fit/sleeve/colors/patterns/patternParams/name).
// overlaysBundle: { overlays, frontOverlays, backOverlays } — plain Fabric
//   JSON arrays already exported by the caller (this module doesn't touch
//   Fabric/canvas APIs, keeping it framework-agnostic and testable).
// previewPng: optional data-URL, only ever set by orderThis().
// sleeveR and waistband are only meaningful on a model with that separate part; elsewhere they would be stale leftovers.
const OPTIONAL_ZONES = ['sleeveR', 'waistband'];
const dropUnsupportedZones = (colors, garment, sleeve, fit) => {
  const zones = garment ? (get3DCapabilities(garment, fit, sleeve) as any).zones ?? [] : [];
  return Object.fromEntries(Object.entries(colors).filter(([k]) => !OPTIONAL_ZONES.includes(k) || zones.includes(k)));
};

export function serializeDesign(cfg, overlaysBundle = {}, previewPng) {
  const { overlays = [], frontOverlays = [], backOverlays = [] } = overlaysBundle;
  setCustomSpec(cfg.garment, cfg.custom);
  const fit = cfg.garment ? resolveFit(cfg.garment, cfg.fit) : (cfg.fit ?? DEFAULT_CFG.fit);
  const sleeve = resolveSleeve(cfg.garment, cfg.sleeve ?? DEFAULT_CFG.sleeve);
  const photoBase = !!assetFor(cfg.garment, sleeve, 'front', fit);
  const out = withLegacyAliases({
    name:          cfg.name ?? '',
    category:      cfg.category ?? DEFAULT_CFG.category,
    garment:       cfg.garment ?? null,
    fit,
    sleeve,
    colors:        dropUnsupportedZones({ ...DEFAULT_CFG.colors,   ...cfg.colors }, cfg.garment, sleeve, fit),
    patterns:      photoBase ? { ...DEFAULT_CFG.patterns } : { ...DEFAULT_CFG.patterns, ...cfg.patterns },
    patternParams: photoBase ? {} : { ...cfg.patternParams },
    details:       normalizeDetails(cfg.details, cfg.garment ?? null, sleeve, fit),
    overlays,
    frontOverlays,
    backOverlays,
  });
  // Customer-entered print widths (cm) per overlay layer id, for production print files. Only usable numbers are kept.
  const ps = cleanPrintSizes((cfg as any).printSizes);
  if (Object.keys(ps).length) (out as any).printSizes = ps;
  if (normalizeLook((cfg as any).fabricLook) !== DEFAULT_LOOK) (out as any).fabricLook = normalizeLook((cfg as any).fabricLook);
  // Canonical template identity: photo-base id or registered vector-template id for (garment, sleeve, fit), else null.
  out.templateId = out.garment ? templateIdFor(out.garment, out.sleeve, out.fit) : null;
  out.inspirationId = inspirationFor(cfg.inspirationId, out.garment);
  // Build-your-own shape (customGarment.js), clamped; only a custom garment carries one.
  const custom = normalizeCustom(cfg.custom, out.garment);
  if (custom) out.custom = custom;
  // Baked-asset identity (studioAssets.ts): written only for a garment that has one, so every other record keeps its old shape.
  const savedRef = cleanAssetRef(cfg), baked = bakedAssetForDesign({ ...out, assetId: savedRef?.assetId }, { front: frontOverlays, back: backOverlays });
  const assetRef = baked ? (savedRef?.assetId === baked.id ? savedRef : assetRefFor(baked)) : null;
  if (assetRef) Object.assign(out, assetRef);
  // Panel artwork exists only for a garment with baked panels; any other record keeps its old shape.
  const panelArt = baked ? cleanPanelArt((cfg as any).panelArt) : null;
  if (panelArt) (out as any).panelArt = panelArt;
  if (previewPng) out.previewPng = previewPng;
  return out;
}

// ── deserializeDesign ────────────────────────────────────────────────────
// raw: a JSON string, a plain object, or null/undefined — from
//   sessionStorage, order_drafts.studio_config (already decoded by
//   OrderDraftController::latest()), or an order's studio_config.
// Never throws. Missing/partial/malformed input all resolve to a fully
// defaulted, safe-to-render DesignState.
export function deserializeDesign(raw) {
  let sc = null;
  if (raw && typeof raw === 'object') {
    sc = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try { sc = JSON.parse(raw); } catch { sc = null; }
  }
  if (!sc || typeof sc !== 'object') sc = {};

  // A saved templateId wins over garment/sleeve/fit so a reload resolves the exact saved template; unknown ids are ignored.
  const tk = typeof sc.templateId === 'string' ? templateKeyById(sc.templateId) : null;
  if (tk) sc = { ...sc, ...tk };
  const garment = LEGACY_GARMENT[sc.garment ?? sc.garmentType] ?? sc.garment ?? sc.garmentType ?? DEFAULT_CFG.garment;
  const cfg = {
    name:          sc.name ?? DEFAULT_CFG.name,
    category:      sc.category ?? DEFAULT_CFG.category,
    // garment/sleeve are canonical; garmentType/sleeveType are the legacy
    // aliases older saved records (or the backend's own copy) may carry.
    garment,
    fit:           garment ? resolveFit(garment, sc.fit) : (sc.fit ?? DEFAULT_CFG.fit),
    sleeve:        resolveSleeve(garment, sc.sleeve ?? sc.sleeveType ?? DEFAULT_CFG.sleeve),
    colors:        { ...DEFAULT_CFG.colors,   ...(sc.colors   && typeof sc.colors   === 'object' ? sc.colors   : {}) },
    patterns:      { ...DEFAULT_CFG.patterns, ...(sc.patterns && typeof sc.patterns === 'object' ? sc.patterns : {}) },
    patternParams: { ...(sc.patternParams && typeof sc.patternParams === 'object' ? sc.patternParams : {}) },
  };
  (cfg as any).printSizes = cleanPrintSizes(sc.printSizes);
  (cfg as any).fabricLook = normalizeLook(sc.fabricLook);
  cfg.custom = normalizeCustom(sc.custom, cfg.garment);
  setCustomSpec(cfg.garment, cfg.custom); // the shape must be known before its paths are read (details below, any preview)
  cfg.details = normalizeDetails(sc.details, cfg.garment, cfg.sleeve, cfg.fit);
  cfg.inspirationId = inspirationFor(sc.inspirationId, cfg.garment);
  const savedAsset = cleanAssetRef(sc);
  if (savedAsset) Object.assign(cfg, savedAsset);
  if (assetFor(cfg.garment, cfg.sleeve, 'front', cfg.fit)) {
    cfg.patterns = { ...DEFAULT_CFG.patterns };
    cfg.patternParams = {};
  }

  const asArray = v => Array.isArray(v) ? v : [];
  // Older saves only ever wrote a single `overlays` (whichever face was
  // active at save time) — fall back to it for both faces so a pre-contract
  // draft still restores its content onto the front face instead of
  // silently going blank.
  const overlays      = asArray(sc.overlays);
  const frontOverlays = asArray(sc.frontOverlays).length ? asArray(sc.frontOverlays) : overlays;
  const backOverlays  = asArray(sc.backOverlays);

  const panelArt = bakedAssetForDesign(cfg as any, { front: frontOverlays, back: backOverlays }) ? cleanPanelArt(sc.panelArt) : null;

  return { cfg, overlays, frontOverlays, backOverlays, panelArt };
}
