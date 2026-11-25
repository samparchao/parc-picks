import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import test from 'node:test';

test('two devices can pair, exhaust the deck, match on a suggestion, and retain the choice', async t => {
  const child = spawn(process.execPath, ['server.mjs'], {env:{
    ...process.env, PORT:'0', HOST:'127.0.0.1', PARC_DB:':memory:', TMDB_TOKEN:'', PARC_HTTPS:'0'
  }});
  t.after(() => child.kill());
  const [chunk] = await once(child.stdout, 'data');
  const port = /port (\d+)/.exec(String(chunk))[1];
  const client = () => {
    let cookie;
    return async (endpoint, data, expected = 200) => {
      const response = await fetch('http://127.0.0.1:' + port + endpoint, {
        method: data ? 'POST' : 'GET',
        headers: {...(cookie ? {Cookie:cookie} : {}), ...(data ? {'Content-Type':'application/json'} : {})},
        body: data ? JSON.stringify(data) : undefined
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      assert.equal(response.status, expected);
      return response.headers.get('content-type')?.includes('json') ? response.json() : response.text();
    };
  };
  const first = client(), second = client(), stranger = client();
  assert.match(await first('/'), /Parc TV/);
  const host = await first('/api/create', {});
  await first('/api/profile', {likes:[35], favourites:['The Good Place']});
  await second('/api/join', {code:host.invite});
  await stranger('/api/join', {code:host.invite}, 404);
  await second('/api/profile', {likes:[9648]});
  const [a,b] = await Promise.all([first('/api/start', {}), second('/api/start', {})]);
  assert.equal(a.round.id,b.round.id);
  assert.equal(a.round.shows.length,8);
  const vote = (person,round,show,yes) => person('/api/vote',{round:round.id,show:show.id,yes});
  for (const [index,show] of a.round.shows.entries()) {
    await vote(first,a.round,show,index === 0);
    const other = await second('/api/state');
    assert.equal(Object.hasOwn(other.round.votes,show.id),false);
    await vote(second,a.round,show,index === 1);
  }
  const done = await first('/api/state');
  assert.equal(done.round.totalDone,true);
  assert.equal(done.round.matches.length,0);
  const extra = await second('/api/fallback',{round:a.round.id});
  assert.equal(extra.round.phase,'fallback');
  assert.equal(extra.round.shows.length,3);
  assert.ok(extra.round.shows.every(show => !a.round.shows.some(old => old.id === show.id)));
  const show = extra.round.shows[0];
  await first('/api/choose',{round:extra.round.id,show:show.id},409);
  await Promise.all([vote(first,extra.round,show,true), vote(second,extra.round,show,true)]);
  assert.deepEqual((await first('/api/state')).round.matches,[show]);
  await first('/api/choose',{round:extra.round.id,show:show.id});
  assert.deepEqual((await second('/api/state')).lastChoice,show);
});
