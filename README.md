# Gacha Lab

39 playable capsule machines. Each one runs on the rules of a different kind of gacha: pity, 50/50, spark, shards, step-up, box, wishlist and so on.

Live at https://vardst.github.io/gachas/. A push to `main` builds and publishes it.

- `src/data` holds the kinds of gacha, the 24 toys and the paint of each machine.
- `src/engine` holds the rules. It knows nothing about the page and has tests.
- `src/three` holds the 3D machines, toys and animation.
- `src/three/worlds.ts`: the place each machine stands in, its lamps, and what floats in its capsules. `src/three/kit.ts` holds the props they are built from.
- `src/pages` and `src/play` hold the pages.

```
npm install
npm run dev       # work on it
npm test          # check the rules
npm run build
npm run measure   # after changing the rules: replays every variant and updates src/data/measured.json
npm run stills    # after changing a model, a colour or a sign: takes new pictures (needs Playwright)
```
