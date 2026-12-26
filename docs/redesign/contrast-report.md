# Contrast report — light theme tokens

**Computed:** 2026-12-26 · **Method:** WCAG 2.2 relative-luminance contrast ratio (sRGB linearisation, (L1+0.05)/(L2+0.05)) applied to the exact hex values in [`tokens.css`](tokens.css). Reproduce with `python3 research/tools/contrast_report.py` (it rewrites this file from the hard-coded pairs below).
**Thresholds used:** 4.5:1 for normal text (1.4.3 AA), 3:1 for large text (≥24px / ≥18.66px bold) and for non-text graphics needed to identify a control or state (1.4.11 AA). Decorative dividers and fills are listed for transparency and are **not** relied on to convey meaning.

## Text pairs (4.5:1 required)

| Pair | Foreground | Background | Ratio | WCAG 2.2 |
|---|---|---|---|---|
| Primary text | --color-ink #1d1d1f | --color-bg #ffffff | **16.83:1** | AAA |
| Primary text on alt band | --color-ink #1d1d1f | --color-bg-secondary #f5f5f7 | **15.46:1** | AAA |
| Secondary text | --color-ink-secondary #6e6e73 | --color-bg #ffffff | **5.07:1** | AA |
| Secondary text on alt band | --color-ink-secondary #6e6e73 | --color-bg-secondary #f5f5f7 | **4.66:1** | AA |
| Link text | --color-link #0066cc | --color-bg #ffffff | **5.57:1** | AA |
| Link text on alt band | --color-link #0066cc | --color-bg-secondary #f5f5f7 | **5.11:1** | AA |
| Link hover | --color-link-hover #004f9e | --color-bg #ffffff | **8.04:1** | AAA |
| Link hover on alt band | --color-link-hover #004f9e | --color-bg-secondary #f5f5f7 | **7.38:1** | AAA |
| Primary button label | --color-on-accent #ffffff | --color-accent #0071e3 | **4.70:1** | AA |
| Primary button label, hover | --color-on-accent #ffffff | --color-accent-hover #006edb | **4.94:1** | AA |
| Primary button label, pressed | --color-on-accent #ffffff | --color-accent-press #0062c2 | **5.96:1** | AA |
| Text on selected tint | --color-ink #1d1d1f | --color-accent-soft #eaf3fd | **15.02:1** | AAA |
| Link on selected tint | --color-link #0066cc | --color-accent-soft #eaf3fd | **4.97:1** | AA |
| Provenance badge text | --color-agent-ink #7a4a00 | --color-agent-bg #fdf3df | **6.79:1** | AA |
| Chip text | --color-ink #1d1d1f | --color-fill #e8e8ed | **13.78:1** | AAA |
| Error notice text | --color-danger-ink #9b1c1c | --color-danger-bg #fdf2f2 | **7.44:1** | AAA |
| Code text on ink surface | --color-on-ink #f5f5f7 | --color-ink-surface #1d1d1f | **15.46:1** | AAA |
| Muted text on ink surface | --color-on-ink-secondary #a1a1a6 | --color-ink-surface #1d1d1f | **6.54:1** | AA |
| Link on ink surface | --color-on-ink-link #2997ff | --color-ink-surface #1d1d1f | **5.58:1** | AA |

## Non-text / UI pairs (3:1 required)

| Pair | Foreground | Background | Ratio | WCAG 2.2 |
|---|---|---|---|---|
| Icon / chevron (non-text) | --color-ink-tertiary #86868b | --color-bg #ffffff | **3.62:1** | passes |
| Icon / chevron on alt band | --color-ink-tertiary #86868b | --color-bg-secondary #f5f5f7 | **3.33:1** | passes |
| Control boundary | --color-boundary #86868b | --color-bg #ffffff | **3.62:1** | passes |
| Focus ring | --color-focus #0071e3 | --color-bg #ffffff | **4.70:1** | passes |
| Focus ring on ink surface | --color-focus-on-ink #2997ff | --color-ink-surface #1d1d1f | **5.58:1** | passes |

## Decorative pairs (no text requirement — recorded so nobody relies on them)

| Pair | Foreground | Background | Ratio | WCAG 2.2 |
|---|---|---|---|---|
| Hairline divider | --color-separator #d2d2d7 | --color-bg #ffffff | **1.51:1** | decorative only |
| Hairline divider on alt | --color-separator #d2d2d7 | --color-bg-secondary #f5f5f7 | **1.38:1** | decorative only |
| Neutral fill on white | --color-fill #e8e8ed | --color-bg #ffffff | **1.22:1** | decorative only |
| Agent badge border | --color-agent-border #d9b877 | --color-agent-bg #fdf3df | **1.72:1** | decorative only |

## Combinations deliberately not used

| Pair | Foreground | Background | Ratio | WCAG 2.2 |
|---|---|---|---|---|
| Tertiary gray as small text | --color-ink-tertiary #86868b | --color-bg #ffffff | **3.62:1** | FAILS (needs 4.5:1) |
| Secondary text on chip fill | --color-ink-secondary #6e6e73 | --color-fill #e8e8ed | **4.15:1** | FAILS (needs 4.5:1) |
| Fill as control boundary | --color-fill #e8e8ed | --color-bg #ffffff | **1.22:1** | FAILS (needs 3.0:1) |
| Apple blue #0071e3 as text on alt band | #0071e3 | --color-bg-secondary #f5f5f7 | **4.31:1** | FAILS (needs 4.5:1) |

### Notes and limits

- Ratios describe token hex values against opaque backgrounds. The translucent surfaces (`.site-nav` at 72% white over page content, `.define-card` at 94% white over prose, `.mobile-panel` at 97% white) were **not** measured over variable backdrops; they are used only over the white/`#f5f5f7` page surfaces, where the effective contrast is slightly lower than the opaque token figures above. Verify with a colour picker on the built site or increase opacity if a heading scrolls under the nav and looks weak.
- #0071e3 as **text** on `#f5f5f7` is 4.31:1 and fails; the design uses `--color-link` #0066cc for all text links instead. #0071e3 is a fill colour and a focus ring.
- Disabled buttons (`--color-fill` background, secondary text) are exempt from contrast requirements under WCAG 1.4.3 (inactive controls). Their state must not depend on colour alone (cursor + `disabled`/`aria-disabled`).
- Focus rings: contrast against the adjacent background is 4.70:1 on white and 5.58:1 on ink surfaces, above the 3:1 non-text requirement.
- Font smoothing, anti-aliasing, display calibration and alpha compositing can lower perceived contrast; these figures are the standards-based start, not a measurement of rendered pixels.
