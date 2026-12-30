'use strict';
/* 내 기기 연결. 한 번 연결한 기기끼리 여행 목록과 내용을 모두 맞춘다.
   기기끼리만 아는 방(hub)에 여행마다 {room: 그 여행의 공유 열쇠, del}을 암호화해 두고, 여행 내용은 sync.js의 여행별 방으로 주고받는다. */
const LINK_KEY = 'travel-link', SITE = 'https://ths961022-bg.github.io/travel-plan/', SELF = newSecret(), SECRET = /^[\w-]{22}$/, ROOM = /^~?[\w-]{22}$/;
const QR = ['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k'];
const readLink = () => { try { const l = JSON.parse(localStorage.getItem(LINK_KEY)); return SECRET.test(l?.s) ? { s: l.s, ok: !!l.ok, e: l.e || {}, ...(l.acc ? { acc: 1 } : {}), ...(Array.isArray(l.solo) ? { solo: l.solo } : {}) } : null; } catch { return null; } };
let L = readLink(), hub = null, pingAt = 0; // L: { s: 연결 열쇠, ok: 서버 목록을 받은 적 있음, e: { 여행 id: { u, room, del } } }
const linked = () => !!L && syncOn(), tripOf = id => state.trips.find(t => t.id === id);
const saveLink = () => { try { L ? localStorage.setItem(LINK_KEY, JSON.stringify(L)) : localStorage.removeItem(LINK_KEY); } catch { toast('저장 공간이 부족해 연결 정보를 저장하지 못했어요'); } };
const linkUrl = () => (LOCAL ? SITE : location.origin + location.pathname) + '#d=' + L.s;

// 여행을 새로 넣거나 되살리거나 공유 열쇠를 바꿨을 때, 그 상태를 내 기기 모두에 알린다.
function hubSet(t) { if (!linked()) return; if (!t.room) t.room = newSecret(); L.e[t.id] = { u: tick(L.e[t.id]), room: t.room }; saveLink(); hubPush(); }
function hubDrop(id) { if (!linked() || !L.e[id]) return; L.e[id] = { ...L.e[id], u: tick(L.e[id]), del: 1 }; saveLink(); hubPush(); }
// 여행 목록을 연결 정보에 맞춘다. persist()가 저장하기 직전에 부른다.
function hubFix() {
  if (!linked() || !L.ok) return;
  for (const t of [...state.trips]) {
    const e = L.e[t.id]; if (solo(t.id)) { if (!e || e.del) continue; L.solo = L.solo.filter(x => x !== t.id); saveLink(); } // 이 기기에만 두기로 한 여행은 올리지 않는다
    if (!e) { hubSet(t); syncSoon(t.id); }
    else if (e.del) { disconnect(t.id); state.trips = state.trips.filter(x => x.id !== t.id); }
    else if (e.room !== t.room) { t.room = e.room; disconnect(t.id); if (curTrip() === t) connect(t); else syncSoon(t.id); }
  }
  for (const [id, e] of Object.entries(L.e)) if (!e.del && !tripOf(id)) loadTrip(id);
}

/* 열지 않은 여행: 연결을 계속 붙잡지 않고 한 번에 받아 합치고 보낸다. */
const waiting = new Set(); let working = false;
async function syncSoon(...ids) {
  ids.forEach(id => waiting.add(id)); if (working) return; working = true;
  while (waiting.size) { const id = [...waiting][0]; waiting.delete(id); try { await syncOne(id); } catch { /* 다음 연결 때 다시 맞춘다 */ } }
  working = false;
}
async function syncOne(id) {
  const room = tripOf(id)?.room; if (!room || conns.has(id)) return;
  const c = { tid: id, secret: room, synced: {}, fails: 0, once: true, ...await roomOf(room) }, r = await fetch(c.team ? await withAuth(c.url) : c.url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) { if (c.team) checkLost(id); return; }
  const data = await r.json(); if (conns.has(id) || tripOf(id)?.room !== room) return;
  await apply(c, '/', data); await push(c); if (c.team && !crews[id]) crewSoon(tripOf(id)); const t = tripOf(id); return !!t && settled(c, t);
}
const loading = new Set(), missed = {};
async function loadTrip(id) {
  if (loading.has(id)) return; loading.add(id); const key = L.s, room = L.e[id].room; let t;
  try {
    const { url, key: k, team } = await roomOf(room), r = await fetch(team ? await withAuth(url) : url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) { if (team) checkLost(id); throw 0; } t = await openRecords(k, await r.json()); if (t.id !== id) throw 0;
  } catch { t = null; }
  loading.delete(id); const e = L?.s === key && L.e[id]; if (!e || e.del || tripOf(id)) return;
  if (!t || e.room !== room) { missed[id] = (missed[id] || 0) + 1; setTimeout(() => { if (L?.e[id] && !L.e[id].del && !tripOf(id)) loadTrip(id); }, Math.min(3e5, 2000 * 2 ** missed[id])); return; } // 아직 내용이 올라오지 않았으면 다시 받는다
  delete missed[id]; t.room = room; state.trips.push(t); persist(); hubRender(); if (isTeam(t)) crewSoon(t);
}
function hubRender() { if (ROUTES.includes(route[0]) && !curTrip()) { if (sheet.open) sheet.close(); back(''); toast('다른 기기에서 삭제한 여행이에요'); } else if (route[0] === 'home') remoteRender({ id: '' }); }

/* 연결 방 */
async function hubOpen() {
  hub?.es?.close(); clearTimeout(hub?.timer); hub = null; if (!linked()) return;
  const c = hub = { s: L.s, synced: {}, state: 'wait', q: Promise.resolve() }; Object.assign(c, await roomOf(L.s)); if (hub === c) hubStream(c);
}
function hubStream(c) {
  c.es?.close(); c.ready = false; const es = c.es = new EventSource(c.url);
  const on = e => { let m; try { m = JSON.parse(e.data); } catch { return; } c.q = c.q.then(() => hub === c && c.es === es ? hubApply(c, e.type === 'put' && m.path === '/', m.path === '/' ? m.data || {} : { [m.path.slice(1)]: m.data }) : 0).catch(() => {}); };
  es.addEventListener('put', on); es.addEventListener('patch', on); es.addEventListener('cancel', () => { es.close(); hubState(c, 'err'); });
  es.onerror = () => { if (c.es === es) { c.ready = false; hubState(c, 'off'); } };
}
async function hubApply(c, full, recs) {
  const got = []; if (full) c.synced = {};
  for (const [k, r] of Object.entries(recs)) { if (typeof r?.u !== 'number' || typeof r.d !== 'string') continue; try { got.push([k, r.u, await unseal(c.key, k, r.d)]); } catch { /* 열쇠가 맞지 않는 기록은 버린다 */ } }
  if (hub !== c || L?.s !== c.s) return;
  const ids = () => state.trips.map(t => t.id).sort().join(), before = ids(); let changed = full && !L.ok;
  for (const [k, u, o] of got) {
    if (k === '_ping') { pingAt = Math.max(pingAt, u); if (!full && o.by !== SELF && typeof o.id === 'string') { if (tripOf(o.id)) syncSoon(o.id); else if (L.e[o.id] && !L.e[o.id].del) loadTrip(o.id); } continue; }
    if (!/^[a-z0-9]{1,40}$/.test(k) || !ROOM.test(o?.room)) continue;
    c.synced[k] = Math.max(c.synced[k] || 0, u); const mine = L.e[k], e = { u, room: o.room, ...(o.del ? { del: 1 } : {}) };
    if (!mine && e.del && tripOf(k) && !solo(k)) { L.e[k] = e; hubSet(tripOf(k)); changed = true; } // 처음 연결하는 기기에 있던 여행은 지우지 않는다
    else if (!mine || u > mine.u || u === mine.u && JSON.stringify(e) !== JSON.stringify(mine)) { L.e[k] = e; changed = true; }
  }
  c.ready = true; hubState(c, 'on');
  if (changed) { L.ok = true; saveLink(); persist(); if (ids() !== before) hubRender(); }
  if (full) { hubFix(); syncSoon(...state.trips.map(t => t.id)); if (!Object.keys(recs).length) hubPing(''); } // 여행이 없어도 방을 만들어 두어 다른 기기가 찾을 수 있게 한다
  hubPush();
}
async function hubSend(c, recs) {
  const body = {}; for (const [k, u, o] of recs) body[k] = { u, d: await seal(c.key, k, o) };
  return (await fetch(c.url + '?print=silent', { method: 'PATCH', body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })).ok;
}
async function hubPush() {
  const c = hub; if (!c?.ready || L?.s !== c.s) return; if (c.busy) { c.again = true; return; }
  const list = Object.entries(L.e).filter(([k, e]) => e.u > (c.synced[k] || 0)).slice(0, 200).map(([k, { u, ...o }]) => [k, u, o]); if (!list.length) return;
  c.busy = true; let ok = false; try { ok = await hubSend(c, list); } catch { /* 아래에서 다시 보낸다 */ }
  c.busy = false; if (ok) for (const [k, u] of list) c.synced[k] = Math.max(c.synced[k] || 0, u);
  if (!ok) { clearTimeout(c.timer); c.timer = setTimeout(hubPush, 5000); } else if (c.again || list.length === 200) { c.again = false; hubPush(); }
}
// 여행 내용을 올렸다고 알려, 그 여행을 열어 두지 않은 기기도 바로 받게 한다.
function hubPing(id) { const c = hub; if (!c?.ready || L?.s !== c.s || id && !L.e[id]) return; pingAt = Math.max(Date.now(), pingAt + 1); hubSend(c, [['_ping', pingAt, { id, by: SELF }]]).catch(() => {}); }
const LINK_STATES = { wait: '연결하는 중…', on: '연결됨. 바꾼 내용이 바로 전달돼요', off: '인터넷이 끊겼어요. 다시 연결되면 맞춰져요', err: '서버에 연결하지 못했어요' };
function hubState(c, s) { c.state = s; const e = $('#linkState'); if (e) { e.textContent = LINK_STATES[s]; e.dataset.s = s; } }

/* 화면 */
const linkBtn = cls => loginOn() ? accountBtn(cls) : syncOn() && h('button', { class: cls, onclick: linkSheet }, linked() ? '내 기기 연결됨' : '내 기기 연결');
const linkSafe = () => h('p', {}, '내용은 암호화해서 공유 서버에 올라가요. 연결 링크를 가진 사람은 내 여행을 모두 보고 고칠 수 있으니, 내 기기에서만 열어 주세요.');
function startLink(s, first) { L = { s, ok: first, e: {} }; saveLink(); persist(); hubOpen(); if (route[0] === 'home') render(); }
function linkSheet() {
  if (!linked()) {
    const box = h('textarea', { id: 'linkIn', rows: 2, placeholder: '다른 기기에서 복사한 연결 링크' });
    return openSheet(h('h2', {}, '내 기기 연결'), h('p', {}, 'PC와 휴대폰을 한 번만 연결하면 모든 여행이 양쪽에서 똑같이 보여요. 한쪽에서 고치면 다른 쪽도 바로 바뀌어요.'), linkSafe(),
      h('button', { class: 'cta', onclick: () => { startLink(newSecret(), true); linkSheet(); } }, '이 기기에서 연결 시작'),
      h('label', { style: 'margin-top:18px' }, '이미 다른 기기에서 시작했다면', box), h('button', { class: 'cta gray', onclick: () => { const m = box.value.replace(/\s+/g, '').match(/#d=([\w-]+)/); m ? joinLink(m[1]) : toast('연결 링크를 붙여넣어 주세요'); } }, '링크로 연결'));
  }
  const url = linkUrl(), box = h('textarea', { id: 'linkUrl', rows: 2, readonly: true, 'aria-label': '연결 링크' }), qr = h('div', { class: 'qr' }), s = hub?.state || 'wait'; box.value = url; drawQr(qr, url);
  openSheet(h('h2', {}, '내 기기 연결'), h('p', { id: 'linkState', role: 'status', 'data-s': s }, LINK_STATES[s]), h('p', {}, '연결할 휴대폰의 카메라로 아래 그림을 비추거나, 링크를 그 기기에서 열어 주세요.'), qr, box,
    h('p', {}, '아이폰 홈 화면에 추가한 앱은 Safari와 따로 저장돼요. 앱에서도 [내 기기 연결]을 누르고 이 링크를 붙여넣어 주세요.'), linkSafe(),
    h('button', { class: 'cta', onclick: () => copyText(url, box) }, '링크 복사'),
    h('button', { class: 'opt red', onclick: () => { if (!confirm('이 기기의 연결을 끊을까요? 여행은 이 기기에 그대로 남고, 새로 만들거나 삭제한 여행은 더 맞춰지지 않아요. 이미 연결된 여행의 내용은 계속 함께 바뀌어요.')) return; L = null; saveLink(); hubOpen(); sheet.close(); render(); toast('이 기기의 연결을 끊었어요'); } }, '이 기기 연결 끊기'));
}
let qrLoad;
function drawQr(el, text) {
  qrLoad ||= new Promise((ok, no) => { const s = h('script', { src: QR[0], integrity: QR[1], crossorigin: 'anonymous' }); s.onload = ok; s.onerror = () => { qrLoad = null; no(); }; document.head.append(s); });
  qrLoad.then(() => {
    const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    el.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="연결용 QR 코드" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`;
  }).catch(() => { el.hidden = true; });
}
async function joinLink(s) {
  if (loginOn()) { if (signed()) return toast('이제 로그인으로 기기를 맞춰요. 다른 기기에서도 같은 계정으로 로그인해 주세요.'); return loginSheet(); }
  if (!syncOn()) return toast('실시간 공유 서버가 설정되지 않아 연결할 수 없어요');
  if (!SECRET.test(s)) return toast('링크가 잘렸을 수 있어요. 다시 복사해 주세요.');
  if (L?.s === s) return toast('이미 연결된 기기예요');
  toast('연결을 확인하는 중…'); let n = 0;
  try {
    const { url, key } = await roomOf(s), r = await fetch(url, { signal: AbortSignal.timeout(20000) }), all = r.ok && await r.json(); if (!all) throw 0;
    for (const [k, v] of Object.entries(all)) { const o = await unseal(key, k, v.d); if (k !== '_ping' && !o.del) n++; }
  } catch { return toast('연결 정보를 찾지 못했어요. 먼저 연결한 기기의 인터넷과 링크를 확인해 주세요.'); }
  $('#toast').hidden = true; const mine = state.trips.length;
  openSheet(h('h2', {}, '이 기기를 연결할까요?'), h('p', {}, `다른 기기의 여행 ${n}개를 받아와요.${mine ? ` 이 기기에 있는 여행 ${mine}개도 함께 합쳐져요.` : ''}`), h('p', {}, '연결하면 한쪽에서 고치거나 삭제한 내용이 다른 쪽에도 바로 반영돼요. 내가 만든 링크일 때만 연결해 주세요.'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => sheet.close() }, '취소'), h('button', { class: 'cta', id: 'linkOk', onclick: () => { startLink(s, false); sheet.close(); toast('연결했어요'); } }, '연결')));
}
let linkHid = 0;
const hubRevive = force => { if (hub?.url && (force || hub.es?.readyState === 2)) hubStream(hub); };
document.addEventListener('visibilitychange', () => { if (document.hidden) linkHid = Date.now(); else hubRevive(Date.now() - linkHid > 20000); });
addEventListener('online', () => hubRevive(true)); setInterval(() => hubRevive(false), 10000);
addEventListener('storage', e => { if (e.key === LINK_KEY) { const s = L?.s; L = readLink(); if (L?.s !== s) hubOpen(); } }); // 같은 기기의 다른 창
