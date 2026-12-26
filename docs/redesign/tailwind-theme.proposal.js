/**
 * abdhilabs.com redesign — Tailwind theme proposal
 * ---------------------------------------------------------------------------
 * Pairs with ../tokens.css. Copy `screens` and `extend` into tailwind.config.js
 * (merge into the existing theme.extend; keep the shadcn keys that remaining
 * ui/ components still use).
 *
 *   const proposal = require('./docs/redesign/tailwind-theme.proposal');
 *   module.exports = {
 *     ...existingConfig,
 *     theme: {
 *       ...existingConfig.theme,
 *       screens: { ...existingConfig.theme.screens, ...proposal.screens },
 *       extend: { ...existingConfig.theme.extend, ...proposal.extend },
 *     },
 *   };
 *
 * Every value here is a CSS custom property declared in tokens.css — nothing
 * is duplicated. Font sizes carry their leading, tracking and weight.
 * Tailwind's default spacing scale already matches our 4px base
 * (1 = 4px, 2 = 8px, 3 = 12px, 4 = 16px, 6 = 24px, ...), so only layout
 * dimensions are added under `spacing`.
 */

const proposal = {
  // Mobile-first. Base styles target < 768px.
  screens: {
    md: '768px',   // tablet: nav appears, type steps up
    lg: '1024px',  // desktop: display type, section padding
    xl: '1200px',  // wide: on-page contents rail on articles
  },

  extend: {
    colors: {
      canvas: 'var(--color-bg)',
      'canvas-alt': 'var(--color-bg-secondary)',
      surface: 'var(--color-surface)',

      ink: {
        DEFAULT: 'var(--color-ink)',
        secondary: 'var(--color-ink-secondary)',
        tertiary: 'var(--color-ink-tertiary)', // non-text + >=24px only
        muted: 'var(--color-ink-muted)',
      },

      link: {
        DEFAULT: 'var(--color-link)',
        hover: 'var(--color-link-hover)',
      },

      accent: {
        DEFAULT: 'var(--color-accent)',
        hover: 'var(--color-accent-hover)',
        press: 'var(--color-accent-press)',
        soft: 'var(--color-accent-soft)',
        on: 'var(--color-on-accent)',
      },

      line: {
        DEFAULT: 'var(--color-separator)',
        boundary: 'var(--color-boundary)',
      },

      fill: {
        DEFAULT: 'var(--color-fill)',
        strong: 'var(--color-fill-strong)',
      },

      'ink-surface': {
        DEFAULT: 'var(--color-ink-surface)',
        raised: 'var(--color-ink-surface-raised)',
        fg: 'var(--color-on-ink)',
        muted: 'var(--color-on-ink-secondary)',
        link: 'var(--color-on-ink-link)',
      },

      agent: {
        bg: 'var(--color-agent-bg)',
        border: 'var(--color-agent-border)',
        ink: 'var(--color-agent-ink)',
      },

      danger: {
        ink: 'var(--color-danger-ink)',
        bg: 'var(--color-danger-bg)',
        border: 'var(--color-danger-border)',
      },

      focus: {
        DEFAULT: 'var(--color-focus)',
        'on-ink': 'var(--color-focus-on-ink)',
      },
    },

    fontFamily: {
      sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      reading: ['"New York"', 'ui-serif', 'Georgia', '"Noto Serif"', 'Charter', '"Bitstream Charter"', 'serif'],
      mono: ['"Geist Mono"', 'ui-monospace', '"SF Mono"', 'Menlo', 'Consolas', 'monospace'],
    },

    fontSize: {
      display: ['var(--type-display-size)', { lineHeight: 'var(--type-display-leading)', letterSpacing: 'var(--type-display-tracking)', fontWeight: '600' }],
      'title-1': ['var(--type-title-1-size)', { lineHeight: 'var(--type-title-1-leading)', letterSpacing: 'var(--type-title-1-tracking)', fontWeight: '600' }],
      'title-2': ['var(--type-title-2-size)', { lineHeight: 'var(--type-title-2-leading)', letterSpacing: 'var(--type-title-2-tracking)', fontWeight: '600' }],
      'title-3': ['var(--type-title-3-size)', { lineHeight: 'var(--type-title-3-leading)', letterSpacing: 'var(--type-title-3-tracking)', fontWeight: '600' }],
      headline: ['var(--type-headline-size)', { lineHeight: 'var(--type-headline-leading)', letterSpacing: 'var(--type-headline-tracking)', fontWeight: '600' }],
      subhead: ['var(--type-subhead-size)', { lineHeight: 'var(--type-subhead-leading)', letterSpacing: 'var(--type-subhead-tracking)', fontWeight: '400' }],
      body: ['var(--type-body-size)', { lineHeight: 'var(--type-body-leading)', letterSpacing: 'var(--type-body-tracking)', fontWeight: '400' }],
      reading: ['var(--type-reading-size)', { lineHeight: 'var(--type-reading-leading)', letterSpacing: 'var(--type-reading-tracking)', fontWeight: '400' }],
      footnote: ['var(--type-footnote-size)', { lineHeight: 'var(--type-footnote-leading)', letterSpacing: 'var(--type-footnote-tracking)', fontWeight: '400' }],
      caption: ['var(--type-caption-size)', { lineHeight: 'var(--type-caption-leading)', letterSpacing: 'var(--type-caption-tracking)', fontWeight: '400' }],
      label: ['var(--type-label-size)', { lineHeight: 'var(--type-label-leading)', letterSpacing: 'var(--type-label-tracking)', fontWeight: '600' }],
      code: ['var(--type-code-size)', { lineHeight: 'var(--type-code-leading)' }],
    },

    spacing: {
      gutter: 'var(--gutter)',
      section: 'var(--section-y)',
      nav: 'var(--nav-height)',
      measure: 'var(--measure)',
      'measure-list': 'var(--measure-list)',
      'toc-width': 'var(--toc-width)',
      content: 'var(--content-max)',
    },

    maxWidth: {
      content: 'var(--content-max)',
      measure: 'var(--measure)',
      'measure-list': 'var(--measure-list)',
    },

    borderRadius: {
      xs: 'var(--radius-xs)',
      sm: 'var(--radius-sm)',
      md: 'var(--radius-md)',
      lg: 'var(--radius-lg)',
      xl: 'var(--radius-xl)',
      pill: 'var(--radius-pill)',
    },

    boxShadow: {
      1: 'var(--shadow-1)',
      2: 'var(--shadow-2)',
      sheet: 'var(--shadow-sheet)',
    },

    transitionTimingFunction: {
      standard: 'var(--ease-standard)',
      out: 'var(--ease-out)',
      transform: 'var(--ease-transform)',
    },

    transitionDuration: {
      1: 'var(--duration-1)',
      2: 'var(--duration-2)',
      3: 'var(--duration-3)',
    },

    zIndex: {
      nav: '50',
      popover: '60',
      sheet: '70',
    },

    // Focus is an outline token, not a Tailwind ring: keep it as a single
    // shared utility class (.focus-ring in index.css) so every control gets
    // 2px solid #0071e3 with 3px offset, and 2px solid #2997ff on ink surfaces.
  },
};

module.exports = proposal;
