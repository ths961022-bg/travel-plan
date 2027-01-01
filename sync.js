'use strict';
// 실시간 공유. 기록마다 {u: 수정시각, d: 암호문}으로 올리고, 열쇠는 공유 링크의 # 뒤에만 있어 서버는 내용을 읽을 수 없다.
const conns = new Map();
const syncOn = () => /^https?:\/\/./.test(SYNC_URL);
const b64 = a => { let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const newSecret = () => b64(crypto.getRandomValues(new Uint8Array(16)));
// ~로 시작하는 열쇠는 로그인한 참여자만 여는 여행이다(account.js).
const hashId = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
async function roomOf(secret) {
  const hash = async p => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p + secret)));
  const team = secret[0] === '~', id = await hashId('room:' + secret);
  return { team, url: `${SYNC_URL.replace(/\/+$/, '')}/${team ? `trips/${id}/recs` : 'rooms/' + id}.json`,
    key: await crypto.subtle.importKey('raw', await hash('key:'), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
async function seal(key, name, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(name) }, key, new TextEncoder().encode(JSON.stringify(obj))));
  const all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return b64(all);
}
async function unseal(key, name, d) { const a = unb64(d); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12), additionalData: new TextEncoder().encode(name) }, key, a.slice(12)))); }
const metaOf = t => ({ id: t.id, name: t.name, start: t.start, days: t.days, cities: t.cities, u: t.u, ...(t.bud != null ? { bud: t.bud } : {}), ...(t.lock != null ? { lock: t.lock } : {}) });

async function connect(t) {
  if (!syncOn() || !t.room || conns.get(t.id)?.secret === t.room) return;
  disconnect(t.id);
  if (linked()) for (const id of [...conns.keys()]) { disconnect(id); syncSoon(id); } // 연결은 지금 보는 여행 하나만 붙잡고, 나머지는 바뀔 때마다 받는다.
  const c = { tid: t.id, secret: t.room, synced: {}, ready: false, state: 'wait', q: Promise.resolve(), fails: 0 };
  conns.set(t.id, c);
  try { Object.assign(c, await roomOf(t.room)); } catch { return setState(c, 'err'); }
  if (conns.get(t.id) === c) openStream(c);
}
function disconnect(id) { const c = conns.get(id); if (c) { c.es?.close(); clearTimeout(c.timer); conns.delete(id); } }
async function openStream(c, fresh) {
  c.es?.close(); c.ready = false; let url = c.url;
  if (c.team) { const n = c.no = (c.no || 0) + 1; try { url = await withAuth(c.url, '', fresh); } catch { return setState(c, 'off'); } if (c.no !== n || conns.get(c.tid) !== c) return; }
  const es = c.es = new EventSource(url);
  const on = e => { let m; try { m = JSON.parse(e.data); } catch { return; } c.q = c.q.then(() => c.es === es && conns.get(c.tid) === c ? apply(c, m.path, m.data) : 0).catch(() => {}); };
  es.addEventListener('put', on); es.addEventListener('patch', on);
  es.addEventListener('cancel', () => { es.close(); c.dead = true; setState(c, 'err'); if (c.team) checkLost(c.tid); });
  if (c.team) es.addEventListener('auth_revoked', () => { es.close(); if (c.es === es) openStream(c, true); }); // 한 시간마다 증표가 끝나면 새로 받아 다시 연다
  es.onerror = () => { if (c.es === es) { c.ready = false; setState(c, 'off'); if (c.team && es.readyState === 2) checkLost(c.tid); } };
}
// 같은 순간에 고쳤다면 서버에 남은 쪽으로 모두 맞춘다.
const flat = x => JSON.stringify(Object.entries(x).sort((a, b) => a[0] < b[0] ? -1 : 1));
const wins = (server, mine) => server.u > mine.u || server.u === mine.u && flat(server) !== flat(mine);
async function apply(c, path, data) {
  const full = path === '/' && !c.ready, recs = path === '/' ? data || {} : /^\/[^/]+$/.test(path) ? { [path.slice(1)]: data } : {};
  if (full) c.synced = {};
  const got = [];
  for (const [k, r] of Object.entries(recs)) {
    if (!r || typeof r.u !== 'number' || typeof r.d !== 'string' || r.u < (c.synced[k] || 0)) continue;
    try { got.push([k, r.u, await unseal(c.key, k, r.d)]); } catch { /* 열쇠가 맞지 않는 기록은 버린다 */ }
  }
  const t = state.trips.find(x => x.id === c.tid); if (!t) return;
  let changed = false;
  for (const [k, u, o] of got) {
    c.synced[k] = u;
    try {
      const r = clean({ ...metaOf(t), u: 0, ...(k === 'trip' ? o : {}), id: t.id, items: k === 'trip' ? [] : [o] });
      if (k === 'trip') { if (wins(r, { ...metaOf(t), items: [] })) { mergeInto(t, r, true); changed = true; } }
      else if (r.items[0]?.id === k && r.items[0].cat !== 'talk') { const mine = t.items.find(i => i.id === k); if (!mine || wins(r.items[0], mine)) { mergeInto(t, r, true); changed = true; } }
    } catch { /* 형식이 틀린 기록은 버린다 */ }
  }
  c.ready = true; c.fails = 0; setState(c, 'on');
  if (changed) { persist(); remoteRender(t); viewSoon(t, true); } else push(c);
}
async function push(c) {
  if (!c.ready || c.busy) { c.again = c.busy; return; }
  const t = state.trips.find(x => x.id === c.tid); if (!t) return;
  const list = [...(t.u > (c.synced.trip || 0) ? [['trip', metaOf(t)]] : []), ...t.items.filter(i => i.cat !== 'talk' && i.u > (c.synced[i.id] || 0)).map(i => [i.id, { ...i }])].slice(0, 200);
  if (!list.length) return;
  c.busy = true; let retry = 0;
  try {
    const body = {}; for (const [k, o] of list) body[k] = { u: o.u, d: await seal(c.key, k, o) };
    const r = await fetch(c.team ? await withAuth(c.url, 'print=silent') : c.url + '?print=silent', { method: 'PATCH', body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (r.ok) { c.fails = 0; for (const [k, o] of list) c.synced[k] = Math.max(c.synced[k] || 0, o.u); c.again = true; setState(c, 'on'); hubPing(c.tid); viewSoon(t); }
    else { c.fails++; retry = 1500 * c.fails; if (c.fails > 3) setState(c, 'err'); } // 거의 동시에 고친 경우: 더 새 기록을 받은 뒤 다시 보낸다.
  } catch { setState(c, 'off'); retry = 5000; }
  c.busy = false;
  if (retry && c.once) return;
  if (retry && c.fails < 8) { clearTimeout(c.timer); c.timer = setTimeout(() => push(c), retry); }
  else if (c.again) { c.again = false; await push(c); }
}
const pushAll = () => conns.forEach(c => push(c));
const STATES = { wait: '실시간 연결 중…', get on() { return linked() ? '실시간 연동 중' : '실시간 공유 중'; }, off: '연결이 끊겼어요. 바꾼 내용은 연결되면 전달돼요', err: '실시간 서버에 연결하지 못했어요. 서버 설정을 확인하세요' };
function setState(c, s) { c.state = s; const e = $('#syncState'); if (e && route[1] === c.tid) { e.textContent = STATES[s]; e.dataset.s = s; } }
let hiddenAt = 0;
function revive(force) { conns.forEach(c => { if (c.url && !c.dead && (force || !c.es || c.es.readyState === 2)) openStream(c); }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else revive(Date.now() - hiddenAt > 20000); }); // 휴대폰이 잠들었다 깨면 다시 연결한다.
addEventListener('online', () => revive(true)); setInterval(() => revive(false), 10000);

async function openRecords(key, all) {
  const items = []; let meta; for (const [k, v] of Object.entries(all || {})) try { const o = await unseal(key, k, v.d); k === 'trip' ? meta = o : items.push(o); } catch { /* 건너뜀 */ }
  return clean({ ...meta, items });
}
async function joinRoom(secret) {
  if (!syncOn()) return toast('실시간 공유 서버가 설정되지 않아 이 링크를 열 수 없어요');
  if (!/^[\w-]{22}$/.test(secret)) return toast('링크가 잘렸을 수 있어요. 다시 받아 주세요.');
  let t; toast('여행을 불러오는 중…');
  try {
    const { url, key } = await roomOf(secret), r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw 0;
    t = await openRecords(key, await r.json()); t.room = secret;
  } catch { return toast('여행을 불러오지 못했어요. 인터넷 연결과 링크를 확인해 주세요.'); }
  $('#toast').hidden = true; receive(t);
}
