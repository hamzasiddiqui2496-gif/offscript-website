# UberEngine 2.0.0 — source

The source of `ub-engine.js`, the WebGL2 scene behind the full and toned sites: one classic script with three.js 0.170.0 bundled inside. `API.txt` is the contract (options, methods, events, scenes, quality tiers, texture slots).

The built file is committed at `shared/brand/assets/engine/ub-engine.js`, and that committed file is what the sites use. **You only need this folder to change the engine.** Nothing here is needed to run, check or deploy the sites.

```
npm run build:engine      # from the repository root: npm ci + build here, then copy dist/ub-engine.js to shared/brand/assets/engine/
npm run build             # then let the three sites take it
npm run check:engine      # build and only compare: is the committed bundle exactly what this source gives?
```

This is the one place that installs packages: three 0.170.0 and esbuild 0.24.0, pinned in `package-lock.json`, into `engine/node_modules` (ignored by git). With those versions the build is reproducible: building this source gives the committed bundle byte for byte (verified on Windows 11, Node 24.20.0).

After an engine change, `sites/toned/tools/tone-engine.mjs` may stop: it patches the built bundle by 13 exact text matches, and each must match exactly once. That is deliberate. Update the patch list there when the minified output changes.

Differences from the original engine folder: `API.txt` mentions `demo/`, `preview/` and `../assets/gen/registry.js`; the demo harness and the preview captures are not in this repository, and the sites set `window.UB_GEN` in `public/assets/js/config.js`. `dist/` is not committed.
