# offscript website — reskin

Setup, the shared brand files, checks and deployment for the whole repository are in the [root README](../../README.md); this file is the detail for this site. `public/` is the folder that is served and deployed.

The product prototype's direction "3 · System" rebuilt as a static site in the brand's colours and type. Its structure, section order, copy, components, product screens and behaviour are the prototype's. There is no 3D engine, no shader, no pinned or hijacked scroll. It has a motion layer of its own, built on the brand's motion tokens and described under "Motion" below.

It is one of three versions of the same site:

| Folder | What it is | Port |
|---|---|---|
| `sites/full` | Full-intensity engine site | 4173 |
| `sites/toned` | The same at 60 % effect intensity | 4174 |
| `sites/reskin` | This one: the prototype, reskinned | 4175 |

## Run

```
node tools/serve.mjs          # http://127.0.0.1:4175/   root: npm run serve:reskin
```

Test switch: `/?motion=reduce` shows the page as a visitor who asks for reduced motion gets it.

Any static server works. No build step is needed to run or deploy: `public/index.html` is checked in.

## Files

- `public/index.html` — the page. **Generated**: edit `src/index.html`, then `node tools/build.mjs`.
- `src/index.html` — the page without the product screens; each `<!-- ps:name -->` line is replaced by `../../shared/brand/product-screens/parts/name.html`.
- `public/assets/css/site.css` — the page around the screens, and the motion layer (section "MOTION" at the end). Tokens only; the check fails on a raw colour.
- `public/assets/js/site.js` — the motion layer's script, menu, path carried into the form, the form. `public/assets/js/config.js` — the only file to edit at launch.
- `public/assets/brand/` — copied byte for byte from `../../shared/brand` by `node tools/sync-brand.mjs`: `fonts.css`, `tokens.css`, `components.css`, `product-screens.css`, `product-screens.js`, fonts, logo. Never edit the copies.
- `public/404.html`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, favicons, `assets/img/og.jpg`.
- `node tools/check.mjs` — links, anchors, ids, ARIA references, tokens, raw colours, `index.html` against its sources, brand copies against shared/brand.

## Deploy

Upload `public/` to any static host, at the domain root (`404.html` uses root-absolute paths). See the root README, "Deploying".

Before launch: set `formEndpoint` in `public/assets/js/config.js` (while it is empty the form validates, then opens the visitor's email app); confirm `hello@offscript.com` and the domain `https://offscript.com/` used in canonical, Open Graph, sitemap and robots; add a privacy notice for the email field; the Open Graph image still carries the line "Become the rail."

## Motion

One system. It is meant to feel confident and smooth, well short of the engine sites: no WebGL, no smooth-scroll library, no pinning, no cursor, no glitch or scramble. Only `opacity`, `translate`, `scale` and `rotate` are animated, so nothing is laid out again and nothing shifts. No dependency was added. Nothing listens to scroll: `IntersectionObserver` decides what has been seen, which section is current and what may keep animating.

### Tokens

Every duration and easing is a brand token from `tokens.css`.

| Token | Value | Used for |
|---|---|---|
| `--dur-snap` / `--ease-snap` | 240 ms | hover, focus, pressed, selected: links, buttons, cards, tabs, radios, fields, the menu |
| `--dur-impact` / `--ease-impact` | 640 ms | nav entrance, section headings, the path rule, marks, swaps inside a screen, the form message, the nav ground |
| `--dur-ascend` / `--ease-ascend` | 1400 ms (nine tenths done in about 400 ms) | load entrance, scroll entrances, rules being drawn, count-ups, the busy line |
| `--dur-orbit` / `--ease-orbit` | 2400 ms | the ambient drift (one leg is eight of these) |
| `--stagger-block` | 80 ms | the step between blocks that enter together |
| `--fx-pointer-lerp` | 0.06 | smoothing of the hero lean |

Local additions, in `site.css` `:root` (derived from the tokens, nothing new in the brand guide): `--t-snap` (`--dur-snap` + `--ease-snap` as one value), `--step-fine` (half a `--stagger-block`, for the menu rows), `--dur-drift` (8 × `--dur-orbit`), and `--bar-h` (the height of the bar, for the anchor offset). Distances are space tokens: 8, 16, 24, 48, 64 px. The one number that is not a token is the 3 s failsafe in the head script.

### What moves

| When | What | How |
|---|---|---|
| Load | Nav; headline line by line; lead; buttons; "What do you want to launch?"; the two cards; then the stage: glow, window, phone | Pure CSS, so it plays with no script. Nav drops 8 px (impact). Each `.ld` rises 24 px and fades (ascend), 80 ms apart in reading order. The window rises 48 px from 98 % at step 4, the phone 64 px at step 7. Where the stage starts below the fold (under 1024) and scripts are on, the two wait until the stage is on screen |
| Scroll, once | Path titles; captions; every product screen; "Both run on…"; section headings; the six platform cells; the agents kicker, lead and tabs; the three "why" blocks; the contact headline and form rows; footer | A block enters when its top passes a line 10 % above the foot of the window. Rise 24 px and fade (ascend). Headings rise 16 px on the impact curve, so they lock first. Screens rise 48 px and settle from 98 %. Captions and the footer only fade. Blocks that appear together are staggered 80 ms in reading order, at most six steps |
| Scroll, once | Rules: the platform grid's top and bottom rule, the rule over each "why" block; the agents dot; the dash before "Both run on…" | Drawn from the left (ascend for rules, impact for the marks) |
| Scroll, once | Figures: `$200B` counts from 0; the hero's volume counts 4.29 → 4.82 (the kit's own) | `requestAnimationFrame`, ascend duration; each ends on exactly the text in the markup |
| Screens, on first sight | Chart draw, wallet block, checklist ticks, suggestion | The shared kit's own entrance. The page starts it together with the screen's entrance (`data-ps-manual` + `OffscriptScreens.seen`) |
| One / Embed | The chosen path's aqua rule wipes in from the left and the other retreats (impact). The incoming pane's caption and screens make their entrance again | CSS only: an entrance belongs to the element, and a pane that is displayed again is drawn again |
| Receive / Trade / Pay | The API card's body rises 8 px and fades (impact) beside the kit's wallet-block change | CSS, replays when the body is displayed |
| Agent tabs | Case title, the three checklist lines (80 ms apart) and the two decision buttons arrive again (impact), over the kit's cross-fade of the window and its ticks | `site.js` flips `.sb` on the section, which renames the animation and restarts it |
| Decision buttons | The kit shows the result and pulses the changed chip. On Reset the two buttons come back with the same 8 px swap | CSS |
| Hover, focus, press | Buttons (colour, 2 % press, arrow moves 3 px), hero cards, path titles, tabs, radios (the dot grows in), the email field, nav and footer links (an underline wipes in from the left and leaves to the right), the logo | snap |
| Form | Invalid: the border turns and the message rises in. Busy: the label changes and a line runs along the foot of the button. Received, not sent, email app: the message line arrives again for each kind | impact; the busy line loops on ascend |
| Menu (below 768) | The panel fades and drops 8 px, rows follow 40 ms apart, the burger turns into the cross. Closing reverses; the panel is `visibility: hidden` when closed, so it is out of the tab order | snap |
| Nav | The bar is now sticky. Once the page has moved it gains a ground: a stronger hairline and a short scrim below it. Its height never changes. The section being read is underlined (`aria-current`) | impact; an observer on a sentinel and on the sections |
| Anchors | `scroll-behavior: smooth`; `scroll-padding-top` is the bar's height, so a section lands exactly under the bar | CSS |
| Ambient (2) | The ultraviolet glow on the hero stage and the contact band drifts 6 % and grows 12 %, back and forth, on a layer of its own. The hero's window and phone lean up to 6 and 14 px against the pointer | The drift is paused unless its section is on screen. The lean runs only for a fine pointer, only while it moves, and stops when it has settled |
| 404 | Nav, label, headline, line, button: the same load entrance | Pure CSS |

### How it is gated

An inline script in the head sets one class on `<html>` before first paint: `m` when motion is allowed, `rm` when the visitor asks for reduced motion or the address carries `?motion=reduce`.

- **No script:** neither class. The page is complete; only the load entrance plays, because it is pure CSS.
- **`m`:** blocks may wait to be seen. If `site.js` has not started 3 s after the head script, `m` is dropped and everything shows. `site.js` drops it too if the browser has no `IntersectionObserver`.
- **`rm`, and `prefers-reduced-motion: reduce`:** every animation and transition is off, including the screens' own. Every state is final at once: nothing waits, nothing counts, anchors jump, the glow is the static field. State changes still work; they switch without moving.
- **Nothing is hidden twice.** A block that has entered never goes back. When a block enters, every block above it that was skipped (a jump to an anchor, a reload half-way down) is released too, and reaching the footer releases whatever is left. Keyboard focus landing in a block that is still waiting shows it at once, without the entrance.

### Changing it

The blocks that enter are marked in `src/index.html` with `data-rv` (`data-rv="head"` for a heading, `data-rv="fade"` for fade only) and grouped with `data-rvg` when they should enter together. The product screens cannot carry a mark (they are shared files), so they are addressed by selector: the list at the top of part 2 of "MOTION" in `site.css` and the `RV` list in `site.js` must stay the same. The shared `shared/brand/product-screens.*` files were not changed.

## What was changed from the prototype

### Colour (page): prototype value → brand token

| Prototype | Role | Token |
|---|---|---|
| `#ECEAE5` page ground | ground | `--bg` (Void) |
| `#0E0E0E` as a section ground (products, why, footer) | contrast section | `--surface` (Obsidian), with 1 px `--border` rules |
| `#ECEAE5` panel inside the dark products section | the panel the screens stand on | `--bg` |
| `#0E0E0E` text · `#ECEAE5` text on dark | text | `--text`; display headings `--text-strong` |
| `#2B2D30` · `#C9C6C0` | secondary text | `--text-2` |
| `#55575A` · `#9A9893` · `#B9B6B0` | labels, meta | `--text-3` |
| `#EE6545` dot, active rule, hover underline, third "why" figure, arrow tile on hover | accent | `--action` (Plasma Aqua) |
| `#EE6545` filled fields (hero stage, contact section) | accent field | `--surface-raised` under an Ultraviolet glow (`--uv` at 30 % → 0). Not aqua: the guide caps aqua at 12 % of a view and keeps it for actions |
| black button, hover accent | primary action | `--action` / `--on-action`, hover `--text-strong` |
| outline button, hover black | secondary action | transparent, `--border-control`, hover `--text` / `--bg` |
| 1 px `#0E0E0E` borders | control boundary | `--border-control` |
| `rgba(14,14,14,.2)` · `rgba(236,234,229,.24–.3)` rules | hairlines | `--border` · `--border-strong` |
| selected tab / radio (black fill) | selected | `--text` fill, `--bg` text; radio dot `--aqua-deep` |
| focus ring `#0E0E0E` | focus | `--focus` |

### Colour (product screens)

Not mapped. By decision (1 Jan 2027) the screens keep the product's own colours, taken unchanged from the prototype source and held as `--ps-*` properties inside `.ps` (`assets/brand/product-screens.css`): ground `#090b0e`, bar `#121417`, panel `#0f1114`, inset `#0c0d0f`, surfaces `#17191c` / `#1a1c20` / `#24272b`, text `#f3f5f8` / `#f2f3f5` / `#e6e8eb` / `#d7dade` / `#c4c8ce`, muted `#8b9097` / `#a7acb3` / `#6b7078`, ink `#0b0d10`, white `#fff`, green `#3ecf8e`, amber `#f5a524` / `#f5c26b`, blue `#5b9dff`, red `#f0616d`, BTC `#f7931a`, ETH `#627eea`, USDT `#26a17b`, USD `#aab1bb`, host app `#f3f4f6` / `#3b5bdb` / `#12925a`. The customer's own app in the Embed demo stays light. Only what surrounds a screen follows the page: the 1 px ring is `--line-2` (prototype: ink at 82 %) and the drop shadow is black (prototype: ink).

### Type: prototype → brand

| Prototype | Brand |
|---|---|
| Geist 600, tight, sentence case: h1, h2, path titles, platform titles, "why" figures, contact headline | Unbounded 800 (h1 900), uppercase, on the guide's scale: `--fs-h2` / `--fs-h4`, tracking `--ls-*` |
| Geist 400/500: lead, body, captions | Sora 300 (lead) and 400 (body) |
| Geist 500: buttons, card titles, radio labels | Sora 600 |
| Geist Mono 13 px, +8 %, caps: nav, labels, tabs | JetBrains Mono 500, 12 px, +14 % (`--ls-label`), caps |
| Inter (screens) | Sora, declared once more at `size-adjust: 94.5%` for `.ps`, because Sora sets 5–6 % wider and the screens are fixed layouts |
| Geist Mono, DejaVu Sans Mono (screens) | JetBrains Mono (same advance width) |

Unbounded in capitals is about 1.7 times as wide as Geist, so the sizes come down and two breaks change: the headline runs on five lines (72 px at 1440, was four lines at 80 px); the platform headline runs on two.

### Layout and spacing (improved, on the brand grid)

1. **One grid.** Everything hangs on `--content-max` 1440, `--margin` (20 → 64) and `--gutter` (16 → 24). The prototype mixed a 56 px wrap, a second "gut" measure and per-section paddings.
2. **Three page breakpoints**, the guide's: 768, 1024, 1440. The prototype's page used thirteen (420 … 1400). The screens keep their own internal steps.
3. **Vertical rhythm.** Section padding is one value on the space scale: 64 / 96 / 128 px (below 768 / from 768 / from 1024), top and bottom, in every section. The prototype ran 56–112 px with a different top and bottom per section. Headline-to-content is one value too: 40 / 48 / 64.
4. **Nav.** A bar of its own (64 / 76 px, sticky) with a hairline, on the content column, in place of links laid over the hero and a button floating on the stage. Links appear at 768 (was 860).
5. **Hero.** Six columns of type, stage from column seven to the edge of the window, from 1024 (the prototype stacked until 1280, leaving a tall one-column hero on laptops). Height follows the window (680–860 px) instead of a fixed 800. Inside the column: headline → lead 24, lead → buttons 32, buttons → "What do you want to launch?" 48, then the two cards on the gutter. The type stands on the bottom margin. The window and phone keep the prototype's arrangement and bleed, positioned in proportion to the stage.
6. **Products.** The two paths sit on the gutter (was a one-off 32 px). The caption has the same air above it as a whole screen has below it (48 px); a cropped screen runs into the panel edge, so nothing floats.
7. **Platform.** Six equal cells. In the prototype the outer cells had no side padding, so the three columns had three different text widths and the strips did not line up; now the hairlines sit in the middle of equal gutters and every strip is the same width, pinned to the cell's foot. In a narrow cell a strip's trailing note steps aside instead of being cut.
8. **Agents.** Header and tabs are left-aligned on the column like every other section (the prototype centred this one section). Headline → lead 24, → tabs 64, → window 32.
9. **Why.** Three columns on the gutter from 1024; the three figures share one size and one line (the prototype jumped from 60 to about 30 px at 1000 px).
10. **Contact.** Headline on columns 1–6, form on 8–12, hung from one top line (the prototype bottom-aligned them, which left the headline floating above a short form). The two choices go side by side only when the form is wide enough for both labels; the message line keeps its height so nothing jumps.
11. **Footer.** 32 px padding (was 14), links on a 24 px rhythm, a two-column link grid below 768.
12. **Measure.** Lead and body lines are held to about 30 em / 22–24 em.

The section-by-section comparison pictures (prototype beside reskin) are not in this repository.

### Also different, on purpose

- The form is real: validation copy from the brand guide, POST to `formEndpoint`, `mailto:` fallback, honeypot. The prototype's form only said it was a prototype.
- Added for access and search: skip link, `main`, section headings for the two sections that had none (visually hidden), meta, Open Graph, manifest, 404, sitemap.
- The copyright line is the prototype's: "© 2026 Offscript".
