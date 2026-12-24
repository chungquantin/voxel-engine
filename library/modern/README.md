# Modern life

People and things for stories set in a city today, in the look of a cutaway doll's house. All original, made by the recipes in this folder.

- **People** (`people.ts`): nam, nam-home, me (Nam's mother), dad, mom, kid, streamer, grandpa, office, cook, worker, boy.
- **Building** (`things.ts`): room, stairs, stairs-ground, roof, elevator, plate-101 to plate-501, ac-unit, water-tank, clothesline. A floor is 56 voxels (3.5 blocks); `CLIMB` holds the points feet follow on the stairs.
- **Rooms**: tube-light (and -off), ring-light (and -off), bed, floor-mat, wardrobe, fridge, kitchenette, tv, altar, fan, plant, bookshelf, desk, dining-table, chair, laptop, meal-tray, bowl, food-bag.
- **Street**: street, motorbike, street-lamp, street-tree, rain, tower-a, -b, -c.
- **Close shot**: phone-order, rice-box, helmet.
- **City street** (`places.ts`): shophouse-a to -e, rice-cart, canopy, stool, street-table, steam, bulb, splash.
- **The country** (`places.ts`): country-room, country-house, country-ground, banana-tree, water-jar, food-cover, portrait, calendar, moon, hills, firefly.

Everyone knows the same everyday clips: `idle walk phone sit sit-phone show slump type desk-sleep eat floor-sit floor-phone floor-eat ride climb pant startle switch-on learn sit-look sit-cry eat-cry sit-smile smile look-up hungry`. Faces blink by themselves; the `-cry` clips run a tear. Seats are 6 voxels high. Phones, bowls and chopsticks appear only in the clips that use them.

**A new person** is a few lines in `people.ts`: skin, hair, cut, top, trousers, and extra shapes on top. Then run `npm run library`, which writes and checks the JSON in `models/`. Do not edit that JSON by hand.

`stories/don-cuoi/set.ts` shows how to stack floors, place things with `inRoom`, and keep each lamp's light inside its own room with `rooms`.
