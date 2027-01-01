# Project notes

The facts a new developer needs that the code does not say by itself. Setup and commands are in the [root README](../README.md); per-site detail is in each `sites/<site>/README.md`.

## What this is

One page, three versions. The content is the same in all three: nav, hero, two product paths (Offscript One, Offscript Embed), platform, agents, why Offscript, contact form, footer. Content and structure come from the client's product prototype, direction "3 · System". The brand direction is called "Ubermensch 2.0" internally; that name must not appear in customer-facing files, and each site's check fails if it does.

| Version | Folder | What it is |
|---|---|---|
| Full | `sites/full` | The page over one fixed full-viewport WebGL2 canvas (UberEngine 2.0.0, three.js r170): one world, six scroll-driven chapters, HDR post stack, smooth scroll (Lenis), pinned sections, split type, glitch, cursor ring, HUD. |
| Toned | `sites/toned` | The same HTML byte for byte, with effects and animation at about 60 % of the full version ("40 % toned down"). Only `site.css`, `site.js` and the engine file differ. |
| Reskin | `sites/reskin` | The prototype's own page in the brand's colours and type, laid out on the brand grid, with a CSS / IntersectionObserver motion layer. No engine, no WebGL, no smooth-scroll library. |

All three use the same product screens and mockups, from `shared/brand/product-screens*`.

## Decisions that are easy to undo by accident

1. **Product screens keep the product's own colours** (client decision, 1 January 2027). They are not mapped to brand tokens and are not forced dark; the customer's own app in the Embed demo is light. The palette lives as `--ps-*` properties inside `.ps` only (`shared/brand/product-screens.css`). What the brand controls in a screen: type (Sora, declared once more as "Sora Screens" at `size-adjust: 94.5%` because Sora sets 5 to 6 % wider than the face the fixed layouts were drawn in, and JetBrains Mono) and the surround (`--ps-frame` ring, black shadow).
2. **One aqua action per view.** Plasma Aqua (`--action`) is for actions and is capped at about 12 % of a view. That is why the reskin's accent fields use `--surface-raised` under an Ultraviolet glow, and why the nav action is an outline.
3. **The brand files have one source**: `shared/brand/`. The copies under `sites/*/public/assets/brand`, `assets/engine` and `assets/img` are never edited; the checks compare them byte for byte.
4. **The toned site is not a second design.** It must keep the full site's HTML. Its check fails if `index.html`, `404.html`, `config.js`, `boot.js`, `robots.txt`, `sitemap.xml` or `site.webmanifest` differ from the full site's.
5. **The engine is not edited to tone it.** UberEngine has no public parameter for bloom, aberration, field of view, shake, flash, particle count or grain. `sites/toned/tools/tone-engine.mjs` patches the built bundle with 13 exact text replacements that add one dial, `window.UB_TONE`. Each must match exactly once or the tool stops.
6. **The reskin keeps the prototype's square buttons and tabs.** It is a reskin, not a rebuild in brand components, so there is no chamfer.
7. **No third-party request at runtime**, on any of the three: fonts, engine and Lenis are self-hosted. The checks fail on a remote `src`, `href` (other than links and the canonical) or CSS `url()`.

## The tone dial

`TONE = 0.6` in `sites/toned/public/assets/js/site.js`; `1` is the full site.

- **Engine**: handed over as `window.UB_TONE` before the engine script loads. Keyframed effects keep their resting value and get 0.6 of their swing: `value = rest + (value - rest) × TONE`. Bloom 0.70 → 1.30 (full: 1.70), aberration 0.003 → 0.0108 (0.016), field of view 46° → 56.8° (64°), particles 19.2k / 60k / 90k per tier (32k / 100k / 150k). Shake, flash brightness and duration, camera roll, streaks, drift, grain and scanlines × 0.6. Under reduced motion the dial is 1, so the stills are the full site's.
- **Script-driven page effects** read the same constant.
- **CSS amplitudes are written out**, not computed: each softened value in the toned `site.css` is the full site's value × 0.6, marked "toned" in a comment. Changing `TONE` does not change them.
- Five page effects are removed in the toned site: glitch burst, scramble, magnetic actions, cursor ring, the CSS scanline overlay over the live engine.
- Two faults of the full site are fixed in the toned site only: the overload flash fires once per page load (full: on every pass), and from 1200 px the hero headline stays left of the monolith and sun (full: it runs across them).

The full table is in `sites/toned/README.md`.

## The engine and the page (full and toned)

| Engine chapter | Progress | Section |
|---|---|---|
| 0 summit | 0.000–0.167 | Hero and the first product view |
| 1 ascent | 0.167–0.333 | Products |
| 2 lattice | 0.333–0.500 | Platform: pinned index of six, then Balances |
| 3 rails | 0.500–0.667 | Agents |
| 4 core | 0.667–0.833 | Why Offscript: three pinned beats; the overload at 0.78 fires the flash and locks the `$200B` odometer |
| 5 monolith | 0.833–1.000 | Contact form and footer |

Fallback ladder, which must survive any change: the engine's own quality tiers and fps ladder; no WebGL2 or an engine error gives a CSS scene plus one still per chapter, and the engine file is never downloaded; reduced motion gives one engine still per chapter with no pins, no smooth scroll and no flash; if `site.js` has not started after 3 s, `boot.js` drops the motion classes and the page is a plain document; without JavaScript all content is visible and the form posts to `mailto:`.

Why WebGL2 and a local bundle: an earlier version used a WebGPU-only shader library loaded from a CDN at runtime. Without WebGPU or without the CDN it froze silently; with both it ran at 15 to 19 fps on an integrated GPU.

## The reskin's motion system

- Brand motion tokens only: `--dur-snap` 240 ms, `--dur-impact` 640 ms, `--dur-ascend` 1400 ms, `--dur-orbit` 2400 ms, the matching `--ease-*`, `--stagger-block` 80 ms, `--fx-pointer-lerp` 0.06. Local derived properties in `site.css`: `--t-snap`, `--step-fine`, `--dur-drift`, `--bar-h`.
- Only `opacity`, `translate`, `scale` and `rotate` animate, so nothing is laid out again. No dependency. No scroll listener: `IntersectionObserver` decides what has been seen and which section is current.
- Load entrance is pure CSS. Scroll entrances happen once. State changes (One / Embed, Receive / Trade / Pay, agent tabs, decisions) replay a short entrance. Two ambient effects: glow drift (paused off screen) and a pointer lean on the hero window and phone (fine pointers only).
- Gates: an inline head script sets `m` (motion allowed) or `rm` (reduced: system setting or `?motion=reduce`) on `<html>` before first paint. No script: the page is complete. If `site.js` has not started after 3 s, `m` is dropped and everything shows.
- The product screens cannot carry marks (they are shared files), so they are addressed by selector: the list at the top of part 2 of "MOTION" in `site.css` and the `RV` list in `site.js` must stay the same.

The full description is in `sites/reskin/README.md`.

## The product-screens kit

- `shared/brand/product-screens.css`: the screens' CSS, scoped under `.ps`.
- `shared/brand/product-screens.js`: behaviour (`window.OffscriptScreens`): paths, Embed states, agent cases, decisions, "seen".
- `shared/brand/product-screens/parts/*.html`: 13 parts. A site's `src/index.html` places a part with a line `<!-- ps:name -->`; `tools/build.mjs` writes `public/index.html`.
- `shared/brand/product-screens/build.mjs`: the generator that made the CSS and the parts from the prototype's source file. **That source file is not in this repository** (it is a capture of a third-party-hosted prototype and is not ours to redistribute), so the generator cannot run in a plain clone. The committed CSS and parts are the working source: edit them by hand. Anyone who has the prototype file can pass its path to the generator; on the machine where this repository was made that reproduced the committed files byte for byte.
- The port was compared with the prototype at 13 states × 4 widths before the kit was adopted: 0 px different at 390 / 768 / 1024 except two cases of 5 and 10 px, and 0.12 % of glyph-edge pixels at 1440.

## Where the values in the brand files came from

`tokens.css` is the single token source (colour, type scale, space, layout, shape, motion, 3D / post, z-layers), as custom properties on `:root`. `components.css` holds the base, the `.t-*` type classes and the components. Both were written for the brand guide page, which is not in this repository. Import order: `fonts.css`, `tokens.css`, `components.css`, then `product-screens.css`, then the site's own `site.css`.

Breakpoints 390 / 768 / 1024 / 1440; content max 1440; dark only on screen; left-aligned text; British spelling; "offscript" in lowercase in the wordmark, "Offscript" in prose as the prototype writes it.

## Known issues

- **Full**: the overload flash fires every time scroll crosses progress 0.78, not once. On wide desktops the hero headline crosses the monolith and sun. Both are fixed in the toned site only.
- **Full**: on the development machine the fps ladder dropped the full site from the high tier to med during the ascent (47 fps there); the toned site stayed on high.
- **Reskin**: at 360 px wide (below the 390 px floor) one platform strip clips by 5 px.
- **Reskin**: a block whose top sits in the bottom tenth of the window waits until it is scrolled a little further. By design.
- **All**: `→` is not in the Latin subset of JetBrains Mono, so it renders from the system mono fallback.
- **All**: `404.html` uses root-absolute paths, so a site must sit at the root of its domain.
- **All**: canonical, Open Graph and sitemap URLs say `https://offscript.com/`, also on the three `pages.dev` previews.
- **Toned**: comments at the top of its `site.css` and `site.js` call the full site `../website`, the folder's old name. They are left as they are so that the served files stay identical to what is deployed.
- **Reskin**: the copyright line is the prototype's, "© 2026 Offscript".
- Arabic typography is not specified. The film loops the brand guide plans (ub-v1 to v3) do not exist; the engine covers those moments.
- The generated stills run a little bluer than Plasma Aqua.

## Before a real launch

1. **Form endpoint.** `formEndpoint` is empty in each site's `public/assets/js/config.js`; the form falls back to `mailto:`.
2. **Contact address and domain.** `hello@offscript.com` comes from an older content source, not from the prototype. `https://offscript.com/` is written in the canonical link, Open Graph, Twitter and JSON-LD tags, `robots.txt` and `sitemap.xml`.
3. **Privacy notice** for the email field. No copy exists.
4. **Open Graph image** (`assets/img/og.jpg`) still carries the line "Become the rail."
5. **Browsers and devices.** Tested in Chromium only (Edge, and Chrome for the brand files), on one Windows machine with a 120 Hz display. Not tested: Safari, Firefox, any real phone or tablet, a slow machine.
6. **Licence** of this repository: see `LICENSE`. It is a placeholder "all rights reserved" notice until the owner decides.
