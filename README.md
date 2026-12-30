# ThermoKit media

The `assets-only` branch holds rendered media for ThermoKit. It has its own root and no shared history with the source branches. Keep it separate and append new commits when assets change. Do not merge it into a source branch or rewrite its history.

## Entropy Works

- [Film](media/intro.mp4) · 30 seconds, 1280 × 720, 30 frames per second, H.264 with fast start and no audio.
- [Poster](media/intro.jpg) · 1280 × 720 JPEG for the static view and reduced motion.
- [Small film](media/intro-960.mp4) and [poster](media/intro-960.webp) for the front page · 960 × 540, made from the film with ffmpeg (libx264, CRF 30).

The film follows an ideal-gas piston, a gamma Stirling engine and a separate two-species mixing experiment. The curve counts possible side assignments per particle on a logarithmic scale.

These are storage paths. A consumer should pin an exact commit in its own source tree before copying files from `media/`. This branch contains no workflows and does not publish the site. Keep editable source, the interactive player and tests on the source side.

## `thumbs/`

The pictures of the labs on the [page of all kits](https://tonyxtyan.github.io/PhysicsKits/), which takes them from here at the commit in `assets-only.lock` on `main`. Each lab has `LAB-dark.webp` and `LAB-light.webp`, and four have clips of the same names. Each is 480 by 300 pixels, and its clip, where it has one, is 640 by 400 at 30 frames a second, with no sound. A picture may be larger, 8 by 5: that page makes its own smaller one. ThermoKit's own site draws its pictures when it is built.
