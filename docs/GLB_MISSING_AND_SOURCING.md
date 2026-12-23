# Build from scratch: ano ang may 3D at ano ang wala (Account 7, 2026-12-23)

Galing sa registry ng code (`stepCombos` + `bakedCombosFor`, pilot on): 42 na fit/sleeve ang may flat panel editor at 3D; 13 ang wala.

## Wala pa (kailangan ng bagong source model)

| # | Garment | Fit | Sleeve | Hanapan ng reference |
|---|---|---|---|---|
| 1 | Polo Shirt | Men | Long sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=men%20long%20sleeve%20polo%20shirt%20ghost%20mannequin%20front%20back) |
| 2 | Polo Shirt | Women | Long sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=women%20long%20sleeve%20polo%20shirt%20ghost%20mannequin%20front%20back) |
| 3 | Polo Shirt | Unisex | Long sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=plain%20long%20sleeve%20polo%20shirt%20flat%20lay%20front%20back) |
| 4 | Button-Down | Unisex | Short sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=short%20sleeve%20button%20down%20uniform%20shirt%20ghost%20mannequin%20front%20back) |
| 5 | Button-Down | Unisex | Long sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=long%20sleeve%20button%20down%20uniform%20shirt%20ghost%20mannequin%20front%20back) |
| 6 | Button-Down | Women | Short sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=women%20short%20sleeve%20button%20down%20blouse%20uniform%20ghost%20mannequin) |
| 7 | Scrub Top | Men | 3/4 sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=men%203/4%20sleeve%20scrub%20top%20ghost%20mannequin%20front%20back) |
| 8 | Scrub Top | Unisex | 3/4 sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=unisex%203/4%20sleeve%20scrub%20top%20flat%20lay%20front%20back) |
| 9 | Mandarin Blouse | - | Short sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=mandarin%20collar%20blouse%20uniform%20short%20sleeve%20ghost%20mannequin) |
| 10 | Mandarin Blouse | - | Long sleeve | [Pinterest search](https://www.pinterest.com/search/pins/?q=mandarin%20collar%20blouse%20uniform%20long%20sleeve%20ghost%20mannequin) |
| 11 | Open-Front Blazer | - | - | [Pinterest search](https://www.pinterest.com/search/pins/?q=women%20open%20front%20blazer%20uniform%20ghost%20mannequin%20front%20back) |
| 12 | Belted Tunic Blouse | - | - | [Pinterest search](https://www.pinterest.com/search/pins/?q=belted%20tunic%20blouse%20uniform%20ghost%20mannequin%20front%20back) |
| 13 | Belted Shift Dress | - | - | [Pinterest search](https://www.pinterest.com/search/pins/?q=belted%20shift%20dress%20uniform%20ghost%20mannequin%20front%20back) |

Search links lang ito; hindi pa nabubuksan o nasusuri ang mga resulta.

Kung papayag ang VFRB na iisang model ang Men at Unisex (Polo long, Button-Down, Scrub 3/4), mababawasan ang gagawing model. Desisyon iyon ng owner.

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
