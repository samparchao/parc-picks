const knownShows = [
  44933, 54198, 48830, 45039, 55350, 2790, 3451, 54128, 52341, 33320, 25504, 55138, 2950, 44909,
  850, 25960, 58174, 55352, 51112, 25910,
];
const starterIds = new Map(knownShows.map((id, index) => [id, 'starter-' + index]));
const ignoredTypes = new Set([
  'News',
  'Sports',
  'Talk Show',
  'Variety',
  'Game Show',
  'Awards Show',
  'Sign Language',
]);
const genres = new Map(
  Object.entries({
    Comedy: 35,
    Drama: 18,
    Mystery: 9648,
    Thriller: 9648,
    Crime: 80,
    'Science-Fiction': 10765,
    Fantasy: 10765,
    Supernatural: 10765,
    Action: 10759,
    Adventure: 10759,
    Documentary: 99,
    Animation: 16,
    Reality: 10764,
  }),
);
const entities = {
  '&amp;': '&',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
};
const day = 86400000;

function summary(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|quot|apos|#39|lt|gt|nbsp);/g, (entity) => entities[entity])
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

export function scheduledShows(episodes, today) {
  const shows = new Map();
  for (const episode of episodes) {
    const show = episode.show ?? episode._embedded?.show;
    if (
      !Number.isSafeInteger(show?.id) ||
      show.language !== 'English' ||
      ignoredTypes.has(show.type) ||
      !show.premiered ||
      show.premiered > today
    )
      continue;
    const overview = summary(show.summary);
    if (!overview || typeof show.name !== 'string') continue;
    const tags = [
      ...new Set(
        [...(show.genres ?? []), show.type].map((genre) => genres.get(genre)).filter(Boolean),
      ),
    ];
    if (!tags.length) continue;
    const id = starterIds.get(show.id) ?? 'maze-' + show.id;
    const age = Math.max(0, (Date.parse(today) - Date.parse(episode.airdate)) / day);
    const air = Number.isFinite(age) ? age : 7;
    const priority = Math.max(0.1, 0.75 - 0.08 * air) + (episode.number === 1 ? 0.2 : 0);
    if ((shows.get(id)?.popularity ?? 0) >= priority) continue;
    const poster = /^https:\/\/static\.tvmaze\.com\//.test(show.image?.medium)
      ? show.image.medium
      : null;
    shows.set(id, {
      id,
      title: show.name,
      tags,
      overview,
      poster,
      runtime: show.averageRuntime ?? show.runtime ?? episode.runtime,
      recentlyAired: true,
      popularity: priority,
      sourceUrl: 'https://www.tvmaze.com/shows/' + show.id,
    });
  }
  return [...shows.values()];
}

const local = new Map();
export async function getScheduledCatalogue(region, { edgeCache, edgeOrigin } = {}) {
  const cached = local.get(region);
  if (cached?.expires > Date.now()) return cached.shows;
  const key =
    edgeCache &&
    new Request(new URL('/catalogue-cache/v1/' + encodeURIComponent(region), edgeOrigin));
  if (edgeCache) {
    const response = await edgeCache.match(key).catch(() => undefined);
    if (response) return response.json();
  }
  const dates = Array.from({ length: 7 }, (_, index) =>
    new Date(Date.now() - index * day).toISOString().slice(0, 10),
  );
  const urls = dates.flatMap((date) => [
    '/schedule?' + new URLSearchParams({ date, country: region }),
    '/schedule/web?' + new URLSearchParams({ date, country: region }),
    '/schedule/web?' + new URLSearchParams({ date, country: '' }),
  ]);
  const signal = AbortSignal.timeout(5500);
  const episodes = [];
  for (let offset = 0; offset < urls.length && !signal.aborted; offset += 4) {
    const pages = await Promise.allSettled(
      urls.slice(offset, offset + 4).map(async (path) => {
        const response = await fetch('https://api.tvmaze.com' + path, { signal });
        if (!response.ok) throw Error('TVmaze returned ' + response.status);
        return response.json();
      }),
    );
    for (const page of pages)
      if (page.status === 'fulfilled' && Array.isArray(page.value)) {
        episodes.push(...page.value);
      }
  }
  const shows = scheduledShows(episodes, dates[0]);
  if (!shows.length && cached) return cached.shows;
  if (local.size >= 100) local.delete(local.keys().next().value);
  local.set(region, { shows, expires: Date.now() + (shows.length ? 3600000 : 5 * 60000) });
  if (edgeCache && shows.length) {
    await edgeCache
      .put(key, Response.json(shows, { headers: { 'Cache-Control': 'public, max-age=3600' } }))
      .catch(() => {});
  }
  return shows;
}
