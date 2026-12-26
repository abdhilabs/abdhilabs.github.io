// Site Worker for abdhilabs.com.
//
// Static files in build/ are served by Workers Static Assets without running
// this script. This script runs for requests that match no asset: page routes
// of an A/B build, unknown routes, missing assets, and non-navigation fetches.
//
// Two build layouts are supported:
//   - Single build (default `yarn build`): route HTML lives at /, /blog, ...
//     Static Assets serves it asset-first and this script only handles
//     unknown routes and missing files, as before.
//   - A/B build (`yarn build:ab`): route HTML lives under /__ab/<variant>/ and
//     both variants' hashed assets share /static/. Public page routes match no
//     asset, so they reach this script (not_found_handling = "none"). The
//     script assigns a sticky variant cookie, serves that variant's HTML shell
//     and never lets HTML and assets come from different variants (both
//     bundles are present in the same deployment).
//
// public/_headers does not apply to responses built here, so the same security
// headers are set in code. Keep both lists in sync (routing.js).
//
// Pure helpers live in routing.js because workerd only accepts the default
// handler export from the Worker entry module.

import {
  SECURITY_HEADERS,
  AB_ASSET_PREFIX,
  isInternalAbPath,
  isMissingFile,
  parseVariantCookie,
  resolveVariant,
  variantCookie,
} from './routing.js';

function withHeaders(response, extra = {}) {
  const res = new Response(response.body, response);
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...extra })) {
    res.headers.set(name, value);
  }
  return res;
}

function notFoundResponse() {
  return withHeaders(new Response('Not found\n', { status: 404 }), {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (isMissingFile(pathname) || isInternalAbPath(pathname)) {
      return notFoundResponse();
    }

    if (method !== 'GET' && method !== 'HEAD') {
      // Preserve the pre-A/B pass-through for non-navigation methods.
      const response = await env.ASSETS.fetch(request);
      return withHeaders(response, { 'Cache-Control': 'no-cache' });
    }

    // Canonical URLs drop trailing slashes (/blog/ -> /blog), matching the
    // html_handling rule used by the single-build layout.
    if (pathname.length > 1 && pathname.endsWith('/')) {
      const target = `${pathname.replace(/\/+$/, '')}${url.search}`;
      return withHeaders(
        new Response(null, { status: 307, headers: { Location: target || '/', 'Cache-Control': 'no-store' } })
      );
    }

    const userAgent = request.headers.get('User-Agent') || '';
    const cookieValue = parseVariantCookie(request.headers.get('Cookie'));
    const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    const { variant, setCookie } = resolveVariant({
      cookieValue,
      userAgent,
      percent: env.AB_B_PERCENT,
      random,
    });

    const fetchShell = (path) =>
      env.ASSETS.fetch(new Request(new URL(path, url).toString(), { method }));

    const variantRoot = `${AB_ASSET_PREFIX}/${variant}`;
    const routeShell = pathname === '/' ? variantRoot : `${variantRoot}${pathname}`;
    let shell = await fetchShell(routeShell);

    if (shell.status !== 200) {
      // Unknown route: use the variant's root shell (SPA fallback).
      const rootShell = routeShell === variantRoot ? shell : await fetchShell(variantRoot);
      if (rootShell.status === 200) {
        shell = rootShell;
      } else {
        // Single-build deployment: no /__ab assets. Serve the legacy root SPA
        // shell, the same document Static Assets' old SPA fallback returned.
        const legacyRoot = await fetchShell('/');
        if (legacyRoot.status === 200) {
          return withHeaders(new Response(legacyRoot.body, legacyRoot), { 'Cache-Control': 'no-cache' });
        }
        return notFoundResponse();
      }
    }

    return withHeaders(new Response(shell.body, shell), {
      'Cache-Control': 'no-cache',
      Vary: 'Cookie',
      'X-AB-Variant': variant,
      ...(setCookie ? { 'Set-Cookie': variantCookie(variant, url.protocol === 'https:') } : {}),
    });
  },
};
