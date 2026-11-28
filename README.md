# Parc Picks

Parc Picks helps two people decide what to watch or eat together. Pair your phones with a single-use code, vote on the same set of options, and open a match when you both say yes.

**[Open Parc Picks](https://parc-tv.sam-parchao.workers.dev/)** · **[Report a security issue privately](https://github.com/samparchao/parc-picks/security)**

## Pick something together

<p>
  <img src="docs/screenshots/decision-picker.jpg" width="260" alt="Parc Picks home with illustrated cards for TV and Food">
  <img src="docs/screenshots/takeaway-vote.jpg" width="260" alt="Takeaway voting card with a food photo, distance, official hygiene result, and voting buttons">
</p>

| Mode          | What you get                                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TV series** | Browse recently aired series from TVmaze and look up ratings on Rotten Tomatoes.                                                                                                |
| **Films**     | Browse popular and recent films with poster art and IMDb scores where available from Cinemeta.                                                                                  |
| **Takeout**   | Enter a UK postcode to find nearby businesses. Cards show illustrative photos and published food hygiene results. Check delivery and menus on Deliveroo, Uber Eats or Just Eat. |
| **Eat in**    | Find recipes that suit both people’s food preferences. Matches open a recipe for two with a checkable ingredient list and links to Asda and M&S via Ocado.                      |

TV and food preferences are saved separately. Switch formats from Home to pause a round and return to its votes and matches later. If you finish without a match, you can ask for fresh suggestions based on both people’s votes.

## Install or run locally

To install on a phone, open the live site and follow **Settings → How to install**. **Settings → About Parc Picks** shows the version, build revision when available, creator and project link.

Use Node.js 22.13 or newer. The app has no runtime npm dependencies.

```sh
npm ci
npm start
```

Open [localhost:4173](http://localhost:4173). Use two browser profiles to test a pairing on one computer. For phones on a trusted local network, set `HOST=0.0.0.0` and open the host computer’s LAN address on both phones. Use HTTPS for an installable build.

## How it works

- **Client:** Vanilla JavaScript, CSS and a service worker. The optional name and appearance settings stay in the browser.
- **Server:** The same API runs on Node with SQLite and Cloudflare Workers with D1. Pairing state uses revision-checked writes so simultaneous votes and switches stay consistent.
- **Recommendations:** TV uses content-based genre scoring and catalogue signals. Food uses both people’s cuisine choices, eat-in dietary preferences and, for takeout, distance from the postcode. A postcode stays with its resumable takeout round and the partner view displays the postcode district.

Catalogue and location data come from [TVmaze](https://www.tvmaze.com/api), [Cinemeta](https://v3-cinemeta.strem.io/manifest.json), [Wikimedia](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/reference/page-views.html), [Postcodes.io](https://postcodes.io/) and the [Food Standards Agency](https://ratings.food.gov.uk/open-data). Restaurant hygiene results are inspection data. Delivery, opening hours and stock are confirmed on the provider’s own site. Setting `TMDB_TOKEN` enables regional streaming-service filters through TMDB and JustWatch.

## Development and hosting

Run `npm run check` for formatting, lint and tests. Use `npm run format` to format changes. Keep comments focused on invariants and decisions that are hard to infer from the code. Write features on a branch and release from `main`.

For Node hosting, use a persistent `PARC_DB` path. Behind HTTPS, set `PARC_HTTPS=1` and `PARC_ORIGIN` to the public origin. If a reverse proxy serves multiple clients, apply per-client limits there.

For Cloudflare Workers, apply `schema.sql` to a new D1 database. Copy `worker-release.example.json` to `worker-release.local.json` and fill in your binding IDs. Run `node build-worker.mjs` and upload the worker entry point, its imported modules and the generated `.deploy/assets.mjs` and `.deploy/version.mjs` as flat Worker modules. Set `PARC_BUILD_REVISION` to the commit ID when building from a source archive. Configure `TMDB_TOKEN` through the host’s secret store if you use TMDB. See [Security](SECURITY.md) for reporting and local data guidance.
