// Score snapshots checked against the linked Rotten Tomatoes pages in November 2026.
const seriesRatings = [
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

const filmRatings = [
  ['Knives Out', '2019', 'knives_out', 97, 92],
  ['The Grand Budapest Hotel', '2014', 'the_grand_budapest_hotel', 92, 87],
  ['The Martian', '2015', 'the_martian', 91, 91],
  ['Arrival', '2016', 'arrival_2016', 94, 83],
  ['Paddington 2', '2017', 'paddington_2', 99, 89],
  ['Spider-Man: Into the Spider-Verse', '2018', 'spider_man_into_the_spider_verse', 97, 93],
  ['The Princess Bride', '1987', 'princess_bride', 93, 94],
  ['The Prestige', '2006', 'prestige', 77, 92],
  ['Ocean’s Eleven', '2001', 'oceans_eleven', 83, 80],
  ['Hot Fuzz', '2007', 'hot_fuzz', 91, 89],
  ['The Truman Show', '1998', 'truman_show', 94, 89],
  ['Before Sunrise', '1995', 'before_sunrise', 100, 93],
  ['When Harry Met Sally…', '1989', 'when_harry_met_sally', 90, 89],
  ['About Time', '2013', 'about_time', 71, 82],
  ['Get Out', '2017', 'get_out', 98, 86],
  ['A Quiet Place', '2018', 'a_quiet_place_2018', 96, 83],
  ['The Shawshank Redemption', '1994', 'shawshank_redemption', 89, 98],
  ['Little Women', '2019', 'little_women_2019', 95, 92],
  ['The Social Network', '2010', 'the-social-network', 96, 87],
  ['Jurassic Park', '1993', 'jurassic_park', 91, 91],
  ['WALL·E', '2008', 'wall_e', 95, 90],
  ['The Incredibles', '2004', 'the_incredibles', 97, 75],
  ['Free Solo', '2018', 'free_solo', 97, 93],
  ['My Octopus Teacher', '2020', 'my_octopus_teacher', 93, 91],
];

const normaliseTitle = (title) =>
  title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
const filmByTitle = new Map(filmRatings.map((entry) => [normaliseTitle(entry[0]), entry]));

export function ratingFor(show) {
  const id = String(show.id);
  const index = /^starter-(\d+)$/.exec(id)?.[1];
  let entry = index === undefined ? undefined : seriesRatings[Number(index)];
  let kind = 'tv';
  if (/^(?:starter-film|movie)-\d+$/.test(id)) {
    kind = 'm';
    const film = filmByTitle.get(normaliseTitle(show.title));
    if (film && (id.startsWith('starter-film-') || show.year === film[1])) entry = film.slice(2);
  }
  const [slug, critics = null, audience = null] = entry ?? [];
  return {
    critics,
    audience,
    url: slug
      ? 'https://www.rottentomatoes.com/' + kind + '/' + slug
      : 'https://www.rottentomatoes.com/search?search=' + encodeURIComponent(show.title),
  };
}
