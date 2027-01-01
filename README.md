# offscript website

The offscript one-page website in three versions, with the shared brand files they are built from and the tools to run, rebuild, check and deploy them.

The sites are plain HTML, CSS and JavaScript. There is no framework, no bundler and no package to install: the tools need only Node. Nothing is loaded from another origin at runtime (fonts, the 3D engine and the smooth-scroll library are self-hosted).

| Version | Folder | What it is | Live preview |
|---|---|---|---|
| Full | `sites/full` | The page over a full-viewport WebGL2 scene (six scroll-driven chapters), with the complete effects and choreography layer. | https://offscript-full.pages.dev |
| Toned | `sites/toned` | The same page, byte-for-byte the same HTML, with effects and animation at about 60 % of the full version. | https://offscript-toned.pages.dev |
| Reskin | `sites/reskin` | The product prototype's own page in the brand's colours and type, with a light CSS motion layer. No 3D engine. | https://offscript-reskin.pages.dev |

All three show the same content and the same product screens and mockups.

## Prerequisites

- **Node.js 18 or newer.** Verified with Node 18.20.8, 20.20.2 and 24.20.0 on Windows 11. Nothing older was tried. macOS and Linux were not run; the tools use only Node's standard library and no shell features.
- **git**, to clone.
- Nothing else for running, building and checking. Two optional tasks download packages when you run them, and only then:
  - deploying to Cloudflare Pages fetches Wrangler through `npx` (and needs a Cloudflare account);
  - rebuilding the 3D engine from its source installs three.js and esbuild into `engine/node_modules`.

There is no `npm install` step. `package.json` has no dependencies; it is there for the scripts.

## Quick start

```
git clone <repository url> offscript-website
cd offscript-website

npm run serve:full       # http://127.0.0.1:4173/
npm run serve:toned      # http://127.0.0.1:4174/
npm run serve:reskin     # http://127.0.0.1:4175/
```

Each command serves that site's `public/` folder the way a static host does (`index.html` for `/`, `404.html` with status 404 for anything missing, no caching) and prints its address and process id. The three can run at the same time. Stop one with Ctrl+C.

Another port: `npm run serve:full -- 8080`.

Any static server pointed at `sites/<site>/public` works as well. Opening `public/index.html` from disk also works; the engine then skips its optional textures, because a browser treats `file://` images as cross-origin for WebGL.

## Project structure

```
sites/
  full/                 full-intensity engine site
    public/             THE SITE: what is served and deployed
    src/index.html      the page without the product screens (edit this, not public/index.html)
    tools/              serve, sync-brand, build, check
    README.md           detail: journey mapping, fallback ladder, files
  toned/                the 60 % version
    public/             THE SITE
    tools/              serve, sync-brand, tone-engine, copy-pages, check
    README.md           detail: how "40 % less" is defined, the effect table
  reskin/               the prototype in brand colours and type
    public/             THE SITE
    src/index.html
    tools/              serve, sync-brand, build, check
    README.md           detail: the motion system, colour and type mapping, layout changes
shared/
  brand/                the single source of everything the sites share
    fonts.css  tokens.css  components.css
    product-screens.css  product-screens.js
    product-screens/parts/*.html      the 13 product screens and mockups
    product-screens/build.mjs         their generator (needs a file that is not in this repository; see below)
    assets/fonts/  assets/logo/  assets/img/
    assets/engine/ub-engine.js        the built 3D engine (UberEngine 2.0.0, three.js r170 inside)
engine/                 source of ub-engine.js; only needed to change the engine
tools/                  repository-level tools: deploy, engine rebuild, verify-output
docs/NOTES.md           decisions, the tone dial, known issues, the before-launch list
licenses/               full texts of the third-party licences
LICENSE                 all rights reserved
THIRD-PARTY-LICENSES.md what is third-party, where it is, under which licence
```

### What is hand-written and what is generated

| Hand-written (edit these) | Generated or copied (never edit; rebuild) |
|---|---|
| `shared/brand/*` | `sites/*/public/assets/brand/**`, `public/assets/img/**` (copies of `shared/brand`) |
| `sites/full/src/index.html`, `sites/reskin/src/index.html` | `sites/full/public/index.html`, `sites/reskin/public/index.html` |
| `sites/<site>/public/assets/css/site.css`, `public/assets/js/site.js` | `sites/full/public/assets/engine/ub-engine.js` (copy of the shared engine) |
| `sites/full/public/404.html`, `assets/js/config.js`, `assets/js/boot.js`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, favicons, icons | the same seven text files in `sites/toned/public` (copies of the full site's) |
| `sites/reskin/public/404.html`, `assets/js/config.js`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, favicons, icons | `sites/toned/public/assets/engine/ub-engine.js` (the shared engine, patched by `tone-engine.mjs`) |
| `sites/*/public/assets/vendor/lenis.min.js` is vendored: Lenis 1.1.13, unmodified | |

The generated files are committed, so a clone runs and deploys without a build.

## Scripts

Run from the repository root.

| Script | What it does |
|---|---|
| `npm run serve:full` / `serve:toned` / `serve:reskin` | Local preview on 4173 / 4174 / 4175. |
| `npm run build` | Rebuilds everything generated, for all three sites: copies the brand files from `shared/brand` (patching the engine for the toned site), writes `public/index.html` of the full and reskin sites from `src/index.html` plus the product screens, copies the full site's pages into the toned site. |
| `npm run build:full` / `build:toned` / `build:reskin` | The same for one site. Build `full` before `toned`: the toned site copies the full site's pages. |
| `npm run sync` | Only the brand-file copy, for all three. |
| `npm run check` | Static checks of all three sites (see "Checks"). Exit code 1 on any failure. |
| `npm run check:full` / `check:toned` / `check:reskin` | The same for one site. |
| `npm run verify` | Rebuilds all generated files into a temporary folder and compares the three `public/` folders with the committed ones byte for byte. Changes nothing. |
| `npm test` | `check`, then `verify`. |
| `npm run deploy:full` / `deploy:toned` / `deploy:reskin` | Checks the site, then deploys its `public/` to Cloudflare Pages. Add `-- --dry-run` to see the command without deploying. |
| `npm run build:engine` | Rebuilds `ub-engine.js` from `engine/src` (downloads three.js and esbuild). Only after an engine change. |
| `npm run check:engine` | Builds the engine and compares it with the committed bundle, without replacing it. |

Every tool can also be run directly, for example `node sites/reskin/tools/check.mjs`; none depends on the current directory.

## How the shared brand files reach the sites

```
shared/brand/fonts.css, tokens.css, components.css          ──┐
shared/brand/product-screens.css, product-screens.js          │  sync-brand.mjs      sites/<site>/public/assets/brand/
shared/brand/assets/fonts, assets/logo                        ├─ (byte-for-byte  ──► sites/<site>/public/assets/img/
shared/brand/assets/img (stills, og image)                    │   copy)              sites/full/public/assets/engine/
shared/brand/assets/engine/ub-engine.js                     ──┘
                                                 └─ tone-engine.mjs (13 patches) ──► sites/toned/public/assets/engine/

sites/<site>/src/index.html + shared/brand/product-screens/parts/*.html ── build.mjs ──► sites/<site>/public/index.html
sites/full/public/{index.html, 404.html, config.js, boot.js, robots, sitemap, manifest} ── copy-pages.mjs ──► sites/toned/public/
```

`tokens.css` is the single token source: colour, type scale, space, layout, shape, motion, 3D and post values, z-layers, all as custom properties on `:root`. `components.css` holds the base styles, the `.t-*` type classes and the components. A page imports `fonts.css`, `tokens.css`, `components.css`, `product-screens.css`, then its own `site.css`.

The reskin site takes fewer files than the engine sites: no engine and no chapter stills.

### Change a token or a component

1. Edit `shared/brand/tokens.css` or `shared/brand/components.css`.
2. `npm run build`
3. `npm run check`
4. Look at all three sites: the files are shared, so the change lands in each.

A site-only change goes in that site's `public/assets/css/site.css`. The reskin's check rejects a raw colour there (`#hex`, `rgb()`, `rgba()`): use a token.

### Change a product screen or mockup

The screens are in the product's own colours by decision; they do not use the brand tokens (see `docs/NOTES.md`).

1. Markup: edit the part in `shared/brand/product-screens/parts/`. Styling: `shared/brand/product-screens.css` (everything is scoped under `.ps`; the palette is the `--ps-*` properties at the top). Behaviour: `shared/brand/product-screens.js`.
2. `npm run build`, then `npm run check`.
3. Look at all three sites.

`shared/brand/product-screens/build.mjs` is the generator that first produced `product-screens.css` and the parts from the product prototype's source file. That file is not in this repository, so the generator exits with a message in a plain clone and is not part of `npm run build`. The committed CSS and parts are the working source. If you have the prototype file: `node shared/brand/product-screens/build.mjs <path to G3-System.dc.html>`. Note that it overwrites hand edits.

### Change the page around the screens

Full and reskin: edit `sites/<site>/src/index.html`, never `public/index.html`. A line that is exactly `<!-- ps:name -->` is replaced by `shared/brand/product-screens/parts/name.html`. Then `npm run build`.

The toned site has no `src/`: its pages are the full site's. Edit the full site, then `npm run build`.

### Change the 3D engine

See `engine/README.md`. In short: edit `engine/src`, `npm run build:engine`, `npm run build`, `npm run check`. The toned site's patch tool stops if one of its 13 exact matches no longer fits the new bundle; update `sites/toned/tools/tone-engine.mjs` then.

## The tone dial

The toned site's intensity is one number: `TONE = 0.6` near the top of `sites/toned/public/assets/js/site.js`. `1` is the full site.

What follows the number by itself:

- the engine, through `window.UB_TONE`: bloom, god-rays, aberration, field of view, warp, lensing, exposure, saturation, particle count, streaks, drift, shake, flash, camera roll, grain, scanlines;
- the page effects that the script drives: pointer parallax, headline stagger, the pinned "why" beats.

What does not:

- the CSS amplitudes in `sites/toned/public/assets/css/site.css`. Each softened value there is written out as the full site's value × 0.6 and marked "toned" in a comment. For a different intensity, recompute those by hand;
- the five effects the toned site removes altogether (glitch burst, scramble, magnetic actions, cursor ring, the scanline overlay over the live engine).

After changing it: reload. No build is needed, because `site.js` is hand-written and the engine reads the dial at run time. Under reduced motion the dial is forced to 1, so the stills match the full site's.

To change how the engine responds to the dial, edit the patch list in `sites/toned/tools/tone-engine.mjs`, then `npm run build:toned`.

The full list of what is softened, removed and kept, with values, is in `sites/toned/README.md`.

## The contact form

Each site has its own `public/assets/js/config.js`:

```js
window.OFFSCRIPT_CONFIG = {
  formEndpoint: '',                     // set before launch
  contactEmail: 'hello@offscript.com',  // confirm before launch
  requireWorkEmail: true,               // refuse free mailbox domains
  formTimeoutMs: 12000
};
```

Set it in `sites/full/public/assets/js/config.js` and `sites/reskin/public/assets/js/config.js`. The toned site's `config.js` is a copy of the full site's: run `npm run build:toned` (or `npm run build`) after editing the full one, otherwise `npm run check` fails.

**Request.** When `formEndpoint` is set, the site sends:

```
POST <formEndpoint>
Content-Type: application/json
Accept: application/json

{ "intent": "Run my own brokerage" | "Add digital assets to my app",
  "email": "name@company.com",
  "page": "<url of the page>",
  "sentAt": "<ISO 8601 time>" }
```

**Response.** Any 2xx status is success; the body is ignored. Anything else, a network error, or no answer within `formTimeoutMs` shows the failure message with the contact address. Because the request is cross-origin JSON, the endpoint must answer the CORS preflight and allow the site's origin.

**Fallback.** While `formEndpoint` is empty, the form validates and then opens the visitor's email app with a message to `contactEmail` (`mailto:`), and shows the address. Without JavaScript the form's `action` is the same `mailto:` address.

**Validation in the browser**: the email is required and must look like an address; with `requireWorkEmail` free mailbox domains are refused. A hidden field named `website` is a honeypot. None of this replaces validation at the endpoint.

The contact address also appears in the form's `action` in `src/index.html`. Change it there as well, then build.

## Test switches

Add to the address:

| Switch | Sites | Effect |
|---|---|---|
| `?motion=reduce` | all three | The page as a visitor who asks for reduced motion gets it. Full and toned: one engine still per chapter, no pins, no smooth scroll, no flash. Reskin: every state final, nothing moves. |
| `?webgl=off` | full, toned | The no-WebGL path: a CSS scene and one still per chapter; the engine file is not downloaded. |

The system setting "reduce motion" has the same effect as the first switch.

## Checks

```
npm run check       # static checks, all three sites
npm run verify      # a clean rebuild reproduces the committed public/ folders byte for byte
npm test            # both
```

`check` fails, with a list, if in a site's `public/`:

- a local `href`, `src`, form `action` or CSS `url()` does not resolve to a file;
- an `#anchor`, `aria-controls`, `aria-labelledby`, `aria-describedby` or `label[for]` has no matching id, or an id is used twice;
- a page loads something from another origin (links and the canonical URL are allowed);
- `site.css` uses a custom property that is defined nowhere and has no fallback;
- `<html>` has no `lang`, a page has no `<title>`, an `<img>` has no `alt`;
- a required file is missing (favicons, manifest and its icons, `robots.txt`, `sitemap.xml`, the Open Graph image; for the engine sites also the engine and Lenis);
- the internal direction name appears in `index.html`, `404.html` or `site.js`;
- a copy under `public/` differs from `shared/brand` (for the toned engine: from the shared engine passed through `tone-engine.mjs`);
- full and reskin: `public/index.html` is not what `src/index.html` plus the product screens give;
- toned: one of the seven copied files differs from the full site's;
- reskin: `site.css` contains a raw colour.

These are static checks. They do not open a browser. After a visual change, look at the page at 390, 768, 1024 and 1440 px wide, with both test switches, and watch the console.

Both commands work on Windows after a normal clone because `.gitattributes` turns off line-ending conversion (`* -text`). Do not remove it: the comparisons are byte for byte. Set your editor to LF (`.editorconfig` does).

## Deploying

Each site is a folder of static files: deploy `sites/<site>/public`. It must sit at the **root of its domain**, because `404.html` uses root-absolute paths. There is no server side.

### Cloudflare Pages

The three previews above are Cloudflare Pages projects named `offscript-full`, `offscript-toned` and `offscript-reskin`, deployed by direct upload with Wrangler. To deploy to them you need access to the Cloudflare account that owns them; otherwise create projects of your own and pass their names.

Log in once:

```
npx wrangler login
```

(or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment; never commit them). No account id or token is stored in this repository.

Deploy, from the repository root:

```
npx wrangler pages deploy sites/full/public   --project-name offscript-full   --branch main
npx wrangler pages deploy sites/toned/public  --project-name offscript-toned  --branch main
npx wrangler pages deploy sites/reskin/public --project-name offscript-reskin --branch main
```

`--branch main` makes it a production deployment when `main` is the project's production branch; any other branch name gives a preview deployment with its own URL.

The helper scripts run the site's check first and then exactly that command:

```
npm run deploy:reskin -- --dry-run                           # check, print the command, deploy nothing
npm run deploy:reskin                                        # check, then deploy
npm run deploy:reskin -- --project-name my-project --branch preview
```

A new project: `npx wrangler pages project create <name> --production-branch main`, then deploy to that name.

**Wrangler 4 and `--force`.** When these projects were first created and deployed with Wrangler 4.177.0, run from an AI coding agent, Wrangler did not deploy to Pages: it tried to hand the Pages command over to Cloudflare Workers ("the latest version of Cloudflare Pages, now part of Cloudflare Workers"), and a `wrangler.jsonc` was left behind. Adding `--force` to the same command made it target classic Pages:

```
npx wrangler pages deploy sites/full/public --project-name offscript-full --branch main --force
```

`--force` is not listed in `wrangler pages deploy --help` in 4.177.0, but it exists ("Force this project to be treated as a Pages project"). According to Wrangler's own message it is needed only the first time, when the project is created or first deployed; once the project exists, the plain command goes to Pages. The helper passes it through: `npm run deploy:full -- --force`. If Wrangler writes a `wrangler.jsonc`, `wrangler.json` or `wrangler.toml` into the repository, delete it (they are ignored by git here). This was observed with that one version; other versions may behave differently.

After a deploy, load the site, both test switches, and a missing URL (it should show the 404 page with status 404).

### Any other static host

Upload the contents of `sites/<site>/public` to the web root. Netlify, Vercel, GitHub Pages, S3 with CloudFront, nginx: all work, there is nothing to build. Ask the host for:

- `404.html` served with status 404 for missing URLs (Cloudflare Pages, Netlify and GitHub Pages do this by themselves);
- compression (gzip or brotli) for `.js`, `.css`, `.svg`, `.html`;
- the usual content types, including `font/woff2` and `application/manifest+json` for `site.webmanifest`;
- long caching for `assets/` only if you add a version query to the links when a file changes (the file names are not hashed).

A Content-Security-Policy that fits: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' <form endpoint origin>`. Inline style is needed for per-element custom properties. The full and toned pages have no inline script apart from the JSON-LD data block. The reskin page has one small inline script in the head (the motion gate), so it also needs `script-src 'self' 'unsafe-inline'` or a hash of that script. This policy was not tested on a live host.

A sub-path (`example.com/site/`) is not supported as the files stand: the 404 page and some links are root-absolute.

## Before a real launch

The three previews are previews. Not done yet:

1. **Form endpoint.** `formEndpoint` is empty in each `config.js`, so the form only opens the visitor's email app. Set it, and build an endpoint that validates, allows the site's origin and stores or forwards the enquiry.
2. **Contact email.** `hello@offscript.com` is in each `config.js` and in the form `action`. It was taken from an older content source, not from the product prototype. Confirm it.
3. **Domain.** `https://offscript.com/` is written into each site's canonical link, Open Graph, Twitter and JSON-LD tags (`src/index.html`; the reskin's too), `public/robots.txt` and `public/sitemap.xml`. Confirm or replace it, then build. Until then the previews on `pages.dev` declare `offscript.com` as their canonical address.
4. **Privacy notice** for the email field. There is no copy and no link yet.
5. **Open Graph image.** `public/assets/img/og.jpg` (from `shared/brand/assets/img/ub-og-composite.jpg`) carries the line "Become the rail." Confirm or replace it.
6. **Browsers and devices not yet tested**: Safari (macOS and iOS), Firefox, any real phone or tablet, a low-end or integrated-GPU machine, a 60 Hz display. See below.
7. **Repository licence.** `LICENSE` is an "all rights reserved" notice put there as a safe default. The owner should confirm it.
8. Decide which of the three versions goes live.

## Browser support

What was actually run: Microsoft Edge (Chromium) on Windows 11, through Playwright, at 390, 768, 1024 and 1440 px wide (the reskin at 23 widths from 360 to 2560; the engine sites also at 1920), with a real GPU, with both test switches, with the console watched. Nothing else was run.

The last run was on a fresh clone of this repository, in Edge 159 at 1440 × 900 and 390 × 844: each site loaded with no console error or warning, no failed request and no horizontal overflow; the engine went live on the full and toned sites; One / Embed, Receive / Trade / Pay, the four agent tabs and the decision buttons responded to pointer clicks on all three; both test switches and the 404 page behaved as described.

What the code needs:

- **Full and toned**: WebGL2 for the scene (current Chrome, Edge, Firefox, Safari 15+). Without it, or on any engine error, the page shows a CSS scene with stills and stays fully usable. The engine lowers its own quality on slow frames.
- **Reskin**: the individual `translate` / `scale` / `rotate` properties, `:where()`, `color-mix()` and container query units. All are in current browsers; an older browser gets the page and fades without some of the movement. This reasoning was not tested on an old browser.
- **All three**: without JavaScript every section is visible and the form is a `mailto:` form.

## Known issues

- Full: the overload flash fires every time scroll passes the overload point, not once per visit. Fixed in the toned site only.
- Full: on wide desktops (from 1200 px) the hero headline runs across the monolith and sun. Fixed in the toned site only.
- Full: on the development machine the engine's fps ladder dropped from the high tier to med during the second chapter (47 fps there). The toned site stayed on high. Not measured on other hardware.
- Reskin: at 360 px wide, below the 390 px floor the design assumes, one platform strip clips by 5 px.
- Reskin: Edge prints one info-level console line of its own, "Images loaded lazily and replaced with placeholders". It is a browser notice about lazily loaded images, not an error; the full and toned sites did not show it.
- All: the arrow `→` is not in the Latin subset of JetBrains Mono and falls back to the system monospace font.
- All: canonical and Open Graph URLs point at `https://offscript.com/` (see "Before a real launch").
- All: a site must be at the root of its domain.
- Toned: comments at the top of its `site.css` and `site.js` call the full site `../website`, the folder's name before this repository. They were left so that the served files stay identical to the deployed ones.
- `shared/brand/product-screens/build.mjs` cannot run without a file that is not in this repository (see "Change a product screen or mockup").

More background, and the decisions behind the three versions, in `docs/NOTES.md`.

## Licence

Proprietary, all rights reserved: see `LICENSE`. Third-party components (three fonts under the SIL Open Font License, three.js and Lenis under MIT) keep their own licences: see `THIRD-PARTY-LICENSES.md` and `licenses/`.
