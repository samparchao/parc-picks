export const cuisines = {
  british: 'British',
  italian: 'Italian',
  indian: 'Indian',
  chinese: 'Chinese',
  japanese: 'Japanese',
  thai: 'Thai',
  mexican: 'Mexican',
  mediterranean: 'Mediterranean',
  american: 'American',
};

export const isFood = (format) => format === 'eat-in' || format === 'takeout';
export function normalisePostcode(value) {
  const compact = typeof value === 'string' ? value.trim().toUpperCase().replace(/\s+/g, '') : '';
  return /^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(compact)
    ? compact.slice(0, -3) + ' ' + compact.slice(-3)
    : null;
}

const recipes = [
  [
    'tomato-pasta',
    'Tomato and basil pasta',
    'italian',
    25,
    'vegan',
    'Pasta tossed with a quick garlic, tomato and basil sauce.',
    [
      ['200 g', 'dried pasta'],
      ['400 g', 'chopped tomatoes'],
      ['2 cloves', 'garlic'],
      ['1 tbsp', 'olive oil'],
      ['1 handful', 'fresh basil'],
    ],
    [
      'Cook the pasta in salted water according to the packet. Reserve a mug of cooking water before draining.',
      'Slice the garlic and soften it in olive oil for one minute. Add the tomatoes and simmer for 12 minutes.',
      'Toss with the pasta, a splash of cooking water and torn basil. Season to taste.',
    ],
  ],
  [
    'chickpea-curry',
    'Chickpea and spinach curry',
    'indian',
    30,
    'vegan',
    'A gently spiced tomato curry with chickpeas, spinach and rice.',
    [
      ['400 g tin', 'chickpeas'],
      ['400 g tin', 'chopped tomatoes'],
      ['100 g', 'baby spinach'],
      ['150 g', 'basmati rice'],
      ['1', 'onion'],
      ['1 tbsp', 'garam masala'],
      ['1 tbsp', 'vegetable oil'],
    ],
    [
      'Cook the rice according to the packet. Dice the onion and fry it in the oil until soft.',
      'Stir in the garam masala for 30 seconds. Add tomatoes and drained chickpeas and simmer for 15 minutes.',
      'Fold in the spinach until wilted and serve over the rice.',
    ],
  ],
  [
    'black-bean-tacos',
    'Black bean and lime tacos',
    'mexican',
    20,
    'vegan',
    'Smoky black beans, crunchy cabbage and smashed avocado.',
    [
      ['6', 'small flour tortillas'],
      ['400 g tin', 'black beans'],
      ['1', 'avocado'],
      ['¼', 'red cabbage'],
      ['1', 'lime'],
      ['1 tsp', 'smoked paprika'],
      ['1 tbsp', 'vegetable oil'],
    ],
    [
      'Shred the cabbage and toss it with half the lime juice. Mash the avocado with the rest.',
      'Drain the beans and fry them in oil with paprika for 5 minutes, adding a splash of water as needed.',
      'Warm the tortillas according to the packet and fill them with beans, cabbage and avocado.',
    ],
  ],
  [
    'mushroom-noodles',
    'Soy and mushroom noodles',
    'chinese',
    20,
    'vegan',
    'A fast noodle stir-fry with browned mushrooms and spring onions.',
    [
      ['200 g', 'egg-free wheat noodles'],
      ['250 g', 'chestnut mushrooms'],
      ['3', 'spring onions'],
      ['2 tbsp', 'light soy sauce'],
      ['1 tsp', 'sesame oil'],
      ['1 tbsp', 'vegetable oil'],
    ],
    [
      'Cook the noodles as directed and drain them. Slice the mushrooms and spring onions.',
      'Heat vegetable oil in a wok and fry the mushrooms until browned, about 6 minutes.',
      'Add the noodles, soy sauce, sesame oil and spring onions. Toss over a high heat until steaming.',
    ],
  ],
  [
    'miso-aubergine',
    'Miso aubergine rice bowls',
    'japanese',
    35,
    'vegan',
    'Roasted miso-glazed aubergine with rice and cucumber.',
    [
      ['1 large', 'aubergine'],
      ['150 g', 'rice'],
      ['2 tbsp', 'white miso paste'],
      ['1 tbsp', 'maple syrup'],
      ['1 tbsp', 'vegetable oil'],
      ['½', 'cucumber'],
    ],
    [
      'Heat the oven to 220°C (200°C fan). Cube the aubergine, coat with oil and roast for 20 minutes.',
      'Stir the miso with maple syrup and a splash of water. Toss with the aubergine and roast for 5 more minutes.',
      'Cook the rice as directed and serve with the aubergine and sliced cucumber.',
    ],
  ],
  [
    'thai-coconut',
    'Thai coconut vegetable curry',
    'thai',
    30,
    'vegan',
    'Coconut curry with peppers, green beans and jasmine rice.',
    [
      ['400 ml tin', 'coconut milk'],
      ['2 tbsp', 'vegan Thai red curry paste'],
      ['1', 'red pepper'],
      ['150 g', 'green beans'],
      ['150 g', 'jasmine rice'],
      ['1', 'lime'],
    ],
    [
      'Cook the rice as directed. Slice the pepper and trim the beans.',
      'Bring the coconut milk and curry paste to a gentle simmer. Add the vegetables and cook for 10–12 minutes until tender.',
      'Finish with lime juice and serve with the rice.',
    ],
  ],
  [
    'three-bean-chilli',
    'Three-bean chilli',
    'american',
    35,
    'vegan',
    'A hearty smoky chilli with a jacket potato.',
    [
      ['2', 'baking potatoes'],
      ['400 g tin', 'mixed beans'],
      ['400 g tin', 'chopped tomatoes'],
      ['1', 'onion'],
      ['1 tsp', 'smoked paprika'],
      ['1 tsp', 'ground cumin'],
      ['1 tbsp', 'vegetable oil'],
    ],
    [
      'Prick the potatoes and microwave until soft, turning halfway. Follow your microwave guidance for timing.',
      'Fry diced onion in oil until soft. Add paprika and cumin for 30 seconds.',
      'Add drained beans and tomatoes and simmer for 20 minutes. Split the potatoes and spoon the chilli over them.',
    ],
  ],
  [
    'lemon-orzo',
    'Lemon and feta orzo',
    'mediterranean',
    25,
    'vegetarian',
    'A warm orzo bowl with roasted courgette, lemon and feta-style cheese.',
    [
      ['180 g', 'orzo'],
      ['1', 'courgette'],
      ['100 g', 'vegetarian feta-style cheese'],
      ['1', 'lemon'],
      ['2 tbsp', 'olive oil'],
    ],
    [
      'Heat the oven to 220°C (200°C fan). Chop the courgette, toss with oil and roast for 18 minutes.',
      'Cook the orzo according to its packet and drain. Toss with the roasted courgette and lemon zest and juice.',
      'Crumble the cheese over the orzo and season to taste.',
    ],
  ],
  [
    'sausage-mash',
    'Sausage, mash and onion gravy',
    'british',
    40,
    'omnivore',
    'Sausages with buttery mash and a simple onion gravy.',
    [
      ['4', 'pork sausages'],
      ['500 g', 'floury potatoes'],
      ['1', 'onion'],
      ['250 ml', 'beef stock'],
      ['1 tbsp', 'plain flour'],
      ['25 g', 'butter'],
      ['50 ml', 'milk'],
    ],
    [
      'Cook the sausages according to the packet until cooked through. Peel and boil the potatoes until tender.',
      'Soften sliced onion in half the butter. Stir in flour, gradually stir in stock and simmer until thick.',
      'Drain the potatoes and mash with milk and remaining butter. Serve with sausages and gravy.',
    ],
  ],
  [
    'gnocchi-tray',
    'Cherry tomato gnocchi traybake',
    'italian',
    30,
    'vegetarian',
    'Crisp gnocchi, burst tomatoes and melted mozzarella.',
    [
      ['400 g', 'potato gnocchi'],
      ['250 g', 'cherry tomatoes'],
      ['125 g', 'vegetarian mozzarella'],
      ['2 tbsp', 'olive oil'],
      ['1 tsp', 'dried oregano'],
    ],
    [
      'Heat the oven to 220°C (200°C fan). Toss gnocchi and tomatoes with oil and oregano in a roasting tin.',
      'Roast for 20 minutes, stirring once. Tear the mozzarella over the tray.',
      'Return to the oven for 5 minutes until the cheese melts.',
    ],
  ],
  [
    'dal',
    'Red lentil dal',
    'indian',
    35,
    'vegan',
    'Soft red lentils with ginger, turmeric and cumin.',
    [
      ['180 g', 'red lentils'],
      ['1', 'onion'],
      ['2 cloves', 'garlic'],
      ['1 thumb', 'ginger'],
      ['1 tsp', 'ground turmeric'],
      ['1 tsp', 'ground cumin'],
      ['1 tbsp', 'vegetable oil'],
      ['2', 'vegan flatbreads'],
    ],
    [
      'Rinse the lentils. Dice onion and fry in oil until soft.',
      'Add minced garlic and ginger, turmeric and cumin. Stir for 30 seconds, then add lentils and 600 ml water.',
      'Simmer for about 25 minutes, stirring and adding water as needed. Serve with warmed flatbreads.',
    ],
  ],
  [
    'sweetcorn-quesadillas',
    'Sweetcorn and cheddar quesadillas',
    'mexican',
    20,
    'vegetarian',
    'Golden tortillas with sweetcorn and melted cheddar.',
    [
      ['4', 'flour tortillas'],
      ['150 g', 'vegetarian cheddar'],
      ['150 g', 'sweetcorn'],
      ['2', 'spring onions'],
      ['4 tbsp', 'tomato salsa'],
    ],
    [
      'Grate the cheese, drain sweetcorn and slice the spring onions.',
      'Put the cheese, corn and onions between pairs of tortillas. Toast each in a dry pan for 2–3 minutes per side.',
      'Slice into wedges and serve with salsa.',
    ],
  ],
].map(([slug, title, cuisine, minutes, diet, summary, ingredients, steps]) => ({
  id: 'recipe-' + slug,
  title,
  cuisine,
  minutes,
  diet,
  summary,
  ingredients,
  steps,
  kind: 'eat-in',
}));

const cuisineKeywords = {
  british: /fish (and|&) chips|chippy|chip shop/i,
  italian: /pizza|pizzeria|italian/i,
  indian: /indian|tandoori|biryani/i,
  chinese: /chinese|cantonese|szechuan/i,
  japanese: /japanese|sushi|ramen|katsu/i,
  thai: /thai/i,
  mexican: /mexican|tacos?|burritos?/i,
  mediterranean: /greek|kebab|turkish|lebanese|mediterranean/i,
  american: /burger|fried chicken|american/i,
};

const metreDistance = (latitude, longitude, lat, lon) => {
  const radians = Math.PI / 180;
  const north = (lat - latitude) * radians;
  const east = (lon - longitude) * radians;
  const chord =
    Math.sin(north / 2) ** 2 +
    Math.cos(latitude * radians) * Math.cos(lat * radians) * Math.sin(east / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, chord)));
};

export async function nearbyTakeaways(postcode, fetcher = fetch) {
  const location = await fetcher(
    'https://api.postcodes.io/postcodes/' + encodeURIComponent(postcode),
    { signal: AbortSignal.timeout(5000) },
  );
  if (location.status === 404) return null;
  if (!location.ok) throw new Error('Postcode lookup failed');
  const { latitude, longitude } = (await location.json()).result ?? {};
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const search = new URL('https://api.ratings.food.gov.uk/Establishments');
  search.search = new URLSearchParams({
    latitude,
    longitude,
    maxDistanceLimit: 3,
    businessTypeId: 7844,
    sortOptionKey: 'distance',
    pageNumber: 1,
    pageSize: 50,
  });
  const response = await fetcher(search, {
    signal: AbortSignal.timeout(6000),
    headers: { 'x-api-version': '2', Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Nearby food lookup failed');
  const { establishments } = await response.json();
  const checkedOn = new Date().toISOString().slice(0, 10);
  return (establishments ?? []).flatMap((item) => {
    const title =
      typeof item.BusinessName === 'string' ? item.BusinessName.trim().slice(0, 120) : '';
    const lat = Number(item.geocode?.latitude);
    const lon = Number(item.geocode?.longitude);
    if (
      !title ||
      !Number.isSafeInteger(item.FHRSID) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      !item.geocode?.latitude ||
      !item.geocode?.longitude
    )
      return [];
    const distance = metreDistance(latitude, longitude, lat, lon) / 1609.344;
    if (distance > 3) return [];
    const cuisine = Object.entries(cuisineKeywords).find(([, pattern]) => pattern.test(title))?.[0];
    const area = [item.AddressLine3, item.AddressLine4, item.PostCode]
      .filter((value) => typeof value === 'string' && value.trim())
      .join(', ')
      .slice(0, 140);
    const publishedResult =
      item.SchemeType === 'FHRS' && /^[0-5]$/.test(item.RatingValue)
        ? item.RatingValue + '/5'
        : item.SchemeType === 'FHIS' &&
            ['Pass', 'Pass and Eat Safe', 'Improvement Required'].includes(item.RatingValue)
          ? item.RatingValue
          : null;
    return [
      {
        id: 'takeout-' + item.FHRSID,
        title,
        cuisine,
        area,
        distance,
        kind: 'takeout',
        ...(publishedResult ? { hygiene: { result: publishedResult, checkedOn } } : {}),
      },
    ];
  });
}

export function rankFood(catalogue, profiles, previous) {
  return catalogue
    .filter((item) =>
      profiles.every(
        ({ avoid, diet }) =>
          (!avoid.length || (item.cuisine && !avoid.includes(item.cuisine))) &&
          (item.kind !== 'eat-in' ||
            diet === 'any' ||
            item.diet === 'vegan' ||
            (diet === 'vegetarian' && item.diet === 'vegetarian')),
      ),
    )
    .map((item) => {
      const scores = profiles.map(
        ({ likes }, seat) =>
          Number(likes.includes(item.cuisine)) * 3 +
          Number(
            Boolean(
              previous?.shows.some(
                (show) =>
                  Boolean(item.cuisine) &&
                  show.cuisine === item.cuisine &&
                  previous.votes[seat][show.id] === true,
              ),
            ),
          ),
      );
      return { item, score: Math.min(...scores) * 2 + scores[0] + scores[1] };
    })
    .sort((a, b) => b.score - a.score || (a.item.distance ?? 0) - (b.item.distance ?? 0))
    .map(({ item }) => item);
}

export const eatInCatalogue = recipes;
