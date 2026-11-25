# Parc TV

An installable web app for two people to pick a TV series together in about five minutes. Pair with a single-use code, fill in a short questionnaire, and swipe through the same eight shows. Mutual yes votes appear on both phones. If both finish with zero matches, open up to three fresh suggestions ranked using both profiles and tonight’s positive swipes.

## Run locally

Use Node.js 22.13 or newer. There are no dependencies to install.

```sh
npm start
npm test
```

Open http://localhost:4173. To try two devices on the same Wi-Fi, open the host computer’s LAN address on each phone. For a same-computer test, use separate browser profiles. Use HTTPS to install the app on phones. Both devices need to reach the same server for pairing and voting. The app remembers a device through its browser cookie.

The bundled starter catalogue works without API credentials. To enable live posters and regional streaming data, copy `.env.example` to `.env`, set `TMDB_TOKEN` to a TMDB API Read Access Token and restart the server. Under **Services**, set a two-letter country code and select your services. Availability comes from JustWatch via TMDB. The catalogue currently considers English-language series from four discovery pages.

## Recommendations

Genre indicators and questionnaire weights form a content-based matrix scorer. Cosine-normalised scores are ranked by the lower partner score, with the sum breaking ties. Avoided genres are filtered out. Favourite titles contribute when they occur in the candidate catalogue. The fallback reranks fresh titles after blending in the genres of shows each person liked that evening.

## Hosting and branches

Run a single Node process with a persistent SQLite volume. Set `PARC_DB` to a durable file path and `PARC_HTTPS=1` behind HTTPS. Back up the SQLite file using an online SQLite backup or after stopping the process.

Use `develop` for work in progress. Open a pull request from `develop` into `main` when a release is ready.
