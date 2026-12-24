# Build from scratch: ano ang may 3D at ano ang wala (Account 7, 2026-12-23)

Galing sa registry ng code (`stepCombos` + `bakedCombosFor`, pilot on): 43 na fit/sleeve ang may flat panel editor at 3D; 12 ang wala.

Nadagdag 2026-12-23: Polo Shirt, Women, Long sleeve (model mula sa may-ari; pinaliit sa 16k triangles; `rights_pending`, Not calibrated).

## Wala pa (kailangan ng bagong source model)

Sinuri sa browser-independent audit ng `stepCombos` (pilot on), 2026-12-24.

| # | Garment | Fit / sleeve | Hanapan ng reference |
|---|---|---|---|
| 1 | Open-Front Blazer | Women | [Pinterest search](https://www.pinterest.com/search/pins/?q=women%20open%20front%20blazer%20uniform%20ghost%20mannequin%20front%20back) |
| 2 | Belted Tunic Blouse | Women | [Pinterest search](https://www.pinterest.com/search/pins/?q=belted%20tunic%20blouse%20uniform%20ghost%20mannequin%20front%20back) |
| 3 | Round Neck | Men, Unisex short sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=plain%20round%20neck%20shirt%20ghost%20mannequin%20front%20back) |

Inalis na ang lahat ng 3/4 sleeve sa mapagpipilian. Search links lang ito; hindi pa nabubuksan ang mga resulta.

## Dapat sa picture bago i-convert sa 3D
- Damit lang: walang tao, mukha, o leeg/katawan ng mannequin (ghost mannequin o flat lay).
- Tuwid na harap; kung kaya, may likod din ng parehong damit.
- Nakahiwalay ang mga manggas sa katawan, may kitang puwang mula kili-kili pababa. Dito humihiwa ang baker.
- Isang patong lang: walang nakasilip na panloob sa laylayan o leeg.
- Plain na background, buong damit kita, walang logo o watermark.

## Karapatan
Pag-aari ng iba ang mga litrato sa Pinterest: gamitin lang bilang gabay sa itsura. Para sa model, mas ligtas ang sariling litrato ng totoong uniporme ng VFRB. Mananatiling `rights_pending`, at hindi ilalagay ang litrato sa repo.

## Sinuri at tinanggihan
`shirt-utility-beige-long.glb`: hubog-babae, may bahagi ng mannequin sa leeg at patong sa laylayan; hindi puwedeng Unisex.

## Pagkatapos magkaroon ng GLB
Ipadala ang `.glb`; susukatin ang armhole at kwelyo, i-bake, at susuriin sa 3D.
