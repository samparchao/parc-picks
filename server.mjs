import {createServer} from 'node:http';
import {randomBytes, randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {genres, getCatalogue, providerOptions, rank, showDetails} from './catalogue.mjs';

const db = new DatabaseSync(process.env.PARC_DB ?? '.parc-tv.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS couples (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
const couples = new Map(db.prepare('SELECT id, state FROM couples').all().map(row => [row.id, JSON.parse(row.state)]));
const upsert = db.prepare('INSERT INTO couples VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET state = excluded.state');
const live = Boolean(process.env.TMDB_TOKEN);
const files = new Map(Object.entries({
  '/': ['index.html','text/html'], '/app.js': ['app.js','text/javascript'],
  '/style.css': ['style.css','text/css'], '/icon.svg': ['icon.svg','image/svg+xml'],
  '/manifest.webmanifest': ['manifest.webmanifest','application/manifest+json'],
  '/sw.js': ['sw.js','text/javascript']
}));
const attempts = new Map();
const find = token => [...couples.values()].find(couple => couple.members.includes(token));

function save(couple) {
  upsert.run(couple.id, JSON.stringify(couple));
  couples.set(couple.id, couple);
}

function fail(status, message) { throw Object.assign(new Error(message), {status}); }

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 12000) fail(413, 'Request is too large.');
  }
  try { return JSON.parse(raw || '{}') ?? {}; }
  catch { fail(400, 'Invalid request.'); }
}

function matches(round) {
  return (round?.shows ?? []).filter(show => round.votes.every(votes => votes[show.id] === true));
}

function finished(round, seat) {
  return round.shows.every(show => Object.hasOwn(round.votes[seat], show.id));
}

function view(couple, token) {
  const base = {genres, live};
  if (!couple) return base;
  const seat = couple.members.indexOf(token);
  const round = couple.round;
  return {...base, paired: couple.members.length === 2,
    invite: seat === 0 && couple.members.length === 1 && couple.expires > Date.now() ? couple.code : null,
    profile: couple.profiles[seat], partnerReady: Boolean(couple.profiles[1-seat]),
    settings: couple.settings, lastChoice: couple.lastChoice,
    round: round && {id: round.id, phase: round.phase,
      shows: round.shows, votes: round.votes[seat], matches: matches(round),
      totalDone: finished(round, 0) && finished(round, 1), chosen: round.chosen}};
}

function newCode() {
  let code;
  do { code = randomBytes(4).toString('hex').toUpperCase(); }
  while ([...couples.values()].some(couple => couple.code === code && couple.expires > Date.now()));
  return code;
}

const locks = new Map();
async function mutate(id, action) {
  const previous = locks.get(id);
  let release;
  const lock = new Promise(resolve => { release = resolve; });
  locks.set(id, lock);
  if (previous) await previous;
  try { return await action(); }
  finally {
    release();
    if (locks.get(id) === lock) locks.delete(id);
  }
}

async function roundFor(couple, previous) {
  let catalogue;
  try { catalogue = await getCatalogue(couple.settings); }
  catch { fail(502, 'Couldn’t load the TV catalogue. Try again in a moment.'); }
  if (previous) catalogue = [...new Map([...catalogue, ...previous.shows].map(show => [show.id, show])).values()];
  const ranked = rank(catalogue, couple.profiles, previous);
  return {id: randomUUID(), phase: previous ? 'fallback' : 'swipe',
    shows: ranked.slice(0, previous ? 3 : 8), votes: [{}, {}], chosen: null};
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
    if (match && couple.round?.shows.some(show => String(show.id) === match[1]) ||
        match && String(couple.lastChoice?.id) === match[1]) {
      return showDetails(match[1], couple.settings.region);
    }
    fail(404, 'Unavailable.');
  }
  if (req.method !== 'POST' || !path.startsWith('/api/')) fail(404, 'Unavailable.');
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Expected JSON.');
  const data = await body(req);
  if (path === '/api/create' && !find(token)) {
    save({id: randomUUID(), members: [token], code: newCode(), expires: Date.now() + 30*60000,
      profiles: [null, null], settings: {region: 'GB', providers: []}, round: null, lastChoice: null});
    return view(find(token), token);
  }
  if (path === '/api/join' && !find(token)) {
    const ip = req.socket.remoteAddress;
    const now = Date.now();
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
    const limit = attempts.get(ip) ?? {until: now + 60000, count: 0};
    attempts.set(ip, limit);
    if (++limit.count > 15) fail(429, 'Too many attempts. Try again in a minute.');
    const code = String(data.code ?? '').trim().toUpperCase();
    const target = [...couples.values()].find(c => c.code === code && c.expires > now && c.members.length === 1);
    if (!target) fail(404, 'That code is invalid, expired, or already used.');
    return mutate(target.id, () => {
      const couple = couples.get(target.id);
      if (couple.members.length !== 1 || find(token)) fail(409, 'This invite or device is already paired.');
      save({...couple, members: [...couple.members, token], code: null});
      return view(find(token), token);
    });
  }
  const existing = find(token);
  if (!existing) fail(403, 'Pair your devices first.');
  return mutate(existing.id, async () => {
    const couple = structuredClone(couples.get(existing.id));
    const seat = couple.members.indexOf(token);
    const round = couple.round;
    if (path === '/api/invite' && seat === 0 && couple.members.length === 1) {
      couple.code = newCode();
      couple.expires = Date.now() + 30*60000;
    } else if (path === '/api/profile') {
      const valid = tag => Number.isInteger(tag) && Object.hasOwn(genres, tag);
      couple.profiles[seat] = {likes: ids(data.likes, valid), avoid: ids(data.avoid, valid),
        favourites: ids(data.favourites, title => typeof title === 'string' && title.trim().length > 0)
          .slice(0, 3).map(title => title.trim().slice(0, 100))};
    } else if (path === '/api/settings') {
      const region = String(data.region ?? '').toUpperCase();
      if (!/^[A-Z]{2}$/.test(region)) fail(400, 'Enter a two-letter country code.');
      if (round && !round.chosen && !(finished(round, 0) && finished(round, 1))) {
        fail(409, 'Finish the current round before changing streaming settings.');
      }
      couple.settings = {region, providers: ids(data.providers, value => Number.isSafeInteger(value) && value > 0).slice(0,35)};
    } else if (path === '/api/start') {
      if (!couple.profiles.every(Boolean)) fail(409, 'Both people need to finish the questionnaire first.');
      if (!round || round.chosen || (finished(round, 0) && finished(round, 1) && data.round === round.id)) {
        couple.round = await roundFor(couple);
        if (!couple.round.shows.length) fail(422, 'No shows fit your preferences. Try changing your genres or services.');
      }
    } else if (path === '/api/vote' || path === '/api/choose') {
      if (!round || round.id !== data.round || round.chosen) fail(409, 'This round has moved on.');
      const show = round.shows.find(item => item.id === data.show);
      if (!show) fail(400, 'That show is outside this round.');
      if (path === '/api/vote') {
        if (typeof data.yes !== 'boolean') fail(400, 'Choose Would watch or Pass.');
        if (Object.hasOwn(round.votes[seat], show.id)) fail(409, 'You already voted on this show.');
        round.votes[seat][show.id] = data.yes;
      } else {
        if (!matches(round).some(item => item.id === show.id)) fail(409, 'Two yeses are needed.');
        round.chosen = show;
        couple.lastChoice = show;
      }
    } else if (path === '/api/fallback') {
      if (!round || round.id !== data.round || round.phase !== 'swipe' || matches(round).length ||
          !finished(round, 0) || !finished(round, 1)) fail(409, 'Finish the round to see suggestions.');
      couple.round = await roundFor(couple, round);
    } else {
      fail(404, 'Unavailable.');
    }
    save(couple);
    return view(couple, token);
  });
}

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (path.startsWith('/api/')) {
      let token = /(?:^|; )parc=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
      if (!token) {
        token = randomBytes(32).toString('hex');
        const secure = process.env.PARC_HTTPS === '1' ? '; Secure' : '';
        res.setHeader('Set-Cookie', 'parc=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' + secure);
      }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(await api(req, path, token)));
      return;
    }
    const entry = files.get(path);
    if (!entry || req.method !== 'GET') fail(404, 'Page not found.');
    const [file, type] = entry;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'no-cache');
    res.end(await readFile(new URL('./public/' + file, import.meta.url)));
  } catch (error) {
    res.statusCode = error.status ?? 500;
    res.setHeader('Content-Type', 'application/json');
    if (!error.status) console.error(error.message);
    res.end(JSON.stringify({error: error.status ? error.message : 'Something went wrong. Try again.'}));
  }
});

server.listen(Number(process.env.PORT ?? 4173), process.env.HOST ?? '0.0.0.0', () => {
  console.log('Parc TV listening on port ' + server.address().port);
});
