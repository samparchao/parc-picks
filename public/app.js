const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const status = document.querySelector('#status');
const footer = document.querySelector('#footer');
let state, screen = '', busy = false, visible = '', pendingRead = false;
let providerList = [];
const detailCache = new Map();
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const button = (label, action, primary = false, id = '') =>
  '<button type="button" data-action="' + action + '" data-id="' + id + '"' +
  (primary ? ' class="primary"' : '') + '>' + label + '</button>';

async function request(path, data) {
  const response = await fetch('/api/' + path, data === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Couldn’t connect.');
  return result;
}

function chips(items, name, selected) {
  return '<div class="chips">' + items.map(([id,label]) =>
    '<label class="chip"><input type="checkbox" name="' + name + '" value="' + id + '"' +
    (selected.includes(Number(id)) ? ' checked' : '') + '>' + escape(label) + '</label>').join('') + '</div>';
}

function profile() {
  const current = state.profile ?? {likes:[], avoid:[], favourites:[]};
  const genres = Object.entries(state.genres);
  return '<h1>What do you like?</h1><p>Answer for yourself. You can skip any question.</p>' +
    '<form class="panel" data-form="profile"><fieldset><legend>Genres you enjoy</legend>' + chips(genres,'likes',current.likes) +
    '</fieldset><fieldset><legend>Genres to avoid</legend>' + chips(genres,'avoid',current.avoid) +
    '</fieldset><label class="block">Up to three shows you love<input name="favourites" maxlength="302" ' +
    'placeholder="Severance, The Bear" value="' + escape(current.favourites.join(', ')) + '"></label>' +
    '<button class="primary">Save my taste</button></form>';
}

function settings() {
  const {region, providers} = state.settings;
  return '<h1>Streaming settings</h1><p>These settings apply to both of you.' +
    (state.live ? '' : ' Live provider filtering is available when a TMDB token is configured.') + '</p>' +
    '<form class="panel" data-form="settings"><label class="block">Country code<input name="region" required pattern="[A-Za-z]{2}" ' +
    'maxlength="2" autocapitalize="characters" value="' + escape(region) + '"></label>' +
    (state.live ? '<fieldset><legend>Services you can watch</legend><p>Leave all unchecked to include every service. Save a new country code to load its services.</p>' +
      chips(providerList.map(item => [item.id,item.name]),'providers',providers) + '</fieldset>' : '') +
    '<button class="primary">Save settings</button></form>';
}

function card(show, titleElement = 'h2') {
  const details = detailCache.get(state.settings.region + ':' + show.id);
  const meta = [show.runtime || details?.runtime ? (show.runtime || details.runtime) + ' min' : '',
    ...show.tags.slice(0,3).map(tag => state.genres[tag]).filter(Boolean)].filter(Boolean).join(' · ');
  const url = details?.link && /^https:\/\/www\.themoviedb\.org\//.test(details.link) ? details.link : null;
  return '<article class="panel card' + (show.poster ? ' with-poster' : '') + '" data-card="' + show.id + '">' +
    (show.poster ? '<img src="' + escape(show.poster) + '" alt="">' : '') +
    '<p class="metadata">' + escape(meta) + '</p><' + titleElement + '>' + escape(show.title) + '</' + titleElement + '>' +
    '<p>' + escape(show.overview) + '</p>' +
    (details?.services.length ? '<p>' + escape(details.services.join(', ')) + '</p>' : '') +
    (url ? '<p><a href="' + escape(url) + '" target="_blank" rel="noopener">Where to watch ↗</a></p>' : '') +
    '</article>';
}

function render() {
  if (!state) return;
  const {round} = state;
  let html;
  let shown;
  const start = button('Pick for tonight','start',true);
  if (!state.settings) {
    html = '<section class="panel hero"><p class="kicker">For two</p><h1>Find a show you both want to watch.</h1>' +
      '<p>Pair your phones and make your picks. When you both say yes, that’s your match.</p>' +
      button('Create a pairing','create',true) + '</section>' +
      '<form class="panel" data-form="join"><h2>Join your partner</h2><label class="block">Pairing code' +
      '<input name="code" required maxlength="8" pattern="[A-Fa-f0-9]{8}" autocapitalize="characters" autocomplete="off"></label>' +
      '<button>Join</button></form>';
  } else if (screen === 'settings') {
    html = settings();
  } else if (!state.profile || screen === 'profile') {
    html = profile();
  } else if (!state.paired) {
    html = '<section class="panel hero"><h1>Pair your phones</h1><p>Have your partner open Parc TV and enter this code.</p>' +
      (state.invite ? '<strong class="code">' + escape(state.invite) + '</strong>' + button('Copy code','copy') :
        button('Get a new code','invite',true)) + '</section>';
  } else if (!state.partnerReady) {
    html = '<section class="panel hero"><h1>You’re paired</h1><p>Ready when your partner finishes their questionnaire.</p></section>';
  } else if (!round || round.chosen) {
    shown = state.lastChoice;
    html = '<section class="panel hero"><h1>What are we watching?</h1><p>Pick a TV show together in about five minutes.</p>' + start + '</section>' +
      (shown ? '<h2>Your last pick</h2>' + card(shown) : '');
  } else {
    const next = round.shows.find(show => !Object.hasOwn(round.votes, show.id));
    shown = next;
    const matchList = round.matches.map(show => '<div class="panel match row"><strong class="grow">You both picked ' +
      escape(show.title) + '</strong>' + button('Watch this','choose',true,show.id) + '</div>').join('');
    html = '<h1>' + (round.phase === 'fallback' ? 'A few more ideas' : 'Pick for tonight') + '</h1>' + matchList;
    if (next) {
      const index = Object.keys(round.votes).length;
      html += '<div class="progress" aria-label="' + index + ' of ' + round.shows.length + ' voted">' +
        round.shows.map((_,i) => '<span' + (i < index ? ' class="done"' : '') + '></span>').join('') + '</div>' +
        card(next) + '<div class="row">' + button('Pass','no',false,next.id).replace('<button','<button class="grow"') +
        button('Would watch','yes',true,next.id).replace('class="primary"','class="primary grow"') + '</div>';
    } else if (!round.totalDone) {
      html += '<p>Waiting for your partner to finish picking.</p>';
    } else if (round.matches.length) {
      html += '<p>Choose a match above, or start a new round.</p>' + start;
    } else if (round.phase === 'swipe') {
      html += '<p>No matches this round. Try a few fresh suggestions based on both of your tastes and tonight’s picks.</p>' +
        button('Show suggestions','fallback',true);
    } else {
      html += '<p>No matches tonight. Try changing your tastes or streaming services before starting another round.</p>' + start;
    }
  }
  const nextNav = !state.settings ? '' : screen ? button('Back','back') :
    state.profile ? '<div class="row">' + button('My taste','profile') + button('Services','settings') + '</div>' : '';
  if (nav.dataset.content !== nextNav) { nav.innerHTML = nextNav; nav.dataset.content = nextNav; }
  footer.innerHTML = state.live
    ? '<a href="https://www.themoviedb.org/">TMDB</a> supplies catalogue data. This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data by <a href="https://www.justwatch.com/">JustWatch</a>.'
    : 'Starter catalogue · Live streaming availability is off';
  if (html !== visible) { app.innerHTML = html; visible = html; }
  app.setAttribute('aria-busy', String(busy));
  if (shown && typeof shown.id === 'number') loadDetails(shown);
}

const fetching = new Set();
async function loadDetails(show) {
  const key = state.settings.region + ':' + show.id;
  if (detailCache.has(key) || fetching.has(key)) return;
  fetching.add(key);
  try { detailCache.set(key, await request('show/' + show.id)); if (!busy) render(); }
  catch { detailCache.set(key, null); }
  finally { fetching.delete(key); }
}

async function act(action, data = {}) {
  if (busy) return;
  busy = true;
  status.textContent = '';
  document.querySelectorAll('button').forEach(el => el.disabled = true);
  app.setAttribute('aria-busy','true');
  try {
    state = await request(action,data);
    screen = '';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy = false;
    render();
    document.querySelectorAll('button').forEach(el => el.disabled = false);
  }
}

async function refresh() {
  if (busy || screen || pendingRead || document.hidden) return;
  pendingRead = true;
  try {
    const current = state;
    const response = await request('state');
    if (!busy && current === state) { state = response; render(); }
  } catch {
    if (!state) status.textContent = 'Couldn’t connect. We’ll try again shortly.';
  } finally { pendingRead = false; }
}

document.addEventListener('click', async event => {
  const control = event.target.closest('button[data-action]');
  if (!control || busy) return;
  const {action, id} = control.dataset;
  if (action === 'profile' || action === 'back') {
    screen = action === 'back' ? '' : action;
    render();
  } else if (action === 'settings') {
    screen = action;
    providerList = [];
    if (state.live) {
      try { providerList = await request('providers'); }
      catch (error) { status.textContent = error.message; screen = ''; }
    }
    render();
  } else if (action === 'copy') {
    try { await navigator.clipboard.writeText(state.invite); status.textContent = 'Code copied.'; }
    catch { status.textContent = 'Enter the code shown on your partner’s phone.'; }
  } else if (['yes','no','choose'].includes(action)) {
    act(action === 'choose' ? 'choose' : 'vote', {round:state.round.id,
      show:state.round.shows.find(show => String(show.id) === id)?.id, yes:action === 'yes'});
  } else {
    act(action, {round:state.round?.id});
  }
});

app.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.target);
  const action = event.target.dataset.form;
  if (action === 'join') act(action,{code:form.get('code')});
  if (action === 'profile') act(action,{likes:form.getAll('likes').map(Number),
    avoid:form.getAll('avoid').map(Number), favourites:form.get('favourites').split(',')});
  if (action === 'settings') act(action,{region:form.get('region'),
    providers:form.get('region').toUpperCase() === state.settings.region ? form.getAll('providers').map(Number) : []});
});

let gesture;
app.addEventListener('pointerdown', event => {
  const card = event.target.closest('[data-card]');
  if (card && !event.target.closest('a') && event.isPrimary) {
    gesture = {id:card.dataset.card, x:event.clientX, y:event.clientY};
    card.setPointerCapture(event.pointerId);
  }
});
app.addEventListener('pointercancel', () => { gesture = null; });
app.addEventListener('pointerup', event => {
  const start = gesture;
  gesture = null;
  if (!start || Math.abs(event.clientX - start.x) < 65 || Math.abs(event.clientY - start.y) > 50) return;
  const action = event.clientX > start.x ? 'yes' : 'no';
  app.querySelector('button[data-action="' + action + '"][data-id="' + start.id + '"]')?.click();
});
refresh();
setInterval(refresh, 1500);
document.addEventListener('visibilitychange', refresh);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
