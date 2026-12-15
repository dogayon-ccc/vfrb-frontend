// Registry of Blender-authored garments whose 2D panels are baked into the 3D model (tier 'uv-baked'). Pure data: no three.js, no DOM.
export const UV_BAKED_TIER = 'uv-baked' as const;
export type AssetRights = 'rights_pending' | 'approved';

export interface UvBakedPart { node: string; colorKey: string; fallbackKey?: string; detail?: string; span?: number } // span: model units per texture, so the weave has one size on every part
export interface UvBakedAsset {
  id: string; version: string; garment: RegExp; sleeve: string; fits: readonly string[];
  glb: string; glbSha256: string; manifest: string; mappingSha256: string; mappingVersion: string;
  rights: AssetRights; xMirror: boolean;
  panelSvg: Record<'front' | 'back', { url: string; sha256: string }>;
  frames: Record<'front' | 'back', { x0: number; x1: number; y0: number; y1: number }>;
  transform: { rotation: [number, number, number]; scale: number; position: [number, number, number] };
  parts: readonly UvBakedPart[]; limitations: readonly string[];
  shade?: Record<'front' | 'back', string>; // grey relief from the mesh normals, multiplied over the flat pieces
  lrSwap?: boolean; // the _l part sits on the wearer's right, so labels are swapped for display only (colour keys never change)
  slug: string; exactOutline?: boolean; cloth?: boolean; // exactOutline: panel SVG needs no tidy-up; cloth: GLB carries fold, wrinkle and stitch data
}

const BASE = '/studio-assets/scrub-top-pilot01';

// VFRB's own T-shirt (tools/make-tee.mjs builds the files; node tools/make-tee.mjs --check proves they match).
function tee(cut: 'mens' | 'womens' | 'long', fits: string[], sha: { glb: string; manifest: string; front: string; back: string }, halfW: number, [body, sleeve, band]: number[]): UvBakedAsset {
  const dir = `/studio-assets/tee-${cut}`, frame = { x0: -halfW, x1: halfW, y0: -0.732, y1: 0.807 };
  return {
    id: `vfrb.tee.${cut}`, version: '1.0.0', slug: 't-shirt', garment: /^t.?shirt$/i, sleeve: 'Short', fits,
    glb: `${dir}/tee.glb`, glbSha256: sha.glb, manifest: `${dir}/mapping_manifest.json`, mappingSha256: sha.manifest, mappingVersion: '1.0.0',
    rights: 'approved', xMirror: true, exactOutline: true, cloth: true,
    panelSvg: { front: { url: `${dir}/panels_front.svg`, sha256: sha.front }, back: { url: `${dir}/panels_back.svg`, sha256: sha.back } },
    frames: { front: frame, back: frame },
    transform: { rotation: [0, 0, 0], scale: 0.745, position: [0, -0.03, 0] },
    parts: [
      { node: 'body', colorKey: 'body', span: body },
      { node: 'sleeve_l', colorKey: 'sleeve', span: sleeve },
      { node: 'sleeve_r', colorKey: 'sleeveR', fallbackKey: 'sleeve', span: sleeve },
      { node: 'neck_band', colorKey: 'collar', fallbackKey: 'body', span: band },
    ],
    limitations: ['preview shape drawn by the VFRB project: not a production pattern', 'no size or real-world calibration', 'artwork does not cross a seam'],
  };
}

// VFRB's authored bottoms: panels derived from each GLB's own triangles (node tools/bake/bake-asset.mjs <name> <glb> --check proves the files match).
interface Authored { shade?: boolean; id: string; dir: string; garment: RegExp; slug: string; sha: { glb: string; manifest: string; front: string; back: string }; frames: UvBakedAsset['frames']; scale: number; y: number; parts: UvBakedPart[]; limitations?: string[]; sleeve?: string; fits?: string[] }
function authored(a: Authored): UvBakedAsset {
  const base = `/studio-assets/${a.dir}`, file = (n: string) => `${base}/${n}`;
  return {
    id: a.id, version: '1.0.0', garment: a.garment, sleeve: a.sleeve ?? '', fits: a.fits ?? ['unisex'], slug: a.slug,
    glb: file(`${a.dir}.glb`), glbSha256: a.sha.glb, manifest: file('mapping_manifest.json'), mappingSha256: a.sha.manifest, mappingVersion: '1.0.0',
    rights: 'rights_pending', xMirror: true, exactOutline: true, lrSwap: true, ...(a.shade ? { shade: { front: file('shade_front.png'), back: file('shade_back.png') } } : {}),
    panelSvg: { front: { url: file('panels_front.svg'), sha256: a.sha.front }, back: { url: file('panels_back.svg'), sha256: a.sha.back } },
    frames: a.frames, transform: { rotation: [0, 0, 0], scale: a.scale, position: [0, a.y, 0] }, parts: a.parts,
    limitations: ['pilot garment: source licence not confirmed', 'base size only', 'orthographic design panels from the 3D mesh, not factory sewing patterns', 'left/right orientation not yet confirmed in a browser', ...(a.limitations ?? [])],
  };
}
// Meshy-exported single meshes, split by plane into approximate parts (tools/bake/derive-single-mesh.mjs). No pocket, fly or seam geometry.
const MESHY_LIMITS = ['generated mesh: parts are plane cuts, so colour edges are approximate', 'no pocket, fly or seam geometry: use printed Trims'];
const PANTS_PILOT = authored({
  shade: true, id: 'vfrb.pants-meshy.pilot01', dir: 'pants-meshy-pilot01', garment: /^pants$/i, slug: 'pants', limitations: MESHY_LIMITS,
  sha: { glb: '6a3e5d7f6c873d2e6ccb21ddac5f963cebf50d57f493171bd5d45609e15b780f', manifest: '57171ffb628fb1b7c5c87a900cdfe1a55729f615360c5b53db355370593428c6', front: '8585cd8450dd823c0aaaaf5e23b89bfc9514320e5794b2c1951a3045f96bef1b', back: '51fae5a14f668c569d42726e23154986839886772f1c9614d91a853684cfd5ce' },
  frames: { front: { x0: -0.51069, x1: 0.51533, y0: -0.95036, y1: 1.08713 }, back: { x0: -0.5156, x1: 0.51069, y0: -0.95036, y1: 1.08713 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
// Short-sleeve Meshy tops: armhole is a straight slanted cut, and the pieces are laid apart in the flat view only (3D keeps the garment shape).
const TOP_LIMITS = ['armhole is a straight slanted cut, so the sleeve cap and shoulder seam are approximate', 'pieces are laid apart in the flat view only'];
const SLEEVES: UvBakedPart[] = [{ node: 'sleeve_l', colorKey: 'sleeve' }, { node: 'sleeve_r', colorKey: 'sleeveR', fallbackKey: 'sleeve' }];
const POLO_PILOT = authored({
  shade: true, id: 'vfrb.polo-meshy.pilot01', dir: 'polo-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt', sleeve: 'Short', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '9df98877f52f81444fb8f7ec9791c7370b748ebe0d72bc4ac04fef1c9616abfd', manifest: '25d5bf76ea9d33c7719acc86e74757d2ba0070c4ac8d981a3473200d57bf9328', front: 'c0287c7ae279abf4e0fa77d710713402dea2f09c8c0ae7c82aa67df573e5ae4a', back: '5b6533ee12db91e92773a30136dd03ae9bf885ffdae4ecc5a89ab2c3aeaac905' },
  frames: { front: { x0: -0.96396, x1: 0.96759, y0: -0.95025, y1: 1.04644 }, back: { x0: -0.96759, x1: 0.964, y0: -0.95053, y1: 1.04644 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_MALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-male-meshy.pilot01', dir: 'polo-male-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '502c46abbffb71fa2a0afa646b853eed7f6bd2ecb88047b5a75d2526c4e9cc7f', manifest: '3b09268710caaa5b3c6a33bcc74cf457bc52eb72e645700ceb086c1c2256afee', front: '362d8e9476bf5fb2e26915a4703190dd2005f39258e0296c430803a455123829', back: '334eb4c9b8d2ab7ff0bb8ef918725980bfec0a78d4426c5da1332c425ddb4871' },
  frames: { front: { x0: -0.94016, x1: 0.94558, y0: -0.94963, y1: 1.04786 }, back: { x0: -0.94558, x1: 0.94016, y0: -0.94961, y1: 1.04786 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-female-meshy.pilot01', dir: 'polo-female-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '383902aa2d4f8bbee49564e613a73e2d16ca2b30898b7401b6e7cced5932055e', manifest: '9f12653382c183eacd3889d27c3e0634c6df5a79851d5b8edb46e32b657c1851', front: 'c5ecb943e926a674a8f970197307a05bccde65a73dbd12990721b4d60088ee26', back: 'a9098ed1e4d3009a4cc19e95c23b49d0d886ccac1cca28f39f4d312f60337599' },
  frames: { front: { x0: -0.96207, x1: 0.96789, y0: -0.9401, y1: 1.04717 }, back: { x0: -0.96761, x1: 0.96207, y0: -0.9401, y1: 1.04717 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-short-female-meshy.pilot01', dir: 'mandarin-short-female-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'cap sleeve and band collar are part of the body panel: no separate collar piece'],
  sha: { glb: '5631e440b13c18a868b5b3bfde10fa5db0c4125bf1b0532107be32ed7cab58d7', manifest: '9f91a289f725816cebce3dcac5a9b1a8b6cc7d94fd28b25e4d8deb71040d37f0', front: '6ff8a34af51178c70c0404ed6966f75c21d66772c54d149aa00fe2d9b0c843bc', back: '858c12b7b8bfaa5bc8386d9ba0c9654079d93e8455e711bde61e416002c78c39' },
  frames: { front: { x0: -0.70529, x1: 0.7049, y0: -0.61954, y1: 0.61946 }, back: { x0: -0.70524, x1: 0.70541, y0: -0.61921, y1: 0.61946 } }, scale: 0.8, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-short-female-meshy.pilot01', dir: 'roundneck-short-female-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'd24913b9a5aeb81f2063910be2734ee7bc28b13071c2b95fadfdf906cbbccb49', manifest: 'f48ff992a19ac99abaeb06c0f073f982d9db67c92e472ebdbef5dc33cf9e6c62', front: '2c474bdbc833d84dc51f6bb3e37210dea11682ea1b7c102d49eb34f0511a3de1', back: 'a004153c1414530c826501b5a184e063a1dc3f54e0011e671f50f7e9172b45fc' },
  frames: { front: { x0: -0.58451, x1: 0.58467, y0: -0.38882, y1: 0.38852 }, back: { x0: -0.58451, x1: 0.58467, y0: -0.38882, y1: 0.38852 } }, scale: 1.29, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_LONG_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-long-female-meshy.pilot01', dir: 'buttondown-long-female-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-female', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '5110d6be40e80fa489935f896b6f11654b604829773b9effd7cae1fc54691dd5', manifest: '7d606c4eeaa74f079bd27a32cbbd61d26b1ea9213b107c7d2ac1184301e0fdf6', front: '8bf8680197119990a4e578ac111b818e8f90769d582acb296257643b6a441574', back: 'ebd271970afba79fb33af94e2f48891853ef50516262aff653185e9cb13dfa16' },
  frames: { front: { x0: -0.6479, x1: 0.648, y0: -0.41391, y1: 0.4138 }, back: { x0: -0.64789, x1: 0.648, y0: -0.41391, y1: 0.4138 } }, scale: 1.2, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const DRESS_BIR_PILOT = authored({
  shade: true, id: 'vfrb.dress-bir-meshy.pilot01', dir: 'dress-bir-meshy-pilot01', garment: /^dress$/i, slug: 'dress-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: cap sleeves and stand collar are cut from the one mesh, so the collar stays part of the body panel'],
  sha: { glb: '32508b430404ca1a3c350f06961177b009449947f1640caac21086d292b6854f', manifest: '3b80faf2b8a3c11e07e12faa2240dee6fde999314f6c76cd05644197dceb5a62', front: '72a807244b6f26ac07329c9e7870366bcee70ca944e857336410b59ca65cbb73', back: '52f629a7bed3ecbffeff3c60df2a8dd69a7445dfd8c6469b039176e047f538a7' },
  frames: { front: { x0: -0.70875, x1: 0.71267, y0: -0.95073, y1: 0.94727 }, back: { x0: -0.71238, x1: 0.70875, y0: -0.95076, y1: 0.94727 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const DRESS_MATERNITY_PILOT = authored({
  shade: true, id: 'vfrb.dress-maternity-meshy.pilot01', dir: 'dress-maternity-meshy-pilot01', garment: /^maternity tunic dress$/i, slug: 'dress-maternity-female', sleeve: '3/4', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: short sleeves are cut from the one mesh; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: 'feca76207c1b101f63062bb03a16fde6cd76a14051ebc5016d963956e02c5101', manifest: '0007effabfd1a60abe354f90a0db69e714dd2f6b9f9cfb68450826c78751032a', front: '479fbd9a20ed1030688c135522ff02f1d7c58e45d657b12b295fb4e374190e88', back: 'c0dc2292a0ea3f21b3cec9ab1d256803f5262a212af94d53dbd1df33008db71f' },
  frames: { front: { x0: -0.80291, x1: 0.80694, y0: -0.95083, y1: 0.94717 }, back: { x0: -0.80694, x1: 0.80291, y0: -0.95105, y1: 0.94717 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BARONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.barong-male-meshy.pilot01', dir: 'barong-male-meshy-pilot01', garment: /^barong shirt$/i, slug: 'barong-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar and placket stay part of the body panel; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: '3cdc1a355bb971a8953bba452d670d3fa675e939e561b55ec5f2e657bd2fc489', manifest: 'db266125ce4a1c7358d597ef40881d0f30387f901e75b7a90c7efe724090dbbd', front: '33e09932c1ff2e32d79c75c32451bac89bf2eb59ba5086a707a24d338cbf0492', back: 'c4cb7868292932a80fb8e571a97f7922a118d0495fd54ca40da6fcea0588fdf5' },
  frames: { front: { x0: -1.11395, x1: 1.118, y0: -0.95027, y1: 0.94719 }, back: { x0: -1.11777, x1: 1.114, y0: -0.95042, y1: 0.94719 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const TWOTONE_MALE_PILOT = authored({
  shade: true, id: 'vfrb.twotone-male-meshy.pilot01', dir: 'twotone-male-meshy-pilot01', garment: /^two-tone shirt$/i, slug: 'twotone-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar and placket stay part of the body panel; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: 'aa5a95430d6ecd5f423d4a1966650c11dd431bd48c437e06c7de391046eb28d2', manifest: '9c038b3bb8324bfa223ba97ebc511db38610c488d4676ee0e23dbb62c94a4b7e', front: '356b82aeaf51bf02105d7ec8cd88d53b259bd2c17d939e9de0204f3f0c26c894', back: '4499e8cbf781860884ba9022ea3c638dc795a89ae43537aa7ac87c2959dd5eba' },
  frames: { front: { x0: -1.03001, x1: 1.04247, y0: -0.94867, y1: 0.94733 }, back: { x0: -1.04231, x1: 1.03018, y0: -0.94899, y1: 0.94733 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SLACKS_MALE_PILOT = authored({
  shade: true, id: 'vfrb.slacks-male-meshy.pilot01', dir: 'slacks-male-meshy-pilot01', garment: /^men's slacks$/i, slug: 'slacks-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, 'Meshy free-plan source with a planar-projected UV; waistband cut by plane'],
  sha: { glb: '499c0b2c402412f0073b9b174162161eaf07f74efa3a75bfc4aca528e21bbfe9', manifest: '6d895b8a88f324bc89b6b06c007c9df8b817e02522b2a236683be42ada987841', front: '038fe3ac71ce1e7406932bf04e7bbf7a538e0e27dcdb01f85191133962bf215d', back: 'af28a1c428b3c2ea64bbe54ac7cfc153670359c2b9206654643d66de1b9f06fd' },
  frames: { front: { x0: -0.89008, x1: 0.89408, y0: -0.95123, y1: 1.08768 }, back: { x0: -0.89408, x1: 0.89008, y0: -0.95123, y1: 1.08768 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const JACK_MALE_PILOT = authored({
  shade: true, id: 'vfrb.jack-male-meshy.pilot01', dir: 'jack-male-meshy-pilot01', garment: /^jack shirt$/i, slug: 'jack-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve work shirt: collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'e5233e53c758f6203c85f1941c81d7eca65b8ec8a167b4d7cd88ecdbbcdffccf', manifest: '6bf23e1a095bd8eec1c5095962f557cf6236250907d6efee69790ccec55bec6d', front: '3e212a0ec6f860c2dba36c4d4202ca7d54c4abf1ec6f61af0c962e78bd6fe7a0', back: 'e2a523294af62f8d526b157383516a507bb0f7893f57f2a5cdd04044cc695ae9' },
  frames: { front: { x0: -1.10154, x1: 1.10151, y0: -0.95, y1: 0.95 }, back: { x0: -1.10151, x1: 1.10133, y0: -0.95, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const ASYMBLOUSE_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.asymblouse-female-meshy.pilot01', dir: 'asymblouse-female-meshy-pilot01', garment: /^asymmetric collar blouse$/i, slug: 'asymblouse-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve blouse: asymmetric collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'b16242fc570b101f2bd7ad5bd07a9050a86d127d4cb7512b3c0b50319e5e56da', manifest: 'f87d36a63cc53f6a4e0ae13165602e356183ccec7355c15338d348150663382c', front: '4227328a1468193de27e684ebca7961261f77d547b6f974c6912923019ebc339', back: 'b42ab94008b757722c35d36beab52285531caf0657a438531e2aa7f6ad18664e' },
  frames: { front: { x0: -1.09378, x1: 1.09393, y0: -0.95017, y1: 0.95001 }, back: { x0: -1.09377, x1: 1.09401, y0: -0.94999, y1: 0.95001 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BLOUSE_PILOT = authored({
  shade: true, id: 'vfrb.blouse-meshy.pilot01', dir: 'blouse-meshy-pilot01', garment: /^blouse$/i, slug: 'blouse', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '2dcbe938cafed0bfd4fea9e1a37fde7bdcda6efe05b73b15ecf9af1d37fd0f58', manifest: '7fc1e2dd79467c5fc8cd15edd4b4b07208a770853be2cf7956a888d0a13725c1', front: '9872bb9e21b3dddfffad7c57f7ff1327cf299cea3b00d5615d12ccbd265e02c3', back: '815040c95b4c0953bc7025d74b66a6064453d8fd748b3150c29f45b78fddc885' },
  frames: { front: { x0: -1.02637, x1: 1.03067, y0: -0.95056, y1: 0.94677 }, back: { x0: -1.03063, x1: 1.02667, y0: -0.95056, y1: 0.94677 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SCRUB_LIMITS = [...MESHY_LIMITS, ...TOP_LIMITS, 'the V-neck is the mesh\'s own shape: no neck band, pocket or seam geometry, so use printed Trims'];
const SCRUB_WOMEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-meshy.pilot01', dir: 'scrub-top-women-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women', sleeve: 'Short', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: 'f1536bc34d7ad46d1eb8d518badccf3e0d4da14b6a84d2ac98d250268b687106', manifest: '9056b6dbcd9c4ac74854e180f3efb2e48e46c85aac7a7f95902208620e67f109', front: '5c248cc813c686c64f0cab4b3369f6b017c86ef914399f25ba5443dab71ad06d', back: '40b69e22187e49253dd20eb393cdd4dd5daef2c71b62838b62ef95123638efc9' },
  frames: { front: { x0: -0.79417, x1: 0.79433, y0: -0.69564, y1: 0.93585 }, back: { x0: -0.79417, x1: 0.79433, y0: -0.69568, y1: 0.93585 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_MEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-men-meshy.pilot01', dir: 'scrub-top-men-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-men', sleeve: 'Short', fits: ['male'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '638d3bfce3d97ee09663de76b2331dc90fc530110a60578ab271a272348511b4', manifest: '5611c516a8aa11ff6b34b742d2c3b3e6df6ea31a5e4e0e7c63d2bd7a54df376c', front: 'ab7c0e51b4091ff16cfcc74788f657ebf3fca463c3c1a3a49376ad2afea8715c', back: 'd28c2692884fd5180d02ad504d36fbebadea605c61371b54f61e9f8cf7127c79' },
  frames: { front: { x0: -0.81861, x1: 0.81855, y0: -0.72725, y1: 0.96725 }, back: { x0: -0.81855, x1: 0.81861, y0: -0.72698, y1: 0.96725 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_3Q_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-3q-meshy.pilot01', dir: 'scrub-top-women-3q-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women-3q', sleeve: '3/4', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '1325e7faa2887ba107a262998be7cecbb659965427171e0371e10a8b423e7691', manifest: '67fa5adabf6d92b31bbc982339cc03a26e9d0a4efde40b3d9d758e73617789e4', front: 'c3c428e009cca94879322388288b0228ed66f576fc7bdc377ebba7d93e6093e8', back: '302db8974cd8613762a66d23109b2481602ddbce4c104e51a2cbd87acea790ec' },
  frames: { front: { x0: -0.92133, x1: 0.92636, y0: -0.9506, y1: 1.18752 }, back: { x0: -0.92655, x1: 0.92133, y0: -0.95043, y1: 1.18752 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BLAZER_LONG_PILOT = authored({
  shade: true, id: 'vfrb.blazer-long-meshy.pilot01', dir: 'blazer-long-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '7bfd93c1dc4b67726afc5fdc995e788500b81467e097e3e4beb3fd39b88ef5d0', manifest: 'af05159dfb5d73bb9ac32acf8a60593dddfaf6896f2339e5cc7cad328fec2354', front: '3566b92bcb1d676a341b1e0475cec5816ab0a52e42397ea1ca5362f23814fe6a', back: '0a27ae3902e93b4ce4f2281a4d0e5c8186646b4dcf0d38ce2066b8cdcbce62c6' },
  frames: { front: { x0: -0.94175, x1: 0.94548, y0: -0.95119, y1: 0.94814 }, back: { x0: -0.94556, x1: 0.94197, y0: -0.95119, y1: 0.94814 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BLAZER_3Q_PILOT = authored({
  shade: true, id: 'vfrb.blazer-3q-meshy.pilot01', dir: 'blazer-3q-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-3q', sleeve: '3/4', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'aebebf86d08c09013488f1c71332964ebf350886b7c6e94c1fc3b0beb9c4c961', manifest: '5d67699f589fb2ce5426ea84818de990466324be4e66a18c6ce5c1cb621a6c0e', front: '6e306208b8e0733aa79b0954f9431e0005e7391caf7cd702919e08c49be730b8', back: 'f2add91aea823af03e9e6ce91ac425a4e48bd5e56a03ee2af7a4b724d9ade9e8' },
  frames: { front: { x0: -1.0397, x1: 1.04438, y0: -0.9506, y1: 0.9414 }, back: { x0: -1.04438, x1: 1.03977, y0: -0.9506, y1: 0.9414 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_LONG_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-long-meshy.pilot01', dir: 'collarless-blazer-long-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b392c4373916e22265acadd9f437723d6976dc263119d8e4feaf9533a36b8cca', manifest: '8b4a200423171f0355485c58898c642e9ff33fa0ce3e5696f95a9a24b310d7fd', front: '46f393b2121fdd6aabcc323d2787e1da7d866317e8115609da111ea98897d969', back: '884ebd4be14ef907bbe54da98cfc421b6f461e181f374bb19482751a5f5a12d2' },
  frames: { front: { x0: -0.91504, x1: 0.91894, y0: -0.95071, y1: 0.94689 }, back: { x0: -0.91886, x1: 0.91517, y0: -0.95045, y1: 0.94689 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const LABCOAT_PILOT = authored({
  shade: true, id: 'vfrb.lab-coat-long-meshy.pilot01', dir: 'lab-coat-long-meshy-pilot01', garment: /^lab coat$/i, slug: 'lab-coat-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'd88bbd38f7e0e68c892426ad01fbf0bb8d85669db1371b2644eff2cdc3940a0b', manifest: '6994a80d7704cfb4074b33295b433cd574b3be96c59925c22192f464561cc651', front: '8e1741045207307c2f90564223f4d4ce6dfdda90a15a04e9259f11c47ca59c26', back: 'c4903c82cc3c2819797e8f31b92f29d7a59938e614a18cf990b71dd024ea5aae' },
  frames: { front: { x0: -0.70126, x1: 0.70697, y0: -0.95117, y1: 0.9475 }, back: { x0: -0.70666, x1: 0.70126, y0: -0.95117, y1: 0.9475 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-meshy.pilot01', dir: 'collarless-blazer-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b695cfc3f05ea02593712ac49d133fe184d371650d1260494752ac4cb024a8c4', manifest: 'a5f67ad9f8ced6301e46ede5c2b2fb016b0d140932cbbad332016d0c99268052', front: '33e421a43492d7affd9e4814f36d36570890267eca8e98f13547037516813126', back: 'b13c15ed5824762fc2ebc8e8a82ef152cc31b8ff2b2d6e45e8c19436b3d4ddd2' },
  frames: { front: { x0: -1.10622, x1: 1.11133, y0: -0.94878, y1: 0.94604 }, back: { x0: -1.1111, x1: 1.10622, y0: -0.9489, y1: 0.94604 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SHORTS_PILOT = authored({
  shade: true, id: 'vfrb.shorts-meshy.pilot01', dir: 'shorts-meshy-pilot01', garment: /^shorts$/i, slug: 'shorts', limitations: MESHY_LIMITS,
  sha: { glb: '72e8f8909ee0d89c2a6b05d6744443e6c2536b7007e95cba56d0d2a93de1ff36', manifest: '4e9bbbf48fb03a65c988c57950c4cfe1e4cb8d5380843423e1d6679f2e8249cb', front: '93164173da6d9b70d9e350d2074731d7f16f5801f3a3d99dbfe2e04d1cf61af5', back: '9b409b5913e1a2ac5afb8276333eb791e3fcef5895912d728a8eb590c782ce66' },
  frames: { front: { x0: -0.93592, x1: 0.94388, y0: -0.93819, y1: 1.07661 }, back: { x0: -0.94321, x1: 0.936, y0: -0.93819, y1: 1.07661 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const SKIRT_SCHOOL_PILOT = authored({
  shade: true, id: 'vfrb.skirt-school-meshy.pilot01', dir: 'skirt-school-meshy-pilot01', garment: /^pleated skirt$/i, slug: 'pleated-skirt', limitations: MESHY_LIMITS,
  sha: { glb: '34e0602942f06cee8d9db8e15ae3cf2eb59c047f761aef3704a0ae8b3adbf057', manifest: '1e23fdf3721c37d19cbd669a2a49ff2433c434396efb9a44b1065b7c29e91b74', front: 'adcf006365fc4d7ccff91f24464612f3a07751b743689bfda85f5e2de1ee7ef7', back: '17cfebf1f601f834cc97615423f0e8b9de761a51784aebebc46465b0a049deae' },
  frames: { front: { x0: -0.94616, x1: 0.94917, y0: -0.64885, y1: 0.77931 }, back: { x0: -0.94945, x1: 0.94616, y0: -0.64896, y1: 0.77931 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const JOGGER_PILOT = authored({
  id: 'vfrb.pants-jogger.pilot01', dir: 'pants-jogger-pilot01', garment: /^jogger scrub pants$/i, slug: 'jogger-scrub-pants',
  sha: { glb: '08de23c116f62fb01c014349e81a9147b78b5b976cb7c2148b6d1b2adb993405', manifest: '1f4ec832d704e98f7cafa8c9b4ac6999f8962870f48bbee7b1a40558a53e321c', front: '42d1c83266cc340977d4a2183ac621a12a19310ef1133f5c7e0f96dbaa52c17f', back: 'ba20a4ece2212dd8bb26e7499241b4ebe87f0e2108b2ee746f46c0783cb6f19d' },
  frames: { front: { x0: -0.44462, x1: 0.44462, y0: -0.88, y1: 0.94999 }, back: { x0: -0.44462, x1: 0.44462, y0: -0.88, y1: 0.94999 } }, scale: 0.528, y: -0.0685,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }, { node: 'cuffs', colorKey: 'cuffs', fallbackKey: 'body' },
    { node: 'side_pockets', colorKey: 'sidePockets', fallbackKey: 'body', detail: 'sidePockets' }, { node: 'drawstring', colorKey: 'drawstring', fallbackKey: 'waistband' }],
});
const SKIRT_PILOT = authored({
  id: 'vfrb.skirt-pencil.pilot01', dir: 'skirt-pencil-pilot01', garment: /^skirt$/i, slug: 'skirt',
  sha: { glb: '0911eb2882d825f5c2f3ded7cdfb4eedda4b355b556282d814f83c92d0600561', manifest: 'bcf4d920e11f94217bb3cfd256e8c74d925f5390b89f4e9782c071bb82d43852', front: '9dba5781e81d5fab426d40b65bedfdd54c522c4f8f1f0f44f7175b7e2e003d93', back: 'c3ebe90f754b25c5abe623f668252adf305a41f5ebaab3071d2563c09af0846a' },
  frames: { front: { x0: -0.50502, x1: 0.505, y0: -0.95, y1: 0.95002 }, back: { x0: -0.505, x1: 0.50502, y0: -0.95, y1: 0.95002 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});

// A fit is listed only for a GLB made for it: a source that serves several fits is 'unisex' alone (see docs/GLB_FIT_COVERAGE.md).
// The Meshy scrub tops come first, so they win over the hand-cut Blender one (kept only so designs saved on it still resolve).
export const UV_BAKED_ASSETS: readonly UvBakedAsset[] = [SCRUB_MEN_PILOT, SCRUB_WOMEN_PILOT, {
  id: 'vfrb.scrub-top.pilot01', version: '1.0.0', garment: /^scrub top$/i, sleeve: 'Short', fits: ['unisex'],
  glb: `${BASE}/scrub-top-pilot01.glb`, glbSha256: '3e76dea12dbdc39609e50ade0b0c8f4aa1952190411e9f175a33e86dc98728f7',
  manifest: `${BASE}/mapping_manifest.json`, mappingSha256: 'c59c80d7c7f9c7590a233b0a299a54774078022379a77216c938ee8941878bfa', mappingVersion: '1.0.0',
  rights: 'rights_pending', xMirror: true, slug: 'scrub-top',
  panelSvg: {
    front: { url: `${BASE}/panels_front.svg`, sha256: '5c3228212bf2b404d82ebb3f79fdb284be0acf3976c8b8d0220c8f163eb7afbc' },
    back: { url: `${BASE}/panels_back.svg`, sha256: 'd4d62bbf9398f6f1bde7c76f367f1a5833dc04e7e0ca16b8a07098f71b61496a' },
  },
  frames: {
    front: { x0: -0.61592, x1: 0.61855, y0: -0.72734, y1: 0.71677 },
    back: { x0: -0.615, x1: 0.61859, y0: -0.71988, y1: 0.72734 },
  },
  transform: { rotation: [0, 0, 0], scale: 0.7, position: [0, -0.054, 0] },
  parts: [
    { node: 'body', colorKey: 'body' },
    { node: 'sleeve_l', colorKey: 'sleeve' },
    { node: 'sleeve_r', colorKey: 'sleeveR', fallbackKey: 'sleeve' },
    { node: 'neck_band', colorKey: 'collar' },
    { node: 'chest_pocket', colorKey: 'pocket', detail: 'patchPocket' },
    { node: 'lower_pockets', colorKey: 'body', detail: 'lowerPockets' },
  ],
  limitations: ['pilot garment: source licence not confirmed', 'base size only', 'pocket side walls and the neck inside show the part colour, not artwork'],
}, tee('mens', ['male'], {
  glb: '28523a7c58288925731a2f19cea5469cd695721627703de5359be8b39a7e3d7a', manifest: 'e3b99023b352a5145f0b4df0609dcab942a7955b35afc8943c9541de4dd066f8',
  front: 'c0c2ed8cdd08b4c44000946f7077efbf2e9914d1f028ec026e4da400d7fe0794', back: '7badae2e893c5ece7e469f4b5e7d5e41cff2adaafcc36197950d9a8dede2f016',
}, 0.88402, [1.912, 0.776, 0.471]), tee('womens', ['female'], {
  glb: '141e24677049dab9156f9a7c23a8c39c2fa0795ac8b13c537f90751758abc643', manifest: '101fb70633a05721c0acf085cdd53a09a59f0f375cd12e7822c718f4f3e3c5f2',
  front: '884e4b7011d3728d2375b56545965cf34b3f215f13b45ee042e1b77ebc3d1d32', back: 'c55521a771f38b834171aca9e9a320f878a9a82735ab0a9590e18cb3da374806',
}, 0.77448, [1.714, 0.667, 0.514]),
// Long-sleeve crew neck for Round Neck. One unisex block: the catalog carries no fit for Long, so every fit opens it.
{ ...tee('long', ['unisex', 'male', 'female'], {
  glb: '3aaaef810aa5a3d5fe0d40a3353c0e73d95f7076714a7d06d855a34025af01dc', manifest: '4aa1720376908447e47413312ea95f545a6fa340f8412c146f8b57a67a621624',
  front: '55a495e34b17abe620a3d0b5f929cd515c7c02375082f35ec90f07db27a8d0f8', back: '0ecd56b6fb45feb15fdb4dc5fe365a9c4d6012a7caaef99205d82fd97b620210',
}, 1.2545, [1.912, 1.644, 0.471]), slug: 'round-neck', garment: /^round.?neck$/i, sleeve: 'Long' }, POLO_PILOT, POLO_MALE_PILOT, POLO_FEMALE_PILOT, MANDARIN_SHORT_FEMALE_PILOT, ROUNDNECK_SHORT_FEMALE_PILOT, BUTTONDOWN_LONG_FEMALE_PILOT, DRESS_BIR_PILOT, DRESS_MATERNITY_PILOT, BARONG_MALE_PILOT, TWOTONE_MALE_PILOT, SLACKS_MALE_PILOT, JACK_MALE_PILOT, ASYMBLOUSE_FEMALE_PILOT, BLOUSE_PILOT, COLLARLESS_PILOT, SCRUB_3Q_PILOT, BLAZER_LONG_PILOT, BLAZER_3Q_PILOT, COLLARLESS_LONG_PILOT, LABCOAT_PILOT, PANTS_PILOT, SHORTS_PILOT, SKIRT_SCHOOL_PILOT, JOGGER_PILOT, SKIRT_PILOT];

// Sleeve styles that open the flat-panel editor with matching 3D for this garment.
export const bakedSleevesFor = (garment: string, allowPending = pilotEnabled()): string[] =>
  UV_BAKED_ASSETS.filter(a => a.garment.test(garment) && (a.rights === 'approved' || allowPending)).map(a => a.sleeve);

// Assets with rights_pending are for staging only: they stay hidden from clients unless VITE_STUDIO_PILOT=1 is set at build time.
export const pilotEnabled = (): boolean => (import.meta as any).env?.VITE_STUDIO_PILOT === '1';

export function uvBakedAssetFor(garment: string | null | undefined, sleeve: string | null | undefined, fit?: string | null, allowPending = pilotEnabled()): UvBakedAsset | null {
  if (!garment) return null;
  const a = UV_BAKED_ASSETS.find(x => x.garment.test(garment) && x.sleeve === (sleeve ?? '') && (!fit || x.fits.includes(fit)));
  if (!a) return null;
  return a.rights === 'approved' || allowPending ? a : null;
}

// A design made in the classic editor (a reference photo, silhouette logos or text, or a fabric pattern) stays there, so none of it can vanish.
export interface DesignSignals { assetId?: string | null; inspirationId?: string | null; patterns?: Record<string, unknown> | null }
export type SilhouetteFaces = { front?: readonly unknown[] | null; back?: readonly unknown[] | null } | null | undefined;
export const usesClassicEditor = (d: DesignSignals, faces?: SilhouetteFaces): boolean =>
  !!d.inspirationId || !!faces?.front?.length || !!faces?.back?.length || Object.values(d.patterns ?? {}).some(p => !!p && p !== 'solid' && p !== 'none');

export function bakedAssetForDesign(d: DesignSignals & { garment?: string | null; sleeve?: string | null; fit?: string | null }, faces?: SilhouetteFaces, allowPending = pilotEnabled()): UvBakedAsset | null {
  const a = uvBakedAssetFor(d.garment, d.sleeve, d.fit, allowPending);
  if (!a) return null;
  return d.assetId === a.id || !usesClassicEditor(d, faces) ? a : null;
}

// Every fit and style of a garment that opens in the flat-panel editor in this build.
export function bakedCombosFor(garment: string, allowPending = pilotEnabled()): { fit: string; sleeve: string | null }[] {
  return UV_BAKED_ASSETS.filter(a => a.garment.test(garment) && (a.rights === 'approved' || allowPending)).flatMap(a => a.fits.map(fit => ({ fit, sleeve: a.sleeve || null })));
}

// Why a garment that has a flat-panel editor is open in the classic one, or where its flat-panel editor is. Null when nothing needs saying.
export function flatPanelNote(d: DesignSignals & { garment?: string | null; sleeve?: string | null; fit?: string | null }, faces?: SilhouetteFaces, allowPending = pilotEnabled()): string | null {
  if (!d.garment) return null;
  if (uvBakedAssetFor(d.garment, d.sleeve, d.fit, allowPending)) {
    if (bakedAssetForDesign(d, faces, allowPending)) return null;
    const why = d.inspirationId ? 'it was started from a template or reference photo' : (faces?.front?.length || faces?.back?.length) ? 'it has logos, text or shapes on the classic canvas' : 'it uses a pattern';
    return `This garment has a panel editor, but this design is in the standard editor because ${why}. Start a new design to use the panel editor.`;
  }
  const combos = bakedCombosFor(d.garment, allowPending);
  if (!combos.length) return null;
  const FIT: Record<string, string> = { male: 'Men', female: 'Women', unisex: 'Unisex' };
  const bySleeve = new Map<string, string[]>();
  for (const c of combos) bySleeve.set(c.sleeve ? `${c.sleeve} sleeve` : 'one length', [...(bySleeve.get(c.sleeve ? `${c.sleeve} sleeve` : 'one length') ?? []), FIT[c.fit] ?? c.fit]);
  const list = [...bySleeve].map(([sl, fits]) => `${[...new Set(fits)].join(', ')} (${sl})`).join('; ');
  return `The panel editor for ${d.garment} covers ${list}. This fit or style uses the standard editor.`;
}

export interface AssetRef { assetId: string; assetVersion: string; mappingHash: string }

export const assetRefFor = (a: UvBakedAsset | null): AssetRef | null => (a ? { assetId: a.id, assetVersion: a.version, mappingHash: a.mappingSha256 } : null);

const ID_RE = /^[\w.-]{1,80}$/, HASH_RE = /^[a-f0-9]{64}$/;

// Keeps a saved reference only when all three fields are well-formed; anything else is dropped so old or damaged records still load.
export function cleanAssetRef(raw: any): AssetRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const { assetId, assetVersion, mappingHash } = raw;
  return typeof assetId === 'string' && ID_RE.test(assetId) && typeof assetVersion === 'string' && ID_RE.test(assetVersion) && typeof mappingHash === 'string' && HASH_RE.test(mappingHash)
    ? { assetId, assetVersion, mappingHash } : null;
}

// False when the saved design was made against a different version or mapping than the one now shipped.
export const isAssetCurrent = (ref: AssetRef | null): boolean => !ref || UV_BAKED_ASSETS.some(a => a.id === ref.assetId && a.version === ref.assetVersion && a.mappingSha256 === ref.mappingHash);

// ── Panel artwork (customer text and logos placed on the baked garment's flat panels) ──
// Stored beside the design as `panelArt`, never in frontOverlays/backOverlays: those are positioned on the garment silhouette, these on the panel sheet.
export const PANEL_ART_MAX_OBJECTS = 40;
export const PANEL_ART_MAX_BYTES = 2_000_000;
export interface PanelArt { front: unknown[]; back: unknown[] }

const plainObjects = (a: any): unknown[] | null =>
  Array.isArray(a) && a.length <= PANEL_ART_MAX_OBJECTS && a.every(o => o && typeof o === 'object' && !Array.isArray(o)) ? a : null;

export const panelArtBytes = (art: PanelArt | null | undefined): number => (art ? JSON.stringify(art).length : 0);

// Accepts only {front: [...], back: [...]} of plain objects within the count and size caps; anything else (old, damaged, oversize) is dropped whole.
export function cleanPanelArt(raw: any): PanelArt | null {
  if (!raw || typeof raw !== 'object') return null;
  const front = plainObjects(raw.front ?? []), back = plainObjects(raw.back ?? []);
  if (!front || !back || (!front.length && !back.length)) return null;
  const art = { front, back };
  return panelArtBytes(art) <= PANEL_ART_MAX_BYTES ? art : null;
}
