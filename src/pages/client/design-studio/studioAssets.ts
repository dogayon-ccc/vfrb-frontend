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
  sha: { glb: '6a3e5d7f6c873d2e6ccb21ddac5f963cebf50d57f493171bd5d45609e15b780f', manifest: '338f8018d18fa692963afdd2f19d04cdffa8db7eef9649cc66f313d7f06d28d0', front: '3228192d70d0168d92e4fcfcd66346cd9cf34ac2a5af0f02612a23eb73498a81', back: '265f5c3ff5d0c983698ac566c336534415ef39b9f28928015e43a8dbab56bfa8' },
  frames: { front: { x0: -0.43069, x1: 0.43503, y0: -0.94898, y1: 0.94713 }, back: { x0: -0.4356, x1: 0.43069, y0: -0.95026, y1: 0.94713 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
// Short-sleeve Meshy tops: the armhole is a straight slanted cut; the flat view shows the garment assembled and each piece is still selectable.
const TOP_LIMITS = ['armhole is a straight slanted cut, so the sleeve cap and shoulder seam are approximate', 'sleeves are separate panels but are shown joined to the body in the flat view'];
const SLEEVES: UvBakedPart[] = [{ node: 'sleeve_l', colorKey: 'sleeve' }, { node: 'sleeve_r', colorKey: 'sleeveR', fallbackKey: 'sleeve' }];
const POLO_PILOT = authored({
  shade: true, id: 'vfrb.polo-meshy.pilot01', dir: 'polo-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt', sleeve: 'Short', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '9df98877f52f81444fb8f7ec9791c7370b748ebe0d72bc4ac04fef1c9616abfd', manifest: '812db1726367e9a4073e183d925976a2b070fedad829e068add4fc88ebea17f7', front: 'afaca74178b2797caff102bb0160d104c69b025bc8c5a124dcd0b0bd56737cd7', back: 'ab06a6a83906b3ab07b6b5fcdd79cde864eb3fa64723bfa1b42626a2cbe4c65a' },
  frames: { front: { x0: -0.76396, x1: 0.76759, y0: -0.9444, y1: 0.94621 }, back: { x0: -0.74292, x1: 0.74856, y0: -0.95053, y1: 0.94644 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_MALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-male-meshy.pilot01', dir: 'polo-male-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '502c46abbffb71fa2a0afa646b853eed7f6bd2ecb88047b5a75d2526c4e9cc7f', manifest: '10e435ed4d96e53258d58eebfce8a5359b5bbdffdb743ef1883a631a6f93126e', front: 'd6bc4f4cce5e5953f1a65dadf3b932089d362bbb2247e5e4f07fe8aa0145dd83', back: '94e58a7e3cb2c83892cf106b7ebcab15528ba90c5c2f3fe5249436e00b96c00a' },
  frames: { front: { x0: -0.73924, x1: 0.74558, y0: -0.94963, y1: 0.94786 }, back: { x0: -0.74558, x1: 0.74016, y0: -0.94476, y1: 0.94786 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const POLO_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.polo-female-meshy.pilot01', dir: 'polo-female-meshy-pilot01', garment: /^polo shirt$/i, slug: 'polo-shirt-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'collar is a neck-area cut: no fold, placket or button geometry'],
  sha: { glb: '383902aa2d4f8bbee49564e613a73e2d16ca2b30898b7401b6e7cced5932055e', manifest: '7cb566827f09e66532626935a78b3ef96e0bdf16bd26cebda9e18b9746298070', front: '1a764863e4639941370392b473f2d51211cb635f63c93e65415f521a3396dce6', back: 'aac030e035518f3f159ae1e27e39a001ff887c0af40bc3981ca959fb8bf78b6c' },
  frames: { front: { x0: -0.76207, x1: 0.76761, y0: -0.93993, y1: 0.94694 }, back: { x0: -0.76761, x1: 0.76207, y0: -0.93117, y1: 0.94717 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const MANDARIN_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.mandarin-short-female-meshy.pilot01', dir: 'mandarin-short-female-meshy-pilot01', garment: /^mandarin collar$/i, slug: 'mandarin-collar-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'cap sleeve and band collar are part of the body panel: no separate collar piece'],
  sha: { glb: '5631e440b13c18a868b5b3bfde10fa5db0c4125bf1b0532107be32ed7cab58d7', manifest: '984003e26117869dde773b7cea282655dbf0358f693c265dc23cefee8939545b', front: '51ed671ed88ade6e1b3c25e39660f5e419d0bcc3e7c943558c662c835edd8a2a', back: '87e7483f7b3cf55e1b7af0619f91221f8633351b4b69d5dc403884f675dceebd' },
  frames: { front: { x0: -0.49999, x1: 0.50222, y0: -0.61954, y1: 0.61833 }, back: { x0: -0.50524, x1: 0.50529, y0: -0.61523, y1: 0.61946 } }, scale: 0.8, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const ROUNDNECK_SHORT_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.roundneck-short-female-meshy.pilot01', dir: 'roundneck-short-female-meshy-pilot01', garment: /^round.?neck$/i, slug: 'round-neck-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '8985c4d53d0cd42185ee3d85cfd17b5e30843477c9269b1580ab8ac482365bb9', manifest: '818f03cc708580eaa81effaa922c90e2a60e89585294fb5c2980b566eaf3a631', front: 'f02bccbdaeedeaa5db0973482ecbe3521fcad2998e779ef5a0b4e99bfc40433a', back: '7e1d3ecb2b15ccdac9cd3646fe874190c7bb6bdfcfdb8e65a76227b546d90188' },
  frames: { front: { x0: -0.38451, x1: 0.38451, y0: -0.38852, y1: 0.38852 }, back: { x0: -0.38441, x1: 0.38451, y0: -0.38852, y1: 0.38837 } }, scale: 1.29, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BUTTONDOWN_LONG_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.buttondown-long-female-meshy.pilot01', dir: 'buttondown-long-female-meshy-pilot01', garment: /^button.?down$/i, slug: 'button-down-female', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '5110d6be40e80fa489935f896b6f11654b604829773b9effd7cae1fc54691dd5', manifest: '460752364e5bc98531afaddfa9a14f8975723cc66645252f93910d2fae195576', front: 'c5ae7be67d4025fe2027a6332e2a3534403b46762f9317eb6e988fd6a8e56d8b', back: '5582b703266bc94c33ea5eda11749fc300d02b1f2fe7cae9c8fad187bea26613' },
  frames: { front: { x0: -0.3479, x1: 0.34789, y0: -0.41391, y1: 0.41289 }, back: { x0: -0.34673, x1: 0.34719, y0: -0.41391, y1: 0.4138 } }, scale: 1.2, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const DRESS_BIR_PILOT = authored({
  shade: true, id: 'vfrb.dress-bir-meshy.pilot01', dir: 'dress-bir-meshy-pilot01', garment: /^dress$/i, slug: 'dress-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: cap sleeves and stand collar are cut from the one mesh, so the collar stays part of the body panel'],
  sha: { glb: '32508b430404ca1a3c350f06961177b009449947f1640caac21086d292b6854f', manifest: '1476dffc3f9980815b1071ede341bc9166f4f8aefcdd0081cc65b4c61754e52d', front: '09693c444258af37706a760d6b5fb8b5030711ea216828e8c08269321a6bd139', back: '4f42d2f83e18a6321aab837fdb8b330f9c0e9a678da89311ac7aeb7dd0c3a1e7' },
  frames: { front: { x0: -0.50875, x1: 0.51238, y0: -0.94381, y1: 0.94692 }, back: { x0: -0.51238, x1: 0.50875, y0: -0.95076, y1: 0.94727 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const DRESS_MATERNITY_PILOT = authored({
  shade: true, id: 'vfrb.dress-maternity-meshy.pilot01', dir: 'dress-maternity-meshy-pilot01', garment: /^maternity tunic dress$/i, slug: 'dress-maternity-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'one-piece dress: short sleeves are cut from the one mesh; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: 'feca76207c1b101f63062bb03a16fde6cd76a14051ebc5016d963956e02c5101', manifest: '1beb53a96d074b5080fce43407874756e798ebbd0e751df99dab2b3273549137', front: 'eb84f4abe820220e71e73e43a39a24c0e170c7a8facaae3591b49fac952af74e', back: 'b6f44c723dceda76177134ad2bca4f9990413a18b079d02fce3fc9002c036891' },
  frames: { front: { x0: -0.60184, x1: 0.60694, y0: -0.93767, y1: 0.94681 }, back: { x0: -0.60694, x1: 0.60291, y0: -0.95105, y1: 0.94717 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BARONG_MALE_PILOT = authored({
  shade: true, id: 'vfrb.barong-male-meshy.pilot01', dir: 'barong-male-meshy-pilot01', garment: /^barong shirt$/i, slug: 'barong-male', sleeve: 'Short', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar and placket stay part of the body panel; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: '3cdc1a355bb971a8953bba452d670d3fa675e939e561b55ec5f2e657bd2fc489', manifest: 'f59af0957cae6779b3528fec826aebd2cbbd31f7bf3053dd1a4d1daa80feec5a', front: 'fbbe19a37e49aac0647eb9ccefa7b5a269ee3cc1089cd83ac53e82bcd6346db8', back: 'ee43c25a6b4b1219db96128e309b989bb6f4e26232efb62f3abebecf667a84d8' },
  frames: { front: { x0: -0.91395, x1: 0.91777, y0: -0.95027, y1: 0.94171 }, back: { x0: -0.91588, x1: 0.907, y0: -0.95042, y1: 0.94719 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const TWOTONE_MALE_PILOT = authored({
  shade: true, id: 'vfrb.twotone-male-meshy.pilot01', dir: 'twotone-male-meshy-pilot01', garment: /^two-tone shirt$/i, slug: 'twotone-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve shirt: collar and placket stay part of the body panel; Meshy free-plan source with a planar-projected UV'],
  sha: { glb: 'aa5a95430d6ecd5f423d4a1966650c11dd431bd48c437e06c7de391046eb28d2', manifest: '6d43a3172af1b9586124651367bc36d24d9dba559f9155fa790d95ae8fdb8c3d', front: '6a8f0e66e73904156cce72b97d9e19c27c2154295181909e1f6bcabb4038bea7', back: '94aac2b9c327b551540d6fde4727c792bd749bad2038694315bc9f1f4509b25f' },
  frames: { front: { x0: -0.83001, x1: 0.84231, y0: -0.94738, y1: 0.94447 }, back: { x0: -0.84187, x1: 0.82993, y0: -0.94899, y1: 0.94733 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SLACKS_MALE_PILOT = authored({
  shade: true, id: 'vfrb.slacks-male-meshy.pilot01', dir: 'slacks-male-meshy-pilot01', garment: /^men's slacks$/i, slug: 'slacks-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, 'Meshy free-plan source with a planar-projected UV; waistband cut by plane'],
  sha: { glb: '499c0b2c402412f0073b9b174162161eaf07f74efa3a75bfc4aca528e21bbfe9', manifest: '914ca2a3df8b5a6ad820de22723323f974316f8d4f823adb5cc11afad6ec642e', front: 'bb79836484cadf13577728760cf910e1af22729b641f7b45d9c0cc18456a2ad8', back: '467217ebba9987bb03e6203dd6e553a4d913492e99fa95d2f08346e763484a37' },
  frames: { front: { x0: -0.81008, x1: 0.81408, y0: -0.95102, y1: 0.94768 }, back: { x0: -0.81408, x1: 0.81008, y0: -0.95033, y1: 0.94753 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const JACK_MALE_PILOT = authored({
  shade: true, id: 'vfrb.jack-male-meshy.pilot01', dir: 'jack-male-meshy-pilot01', garment: /^jack shirt$/i, slug: 'jack-male', sleeve: '', fits: ['male'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve work shirt: collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'e5233e53c758f6203c85f1941c81d7eca65b8ec8a167b4d7cd88ecdbbcdffccf', manifest: '79b6aae0487be432d64e5b92f92edd66a2292cfde89837cdcff1cdaa10c1b79d', front: 'fba3834e32b7c1a3a1c2f77df01b4a85747c8702ff4306cf28dddf6ab8007fba', back: '6b5a276506b55f6726b70ff4433ce448bb896fc6979dfceb70f65c3a063a4fe7' },
  frames: { front: { x0: -0.90154, x1: 0.90151, y0: -0.94849, y1: 0.94687 }, back: { x0: -0.90151, x1: 0.9013, y0: -0.95, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const ASYMBLOUSE_FEMALE_PILOT = authored({
  shade: true, id: 'vfrb.asymblouse-female-meshy.pilot01', dir: 'asymblouse-female-meshy-pilot01', garment: /^asymmetric collar blouse$/i, slug: 'asymblouse-female', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve blouse: asymmetric collar stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'b16242fc570b101f2bd7ad5bd07a9050a86d127d4cb7512b3c0b50319e5e56da', manifest: '1dfd442665e5a3a217e8f4866262d6f2ecbc04f3147314391a6c57b3de703205', front: 'ab79045c186eafb211937c12940e072f85befaa40aed91d65517f295338334b6', back: '615157692123489e429efbef4e97f0793c17fe4965bd1f3335eca3504e3da71b' },
  frames: { front: { x0: -0.89227, x1: 0.89331, y0: -0.95017, y1: 0.94177 }, back: { x0: -0.89377, x1: 0.89378, y0: -0.94716, y1: 0.95001 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const NOTCHJACKET_PILOT = authored({
  shade: true, id: 'vfrb.notchjacket-female-meshy.pilot01', dir: 'notchjacket-female-meshy-pilot01', garment: /^short-sleeve notch jacket$/i, slug: 'notchjacket-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve notch jacket: collar and lapel stay part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '6cd2640cf0f3e69d2cd7210d67ac1457ffad8aa95780928010c82743168f4947', manifest: '329f13229ea5674df7889e0db20eaf2de85297b4dc23282d17b5a9bf50a1fd46', front: '42527c892d5f3d1db72de1ad2f2dd9d40e559bdfcf43f69c306a9904c9199c48', back: '27a33309aaa36f72c696fef687bcac64bc241259abf4dd690a2e5ce4b1e64bdb' },
  frames: { front: { x0: -0.80804, x1: 0.80829, y0: -0.95, y1: 0.94687 }, back: { x0: -0.80829, x1: 0.80804, y0: -0.95, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const PEPLUM_PILOT = authored({
  shade: true, id: 'vfrb.peplum-female-meshy.pilot01', dir: 'peplum-female-meshy-pilot01', garment: /^peplum top$/i, slug: 'peplum-female', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS, 'short-sleeve peplum top: the peplum stays part of the body panel; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '7838448bdb94141299da6d125d11f52aeb3d4b529ac0ddee793c854761859e1d', manifest: '8aa5f75fedbd8b24ba5b936024c56c9812035415fb75b44db15a4576de96a43d', front: 'b8affef037f80f389c300fa96889a6a68689c00b79c20a50036064f4374ea434', back: 'f1cc28fa04856d4130c36791ef30d34d5f37e6a00a70858fa8577f7fd51a1705' },
  frames: { front: { x0: -0.95261, x1: 0.95261, y0: -0.95, y1: 0.94998 }, back: { x0: -0.95261, x1: 0.95261, y0: -0.95, y1: 0.94742 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const PANTSUIT_PILOT = authored({
  shade: true, id: 'vfrb.pantsuit-meshy.pilot01', dir: 'pantsuit-meshy-pilot01', garment: /^pantsuit trousers$/i, slug: 'pantsuit-trousers', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'tailored trousers: waistband and two legs are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '6b38d15c53b3264b02f326e723eb48e8883fdaa6b74bac3659dee43c4a1f0f88', manifest: 'd123bad4651c9b91c38ed94ad34c3606e58f8b8943c4228bdce65699a6cf9aba', front: '17ccc2893a4ffef4a1d39277dda9abd2b3d58bf78b90d832dc60b8d8852622eb', back: 'ebda5b388a5012cbd32e28e6136e75da7387da3d38186af98a66c70e507739d5' },
  frames: { front: { x0: -0.45013, x1: 0.45018, y0: -0.94919, y1: 0.95 }, back: { x0: -0.45018, x1: 0.45013, y0: -0.95, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const CREASED_PILOT = authored({
  shade: true, id: 'vfrb.creased-meshy.pilot01', dir: 'creased-meshy-pilot01', garment: /^creased trousers$/i, slug: 'creased-trousers', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'creased trousers: waistband and two legs are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: '2b62ffcbdc802e64a2edb804c207325e9cab84f555ac88fd3ef230e2818dacf6', manifest: '2e718cfc6300f327e349841b3eac8f3fc0e43a4311d891a26e794809bf196055', front: '3ad7f874acb1e7816656ff62cdbee56f4f1519de73be8f6d9dfa9898320a5329', back: 'c188c195569031c144c04e0102f14893ba13a8918f91c0358e97884e8e3a1325' },
  frames: { front: { x0: -0.39938, x1: 0.39933, y0: -0.95, y1: 0.95 }, back: { x0: -0.39933, x1: 0.39938, y0: -0.94455, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const PENCILSKIRT_PILOT = authored({
  shade: true, id: 'vfrb.pencil-skirt-meshy.pilot01', dir: 'pencil-skirt-meshy-pilot01', garment: /^midi pencil skirt$/i, slug: 'midi-pencil-skirt', sleeve: '', fits: ['female'],
  limitations: [...MESHY_LIMITS, 'pencil skirt: waistband and skirt body are separate panels; derived single-garment GLB from a VFRB photo'],
  sha: { glb: 'df4c64394a72f31fc3d3fbd405ea9c1eb6fd429a5fe87c0a4a78a7b5145140c9', manifest: '981e50b53ee8bb6446c45583dbfbe8ea0f9af2fb5065dcf46ff0c999c726a18f', front: '98e760e40f912e8191df13e5cd04667b3e1160c10ccfcd048e2cb3c57a8cab61', back: '8ed11044b7c8f8bbcaf03a3798ba9c3226a33f5724049a986c42040159274899' },
  frames: { front: { x0: -0.54408, x1: 0.5441, y0: -0.94826, y1: 0.95 }, back: { x0: -0.54201, x1: 0.54385, y0: -0.95, y1: 0.95 } }, scale: 0.52, y: -0.05,
  parts: [{ node: 'skirt_body', colorKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const BLOUSE_PILOT = authored({
  shade: true, id: 'vfrb.blouse-meshy.pilot01', dir: 'blouse-meshy-pilot01', garment: /^blouse$/i, slug: 'blouse', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '2dcbe938cafed0bfd4fea9e1a37fde7bdcda6efe05b73b15ecf9af1d37fd0f58', manifest: '3cacdcf2fab83ebfd88bc2475c22c010dac812bf765236eb4c4efe2b45a66a0a', front: '4e20bdc06be33a35ef2ed282382c5c85a50a798651e6d42624b9d2d0aeee33a1', back: 'a7da7492833ed6ee23a8fb283adb51c25ccd8b77fe28561d2594d841bf4365d9' },
  frames: { front: { x0: -0.82637, x1: 0.83063, y0: -0.9504, y1: 0.94388 }, back: { x0: -0.82948, x1: 0.82486, y0: -0.94577, y1: 0.94677 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SCRUB_LIMITS = [...MESHY_LIMITS, ...TOP_LIMITS, 'the V-neck is the mesh\'s own shape: no neck band, pocket or seam geometry, so use printed Trims'];
const SCRUB_WOMEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-meshy.pilot01', dir: 'scrub-top-women-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women', sleeve: 'Short', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: 'f1536bc34d7ad46d1eb8d518badccf3e0d4da14b6a84d2ac98d250268b687106', manifest: '6a43f1fd46c1c77c01bff35597e8b3f516a3effaf1b6263dbad39f315ac4c328', front: '182800199277b59baa833f445054d82ba7f40750f56372bc87260cb41806ef39', back: '9d9da69a8dd30800bc37e7614a482e1c6d3dbbd108f768cf16972729f5b25b29' },
  frames: { front: { x0: -0.59383, x1: 0.59417, y0: -0.69517, y1: 0.69585 }, back: { x0: -0.59282, x1: 0.59417, y0: -0.69568, y1: 0.69569 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_MEN_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-men-meshy.pilot01', dir: 'scrub-top-men-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-men', sleeve: 'Short', fits: ['male'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '638d3bfce3d97ee09663de76b2331dc90fc530110a60578ab271a272348511b4', manifest: '6b800f075e6ce0556ab4a676068f61454de542220ac85bc1bab85dfe8a597f1c', front: 'e9e197b4e68851521802f0eea088ec6eb3e059eaeb9713acd106db318521bfc2', back: 'eac3d13788a43c4c2ee03c1f465b8fa947c958e821beef5729b9dc84980c72a4' },
  frames: { front: { x0: -0.61764, x1: 0.61855, y0: -0.72725, y1: 0.72698 }, back: { x0: -0.61704, x1: 0.61861, y0: -0.71988, y1: 0.72725 } }, scale: 0.7, y: -0.054,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const SCRUB_3Q_PILOT = authored({
  shade: true, id: 'vfrb.scrub-top-women-3q-meshy.pilot01', dir: 'scrub-top-women-3q-meshy-pilot01', garment: /^scrub top$/i, slug: 'scrub-top-women-3q', sleeve: '3/4', fits: ['female'],
  limitations: SCRUB_LIMITS,
  sha: { glb: '1325e7faa2887ba107a262998be7cecbb659965427171e0371e10a8b423e7691', manifest: '171135e85ff6a7659dc785dbd59c256ecdfa94c6a93dfe7d141edc881af43148', front: 'efed7fa3b7640d7a8693ebc298ab1c1ac1013143e75935af8caf2291aada3dfa', back: 'a2a0e994c5597cc0fe35f36bd3b20f689020c09a3abd5707bce36620c1a375b3' },
  frames: { front: { x0: -0.77133, x1: 0.77539, y0: -0.9506, y1: 0.94752 }, back: { x0: -0.77655, x1: 0.77133, y0: -0.94515, y1: 0.94752 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, { node: 'collar', colorKey: 'collar', fallbackKey: 'body' }, ...SLEEVES],
});
const BLAZER_LONG_PILOT = authored({
  shade: true, id: 'vfrb.blazer-long-meshy.pilot01', dir: 'blazer-long-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: '7bfd93c1dc4b67726afc5fdc995e788500b81467e097e3e4beb3fd39b88ef5d0', manifest: '8bc3a4c664cdd63c4a37694275944ad6d2cf25fb2e4753bd82547bca0782c12e', front: '94beabe70c22fee9df6e548347b260bbae2cc94caf73a2c8e282c4dd723dbaf8', back: '25dc7f94188a20d2aec5c94a9a77f1a3db8267bf431114adc920584058a6634d' },
  frames: { front: { x0: -0.79059, x1: 0.79301, y0: -0.94926, y1: 0.94803 }, back: { x0: -0.79556, x1: 0.79175, y0: -0.951, y1: 0.94814 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const BLAZER_3Q_PILOT = authored({
  shade: true, id: 'vfrb.blazer-3q-meshy.pilot01', dir: 'blazer-3q-meshy-pilot01', garment: /^blazer$/i, slug: 'blazer-3q', sleeve: '3/4', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'aebebf86d08c09013488f1c71332964ebf350886b7c6e94c1fc3b0beb9c4c961', manifest: '640f4d83159140ba9b802e723538c04e1371cd371b95e9e050749ff7bad670e6', front: 'c19dc662e08655b10b967cdbe7e4cd5dca8d89a6af21fe6cc336e491ff6f6b15', back: 'c9692dc6b81dabaec6235b7df11250c45160ed445b5a9e29813fc71d9978ebe1' },
  frames: { front: { x0: -0.8897, x1: 0.89438, y0: -0.95042, y1: 0.9414 }, back: { x0: -0.89438, x1: 0.8897, y0: -0.94569, y1: 0.9414 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_LONG_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-long-meshy.pilot01', dir: 'collarless-blazer-long-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer-long', sleeve: 'Long', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b392c4373916e22265acadd9f437723d6976dc263119d8e4feaf9533a36b8cca', manifest: 'b657ee2a753ad1905ec8b771f582938fd9d86320a3409a0e3f730dec6ec3aac6', front: '693922498fe40109021a543d3fb7b612bcc062e3f972b8dc5fa4c94bfd471668', back: '2fd2014ec561c74994299d146fc6454c189d2a386d4c33d9f4e613a2663982c6' },
  frames: { front: { x0: -0.76504, x1: 0.76886, y0: -0.95071, y1: 0.94689 }, back: { x0: -0.76886, x1: 0.76504, y0: -0.94933, y1: 0.94689 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const LABCOAT_PILOT = authored({
  shade: true, id: 'vfrb.lab-coat-long-meshy.pilot01', dir: 'lab-coat-long-meshy-pilot01', garment: /^lab coat$/i, slug: 'lab-coat-long', sleeve: 'Long', fits: ['unisex'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'd88bbd38f7e0e68c892426ad01fbf0bb8d85669db1371b2644eff2cdc3940a0b', manifest: '13010f5d9bf3c391e9122e3680c64519336c86abbf6d7f239d47a7f0fc347a40', front: 'fb48c45649d6149f76ca053999dc7b7b695f0867301dee9fe2bf859be573bdfb', back: '306c24512774dc0f6779c6d4c216ee14dd304099254e0a7fa4799d6824a9d9f8' },
  frames: { front: { x0: -0.55126, x1: 0.55666, y0: -0.95095, y1: 0.94008 }, back: { x0: -0.55666, x1: 0.55126, y0: -0.94469, y1: 0.9475 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const COLLARLESS_PILOT = authored({
  shade: true, id: 'vfrb.collarless-blazer-meshy.pilot01', dir: 'collarless-blazer-meshy-pilot01', garment: /^collarless blazer$/i, slug: 'collarless-blazer', sleeve: 'Short', fits: ['female'],
  limitations: [...MESHY_LIMITS, ...TOP_LIMITS],
  sha: { glb: 'b695cfc3f05ea02593712ac49d133fe184d371650d1260494752ac4cb024a8c4', manifest: 'd53764d3c03618fc79119792823b499d47b4b467f06757007d9efa12d19d48f7', front: 'e38c35a26f73abb0fc2ad7452cf5af0e4c25b237f9e1cf4f3d33a1e818f6918a', back: 'c9ea9efa7169125bf42ad851c26cf3da76035696377c9c1e655e67ae81598558' },
  frames: { front: { x0: -0.90622, x1: 0.9111, y0: -0.94878, y1: 0.94604 }, back: { x0: -0.91053, x1: 0.90622, y0: -0.9489, y1: 0.94534 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'body', colorKey: 'body' }, ...SLEEVES],
});
const SHORTS_PILOT = authored({
  shade: true, id: 'vfrb.shorts-meshy.pilot01', dir: 'shorts-meshy-pilot01', garment: /^shorts$/i, slug: 'shorts', limitations: MESHY_LIMITS,
  sha: { glb: '72e8f8909ee0d89c2a6b05d6744443e6c2536b7007e95cba56d0d2a93de1ff36', manifest: 'e3cbc1df0e4baf78053981c5d0f7d3c7ca385ec86885275d1b8e4ea652e48708', front: 'ebaf75800d57c2ba768e1147cdb81b786b8637acf75a5be8371b638a80845883', back: 'c577767311e1c92849600214ece456b13d787fdbfe8192da36d2b0090c764889' },
  frames: { front: { x0: -0.85592, x1: 0.86388, y0: -0.93584, y1: 0.93661 }, back: { x0: -0.86285, x1: 0.84894, y0: -0.93801, y1: 0.93661 } }, scale: 0.509, y: -0.05,
  parts: [{ node: 'leg_l', colorKey: 'legL', fallbackKey: 'body' }, { node: 'leg_r', colorKey: 'legR', fallbackKey: 'body' }, { node: 'waistband', colorKey: 'waistband', fallbackKey: 'body' }],
});
const SKIRT_SCHOOL_PILOT = authored({
  shade: true, id: 'vfrb.skirt-school-meshy.pilot01', dir: 'skirt-school-meshy-pilot01', garment: /^pleated skirt$/i, slug: 'pleated-skirt', limitations: MESHY_LIMITS,
  sha: { glb: '34e0602942f06cee8d9db8e15ae3cf2eb59c047f761aef3704a0ae8b3adbf057', manifest: '010dccb9970cf3b67da317f92d231a545a41e1f3eb492080b7055dc3b6e59e1e', front: '8d2e5b2acaf9710ef477c76ab4c93f9969c7ab62caf07a712a135b4d474252bd', back: '9ea68cbd43f3c2b3090da63c38dbd7be608bd25ea68a5d97c4f96e81fe71308a' },
  frames: { front: { x0: -0.94292, x1: 0.94158, y0: -0.6448, y1: 0.63931 }, back: { x0: -0.94945, x1: 0.94616, y0: -0.64896, y1: 0.63931 } }, scale: 0.509, y: -0.05,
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
}, 1.2545, [1.912, 1.644, 0.471]), slug: 'round-neck', garment: /^round.?neck$/i, sleeve: 'Long' }, POLO_PILOT, POLO_MALE_PILOT, POLO_FEMALE_PILOT, MANDARIN_SHORT_FEMALE_PILOT, ROUNDNECK_SHORT_FEMALE_PILOT, BUTTONDOWN_LONG_FEMALE_PILOT, DRESS_BIR_PILOT, DRESS_MATERNITY_PILOT, BARONG_MALE_PILOT, TWOTONE_MALE_PILOT, SLACKS_MALE_PILOT, JACK_MALE_PILOT, ASYMBLOUSE_FEMALE_PILOT, NOTCHJACKET_PILOT, PEPLUM_PILOT, PANTSUIT_PILOT, CREASED_PILOT, PENCILSKIRT_PILOT, BLOUSE_PILOT, COLLARLESS_PILOT, SCRUB_3Q_PILOT, BLAZER_LONG_PILOT, BLAZER_3Q_PILOT, COLLARLESS_LONG_PILOT, LABCOAT_PILOT, PANTS_PILOT, SHORTS_PILOT, SKIRT_SCHOOL_PILOT, JOGGER_PILOT, SKIRT_PILOT];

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
