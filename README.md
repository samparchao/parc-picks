# Parc TV

An installable web app for two people to pick a TV series or film together in about five minutes. Pair with a single-use code, fill in a short questionnaire, and choose **TV series** or **Films** when starting a round. Mutual yes votes appear on both phones. If both finish with zero matches, open up to three fresh suggestions in the same format, ranked using both profiles and tonight’s positive swipes.

## Run locally

Use Node.js 22.13 or newer. The app has no runtime npm dependencies.

```sh
npm start
```

Open http://localhost:4173. To try two devices on the same Wi-Fi, open the host computer’s LAN address on each phone. For a same-computer test, use separate browser profiles. Use HTTPS to install the app on phones. Both devices need to reach the same server for pairing and voting. The app remembers a device through its browser cookie.

The first visit asks for an optional name and shows installation instructions. The name and onboarding progress are stored in that browser. The guide remains available under **Settings → How to install**.

The default catalogue combines the past week of English-language broadcast and streaming schedules from [TVmaze](https://www.tvmaze.com/api) with a small starter list. It uses the country selected under **Settings → Streaming settings** and includes global streaming releases. TVmaze schedule data is attributed in the app and [licensed under CC BY-SA](https://www.tvmaze.com/api#licensing). The starter list is also available if the schedule feed is temporarily unavailable.

The default film catalogue combines [Cinemeta’s popular and current-year films](https://v3-cinemeta.strem.io/manifest.json), with poster art from its image CDN. The server refreshes the catalogue hourly and uses a 24-film starter list if the feed is unavailable. Set `TMDB_TOKEN` to a TMDB API Read Access Token for regional subscription-provider filtering. TMDB mode uses four regional discovery pages of English-language titles per format and gets availability from JustWatch via TMDB.

Cinemeta film cards show the live feed’s IMDb score when supplied. Film and series cards link to a Rotten Tomatoes lookup. Displaying live Rotten Tomatoes scores requires an authorised data feed.

## Recommendations

Genre indicators and questionnaire weights form a content-based matrix scorer. The lower partner score has the most weight in the taste component. TVmaze mode boosts recently aired shows, especially premieres. TMDB mode uses the weekly trending chart for the chosen format within the regional discovery catalogue. The TV starter list uses recent English Wikipedia page views when the schedule feed is unavailable. New rounds favour titles the couple hasn't been dealt recently.

Avoided genres and titles either partner has marked **Have watched** are filtered out. Favourite titles contribute when they occur in the candidate catalogue. The fallback reranks fresh titles after blending in the genres of shows each person liked that evening.

## Hosting and branches

Production runs at [parc-tv.sam-parchao.workers.dev](https://parc-tv.sam-parchao.workers.dev) on the `parc-tv` Cloudflare Worker with the `parc-tv-production` D1 database. Apply `schema.sql` to a new database before its first deploy. Run `node build-worker.mjs` and upload `worker-entry.mjs`, `worker.mjs`, `api.mjs`, `store.mjs`, `catalogue.mjs`, `films.mjs`, `ratings.mjs`, `tvmaze.mjs`, and the generated `.deploy/assets.mjs` and `.deploy/version.mjs` as Worker modules, using `worker-release.json` as upload metadata. Set `TMDB_TOKEN` as a Worker secret to enable subscription-provider filtering.

The Node server is also supported with a persistent SQLite volume. Set `PARC_DB` to a durable file path. Behind HTTPS, set `PARC_HTTPS=1` for secure cookies and `PARC_ORIGIN` to the exact public origin. The local server limits pairing attempts by the direct connection IP. If a reverse proxy serves many clients, apply per-client limits there as well. Back up the SQLite file using an online SQLite backup or after stopping the process.

Use `develop` for work in progress. Get explicit approval for each push to `main` or production deployment.

Run `npm ci` to install the pinned development tools, then `npm run check` for formatting, linting, and tests. Use `npm run format` to apply the repository's formatting.
