# Parc TV

An installable web app for two people to pick a TV series together in about five minutes. Pair with a single-use code, fill in a short questionnaire, and swipe through the same eight shows. Mutual yes votes appear on both phones. If both finish with zero matches, open up to three fresh suggestions ranked using both profiles and tonight’s positive swipes.

## Run locally

Use Node.js 22.13 or newer. The app has no runtime npm dependencies.

```sh
npm start
```

Open http://localhost:4173. To try two devices on the same Wi-Fi, open the host computer’s LAN address on each phone. For a same-computer test, use separate browser profiles. Use HTTPS to install the app on phones. Both devices need to reach the same server for pairing and voting. The app remembers a device through its browser cookie.

The first visit asks for an optional name and shows installation instructions. The name and onboarding progress are stored in that browser. The guide remains available under **Settings → How to install**.

The bundled starter catalogue works without API credentials. To enable live posters and regional streaming data, copy `.env.example` to `.env`, set `TMDB_TOKEN` to a TMDB API Read Access Token and restart the server. Under **Services**, set a two-letter country code and select your services. Availability comes from JustWatch via TMDB. The catalogue currently considers English-language series from four discovery pages.

Starter ratings are a dated snapshot of publicly displayed Rotten Tomatoes series averages, with links to the original pages. Missing averages stay blank. Live-catalogue cards link to Rotten Tomatoes for lookup. A live ratings feed requires data access from Rotten Tomatoes.

## Recommendations

Genre indicators and questionnaire weights form a content-based matrix scorer. The lower partner score has the most weight in the taste component. Weekly popularity gets a larger boost in the opening deck and a smaller one in the fallback. TMDB mode uses TMDB's weekly trending TV chart within the regional discovery catalogue. Starter mode uses recent English Wikipedia page views to order its 20 titles. Both modes can recommend shows when popularity data is temporarily unavailable.

Avoided genres and titles either partner has marked **Have watched** are filtered out. Favourite titles contribute when they occur in the candidate catalogue. The fallback reranks fresh titles after blending in the genres of shows each person liked that evening.

## Hosting and branches

Production runs at [parc-tv.sam-parchao.workers.dev](https://parc-tv.sam-parchao.workers.dev) on the `parc-tv` Cloudflare Worker with the `parc-tv-production` D1 database. Apply `schema.sql` to a new database before its first deploy. Run `node build-worker.mjs` and upload `worker-entry.mjs`, `worker.mjs`, `api.mjs`, `store.mjs`, `catalogue.mjs`, `ratings.mjs`, and the generated `.deploy/assets.mjs` and `.deploy/version.mjs` as Worker modules, using `worker-release.json` as upload metadata. Set `TMDB_TOKEN` as a Worker secret to enable live catalogue and provider filtering.

The Node server is also supported with a persistent SQLite volume. Set `PARC_DB` to a durable file path. Behind HTTPS, set `PARC_HTTPS=1` for secure cookies and `PARC_ORIGIN` to the exact public origin. The local server limits pairing attempts by the direct connection IP. If a reverse proxy serves many clients, apply per-client limits there as well. Back up the SQLite file using an online SQLite backup or after stopping the process.

Use `develop` for work in progress. Open a pull request from `develop` into `main` when a release is ready.

Run `npm ci` to install the pinned development tools, then `npm run check` for formatting, linting, and tests. Use `npm run format` to apply the repository's formatting.
