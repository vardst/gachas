# Gacha Lab

39 playable capsule machines. Each one runs on the rules of a different kind of gacha: pity, 50/50, spark, shards, step-up, box, wishlist and so on.

Live at https://vardst.github.io/gachas/. A push to `main` builds and publishes it.

- `src/data` holds the kinds of gacha, the 24 toys and the paint of each machine.
- `src/engine` holds the rules. It knows nothing about the page and has tests.
- `src/three` holds the 3D machines, toys and animation.
- `src/three/stage.ts` runs a machine page. `table.ts` is the table and wall, `cabinet.ts` the cabinet for the toys you win, `toys.ts` loads the toys.
- `src/three/phone.ts` is the same page up to 860 pixels wide: coins to drag (`coins.ts`), a capsule to twist open, and the cabinet as a drawer. Its labels and buttons are in `src/play/PhoneHud.tsx`.
- `public/figures` holds the 24 toys as small mesh files. They were made in Tripo from the pictures in `art/figures`; `python3 scripts/figures.py <folder of .glb files>` turns a new model into the two files the site loads.
- `src/three/develop.ts` gives a scene that stands still its soft shadows and blur, by laying many pictures over each other. Slow computers skip it.
- `src/pages` and `src/play` hold the pages.

```
npm install
npm run dev       # work on it
npm test          # check the rules
npm run build
npm run measure   # after changing the rules: replays every variant and updates src/data/measured.json
npm run stills    # after changing a model, a colour or a sign: takes new pictures (needs Playwright)
```
