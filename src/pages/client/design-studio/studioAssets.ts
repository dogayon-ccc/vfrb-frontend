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
  sha: { glb: '9df98877f52f81444fb8f7ec9791c7370b748ebe0d72bc4ac04fef1c9616abfd', manifest: '72ec71bb5fa9baf5a990008f8a85dcd74a9271232a35ad95356b78661c06d0cb', front: '67eecb5ba15c84c6d2727751b035768a6c8df764b8cedfa72651ade8aaaa5423', back: 'f96e2ae11c1d98f98cdab3416e49d6f929a685d34605c044edc0f5d66533cf97' },
  frames: { front: { x0: -0.79996, x1: 0.80359, y0: -0.95025, y1: 0.96444 }, back: { x0: -0.80359, x1: 0.8, y0: -0.95053, y1: 0.96444 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_MALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-male-meshy.pilot01', dir: 'polo-male-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '502c46abbffb71fa2a0afa646b853eed7f6bd2ecb88047b5a75d2526c4e9cc7f', manifest: '3ff9a049a864864ebc274b697a474dbd7269e59a9d3c9d56dca07fdbde99e6a2', front: '0c1689dd017e0274dcc90b5ad60cba8f1ff528fc5a6a23746889e92cc0ded6be', back: 'b2665ba568c3c6beb1a9a05e5d046d3edb56556813d195281c101c036c5b2396' },
  frames: { front: { x0: -0.77616, x1: 0.78158, y0: -0.94963, y1: 0.96586 }, back: { x0: -0.78158, x1: 0.77616, y0: -0.94961, y1: 0.96586 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-female-meshy.pilot01', dir: 'polo-female-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '383902aa2d4f8bbee49564e613a73e2d16ca2b30898b7401b6e7cced5932055e', manifest: '04c08dbe9f6ccf1c39ff1e23ee54a085a384099971aa5271a298ecf23a46000b', front: 'a5ad7da4d2f4ba39a214e846b37b8de31312987b055a4a247a690027970c8945', back: '53ee4103dfe289efc4d68a87b37add709b50442496684125281431025814f35f' },
  frames: { front: { x0: -0.79807, x1: 0.80389, y0: -0.9401, y1: 0.96517 }, back: { x0: -0.80361, x1: 0.79807, y0: -0.9401, y1: 0.96517 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-short-female-meshy.pilot01', dir: 'mandarin-short-female-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'cap sleeve and band collar are part of the body panel: no separate collar piece'],
  sha: { glb: '0a52139c7f448e361457b8242c0173050cd9024ec470453b906864e166e17aa5', manifest: '32f5a0a344f134bb6e1681ccbe5fc597a112747e1fbd4272e37d468f237fe822', front: '61c11244935caba341ecbaad4f6801e7d126b73c40122254e581c7a8edccd02f', back: 'a8c5f46d76e7249a90b1ccb28c8805789860f410bced2246448d4482b259699c' },
  frames: { front: { x0: -0.62681, x1: 0.61577, y0: -0.61954, y1: 0.61946 }, back: { x0: -0.35863, x1: 0.36148, y0: -0.61921, y1: 0.61946 } }, scale: 0.8, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-short-female-meshy.pilot01', dir: 'roundneck-short-female-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '4726ea84e94dd82eff0224c5883f85c5f93a6524b2460d208c3327e09a4e8e2c', manifest: '0aea042675154ceef50829b0a6b42a2e26110b09c37bc1b51620ab008f97f8df', front: '9dfa3a03021ddc82070b7db17fdebacd3098341944f6bc64db2d9661a4354622', back: 'd2ae5386ba199f10fc7e950dd8b7e2ba522ea4a4916c4f8c6f7622aebdd45e22' },
  frames: { front: { x0: -0.48224, x1: 0.48208, y0: -0.38882, y1: 0.38852 }, back: { x0: -0.28641, x1: 0.28632, y0: -0.38882, y1: 0.38852 } }, scale: 1.29, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_LONG_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-long-female-meshy.pilot01', dir: 'buttondown-long-female-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-female', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '5110d6be40e80fa489935f896b6f11654b604829773b9effd7cae1fc54691dd5', manifest: '60bb2cb55318d9fd459412e48b5a32694dfe14dd02e53951747124a91d2f5c3a', front: '05d3265ffc719f42bf8ab64f61709b1298a4f09ace67c003db1211236693aa5d', back: '1b5be5d34addc60ec1aa8fdae78ae4dc9736adbc7943eb5d235e30aad220e92d' },
  frames: { front: { x0: -0.4019, x1: 0.402, y0: -0.41391, y1: 0.4138 }, back: { x0: -0.40189, x1: 0.402, y0: -0.41391, y1: 0.4138 } }, scale: 1.2, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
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
  sha: { glb: 'cf0954196959d80be4ea88a986de712650763d813369fdad6dba025c348c267a', manifest: '7450cddb9cb6f13fe1492a9198ca9ffd96c7bd9ed0cf3c1aa5b1f2aa81a31bc9', front: '4cb6b83212e051b6c5164966689b09f98165d4cc500e07c0b629e74558096530', back: '734dbcb2f482f1a401609ea8a9a736c309018f5bb5bd87e0d34abd30740e80cf' },
  frames: { front: { x0: -0.51216, x1: 0.52294, y0: -0.95167, y1: 1.00862 }, back: { x0: -0.24354, x1: 0.23809, y0: -0.95167, y1: 1.00862 } }, scale: 0.52, y: -0.05,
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
  sha: { glb: '70c9a07fd5e0a649c5cdccc479a873581da28b6f06b49f7120a45c2bd9624952', manifest: '3b0ef3ec366b8e3597716b28cf45c04d1e68e27278ab936619e0ec54375b659d', front: 'e5998ef3cf5fdc158019d69c2c5509afa73dd0bc46533ac31c31dda3e44181bb', back: '3e4e82c9ffe6168bbff74fea2a0c6f6c771c136a0eae4673439f23d02c5a4514' },
  frames: { front: { x0: -1.05489, x1: 1.06739, y0: -0.95, y1: 1.0112 }, back: { x0: -0.63712, x1: 0.63688, y0: -0.94995, y1: 1.0112 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, { node: 'buttons', colorKey: 'buttons', fallbackKey: 'body' }, ...SLEEVES],
});
const TWOTONE_MALE_PILOT = authored({
  shade: true, id: 'vfrb.twotone-male-meshy.pilot01', dir: 'twotone-male-meshy-pilot01', garment: /^two-tone shirt$/i, slug: 'twotone-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar is a separate panel, buttons are real button geometry (own colour), placket and embroidery stay part of the body panel; Tripo source'],
  sha: { glb: '568470793daee0f83bdafa69883ebe0d0ebf9f886d2a02b9fe999e63fc119fa9', manifest: 'c831573ca775560443f9e672b636820a25414bd0623f24dbe0594d5add266d7e', front: '33b4a953f76e5cdd4b9aed06f155b2991e4e7c397a059283707d650fdb5ac3f2', back: 'fb0fc9b9a05326b63efaf647492d4e68c4f9d693d77e5992ac8fa4e6ce256c5f' },
  frames: { front: { x0: -0.86601, x1: 0.87847, y0: -0.94929, y1: 1.00853 }, back: { x0: -0.87831, x1: 0.86618, y0: -0.94929, y1: 1.00853 } }, scale: 0.52, y: -0.05,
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
  sha: { glb: '5ca43a12f19eb8fadd53a19c29e2cac5812bb28726f4d7caeda6e05c75cc5b4c', manifest: 'b44fd037ed2122ad2f08f3c5bc78b9514c33a994d0a80f9439a8b0986e406b23', front: 'c1d7bb690724c62af339036bc2ee84b7241987cef0b11cd4ccbc0bc92c4bd862', back: '095046d1079ab5f535df49c46cb52fe583600c51b10ae23bfff2ea86349b6c1c' },
  frames: { front: { x0: -0.9722, x1: 0.97269, y0: -0.95, y1: 1.0112 }, back: { x0: -0.54278, x1: 0.54277, y0: -0.95, y1: 1.0112 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const ASYMBLOUSE_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.asymblouse-female-meshy.pilot01', dir: 'asymblouse-female-meshy-pilot01', garment: /^asymmetric collar blouse$/i, slug: 'asymblouse-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve blouse: asymmetric collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'f0a23a3614ceccb5d0bd269ecc5fbab4af85e94c8a97437469cc9c9c1426791a', manifest: 'de2980cb6c732ae9d8ec21909c2fb928945ddd89af1839653d6fecca415c4f55', front: '482d3d5c3e717726f2de350f67e58171402a2fd9a0fb5f14c3ffb2f216d669ad', back: 'ada47c8ea69b4c1558963493da7bbac8f0aa1847ff50a50f1d61c92d9e84b5fc' },
  frames: { front: { x0: -0.98562, x1: 0.99566, y0: -0.95017, y1: 0.95001 }, back: { x0: -0.57389, x1: 0.57345, y0: -0.94999, y1: 0.95001 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const NOTCHJACKET_PILOT = authored({
  shade: true, id: 'vfrb.notchjacket-female-meshy.pilot01', dir: 'notchjacket-female-meshy-pilot01', garment: /^short-sleeve notch jacket$/i, slug: 'notchjacket-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve notch jacket: the collar is its own panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'd385bf9f6685bd951b3004dbe82a5c09cf8118e335d8fcffe1cd8b612c7ae9a1', manifest: '12e4a637b8888ab65e3f949167f42675e06dbea7700a41b089c7b6f02de26842', front: '52a1e409cb3c325025339b332f40fc3e55ea949cccc940847936e7f84e17330b', back: '9946ab6e12c0e72baa067ec0820839062a6f3167e82fdc6c938a15a427c89fa8' },
  frames: { front: { x0: -0.93509, x1: 0.93911, y0: -0.9501, y1: 1.0112 }, back: { x0: -0.60023, x1: 0.61911, y0: -0.9501, y1: 1.0112 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const PEPLUM_PILOT = authored({
  shade: true, id: 'vfrb.peplum-female-meshy.pilot01', dir: 'peplum-female-meshy-pilot01', garment: /^peplum top$/i, slug: 'peplum-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve peplum top: the peplum stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'f128c58747cdce06e475cdb9a589a50ca84fd3394fa132c6eabe79d8fa028723', manifest: '788064ca093ad403fcf0897cf8789d886b3ee2387f64201e23396b975c05aea6', front: 'ea6c0f9d2eed182a3418a8a71a0ef1bdeb1cc5cd41c65c1e5ea83875674e2578', back: '076556571efcc359f742cf5c98fed771f4c01918aaca255c56edd17d2b0acb9c' },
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
  sha: { glb: '79805c0cf38ba99809c9c51a6174394d68e407a72e65a578bbcc8387bd24847f', manifest: '019616d3beef8c618cbff5e8a5c6cce7a718533184640352e8c930349db9ed5f', front: '1da3ecb54e3af4609679a3442e6540d9e5aadeee53f7e15b9239d58dc9f7a17c', back: 'eb94f2d760038f047d437c4de69120ae7e4512e20c73d55ddf82e14c301436a9' },
  frames: { front: { x0: -1.01798, x1: 1.00718, y0: -0.94909, y1: 1.0112 }, back: { x0: -0.64622, x1: 0.64711, y0: -0.95, y1: 1.0112 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, { node: 'buttons', colorKey: 'buttons', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_LONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-long-male-meshy.pilot01', dir: 'mandarin-long-male-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-male-long', sleeve: 'Long', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'long-sleeve shirt: collar and placket stay part of the body panel; sleeves are separate panels'],
  sha: { glb: '6acebf80b9491ac2d973a71c059f14ed6ff0878baabdde72664d4287a08694e6', manifest: 'f9762ab895f34ef98f5b0bd9a427bb88250e1d7ecf702e930fb1168ba2f7e0a0', front: '0001db376c67e065859dd1a3f3664325f07df613177981eb6dfa9decfb614a0f', back: '25f86cb949a7c6921d164da4fd03d7d42edebb9d763b669a613fab60a87751d3' },
  frames: { front: { x0: -0.97655, x1: 0.97002, y0: -0.95033, y1: 1.0112 }, back: { x0: -0.61227, x1: 0.6124, y0: -0.95033, y1: 1.0112 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_LONG_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-long-meshy.pilot01', dir: 'roundneck-long-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-long', sleeve: 'Long', fits: ['unisex', 'male', 'female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'crew-neck long-sleeve shirt: neckline stays part of the body panel; sleeves are separate panels'],
  sha: { glb: '92504d799c165bd118b626c80c2982b785501d8a67d10893b4e5c154cb206976', manifest: 'c328ccae2cb2b2ca6d90c8c5f87a749f4081cb3da33e1b4ce5f003f1369a127c', front: '043a00b6017eaeb06bf050196b99481afbe19124024fee021f0c9413129f1ab7', back: '3605fcd721d7bb2e6d4426abc394a5b94ec7f42dd50277ad98265a2645b78b30' },
  frames: { front: { x0: -0.99323, x1: 0.99525, y0: -0.95, y1: 0.95 }, back: { x0: -0.48332, x1: 0.48601, y0: -0.79733, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BARONG_LONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.barong-long-male-meshy.pilot01', dir: 'barong-long-male-meshy-pilot01', garment: /^barong shirt$/i, slug: 'barong-shirt-male-long', sleeve: 'Long', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'long-sleeve shirt: collar is a separate panel, placket and embroidery stay part of the body panel; Tripo source'],
  sha: { glb: '942e7c8609547ae04aec26bb0220a98aeaaabebff81f97e2d412aeddb579bb7d', manifest: 'ec42cfe94290851555b8231c7b172311c1bf89261cb86a301a6878c3bf6137a7', front: '7642d8c066cec8f52a4590fdeae7ad505cca2f6f0529e0e7ede4f5da411fac0e', back: 'c5e676c999c2fa5b2ab46dd6f8f9cb71e606df5308f717b8a19a139ecec504a0' },
  frames: { front: { x0: -1.06678, x1: 1.06881, y0: -0.95, y1: 1.0112 }, back: { x0: -0.49821, x1: 0.49845, y0: -0.95, y1: 1.0112 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BLOUSE_PILOT = authored({
  shade: true, id: 'vfrb.blouse-meshy.pilot01', dir: 'blouse-meshy-pilot01', garment: /^blouse$/i, slug: 'blouse', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '433e6474a2b2a20ff1064d0295438cac097fce8350e2dd7e4db5610b730519e1', manifest: '2ab66de7f810fc521ebdf549320015a09d014339fde4f2b922a8e44580d15f51', front: '75a92028b781f98ea5d91e6da51e2ab123a9d3b75c64c67cef8717338d1614c1', back: '55265b4c4ac6d87ebf6fa27f40b9ac121f03fa9d0d140cdeab60751b97724293' },
  frames: { front: { x0: -1.06967, x1: 1.06937, y0: -0.95056, y1: 0.94677 }, back: { x0: -0.58326, x1: 0.58341, y0: -0.95056, y1: 0.94677 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SCRUB_LIMITS = [...MESHY_LIMITS, ...TOP_LIMITS, 'the V-neck is the mesh\'s own shape: no neck band, pocket or seam geometry, so use printed Trims'];
const SCRUB_WOMEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-meshy.pilot01', dir: 'scrub-top-women-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women', sleeve: 'Short', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: 'f1536bc34d7ad46d1eb8d518badccf3e0d4da14b6a84d2ac98d250268b687106', manifest: 'ab740c5b0b086f32682c4488ff39cb3da0be404da7c21e8582752cc52bef2cde', front: '42f29b4fa6e8d3ad41c71af2bf333b5ab3471ab0b3f41901753804c408478a38', back: '5254ad33e1f4762d35bce7a2f58b67ef9c81445c85cf054091b5360ab545d9c9' },
  frames: { front: { x0: -0.63017, x1: 0.63033, y0: -0.69564, y1: 0.75705 }, back: { x0: -0.63017, x1: 0.63033, y0: -0.69568, y1: 0.75705 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_MEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-men-meshy.pilot01', dir: 'scrub-top-men-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-men', sleeve: 'Short', fits: ['male'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '638d3bfce3d97ee09663de76b2331dc90fc530110a60578ab271a272348511b4', manifest: 'd9495a7adc44486e4e1eddd73a933814f3eaa3c5728b86ae542b491f8349063f', front: 'd18f2555cb4955087ee30a9cc70596b4b02d5fbb6de797d6efb5010f10f70a62', back: '2f836352031def65e057e1bcf7620c27d40cc1605b418a883180b16793d5c3d6' },
  frames: { front: { x0: -0.65461, x1: 0.65455, y0: -0.72725, y1: 0.78845 }, back: { x0: -0.65455, x1: 0.65461, y0: -0.72698, y1: 0.78845 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_3Q_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-3q-meshy.pilot01', dir: 'scrub-top-women-3q-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women-3q', sleeve: '3/4', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '1325e7faa2887ba107a262998be7cecbb659965427171e0371e10a8b423e7691', manifest: '4625eaee6560b83fc65fc564e7857d116dc30e34b81ba0fb74f5634c57f0603d', front: '86c60cd14aa8bde382a3ce76c597d889bfd6f864f18688c30092cb6d590b6434', back: '46a582a608d342f4827e9d388e5d1bf71c1762128488ff6c10f289b952d3e445' },
  frames: { front: { x0: -0.79833, x1: 0.80336, y0: -0.9506, y1: 1.00872 }, back: { x0: -0.80355, x1: 0.79833, y0: -0.95043, y1: 1.00872 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BLAZER_LONG_PILOT = authored({
  shade: true, id: 'vfrb.blazer-long-meshy.pilot01', dir: 'blazer-long-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '7bfd93c1dc4b67726afc5fdc995e788500b81467e097e3e4beb3fd39b88ef5d0', manifest: '72ee13de453c9a7d45b179f590eb2684edeba04e01d16800c552d315b6132ae1', front: '3ff2c3ec0bfd043a5054ba99b2c2012235d9b380cdf6277ff929f4d0e7adc982', back: '074cdb0a2bb89a5d878d446469016cc0b8c39772d87b4e5f35e6311b3c050922' },
  frames: { front: { x0: -0.81875, x1: 0.82248, y0: -0.95119, y1: 0.94814 }, back: { x0: -0.82256, x1: 0.81897, y0: -0.95119, y1: 0.94814 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BLAZER_3Q_PILOT = authored({
  shade: true, id: 'vfrb.blazer-3q-meshy.pilot01', dir: 'blazer-3q-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-3q', sleeve: '3/4', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'aebebf86d08c09013488f1c71332964ebf350886b7c6e94c1fc3b0beb9c4c961', manifest: '0029c01f322723af125ef25e68bdb7bad99774becb282bc5eb83337ac6506ee6', front: '4daf54f805d61f7111bd0aac1396cd3d3670054909330cd6c8750959cb89359a', back: '221f7f145cfb45799632a0af28dcedf28ff1f95a081077970f2bdd7068b69fcf' },
  frames: { front: { x0: -0.9167, x1: 0.92138, y0: -0.9506, y1: 0.9414 }, back: { x0: -0.92138, x1: 0.91677, y0: -0.9506, y1: 0.9414 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_LONG_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-long-meshy.pilot01', dir: 'collarless-blazer-long-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '7afaa2fb8c0ad7b40db65f3d7024aaff97685652a24064c432195cb3e0cd21d5', manifest: 'f59b2dd6c971e378775a8cd6fc8a03d6ed95568e1734295fd806c592fbb576ce', front: '8ffed54ce4ba7f3f2b13a0fe968c6e186206508e9255391d6794da88d67839c5', back: '1ef99ca74cc65c434314ef61d8a6ee3b88142272bd3039894a80fca482402260' },
  frames: { front: { x0: -1.13456, x1: 1.13653, y0: -0.95071, y1: 0.94689 }, back: { x0: -0.69374, x1: 0.69369, y0: -0.95045, y1: 0.94689 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const LABCOAT_PILOT = authored({
  shade: true, id: 'vfrb.lab-coat-long-meshy.pilot01', dir: 'lab-coat-long-meshy-pilot01', garment: /^lab coat$/i, slug: 'lab-coat-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'd88bbd38f7e0e68c892426ad01fbf0bb8d85669db1371b2644eff2cdc3940a0b', manifest: '29b33017499e443462aea8a5d88bb5b25ec14f7aa693a32d490987e3a6f355ad', front: '9c8ccb936a348987fb810a2dc00022798999dfb2b99f2b518eabd82e6764457e', back: 'f22578a64de16b5bf7f8418b431b7edf6452deb755d933802ae88c728b65ee7d' },
  frames: { front: { x0: -0.57826, x1: 0.58397, y0: -0.95117, y1: 0.9475 }, back: { x0: -0.58366, x1: 0.57826, y0: -0.95117, y1: 0.9475 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-meshy.pilot01', dir: 'collarless-blazer-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '30bcf79fcae9fa0d67403e96d44aaf708a23bf774432f76553c5697d6fff5028', manifest: '0d90138e92023fe1d471c223d747419975f7969f47fb45e4464aec625c378d7f', front: 'd191160aed96f1a7ab4ced9e9f0d2fe7160c5ceda83cc2fa763135c989dd978a', back: '9277ab951e1b01cae1fe05086b5c5426531367406dd798e014c421f43169f215' },
  frames: { front: { x0: -0.89912, x1: 0.89893, y0: -0.95, y1: 0.95 }, back: { x0: -0.89912, x1: 0.89912, y0: -0.95, y1: 0.95 } }, scale: 0.509, y: -0.05,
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
}, 1.2545, [1.912, 1.644, 0.471]), slug: 'round-neck', garment: /^round.?neck$/i, sleeve: 'Long' }, POLO_PILOT, POLO_MALE_PILOT, POLO_FEMALE_PILOT, MANDARIN_SHORT_FEMALE_PILOT, ROUNDNECK_SHORT_FEMALE_PILOT, BUTTONDOWN_LONG_FEMALE_PILOT, DRESS_BIR_PILOT, LABCOVERALL_PILOT, DRESS_MATERNITY_PILOT, BARONG_MALE_PILOT, TWOTONE_MALE_PILOT, SLACKS_MALE_PILOT, JACK_MALE_PILOT, ASYMBLOUSE_FEMALE_PILOT, NOTCHJACKET_PILOT, PEPLUM_PILOT, PANTSUIT_PILOT, CREASED_PILOT, PENCILSKIRT_PILOT, MANDARIN_SHORT_MALE_PILOT, MANDARIN_LONG_MALE_PILOT, BARONG_LONG_MALE_PILOT, BLOUSE_PILOT, COLLARLESS_PILOT, SCRUB_3Q_PILOT, BLAZER_LONG_PILOT, BLAZER_3Q_PILOT, COLLARLESS_LONG_PILOT, LABCOAT_PILOT, PANTS_PILOT, SHORTS_PILOT, SKIRT_SCHOOL_PILOT, JOGGER_PILOT, SKIRT_PILOT];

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
