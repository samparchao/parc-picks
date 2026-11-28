import { genres, getCatalogue, providerOptions, rank, showDetails } from './catalogue.mjs';
import { ratingFor } from './ratings.mjs';
import { starterFilmById } from './films.mjs';
import {
  cuisines,
  eatInCatalogue,
  isFood,
  nearbyTakeaways,
  normalisePostcode,
  rankFood,
} from './food.mjs';

const presentTitle = (show) => {
  if (!show) return show;
  if (isFood(show.kind)) return show;
  const starter = starterFilmById.get(show.id);
  const year = show.year ?? starter?.year;
  return {
    ...show,
    poster: show.poster ?? starter?.poster,
    year,
    rating: ratingFor({ title: show.title, year }),
  };
};
const writeRoutes = new Set(
  [
    'create',
    'join',
    'disconnect',
    'invite',
    'profile',
    'food-profile',
    'settings',
    'start',
    'vote',
    'choose',
    'fallback',
  ].map((action) => '/api/' + action),
);
export const securityHeaders = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; " +
    "img-src 'self' https://static.tvmaze.com https://image.tmdb.org https://images.metahub.space; connect-src 'self'; " +
    "manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function body(request) {
  const reader = request.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let size = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 12000) fail(413, 'Request is too large.');
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  let result;
  try {
    result = raw ? JSON.parse(raw) : {};
  } catch {
    fail(400, 'Invalid request.');
  }
  if (!result || typeof result !== 'object' || Array.isArray(result))
    fail(400, 'Expected a JSON object.');
  return result;
}

function checkWrite(request, origin) {
  const fetchSite = request.headers.get('sec-fetch-site');
  const declaredOrigin = request.headers.get('origin');
  if ((fetchSite && fetchSite !== 'same-origin') || (declaredOrigin && declaredOrigin !== origin)) {
    fail(403, 'Requests must come from Parc Picks.');
  }
  if (
    request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !==
    'application/json'
  ) {
    fail(415, 'Expected JSON.');
  }
}

function randomHex(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');
}

function matches(round) {
  return (round?.shows ?? []).filter((show) =>
    round.votes.every((votes) => votes[show.id] === true),
  );
}

function finished(round, seat) {
  return round.shows.every((show) => Object.hasOwn(round.votes[seat], show.id));
}

function ids(values, predicate) {
  return Array.isArray(values) ? [...new Set(values.filter(predicate))] : [];
}

export function createHandler({
  store,
  version,
  revision,
  secureCookies,
  publicOrigin,
  catalogueOptions,
  pairingLimit,
  findTakeaways = nearbyTakeaways,
}) {
  const live = Boolean(catalogueOptions.token);
  const build = /^[\da-f]{7,40}$/i.test(revision ?? '') ? revision.slice(0, 12) : undefined;
  const tvProfile = (profile) => (Array.isArray(profile?.likes) ? profile : null);
  const savedRounds = (couple) =>
    couple.pausedRounds ??
    (couple.pausedRound ? { [couple.pausedRound.format ?? 'tv']: couple.pausedRound } : {});
  function view(couple, token) {
    const base = { genres, cuisines, live, version, build };
    if (!couple) return base;
    const seat = couple.members.indexOf(token);
    const round = couple.round;
    return {
      ...base,
      paired: couple.members.length === 2,
      invite:
        seat === 0 && couple.members.length === 1 && couple.expires > Date.now()
          ? couple.code
          : null,
      profile: tvProfile(couple.profiles[seat]),
      partnerReady: Boolean(tvProfile(couple.profiles[1 - seat])),
      foodProfile: couple.profiles[seat]?.food ?? null,
      partnerFoodReady: Boolean(couple.profiles[1 - seat]?.food),
      takeoutArea: (round?.format === 'takeout'
        ? round
        : savedRounds(couple).takeout
      )?.postcode?.split(' ')[0],
      settings: couple.settings,
      lastChoice: presentTitle(couple.lastChoice),
      round: round && {
        id: round.id,
        phase: round.phase,
        format: round.format ?? 'tv',
        shows: round.shows.map(presentTitle),
        votes: round.votes[seat],
        matches: matches(round).map(presentTitle),
        totalDone: finished(round, 0) && finished(round, 1),
        chosen: presentTitle(round.chosen),
      },
    };
  }

  async function roundFor(couple, format, previous, postcode) {
    const food = isFood(format);
    let catalogue;
    try {
      if (format === 'eat-in') catalogue = eatInCatalogue;
      else if (format === 'takeout') catalogue = await findTakeaways(postcode);
      else catalogue = await getCatalogue(couple.settings, { ...catalogueOptions, format });
    } catch {
      fail(
        502,
        food
          ? 'Couldn’t look up nearby takeaways. Try again in a moment.'
          : 'Couldn’t load the catalogue. Try again in a moment.',
      );
    }
    if (catalogue === null) fail(422, 'Enter a recognised UK postcode.');
    if (previous)
      catalogue = [
        ...new Map([...catalogue, ...previous.shows].map((show) => [show.id, show])).values(),
      ];
    const ranked = food
      ? rankFood(
          catalogue,
          couple.profiles.map(({ food }) => food),
          previous,
        )
      : rank(catalogue, couple.profiles, previous);
    const watched = new Set(couple.watched?.flat());
    const recent = new Map(
      (couple.recentShows ?? (couple.round?.shows ?? []).map((show) => show.id)).map(
        (id, index) => [id, index],
      ),
    );
    const previousIds = new Set(previous?.shows.map((show) => show.id));
    const eligible = ranked
      .filter((show) => !watched.has(show.id) && (!food || !previousIds.has(show.id)))
      .sort((a, b) => (recent.get(a.id) ?? -1) - (recent.get(b.id) ?? -1));
    const shows = eligible.slice(0, previous ? 3 : 8);
    const newIds = new Set(shows.map((show) => show.id));
    couple.recentShows = [...[...recent.keys()].filter((id) => !newIds.has(id)), ...newIds].slice(
      -80,
    );
    return {
      id: crypto.randomUUID(),
      phase: previous ? 'fallback' : 'swipe',
      format,
      ...(postcode ? { postcode } : {}),
      shows,
      votes: [{}, {}],
      chosen: null,
    };
  }

  async function api(req, path, token, ip, origin) {
    if (req.method === 'GET') {
      const couple = await store.find(token);
      if (path === '/api/state') return view(couple, token);
      if (!couple || !live) fail(404, 'Unavailable.');
      if (path === '/api/providers')
        return providerOptions(couple.settings.region, catalogueOptions);
      const match = /^\/api\/show\/((?:movie-|starter-film-)?\d+)$/.exec(path);
      if (match) {
        const id = match[1];
        const stored =
          couple.round?.shows.find((show) => String(show.id) === id) ??
          Object.values(savedRounds(couple))
            .flatMap(({ shows }) => shows)
            .find((show) => String(show.id) === id) ??
          (String(couple.lastChoice?.id) === id ? couple.lastChoice : null);
        if (stored) {
          const tmdbId = stored.movieId ? 'movie-' + stored.movieId : id;
          if (!tmdbId.startsWith('starter-film-')) {
            return showDetails(tmdbId, couple.settings.region, catalogueOptions);
          }
        }
      }
      fail(404, 'Unavailable.');
    }
    if (req.method !== 'POST' || !writeRoutes.has(path)) fail(404, 'Unavailable.');
    checkWrite(req, origin);
    if (['/api/create', '/api/join'].includes(path) && !(await pairingLimit(ip, path))) {
      fail(429, 'Too many pairing requests. Try again in a minute.');
    }
    const data = await body(req);

    // A compare-and-swap keeps votes and connection changes consistent across Worker instances.
    for (let attempt = 0; attempt < 5; attempt++) {
      const couple = await store.find(token);
      if (path === '/api/create') {
        if (couple) return view(couple, token);
        const saved = await store.preferences(token);
        const created = {
          id: crypto.randomUUID(),
          members: [token],
          code: randomHex(4).toUpperCase(),
          expires: Date.now() + 30 * 60000,
          profiles: [saved.profile, null],
          watched: [saved.watched, []],
          settings: { region: 'GB', providers: [] },
          round: null,
          lastChoice: null,
        };
        try {
          await store.create(created);
        } catch (error) {
          if (/UNIQUE constraint failed/.test(error.message)) continue;
          throw error;
        }
        return view(created, token);
      }
      if (path === '/api/join') {
        if (couple) fail(409, 'This device is already paired.');
        const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : '';
        const target = /^[0-9A-F]{8}$/.test(code) && (await store.invite(code));
        if (!target) fail(404, 'That code is invalid, expired, or already used.');
        const saved = await store.preferences(token);
        const joined = {
          ...target,
          members: [target.members[0], token],
          code: null,
          profiles: [target.profiles[0], saved.profile],
          watched: [target.watched?.[0] ?? [], saved.watched],
        };
        try {
          if (await store.update(joined)) return view(joined, token);
        } catch (error) {
          if (!/UNIQUE constraint failed/.test(error.message)) throw error;
        }
        continue;
      }
      if (!couple) fail(403, 'Pair your devices first.');
      const seat = couple.members.indexOf(token);
      const round = couple.round;
      if (path === '/api/disconnect') {
        if (data.paired !== (couple.members.length === 2))
          fail(409, 'The pairing changed. Review it and try again.');
        if (await store.disconnect(couple)) return view(null, token);
        continue;
      } else if (path === '/api/invite' && seat === 0 && couple.members.length === 1) {
        couple.code = randomHex(4).toUpperCase();
        couple.expires = Date.now() + 30 * 60000;
      } else if (path === '/api/profile') {
        const valid = (tag) => Number.isInteger(tag) && Object.hasOwn(genres, tag);
        couple.profiles[seat] = {
          ...couple.profiles[seat],
          likes: ids(data.likes, valid),
          avoid: ids(data.avoid, valid),
          favourites: ids(
            data.favourites,
            (title) => typeof title === 'string' && title.trim().length > 0,
          )
            .slice(0, 3)
            .map((title) => title.trim().slice(0, 100)),
        };
      } else if (path === '/api/food-profile') {
        const valid = (value) => typeof value === 'string' && Object.hasOwn(cuisines, value);
        const diet = data.diet ?? 'any';
        if (!['any', 'vegetarian', 'vegan'].includes(diet))
          fail(400, 'Choose a cooking preference.');
        couple.profiles[seat] = {
          ...couple.profiles[seat],
          food: { likes: ids(data.likes, valid), avoid: ids(data.avoid, valid), diet },
        };
      } else if (path === '/api/settings') {
        const region = String(data.region ?? '').toUpperCase();
        if (!/^[A-Z]{2}$/.test(region)) fail(400, 'Enter a two-letter country code.');
        if (
          round &&
          !isFood(round.format) &&
          !round.chosen &&
          !(finished(round, 0) && finished(round, 1))
        ) {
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
        const currentFormat = round?.format ?? 'tv';
        const format = data.format ?? currentFormat;
        const food = isFood(format);
        if (!food && format !== 'tv' && format !== 'movie') fail(400, 'Choose a decision type.');
        if (
          couple.members.length !== 2 ||
          !couple.profiles.every((profile) => (food ? profile?.food : tvProfile(profile)))
        )
          fail(409, 'Both people need to finish the questionnaire first.');

        // A format change must be based on the active round the device saw.
        if (round && data.round !== round.id) {
          if (format === currentFormat || data.round === undefined) return view(couple, token);
          fail(409, 'Your partner changed the round. Pick a format from Home again.');
        }
        const switching = Boolean(round && format !== currentFormat);
        const paused = switching ? savedRounds(couple)[format] : undefined;
        const suppliedPostcode =
          format === 'takeout' && typeof data.postcode === 'string' && data.postcode.trim();
        const postcode =
          format === 'takeout'
            ? suppliedPostcode
              ? normalisePostcode(suppliedPostcode)
              : (paused?.postcode ?? round?.postcode)
            : undefined;
        if (format === 'takeout' && !postcode) fail(422, 'Enter a valid UK postcode.');
        const relocating = suppliedPostcode && postcode !== (paused ?? round)?.postcode;
        if (
          round &&
          !switching &&
          !relocating &&
          !round.chosen &&
          !(finished(round, 0) && finished(round, 1))
        )
          return view(couple, token);

        // Give a resumed deck a fresh ID so delayed requests cannot change its new activation.
        couple.round =
          paused && !relocating
            ? { ...paused, id: crypto.randomUUID() }
            : await roundFor(couple, format, undefined, postcode);
        if (!couple.round.shows.length)
          fail(
            422,
            format === 'takeout'
              ? 'No nearby takeaways fit both cuisine preferences. Try another postcode or update your food tastes.'
              : food
                ? 'No recipes fit both food preferences. Update your food tastes to try again.'
                : 'No unwatched titles fit your preferences. Try changing your genres or services.',
          );
        if (switching) {
          couple.pausedRounds = { ...savedRounds(couple) };
          delete couple.pausedRounds[format];
          if (!round.chosen)
            couple.pausedRounds[currentFormat] = { ...round, format: currentFormat };
          delete couple.pausedRound;
        }
      } else if (path === '/api/vote' || path === '/api/choose') {
        if (!round || round.id !== data.round || round.chosen)
          fail(409, 'This round has moved on.');
        const show = round.shows.find((item) => item.id === data.show);
        if (!show) fail(400, 'That show is outside this round.');
        if (path === '/api/vote') {
          if (isFood(round.format) && data.watched === true) fail(400, 'Choose Would eat or Pass.');
          if (typeof data.yes !== 'boolean' && data.watched !== true) {
            fail(400, 'Choose Would watch, Pass or Have watched.');
          }
          if (Object.hasOwn(round.votes[seat], show.id))
            fail(409, 'You already voted on this show.');
          if (data.watched === true) {
            couple.watched ??= [[], []];
            if (!couple.watched[seat].includes(show.id)) couple.watched[seat].push(show.id);
          }
          round.votes[seat][show.id] = data.watched !== true && data.yes;
        } else {
          if (!matches(round).some((item) => item.id === show.id))
            fail(409, 'Two yeses are needed.');
          round.chosen = show;
          couple.lastChoice =
            round.format === 'takeout'
              ? { ...show, district: round.postcode?.split(' ')[0] }
              : show;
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
        couple.round = await roundFor(couple, round.format ?? 'tv', round, round.postcode);
        if (isFood(round.format) && !couple.round.shows.length)
          fail(422, 'There are no more options that fit both food preferences.');
      } else {
        fail(404, 'Unavailable.');
      }
      try {
        if (await store.update(couple)) return view(couple, token);
      } catch (error) {
        if (path !== '/api/invite' || !/UNIQUE constraint failed/.test(error.message)) throw error;
      }
    }
    fail(409, 'The pairing changed. Try again.');
  }

  return async (request, ip) => {
    const headers = { ...securityHeaders, 'Cache-Control': 'no-store' };
    const existing = /(?:^|; *)parc=([\da-f]{64})(?:;|$)/.exec(
      request.headers.get('cookie') ?? '',
    )?.[1];
    const token = existing ?? randomHex(32);
    if (!existing) {
      headers['Set-Cookie'] =
        'parc=' +
        token +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' +
        (secureCookies ? '; Secure' : '');
    }
    try {
      const url = new URL(request.url);
      const result = await api(request, url.pathname, token, ip, publicOrigin ?? url.origin);
      return Response.json(result, { headers });
    } catch (error) {
      if (!error.status) {
        // Upstream and database exceptions can contain request data or credentials.
        console.error(JSON.stringify({ event: 'api_error', type: error.name }));
      }
      return Response.json(
        { error: error.status ? error.message : 'Something went wrong. Try again.' },
        { status: error.status ?? 500, headers },
      );
    }
  };
}
