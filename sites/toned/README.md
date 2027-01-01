# offscript website, toned variant

Setup, the shared brand files, checks and deployment for the whole repository are in the [root README](../../README.md); this file is the detail for this site. `public/` is the folder that is served and deployed; every file path below without a folder in front is inside it.

The same one-page site as `../full`, with effects and animation at about 60 % of its intensity ("40 % toned down"). Content, copy, section order, every product screen and mockup, the demos and their interactions, navigation, form, config, SEO, favicons and the 404 page are the same: `index.html`, `404.html`, `config.js`, `boot.js`, `robots.txt`, `sitemap.xml` and `site.webmanifest` are byte-identical to `../full`, and `tools/check.mjs` fails if they stop being so.

`../full` remains the full-intensity version. **This variant deliberately sits below the intensity that the brand guide sets in section 08 (Motion & 3D).** The guide is unchanged and still describes the full-intensity site; treat this folder as a calmer alternative, not as the new reference.

Only three files differ from `../full`: `assets/css/site.css`, `assets/js/site.js`, `assets/engine/ub-engine.js` (plus `tools/` and this file).

## Run

```
node tools/serve.mjs          # http://127.0.0.1:4174/   (the full-intensity site uses 4173, so both can run)   root: npm run serve:toned
```

Any static server works. Opening `public/index.html` from disk also works; the engine then skips its optional textures.

Test switches: `/?motion=reduce` forces the reduced-motion path, `/?webgl=off` forces the no-WebGL path. Both paths are the original's: under reduced motion the engine dial is set to 1, so the chapter stills are the same frames as in `../full`.

## Build

Nothing is bundled. These commands keep `public/` honest (from this folder; from the root `npm run build:toned` runs the first two and `npm run check:toned` the third):

```
node tools/sync-brand.mjs     # copy fonts.css, tokens.css, components.css, product screens, fonts, logo and stills from ../../shared/brand; rebuild the toned engine from the shared engine build
node tools/copy-pages.mjs     # copy index.html, 404.html, config.js, boot.js, robots.txt, sitemap.xml, site.webmanifest from ../full/public (run after the full site's build)
node tools/check.mjs          # links, anchors, ids, ARIA references, tokens; brand files identical to shared/brand; engine = toned build of the shared engine; pages identical to ../full/public
node tools/tone-engine.mjs    # only the engine step (also --check)
```

Never edit `public/assets/brand/`, `public/assets/engine/`, the `ub-*.jpg` stills or the seven copied files here.

## Deploy

Exactly as `../full`: upload `public/` as it is to any static host, at the domain root (root README, "Deploying"). The launch list is the same (form endpoint in `assets/js/config.js`, contact address, domain, 404 handling, privacy notice).

## How "40 % less" is defined

One number, `TONE = 0.6`, in `assets/js/site.js`.

1. **Engine and post.** UberEngine 2.0.0 has no public parameter for bloom, aberration, field of view, shake, flash, particle count or grain. The engine source (`engine/` at the repository root) and the shared build (`shared/brand/assets/engine/ub-engine.js`) are not edited. `tools/tone-engine.mjs` makes this site's `ub-engine.js` from the shared build by 13 exact text replacements (each must match exactly once or the tool stops). They add one dial, `window.UB_TONE` (0–1, default 1 = the original engine value for value), which `site.js` sets to `TONE` before the engine script loads, and to 1 under reduced motion. For every keyframed effect the swing is scaled, not the resting value: `value = rest + (value − rest) × 0.6`, where rest is the value at journey progress 0.
2. **Page choreography.** Of 23 DOM effects, 5 are removed, 13 are softened to 0.6 of their distance, blur or glow, and 5 are kept because they are navigation, content or product-demo behaviour.
3. **Unchanged on purpose:** the six-chapter journey and its camera path, the chapter-to-section mapping, pinned section lengths, the two impact moments, the quality tiers' render settings, the fallback ladder, reduced motion, no-WebGL.

Two faults of the original are fixed here only: the flash now fires once per page load (DOM flash and the engine's own flash and shake, for both impacts) instead of every time scroll crosses the overload point; and on wide desktop (from 1200 px) the hero headline is sized and wrapped to stay left of the monolith and portal-sun instead of running across them.

## Effect table

### Engine and post (rest → peak)

| Effect | `../full` | This variant | |
|---|---|---|---|
| Bloom strength | 0.70 → 1.70 | 0.70 → 1.30 | softened |
| God-rays | 0.50 → 1.40 (low 0.40) | 0.50 → 1.04 (low 0.44) | softened |
| Chromatic aberration | 0.003 → 0.016 | 0.003 → 0.0108 | softened |
| Field of view | 46° → 64° | 46° → 56.8° | softened |
| Warp (streak velocity) | 0 → 1.6 | 0 → 0.96 | softened |
| Lensing | 0 → 0.75 | 0 → 0.45 | softened |
| Exposure | 0.95 → 1.15 | 0.95 → 1.07 | softened |
| Saturation drain at overload | 1.0 → 0.5 | 1.0 → 0.7 | softened |
| Overload amount (core shader) | 0 → 1.0 | 0 → 0.6 | softened |
| Particle vortex | 0 → 1.0 | 0 → 0.6 | softened |
| Bloom threshold dip | 1.0 → 0.9 | 1.0 → 0.94 | softened |
| Anamorphic flare | 0.20, range 0.12–0.30 | 0.20, range 0.152–0.26 | softened |
| Particles (low / med / high tier) | 32,000 / 100,000 / 150,000 | 19,200 / 60,000 / 90,000, same brightness each | softened |
| Particle streak length / drift speed | 0.05 / 1.0 | 0.03 / 0.6 | softened |
| Camera shake at the impacts | displacement 1.0, roll 0.02 rad | displacement 0.6, roll 0.012 rad; same decay | softened |
| Engine flash | brightness 0.9 × k, decay e^−3.2t, adds 0.01 aberration | 0.54 × k, decay e^−5.33t (0.6 of the duration), adds 0.006 | softened |
| Impacts (0.78 and 0.975) | fire on every upward crossing | fire once per page load | fixed |
| Camera roll along the journey | ±0.025 rad, +0.05 on the rails | ±0.015 rad, +0.03 | softened |
| Pointer parallax | pointer −1…1 | pointer −0.6…0.6 (public `setPointer`) | softened |
| Engine scanlines | 3 % | 1.8 % | softened |
| Engine grain | 2.2 % | 1.32 % | softened |
| Vignette, fog, sun, clouds, lattice, door opening, camera spline, progress easing, tiers, fps ladder | | same | kept |

### Page choreography

| Effect | `../full` | This variant | |
|---|---|---|---|
| Glitch burst (hero title, after load and on hover) | 600 ms, RGB offset | none | removed |
| Scramble (four mono tags) | 900 ms | none; the text is simply there | removed |
| Magnetic actions | 28 % / 40 % pointer follow | none | removed |
| Cursor ring | 34 px, grows to 64 px | none; the system cursor | removed |
| Stage scanline overlay (CSS, 1 in 3 px at 55 %) | on | none over the live engine; kept on the reduced-motion and no-WebGL scenes, as in the original | removed |
| Split headline (hero) | per character, 36 ms stagger, blur 22 px, rise 0.32 em, scale 1.22 × 0.7 | per character, 21.6 ms stagger, blur 13 px, rise 0.19 em, scale 1.13 × 0.82 | softened |
| Hero sub, actions, cards, cue entry | rise 16 px | rise 10 px | softened |
| Reveals (13) | rise 34 px, blur 10 px | rise 20 px, blur 6 px | softened |
| Scan-beam (3 headlines) | opacity 1, glow 12 / 60 px | opacity 0.6, glow 7 / 36 px | softened |
| Grain overlay | 7 %, 6 fps | 4.2 %, 6 fps | softened |
| Hero product tilt (scroll) | 16°, scale 0.92, opacity from 0.25 | 9.6°, scale 0.952, opacity from 0.55 | softened |
| Platform pin: layer focus | blur 1.4 px, shift 0.9 em | blur 0.8 px, shift 0.54 em | softened |
| Platform frame sweep, plate glow | 4.8 s loop, glow 50 / 40 px | 8 s loop, glow 30 / 24 px | softened |
| Why pin: words, beats, number | word blur 12 px, rise 0.25 em; beat scale 0.96 → 1.14, exit blur 16 px; number blur 14 px, scale 1.12; lock tracking 0.04 em | word blur 7 px, rise 0.15 em; beat scale 0.976 → 1.084, exit blur 9.6 px; number blur 8 px, scale 1.07; lock tracking 0.024 em | softened |
| DOM flash at the overload | opacity 1, 1400 ms, scale 0.4 → 1.6, every pass | opacity 0.6, 840 ms, scale 0.64 → 1.36, once per page load | softened, fixed |
| Tab and state swap (paths, Embed, agents, platform frame) | blur 8 px, rise 10 px | blur 5 px, rise 6 px | softened |
| Contact light and doors | beam to 46 vw, doors ±23 vw, glow 30 px | beam to 27.6 vw, doors ±13.8 vw, glow 18 px | softened |
| Footer logo wipe | from 12 % to full | from 47 % to full | softened |
| Hero headline, 1200 px and wider | up to 88 px, four lines, crosses the monolith and sun | column ends 17 vh left of centre, type sized to it (57 px at 1440 × 900), five lines | fixed |
| Smooth scroll (Lenis, lerp 0.1, anchors 1.8 s) | | same | kept |
| Pinned sections (platform 420 vh, why 380 vh) | | same lengths, so chapters land on the same sections | kept |
| Odometers ($200B locks on the overload) | | same | kept |
| HUD (corner marks, chapter rail, meter, fps), nav roll-away, scroll cue | | same | kept |
| Product demos: path tabs, Embed states, agent cases and decisions, "same customer" rings (the shared product screens; their own tick / chart / count-up animations) | | same | kept |

## Files

```
index.html  404.html  robots.txt  sitemap.xml  site.webmanifest  favicon.*  icon-*.png  apple-touch-icon.png   identical to ../full
assets/brand/      copied from shared/brand (do not edit)
assets/engine/     ub-engine.js: the shared UberEngine 2.0.0 build + the UB_TONE dial (made by tools/tone-engine.mjs; do not edit)
assets/img/        engine textures, chapter stills for the fallback, og.jpg
assets/vendor/     lenis.min.js 1.1.13 (MIT)
assets/css/site.css   layout and the toned choreography layer
assets/js/boot.js     motion gate and 3 s failsafe                identical to ../full
assets/js/config.js   the launch settings                          identical to ../full
assets/js/site.js     scroll model, engine wiring, pins, tabs, form; TONE lives here
```

Beside `public/`: `tools/tone-engine.mjs` (the 13 engine replacements, documented), `tools/sync-brand.mjs`, `tools/copy-pages.mjs`, `tools/check.mjs`, `tools/serve.mjs`.

The journey mapping and the fallback ladder are those of `../full/README.md`.

## Product screens

Same as `../full`: the prototype's own mockups and product screens, from `../../shared/brand/product-screens/` (`assets/brand/product-screens.css` / `.js`, copied by `tools/sync-brand.mjs`), in the product's own colours. `index.html` is not built here: `tools/copy-pages.mjs` copies it from `../full/public` after `node tools/build.mjs` has run there (`tools/check.mjs` fails if the two differ). This copy's `site.css` / `site.js` place and time the screens exactly as the original does; what is softer is what was already softer (the hero tilt, the swap-in, reveals), and the kit's own small entrance animations (ticks, chart draw, count-up) are unchanged.
