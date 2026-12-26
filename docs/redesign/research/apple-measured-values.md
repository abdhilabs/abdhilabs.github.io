# Apple web CSS — measured values

Source: the seven CSS bundles captured on 2026-12-26 under `apple-sources/css/` (URLs + SHA-256 in `apple-sources/css/MANIFEST.txt`). Extracted with a small Python counter over the raw CSS text; counts are occurrences across the seven files. These are measurements of a snapshot, not a claim about Apple's design system in general.

## Type (font-size, line-height, letter-spacing, weight)

| Context (selector, file prefix) | font-size | line-height | weight | letter-spacing |
|---|---|---|---|---|
| `.typography-tile-headline` (homepage main) | 56px | 1.0714 | 600 | −0.005em |
| `.typography-headline` (homepage main) | 48px | 1.0835 | 600 | −0.002em |
| `.typography-promo-headline`, `.typography-headline` (smaller bp) | 40px | 1.1 | 600 | 0 |
| `.typography-headline` / `.typography-callout` (smaller bp) | 32px | 1.125 | 600 | +0.002em |
| `.typography-callout` (promo) | 24px | 1.1667 | 600 | +0.009em |
| `.typography-tile-subhead` | 24px / 19px | 1.1667 / 1.2105 | 400 | +0.009em / +0.012em |
| `.typography-promo-subhead` | 21px / 19px | 1.1905 / 1.2105 | 400 | +0.011em / +0.012em |
| `body` (newsroom + homepage) | 17px | 1.4706 | 400 | −0.022em |

Font families in the bundles: `SF Pro Display, SF Pro Icons, Helvetica Neue, Helvetica, Arial, sans-serif` for display/headings; `SF Pro Text, SF Pro Icons, Helvetica Neue, …` for body. These are Apple-hosted webfonts; this project cannot redistribute them, so `--font-sans` uses the system stack (SF on Apple devices) with Inter as the bundled fallback.

## Colour values (count across bundles)

`#f5f5f7` ×53 · `#1d1d1f` ×33 · `#333336` ×31 · `#006EDB` ×30 · `#0076DF` ×29 · `#0071e3` ×25 · `#272729` ×24 · `#18181A` ×24 · `#EDEDF2` ×20 · `#6e6e73` ×20 · `#e8e8ed` ×17 · `#161617` ×12 · `#86868b` ×9 · `#2997ff` ×9 · `#37373a` ×7 · `#2f2f32` ×7 · `#d2d2d7` ×6 · `#424245` ×4 · `#ececf0` ×3 · `#dfdfe4` ×3 · `#fafafc` ×1

Tokens use: gray ramp 50–950 from these values, accent `#0071e3` / hover `#006edb`, link `#0066cc` (not in this snapshot's top counts but verified 5.57:1 on white; Apple's older link blue), on-ink link/focus `#2997ff`.

## Layout

| Rule | Value |
|---|---|
| Global nav content | `max-width: 1024px`, `padding-inline: 22px` |
| Local nav content | `max-width: 980px`, horizontal padding token |
| Newsroom `.responsive-content` | `max-width: 1680px; width: 87.5%` |
| Homepage `.tile-wrapper` | `padding: 61px 0 69px` |

## Radius / buttons

- `border-radius`: `980px` (pill) ×5, `30px` ×7, `22px` ×2, `12px` ×4, `10px` ×4, `8px` ×3, `5px` ×4.
- Button tokens: `--sk-button-border-radius: 8px`, `--sk-button-padding-horizontal: 22px`, `--sk-button-padding-vertical: 12px`, min-width basis 70px; disabled opacity `.42`.

## Focus

```css
#ac-localnav :focus-visible { outline: 2px solid var(--sk-focus-color, #0071e3); outline-offset: var(--sk-focus-offset, 1px); }
#ac-localnav .ac-ln-button:focus-visible { outline: 2px solid var(--sk-focus-color, #0071e3); outline-offset: var(--sk-focus-offset-container, 3px); }
#globalheader :focus-visible { outline: 2px solid var(--sk-focus-color, #0071e3); outline-offset: var(--sk-focus-offset, 1px); }
```

## Motion

- `320ms cubic-bezier(0.4, 0, 0.6, 1)` — localnav curtain / backdrop-filter / opacity (78 + 44 occurrences of the curve).
- `.24s cubic-bezier(0.28, 0.11, 0.32, 1)` — background/bottom transitions.
- `.3s cubic-bezier(.25,.1,.3,1)` — transform.
- `.3s cubic-bezier(.4,0,.25,1)` — color/background/border on inputs and buttons.
- `cubic-bezier(.4,0,.6,1)` is by far the most frequent curve; tokens adopt it as `--ease-standard` at 320ms, `--ease-out` (0.28,0.11,0.32,1) at 240ms, `--ease-transform` at 300ms scaled to 120–320ms usage.

## Shadows

Rare in the bundles: `8px 8px 16px 0 rgba(0,0,0,.08)`, `0 0 10px #0003` (one occurrence each). This supports the decision to keep surfaces flat and reserve shadows for popovers/sheets and raised tiles.

## What is not established by this evidence

- No universal Apple.com spacing scale or tracking token exists in the snapshot; the 4px spacing scale and tracking roles are our adaptation.
- No reliable animation/transition inventory for scroll behaviour; only component-level transitions above.
- Captured HTML references additional CSS that was not fetched for every page (the CSS bundles above were fetched separately); responsive breakpoint values inside those bundles were not exhaustively extracted.
- The saved HIG HTML may rely on client-side hydration; guidance quotes in `apple-principles.md` come from the retrieved text and were not cross-checked against Apple's live site on another date.
