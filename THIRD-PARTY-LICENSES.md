# Third-party licences

Everything in this repository is covered by `LICENSE` (all rights reserved) except the components below, which stay under their own licences. The full licence texts are in `licenses/`, fetched from the sources named here.

## Shipped with the sites

| Component | Version | Licence | Where it is in this repository | Licence text | Text taken from |
|---|---|---|---|---|---|
| Unbounded (variable font, Latin subset) | as served by Google Fonts when the brand files were made | SIL Open Font License 1.1 | `shared/brand/assets/fonts/unbounded-latin.woff2`, copied to `sites/*/public/assets/brand/assets/fonts/` | `licenses/OFL-Unbounded.txt` | `github.com/google/fonts`, `ofl/unbounded/OFL.txt` |
| Sora (variable font, Latin subset) | same | SIL Open Font License 1.1 | `shared/brand/assets/fonts/sora-latin.woff2`, copied as above | `licenses/OFL-Sora.txt` | `github.com/google/fonts`, `ofl/sora/OFL.txt` |
| JetBrains Mono (variable font, Latin subset) | same | SIL Open Font License 1.1 | `shared/brand/assets/fonts/jetbrains-mono-latin.woff2`, copied as above | `licenses/OFL-JetBrainsMono.txt` | `github.com/google/fonts`, `ofl/jetbrainsmono/OFL.txt` |
| three.js | 0.170.0 (r170) | MIT | bundled (tree-shaken, minified) inside `shared/brand/assets/engine/ub-engine.js` and its copies in `sites/full/public/assets/engine/` and `sites/toned/public/assets/engine/` | `licenses/MIT-three.js.txt` | `github.com/mrdoob/three.js`, tag `r170`, `LICENSE` (identical to the file in the npm package) |
| Lenis | 1.1.13 | MIT | `sites/full/public/assets/vendor/lenis.min.js`, `sites/toned/public/assets/vendor/lenis.min.js` (the licence also sits beside each as `lenis.LICENSE.txt`) | `licenses/MIT-lenis.txt` | `github.com/darkroomengineering/lenis`, tag `v1.1.13`, `LICENSE` |

The reskin site (`sites/reskin`) ships the three fonts only: no three.js, no Lenis.

Notes:

- The font files are Latin subsets of the upstream fonts. Under the OFL a subset is a Modified Version; it stays under the OFL, and the OFL text must travel with the fonts, which is why the three texts are kept in `licenses/`. None of the three OFL texts declares a Reserved Font Name.
- The MIT licence asks that the copyright and permission notice be included with copies of the software. `ub-engine.js` names three.js and its licence in its first line; the full text is in `licenses/`. If `licenses/` is not deployed with a site, consider adding the three.js notice to the deployed folder as was done for Lenis.

## Build-time only (not in the repository, not shipped)

| Tool | Version | Licence | Used for |
|---|---|---|---|
| esbuild | 0.24.0 | MIT | bundling `engine/src` into `ub-engine.js`; installed into `engine/node_modules` only by `npm run build:engine` |
| Wrangler | any current | MIT OR Apache-2.0 | deploying to Cloudflare Pages; fetched by `npx` only by `npm run deploy:*` |

## Not third-party

The product screens in `shared/brand/product-screens*` are a port of the client's own product prototype. The generated images in `shared/brand/assets/img/` and the logo files were made for this project.
