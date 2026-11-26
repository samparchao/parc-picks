import { getScheduledCatalogue } from './tvmaze.mjs';
import { getFilmCatalogue, starterFilmByMovieId } from './films.mjs';

export const genres = {
  35: 'Comedy',
  18: 'Drama',
  9648: 'Mystery',
  80: 'Crime',
  10765: 'Sci-fi & fantasy',
  10759: 'Action & adventure',
  99: 'Documentary',
  16: 'Animation',
  10764: 'Reality',
  10749: 'Romance',
  10751: 'Family',
  27: 'Horror',
  53: 'Thriller',
};

export const starter = [
  [
    'Severance',
    50,
    [18, 9648, 10765],
    'Office workers split their memories between their jobs and their lives outside.',
  ],
  ['The Bear', 32, [18, 35], 'A chef returns to Chicago to run his family’s sandwich shop.'],
  [
    'Only Murders in the Building',
    31,
    [35, 80, 9648],
    'Three neighbours start a podcast after a death in their building.',
  ],
  [
    'Slow Horses',
    46,
    [18, 10759, 80],
    'A team of sidelined British intelligence officers gets tangled in a dangerous case.',
  ],
  [
    'Abbott Elementary',
    22,
    [35],
    'Teachers make the most of a tight budget at a Philadelphia public school.',
  ],
  [
    'The Good Place',
    22,
    [35, 10765],
    'A woman suspects she has been admitted to the afterlife by mistake.',
  ],
  ['Detectorists', 29, [35, 18], 'Two friends search the English countryside for buried treasure.'],
  [
    'Poker Face',
    50,
    [80, 9648, 35],
    'A human lie detector solves mysteries as she travels across the US.',
  ],
  ['Andor', 45, [18, 10759, 10765], 'An unlikely recruit becomes part of a growing rebellion.'],
  ['Derry Girls', 24, [35, 18], 'Five teenagers come of age in 1990s Northern Ireland.'],
  ['Blue Planet II', 58, [99], 'A tour of ocean habitats and the wildlife that lives in them.'],
  [
    'Arcane',
    42,
    [16, 18, 10765, 10759],
    'Two sisters find themselves on opposite sides of a conflict between rival cities.',
  ],
  ['The Great British Bake Off', 58, [10764], 'Home bakers take on weekly challenges in the tent.'],
  [
    'Reservation Dogs',
    29,
    [18, 35],
    'Four friends in rural Oklahoma dream of making their way to California.',
  ],
  [
    'Life on Mars',
    58,
    [80, 9648, 10765],
    'A detective wakes up in 1973 and is assigned to a very different police force.',
  ],
  [
    'The Repair Shop',
    45,
    [10764],
    'Craftspeople restore treasured family possessions and hear the stories behind them.',
  ],
  [
    'The Traitors',
    57,
    [10764, 9648],
    'Contestants work together while trying to uncover the traitors among them.',
  ],
  ['Clarkson’s Farm', 45, [99, 35], 'Jeremy Clarkson learns to run a farm in the Cotswolds.'],
  ['Blue Eye Samurai', 48, [16, 10759, 18], 'A swordfighter seeks revenge in Edo-period Japan.'],
  [
    'Hilda',
    24,
    [16, 10765, 10759],
    'A curious girl encounters strange creatures in and around her new city.',
  ],
].map(([title, runtime, tags, overview], id) => ({
  id: 'starter-' + id,
  title,
  runtime,
  tags,
  overview,
}));

const articles = [
  'Severance_(TV_series)',
  'The_Bear_(TV_series)',
  'Only_Murders_in_the_Building',
  'Slow_Horses',
  'Abbott_Elementary',
  'The_Good_Place',
  'Detectorists',
  'Poker_Face_(TV_series)',
  'Andor_(TV_series)',
  'Derry_Girls',
  'Blue_Planet_II',
  'Arcane_(TV_series)',
  'The_Great_British_Bake_Off',
  'Reservation_Dogs',
  'Life_on_Mars_(British_TV_series)',
  'The_Repair_Shop',
  'The_Traitors_(British_TV_series)',
  "Clarkson's_Farm",
  'Blue_Eye_Samurai',
  'Hilda_(TV_series)',
];

let starterInterest;
async function measureStarterInterest() {
  const date = (daysAgo) =>
    new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10).replaceAll('-', '');
  const range = '/daily/' + date(8) + '/' + date(2);
  const signal = AbortSignal.timeout(3500);
  const counts = [];
  for (let offset = 0; offset < articles.length && !signal.aborted; offset += 5) {
    const batch = articles.slice(offset, offset + 5);
    const totals = await Promise.all(
      batch.map(async (article) => {
        try {
          const response = await fetch(
            'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/' +
              'en.wikipedia/all-access/user/' +
              encodeURIComponent(article) +
              range,
            {
              headers: { 'User-Agent': 'ParcTV/0.1 (https://github.com/samparchao/parc-tv)' },
              signal,
            },
          );
          if (!response.ok) return 0;
          const { items } = await response.json();
          return items.reduce((sum, day) => sum + day.views, 0);
        } catch {
          return 0;
        }
      }),
    );
    counts.push(...totals);
  }
  if (counts.filter(Boolean).length < Math.ceil(articles.length / 2)) return starter;
  const maximum = Math.max(...counts);
  const topFive = counts.toSorted((a, b) => b - a)[4];
  return starter.map((show, index) => {
    const count = counts[index] ?? 0;
    return { ...show, popularity: Math.sqrt(count / maximum), popularThisWeek: count >= topFive };
  });
}

async function starterCatalogue(recentInterest) {
  if (recentInterest === false) return starter;
  if (starterInterest?.until > Date.now()) return starterInterest.result;
  const result = await measureStarterInterest();
  starterInterest = { result, until: Date.now() + (result === starter ? 5 * 60000 : 6 * 3600000) };
  return result;
}

const cache = new Map();
async function tmdb(path, token) {
  const saved = cache.get(path);
  if (saved && saved.until > Date.now()) return saved.value;
  if (cache.size >= 1000) cache.delete(cache.keys().next().value);
  const response = await fetch('https://api.themoviedb.org/3' + path, {
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error('TMDB returned ' + response.status);
  const value = await response.json();
  cache.set(path, { value, until: Date.now() + 3600000 });
  return value;
}

export async function providerOptions(region, { token }) {
  const categories = await Promise.all(
    ['tv', 'movie'].map((kind) =>
      tmdb('/watch/providers/' + kind + '?watch_region=' + region, token),
    ),
  );
  const providers = new Map();
  for (const { results } of categories) {
    for (const item of results) {
      const current = providers.get(item.provider_id);
      if (!current || item.display_priority < current.display_priority)
        providers.set(item.provider_id, item);
    }
  }
  return [...providers.values()]
    .sort((a, b) => a.display_priority - b.display_priority)
    .slice(0, 35)
    .map((item) => ({ id: item.provider_id, name: item.provider_name }));
}

const filmGenre = { 28: 10759, 12: 10759, 14: 10765, 878: 10765 };

export async function getCatalogue({ region, providers }, options = {}) {
  const { token, recentInterest, dynamic, format = 'tv' } = options;
  const film = format === 'movie';
  if (!token) {
    if (film) return getFilmCatalogue(options);
    const scheduled =
      dynamic === false ? [] : await getScheduledCatalogue(region, options).catch(() => []);
    if (!scheduled.length) return starterCatalogue(recentInterest);
    return [...new Map([...starter, ...scheduled].map((show) => [show.id, show])).values()];
  }
  const query = new URLSearchParams({
    sort_by: 'popularity.desc',
    'vote_count.gte': '20',
    with_original_language: 'en',
  });
  query.set('watch_region', region);
  query.set('with_watch_monetization_types', 'flatrate|free|ads');
  if (film) query.set('primary_release_date.lte', new Date().toISOString().slice(0, 10));
  if (providers.length) query.set('with_watch_providers', providers.join('|'));
  const [pages, trending] = await Promise.all([
    Promise.all(
      [1, 2, 3, 4].map((page) =>
        tmdb('/discover/' + format + '?' + query + '&page=' + page, token),
      ),
    ),
    tmdb('/trending/' + format + '/week', token).catch(() => ({ results: [] })),
  ]);
  const positions = new Map(trending.results.map((show, i) => [show.id, i]));
  const titles = new Map();
  for (const { results } of pages) {
    for (const show of results) {
      const id = film ? (starterFilmByMovieId.get(show.id)?.id ?? 'movie-' + show.id) : show.id;
      if (!show.overview || titles.has(id)) continue;
      const position = positions.get(show.id);
      titles.set(id, {
        id,
        movieId: film ? show.id : undefined,
        title: film ? show.title : show.name,
        tags: film
          ? [...new Set(show.genre_ids.map((tag) => filmGenre[tag] ?? tag))]
          : show.genre_ids,
        overview: show.overview,
        year: film ? show.release_date?.slice(0, 4) : undefined,
        popularity: position === undefined ? 0 : 1 - position / positions.size,
        popularThisWeek: position !== undefined && position < 10,
        poster: show.poster_path ? 'https://image.tmdb.org/t/p/w500' + show.poster_path : null,
      });
    }
  }
  return [...titles.values()];
}

export async function showDetails(id, region, { token }) {
  const path = id.startsWith('movie-') ? '/movie/' + id.slice(6) : '/tv/' + id;
  const result = await tmdb(path + '?append_to_response=watch/providers', token);
  const available = result['watch/providers']?.results?.[region];
  const services = [
    ...(available?.flatrate ?? []),
    ...(available?.free ?? []),
    ...(available?.ads ?? []),
  ];
  return {
    runtime:
      result.runtime ?? result.episode_run_time?.[0] ?? result.last_episode_to_air?.runtime ?? null,
    services: [...new Set(services.map((service) => service.provider_name))],
    link: available?.link,
  };
}

export function rank(catalogue, profiles, round) {
  const byId = new Map(catalogue.map((show) => [show.id, show]));
  const weights = profiles.map((profile, person) => {
    const vector = new Map(profile.likes.map((tag) => [tag, 1]));
    for (const show of catalogue) {
      if (!profile.favourites.some((title) => title.toLowerCase() === show.title.toLowerCase()))
        continue;
      for (const tag of show.tags) vector.set(tag, (vector.get(tag) ?? 0) + 0.5 / show.tags.length);
    }
    const liked = Object.entries(round?.votes[person] ?? {}).filter(([, yes]) => yes);
    for (const [id] of liked) {
      const tags = byId.get(isNaN(Number(id)) ? id : Number(id))?.tags ?? [];
      for (const tag of tags)
        vector.set(tag, (vector.get(tag) ?? 0) + 1 / (liked.length * tags.length));
    }
    const norm = Math.hypot(...vector.values()) || 1;
    return new Map([...vector].map(([tag, value]) => [tag, value / norm]));
  });
  const avoid = new Set(profiles.flatMap((profile) => profile.avoid));
  const dealt = new Set(round?.shows.map((show) => show.id));
  return catalogue
    .filter((show) => !dealt.has(show.id) && !show.tags.some((tag) => avoid.has(tag)))
    .map((show) => {
      const [first, second] = weights.map(
        (vector) =>
          show.tags.reduce((sum, tag) => sum + (vector.get(tag) ?? 0), 0) /
          Math.sqrt(show.tags.length || 1),
      );
      const popularityWeight = round ? 0.15 : 0.4;
      const score =
        0.8 * Math.min(first, second) +
        0.1 * (first + second) +
        popularityWeight * (show.popularity ?? 0);
      return { show, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ show }) => show);
}
