# Screenshots — before, after mockup, side-by-side

All images are real captures from headless Chromium 1259 (1440×900 and 390×844, deviceScaleFactor 1, light colour scheme), full page. “Before” is the unmodified site (captured during research); “after” is the static prototype in `../prototypes/` rendered locally. No image was retouched; the comparison sheets only scale and label the two captures.

## Files

| Route (prototype file) | Caption | Before (`before/`) | After (`after-mockup/`) | Side-by-side (`compare/`) |
|---|---|---|---|---|
| `/` (`home.html`) | Home | `home-1440.png`, `home-390.png` | `home-1440.png`, `home-390.png` | `home-before-after-1440.jpg`, `…-390.jpg` |
| `/blog` (`writing.html`) | Writing index | `blog-1440.png`, `blog-390.png` | `blog-1440.png`, `blog-390.png` | `blog-before-after-1440.jpg`, `…-390.jpg` |
| `/blog/swift-concurrency` (`article.html`) | Article | `blog-swift-concurrency-1440.png`, `…-390.png` | `blog-swift-concurrency-1440.png`, `…-390.png` | `blog-swift-concurrency-before-after-1440.jpg`, `…-390.jpg` |
| `/reads` (`reads.html`) | Reads index | `reads-1440.png`, `reads-390.png` | `reads-1440.png`, `reads-390.png` | `reads-before-after-1440.jpg`, `…-390.jpg` |
| `/reads/knowing-is-not-doing` (`read.html`) | Reads article | `reads-knowing-is-not-doing-1440.png`, `…-390.png` | `reads-knowing-is-not-doing-1440.png`, `…-390.png` | `reads-knowing-is-not-doing-before-after-1440.jpg`, `…-390.jpg` |
| `/projects` (`projects.html`) | Projects | `projects-1440.png`, `projects-390.png` | `projects-1440.png`, `projects-390.png` | `projects-before-after-1440.jpg`, `…-390.jpg` |
| `/resume` (`resume.html`) | Resume | `resume-1440.png`, `resume-390.png` | `resume-1440.png`, `resume-390.png` | `resume-before-after-1440.jpg`, `…-390.jpg` |
| States | Component states + navigation + tokens | `article-mid.png`, `definition-popup.png`, `mobile-drawer.png`, `sidebar-expanded.png` | `states-1440.png`, `states-390.png` | — |

Machine-readable captures: `after-mockup/capture-report.json` (title, scrollWidth, doc height, computed h1/prose sizes, loaded fonts, console errors per capture) and `after-mockup/prototype-checks.json` (hover, keyboard focus, mobile menu, reduced-motion checks).

## Capture conditions and differences to expect

- The prototype screenshots are rendered on Linux. Body/UI text is **Inter** (the designed non-Apple fallback); Apple devices will show **SF Pro**. Prose is a local transitional serif (the stack is `"New York", ui-serif, Georgia, "Noto Serif", Charter, "Bitstream Charter", serif`); Apple devices will show New York and Windows will show Georgia. The new design intentionally adds the Inter fallback and Geist Mono is loaded for code.
- New screenshots are taller on home/resume/article because the redesign adds chrome and a full article body with a TOC; compare column heights differ accordingly.
- Side-by-side sheets are JPEG (q85) to keep the repo small; the originals are PNG.
- The before capture of `/blog` at 1440 and 390 reflects the old “two-column with empty detail pane” layout; that pane is intentionally gone.
- The “states” after capture is a 6,664px desktop page; open `prototypes/states.html` in a browser to inspect sections.
