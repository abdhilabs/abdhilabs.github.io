# Current-state visual baseline critique

## (a) What exists today
The home route (`home-1440.png`, `home-390.png`) is a compact personal landing page: identity, recent writing and featured projects, with a white canvas and restrained type. Blog/Reads indexes (`blog-*.png`, `reads-*.png`) are chronological text-first lists grouped by year. Project and resume routes (`projects-*.png`, `resume-*.png`) use similarly plain headings and stacked content. Article routes (`blog-swift-concurrency-*.png`, `reads-knowing-is-not-doing-*.png`) present a title, metadata, prose and section headings; the Swift article additionally includes dark code panels.

## (b) Generic / unfinished
The white background, one family (`"iA Writer Quattro", ui-sans-serif…`) and mostly gray/black text create a consistent but template-like system; across routes there is little visual distinction between personal landing, catalog, portfolio and resume. On desktop, pages read as a narrow text column surrounded by substantial blank space. The desktop main measurement reports viewport width (1440px), not a constrained content width; the meaningful content itself is visually compact. The article code blocks are a useful accent, but otherwise projects and list entries lack strong visual hierarchy or distinctive imagery.

## (c) Clarity / navigation
At 1440px the nav is not visible before interaction (`navVisible:false` in metrics); the always-present menu affordance is required to discover destinations and active-route indication. Mobile header keeps the full name alongside small controls, consuming valuable width. No route showed a `<footer>`. The common shell makes routes feel related, but route-family differences are mostly typography/content rather than clearly signposted navigation.

## (d) Reading experience
Body is 16px with 24px line-height, and article section headings are 20px/28px; this is a reasonable baseline. The captured Swift article shows legible paragraph spacing and dark code panels (mobile `blog-swift-concurrency-390.png`). Its mobile width is broken: document scroll width is 450px at a 390px viewport; article and prose children extend to ~426px (`metrics.json`). This both creates horizontal scrolling and compromises reading. Reads article prose has the same general text-first treatment. Article metadata is 11px/16.5px gray, visibly secondary; source-credit/attribution should be checked in the full article before redesigning that treatment.

## (e) Responsive/mobile
All routes except `/blog/swift-concurrency` reported document width equal to viewport. That article has a definite 60px overflow, including its article/container and heading (reported right edge ~426px); code is not the only overflowing element. Mobile list/meta gray text is 11px. The 390px home/list views use a compact header and content. Smallest measured interactive boxes can be only 14px on mobile and 20–24px on desktop, below a comfortable 44px target; the metric is geometric and includes inline links, so verify per control before changing.

## (f) Accessibility observations
Computed gray observed is `rgb(156,163,175)` = `#9CA3AF`; against white its contrast is approximately 2.54:1, below 4.5:1 for normal text. `rgb(107,114,128)` = `#6B7280` is approximately 4.83:1 on white. Gray-400 is used for year labels and metadata, including 11px meta, so this is a concrete contrast concern. Body text `rgb(10,10,10)` is high contrast. Metrics capture computed styles but not a keyboard focus traversal; the sampled first link style does not expose an outline value, so focus visibility remains unverified. Touch targets measured as small as 14px warrant review.

## (g) Preserve
Preserve the calm, low-distraction text-first character; the consistent type family and clear heading hierarchy; chronological organization on writing indexes; and code-block treatment that visually separates examples from prose. Keep the existing content families and route destinations discoverable while making navigation persistent and the article layout truly fit narrow screens.

## Evidence and caveats
Screenshots are in `research/baseline/`; report and computed metrics are adjacent. Browser console errors were zero in captured route runs. Definition popup was not exercised; local API availability was not validated. Font-family values are CSS computed stacks, not proof that the named face loaded. The overflow and dimension findings come from browser evaluation; no user research was conducted. Contrast figures use WCAG relative luminance calculations for the stated sRGB hexes.
