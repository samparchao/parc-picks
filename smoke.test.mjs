import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { getCatalogue, rank, showDetails } from './catalogue.mjs';
import { cinemetaFilms, starterFilms } from './films.mjs';
import { ratingFor } from './ratings.mjs';
import { scheduledShows } from './tvmaze.mjs';

test('Cinemeta adds released films with cover art and keeps watched starter IDs stable', () => {
  const movie = {
    id: 'tt8946378',
    moviedb_id: 546554,
    type: 'movie',
    name: 'Knives Out',
    year: '2019',
    description: 'Test overview.',
    genres: ['Crime', 'Comedy'],
    runtime: '131 min',
  };
  const next = {
    ...movie,
    id: 'tt1234567',
    moviedb_id: 987654,
    name: 'Another film',
    imdbRating: '8.4',
  };
  const future = {
    ...next,
    id: 'tt1234568',
    moviedb_id: 987655,
    year: '2026',
    released: '2026-12-10',
  };
  const titles = cinemetaFilms({ popular: [movie, next], recent: [next, future] }, '2026-11-26');
  assert.deepEqual(
    titles.map((title) => title.id),
    ['starter-film-0', 'movie-987654'],
  );
  assert.equal(titles[0].poster, starterFilms[0].poster);
  assert.match(
    titles[1].poster,
    /^https:\/\/images\.metahub\.space\/poster\/medium\/tt1234567\/img$/,
  );
  assert.equal(titles[0].runtime, 131);
  assert.equal(titles[0].popularOnCinemeta, true);
  assert.equal(titles[1].imdbId, 'tt1234567');
  assert.equal(titles[1].imdbScore, 8.4);
});

test('Rotten Tomatoes lookup includes a known release year', () => {
  assert.deepEqual(ratingFor({ title: 'The Odyssey', year: '2026' }), {
    url: 'https://www.rottentomatoes.com/search?search=The%20Odyssey%202026',
  });
});

test('TMDB film discovery and details use movie endpoints and shared genre IDs', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    if (url.pathname === '/3/movie/550') {
      return Response.json({
        runtime: 139,
        'watch/providers': { results: { GB: { flatrate: [{ provider_name: 'Test provider' }] } } },
      });
    }
    if (url.pathname === '/3/trending/movie/week') return Response.json({ results: [{ id: 550 }] });
    assert.equal(url.pathname, '/3/discover/movie');
    assert.equal(url.searchParams.get('with_watch_providers'), '8');
    return Response.json({
      results: [
        {
          id: 550,
          title: 'Example film',
          genre_ids: [28, 12, 878],
          overview: 'A test synopsis.',
          release_date: '1999-10-15',
        },
      ],
    });
  });
  const { 0: film } = await getCatalogue(
    { region: 'GB', providers: [8] },
    { token: 'mock', format: 'movie' },
  );
  assert.equal(film.id, 'movie-550');
  assert.equal(film.year, '1999');
  assert.deepEqual(film.tags, [10759, 10765]);
  assert.equal(film.popularThisWeek, true);
  const details = await showDetails(film.id, 'GB', { token: 'mock' });
  assert.equal(details.runtime, 139);
  assert.deepEqual(details.services, ['Test provider']);
  assert.equal(fetch.mock.callCount(), 6);
});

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
  assert.match(await first('/'), /Parc Picks/);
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
    a.round.shows.every((show) =>
      show.rating.url.startsWith('https://www.rottentomatoes.com/search?'),
    ),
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
  assert.equal(newRound.round.format, 'tv');
  assert.ok(newRound.round.shows.every((item) => item.id !== watched.id));
  await first('/api/start', { format: 'invalid' }, 400);
  const firstSeries = newRound.round.shows[0];
  await vote(first, newRound.round, firstSeries, true);
  await vote(second, newRound.round, firstSeries, false);
  const filmSwitch = { round: newRound.round.id, format: 'movie' };
  const [{ round: firstFilms }, { round: partnerFilms }] = await Promise.all([
    first('/api/start', filmSwitch),
    second('/api/start', filmSwitch),
  ]);
  assert.equal(firstFilms.id, partnerFilms.id);
  const isFilm = (title) => title.id.startsWith('starter-film-');
  assert.equal(firstFilms.format, 'movie');
  assert.equal(firstFilms.shows.length, 8);
  assert.ok(firstFilms.shows.every(isFilm));
  const firstFilm = firstFilms.shows[0];
  await vote(first, firstFilms, firstFilm, false);
  await vote(second, firstFilms, firstFilm, false);
  const existingRound = await second('/api/start', { format: 'tv' });
  assert.equal(existingRound.round.id, firstFilms.id);
  await second('/api/start', { round: newRound.round.id, format: 'tv' }, 409);
  await second('/api/vote', { round: newRound.round.id, show: firstSeries.id, yes: true }, 409);

  const { round: resumedSeries } = await second('/api/start', {
    round: firstFilms.id,
    format: 'tv',
  });
  assert.notEqual(resumedSeries.id, newRound.round.id);
  assert.deepEqual(resumedSeries.shows, newRound.round.shows);
  assert.equal(resumedSeries.votes[firstSeries.id], false);
  const { round: firstViewOfSeries } = await first('/api/state');
  assert.equal(firstViewOfSeries.id, resumedSeries.id);
  assert.equal(firstViewOfSeries.votes[firstSeries.id], true);

  const { round: films } = await first('/api/start', { round: resumedSeries.id, format: 'movie' });
  assert.equal(films.format, 'movie');
  assert.notEqual(films.id, firstFilms.id);
  assert.deepEqual(films.shows, firstFilms.shows);
  assert.equal(films.votes[firstFilm.id], false);
  const { round: secondViewOfFilms } = await second('/api/state');
  assert.equal(secondViewOfFilms.id, films.id);
  assert.equal(secondViewOfFilms.votes[firstFilm.id], false);
  for (const title of films.shows.slice(1)) {
    await Promise.all([vote(first, films, title, false), vote(second, films, title, false)]);
  }
  const { round: filmFallback } = await second('/api/fallback', { round: films.id });
  assert.equal(filmFallback.format, 'movie');
  assert.equal(filmFallback.shows.length, 3);
  assert.ok(filmFallback.shows.every(isFilm));
  const chosenFilm = filmFallback.shows[0];
  await Promise.all([
    vote(first, filmFallback, chosenFilm, true),
    vote(second, filmFallback, chosenFilm, true),
  ]);
  await first('/api/choose', { round: filmFallback.id, show: chosenFilm.id });
  assert.deepEqual((await second('/api/state')).lastChoice, chosenFilm);

  const firstFood = await first('/api/food-profile', { likes: ['indian'], diet: 'vegan' });
  assert.equal(firstFood.partnerFoodReady, false);
  await first('/api/start', { round: filmFallback.id, format: 'eat-in' }, 409);
  await second('/api/food-profile', { likes: ['indian'], avoid: ['british'] });
  assert.deepEqual((await first('/api/state')).profile.likes, [35]);
  await first(
    '/api/start',
    { round: filmFallback.id, format: 'takeout', postcode: 'invalid' },
    422,
  );
  const { round: food } = await first('/api/start', { round: filmFallback.id, format: 'eat-in' });
  assert.equal(food.format, 'eat-in');
  assert.equal(food.shows[0].cuisine, 'indian');
  assert.ok(food.shows.every((meal) => meal.diet === 'vegan' && meal.cuisine !== 'british'));
  const dish = food.shows[0];
  await Promise.all([vote(first, food, dish, true), vote(second, food, dish, true)]);
  const partnerFood = (await second('/api/state')).round;
  assert.deepEqual(partnerFood.matches, [dish]);
  assert.ok(partnerFood.matches[0].ingredients.length);
  assert.ok(partnerFood.matches[0].steps.length);
  const { round: tvBetween } = await second('/api/start', { round: food.id, format: 'tv' });
  assert.equal(tvBetween.format, 'tv');
  const { round: foodAgain } = await first('/api/start', { round: tvBetween.id, format: 'eat-in' });
  assert.deepEqual(foodAgain.matches, [dish]);
  assert.equal((await second('/api/state')).round.id, foodAgain.id);
  await second('/api/choose', { round: foodAgain.id, show: dish.id });
  assert.deepEqual((await first('/api/state')).lastChoice, dish);
  await second('/api/disconnect', { paired: true });
  const recreated = await first('/api/create', {});
  assert.deepEqual(recreated.foodProfile, { likes: ['indian'], avoid: [], diet: 'vegan' });
});
