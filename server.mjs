import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { genres, getCatalogue, providerOptions, rank, showDetails } from './catalogue.mjs';
import { ratingFor } from './ratings.mjs';

const { version } = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));
const db = new DatabaseSync(process.env.PARC_DB ?? '.parc-tv.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS couples (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
db.exec(
  'CREATE TABLE IF NOT EXISTS device_preferences (token TEXT PRIMARY KEY, state TEXT NOT NULL)',
);
const couples = new Map(
  db
    .prepare('SELECT id, state FROM couples')
    .all()
    .map((row) => [row.id, JSON.parse(row.state)]),
);
const upsert = db.prepare(
  'INSERT INTO couples VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET state = excluded.state',
);
const readPreferences = db.prepare('SELECT state FROM device_preferences WHERE token = ?');
const savePreferences = db.prepare(
  'INSERT INTO device_preferences VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET state = excluded.state',
);
const removeCouple = db.prepare('DELETE FROM couples WHERE id = ?');
const live = Boolean(process.env.TMDB_TOKEN);
const secureCookies = process.env.PARC_HTTPS === '1';
const publicOrigin = process.env.PARC_ORIGIN && new URL(process.env.PARC_ORIGIN).origin;
const files = new Map(
  Object.entries({
    '/': ['index.html', 'text/html'],
    '/app.js': ['app.js', 'text/javascript'],
    '/onboarding.js': ['onboarding.js', 'text/javascript'],
    '/style.css': ['style.css', 'text/css'],
    '/icon.svg': ['icon.svg', 'image/svg+xml'],
    '/icon-192.png': ['icon-192.png', 'image/png'],
    '/icon-512.png': ['icon-512.png', 'image/png'],
    '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
    '/sw.js': ['sw.js', 'text/javascript'],
  }),
);
const attempts = new Map();
const find = (token) => [...couples.values()].find((couple) => couple.members.includes(token));
const withRating = (show) => show && { ...show, rating: ratingFor(show) };
const writeRoutes = new Set(
  [
    'create',
    'join',
    'disconnect',
    'invite',
    'profile',
    'settings',
    'start',
    'vote',
    'choose',
    'fallback',
  ].map((action) => '/api/' + action),
);
const securityHeaders = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; " +
    "img-src 'self' https://static.tvmaze.com https://image.tmdb.org; connect-src 'self'; " +
    "manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

function save(couple) {
  upsert.run(couple.id, JSON.stringify(couple));
  couples.set(couple.id, couple);
}

function preferences(token) {
  const row = readPreferences.get(token);
  return row ? JSON.parse(row.state) : { profile: null, watched: [] };
}

function disconnect(couple) {
  db.exec('BEGIN');
  try {
    for (const [seat, token] of couple.members.entries()) {
      savePreferences.run(
        token,
        JSON.stringify({
          profile: couple.profiles[seat],
          watched: couple.watched?.[seat] ?? [],
        }),
      );
    }
    removeCouple.run(couple.id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  couples.delete(couple.id);
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 12000) fail(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let result;
  try {
    result = size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
  } catch {
    fail(400, 'Invalid request.');
  }
  if (!result || typeof result !== 'object' || Array.isArray(result))
    fail(400, 'Expected a JSON object.');
  return result;
}

function checkWrite(req) {
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') {
    fail(403, 'Requests must come from Parc TV.');
  }
  const origin = publicOrigin ?? (secureCookies ? 'https://' : 'http://') + req.headers.host;
  if (req.headers.origin && req.headers.origin !== origin)
    fail(403, 'Requests must come from Parc TV.');
  if (req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    fail(415, 'Expected JSON.');
  }
}

function rateLimitPairing(req, action, limit) {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const key = action + ':' + req.socket.remoteAddress;
  if (!attempts.has(key) && attempts.size >= 4096)
    fail(429, 'Too many pairing requests. Try again in a minute.');
  const bucket = attempts.get(key) ?? { until: now + 60000, count: 0 };
  attempts.set(key, bucket);
  if (++bucket.count > limit) fail(429, 'Too many pairing requests. Try again in a minute.');
}

function matches(round) {
  return (round?.shows ?? []).filter((show) =>
    round.votes.every((votes) => votes[show.id] === true),
  );
}

function finished(round, seat) {
  return round.shows.every((show) => Object.hasOwn(round.votes[seat], show.id));
}

function view(couple, token) {
  const base = { genres, live, version };
  if (!couple) return base;
  const seat = couple.members.indexOf(token);
  const round = couple.round;
  return {
    ...base,
    paired: couple.members.length === 2,
    invite:
      seat === 0 && couple.members.length === 1 && couple.expires > Date.now() ? couple.code : null,
    profile: couple.profiles[seat],
    partnerReady: Boolean(couple.profiles[1 - seat]),
    settings: couple.settings,
    lastChoice: withRating(couple.lastChoice),
    round: round && {
      id: round.id,
      phase: round.phase,
      shows: round.shows.map(withRating),
      votes: round.votes[seat],
      matches: matches(round).map(withRating),
      totalDone: finished(round, 0) && finished(round, 1),
      chosen: withRating(round.chosen),
    },
  };
}

function newCode() {
  let code;
  do {
    code = randomBytes(4).toString('hex').toUpperCase();
  } while (
    [...couples.values()].some((couple) => couple.code === code && couple.expires > Date.now())
  );
  return code;
}

const locks = new Map();
async function mutate(id, action) {
  const previous = locks.get(id);
  let release;
  const lock = new Promise((resolve) => {
    release = resolve;
  });
  locks.set(id, lock);
  if (previous) await previous;
  try {
    return await action();
  } finally {
    release();
    if (locks.get(id) === lock) locks.delete(id);
  }
}

async function roundFor(couple, previous) {
  let catalogue;
  try {
    catalogue = await getCatalogue(couple.settings);
  } catch {
    fail(502, 'Couldn’t load the TV catalogue. Try again in a moment.');
  }
  if (previous)
    catalogue = [
      ...new Map([...catalogue, ...previous.shows].map((show) => [show.id, show])).values(),
    ];
  const ranked = rank(catalogue, couple.profiles, previous);
  const watched = new Set(couple.watched?.flat());
  return {
    id: randomUUID(),
    phase: previous ? 'fallback' : 'swipe',
    shows: ranked.filter((show) => !watched.has(show.id)).slice(0, previous ? 3 : 8),
    votes: [{}, {}],
    chosen: null,
  };
}

function ids(values, predicate) {
  return Array.isArray(values) ? [...new Set(values.filter(predicate))] : [];
}

async function api(req, path, token) {
  if (req.method === 'GET') {
    const couple = find(token);
    if (path === '/api/state') return view(couple, token);
    if (!couple || !live) fail(404, 'Unavailable.');
    if (path === '/api/providers') return providerOptions(couple.settings.region);
    const match = /^\/api\/show\/(\d+)$/.exec(path);
    if (
      match &&
      (couple.round?.shows.some((show) => String(show.id) === match[1]) ||
        String(couple.lastChoice?.id) === match[1])
    ) {
      return showDetails(match[1], couple.settings.region);
    }
    fail(404, 'Unavailable.');
  }
  if (req.method !== 'POST' || !writeRoutes.has(path)) fail(404, 'Unavailable.');
  checkWrite(req);
  if (path === '/api/create') rateLimitPairing(req, path, 30);
  if (path === '/api/join') rateLimitPairing(req, path, 15);
  const data = await body(req);
  if (path === '/api/create' && !find(token)) {
    const saved = preferences(token);
    save({
      id: randomUUID(),
      members: [token],
      code: newCode(),
      expires: Date.now() + 30 * 60000,
      profiles: [saved.profile, null],
      watched: [saved.watched, []],
      settings: { region: 'GB', providers: [] },
      round: null,
      lastChoice: null,
    });
    return view(find(token), token);
  }
  if (path === '/api/join' && !find(token)) {
    const code = String(data.code ?? '')
      .trim()
      .toUpperCase();
    const target = [...couples.values()].find(
      (c) => c.code === code && c.expires > Date.now() && c.members.length === 1,
    );
    if (!target) fail(404, 'That code is invalid, expired, or already used.');
    return mutate(target.id, () => {
      const couple = couples.get(target.id);
      if (
        !couple ||
        couple.members.length !== 1 ||
        couple.code !== code ||
        couple.expires <= Date.now() ||
        find(token)
      )
        fail(409, 'This invite is no longer available.');
      const saved = preferences(token);
      save({
        ...couple,
        members: [...couple.members, token],
        code: null,
        profiles: [couple.profiles[0], saved.profile],
        watched: [couple.watched?.[0] ?? [], saved.watched],
      });
      return view(find(token), token);
    });
  }
  const existing = find(token);
  if (!existing) fail(403, 'Pair your devices first.');
  return mutate(existing.id, async () => {
    const current = couples.get(existing.id);
    if (!current) fail(409, 'This pairing has ended.');
    const couple = structuredClone(current);
    const seat = couple.members.indexOf(token);
    const round = couple.round;
    if (path === '/api/disconnect') {
      if (data.paired !== (couple.members.length === 2))
        fail(409, 'The pairing changed. Review it and try again.');
      disconnect(couple);
      return view(null, token);
    } else if (path === '/api/invite' && seat === 0 && couple.members.length === 1) {
      couple.code = newCode();
      couple.expires = Date.now() + 30 * 60000;
    } else if (path === '/api/profile') {
      const valid = (tag) => Number.isInteger(tag) && Object.hasOwn(genres, tag);
      couple.profiles[seat] = {
        likes: ids(data.likes, valid),
        avoid: ids(data.avoid, valid),
        favourites: ids(
          data.favourites,
          (title) => typeof title === 'string' && title.trim().length > 0,
        )
          .slice(0, 3)
          .map((title) => title.trim().slice(0, 100)),
      };
    } else if (path === '/api/settings') {
      const region = String(data.region ?? '').toUpperCase();
      if (!/^[A-Z]{2}$/.test(region)) fail(400, 'Enter a two-letter country code.');
      if (round && !round.chosen && !(finished(round, 0) && finished(round, 1))) {
        fail(409, 'Finish the current round before changing streaming settings.');
      }
      couple.settings = {
        region,
        providers: ids(data.providers, (value) => Number.isSafeInteger(value) && value > 0).slice(
          0,
          35,
        ),
      };
    } else if (path === '/api/start') {
      if (!couple.profiles.every(Boolean))
        fail(409, 'Both people need to finish the questionnaire first.');
      if (
        !round ||
        round.chosen ||
        (finished(round, 0) && finished(round, 1) && data.round === round.id)
      ) {
        couple.round = await roundFor(couple);
        if (!couple.round.shows.length)
          fail(
            422,
            'No unwatched shows fit your preferences. Try changing your genres or services.',
          );
      }
    } else if (path === '/api/vote' || path === '/api/choose') {
      if (!round || round.id !== data.round || round.chosen) fail(409, 'This round has moved on.');
      const show = round.shows.find((item) => item.id === data.show);
      if (!show) fail(400, 'That show is outside this round.');
      if (path === '/api/vote') {
        if (typeof data.yes !== 'boolean' && data.watched !== true) {
          fail(400, 'Choose Would watch, Pass or Have watched.');
        }
        if (Object.hasOwn(round.votes[seat], show.id)) fail(409, 'You already voted on this show.');
        if (data.watched === true) {
          couple.watched ??= [[], []];
          if (!couple.watched[seat].includes(show.id)) couple.watched[seat].push(show.id);
        }
        round.votes[seat][show.id] = data.watched !== true && data.yes;
      } else {
        if (!matches(round).some((item) => item.id === show.id)) fail(409, 'Two yeses are needed.');
        round.chosen = show;
        couple.lastChoice = show;
      }
    } else if (path === '/api/fallback') {
      if (
        !round ||
        round.id !== data.round ||
        round.phase !== 'swipe' ||
        matches(round).length ||
        !finished(round, 0) ||
        !finished(round, 1)
      )
        fail(409, 'Finish the round to see suggestions.');
      couple.round = await roundFor(couple, round);
    } else {
      fail(404, 'Unavailable.');
    }
    save(couple);
    return view(couple, token);
  });
}

const server = createServer(
  { requestTimeout: 15000, headersTimeout: 10000, connectionsCheckingInterval: 1000 },
  async (req, res) => {
    for (const [name, value] of Object.entries(securityHeaders)) res.setHeader(name, value);
    try {
      if (!req.url?.startsWith('/') || req.url.startsWith('//'))
        fail(400, 'Invalid request target.');
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path.startsWith('/api/')) {
        let token = /(?:^|; )parc=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
        if (!token) {
          token = randomBytes(32).toString('hex');
          const secure = secureCookies ? '; Secure' : '';
          res.setHeader(
            'Set-Cookie',
            'parc=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' + secure,
          );
        }
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(await api(req, path, token)));
        return;
      }
      const entry = files.get(path);
      if (!entry || !['GET', 'HEAD'].includes(req.method)) fail(404, 'Page not found.');
      const [file, type] = entry;
      res.setHeader('Content-Type', type.startsWith('image/') ? type : type + '; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      const content = await readFile(new URL('./public/' + file, import.meta.url));
      res.setHeader('Content-Length', content.length);
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      res.statusCode = error.status ?? 500;
      if (error.status === 413) res.setHeader('Connection', 'close');
      res.setHeader('Content-Type', 'application/json');
      if (!error.status) console.error(error.message);
      res.end(
        JSON.stringify({
          error: error.status ? error.message : 'Something went wrong. Try again.',
        }),
      );
    }
  },
);

server.listen(Number(process.env.PORT ?? 4173), process.env.HOST ?? '0.0.0.0', () => {
  console.log('Parc TV listening on port ' + server.address().port);
});
