# ThermoKit media

The `assets-only` branch holds rendered media for ThermoKit. It has its own root and no shared history with the source branches. Keep it separate and append new commits when assets change. Do not merge it into a source branch or rewrite its history.

## Entropy Works

- [Film](media/intro.mp4) · 30 seconds, 1280 × 720, 30 frames per second, H.264 with fast start and no audio.
- [Poster](media/intro.jpg) · 1280 × 720 JPEG for the static view and reduced motion.
- [Small film](media/intro-960.mp4) and [poster](media/intro-960.webp) for the front page · 960 × 540, made from the film with ffmpeg (libx264, CRF 30).

The film follows an ideal-gas piston, a gamma Stirling engine and a separate two-species mixing experiment. The curve counts possible side assignments per particle on a logarithmic scale.

These are storage paths. A consumer should pin an exact commit in its own source tree before copying files from `media/`. This branch contains no workflows and does not publish the site. Keep editable source, the interactive player and tests on the source side.

## `thumbs/`

The pictures of the labs, still and moving, on ThermoKit's own [front page](https://tonyxtyan.github.io/ThermoKit/) and on the [page of all kits](https://tonyxtyan.github.io/PhysicsKits/). Both take them from here at the commit in `assets-only.lock` on `main`. Each lab has `LAB-dark.webp` and `LAB-light.webp`, 480 by 300 pixels, and a clip beside each of the same name in `.mp4`, 960 by 600 at 30 frames a second, H.264 with no sound. The page of all kits makes its own smaller ones, 8 by 5. The front page draws its stills when it is built, all but the Joule Box's.

[`record.mjs`](thumbs/record.mjs) makes all of them with the labs' own code, and says how to run it. A clip starts with the lab's still and ends where it began. After a change to how a lab looks, or for a new lab, record it again and commit the files here:

```sh
npm install --prefix /tmp/packages @resvg/resvg-js @napi-rs/canvas
node thumbs/record.mjs PATH/TO/ThermoKit /tmp/packages thumbs LAB
```
