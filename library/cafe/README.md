# Milk tea and money

31 models for a small shop, and for showing where a price goes. `models.ts` holds the recipes; run `node library/cafe/build.ts` after a change.

| To do this | Use |
|---|---|
| Split a price | `slice-goods`, `slice-cup`, `slice-rent`, `slice-staff`, `slice-power`, `slice-tax`, `slice-owner`, stacked at the heights in `START`, with `tea-lid` on top. Two voxels are 1,000 đồng; change the amounts in `COST` |
| Fill a cup | `cup-open` with `fill-tea`, `fill-milk`, `fill-sugar`, `fill-pearls`, `fill-ice` at the same place, clip `in` |
| Show a drink | `milk-tea` |
| Open or close a shop | `tea-shop`, `tea-seven`, `tea-seven-b`, swapped for `tea-shop-off` or `tea-seven-off`; staff stand 0.36 above the pavement behind the counter |
| Order on a phone | `phone-app` clip `tap`, or `phone-app-plain` without a price; `voucher` |
| Put up a price | `price-55k`, `price-75k`, `price-7k` |
| Share, spill, tax | `bread-piece`, `bread-end`, `spill`, `tax-form` |

`stories/tra-sua/shots.ts` uses them. The shops and the app are made up.
