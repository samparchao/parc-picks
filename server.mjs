import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { createHandler, securityHeaders } from './api.mjs';
import { createStore } from './store.mjs';
import { assetTypes } from './asset-types.mjs';
import metadata from './package.json' with { type: 'json' };

const db = new DatabaseSync(process.env.PARC_DB ?? '.parc-tv.sqlite');
db.exec('PRAGMA foreign_keys = ON');
db.exec(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));

// Transfer the original local schema atomically, preserving existing sessions and votes.
if (db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='couples'").get()) {
  db.exec('BEGIN');
  try {
    db.exec(`
      INSERT INTO parc_couples (id,state,invite,expires,member_one,member_two)
      SELECT id,state,json_extract(state,'$.code'),json_extract(state,'$.expires'),
        json_extract(state,'$.members[0]'),json_extract(state,'$.members[1]')
      FROM couples;
      DROP TABLE couples;
    `);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const store = createStore({
  first: (sql, ...values) => db.prepare(sql).get(...values),
  change: (sql, ...values) => db.prepare(sql).run(...values).changes,
});
const secureCookies = process.env.PARC_HTTPS === '1';
const publicOrigin = process.env.PARC_ORIGIN ? new URL(process.env.PARC_ORIGIN).origin : undefined;
const attempts = new Map();
function pairingLimit(ip, action) {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
  const key = action + ':' + ip;
  if (!attempts.has(key) && attempts.size >= 4096) return false;
  const entry = attempts.get(key) ?? { until: now + 60000, count: 0 };
  attempts.set(key, entry);
  return ++entry.count <= (action === '/api/join' ? 15 : 30);
}
const api = createHandler({
  store,
  version: metadata.version,
  revision: process.env.PARC_BUILD_REVISION,
  secureCookies,
  publicOrigin,
  pairingLimit,
  catalogueOptions: {
    token: process.env.TMDB_TOKEN,
    recentInterest: process.env.PARC_RECENT_INTEREST !== '0',
    dynamic: process.env.PARC_DYNAMIC_CATALOGUE !== '0',
  },
});

const server = createServer(
  { requestTimeout: 15000, headersTimeout: 10000, connectionsCheckingInterval: 1000 },
  async (req, res) => {
    for (const [name, value] of Object.entries(securityHeaders)) res.setHeader(name, value);
    try {
      if (!req.url?.startsWith('/') || req.url.startsWith('//')) {
        res.writeHead(400).end('Invalid request target.');
        return;
      }
      const origin = publicOrigin ?? (secureCookies ? 'https://' : 'http://') + req.headers.host;
      const url = new URL(req.url, origin);
      if (url.origin !== new URL(origin).origin) {
        res.writeHead(400).end('Invalid request target.');
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        const init = { method: req.method, headers: req.headers };
        if (!['GET', 'HEAD'].includes(req.method)) {
          init.body = Readable.toWeb(req);
          init.duplex = 'half';
        }
        const response = await api(new Request(url, init), req.socket.remoteAddress);
        for (const [name, value] of response.headers) res.setHeader(name, value);
        if (response.status === 413) res.setHeader('Connection', 'close');
        res.writeHead(response.status).end(await response.text());
        return;
      }
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      if (!Object.hasOwn(assetTypes, path) || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(404).end('Page not found.');
        return;
      }
      const content = await readFile(new URL('./public' + path, import.meta.url));
      res.writeHead(200, {
        'Content-Type': assetTypes[path],
        'Cache-Control': 'no-cache',
        'Content-Length': content.length,
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      console.error(JSON.stringify({ event: 'server_error', type: error.name }));
      res.writeHead(500).end('Something went wrong. Try again.');
    }
  },
);

server.listen(Number(process.env.PORT ?? 4173), process.env.HOST ?? '127.0.0.1', () => {
  console.log('Parc Picks listening on port ' + server.address().port);
});
