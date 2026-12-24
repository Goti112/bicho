# Bicho

**Draw a creature and watch it learn to walk.**

![A hand-drawn creature falls over, then learns to run](.github/demo.webp)

*Bicho* is Spanish for "critter". A circle is a body and lines are legs. Your doodle becomes a skeleton with muscles and a tiny brain that starts out random. Within seconds it goes from falling over to running. Everything happens in your browser: no server, no accounts, no database.

### [▶ Play it now](https://bicho-inky.vercel.app)

[![CI](https://github.com/Goti112/bicho/actions/workflows/ci.yml/badge.svg)](https://github.com/Goti112/bicho/actions/workflows/ci.yml) · [Español](README.es.md)

## What you can do

- **Train** in four worlds: Plains, Mountain, Ice and Moon.
- **See it learn:** its first stages play back right after birth, and its first try runs alongside it as a ghost.
- **Tweak** the body without wiping what it learned, and compare it with the old one.
- **Open the lab:** watch the brain live, switch off neurons or muscles, follow its evolution and race it against its own ancestors.
- **Push it** and see whether it gets back up, what that cost it, and which parts of the brain reacted.
- **Challenge someone** with a link that carries the whole creature, or export a vertical video with sound.
- **Play offline**, and install it as an app.

It speaks English and Spanish.

## How it works

| Piece | What it does | Where |
|---|---|---|
| Doodle to skeleton | Tells bodies from legs, finds the knees, joins the pieces | [`skeleton.ts`](src/core/skeleton.ts), [`rig.ts`](src/core/rig.ts) |
| Physics | Rigid bars and muscles, position-based, 4 substeps at 60 Hz | [`sim.ts`](src/core/sim.ts) |
| Fast physics | The same in WebAssembly SIMD, two creatures at a time | [`src/train/fast/`](src/train/fast) |
| Brain | One hidden layer of 10 neurons that senses rhythm, balance, ground contact, slope and joint angles | [`sim.ts`](src/core/sim.ts) |
| Learning | Neuroevolution in groups, one per thread: the first refines the champion; the others, when stuck, meet it or start over | [`evolve.ts`](src/core/evolve.ts), [`src/train/`](src/train) |
| Graphics | WebGL2 with custom shaders, no libraries | [`src/view/`](src/view) |
| Lab, video, storage | No UI framework, and a hand-written MP4 muxer | [`src/ui/`](src/ui) |

### A race always gives the same result

Challenges only make sense if a creature runs identically in every browser. So sine, arctangent and hyperbolic tangent are hand-written, the time step is fixed, and genes are 8-bit integers in steps of 1/32: the brain being trained is exactly the one that fits in the link.

The physics exists twice, in TypeScript and in AssemblyScript, and both must agree bit for bit. [`test/fast.test.ts`](test/fast.test.ts) checks it. **If you change one, change the other**, run `npm run fast`, then run the tests.

### What gets rewarded

Distance covered in 10 seconds, multiplied by staying upright and not somersaulting. Surviving adds points, but only while moving forward: without that condition, one-legged creatures learned to stand still.

## Tests

`npm test` runs 124 tests with Vitest, and CI runs them with the build on every push. Among other things, they check that:

- training makes a creature clearly better in each of the four worlds;
- both versions of the physics agree bit for bit, and training with either one produces the same champion;
- a creature survives the trip through a link, and damaged or impossible links are rejected;
- the exported MP4 is well formed, with sound and without;
- the English and Spanish texts have no gaps.

## Run it

```sh
npm install
npm run dev      # development
npm test         # tests
npm run build    # static site, in dist/
npm run fast     # rebuild the fast physics
```

It's a static site, so hosting `dist/` is enough. Social previews need the final address at build time: Vercel provides it, elsewhere use `SITE_URL=https://… npm run build`.

## Contributing

Issues and pull requests are welcome. Code comments are in Spanish; write yours in either language.

To add a language, translate the `Texts` object in `src/i18n.ts` and add its code to `pick`. TypeScript will point out anything missing.

## Known limits

- Up to 40 points and 16 muscles per creature. Busier drawings are simplified automatically.
- Creatures are saved in your browser. Clear its data and they're gone.
- Tested on desktop Chrome and Firefox. Not yet on Safari or on physical phones.

## License

[MIT](LICENSE)
