import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { rank } from './catalogue.mjs';
import { scheduledShows } from './tvmaze.mjs';

test('TVmaze schedules merge both response shapes and preserve starter identities', () => {
  const show = {
    id: 48830,
    name: 'Only Murders in the Building',
    language: 'English',
    type: 'Scripted',
    genres: ['Comedy', 'Mystery'],
    summary: '<p>A &amp; B</p>',
    premiered: '2021-08-31',
  };
  const day = '2026-11-25';
  const result = scheduledShows(
    [
      { show, airdate: day, runtime: 31 },
      { _embedded: { show }, airdate: '2026-11-24' },
      { show: { ...show, id: 1234 }, airdate: day },
      { show: { ...show, id: 1235, type: 'News' }, airdate: day },
    ],
    day,
  );
  assert.deepEqual(
    result.map((item) => item.id),
    ['starter-2', 'maze-1234'],
  );
  assert.equal(result[0].overview, 'A & B');
  assert.equal(result[0].runtime, 31);
});

test('weekly popularity breaks taste ties and preserves avoided genres', () => {
  const shows = [
    { id: 1, tags: [35] },
    { id: 2, tags: [35], popularity: 1 },
    { id: 3, tags: [35, 80], popularity: 1 },
  ];
  const profile = { likes: [35], avoid: [80], favourites: [] };
  assert.deepEqual(
    rank(shows, [profile, profile]).map((show) => show.id),
    [2, 1],
  );
});

test('two devices can pair, exhaust the deck, match on a suggestion, and retain the choice', async (t) => {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: {
      ...process.env,
      PORT: '0',
      HOST: '127.0.0.1',
      PARC_DB: ':memory:',
      TMDB_TOKEN: '',
      PARC_HTTPS: '0',
      PARC_ORIGIN: '',
      PARC_RECENT_INTEREST: '0',
      PARC_DYNAMIC_CATALOGUE: '0',
    },
  });
  t.after(() => child.kill());
  const [chunk] = await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(([code]) => {
      throw new Error('Test server exited before starting: ' + code);
    }),
  ]);
  const port = /port (\d+)/.exec(String(chunk))[1];
  const client = () => {
    let cookie;
    return async (endpoint, data, expected = 200) => {
      const response = await fetch('http://127.0.0.1:' + port + endpoint, {
        method: data ? 'POST' : 'GET',
        headers: {
          ...(cookie ? { Cookie: cookie } : {}),
          ...(data ? { 'Content-Type': 'application/json' } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      assert.equal(response.status, expected);
      return response.headers.get('content-type')?.includes('json')
        ? response.json()
        : response.text();
    };
  };
  const first = client(),
    second = client(),
    stranger = client();
  assert.match(await first('/'), /Parc TV/);
  const base = 'http://127.0.0.1:' + port;
  const page = await fetch(base);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const crossed = await fetch(base + '/api/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.invalid' },
    body: '{}',
  });
  assert.equal(crossed.status, 403);
  await stranger('/api/create', [], 400);
  const oversized = await fetch(base + '/api/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: 'x'.repeat(12000) }),
  });
  assert.equal(oversized.status, 413);
  const host = await first('/api/create', {});
  await first('/api/profile', { likes: [35], favourites: ['The Good Place'] });
  await second('/api/join', { code: host.invite });
  await stranger('/api/join', { code: host.invite }, 404);
  await second('/api/profile', { likes: [9648] });
  const [a, b] = await Promise.all([first('/api/start', {}), second('/api/start', {})]);
  assert.equal(a.round.id, b.round.id);
  assert.equal(a.round.shows.length, 8);
  assert.ok(
    a.round.shows.every((show) => show.rating.url.startsWith('https://www.rottentomatoes.com/tv/')),
  );
  const vote = (person, round, show, yes) =>
    person('/api/vote', { round: round.id, show: show.id, yes });
  const watched = a.round.shows[1];
  for (const [index, show] of a.round.shows.entries()) {
    if (show === watched) {
      const result = await first('/api/vote', { round: a.round.id, show: show.id, watched: true });
      assert.equal(result.round.votes[show.id], false);
    } else {
      await vote(first, a.round, show, index === 0);
    }
    const other = await second('/api/state');
    assert.equal(Object.hasOwn(other.round.votes, show.id), false);
    await vote(second, a.round, show, index === 1);
  }
  const done = await first('/api/state');
  assert.equal(done.round.totalDone, true);
  assert.equal(done.round.matches.length, 0);
  const extra = await second('/api/fallback', { round: a.round.id });
  assert.equal(extra.round.phase, 'fallback');
  assert.equal(extra.round.shows.length, 3);
  assert.ok(extra.round.shows.every((show) => !a.round.shows.some((old) => old.id === show.id)));
  const show = extra.round.shows[0];
  await first('/api/choose', { round: extra.round.id, show: show.id }, 409);
  await Promise.all([vote(first, extra.round, show, true), vote(second, extra.round, show, true)]);
  assert.deepEqual((await first('/api/state')).round.matches, [show]);
  await first('/api/choose', { round: extra.round.id, show: show.id });
  assert.deepEqual((await second('/api/state')).lastChoice, show);
  const next = await second('/api/start', { round: extra.round.id });
  assert.equal(next.round.shows.length, 8);
  assert.ok(next.round.shows.every((item) => item.id !== watched.id));
  await first('/api/disconnect', { paired: false }, 409);
  assert.equal((await first('/api/disconnect', { paired: true })).settings, undefined);
  assert.equal((await second('/api/state')).settings, undefined);
  await second('/api/vote', { round: next.round.id, show: next.round.shows[0].id, yes: true }, 403);
  const pending = await first('/api/create', {});
  assert.deepEqual(pending.profile.likes, [35]);
  await first('/api/disconnect', { paired: false });
  await second('/api/join', { code: pending.invite }, 404);
  const renewed = await second('/api/create', {});
  assert.deepEqual(renewed.profile.likes, [9648]);
  assert.equal(renewed.lastChoice, null);
  const rejoined = await first('/api/join', { code: renewed.invite });
  assert.deepEqual(rejoined.profile.likes, [35]);
  const newRound = await first('/api/start', {});
  assert.ok(newRound.round.shows.every((item) => item.id !== watched.id));
});
