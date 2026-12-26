// Pure routing/A-B helpers for the site Worker. Kept out of index.js so the
// deployed module exports only its fetch handler (workerd rejects constant
// named exports on a Worker entry module).

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};

// A/B experiment settings. The percentage is the share of new, non-crawler
// visitors assigned to variant B. 0 forces everyone to A (rollback), 100
// moves everyone except crawlers to B. Set AB_B_PERCENT in wrangler.toml.
export const AB_COOKIE_NAME = 'ab_variant';
export const AB_COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180 days
export const AB_VARIANTS = ['a', 'b'];
export const DEFAULT_AB_PERCENT = 50;
export const AB_ASSET_PREFIX = '/__ab';

// Known search, social-preview and AI crawlers. These are pinned to variant A
// and never receive an assignment cookie, so indexing and link previews see
// one stable design. Kept as an explicit list rather than /bot/ so devices
// such as CUBOT phones are not misclassified.
const CRAWLER_PATTERN = new RegExp(
  [
    'googlebot',
    'google-inspectiontool',
    'googleother',
    'adsbot-google',
    'mediapartners-google',
    'feedfetcher-google',
    'storebot-google',
    'bingbot',
    'bingpreview',
    'msnbot',
    'adidxbot',
    'applebot',
    'duckduckbot',
    'baiduspider',
    'yandexbot',
    'sogou',
    'exabot',
    'seznambot',
    'slurp',
    'pinterestbot',
    'slackbot',
    'discordbot',
    'telegrambot',
    'twitterbot',
    'facebookexternalhit',
    'facebot',
    'linkedinbot',
    'whatsapp',
    'embedly',
    'quora link preview',
    'outbrain',
    'vkshare',
    'redditbot',
    'skypeuripreview',
    'w3c_validator',
    'mj12bot',
    'dotbot',
    'petalbot',
    'semrushbot',
    'ahrefsbot',
    'bytespider',
    'gptbot',
    'oai-searchbot',
    'chatgpt-user',
    'claudebot',
    'anthropic-ai',
    'ccbot',
    'perplexitybot',
    'amazonbot',
    'ia_archiver',
    'archive.org_bot',
  ].join('|'),
  'i'
);

// A path whose last segment looks like a file name (has an extension).
const FILE_LIKE = /\/[^/]*\.[A-Za-z0-9]+$/;

export function isMissingFile(pathname) {
  return (
    pathname.startsWith('/static/') ||
    pathname.startsWith('/api/') ||
    FILE_LIKE.test(pathname)
  );
}

export function isInternalAbPath(pathname) {
  return pathname === AB_ASSET_PREFIX || pathname.startsWith(`${AB_ASSET_PREFIX}/`);
}

export function isCrawler(userAgent) {
  if (!userAgent || !String(userAgent).trim()) return true;
  return CRAWLER_PATTERN.test(String(userAgent));
}

export function parseVariantCookie(cookieHeader) {
  if (!cookieHeader) return null;
  for (const part of String(cookieHeader).split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== AB_COOKIE_NAME) continue;
    let value = part.slice(separator + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      return null;
    }
    return AB_VARIANTS.includes(value) ? value : null;
  }
  return null;
}

export function parsePercent(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_AB_PERCENT;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_AB_PERCENT;
  return Math.min(100, Math.max(0, Math.round(parsed)));
}

/**
 * Decide which variant a page request should get.
 * - Crawlers (and requests without a User-Agent) always get A, no cookie.
 * - 0% forces A and 100% forces B for everyone else (rollback / full rollout).
 * - Between those, an existing valid cookie sticks; a new visitor is assigned
 *   with probability `percent / 100` and the cookie is returned to be set.
 */
export function resolveVariant({ cookieValue = null, userAgent = '', percent, random = Math.random } = {}) {
  const share = parsePercent(percent);
  if (isCrawler(userAgent)) return { variant: 'a', setCookie: false };
  if (share <= 0) return { variant: 'a', setCookie: cookieValue !== 'a' };
  if (share >= 100) return { variant: 'b', setCookie: cookieValue !== 'b' };
  if (cookieValue === 'a' || cookieValue === 'b') return { variant: cookieValue, setCookie: false };

  const draw = Number(random());
  const variant = (Number.isFinite(draw) ? draw : 0) * 100 < share ? 'b' : 'a';
  return { variant, setCookie: true };
}

export function variantCookie(variant, secure) {
  const parts = [
    `${AB_COOKIE_NAME}=${variant}`,
    'Path=/',
    `Max-Age=${AB_COOKIE_MAX_AGE}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}
