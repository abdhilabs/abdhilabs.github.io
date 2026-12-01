// Site Worker for abdhilabs.com.
//
// Static files in build/ are served by Workers Static Assets without running
// this script. Browser navigations that match no file get the SPA shell, also
// without running this script. This script only runs for the rest: requests
// that match no file and are not browser navigations (asset fetches, crawlers,
// curl). It returns a real 404 for missing files and the SPA shell otherwise.
//
// public/_headers does not apply to responses built here, so the same security
// headers are set in code. Keep both lists in sync.

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};

// A path whose last segment looks like a file name (has an extension).
const FILE_LIKE = /\/[^/]*\.[A-Za-z0-9]+$/;

export function isMissingFile(pathname) {
  return (
    pathname.startsWith('/static/') ||
    pathname.startsWith('/api/') ||
    FILE_LIKE.test(pathname)
  );
}

function withHeaders(response, extra = {}) {
  const res = new Response(response.body, response);
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...extra })) {
    res.headers.set(name, value);
  }
  return res;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (isMissingFile(url.pathname)) {
      return withHeaders(new Response('Not found\n', { status: 404 }), {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      });
    }

    // Unknown route without a file extension: serve the SPA shell, the same
    // response a browser navigation gets. not_found_handling applies here.
    const response = await env.ASSETS.fetch(request);
    return withHeaders(response, { 'Cache-Control': 'no-cache' });
  },
};
