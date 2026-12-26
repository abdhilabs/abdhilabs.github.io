# Apple Design-Language Evidence for a Text-First Personal Site

This is an evidence-led translation, not a claim that Apple has one universal design system. **Measured** means extracted from the downloaded Apple web source; **HIG-stated** means guidance on Apple’s Human Interface Guidelines pages; **inferred** is a recommendation for a personal site. The captured originals and retrieval metadata are in [`apple-sources/`](apple-sources/); HTML is preserved as retrieved and may reference remote CSS/assets.

## Typography

**Measured from apple.com HTML/CSS-linked markup:** Apple’s product pages repeatedly use the system sans stack (`-apple-system`, with Apple system font handling) and a small set of unusually large display styles, while utility navigation and body copy remain much smaller. Source files: [`apple-home.html`](apple-sources/apple-home.html), [`iphone.html`](apple-sources/iphone.html), [`mac.html`](apple-sources/mac.html). The downloaded HTML exposes linked stylesheets and class hooks, but values can vary by page and viewport; treat the following as patterns, not global tokens. The page theme commonly uses near-black `#1d1d1f` and muted gray `#6e6e73`, verified in Apple markup/inline content and linked CSS references in those files. Exact stylesheet values can change independently of this snapshot.

**HIG-stated:** Typography should communicate hierarchy, support legibility, and respond to context; use text styles rather than arbitrary one-off sizes where platform typography is involved ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography/), [`hig-typography.html`](apple-sources/hig-typography.html)). Apple’s platform text-style ladder commonly maps large title / title / headline / body / subhead / footnote / caption to roughly 34 / 28 / 17 / 17 / 15 / 13 / 12 pt at a default content-size category, with headline semibold and body regular. These are platform text-style references, not measured CSS declarations for Apple.com. Web product display type can be much larger and tighter than those interface styles; do not conflate them.

**Inferred:** For a portfolio, use a restrained ladder: display 48–64 px desktop / 36–42 px mobile, title 30–36, section heading 22–28, body 16–18, supporting metadata 13–14. Keep display weight around 600 (semibold), body 400, and reserve 700 for rare emphasis. The size gap from display to body should be visible (about 2.8–3.5×) but not product-launch scale; a section heading around 1.4–1.7× body creates a second rung. Apple often pairs large headings with compact line-height and slightly negative tracking; body text needs more generous leading (roughly 1.5–1.7). Use tight tracking only at display sizes; avoid tracking body copy negatively. The sources do not establish a universal Apple web tracking token. No reliable evidence of `font-feature-settings`/tabular numerals was established from the captured pages; use tabular figures only where aligned numeric data benefits.

## Color and contrast

**Measured:** The captured pages establish a very light neutral canvas, dark primary type, gray secondary type, and saturated blue links/CTAs; the CSS/HTML sources to inspect are the five Apple web files and their linked stylesheet URLs. Common observed values include white (`#fff`), pale gray (`#f5f5f7`), primary `#1d1d1f`, and secondary `#6e6e73`. Use these as verified sample values, not immutable brand tokens. Apple’s accent blue is concentrated on links, buttons, and selected actions rather than used as a broad decorative wash.

**HIG-stated:** Color should communicate meaning and maintain sufficient contrast; do not use color as the only signal. Support light/dark appearances and avoid relying on a color distinction that disappears for users with color-vision differences ([Color](https://developer.apple.com/design/human-interface-guidelines/color/), [`hig-color.html`](apple-sources/hig-color.html); [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility/), [`hig-accessibility.html`](apple-sources/hig-accessibility.html)). Web WCAG guidance requires 4.5:1 for ordinary text and 3:1 for large text and meaningful UI boundaries; these are WCAG thresholds, not Apple-specific CSS values. Focus indicators must remain visible and distinct.

**Inferred:** Build around white, one cool light-gray section surface, dark ink, and one blue accent. Verify secondary text against white rather than assuming familiar gray is readable at small sizes. Avoid colored cards for every content category; semantic color is for status or action, and should have text/icon reinforcement. Give keyboard focus an explicit high-contrast outline rather than a subtle color-only change.

## Layout and rhythm

**Measured:** Apple’s product pages use broad centered containers, responsive grids, and large full-width feature sections. Their structure is visible in [`iphone.html`](apple-sources/iphone.html), [`mac.html`](apple-sources/mac.html), and [`ipad.html`](apple-sources/ipad.html), but giant media-led promotional panels are not the right template for an article index. A robust source-level audit of every responsive breakpoint and computed 1440/390-pixel grid was not performed; linked CSS is noted in the raw HTML and may be fetched separately for exact measurements.

**HIG-stated:** Layout should establish hierarchy, align related elements, and adapt across sizes ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout/), [`hig-layout.html`](apple-sources/hig-layout.html)).

**Inferred:** Use a 1120–1200 px outer maximum for portfolio grids and a narrower 640–720 px reading measure. At 1440 px, a 12-column grid with 24 px gutters and centered margins around 120–160 px is a sound starting point; at 390 px, use 20–24 px side padding and a single column. These are proposed values, not measurements of Apple’s site. Separate major sections with generous but repeatable vertical spacing (desktop 96–144 px, mobile 64–88 px); within sections, maintain a clear headline-to-intro gap (12–20 px) and intro-to-content gap (32–48 px). Align navigation, headings, and cards to a shared content edge. Editorial paragraphs should wrap comfortably instead of spanning a product-grid width.

## Surfaces, elevation, and shape

**Measured:** Apple.com alternates white with broad pale-gray section surfaces; it does not put every content block into a raised card. The HTML snapshots can reveal color declarations where inline/embedded, but many detailed surface and shadow values live in external CSS. The evidence supports flat planes and deliberate contrast more strongly than a universal shadow recipe.

**HIG-stated:** Materials can communicate hierarchy and context, while remaining legible and appropriate to the interface ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials/), [`hig-materials.html`](apple-sources/hig-materials.html)). Materials/translucency are an interface tool, not a requirement for every surface. Buttons should be recognizable and communicate an action ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons/), [`hig-buttons.html`](apple-sources/hig-buttons.html)).

**Inferred:** Prefer flat white/gray regions, hairline separators, and occasional soft elevation only when a card truly needs grouping. Use rounded rectangles for cards and controls; reserve pill shapes for compact tags or capsule actions. Avoid stacking blur, translucent panels, border, and shadow together behind text. Apple’s app materials should not be copied literally into a content-heavy web page where blur can reduce text contrast.

## Motion and interaction

**HIG-stated:** Motion should clarify relationships and provide feedback, not distract; avoid unnecessary motion and respect reduced-motion preferences ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion/), [`hig-motion.html`](apple-sources/hig-motion.html)). HIG does not provide a single universal web transition duration/easing token. The captured web sources do not establish a dependable inventory of scroll-reveal timings. **Weak evidence:** no concrete Apple.com animation timing/easing is asserted here.

**Inferred:** Use short 150–250 ms transitions for hover/focus color or subtle elevation, with a calm ease-out; avoid scroll-triggered text choreography. Disable nonessential transform/reveal effects under `prefers-reduced-motion: reduce`. Links should have clear resting contrast and a visible hover affordance; buttons may shift tone or elevation on hover/press but must not rely on tiny changes. Keyboard focus should be at least as visible as hover. Keep link underlines or another unambiguous cue in body text.

**HIG-stated:** Apple recommends touch targets of at least 44 × 44 points for comfortable interaction ([Accessibility / Touch targets](https://developer.apple.com/design/human-interface-guidelines/accessibility/#Touch-targets), [`hig-touch-targets.html`](apple-sources/hig-touch-targets.html)). This is a platform recommendation; CSS pixels and points are not universally interchangeable, so implement generously sized hit areas rather than matching a number blindly. Accessibility guidance also emphasizes readable content, adaptable text, sufficient contrast, and not communicating information through color alone. For web, pair these principles with WCAG contrast and keyboard requirements.

## Transferable, and not

**Transfer:** hierarchy that makes the next reading choice obvious; a calm neutral palette; generous whitespace with consistent alignment; a narrow, readable text measure; strong semibold display type with regular body text; a single deliberate accent; clear focus and comfortable touch targets; and motion that is optional and functional.

**Do not copy:** enormous campaign heroes, full-bleed product photography as the default, multi-screen scroll spectacle, dense sticky product navigation, or translucency that compromises article readability. A personal site should make writing and work discoverable quickly. Apple’s restraint is most transferable when it serves content rather than when it reproduces the scale and promotional intent of Apple’s product pages.

## Open questions / weak evidence

- The captured HIG HTML files are substantial, but modern HIG pages may hydrate additional content in the browser; the local raw response is not guaranteed to include every client-rendered detail.
- A complete CSS bundle capture and computed-style sampling at exactly 1440 px and 390 px remain outstanding. The raw product page HTML includes stylesheet references; exact gutters, breakpoints, shadows, and motion values should be confirmed before treating them as measured.
- Typography point sizes listed above describe Apple platform text styles, not a universal Apple.com web scale. The public web sources do not prove one fixed tracking or line-height system.
- No claim is made about a universal Apple web focus-ring style or exact transition curve; use accessible web conventions and inspect current browser behavior if those details become implementation requirements.
