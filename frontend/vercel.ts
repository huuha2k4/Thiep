import { routes, type VercelConfig } from '@vercel/config/v1';

function resolveApiProxyTarget(): string {
  const raw = process.env.API_PROXY_TARGET?.trim();
  if (!raw) {
    throw new Error(
      'Missing required environment variable API_PROXY_TARGET for Vercel API proxy rewrite.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      `Invalid API_PROXY_TARGET "${raw}": expected a valid http(s) URL.`,
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Invalid API_PROXY_TARGET "${raw}": protocol must be http: or https:.`,
    );
  }

  if (parsed.search || parsed.hash) {
    throw new Error(
      `Invalid API_PROXY_TARGET "${raw}": query strings and hashes are not allowed.`,
    );
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}`;
}

const apiProxyTarget = resolveApiProxyTarget();

const config: VercelConfig = {
  framework: 'vite',
  headers: [routes.cacheControl('/assets/:path*', { public: true, immutable: true, maxAge: '365days' })],
  rewrites: [
    routes.rewrite('/api/:path*', `${apiProxyTarget}/api/:path*`),
    routes.rewrite(
      '/((?!api(?:/|$)|assets(?:/|$)|favicon\\.svg$).*)',
      '/index.html',
    ),
  ],
};

export default config;
