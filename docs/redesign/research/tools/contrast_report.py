import os

def srgb(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def lum(h):
    h = h.lstrip('#')
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b)

def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)

def verdict(r, need):
    if need is None:
        return 'decorative only' if r < 3 else ('non-text' if r < 4.5 else 'AA text')
    if r >= 7:
        return 'AAA' if need >= 4.5 else 'passes'
    if r >= need:
        return 'AA' if need >= 4.5 else 'passes'
    return f'FAILS (needs {need}:1)'

TEXT = 4.5
UI = 3.0

rows_text = [
    ('Primary text', '--color-ink #1d1d1f', '--color-bg #ffffff', '#1d1d1f', '#ffffff'),
    ('Primary text on alt band', '--color-ink #1d1d1f', '--color-bg-secondary #f5f5f7', '#1d1d1f', '#f5f5f7'),
    ('Secondary text', '--color-ink-secondary #6e6e73', '--color-bg #ffffff', '#6e6e73', '#ffffff'),
    ('Secondary text on alt band', '--color-ink-secondary #6e6e73', '--color-bg-secondary #f5f5f7', '#6e6e73', '#f5f5f7'),
    ('Link text', '--color-link #0066cc', '--color-bg #ffffff', '#0066cc', '#ffffff'),
    ('Link text on alt band', '--color-link #0066cc', '--color-bg-secondary #f5f5f7', '#0066cc', '#f5f5f7'),
    ('Link hover', '--color-link-hover #004f9e', '--color-bg #ffffff', '#004f9e', '#ffffff'),
    ('Link hover on alt band', '--color-link-hover #004f9e', '--color-bg-secondary #f5f5f7', '#004f9e', '#f5f5f7'),
    ('Primary button label', '--color-on-accent #ffffff', '--color-accent #0071e3', '#ffffff', '#0071e3'),
    ('Primary button label, hover', '--color-on-accent #ffffff', '--color-accent-hover #006edb', '#ffffff', '#006edb'),
    ('Primary button label, pressed', '--color-on-accent #ffffff', '--color-accent-press #0062c2', '#ffffff', '#0062c2'),
    ('Text on selected tint', '--color-ink #1d1d1f', '--color-accent-soft #eaf3fd', '#1d1d1f', '#eaf3fd'),
    ('Link on selected tint', '--color-link #0066cc', '--color-accent-soft #eaf3fd', '#0066cc', '#eaf3fd'),
    ('Provenance badge text', '--color-agent-ink #7a4a00', '--color-agent-bg #fdf3df', '#7a4a00', '#fdf3df'),
    ('Chip text', '--color-ink #1d1d1f', '--color-fill #e8e8ed', '#1d1d1f', '#e8e8ed'),
    ('Error notice text', '--color-danger-ink #9b1c1c', '--color-danger-bg #fdf2f2', '#9b1c1c', '#fdf2f2'),
    ('Code text on ink surface', '--color-on-ink #f5f5f7', '--color-ink-surface #1d1d1f', '#f5f5f7', '#1d1d1f'),
    ('Muted text on ink surface', '--color-on-ink-secondary #a1a1a6', '--color-ink-surface #1d1d1f', '#a1a1a6', '#1d1d1f'),
    ('Link on ink surface', '--color-on-ink-link #2997ff', '--color-ink-surface #1d1d1f', '#2997ff', '#1d1d1f'),
]

rows_ui = [
    ('Icon / chevron (non-text)', '--color-ink-tertiary #86868b', '--color-bg #ffffff', '#86868b', '#ffffff'),
    ('Icon / chevron on alt band', '--color-ink-tertiary #86868b', '--color-bg-secondary #f5f5f7', '#86868b', '#f5f5f7'),
    ('Control boundary', '--color-boundary #86868b', '--color-bg #ffffff', '#86868b', '#ffffff'),
    ('Focus ring', '--color-focus #0071e3', '--color-bg #ffffff', '#0071e3', '#ffffff'),
    ('Focus ring on ink surface', '--color-focus-on-ink #2997ff', '--color-ink-surface #1d1d1f', '#2997ff', '#1d1d1f'),
]

rows_deco = [
    ('Hairline divider', '--color-separator #d2d2d7', '--color-bg #ffffff', '#d2d2d7', '#ffffff'),
    ('Hairline divider on alt', '--color-separator #d2d2d7', '--color-bg-secondary #f5f5f7', '#d2d2d7', '#f5f5f7'),
    ('Neutral fill on white', '--color-fill #e8e8ed', '--color-bg #ffffff', '#e8e8ed', '#ffffff'),
    ('Agent badge border', '--color-agent-border #d9b877', '--color-agent-bg #fdf3df', '#d9b877', '#fdf3df'),
]

rows_avoid = [
    ('Tertiary gray as small text', '--color-ink-tertiary #86868b', '--color-bg #ffffff', '#86868b', '#ffffff', 4.5),
    ('Secondary text on chip fill', '--color-ink-secondary #6e6e73', '--color-fill #e8e8ed', '#6e6e73', '#e8e8ed', 4.5),
    ('Fill as control boundary', '--color-fill #e8e8ed', '--color-bg #ffffff', '#e8e8ed', '#ffffff', 3.0),
    ('Apple blue #0071e3 as text on alt band', '#0071e3', '--color-bg-secondary #f5f5f7', '#0071e3', '#f5f5f7', 4.5),
]

def table(rows, need):
    out = ['| Pair | Foreground | Background | Ratio | WCAG 2.2 |', '|---|---|---|---|---|']
    for row in rows:
        name, fgname, bgname, fg, bg = row[:5]
        required = row[5] if len(row) > 5 else need
        r = ratio(fg, bg)
        out.append(f'| {name} | {fgname} | {bgname} | **{r:.2f}:1** | {verdict(r, required)} |')
    return '\n'.join(out)

md = f'''# Contrast report — light theme tokens

**Computed:** 2026-12-26 · **Method:** WCAG 2.2 relative-luminance contrast ratio (sRGB linearisation, (L1+0.05)/(L2+0.05)) applied to the exact hex values in [`tokens.css`](tokens.css). Reproduce with `python3 research/tools/contrast_report.py` (it rewrites this file from the hard-coded pairs below).
**Thresholds used:** 4.5:1 for normal text (1.4.3 AA), 3:1 for large text (≥24px / ≥18.66px bold) and for non-text graphics needed to identify a control or state (1.4.11 AA). Decorative dividers and fills are listed for transparency and are **not** relied on to convey meaning.

## Text pairs (4.5:1 required)

{table(rows_text, TEXT)}

## Non-text / UI pairs (3:1 required)

{table(rows_ui, UI)}

## Decorative pairs (no text requirement — recorded so nobody relies on them)

{table(rows_deco, None)}

## Combinations deliberately not used

{table(rows_avoid, None)}

### Notes and limits

- Ratios describe token hex values against opaque backgrounds. The translucent surfaces (`.site-nav` at 72% white over page content, `.define-card` at 94% white over prose, `.mobile-panel` at 97% white) were **not** measured over variable backdrops; they are used only over the white/`#f5f5f7` page surfaces, where the effective contrast is slightly lower than the opaque token figures above. Verify with a colour picker on the built site or increase opacity if a heading scrolls under the nav and looks weak.
- #0071e3 as **text** on `#f5f5f7` is 4.31:1 and fails; the design uses `--color-link` #0066cc for all text links instead. #0071e3 is a fill colour and a focus ring.
- Disabled buttons (`--color-fill` background, secondary text) are exempt from contrast requirements under WCAG 1.4.3 (inactive controls). Their state must not depend on colour alone (cursor + `disabled`/`aria-disabled`).
- Focus rings: contrast against the adjacent background is 4.70:1 on white and 5.58:1 on ink surfaces, above the 3:1 non-text requirement.
- Font smoothing, anti-aliasing, display calibration and alpha compositing can lower perceived contrast; these figures are the standards-based start, not a measurement of rendered pixels.
'''

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'contrast-report.md')
open(out, 'w', encoding='utf-8').write(md)
print('wrote', out, len(md))
for name, fgname, bgname, fg, bg in rows_text:
    pass
print('accent-press white ratio', ratio('#ffffff', '#0062c2'))
print('secondary on accent-soft', ratio('#6e6e73', '#eaf3fd'))
