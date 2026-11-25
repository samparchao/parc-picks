// Series averages checked against the linked Rotten Tomatoes pages in November 2026.
const starterRatings = [
  ['severance', 95, 80],
  ['the_bear', 93, 79],
  ['only_murders_in_the_building', 95, 89],
  ['slow_horses', 97, 86],
  ['abbott_elementary', 99, 89],
  ['good_place', 97, 90],
  ['detectorists', 100, 95],
  ['poker_face', 97, 76],
  ['andor', 96, 89],
  ['derry_girls', 99, 95],
  ['blue_planet_ii', 97, 85],
  ['arcane_league_of_legends', 100, 87],
  ['the_great_british_bake_off', 87, null],
  ['reservation_dogs', 99, 91],
  ['life_on_mars_2006', 100, 98],
  ['the_repair_shop', null, null],
  ['the_traitors_uk', 90, 93],
  ['clarksons_farm', 94, 95],
  ['blue_eye_samurai', 97, 93],
  ['hilda', null, 92],
];

export function ratingFor(show) {
  const index = /^starter-(\d+)$/.exec(String(show.id))?.[1];
  const entry = index === undefined ? undefined : starterRatings[Number(index)];
  const [slug, critics = null, audience = null] = entry ?? [];
  return {
    critics,
    audience,
    url: slug
      ? 'https://www.rottentomatoes.com/tv/' + slug
      : 'https://www.rottentomatoes.com/search?search=' + encodeURIComponent(show.title),
  };
}
