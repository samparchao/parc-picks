const films = [
  [
    'Knives Out',
    'tt8946378',
    546554,
    '2019',
    130,
    [9648, 80, 35],
    'A private detective untangles a family’s stories after a crime novelist is found dead.',
  ],
  [
    'The Grand Budapest Hotel',
    'tt2278388',
    120467,
    '2014',
    99,
    [35, 18, 10759],
    'A hotel concierge and his new lobby boy become entangled in an inheritance dispute.',
  ],
  [
    'The Martian',
    'tt3659388',
    286217,
    '2015',
    144,
    [10765, 10759, 18],
    'An astronaut left behind on Mars improvises a way to survive while Earth works on a rescue.',
  ],
  [
    'Arrival',
    'tt2543164',
    329865,
    '2016',
    116,
    [10765, 18, 9648],
    'A linguist races to understand the language of visitors whose ships have appeared around the world.',
  ],
  [
    'Paddington 2',
    'tt4468740',
    346648,
    '2017',
    103,
    [35, 10751, 10759],
    'Paddington takes odd jobs to buy a present, then has to track it down after a thief strikes.',
  ],
  [
    'Spider-Man: Into the Spider-Verse',
    'tt4633694',
    324857,
    '2018',
    117,
    [16, 10759, 10765],
    'Miles Morales meets other Spider-People while figuring out how to become one himself.',
  ],
  [
    'The Princess Bride',
    'tt0093779',
    2493,
    '1987',
    98,
    [10759, 10765, 10749, 35],
    'A farmhand turned swordsman sets out to rescue his true love from a prince.',
  ],
  [
    'The Prestige',
    'tt0482571',
    1124,
    '2006',
    130,
    [18, 9648, 53],
    'Two rival magicians become obsessed with outdoing each other’s illusions.',
  ],
  [
    'Ocean’s Eleven',
    'tt0240772',
    161,
    '2001',
    116,
    [80, 53],
    'A team of specialists plans to rob three Las Vegas casinos in a single night.',
  ],
  [
    'Hot Fuzz',
    'tt0425112',
    4638,
    '2007',
    121,
    [35, 10759, 80],
    'A London police officer transfers to a quiet village where a string of accidents looks suspicious.',
  ],
  [
    'The Truman Show',
    'tt0120382',
    37165,
    '1998',
    103,
    [35, 18, 10765],
    'A man begins to suspect that everything about his picture-perfect town is staged.',
  ],
  [
    'Before Sunrise',
    'tt0112471',
    76,
    '1995',
    101,
    [10749, 18],
    'Two strangers meet on a train and spend one night walking and talking in Vienna.',
  ],
  [
    'When Harry Met Sally…',
    'tt0098635',
    639,
    '1989',
    96,
    [10749, 35],
    'Two friends keep crossing paths over the years as their relationship changes.',
  ],
  [
    'About Time',
    'tt2194499',
    122906,
    '2013',
    123,
    [10749, 35, 10765],
    'A young man can revisit moments in his own life and tries to use that ability to find love.',
  ],
  [
    'Get Out',
    'tt5052448',
    419430,
    '2017',
    104,
    [27, 53, 9648],
    'A weekend visit to a girlfriend’s family estate takes an increasingly disturbing turn.',
  ],
  [
    'A Quiet Place',
    'tt6644200',
    447332,
    '2018',
    90,
    [27, 53, 10765],
    'A family must live in silence to avoid creatures that hunt by sound.',
  ],
  [
    'The Shawshank Redemption',
    'tt0111161',
    278,
    '1994',
    142,
    [18, 80],
    'A new prisoner builds a friendship that helps both men endure life behind bars.',
  ],
  [
    'Little Women',
    'tt3281548',
    331482,
    '2019',
    135,
    [18, 10749],
    'In the years after the American Civil War, four sisters look for ways to live on their own terms.',
  ],
  [
    'The Social Network',
    'tt1285016',
    37799,
    '2010',
    120,
    [18],
    'The creation of Facebook leaves its founders fighting over credit, money and friendship.',
  ],
  [
    'Jurassic Park',
    'tt0107290',
    329,
    '1993',
    127,
    [10759, 10765, 53],
    'A preview of an island theme park goes wrong when its cloned dinosaurs escape.',
  ],
  [
    'WALL·E',
    'tt0910970',
    10681,
    '2008',
    98,
    [16, 10751, 10765],
    'A small rubbish-collecting robot follows a visitor from Earth into space.',
  ],
  [
    'The Incredibles',
    'tt0317705',
    9806,
    '2004',
    115,
    [16, 10751, 10759],
    'A retired superhero takes a secret job that pulls his whole family into action.',
  ],
  [
    'Free Solo',
    'tt7775622',
    515042,
    '2018',
    100,
    [99, 10759],
    'A climber prepares to scale El Capitan without a rope.',
  ],
  [
    'My Octopus Teacher',
    'tt12888462',
    682110,
    '2020',
    85,
    [99],
    'A filmmaker documents his encounters with an octopus in a South African kelp forest.',
  ],
];

const posterFor = (id) => 'https://images.metahub.space/poster/medium/' + id + '/img';

export const starterFilms = films.map(
  ([title, imdbId, movieId, year, runtime, tags, overview], index) => ({
    id: 'starter-film-' + index,
    title,
    imdbId,
    movieId,
    year,
    runtime,
    tags,
    overview,
    poster: posterFor(imdbId),
  }),
);
export const starterFilmById = new Map(starterFilms.map((film) => [film.id, film]));
export const starterFilmByMovieId = new Map(starterFilms.map((film) => [film.movieId, film]));
const starterFilmByImdbId = new Map(starterFilms.map((film) => [film.imdbId, film]));

const cinemeta = 'https://v3-cinemeta.strem.io';
const genres = new Map(
  Object.entries({
    Comedy: 35,
    Drama: 18,
    Mystery: 9648,
    Crime: 80,
    Action: 10759,
    Adventure: 10759,
    'Sci-Fi': 10765,
    Fantasy: 10765,
    Documentary: 99,
    Animation: 16,
    Romance: 10749,
    Family: 10751,
    Horror: 27,
    Thriller: 53,
  }),
);

export function cinemetaFilms({ popular, recent }, today) {
  const results = new Map();
  for (const [page, movies] of [popular, recent].entries()) {
    for (const [position, movie] of movies.entries()) {
      const imdbId = movie?.imdb_id ?? movie?.id;
      if (
        movie?.type !== 'movie' ||
        typeof imdbId !== 'string' ||
        !/^tt\d{7,12}$/.test(imdbId) ||
        typeof movie.name !== 'string' ||
        !movie.name.trim() ||
        typeof movie.description !== 'string' ||
        !movie.description.trim()
      )
        continue;
      const release = typeof movie.released === 'string' ? movie.released.slice(0, 10) : '';
      const year = String(movie.year ?? movie.releaseInfo ?? release.slice(0, 4));
      if (
        !/^\d{4}$/.test(year) ||
        year > today.slice(0, 4) ||
        release > today ||
        (year === today.slice(0, 4) && !release)
      )
        continue;
      const movieId =
        Number.isSafeInteger(movie.moviedb_id) && movie.moviedb_id > 0 ? movie.moviedb_id : null;
      const starter = starterFilmByImdbId.get(imdbId);
      const id = starter?.id ?? (movieId ? 'movie-' + movieId : 'imdb-film-' + imdbId);
      if (results.has(id)) continue;
      const sourceGenres = movie.genres ?? movie.genre;
      const tags = Array.isArray(sourceGenres)
        ? [...new Set(sourceGenres.map((genre) => genres.get(genre)).filter(Boolean))]
        : [];
      const runtime = /^([1-9]\d{0,2})\s+min$/i.exec(String(movie.runtime ?? ''))?.[1];
      const imdbScore = /^(?:[1-9](?:\.\d)?|10(?:\.0)?)$/.test(String(movie.imdbRating ?? ''))
        ? Number(movie.imdbRating)
        : undefined;
      results.set(id, {
        id,
        movieId,
        title: movie.name.trim().slice(0, 200),
        year: starter?.year ?? year,
        tags: tags.length ? tags : (starter?.tags ?? []),
        overview: movie.description.trim().slice(0, 600),
        runtime: runtime ? Number(runtime) : (starter?.runtime ?? null),
        poster: posterFor(imdbId),
        imdbScore,
        imdbId,
        popularity: page === 0 ? 1 - position / movies.length : 0,
        popularOnCinemeta: page === 0 && position < 10,
      });
    }
  }
  return [...results.values()];
}

let cachedCatalogue;
export async function getFilmCatalogue({ dynamic, edgeCache, edgeOrigin } = {}) {
  if (dynamic === false) return starterFilms;
  if (cachedCatalogue?.expires > Date.now()) return cachedCatalogue.films;
  const today = new Date().toISOString().slice(0, 10);
  const key = edgeCache && new Request(new URL('/catalogue-cache/films/v2', edgeOrigin));
  if (key) {
    try {
      const hit = await edgeCache.match(key);
      if (hit) return await hit.json();
    } catch {
      /* Fetch fresh data if the shared cache is unavailable. */
    }
  }
  const signal = AbortSignal.timeout(4500);
  const paths = [
    '/catalog/movie/top.json',
    '/catalog/movie/year/genre=' + today.slice(0, 4) + '.json',
  ];
  const [popular, recent] = await Promise.all(
    paths.map(async (path) => {
      try {
        const response = await fetch(cinemeta + path, { signal });
        if (!response.ok) return [];
        const { metas } = await response.json();
        return Array.isArray(metas) ? metas : [];
      } catch {
        return [];
      }
    }),
  );
  const movies = cinemetaFilms({ popular, recent }, today);
  if (movies.length < 8) {
    const films = cachedCatalogue?.films ?? starterFilms;
    cachedCatalogue = { films, expires: Date.now() + 5 * 60000 };
    return films;
  }
  cachedCatalogue = { films: movies, expires: Date.now() + 3600000 };
  if (key) {
    await edgeCache
      .put(key, Response.json(movies, { headers: { 'Cache-Control': 'public, max-age=3600' } }))
      .catch(() => {});
  }
  return movies;
}
