# offscript website, full version

The full-intensity engine site (`sites/full`). Setup, the shared brand files, checks and deployment for the whole repository are in the [root README](../../README.md); this file is the detail for this site.

One-page site, Ubermensch 2.0 direction (internal name; it does not appear in the site). Plain HTML, CSS and JavaScript. No framework, no bundler, no CDN, no third-party request at runtime.

- Content and structure: the product prototype's direction "3 · System" (see `docs/NOTES.md` at the repository root).
- Look and behaviour: `../../shared/brand/` (tokens, components) and the brand guide's section 08, motion and 3D (the guide page itself is not in this repository).
- `public/` is the site: the folder that is served and deployed. `src/` and `tools/` are not served.

## Run

```
node tools/serve.mjs          # http://127.0.0.1:4173/  (serves public/; 404.html for missing URLs)   root: npm run serve:full
```

Any static server works (`python -m http.server` in `public/`). Opening `public/index.html` from disk also works; the engine then skips its optional textures.

Test switches: `/?motion=reduce` forces the reduced-motion path, `/?webgl=off` forces the no-WebGL path.

## Build

Nothing is bundled. Three commands keep `public/` honest (from this folder; from the root `npm run build:full` runs the first two and `npm run check:full` the third):

```
node tools/sync-brand.mjs     # copy fonts.css, tokens.css, components.css, product-screens.css / .js, fonts, logo, engine and stills from ../../shared/brand into public/
node tools/build.mjs          # write public/index.html from src/index.html, placing each product screen at its <!-- ps:name --> marker
node tools/check.mjs          # links, anchors, ids, ARIA references, tokens, public/index.html = its sources, brand files identical to shared/brand
```

Never edit `public/assets/brand/`, `public/assets/engine/`, `public/assets/img/` or `public/index.html`. Change `../../shared/brand/` or `src/index.html`, then run the sync and the build.

## Deploy

Upload `public/` as it is to any static host (root README, "Deploying").

Before launch:

1. **Form endpoint (required).** Set `formEndpoint` in `public/assets/js/config.js` (then `npm run build:toned` at the root if the toned site should get the same setting: its `config.js` is a copy of this one). The site sends `POST` with JSON `{ intent, email, page, sentAt }` and treats any 2xx as success; the endpoint must allow the site's origin (CORS). While it is empty the form validates and then opens the visitor's email app addressed to `contactEmail`.
2. Confirm `contactEmail` in `public/assets/js/config.js` and in the form's `action` in `src/index.html` (then build).
3. Confirm the domain. `https://offscript.com/` is written in `src/index.html` (canonical, Open Graph, Twitter, JSON-LD), `public/robots.txt` and `public/sitemap.xml`.
4. Host settings: serve `404.html` for missing URLs (it uses root-absolute paths, so the site must sit at the domain root); gzip or brotli for `.js`, `.css`, `.svg`; long cache for `assets/` (add a version query to the links when a file changes).
5. A Content-Security-Policy can be `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' <form endpoint origin>`. Inline style is needed for per-element custom properties; there is no inline script apart from the JSON-LD data block.

## Files

```
src/index.html        the page without the product screens (edit this, then build)
tools/                serve, sync-brand, build, check
public/               everything below; the deployed folder
index.html  404.html  robots.txt  sitemap.xml  site.webmanifest  favicon.*  icon-*.png  apple-touch-icon.png
assets/brand/      copied from the brand guide (do not edit)
assets/engine/     ub-engine.js, UberEngine 2.0.0 with three.js r170 inside (copied; loaded after first paint)
assets/img/        engine textures, chapter stills for the fallback, og.jpg
assets/vendor/     lenis.min.js 1.1.13 (MIT), self-hosted smooth scroll; optional at runtime
assets/css/site.css   layout and the choreography layer; tokens only
assets/js/boot.js     motion gate and 3 s failsafe (blocking, tiny)
assets/js/config.js   the launch settings
assets/js/site.js     scroll model, engine wiring, pins, tabs, form
```

## How the journey maps to the page

| Engine chapter | Progress | Section |
|---|---|---|
| 0 summit | 0.000–0.167 | Hero, and the first product view |
| 1 ascent | 0.167–0.333 | Products: Offscript One / Offscript Embed |
| 2 lattice | 0.333–0.500 | Platform: pinned index of six, then Balances |
| 3 rails | 0.500–0.667 | Agents: four sample cases |
| 4 core | 0.667–0.833 | Why Offscript: three pinned beats; the overload at 0.78 lands on $200B |
| 5 monolith | 0.833–1.000 | Contact form and footer |

Fallback ladder: quality tiers and the fps ladder are the engine's own. No WebGL2 or an engine error gives the CSS scene plus one still per chapter (the engine file is then never downloaded). Reduced motion gives one engine still per chapter, no pins, no smooth scroll, no flash. If `site.js` has not started after 3 s, `boot.js` drops the motion classes and the page is a plain document. Without JavaScript all content is visible and the form posts to `mailto:`.

## Product screens

The mockups and product screens are the prototype's own (direction "3 · System"), shared with the other two versions of the site. They come from `../../shared/brand/product-screens/parts/*.html` (markup), `assets/brand/product-screens.css` (the product's own colours as `--ps-*` properties, brand type, everything scoped under `.ps`) and `assets/brand/product-screens.js` (Receive / Trade / Pay, the four agent cases, the decisions). They are shown in the product's colours by decision; the customer's own app in the Embed demo is light.

Edit page markup in `src/index.html`, never in `public/index.html`, then run `node tools/build.mjs`. This page only places the screens (`site.css`, "product screens: placement on this page only") and times them: every `[data-ps]` root is `data-ps-manual`, and `site.js` starts its entrance animations with the page's own reveals, under full motion only. The product-path cards and the agent tabs are this page's controls; they drive the kit (`OffscriptScreens.setPath`, `[data-tab]`).
