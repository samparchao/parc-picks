import { installGuide, nameField } from './onboarding.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const status = document.querySelector('#status');
const matchAnnouncement = document.querySelector('#match-announcement');
const footer = document.querySelector('#footer');
let state,
  screen = '',
  busy = false,
  visible = '',
  pendingRead = false;
let providerList = [];
const detailCache = new Map();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const themes = { system: 'System default', dark: 'Dark', light: 'Light' };
const device = { theme: 'system', swipe: true, name: '', onboarding: 'welcome' };
try {
  const saved = JSON.parse(localStorage.getItem('parc-tv-settings'));
  if (Object.hasOwn(themes, saved?.theme)) device.theme = saved.theme;
  if (typeof saved?.swipe === 'boolean') device.swipe = saved.swipe;
  if (typeof saved?.name === 'string') device.name = saved.name.trim().slice(0, 40);
  if (saved?.onboarding === 'install' || saved?.onboarding === 'done')
    device.onboarding = saved.onboarding;
} catch {
  /* Use defaults if browser storage is unavailable. */
}
document.documentElement.dataset.theme = device.theme;

function saveDevice() {
  try {
    localStorage.setItem('parc-tv-settings', JSON.stringify(device));
  } catch {
    status.textContent = 'This browser couldn’t save your device settings.';
  }
}

function focusHeading() {
  const heading = app.querySelector('h1');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
}

function onboarding(action, name) {
  if (typeof name === 'string') device.name = name.trim().slice(0, 40);
  device.onboarding = action === 'welcome' ? 'install' : 'done';
  saveDevice();
  render();
  focusHeading();
}
// Starter catalogue artwork supplied by TVmaze.
const starterPosters = {
  Severance: '548/1371406',
  'The Bear': '629/1574642',
  'Only Murders in the Building': '652/1630933',
  'Slow Horses': '641/1604425',
  'Abbott Elementary': '644/1611887',
  'The Good Place': '395/989291',
  Detectorists: '18/45415',
  'Poker Face': '567/1419482',
  Andor: '564/1411766',
  'Derry Girls': '402/1007479',
  'Blue Planet II': '133/332926',
  Arcane: '536/1340287',
  'The Great British Bake Off': '642/1606557',
  'Reservation Dogs': '475/1189118',
  'Life on Mars': '6/15855',
  'The Repair Shop': '610/1526147',
  'The Traitors': '606/1515386',
  'Clarkson’s Farm': '628/1571785',
  'Blue Eye Samurai': '488/1220768',
  Hilda: '479/1199144',
};

function posterImage(show, className) {
  const starter = String(show.id).startsWith('starter-') && starterPosters[show.title];
  const url =
    show.poster ||
    (starter && 'https://static.tvmaze.com/uploads/images/medium_portrait/' + starter + '.jpg');
  return url
    ? '<img class="' +
        className +
        '" src="' +
        escape(url) +
        '" alt="" draggable="false" decoding="async">'
    : '';
}
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );
const button = (label, action, primary = false, id = '') =>
  '<button type="button" data-action="' +
  action +
  '" data-id="' +
  id +
  '"' +
  (primary ? ' class="primary"' : '') +
  '>' +
  label +
  '</button>';

async function request(path, data) {
  const response = await fetch(
    '/api/' + path,
    data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Couldn’t connect.');
  return result;
}

function chips(items, name, selected) {
  return (
    '<div class="chips">' +
    items
      .map(
        ([id, label]) =>
          '<label class="chip"><input type="checkbox" name="' +
          name +
          '" value="' +
          id +
          '"' +
          (selected.includes(Number(id)) ? ' checked' : '') +
          '>' +
          escape(label) +
          '</label>',
      )
      .join('') +
    '</div>'
  );
}

function profile() {
  const current = state.profile ?? { likes: [], avoid: [], favourites: [] };
  const genres = Object.entries(state.genres);
  return (
    '<h1>What do you like?</h1><p>Answer for yourself. You can skip any question.</p>' +
    '<form class="panel" data-form="profile"><fieldset><legend>Genres you enjoy</legend>' +
    chips(genres, 'likes', current.likes) +
    '</fieldset><fieldset><legend>Genres to avoid</legend>' +
    chips(genres, 'avoid', current.avoid) +
    '</fieldset><label class="block">Up to three series or films you love<input name="favourites" maxlength="302" ' +
    'placeholder="Severance, The Bear" value="' +
    escape(current.favourites.join(', ')) +
    '"></label>' +
    '<button class="primary">Save my taste</button></form>'
  );
}

function settings() {
  const themeOptions = Object.entries(themes)
    .map(
      ([value, label]) =>
        '<option value="' +
        value +
        '"' +
        (device.theme === value ? ' selected' : '') +
        '>' +
        label +
        '</option>',
    )
    .join('');
  const pairing = state.settings
    ? '<section class="panel"><h2>Pairing</h2><p>' +
      (state.paired ? 'Connected to your partner.' : 'Waiting for your partner to join.') +
      '</p>' +
      button(state.paired ? 'Disconnect' : 'Cancel pairing', 'disconnect') +
      '</section>'
    : '';
  const streaming = state.settings
    ? '<section class="panel"><h2>Streaming</h2><p>Manage the country and streaming services you share with your partner.</p>' +
      button('Streaming settings', 'streaming') +
      '</section>'
    : '';
  return (
    '<h1>Settings</h1><section class="panel"><h2>This device</h2>' +
    '<form class="device-name" data-form="name">' +
    nameField(device.name) +
    '<button>Save name</button></form>' +
    '<label class="setting-row">Appearance<select name="theme">' +
    themeOptions +
    '</select></label>' +
    '<label class="setting-row"><span>Swipe gestures<small>Swipe left to pass or right to vote yes. The vote buttons are always available.</small></span>' +
    '<input type="checkbox" name="swipe"' +
    (device.swipe ? ' checked' : '') +
    '></label>' +
    '<div class="setting-row">' +
    button('How to install', 'install-guide') +
    '</div></section>' +
    streaming +
    pairing +
    '<section class="panel"><h2>About</h2><p>Made by: Sam Parchao</p>' +
    '<p>Version ' +
    escape(state.version) +
    '</p></section>'
  );
}

function streamingSettings() {
  const { region, providers } = state.settings;
  return (
    '<h1>Streaming settings</h1><p>These settings apply to both of you.' +
    (state.live ? '' : ' Live provider filtering is available when a TMDB token is configured.') +
    '</p>' +
    '<form class="panel" data-form="settings"><label class="block">Country code<input name="region" required pattern="[A-Za-z]{2}" ' +
    'maxlength="2" autocapitalize="characters" value="' +
    escape(region) +
    '"></label>' +
    (state.live
      ? '<fieldset><legend>Services you can watch</legend><p>Leave all unchecked to include every service. Save a new country code to load its services.</p>' +
        chips(
          providerList.map((item) => [item.id, item.name]),
          'providers',
          providers,
        ) +
        '</fieldset>'
      : '') +
    '<button class="primary">Save settings</button></form>'
  );
}

function card(show, { voting = false } = {}) {
  const details = detailCache.get(state.settings.region + ':' + show.id);
  const artwork = posterImage(show, 'poster');
  const meta = [
    show.year,
    show.runtime || details?.runtime ? (show.runtime || details.runtime) + ' min' : '',
    ...show.tags
      .slice(0, 3)
      .map((tag) => state.genres[tag])
      .filter(Boolean),
  ]
    .filter(Boolean)
    .join(' · ');
  const url =
    details?.link && /^https:\/\/www\.themoviedb\.org\//.test(details.link) ? details.link : null;
  return (
    '<article class="card' +
    (artwork ? ' with-poster' : '') +
    '" data-card="' +
    show.id +
    '"' +
    (voting ? ' data-voting' : '') +
    '>' +
    artwork +
    '<div class="card-copy">' +
    (show.popularThisWeek
      ? '<p class="popular">Popular this week</p>'
      : show.popularOnCinemeta
        ? '<p class="popular">Popular on Cinemeta</p>'
        : show.recentlyAired
          ? '<p class="popular">Airing this week</p>'
          : '') +
    '<h2>' +
    escape(show.title) +
    '</h2><p class="metadata">' +
    escape(meta) +
    '</p>' +
    '<p>' +
    escape(show.overview) +
    '</p>' +
    ratings(show) +
    (show.sourceUrl && /^https:\/\/www\.tvmaze\.com\/shows\/\d+$/.test(show.sourceUrl)
      ? '<p class="metadata"><a href="' +
        escape(show.sourceUrl) +
        '" target="_blank" rel="noopener">TVmaze show details ↗</a></p>'
      : '') +
    (details?.services.length ? '<p>' + escape(details.services.join(', ')) + '</p>' : '') +
    (url
      ? '<p><a href="' + escape(url) + '" target="_blank" rel="noopener">Where to watch ↗</a></p>'
      : '') +
    (voting
      ? '<div class="vote-controls"><div class="vote-buttons">' +
        button('Pass', 'no', false, show.id) +
        button('Would watch', 'yes', true, show.id) +
        '</div>' +
        button('Have watched', 'watched', false, show.id) +
        '</div>'
      : '') +
    '</div></article>'
  );
}

function ratings({ rating, imdbId, imdbScore }) {
  if (!rating || !/^https:\/\/www\.rottentomatoes\.com\/(?:tv\/|m\/|search\?)/.test(rating.url))
    return '';
  const imdb =
    /^tt\d{7,12}$/.test(imdbId) && Number.isFinite(imdbScore) && imdbScore >= 1 && imdbScore <= 10
      ? '<span><a href="https://www.imdb.com/title/' +
        imdbId +
        '/" target="_blank" rel="noopener noreferrer">IMDb</a> <strong>' +
        imdbScore.toFixed(1) +
        '/10</strong></span>'
      : '';
  return (
    '<div class="ratings"><a href="' +
    escape(rating.url) +
    '" target="_blank" rel="noopener noreferrer">Rotten Tomatoes® ↗</a>' +
    imdb +
    '</div>'
  );
}

function render() {
  if (!state) return;
  const { round } = state;
  const active = round && !round.chosen;
  const atHome = screen === 'home';
  const currentFilm = round?.format === 'movie';
  let html;
  let shown;
  const start =
    '<div class="row" role="group" aria-label="Start a round">' +
    button('TV series', 'start', true, 'tv') +
    button('Films', 'start', false, 'movie') +
    '</div>';
  if (device.onboarding === 'welcome') {
    html =
      '<section class="intro"><h1>Welcome to Parc TV</h1><form data-form="welcome">' +
      nameField(device.name) +
      '<p>Your name is saved in this browser.</p><div class="row"><button class="primary">Continue</button>' +
      button('Skip', 'skip-name') +
      '</div></form></section>';
  } else if (device.onboarding === 'install' || screen === 'install-guide') {
    html = installGuide({ firstRun: device.onboarding === 'install', button });
  } else if (screen === 'settings') {
    html = settings();
  } else if (screen === 'streaming' && state.settings) {
    html = streamingSettings();
  } else if (!state.settings) {
    html =
      '<section class="intro"><h1>Find something you both want to watch.</h1>' +
      '<p>Pair your phones and make your picks. When you both say yes, that’s your match.</p>' +
      button('Create a pairing', 'create', true) +
      '</section>' +
      '<form class="panel" data-form="join"><h2>Join your partner</h2><label class="block">Pairing code' +
      '<input name="code" required maxlength="8" pattern="[A-Fa-f0-9]{8}" autocapitalize="characters" autocomplete="off"></label>' +
      '<button>Join</button></form>';
  } else if (screen === 'disconnect') {
    const label = state.paired ? 'Disconnect' : 'Cancel pairing';
    html =
      '<section class="panel"><h1>' +
      label +
      '?</h1><p>' +
      (state.paired
        ? 'Both devices will return to the pairing screen. This ends your shared round and clears its matches and last pick.'
        : 'This pairing code will stop working.') +
      ' Your taste and watched history stay with this browser.</p><div class="row">' +
      button(state.paired ? 'Stay connected' : 'Keep pairing', 'settings') +
      button(label, 'confirm-disconnect', true) +
      '</div></section>';
  } else if (!state.profile || screen === 'profile') {
    html = profile();
  } else if (!state.paired) {
    html =
      '<section class="intro"><h1>Pair your phones</h1><p>Have your partner open Parc TV and enter this code.</p>' +
      (state.invite
        ? '<strong class="code">' + escape(state.invite) + '</strong>' + button('Copy code', 'copy')
        : button('Get a new code', 'invite', true)) +
      '</section>';
  } else if (!state.partnerReady) {
    html =
      '<section class="intro"><h1>You’re paired</h1><p>Ready when your partner finishes their questionnaire.</p></section>';
  } else if (!active || atHome) {
    shown = active ? null : state.lastChoice;
    html =
      '<section class="intro"><h1>' +
      (shown
        ? 'Tonight’s pick'
        : device.name
          ? 'What are we watching, ' + escape(device.name) + '?'
          : 'What are we watching?') +
      '</h1>' +
      (active
        ? '<p>Both phones switch together. Your picks are saved for when you come back.</p>' +
          '<div class="row" role="group" aria-label="Choose a format">' +
          button(currentFilm ? 'Resume films' : 'Resume TV series', 'resume', true) +
          button(
            currentFilm ? 'Switch to TV series' : 'Switch to films',
            'start',
            false,
            currentFilm ? 'tv' : 'movie',
          ) +
          '</div>'
        : (shown ? card(shown) : '<p>Start a round with your partner.</p>') + start) +
      '</section>';
  } else {
    const next = round.shows.find((show) => !Object.hasOwn(round.votes, show.id));
    shown = next;
    const matchList = round.matches
      .map(
        (show) =>
          '<div class="match" data-match="' +
          round.id +
          ':' +
          show.id +
          '">' +
          posterImage(show, 'match-poster') +
          '<div class="match-copy"><p><span aria-hidden="true">✓</span> You both picked</p><strong>' +
          escape(show.title) +
          '</strong></div>' +
          button('Watch this', 'choose', false, show.id) +
          '</div>',
      )
      .join('');
    const index = Object.keys(round.votes).length;
    html =
      '<div class="round-toolbar">' +
      button('← Home', 'home') +
      (next
        ? '<span>' +
          (currentFilm ? 'Film ' : 'Show ') +
          (index + 1) +
          ' of ' +
          round.shows.length +
          '</span>'
        : '') +
      '</div><h1>' +
      (round.phase === 'fallback'
        ? currentFilm
          ? 'More films to try'
          : 'A few more ideas'
        : currentFilm
          ? 'Films for tonight'
          : 'Pick for tonight') +
      '</h1>';
    html += matchList;
    if (next) {
      html +=
        '<div class="progress" aria-hidden="true">' +
        round.shows
          .map((_, i) => '<span' + (i < index ? ' class="done"' : '') + '></span>')
          .join('') +
        '</div>' +
        card(next, { voting: true });
    } else if (!round.totalDone) {
      html += '<p>Waiting for your partner to finish picking.</p>';
    } else if (round.matches.length) {
      html += '<p>Choose a match above, or start a new round.</p>' + start;
    } else if (round.phase === 'swipe') {
      html +=
        '<p>No matches this round. Try a few fresh suggestions based on both of your tastes and tonight’s picks.</p>' +
        button(currentFilm ? 'Suggest more films' : 'Show suggestions', 'fallback', true);
    } else {
      html +=
        '<p>No matches tonight. Try changing your tastes or streaming services before starting another round.</p>' +
        start;
    }
  }
  const nextNav =
    device.onboarding !== 'done'
      ? ''
      : screen && !atHome
        ? button(
            'Back',
            ['streaming', 'disconnect', 'install-guide'].includes(screen) ? 'settings' : 'back',
          )
        : '<div class="row">' +
          (state.profile ? button('My taste', 'profile') : '') +
          button('Settings', 'settings') +
          '</div>';
  if (nav.dataset.content !== nextNav) {
    nav.innerHTML = nextNav;
    nav.dataset.content = nextNav;
  }
  footer.innerHTML = state.live
    ? '<a href="https://www.themoviedb.org/">TMDB</a> supplies catalogue data. This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data by <a href="https://www.justwatch.com/">JustWatch</a>.'
    : 'Series from <a href="https://www.tvmaze.com/">TVmaze</a> · Films and posters from <a href="https://v3-cinemeta.strem.io/manifest.json">Cinemeta</a> · Starter TV popularity from ' +
      '<a href="https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/reference/page-views.html">Wikipedia page views</a>';
  if (html !== visible) {
    const previousCard = app.querySelector('[data-card]')?.dataset.card;
    const previousMatches = new Set(
      [...app.querySelectorAll('[data-match]')].map((item) => item.dataset.match),
    );
    const previousHeading = app.querySelector('h1')?.textContent;
    app.innerHTML = html;
    visible = html;
    const nextCard = app.querySelector('[data-card]');
    if (nextCard && nextCard.dataset.card !== previousCard) nextCard.classList.add('card-enter');
    if (app.querySelector('h1')?.textContent !== previousHeading) {
      app.classList.remove('view-enter');
      requestAnimationFrame(() => app.classList.add('view-enter'));
    }
    for (const match of app.querySelectorAll('[data-match]')) {
      if (!previousMatches.has(match.dataset.match)) {
        match.classList.add('match-enter');
        matchAnnouncement.textContent =
          'You both picked ' + match.querySelector('strong').textContent + '.';
      }
    }
  }
  app.setAttribute('aria-busy', String(busy));
  if (
    state.live &&
    shown &&
    (typeof shown.id === 'number' || shown.movieId || /^movie-\d+$/.test(shown.id))
  ) {
    loadDetails(shown);
  }
}

const fetching = new Set();
async function loadDetails(show) {
  const key = state.settings.region + ':' + show.id;
  if (detailCache.has(key) || fetching.has(key)) return;
  fetching.add(key);
  try {
    detailCache.set(key, await request('show/' + show.id));
    if (!busy) render();
  } catch {
    detailCache.set(key, null);
  } finally {
    fetching.delete(key);
  }
}

async function act(action, data = {}) {
  if (busy) return;
  let started = false;
  const focusedVote = document.activeElement.matches('.vote-controls button:focus-visible')
    ? document.activeElement.dataset.action
    : null;
  busy = true;
  status.textContent = '';
  document.querySelectorAll('button').forEach((el) => (el.disabled = true));
  app.setAttribute('aria-busy', 'true');
  try {
    const result = await request(action, data);
    if (action === 'vote' && !reducedMotion.matches) {
      const outgoing = app.querySelector('[data-voting]');
      if (outgoing) {
        await outgoing
          .animate([{ opacity: 1 }, { opacity: 0.3 }], {
            duration: 110,
            easing: 'ease-in',
            fill: 'forwards',
          })
          .finished.catch(() => {});
      }
    }
    state = result;
    screen = action === 'settings' ? 'settings' : '';
    started = action === 'start';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy = false;
    render();
    document.querySelectorAll('button').forEach((el) => (el.disabled = false));
    if (started) {
      window.scrollTo(0, 0);
      focusHeading();
    }
    if (focusedVote)
      app.querySelector('.vote-controls [data-action="' + focusedVote + '"]')?.focus();
  }
}

async function refresh() {
  if (busy || pendingRead || document.hidden) return;
  pendingRead = true;
  try {
    const current = state;
    const response = await request('state');
    if (busy || current !== state) return;
    const nextRound = response.round;
    const changedRound = nextRound && nextRound.id !== current?.round?.id;
    if (current?.settings && !response.settings) {
      screen = '';
      status.textContent = 'This pairing ended.';
    } else if (screen && !['home', 'disconnect'].includes(screen)) {
      state = response;
      return;
    } else if (changedRound && (!screen || screen === 'home')) {
      screen = '';
      window.scrollTo(0, 0);
      if (current?.round?.format !== nextRound.format && current?.round) {
        status.textContent =
          nextRound.format === 'movie' ? 'Switched to films.' : 'Switched to TV series.';
      }
    }
    state = response;
    render();
  } catch {
    if (!state) status.textContent = 'Couldn’t connect. We’ll try again shortly.';
  } finally {
    pendingRead = false;
  }
}

document.addEventListener('click', async (event) => {
  const control = event.target.closest('button[data-action]');
  if (!control || busy) return;
  const { action, id } = control.dataset;
  if (action === 'home' || action === 'resume') {
    screen = action === 'home' ? 'home' : '';
    status.textContent = '';
    render();
    window.scrollTo(0, 0);
    focusHeading();
  } else if (['profile', 'settings', 'disconnect', 'install-guide', 'back'].includes(action)) {
    status.textContent = '';
    screen = action === 'back' ? '' : action;
    render();
  } else if (action === 'skip-name' || action === 'finish-onboarding') {
    onboarding(
      action === 'skip-name' ? 'welcome' : 'done',
      action === 'skip-name' ? '' : undefined,
    );
  } else if (action === 'confirm-disconnect') {
    act('disconnect', { paired: state.paired });
  } else if (action === 'streaming') {
    screen = action;
    providerList = [];
    if (state.live) {
      try {
        providerList = await request('providers');
      } catch (error) {
        status.textContent = error.message;
        screen = 'settings';
      }
    }
    render();
  } else if (action === 'copy') {
    try {
      await navigator.clipboard.writeText(state.invite);
      status.textContent = 'Code copied.';
    } catch {
      status.textContent = 'Enter the code shown on your partner’s phone.';
    }
  } else if (['yes', 'no', 'watched', 'choose'].includes(action)) {
    act(action === 'choose' ? 'choose' : 'vote', {
      round: state.round.id,
      show: state.round.shows.find((show) => String(show.id) === id)?.id,
      yes: action === 'yes',
      watched: action === 'watched',
    });
  } else if (action === 'start') {
    act(action, { round: state.round?.id, format: id });
  } else {
    act(action, { round: state.round?.id });
  }
});

app.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const action = event.target.dataset.form;
  if (action === 'welcome') onboarding('welcome', form.get('name'));
  if (action === 'name') {
    device.name = form.get('name').trim().slice(0, 40);
    status.textContent = '';
    saveDevice();
    if (!status.textContent) status.textContent = 'Name saved.';
  }
  if (action === 'join') act(action, { code: form.get('code') });
  if (action === 'profile')
    act(action, {
      likes: form.getAll('likes').map(Number),
      avoid: form.getAll('avoid').map(Number),
      favourites: form.get('favourites').split(','),
    });
  if (action === 'settings')
    act(action, {
      region: form.get('region'),
      providers:
        form.get('region').toUpperCase() === state.settings.region
          ? form.getAll('providers').map(Number)
          : [],
    });
});

app.addEventListener('change', (event) => {
  const input = event.target;
  if (screen !== 'settings' || !['theme', 'swipe'].includes(input.name)) return;
  if (input.name === 'theme') {
    device.theme = input.value;
    document.documentElement.dataset.theme = device.theme;
  } else {
    device.swipe = input.checked;
  }
  saveDevice();
});

app.addEventListener(
  'error',
  (event) => {
    if (!(event.target instanceof HTMLImageElement)) return;
    event.target.closest('.card')?.classList.remove('with-poster');
    event.target.remove();
  },
  true,
);

let gesture;
app.addEventListener('pointerdown', (event) => {
  const card = event.target.closest('[data-voting]');
  if (
    device.swipe &&
    !busy &&
    card &&
    !event.target.closest('a,button') &&
    event.isPrimary &&
    event.button === 0
  ) {
    gesture = { card, pointer: event.pointerId, x: event.clientX, y: event.clientY };
    card.setPointerCapture(event.pointerId);
  }
});
function resetGesture() {
  const current = gesture;
  gesture = null;
  if (current) {
    current.card.style.removeProperty('--drag');
    delete current.card.dataset.drag;
  }
  return current;
}
app.addEventListener('pointermove', (event) => {
  if (!gesture || event.pointerId !== gesture.pointer) return;
  const deltaX = event.clientX - gesture.x;
  const deltaY = event.clientY - gesture.y;
  if (Math.abs(deltaY) > 50 && Math.abs(deltaY) > Math.abs(deltaX)) {
    resetGesture();
    return;
  }
  if (!reducedMotion.matches)
    gesture.card.style.setProperty('--drag', Math.max(-32, Math.min(32, deltaX / 3)) + 'px');
  gesture.card.dataset.drag = deltaX > 40 ? 'yes' : deltaX < -40 ? 'no' : '';
});
app.addEventListener('lostpointercapture', (event) => {
  if (gesture?.pointer === event.pointerId) resetGesture();
});
app.addEventListener('pointercancel', resetGesture);
app.addEventListener('pointerup', (event) => {
  if (gesture?.pointer !== event.pointerId) return;
  const start = resetGesture();
  if (!start || Math.abs(event.clientX - start.x) < 65 || Math.abs(event.clientY - start.y) > 50)
    return;
  const action = event.clientX > start.x ? 'yes' : 'no';
  start.card.querySelector('button[data-action="' + action + '"]')?.click();
});
refresh();
let lastPoll = 0;
setInterval(() => {
  if (!state?.settings && state) return;
  const waiting = !state?.paired || !state.partnerReady;
  const activeRound = state?.round && !state.round.chosen;
  const interval = waiting || activeRound || !state?.round ? 2000 : 8000;
  if (Date.now() - lastPoll < interval) return;
  lastPoll = Date.now();
  refresh();
}, 1000);
document.addEventListener('visibilitychange', refresh);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
