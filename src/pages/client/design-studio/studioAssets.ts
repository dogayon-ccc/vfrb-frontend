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
  sha: { glb: '6a3e5d7f6c873d2e6ccb21ddac5f963cebf50d57f493171bd5d45609e15b780f', manifest: 'b57ea25dd13217f2b3d0f3c929f8a3030f0000461d9b8440d6ca3b8bbe28cbee', front: '377461c1448e9affcea0394094823b0b8a9932311a03f0343d326a502801f254', back: '2915c1382a9a23782776a561200dcde5f760513b9bc5f0aa643bcf1904c02a79' },
  frames: { front: { x0: -0.44509, x1: 0.44973, y0: -0.95036, y1: 0.97233 }, back: { x0: -0.45, x1: 0.44509, y0: -0.95036, y1: 0.97233 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
// Short-sleeve Meshy tops: the armhole is a straight slanted cut; the flat view shows the garment assembled and each piece is still selectable.
const TOP_LIMITS = ['armhole is a straight slanted cut, so the sleeve cap and shoulder seam are approximate', 'sleeves are separate panels, shown beside the body with a thin seam gap so the cut is visible'];
const SLEEVES: UvBakedPart[] = [{ node: 'sleeve_l', colorKey: 'sleeve' }, { node: 'sleeve_r', colorKey: 'sleeveR', fallbackKey: 'sleeve' }];
const POLO_PILOT = authored({
  shade: true, id: 'vfrb.polo-meshy.pilot01', dir: 'polo-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt', sleeve: 'Short', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: 'd94def7047b9490e538a0025d4c50595b05f0499ae7942aa200a96b84586b96c', manifest: 'e4fbf19d69a87f03f95d6a6ca3e839b1100046f42a453f6774a663d493f95c85', front: '65decae8bdc0098b8b9056bfa3555f37b9a1d5356db859ab971d4f6e12b493e4', back: 'b551740160ab684e8673fc4f770b06129d2fbcee0e26aec3e686edb73a8d99d7' },
  frames: { front: { x0: -0.94609, x1: 0.95106, y0: -0.95, y1: 1.18944 }, back: { x0: -0.55074, x1: 0.55024, y0: -0.95067, y1: 1.18944 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_MALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-male-meshy.pilot01', dir: 'polo-male-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '22a78859abc40b6b0d01a901b1d373f8f482f8ac661812363ad2b2fcf669382b', manifest: 'ae6483f7fbdcc5cac2a67d69288583be1a28380892299affadc97d5163ef5ca1', front: 'e539b6d3f2fdaac6e2493cb9cd3aca6fc4568d3ec686b8a28d6e5dbba6419a0a', back: 'b8c57ffe619c4c1556529d6052abfcb91a02c18a3dcdff778b7028c800d6ea22' },
  frames: { front: { x0: -1.01909, x1: 1.03486, y0: -0.94933, y1: 1.13986 }, back: { x0: -0.59715, x1: 0.59885, y0: -0.94963, y1: 1.13986 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-female-meshy.pilot01', dir: 'polo-female-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '19bdc60a1eaac30b8fdfd5f1f1dc3e0ed3c0a95c68dcdc40445bc866b96b836c', manifest: '1737186d48f243162ef14b9c71d3a468301300ba0a1f5cd536e70c706b96e276', front: '9dbbef089995a4d79e4082814353188b660be854c970a993fa86f8911b6cd270', back: 'a642d1d658cdf243940c2097616c26a1bb65b08eb9ebe093081574232df68d92' },
  frames: { front: { x0: -0.8624, x1: 0.86739, y0: -0.93993, y1: 1.22017 }, back: { x0: -0.50023, x1: 0.51977, y0: -0.93967, y1: 1.22017 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_FEMALE_LONG_PILOT = authored({
  shade: true, id: 'vfrb.polo-female-long-meshy.pilot01', dir: 'polo-female-long-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-female-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; placket and buttons stay part of the body'],
  sha: { glb: '919b3828420d0807a2760ce35aec9e4de5c99c61fd773c5cef3eb089d12a99dc', manifest: '4ed9e4c62369c02f4f01d61a92b592e4e37faa28c36ce6677f651d6a8fa04272', front: '3e820a71e493f8b9bc98a9aecef13edf72abaca7da0c1b56d1a445457b270d87', back: '2b84b614389878431f746b937bd1d79c51a6a08bda47a7e6cda53fc22b908a06' },
  frames: { front: { x0: -0.89348, x1: 0.90044, y0: -0.95005, y1: 1.22037 }, back: { x0: -0.53829, x1: 0.53807, y0: -0.89807, y1: 1.22037 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_MALE_LONG_PILOT = authored({
  shade: true, id: 'vfrb.polo-male-long-meshy.pilot01', dir: 'polo-male-long-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-male-long', sleeve: 'Long', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: 'b9ffdb41954308d63aeb40dc3a4fc7f8be4b4bc70372b8d5f714734b93ed91d3', manifest: '99b8cf57e6fbf9bbd9e07bd3e277753713f42f6bbaf3eb6af0149299949f2641', front: '5d2b488603822a4691ecf871267b13d2279ba268c6e9f03a9f6e62cda2785c36', back: '2c1c7a438ada7e300638e85cf8d63f4cca0a31af4cdcb9a57a1314f8424bb296' },
  frames: { front: { x0: -1.0598, x1: 1.04724, y0: -0.94933, y1: 1.23 }, back: { x0: -0.59839, x1: 0.59895, y0: -0.94933, y1: 1.23 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_UNISEX_LONG_PILOT = authored({
  shade: true, id: 'vfrb.polo-unisex-long-meshy.pilot01', dir: 'polo-unisex-long-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-unisex-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: '44d945bee431f63769f2325e7c358934b6d6d152128e961a7b57a24ab1a956c9', manifest: '897665afa8c32a9b69fc02c159fc3982a4f615d7ea9b3a41b0d42af03e21b230', front: 'e0fc90ef36f46b61f497db1930e1587b4babd7b59f9cf934f5e08ac48505c8b6', back: 'a457a85b52b798dabad2b46b850e137b6c98e136dc98c859ce7cfe3b008bea60' },
  frames: { front: { x0: -0.99158, x1: 0.96706, y0: -0.95, y1: 1.19965 }, back: { x0: -0.5803, x1: 0.59303, y0: -0.95, y1: 1.19965 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_UNISEX_SHORT_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-unisex-short-meshy.pilot01', dir: 'buttondown-unisex-short-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-unisex-short', sleeve: 'Short', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: '365b4ffe7fc7013f03b8c89c7f127d4841ea0b39f9b676b6fe7f2acf98b18d6c', manifest: 'df717098361cb50766da90e2145ec0dd66dae0d51c85c0eef2c63b93be3e15a8', front: '79fe88b7f98409beb4a332a74c25f959ca1e68c560d6937168452483c008295a', back: '378a2f357f3573654dbae2fc0facfa4c7f4f90bd90552b58b409df8f10d355e0' },
  frames: { front: { x0: -1.06523, x1: 1.02011, y0: -0.95, y1: 1.25965 }, back: { x0: -0.58764, x1: 0.60129, y0: -0.95, y1: 1.25965 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_UNISEX_LONG_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-unisex-long-meshy.pilot01', dir: 'buttondown-unisex-long-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-unisex-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: 'b3aba067153b76062f8595a498bf60fabf327b7d7f871b2a9d9778c9b93f0289', manifest: '0d2d095cf6c8e908383beb13b0117b24b017d92be45781a438fd22affcdf7ec7', front: 'f0e0df313d34c86bb310e0607d6f5603ff1375d86f0a12a0f1961525e9c45b46', back: 'b6c45ce318130e08e770e44d4c744c6e69212bce8c66ad52c468de733ceb52ef' },
  frames: { front: { x0: -1.03906, x1: 1.01042, y0: -0.94959, y1: 1.15 }, back: { x0: -0.57045, x1: 0.57288, y0: -0.94933, y1: 1.15 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_FEMALE_SHORT_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-female-short-meshy.pilot01', dir: 'buttondown-female-short-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-female-short', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: '5adc9772cd93a9be205951695affaa961f96d3329d8627e97f26018d16241792', manifest: '17cd969bb1dfdd37d02a8ab21b345cd6bccede48ec076575095d7c0bc15186ef', front: '4bdb22c0940bf16b57d1b78df55d7b9f3e2bb81abc7ab69500ee07486b31a3e9', back: '1b6ada2c144b8cc3dcb9b97d84c6e79c1cec292e10e470dc497dd8c310bb1382' },
  frames: { front: { x0: -1.05584, x1: 1.05159, y0: -0.95, y1: 1.285 }, back: { x0: -0.57467, x1: 0.57533, y0: -0.95, y1: 1.285 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_BLOUSE_SHORT_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-blouse-short-meshy.pilot01', dir: 'mandarin-blouse-short-meshy-pilot01', garment: /^mandarin blouse$/i, slug: 'mandarin-blouse-short', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: '8e4539bcfafbf0afc495d09d27fbb72a89bf4f88d71bbab1e481601b3b39234b', manifest: '373ca1cb4bcde406bedcf1310e1edcc3769d2a40e0960ee5df77ba7ba587d781', front: '42d2aadacfa4cff40b815c1574d5357416eac4c21ac6fdd78303b5ede0ae98f5', back: '464c505cc33a24551944b92856b3c134c07039ac5f0bca4f1f85ea510947e9e3' },
  frames: { front: { x0: -1.09329, x1: 1.08946, y0: -0.95, y1: 1.17977 }, back: { x0: -0.63276, x1: 0.63272, y0: -0.95, y1: 1.17977 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_BLOUSE_LONG_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-blouse-long-meshy.pilot01', dir: 'mandarin-blouse-long-meshy-pilot01', garment: /^mandarin blouse$/i, slug: 'mandarin-blouse-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut; buttons and closures stay part of the body'],
  sha: { glb: 'aad0ef8f605e22844a9baad7aa8d0ab216fb6c0a56a904ce21c1771c9f3a7748', manifest: '306f0b7499140dec4b290fbb7d37cf3d5c1df43c90a60ea2cfe1e23483683570', front: '839211d0b25db4d6cdd41126e1053ae570a75a35ada65a0bfe68436fd37b9cb2', back: '992ab877d373517b04c7f6ae9634c8a6818e7b500003a1f27b7fe7bfe0082cd0' },
  frames: { front: { x0: -0.99785, x1: 0.99998, y0: -0.94956, y1: 1.14493 }, back: { x0: -0.61714, x1: 0.61699, y0: -0.94995, y1: 1.14493 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SHIFT_DRESS_PILOT = authored({
  shade: true, id: 'vfrb.shift-dress-belted-meshy.pilot01', dir: 'shift-dress-belted-meshy-pilot01', garment: /^belted shift dress$/i, slug: 'belted-shift-dress', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'belt, neckline and flower detail stay part of the body'],
  sha: { glb: 'bbe03573cffeb43e407124aa9462849c8eaf28c1033d7e69809ad395e32d0286', manifest: 'eb5912b5b1c60d724c56e477b7024e5338e2b4ee3d4974300658aea064691da2', front: 'd9eb8243949bac15319b760cbafb2de07599f3f0d923f81e40964ad5219c647d', back: 'ac8b2d7202766a8be579e1e072d88646fd0f5defb1c6525f1e4999f787eda8b6' },
  frames: { front: { x0: -0.69198, x1: 0.59499, y0: -0.95014, y1: 0.94986 }, back: { x0: -0.35548, x1: 0.35719, y0: -0.95014, y1: 0.94986 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const MANDARIN_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-short-female-meshy.pilot01', dir: 'mandarin-short-female-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'the cap sleeve is short; the band collar is cut from the same mesh at its seam'],
  sha: { glb: 'bb3ee6a48c56e856bc1a261917d64d240ad090af4fedc83e5d2407e576db3579', manifest: '552fcde05d5bf482961e8a54b53ecfda9044d555e5d5cf5b7f2fd84db5156e6c', front: 'd1350cc8ab4955d3cab030ad1852ba421c8c5c3b0e1a4f8b5bc4e0851bc8ed9f', back: 'f552a21c56fb4de0e3bcaf1e9a5fef97490eb886f1933f28f8f9eecca07ea8df' },
  frames: { front: { x0: -0.62701, x1: 0.61433, y0: -0.61954, y1: 0.80266 }, back: { x0: -0.35863, x1: 0.36148, y0: -0.61951, y1: 0.80266 } }, scale: 0.8, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-short-female-meshy.pilot01', dir: 'roundneck-short-female-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '4726ea84e94dd82eff0224c5883f85c5f93a6524b2460d208c3327e09a4e8e2c', manifest: '1277b01912e18dc18ded127c6837d34aaed025f33c5b45b5392c78213b373f93', front: '71d608d0604a96286623a134bcb12c680dce7c5f5618c5615524b8d28021fc7f', back: 'd2ae5386ba199f10fc7e950dd8b7e2ba522ea4a4916c4f8c6f7622aebdd45e22' },
  frames: { front: { x0: -0.48224, x1: 0.48208, y0: -0.38882, y1: 0.38852 }, back: { x0: -0.28641, x1: 0.28632, y0: -0.38882, y1: 0.38852 } }, scale: 1.29, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_LONG_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-long-female-meshy.pilot01', dir: 'buttondown-long-female-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-female', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b4b55fd2ad7af9daf6b4c5ded6948b392e22e72ea3c0d2eb8462bafa09659661', manifest: 'af1606b7db19271d282edd335f7f476aab3bcdad48275a8017fc8cddf684478c', front: '52e3fa46d3e4706a58b5c150a619c2c57460e4a0189f6c8a5ee6d5e5dc49fc2b', back: '56171f946b4d9399dc826e10e96355b9b2506a72b231dd075347911008a89bf8' },
  frames: { front: { x0: -0.47748, x1: 0.4799, y0: -0.41392, y1: 0.5678 }, back: { x0: -0.23496, x1: 0.23504, y0: -0.4, y1: 0.5678 } }, scale: 1.2, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const DRESS_BIR_PILOT = authored({
  shade: true, id: 'vfrb.dress-bir-meshy.pilot01', dir: 'dress-bir-meshy-pilot01', garment: /^dress$/i, slug: 'dress-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: cap sleeves and stand collar are cut from the one mesh, so the collar stays part of the body panel'],
  sha: { glb: '32508b430404ca1a3c350f06961177b009449947f1640caac21086d292b6854f', manifest: '767b277574d4f337d852b737e6e87e2cc4bbe4e3cc084e480241ff60b08a23b0', front: '6e3ac050d51a5e8b85bbe138fe93e7d4ccaca8e0287a88299acff0d521fb7dfe', back: '913611ff380224474321a9b3b2bb85275c3a7d67503a6936df512d03ede4eec0' },
  frames: { front: { x0: -0.54475, x1: 0.54867, y0: -0.95073, y1: 0.94727 }, back: { x0: -0.54838, x1: 0.54475, y0: -0.95076, y1: 0.94727 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const LABCOVERALL_PILOT = authored({
  shade: true, id: 'vfrb.lab-coverall-meshy.pilot01', dir: 'lab-coverall-meshy-pilot01', garment: /^lab coverall$/i, slug: 'lab-coverall', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'garment-only coverall: collar, body, two sleeves and two legs are cut from the one mesh at the crotch and armhole; chest flap pockets, zipper and waist seam stay part of the body panel (printed Trims only)'],
  sha: { glb: '4c2845da6cdd2535418067d40666df56dbfab7ccffff60da30c2776c83ff3ef8', manifest: '46cdab468d3c46d10f540ae619c10377b0fd2688f31cb7ec6b436308cb77e73b', front: 'ae40c34784e689cf229e34c58a214e172d006494b2c2a540e80b1b05bba215c7', back: '11561796011e539940c74e290e540b104b42162586707586021df655b79f2961' },
  frames: { front: { x0: -0.55334, x1: 0.55924, y0: -0.95167, y1: 1.13242 }, back: { x0: -0.28537, x1: 0.28463, y0: -0.95167, y1: 1.13242 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, { node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, ...SLEEVES],
});
const DRESS_MATERNITY_PILOT = authored({
  shade: true, id: 'vfrb.dress-maternity-meshy.pilot01', dir: 'dress-maternity-meshy-pilot01', garment: /^maternity tunic dress$/i, slug: 'dress-maternity-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: short sleeves are cut from the one mesh; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: 'feca76207c1b101f63062bb03a16fde6cd76a14051ebc5016d963956e02c5101', manifest: '8b18cc9c42104608c97274e8402761bbeb10a55be98e911d8436ece8c5d9bae0', front: '57e61e76943029884c40b3fc09337145b5ddedae1fbfe69086742797ea17a7af', back: '5a3d7da24f7ae2d314c8cfd5d4e0cf90c1ee5ad2082226d29907a3b18b25c0f2' },
  frames: { front: { x0: -0.63891, x1: 0.64294, y0: -0.95083, y1: 0.94717 }, back: { x0: -0.64294, x1: 0.63891, y0: -0.95105, y1: 0.94717 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BARONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.barong-male-meshy.pilot01', dir: 'barong-male-meshy-pilot01', garment: /^barong shirt$/i, slug: 'barong-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar is a separate panel, buttons are real button geometry (own colour), placket and embroidery stay part of the body panel; Tripo source'],
  sha: { glb: 'db973c3e0060322fae49d4de841cabfe6d2fc41a88bc7d2d3df053af5b955b40', manifest: '64765cb5aaaf6ffef486b0baf84c95c86b32b0ca27fe147a32191000db6303d6', front: '5a978f0b5324a73b04497e93253a5257c359bec14a28e948ad33fa9ddc1add63', back: 'fcf711e752d171beb01c6396b3913ec3451473f21f0bd0cf5679adf6e8910b00' },
  frames: { front: { x0: -1.06815, x1: 1.06952, y0: -0.95, y1: 1.282 }, back: { x0: -0.63712, x1: 0.63688, y0: -0.94967, y1: 1.282 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, { node: 'buttons', colorKey: 'buttons', fallbackKey: 'body' }, ...SLEEVES],
});
const TWOTONE_MALE_PILOT = authored({
  shade: true, id: 'vfrb.twotone-male-meshy.pilot01', dir: 'twotone-male-meshy-pilot01', garment: /^two-tone shirt$/i, slug: 'twotone-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar is a separate panel, buttons are real button geometry (own colour), placket and embroidery stay part of the body panel; Tripo source'],
  sha: { glb: '878cea5993d373d77ca4e0b1d4ed7778c23839df3a711c12318f5290986a217b', manifest: 'dc668030070e068bb7dc4e06415240e10f8a86e1655172e2bd00907be64b782a', front: '7767fc71390ea773e360f7ab56134efe942c7d6eab1fad54bdfc274217e997b0', back: '99764b69a7153ce24f1ec916a94378d6b8911e5fbd3f9ec38cf1d7b99f54b911' },
  frames: { front: { x0: -0.86601, x1: 0.87847, y0: -0.949, y1: 1.18233 }, back: { x0: -0.87831, x1: 0.86618, y0: -0.949, y1: 1.18233 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SLACKS_MALE_PILOT = authored({
  shade: true, id: 'vfrb.slacks-male-meshy.pilot01', dir: 'slacks-male-meshy-pilot01', garment: /^men's slacks$/i, slug: 'slacks-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, 'Meshy free-plan source with a planar-projected UV; waistband cut by plane'],
  sha: { glb: '1b2c5013fc6f63b015eedcc2c1a5bd3d1c8e66346cc1aba189a5d0c91b2f0318', manifest: '694be50ba3abc17e1d214a5316952023364708ad1b755f02ba1634244f590e3e', front: '20e8559ee80fec73ac69e2484723fb5e3dc17c92b2d8122c8632a3cc547cd4bc', back: 'ebea1f2b33cb3bf2ae0378fa90376aac48b1efad8392ac6562820e00c3346d54' },
  frames: { front: { x0: -0.34291, x1: 0.34661, y0: -0.95158, y1: 0.97257 }, back: { x0: -0.34661, x1: 0.34307, y0: -0.95156, y1: 0.97257 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const JACK_MALE_PILOT = authored({
  shade: true, id: 'vfrb.jack-male-meshy.pilot01', dir: 'jack-male-meshy-pilot01', garment: /^jack shirt$/i, slug: 'jack-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve work shirt: the collar is its own panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '3ca21144be63c2f931fb3efb245380f11b2669fc888d1d44b44da813a713913f', manifest: '09bd73284f44500adb433ab5703224085172da8f109f877f7ed9b052991b90fb', front: '4b1a1c91f56aad18529e76b4e7ec55d9d5340c8157fa1adc25c1b612a20af846', back: '69c6812990af0691aa323d09d9c483fdfb64cfec3c67747e0d27f7017f12ca9c' },
  frames: { front: { x0: -0.97181, x1: 0.9725, y0: -0.94967, y1: 1.237 }, back: { x0: -0.54278, x1: 0.54277, y0: -0.95, y1: 1.237 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const ASYMBLOUSE_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.asymblouse-female-meshy.pilot01', dir: 'asymblouse-female-meshy-pilot01', garment: /^asymmetric collar blouse$/i, slug: 'asymblouse-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve blouse: asymmetric collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'f0a23a3614ceccb5d0bd269ecc5fbab4af85e94c8a97437469cc9c9c1426791a', manifest: 'b56970e4dc21c81c3494a407c5f31835ab861bdea770efee55c5dacfb1ea5094', front: 'd69330f2db4c98e9af9a9329fe0225be43d2ff1630ef073db4bac0573bb5e4ca', back: 'ada47c8ea69b4c1558963493da7bbac8f0aa1847ff50a50f1d61c92d9e84b5fc' },
  frames: { front: { x0: -0.98562, x1: 0.99566, y0: -0.95017, y1: 0.95001 }, back: { x0: -0.57389, x1: 0.57345, y0: -0.94999, y1: 0.95001 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const NOTCHJACKET_PILOT = authored({
  shade: true, id: 'vfrb.notchjacket-female-meshy.pilot01', dir: 'notchjacket-female-meshy-pilot01', garment: /^short-sleeve notch jacket$/i, slug: 'notchjacket-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve notch jacket: the collar is its own panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'b8a868782c1f0013ffa0d1f836175abd02296de23393b1d8ae20a03912564502', manifest: '320d58eba2832103395ca52528eed770840b28a3c01e9e3b02bde996a1394ad3', front: '10e71d015141d77a9ea06f954d197a1c70c54c8cd548957037452d100ea473eb', back: '7b0e6d47f90c1af88d414eea505fc81f2a31a4c6958c936f524255297584c870' },
  frames: { front: { x0: -0.93581, x1: 0.93895, y0: -0.95, y1: 1.395 }, back: { x0: -0.60023, x1: 0.61911, y0: -0.95, y1: 1.395 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const PEPLUM_PILOT = authored({
  shade: true, id: 'vfrb.peplum-female-meshy.pilot01', dir: 'peplum-female-meshy-pilot01', garment: /^peplum top$/i, slug: 'peplum-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve peplum top: the peplum stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'f128c58747cdce06e475cdb9a589a50ca84fd3394fa132c6eabe79d8fa028723', manifest: '8c8b9da858fc9b08476741beeb06e0ade28a9ef48c8362055c9e23e4f903587c', front: '6165083a6cfbfa68987d0d3a267b39ddd178079b0cf4c0f2abe7ccc8ba4b428d', back: '076556571efcc359f742cf5c98fed771f4c01918aaca255c56edd17d2b0acb9c' },
  frames: { front: { x0: -1.64096, x1: 1.64366, y0: -0.95002, y1: 0.94998 }, back: { x0: -0.94933, x1: 0.95018, y0: -0.95002, y1: 0.94998 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const PANTSUIT_PILOT = authored({
  shade: true, id: 'vfrb.pantsuit-meshy.pilot01', dir: 'pantsuit-meshy-pilot01', garment: /^pantsuit trousers$/i, slug: 'pantsuit-trousers', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'tailored trousers: waistband and two legs are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '805420dc56376d4e457538be90a754a1257f176e0e9e89627b27085594ce8c84', manifest: '376eed1c29119ab06a1a83844a1e2c628bb1ddad0e23e3d66b748468c06bf106', front: '98635dbf85c48f3679d8785320278c20a2ed414af3bda9bf080b86808129e688', back: 'fedcda99f7793a9c1a732c44347e95821d44d97817321fcb86287a82d1537ffd' },
  frames: { front: { x0: -0.36296, x1: 0.36697, y0: -0.95177, y1: 0.9726 }, back: { x0: -0.36697, x1: 0.36296, y0: -0.95161, y1: 0.9726 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const CREASED_PILOT = authored({
  shade: true, id: 'vfrb.creased-meshy.pilot01', dir: 'creased-meshy-pilot01', garment: /^creased trousers$/i, slug: 'creased-trousers', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'creased trousers: waistband and two legs are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '1c0596fc44938f058fe2777ceaffd2fdc2114fb84e5e0424632abecc41fcea0e', manifest: 'eb0d37aad7f366dadcbb0ea599747ba46b9da5451988b33e02593dfe547e6d33', front: '03e52d0b2031955084591f5d9b06a99da61f7a0920f6333fe1adf84ca2718675', back: '1f9eaf82c36e260bcbdd355d76cf6804b23c7e7308d20de2e5cc7612c69fb3a9' },
  frames: { front: { x0: -0.37965, x1: 0.37973, y0: -0.95, y1: 0.9752 }, back: { x0: -0.37965, x1: 0.37973, y0: -0.95, y1: 0.9752 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const PENCILSKIRT_PILOT = authored({
  shade: true, id: 'vfrb.pencil-skirt-meshy.pilot01', dir: 'pencil-skirt-meshy-pilot01', garment: /^midi pencil skirt$/i, slug: 'midi-pencil-skirt', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'pencil skirt: waistband and skirt body are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'fd7065bb820e0cc39b6005c7aebdedfdad43dbe4833cdda2cb0e725f6d5808f5', manifest: '7d9736fc1d610522eba907e65cc9aeeab602969c69151cfc039861ea88396f1c', front: '193df6e757b8c21652db935ef2384728f16ee85ac5a8e58b053f2be7a2d19528', back: 'e0b93ce83064e4c8a939cfc306c59391ef9704bfc2671e6f8d712ad8080a573b' },
  frames: { front: { x0: -0.42552, x1: 0.42981, y0: -0.95071, y1: 0.97297 }, back: { x0: -0.42957, x1: 0.42576, y0: -0.95071, y1: 0.97297 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const MANDARIN_SHORT_MALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-short-male-meshy.pilot01', dir: 'mandarin-short-male-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'the stand collar is its own panel; sleeves are separate panels'],
  sha: { glb: 'caf001c420cdc819015c76ca9d1e163aad76b52ac56bc3857b522d80e5bc4422', manifest: 'dfa9dc5e487f779f875301e3c03edd3e636d28a0220b71bb2f5c42b93570f11d', front: '3a555e7aa6545026c35de431365c8f23fcb7cd5bbe28a3be22060cb6aa4f0423', back: '5f151827e41ec64a1a38ecfaaea043a0a37e91281efdeb8851b58e83712e7545' },
  frames: { front: { x0: -1.01919, x1: 1.01204, y0: -0.94989, y1: 1.2058 }, back: { x0: -0.64622, x1: 0.64711, y0: -0.95, y1: 1.2058 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, { node: 'buttons', colorKey: 'buttons', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_LONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-long-male-meshy.pilot01', dir: 'mandarin-long-male-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-male-long', sleeve: 'Long', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'long-sleeve shirt: collar and placket stay part of the body panel; sleeves are separate panels'],
  sha: { glb: 'e9056d3904da7099907d569c3f648dab7abac698141a44f840dc549dbd0cb022', manifest: 'dbb36cbe12910094e309c60dad35b2375caa94d54a52372d5ff352a3eb017a2a', front: '82358cef2b68ae2de77a55faa468913600c238e1b89689dfcb72c4a704b4afd6', back: '1e5a0aca86d87ce058e53f124564e960c9ced0c91bfbf881462ac04443a4b35d' },
  frames: { front: { x0: -0.90164, x1: 0.89889, y0: -0.95, y1: 1.131 }, back: { x0: -0.46147, x1: 0.46053, y0: -0.95, y1: 1.131 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_LONG_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-long-meshy.pilot01', dir: 'roundneck-long-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-long', sleeve: 'Long', fits: ['unisex', 'male', 'female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'crew-neck long-sleeve shirt: neckline stays part of the body panel; sleeves are separate panels'],
  sha: { glb: '92504d799c165bd118b626c80c2982b785501d8a67d10893b4e5c154cb206976', manifest: '0d1124b7787b265cd125d39eaf2178203ef8885953923d17233e92c163ae90aa', front: '59d1286053b978c264fc4d77c542fb1f6c22a51f97dafb4785b7901c1f430b77', back: '3605fcd721d7bb2e6d4426abc394a5b94ec7f42dd50277ad98265a2645b78b30' },
  frames: { front: { x0: -0.99323, x1: 0.99525, y0: -0.95, y1: 0.95 }, back: { x0: -0.48332, x1: 0.48601, y0: -0.79733, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BARONG_LONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.barong-long-male-meshy.pilot01', dir: 'barong-long-male-meshy-pilot01', garment: /^barong shirt$/i, slug: 'barong-shirt-male-long', sleeve: 'Long', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'long-sleeve shirt: collar is a separate panel, placket and embroidery stay part of the body panel; Tripo source'],
  sha: { glb: '4ae5afee93fe31faba3ebbc04171ae75b5e66743e0c9067269ca613a9e94075b', manifest: '8d4a07bdedffd5126097ef1b3ee28815ccc1dc950f1cbd7ffdc2b73d9142eb38', front: 'b06b6acab9c3a890cebafd208e68d18032ae429096a7e4cb956bf762a6bd5973', back: '352324223d559e624ad5dccdb0d79c9f04031b57495c9b427059eae22d06cf81' },
  frames: { front: { x0: -1.06083, x1: 1.0649, y0: -0.95, y1: 1.191 }, back: { x0: -0.49821, x1: 0.49845, y0: -0.95, y1: 1.191 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BLOUSE_PILOT = authored({
  shade: true, id: 'vfrb.blouse-meshy.pilot01', dir: 'blouse-meshy-pilot01', garment: /^blouse$/i, slug: 'blouse', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '433e6474a2b2a20ff1064d0295438cac097fce8350e2dd7e4db5610b730519e1', manifest: '3dc4000893d1b0c8a4f4dd7d0b0d8d005ab10fc7dc3a796e72655b91b3036996', front: '502f796596106c708c1b586041840b51fc7f71bb38d2fe168ed43073252f903c', back: '55265b4c4ac6d87ebf6fa27f40b9ac121f03fa9d0d140cdeab60751b97724293' },
  frames: { front: { x0: -1.06967, x1: 1.06937, y0: -0.95056, y1: 0.94677 }, back: { x0: -0.58326, x1: 0.58341, y0: -0.95056, y1: 0.94677 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SCRUB_LIMITS = [...MESHY_LIMITS, ...TOP_LIMITS, 'the V-neck is the mesh\'s own shape: no neck band, pocket or seam geometry, so use printed Trims'];
const SCRUB_WOMEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-meshy.pilot01', dir: 'scrub-top-women-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women', sleeve: 'Short', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: 'f0d4566081f26ed1a487a26f6067e20c5c15ac18d874ea8c872db59226d7926c', manifest: 'c97f2d97a6311d180a158d7bb29aadb7e51daf819d3605df04141e51a1292e46', front: '3d70a5bf6d696c0b17c6535b74be4fee4fa05541fde335afe2da09e762e60b99', back: '092d5879bfc840d4e0c33a55cbc8cd19b3a29bba11dcd12ef8068bab1edef31c' },
  frames: { front: { x0: -0.72279, x1: 0.67367, y0: -0.69564, y1: 0.75705 }, back: { x0: -0.40923, x1: 0.41284, y0: -0.69568, y1: 0.75705 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'neck_inside', colorKey: 'neckInside', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_MEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-men-meshy.pilot01', dir: 'scrub-top-men-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-men', sleeve: 'Short', fits: ['male'],
  limitations: SCRUB_LIMITS,
  sha: { glb: 'e821ecaf3de772246487d9bd28658710fe648feae23463c13ff68d7152e5618c', manifest: 'e4a516d5440374c7318a521b121908707438781f96f7d34a56f4ab7a99f40330', front: '448588f6dd5a8ef9f11a0ada8b11079172992ae388d4ae75eb1e945b140e15d0', back: 'b9ae1d7c9379279567a1d6871044303e61b6ef299fbce76cd8d9b5e72a4825db' },
  frames: { front: { x0: -0.71483, x1: 0.74412, y0: -0.72725, y1: 0.78845 }, back: { x0: -0.4203, x1: 0.41929, y0: -0.72698, y1: 0.78845 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'neck_inside', colorKey: 'neckInside', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_3Q_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-3q-meshy.pilot01', dir: 'scrub-top-women-3q-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women-3q', sleeve: '3/4', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '5955d0e49efe116bd3084517ab6251db875ae783b6e4c9760fbc0815bec13dfa', manifest: '5ed8313b1fc0fac144aef547a57a05f6479efa8379a23ab0c30ab78af1a3a721', front: '2e55fb5edd43f825f73c36a462a6d81904e4fd770ec6f600fa59e77dd405efa7', back: '6a7f7774dd5e63b74f35f63a0b4ccc24134d0f679ea54b9555368c9ea78524b6' },
  frames: { front: { x0: -0.79833, x1: 0.80365, y0: -0.9506, y1: 1.00872 }, back: { x0: -0.80355, x1: 0.79833, y0: -0.95043, y1: 1.00872 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'neck_inside', colorKey: 'neckInside', fallbackKey: 'body' }, ...SLEEVES],
});
const BLAZER_LONG_PILOT = authored({
  shade: true, id: 'vfrb.blazer-long-meshy.pilot01', dir: 'blazer-long-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b5ddac1ed02dc41926dc774404920a0d1d8e1186fe6ae7d9151072dab9b6a8c7', manifest: '0d898254a36507ac172e631799f81e088a61ea436b29e30efd101441a34a16b5', front: '3d155b629ff2eb7c323f0aa82933206a209fcdb235f1a021a83e964bb8c91510', back: '6c097fadf70453a9fe328f77d304896f8f4329197dac762b0d1beba5b3d39983' },
  frames: { front: { x0: -1.08667, x1: 1.0892, y0: -0.95033, y1: 0.94814 }, back: { x0: -0.64777, x1: 0.64692, y0: -0.951, y1: 0.94814 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BLAZER_3Q_PILOT = authored({
  shade: true, id: 'vfrb.blazer-3q-meshy.pilot01', dir: 'blazer-3q-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-3q', sleeve: '3/4', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'c5783ac9bb412959da2cb6f50a3dab361afe63cbead5940fa89b2323440a3c0a', manifest: '6bbee438691ea738a1e3b3a5ad9bbd057ac88849ed7ab9e593a4437770a154ac', front: 'd3c5d172a0968b2f1e60702738955f7915eff68edc94064d8149a061fdb24bc7', back: 'ef39098d160e6b979ee32bc78bbd0ac3f68db5c9313e18a8e7341570b7108ef3' },
  frames: { front: { x0: -1.05743, x1: 1.06193, y0: -0.9506, y1: 0.9414 }, back: { x0: -0.60281, x1: 0.59882, y0: -0.9506, y1: 0.9414 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_LONG_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-long-meshy.pilot01', dir: 'collarless-blazer-long-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '0d1d25c7cbdc9b2df54bef0ca97a6e8400d333e5d2be1eeff18afb8129493849', manifest: '54fade8723b902323b6063abe702908bbc144503a011c241c93db0bfd29c8e9b', front: '2e1bef29674c04682e5cf08ac0c537d3b6172ec2795b6e27b990de189abd52c3', back: '33462a115230c90cb5c34f8a6cdf8752f79b4701168347023b4d9f605f1dd480' },
  frames: { front: { x0: -0.94229, x1: 0.94548, y0: -0.95071, y1: 0.94689 }, back: { x0: -0.49562, x1: 0.49657, y0: -0.95045, y1: 0.94689 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const LABCOAT_PILOT = authored({
  shade: true, id: 'vfrb.lab-coat-long-meshy.pilot01', dir: 'lab-coat-long-meshy-pilot01', garment: /^lab coat$/i, slug: 'lab-coat-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '36bcfa2ab51e59fb52c0426bc0df084e8f7a1c0d4b920cf61cc562da727912a5', manifest: 'dac742a823105792f2d00fb9f78e43aec83a1b80be3ac5ba55efcd21cb99730b', front: '7325d22abc4ce38b9660aaaa86cffed0e53106382c4f2f7eb62d3d2d2f87c58f', back: '6374705c752dbb4cf7c83023c586ca35bbd3b8823edecbd4be7fb75691eb07ba' },
  frames: { front: { x0: -0.6715, x1: 0.63604, y0: -0.95117, y1: 0.9475 }, back: { x0: -0.38064, x1: 0.3767, y0: -0.95117, y1: 0.9475 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-meshy.pilot01', dir: 'collarless-blazer-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'faa70ef3f64e017eabaa6f3e883beeed6d262b2f11edc8e1cfdb69cb47d71f6a', manifest: 'f07a61727b8591b1b40e45fcd93b134caea46b17dc6814e2282eecc389705b41', front: 'adf148ed665a4d188e06aa92f0c0968d82753b596e5493823d356789e83dbd3b', back: 'd878f9103410a6112464d1984727e4f86befe8476cfb69363574d976a07f35d3' },
  frames: { front: { x0: -0.89912, x1: 0.89924, y0: -0.95, y1: 0.95 }, back: { x0: -0.89912, x1: 0.89912, y0: -0.95, y1: 0.95 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SHORTS_PILOT = authored({
  shade: true, id: 'vfrb.shorts-meshy.pilot01', dir: 'shorts-meshy-pilot01', garment: /^shorts$/i, slug: 'shorts', limitations: MESHY_LIMITS,
  sha: { glb: '72e8f8909ee0d89c2a6b05d6744443e6c2536b7007e95cba56d0d2a93de1ff36', manifest: '5d65edf1b6b2b4389bee8f2f59d638a2db9ce6261a534ee575df46f98e794856', front: '648ea29434f3efc3bfd18cbd1c634badb30161b02d490ed02aea001dada555e0', back: 'd195ca04c54e2307bfc46bba41a857107c8f37e4fff3ed2edc962b716cb98380' },
  frames: { front: { x0: -0.87032, x1: 0.87828, y0: -0.93819, y1: 0.96181 }, back: { x0: -0.87761, x1: 0.8704, y0: -0.93819, y1: 0.96181 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const SKIRT_SCHOOL_PILOT = authored({
  shade: true, id: 'vfrb.skirt-school-meshy.pilot01', dir: 'skirt-school-meshy-pilot01', garment: /^pleated skirt$/i, slug: 'pleated-skirt', limitations: MESHY_LIMITS,
  sha: { glb: '34e0602942f06cee8d9db8e15ae3cf2eb59c047f761aef3704a0ae8b3adbf057', manifest: '1904a35e52aaeb4c28a2c1fb2cc2391db317e61eeecce353901e990733e62422', front: '6fefc9070c5af65f0ae7f41c8921739c19a77c35c962d29a2a8108b929f9452c', back: '0e159f7e626d37148620b1f390459f59b00b30d7b0d35dfea112acf2e63df016' },
  frames: { front: { x0: -0.94616, x1: 0.94917, y0: -0.64885, y1: 0.66451 }, back: { x0: -0.94945, x1: 0.94616, y0: -0.64896, y1: 0.66451 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const JOGGER_PILOT = authored({
  shade: true, id: 'vfrb.jogger-meshy.pilot01', dir: 'jogger-meshy-pilot01', garment: /^jogger scrub pants$/i, slug: 'jogger-scrub-pants',
  limitations: [...MESHY_LIMITS, 'waistband, cuffs and both legs are separate panels; side pockets and the drawstring are part of the leg panels'],
  sha: { glb: '8a9a3e41b7e2da4f7c0dcc2198e0d599f22fd59f646b835152400d188722078e', manifest: '57558889bf78b5498264fd8add5a2a7628dc47778f11dae9c555a922cf7d5df0', front: '688b47ef6928eeb216c621d1bc0396f4d12ec307f085c8cee06f34a6b24cc9e5', back: '20842e3f7dd24826bb64d70bc65e2d12a8559a20618b0247ef4d684994cfa015' },
  frames: { front: { x0: -0.33613, x1: 0.34, y0: -0.95089, y1: 0.97297 }, back: { x0: -0.34009, x1: 0.33613, y0: -0.95133, y1: 0.97297 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }, { node: 'cuffs', colorKey: 'cuffs', fallbackKey: 'body' }],
});
const SKIRT_PILOT = authored({
  id: 'vfrb.skirt-pencil.pilot01', dir: 'skirt-pencil-pilot01', garment: /^skirt$/i, slug: 'skirt',
  sha: { glb: '0911eb2882d825f5c2f3ded7cdfb4eedda4b355b556282d814f83c92d0600561', manifest: 'bcf4d920e11f94217bb3cfd256e8c74d925f5390b89f4e9782c071bb82d43852', front: '9dba5781e81d5fab426d40b65bedfdd54c522c4f8f1f0f44f7175b7e2e003d93', back: 'c3ebe90f754b25c5abe623f668252adf305a41f5ebaab3071d2563c09af0846a' },
  frames: { front: { x0: -0.50502, x1: 0.505, y0: -0.95, y1: 0.95002 }, back: { x0: -0.505, x1: 0.50502, y0: -0.95, y1: 0.95002 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});

// A fit is listed only for a GLB made for it: a source that serves several fits is 'unisex' alone (see docs/GLB_FIT_COVERAGE.md).
// The Meshy scrub tops come first, so they win over the hand-cut Blender one (kept only so designs saved on it still resolve).
export const UV_BAKED_ASSETS: readonly UvBakedAsset[] = [SCRUB_MEN_PILOT, SCRUB_WOMEN_PILOT, ROUNDNECK_LONG_PILOT, {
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
}, 1.2545, [1.912, 1.644, 0.471]), slug: 'round-neck', garment: /^round.?neck$/i, sleeve: 'Long' }, POLO_PILOT, POLO_MALE_PILOT, POLO_FEMALE_PILOT, POLO_FEMALE_LONG_PILOT, POLO_MALE_LONG_PILOT, POLO_UNISEX_LONG_PILOT, BUTTONDOWN_UNISEX_SHORT_PILOT, BUTTONDOWN_UNISEX_LONG_PILOT, BUTTONDOWN_FEMALE_SHORT_PILOT, MANDARIN_BLOUSE_SHORT_PILOT, MANDARIN_BLOUSE_LONG_PILOT, SHIFT_DRESS_PILOT, MANDARIN_SHORT_FEMALE_PILOT, ROUNDNECK_SHORT_FEMALE_PILOT, BUTTONDOWN_LONG_FEMALE_PILOT, DRESS_BIR_PILOT, LABCOVERALL_PILOT, DRESS_MATERNITY_PILOT, BARONG_MALE_PILOT, TWOTONE_MALE_PILOT, SLACKS_MALE_PILOT, JACK_MALE_PILOT, ASYMBLOUSE_FEMALE_PILOT, NOTCHJACKET_PILOT, PEPLUM_PILOT, PANTSUIT_PILOT, CREASED_PILOT, PENCILSKIRT_PILOT, MANDARIN_SHORT_MALE_PILOT, MANDARIN_LONG_MALE_PILOT, BARONG_LONG_MALE_PILOT, BLOUSE_PILOT, COLLARLESS_PILOT, SCRUB_3Q_PILOT, BLAZER_LONG_PILOT, BLAZER_3Q_PILOT, COLLARLESS_LONG_PILOT, LABCOAT_PILOT, PANTS_PILOT, SHORTS_PILOT, SKIRT_SCHOOL_PILOT, JOGGER_PILOT, SKIRT_PILOT];

// Sleeve styles that open the flat-panel editor with matching 3D for this garment.
export const bakedSleevesFor = (garment: string, allowPending = pilotEnabled()): string[] =>
  [...new Set(UV_BAKED_ASSETS.filter(a => a.garment.test(garment) && (a.rights === 'approved' || allowPending)).map(a => a.sleeve))];

// Assets with rights_pending are for staging only: they stay hidden from clients unless VITE_STUDIO_PILOT=1 is set at build time.
export const pilotEnabled = (): boolean => (import.meta as any).env?.VITE_STUDIO_PILOT === '1';

export function uvBakedAssetFor(garment: string | null | undefined, sleeve: string | null | undefined, fit?: string | null, allowPending = pilotEnabled()): UvBakedAsset | null {
  if (!garment) return null;
  const a = UV_BAKED_ASSETS.find(x => x.garment.test(garment) && x.sleeve === (sleeve ?? '') && (!fit || x.fits.includes(fit)) && (x.rights === 'approved' || allowPending));
  return a ?? null;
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
  return [...new Map(UV_BAKED_ASSETS.filter(a => a.garment.test(garment) && (a.rights === 'approved' || allowPending)).flatMap(a => a.fits.map(fit => [`${fit}|${a.sleeve}`, { fit, sleeve: a.sleeve || null }] as const))).values()];
}

// Why a garment that has a flat-panel editor is open in the classic one, or where its flat-panel editor is. Null when nothing needs saying.
export function flatPanelNote(d: DesignSignals & { garment?: string | null; sleeve?: string | null; fit?: string | null }, faces?: SilhouetteFaces, allowPending = pilotEnabled()): string | null {
  if (!d.garment) return null;
  if (uvBakedAssetFor(d.garment, d.sleeve, d.fit, allowPending)) {
    if (bakedAssetForDesign(d, faces, allowPending)) return null;
    const why = d.inspirationId ? 'it was started from a template or reference photo' : (faces?.front?.length || faces?.back?.length) ? 'it has logos, text or shapes on the classic canvas' : 'it uses a pattern';
    return `This garment has a panel editor, but this design is in the 2D editor because ${why}. Start a new design to use the panel editor.`;
  }
  const combos = bakedCombosFor(d.garment, allowPending);
  if (!combos.length) return null;
  const FIT: Record<string, string> = { male: 'Men', female: 'Women', unisex: 'Unisex' };
  const bySleeve = new Map<string, string[]>();
  for (const c of combos) bySleeve.set(c.sleeve ? `${c.sleeve} sleeve` : 'one length', [...(bySleeve.get(c.sleeve ? `${c.sleeve} sleeve` : 'one length') ?? []), FIT[c.fit] ?? c.fit]);
  const list = [...bySleeve].map(([sl, fits]) => `${[...new Set(fits)].join(', ')} (${sl})`).join('; ');
  return `The panel editor for ${d.garment} covers ${list}. This fit or style opens in the 2D editor.`;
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
