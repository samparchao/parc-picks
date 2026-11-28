import { createHandler, securityHeaders } from './api.mjs';
import { createStore } from './store.mjs';

export function createWorker(assets, version, revision) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) {
        const asset = assets[url.pathname === '/' ? '/index.html' : url.pathname];
        if (!asset || !['GET', 'HEAD'].includes(request.method)) {
          return new Response('Page not found.', { status: 404, headers: securityHeaders });
        }
        const [type, data] = asset;
        return new Response(request.method === 'HEAD' ? null : Uint8Array.fromBase64(data), {
          headers: { ...securityHeaders, 'Content-Type': type, 'Cache-Control': 'no-cache' },
        });
      }
      const store = createStore({
        first: (sql, ...values) =>
          env.DB.prepare(sql)
            .bind(...values)
            .first(),
        change: async (sql, ...values) =>
          (
            await env.DB.prepare(sql)
              .bind(...values)
              .run()
          ).meta.changes,
      });
      const handler = createHandler({
        store,
        version,
        revision,
        secureCookies: true,
        catalogueOptions: {
          token: env.TMDB_TOKEN,
          edgeCache: globalThis.caches?.default,
          edgeOrigin: url.origin,
        },
        pairingLimit: async (ip, action) =>
          (await env.PAIRING_LIMIT.limit({ key: action + ':' + ip })).success,
      });
      return handler(request, request.headers.get('CF-Connecting-IP') ?? 'unknown');
    },
  };
}
