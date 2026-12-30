'use strict';
/* 구글 로그인, 일행 초대, 일정만 보기.
   계정(users/내 번호/key)에는 link.js가 쓰는 연결 열쇠 하나만 둔다. 같은 계정으로 로그인한 기기는 이 열쇠로 모든 여행을 맞춘다.
   초대한 여행은 열쇠 앞에 ~를 붙여 trips/에 둔다. 서버 규칙이 참여자만 읽고 쓰게 막고, 내용은 여행 열쇠로 암호화한다.
   보기 링크는 일정만 뽑은 사본(views/)을 연다. 가계부, 체크리스트, 메모는 사본에 넣지 않는다. */
const USER_KEY = 'travel-user', TRY_KEY = 'travel-login', CREW_KEY = 'travel-crew';
const loginOn = () => syncOn() && typeof LOGIN !== 'undefined' && !!LOGIN.key && !!LOGIN.client;
const readJson = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, putJson = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { toast('저장 공간이 부족해 로그인 정보를 저장하지 못했어요'); } };
const readMe = () => { const m = readJson(USER_KEY); return m && typeof m.uid === 'string' && typeof m.rt === 'string' ? m : null; };
let me = readMe(), tok = null, tokJob = null, crews = readJson(CREW_KEY) || {}; // me: { uid, name, mail, rt, bad: 다시 로그인해야 함 }
const signed = () => loginOn() && !!me && !me.bad, isTeam = t => t?.room?.[0] === '~', server = () => SYNC_URL.replace(/\/+$/, '');
const wait20 = () => AbortSignal.timeout(20000), denied = r => r.status === 401 || r.status === 403;

/* ---------- 로그인 ---------- */
// 새 창 대신 같은 화면에서 구글로 갔다가 돌아온다. 아이폰 홈 화면 앱은 새 창이 막히기 쉽다.
// 카카오톡 같은 앱 안의 화면에서는 구글이 로그인을 막기도 한다. 그럴 때는 밖의 브라우저로 열게 안내한다.
const inApp = () => /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\/|; ?wv\)/i.test(navigator.userAgent);
function outSheet(join) {
  const url = location.origin + location.pathname + (join ? '#j=' + join : ''), kakao = /KAKAOTALK/i.test(navigator.userAgent), to = /Android/i.test(navigator.userAgent) ? 'Chrome' : 'Safari', box = h('textarea', { id: 'outUrl', rows: 3, readonly: true, 'aria-label': '열 주소' }); box.value = url;
  openSheet(h('h2', {}, `${to}에서 열어 주세요`), h('p', {}, `지금 화면은 다른 앱 안에서 열린 거라 구글 로그인이 막힐 수 있어요. ${to}에서 열면 로그인할 수 있어요.`), box,
    kakao && h('a', { class: 'cta', style: 'margin-top:14px', id: 'outOpen', href: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url) }, '브라우저로 열기'), h('button', { class: kakao ? 'opt mid' : 'cta', style: kakao ? '' : 'margin-top:14px', id: 'outCopy', onclick: () => copyText(url, box) }, '링크 복사'),
    h('p', { class: 'fine' }, `${kakao ? '열리지 않으면 ' : ''}링크를 복사해 ${to} 주소창에 붙여넣어 주세요.`));
}
function login(join) {
  if (inApp()) return outSheet(join);
  const s = { state: newSecret(), nonce: newSecret(), at: Date.now(), join: join || '' }; putJson(TRY_KEY, s);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: LOGIN.client, redirect_uri: new URL('./', location.href.split('#')[0]).href, response_type: 'id_token', scope: 'openid email profile', state: s.state, nonce: s.nonce, prompt: 'select_account' }));
}
const isLoginHash = () => /[#&]state=/.test(location.hash) && /[#&](id_token|error)=/.test(location.hash);
async function finishLogin() {
  const p = new URLSearchParams(location.hash.slice(1)), s = readJson(TRY_KEY); history.replaceState(null, '', location.pathname); putJson(TRY_KEY, null); route = ['home']; add = null; render();
  if (!loginOn() || !s || p.get('state') !== s.state || Date.now() - s.at > 9e5) return toast('로그인을 확인하지 못했어요. 다시 로그인해 주세요.');
  if (p.get('error')) return toast(p.get('error') === 'access_denied' ? '로그인을 취소했어요' : '구글 로그인을 마치지 못했어요. 다시 시도해 주세요.');
  toast('로그인하는 중…');
  try {
    const g = JSON.parse(new TextDecoder().decode(unb64(p.get('id_token').split('.')[1]))); if (g.nonce !== s.nonce || g.aud !== LOGIN.client) throw 0;
    const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + LOGIN.key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: wait20(), body: JSON.stringify({ postBody: new URLSearchParams({ id_token: p.get('id_token'), providerId: 'google.com' }).toString(), requestUri: location.origin, returnSecureToken: true }) });
    if (!r.ok) throw 0; const a = await r.json(); if (me && me.uid !== a.localId) dropAccount();
    me = { uid: a.localId, name: String(a.displayName || g.name || a.email || '나').slice(0, 30), mail: String(a.email || ''), rt: a.refreshToken }; tok = { v: a.idToken, exp: Date.now() + a.expiresIn * 1000 };
    await attach();
  } catch { if (me && !L?.acc) me = null; putJson(USER_KEY, me); render(); return toast('로그인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'); }
  putJson(USER_KEY, me); $('#toast').hidden = true; render(); hubOpen(); await askMerge();
  if (s.join) await joinTeam(s.join); else toast(`${me.name}님, 반가워요`);
}
// 서버에 낼 증표는 한 시간마다 새로 받는다.
async function token(fresh) {
  if (!me || me.bad) throw new Error('로그인 필요'); if (!fresh && tok && tok.exp > Date.now() + 60000) return tok.v;
  return tokJob ||= (async () => {
    const who = me, r = await fetch('https://securetoken.googleapis.com/v1/token?key=' + LOGIN.key, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: who.rt }), signal: wait20() });
    if (me !== who) throw new Error('계정이 바뀜');
    if (r.status === 400) { me.bad = 1; putJson(USER_KEY, me); if (route[0] === 'home') render(); toast('로그인이 풀렸어요. 다시 로그인해 주세요.'); }
    if (!r.ok) throw new Error('증표 받기 실패'); const a = await r.json(); tok = { v: a.id_token, exp: Date.now() + a.expires_in * 1000 };
    if (a.refresh_token && a.refresh_token !== me.rt) { me.rt = a.refresh_token; putJson(USER_KEY, me); } return tok.v;
  })().finally(() => tokJob = null);
}
const withAuth = async (url, q = '', fresh) => `${url}?${q}${q && '&'}auth=${await token(fresh)}`;
const api = async (path, method = 'GET', body) => fetch(await withAuth(`${server()}/${path}.json`, method === 'GET' ? '' : 'print=silent'), { method, body: body === undefined ? undefined : JSON.stringify(body), signal: wait20() });
const apiGet = async path => { const r = await api(path); if (!r.ok) throw new Error(r.status); return r.json(); };
// 계정의 연결 열쇠를 받는다. 처음이면 만들고, 전에 [내 기기 연결]을 썼다면 그 열쇠를 계정에 넣어 연결된 기기까지 이어 간다.
async function attach() {
  const path = `users/${me.uid}/key`; let key = await apiGet(path), first = false;
  if (!key) { key = L?.s || newSecret(); const r = await api(path, 'PUT', key); if (r.ok) first = true; else key = await apiGet(path); }
  if (!SECRET.test(key)) throw 0;
  if (!first && !L) state.trips = state.trips.filter(t => !untouched(t)); // 이미 쓰던 계정이면 이 기기의 새 예시는 넣지 않는다
  if (L?.s === key) L.acc = 1; else L = { s: key, ok: first, e: {}, acc: 1, solo: L ? [] : state.trips.map(t => t.id) };
  saveLink();
}
const solo = id => !!L?.solo?.includes(id); // 이 기기에만 두기로 한 여행
function addSolo(ids) { L.solo = (L.solo || []).filter(id => !ids.includes(id)); for (const id of ids) { const t = tripOf(id), e = L.e[id]; if (t && (!e || e.del)) hubSet(t); } saveLink(); persist(); syncSoon(...ids); if (route[0] === 'home') render(); }
function askMerge() {
  const ex = (L.solo || []).filter(id => tripOf(id) && untouched(tripOf(id))); if (ex.length) addSolo(ex); // 예시만 있을 때는 묻지 않는다
  const ids = (L.solo || []).filter(id => tripOf(id)); if (!ids.length) return Promise.resolve();
  return new Promise(done => {
    openSheet(h('h2', {}, '이 기기의 여행도 넣을까요?'), h('p', {}, `이 기기에 있는 여행 ${ids.length}개를 내 계정에 넣으면 다른 기기에서도 볼 수 있어요. 계정에 있던 여행은 그대로 있어요.`),
      h('button', { class: 'cta', id: 'mergeOk', onclick: () => { addSolo(ids); sheet.close(); } }, ids.length > 1 ? `${ids.length}개 모두 넣기` : '계정에 넣기'), h('button', { class: 'opt mid', onclick: () => sheet.close() }, '이 기기에만 두기'));
    sheet.addEventListener('close', () => done(), { once: true });
  });
}
function dropAccount() { // 계정에 넣은 여행은 이 기기에서 치운다. 계정에는 그대로 남는다
  const keep = new Set(L?.solo || []); [...conns.keys()].forEach(disconnect); L = null; me = null; tok = null; crews = {}; saveLink(); putJson(USER_KEY, null); putJson(CREW_KEY, null);
  state.trips = state.trips.filter(t => keep.has(t.id)); hubOpen(); persist();
}
// 아직 올리지 못한 내용이 있는지 확인하며 모두 올린다.
async function flush() {
  try {
    for (const t of [...state.trips]) { if (solo(t.id)) continue; const c = conns.get(t.id); if (c ? (await push(c), !settled(c, t)) : !await syncOne(t.id)) return false; }
    for (let i = 0; i < 20; i++) { if (!hub?.ready) return false; if (Object.entries(L.e).every(([k, e]) => e.u <= (hub.synced[k] || 0))) return true; hubPush(); await new Promise(r => setTimeout(r, 150)); }
  } catch { /* 올리지 못했다 */ } return false;
}
const settled = (c, t) => !(t.u > (c.synced.trip || 0)) && t.items.every(i => i.cat === 'talk' || i.u <= (c.synced[i.id] || 0));
async function logout(btn) {
  btn.disabled = true; btn.textContent = '저장을 확인하는 중…'; const ok = await flush();
  if (!ok && !confirm('아직 계정에 올리지 못한 내용이 있을 수 있어요. 로그아웃하면 그 내용은 사라져요. 그래도 로그아웃할까요?')) return sheet.close();
  dropAccount(); sheet.close(); if (route[0] === 'home') render(); else back(''); toast('로그아웃했어요');
}

/* ---------- 계정 화면 ---------- */
const G_LOGO = [['#EA4335', 'M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z'], ['#4285F4', 'M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z'], ['#FBBC05', 'M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24s.92 7.540 2.560 10.780z'], ['#34A853', 'M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z']];
const googleBtn = (label, join) => { const s = svg(G_LOGO[0][1]); s.setAttribute('viewBox', '0 0 48 48'); s.replaceChildren(...G_LOGO.map(([c, d]) => { const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('fill', c); return p; })); return h('button', { class: 'gbtn', onclick: () => login(join) }, s, label); };
const face = (name, uid) => h('span', { class: 'face', style: `--c:${PALETTE[[...uid].reduce((a, c) => a + c.codePointAt(0), 0) % 5]}`, 'aria-hidden': 'true' }, [...name][0] || '?');
const accountBtn = cls => signed() ? h('button', { class: 'mebtn', 'aria-label': '내 계정', title: '내 계정', onclick: accountSheet }, face(me.name, me.uid)) : h('button', { class: cls, onclick: () => loginSheet() }, me ? '다시 로그인' : '로그인');
function loginSheet() {
  openSheet(h('h2', {}, '로그인'), h('p', {}, '로그인하면 PC와 휴대폰 어디서나 내 여행이 모두 보여요. 휴대폰을 바꿔도 그대로 남아요.'), googleBtn('Google로 로그인'), h('button', { class: 'opt mid', onclick: () => sheet.close() }, '로그인 없이 계속 쓰기'));
}
function accountSheet() {
  const s = hub?.state || 'wait', left = (L.solo || []).filter(id => tripOf(id));
  openSheet(h('h2', {}, '내 계정'), h('div', { class: 'acct' }, face(me.name, me.uid), h('span', {}, h('b', {}, me.name), h('small', {}, me.mail))), h('p', { id: 'linkState', role: 'status', 'data-s': s }, LINK_STATES[s]), h('p', {}, '다른 기기에서도 같은 계정으로 로그인하면 똑같이 보여요.'),
    left.length > 0 && h('button', { class: 'opt', onclick: () => { addSolo(left); sheet.close(); toast('계정에 넣었어요'); } }, `이 기기에만 있는 여행 ${left.length}개 넣기`), h('button', { class: 'cta gray', onclick: e => logout(e.target) }, '로그아웃'));
}

/* ---------- 일행 초대 ---------- */
const teamPath = async secret => (await roomOf(secret)).url.slice(server().length + 1).replace(/\/recs\.json$/, ''), viewPath = async secret => 'views/' + await hashId('view:' + secret);
const viewKey = async secret => (await roomOf(secret)).key;
async function crewOf(t) { // 참여자, 초대 번호, 보기 열쇠
  const { key } = await roomOf(t.room), p = await teamPath(t.room), [owner, all, invite, vs] = await Promise.all(['owner', 'members', 'invite', 'vs'].map(k => apiGet(`${p}/${k}`))), list = [];
  for (const [uid, m] of Object.entries(all || {})) { let name = '일행'; try { name = String((await unseal(key, 'name', m.n)).n).slice(0, 30) || name; } catch { /* 이름을 읽지 못하면 '일행'으로 둔다 */ } list.push({ uid, name }); }
  list.sort((a, b) => (b.uid === owner) - (a.uid === owner)); crews[t.id] = { o: owner, m: list.map(x => [x.uid, x.name]) }; putJson(CREW_KEY, crews);
  return { owner, list, invite, view: vs ? (await unseal(key, 'vs', vs)).s : '' };
}
const crewSoon = t => crewOf(t).then(() => route[0] === 'home' && !sheet.open && render()).catch(() => {});
// 첫 화면을 열거나 앱으로 돌아오면 참여자를 새로 받는다. 만든 사람에게도 나중에 들어온 일행이 보인다. 한 여행은 20초에 한 번만 받는다.
const crewAt = {};
async function crewFresh() {
  if (route[0] !== 'home' || document.hidden || !signed()) return; const uid = me.uid, l = state.trips.filter(t => isTeam(t) && Date.now() - (crewAt[uid + t.id] || 0) > 20000); if (!l.length) return;
  l.forEach(t => crewAt[uid + t.id] = Date.now()); const see = () => JSON.stringify(l.map(t => crews[t.id])), was = see(); await Promise.allSettled(l.map(crewOf));
  if (me?.uid === uid && see() !== was && route[0] === 'home' && !sheet.open) render();
}
document.addEventListener('visibilitychange', () => crewFresh());
function crewFaces(t) { // 첫 화면 카드의 '민수님과 함께', 여럿이면 '민수님 외 2명과 함께'
  const c = isTeam(t) && signed() && crews[t.id], other = c ? c.m.filter(x => x[0] !== me.uid) : []; if (!other.length) return null;
  return h('span', { class: 'faces' }, c.m.slice(0, 3).map(([uid, n]) => face(n, uid)), h('small', {}, `${other[0][1].length > 12 ? other[0][1].slice(0, 12) + '…' : other[0][1]}님${other.length > 1 ? ` 외 ${other.length - 1}명과` : '과'} 함께`));
}
async function startTeam(t) {
  const secret = '~' + newSecret(), invite = newSecret(), view = newSecret(), { key } = await roomOf(secret), p = await teamPath(secret), v = await viewPath(view);
  const r = await api('', 'PATCH', { [`${p}/owner`]: me.uid, [`${p}/members/${me.uid}`]: { n: await seal(key, 'name', { n: me.name }), c: invite }, [`${p}/invite`]: invite, [`${p}/view`]: v.slice(6), [`${p}/vs`]: await seal(key, 'vs', { s: view }), [v]: await viewBody(t, view, p) });
  if (!r.ok) throw new Error(r.status);
  const T = tripOf(t.id); if (!T) throw new Error('없어진 여행'); disconnect(T.id); T.room = secret; if (L.solo) L.solo = L.solo.filter(x => x !== T.id); hubSet(T); persist();
  if (curTrip() === T) connect(T); else syncSoon(T.id); return crewOf(T);
}
const invLink = (t, c) => `${LOCAL ? SITE : location.origin + location.pathname}#j=${t.room.slice(1)}${c.invite}${c.view}${b64(new TextEncoder().encode(me.name))}`, viewLink = c => `${LOCAL ? SITE : location.origin + location.pathname}#v=${c.view}`;
async function sendLink(url, title) {
  if (navigator.share && !wide.matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  const box = $('#shareUrl'); box.value = url; try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 일행에게 붙여넣어 보내 주세요.'); } catch { box.hidden = false; box.select(); toast('자동 복사가 막혔어요. 선택된 링크를 직접 복사해 주세요.'); }
}
async function teamSheet() {
  const t = curTrip(), copy = h('button', { class: 'opt', onclick: copySheet }, '지금 일정만 사본으로 보내기');
  if (!signed()) return openSheet(h('h2', {}, 'Together'), h('p', {}, '로그인하면 일행을 초대해 이 여행을 같이 고칠 수 있어요. 초대할 여행만 보이고, 내 다른 여행은 보이지 않아요.'), googleBtn('Google로 로그인'), copy);
  const box = h('textarea', { id: 'shareUrl', rows: 3, readonly: true, hidden: true, 'aria-label': '초대 링크' }), body = h('div', { id: 'crew' }), id = t.id;
  const lead = (kids, mine) => [h('h2', {}, 'Together'), ...(mine ? [h('button', { class: 'cta', id: 'invite', onclick: kids.invite }, '초대 링크 보내기'), h('p', { class: 'under' }, '받은 일행이 로그인하고 참여하면 같이 고칠 수 있어요.')] : [h('p', {}, '초대는 이 여행을 만든 사람이 할 수 있어요.')]), box];
  const busy = fn => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch { toast('서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); } b.disabled = false; };
  const people = c => [h('h3', {}, `참여 중 ${c.list.length}명`), c.list.map(m => h('div', { class: 'mem' }, face(m.name, m.uid), h('span', {}, h('b', {}, m.name + (m.uid === me.uid ? ' (나)' : '')), h('small', {}, m.uid === c.owner ? '만든 사람' : '같이 고치는 중')), c.owner === me.uid && m.uid !== me.uid && h('button', { onclick: () => kickSheet(t, m) }, '내보내기')))];
  const draw = c => { const mine = c.owner === me.uid; openSheet(lead({ invite: () => sendLink(invLink(tripOf(id), c), t.name) }, mine), h('div', { id: 'crew' }, people(c)), mine && h('button', { class: 'opt', onclick: () => sendLink(viewLink(c), t.name) }, '보기 링크 보내기', h('span', {}, '로그인 없이 일정만')),
    mine && h('button', { class: 'opt', onclick: busy(async () => { if (!confirm('링크를 새로 바꿀까요? 이미 보낸 초대 링크와 보기 링크는 더 열리지 않아요. 참여 중인 일행은 그대로예요.')) return; await rotate(t); toast('링크를 새로 바꿨어요'); if (sheet.open) draw(await crewOf(t)); }) }, '링크 새로 바꾸기', h('span', {}, '옛 링크는 막혀요')),
    copy, !mine && h('button', { class: 'opt red', onclick: busy(() => leave(t)) }, '이 여행에서 나가기')); };
  if (!isTeam(t)) { // 처음 초대할 때 비로소 공유 자리를 만든다
    const start = then => busy(async () => { const c = await startTeam(t); if (!sheet.open) return; draw(c); await then(c); });
    return openSheet(lead({ invite: start(c => sendLink(invLink(tripOf(id), c), t.name)) }, true), h('div', { id: 'crew' }, people({ owner: me.uid, list: [me] })), h('button', { class: 'opt', onclick: start(c => sendLink(viewLink(c), t.name)) }, '보기 링크 보내기', h('span', {}, '로그인 없이 일정만')), copy);
  }
  body.append(h('p', {}, '참여자를 불러오는 중…')); openSheet(h('h2', {}, 'Together'), body);
  try { const c = await crewOf(t); if (sheet.open && body.isConnected) draw(c); } catch { if (body.isConnected) body.replaceChildren(h('p', { class: 'err' }, '참여자를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'), copy); checkLost(id); }
}
async function rotate(t, out) { // 초대와 보기 링크를 한 번에 바꾼다. out: 함께 내보낼 사람
  const { key } = await roomOf(t.room), p = await teamPath(t.room), old = await apiGet(`${p}/view`), view = newSecret(), v = await viewPath(view);
  const r = await api('', 'PATCH', { [`${p}/invite`]: newSecret(), [`${p}/view`]: v.slice(6), [`${p}/vs`]: await seal(key, 'vs', { s: view }), [v]: await viewBody(t, view, p), ...(old ? { ['views/' + old]: null } : {}), ...(out ? { [`${p}/members/${out}`]: null } : {}) });
  if (!r.ok) throw new Error(r.status);
}
function kickSheet(t, m) {
  openSheet(h('h2', {}, `${m.name}님을 내보낼까요?`), h('p', {}, `이 여행이 ${m.name}님 목록에서 사라지고, 더는 새 내용을 보거나 고칠 수 없어요. ${m.name}님이 넣은 일정은 그대로 남아요.`), h('p', {}, '초대 링크와 보기 링크도 새로 바뀌어요.'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: teamSheet }, '취소'), h('button', { class: 'cta bad', id: 'kickOk', onclick: async e => { e.target.disabled = true; try { await rotate(t, m.uid); toast(`${m.name}님을 내보냈어요`); teamSheet(); } catch { e.target.disabled = false; toast('내보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'); } } }, '내보내기')));
}
function forget(id) { const t = tripOf(id); disconnect(id); hubDrop(id); state.trips = state.trips.filter(x => x.id !== id); delete crews[id]; putJson(CREW_KEY, crews); persist(); return t; }
async function leave(t) {
  if (!confirm(`'${t.name}' 여행에서 나갈까요? 내 목록에서 사라지고, 다시 들어오려면 초대 링크가 필요해요. 내가 넣은 일정은 남아요.`)) return;
  const r = await api(`${await teamPath(t.room)}/members/${me.uid}`, 'DELETE'); if (!r.ok) throw new Error(r.status); forget(t.id); sheet.close(); back(''); toast('여행에서 나왔어요');
}
// 서버가 거절했을 때, 로그인 문제가 아니라 정말 내보내진 것인지 확인한 뒤에만 목록에서 뺀다.
const losing = new Set();
async function checkLost(id) {
  const t = tripOf(id), room = t?.room || L?.e[id]?.room; if (room?.[0] !== '~' || !signed() || losing.has(id)) return; losing.add(id);
  try {
    await token(true); const mine = await api(`users/${me.uid}/key`), team = await api(`${await teamPath(room)}/owner`);
    if (mine.ok && await mine.json() === L?.s && denied(team) && (tripOf(id)?.room || L.e[id]?.room) === room) { const name = forget(id)?.name; if (name) { if (route[1] === id) { if (sheet.open) sheet.close(); back(''); } else if (route[0] === 'home') render(); toast(`'${name.slice(0, 20)}' 여행 참여가 끝났어요`); } }
  } catch { /* 다음에 다시 확인한다 */ } losing.delete(id);
}
const parseInvite = s => { const m = String(s).match(/^([\w-]{22})([\w-]{22})([\w-]{22})([\w-]*)$/); if (!m) return null; let by = ''; try { by = new TextDecoder().decode(unb64(m[4])).slice(0, 30); } catch { /* 이름 없이 연다 */ } return { room: '~' + m[1], code: m[2], view: m[3], by }; };
async function openInvite(s) {
  const v = parseInvite(s); if (!v) return toast('초대 링크가 잘렸을 수 있어요. 다시 받아 주세요.'); if (!loginOn()) return toast('아직 초대를 받을 수 없는 버전이에요. 앱을 새로 열어 주세요.');
  const had = state.trips.find(t => t.room === v.room); if (had) return go('trip/' + had.id);
  let t; toast('여행을 불러오는 중…'); try { t = await loadView(v.view); } catch { return toast('여행을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  if (!t) return toast('초대 링크가 바뀌었거나 없어졌어요. 새 링크를 받아 주세요.'); $('#toast').hidden = true; try { sessionStorage.setItem('join-' + v.view, s); } catch { /* 보기 화면에서 바로 참여하는 단추만 빠진다 */ }
  openSheet(h('p', {}, v.by ? `${v.by}님이 여행에 초대했어요` : '여행에 초대받았어요'), h('div', { class: 'big' }, t.name), h('p', {}, `${period(t.start, dayCount(t))} · 장소 ${live(t).filter(isPlace).length}곳`),
    signed() ? h('button', { class: 'cta', id: 'joinOk', onclick: () => { sheet.close(); joinTeam(s); } }, '참여하기') : googleBtn('Google로 로그인하고 참여', s), h('button', { class: 'opt mid', onclick: () => { sheet.close(); go('view/' + v.view); } }, signed() ? '참여하지 않고 일정만 보기' : '로그인 없이 일정만 보기'),
    h('p', { class: 'fine' }, '참여하면 이 여행이 내 모든 기기에 보여요. 일행에게는 내 이름만 보이고, 내 다른 여행은 보이지 않아요.'));
}
async function joinTeam(s) {
  const v = parseInvite(s); if (!v || !signed()) return toast('초대 링크를 다시 열어 주세요'); toast('참여하는 중…');
  try {
    const { url, key } = await roomOf(v.room), p = await teamPath(v.room), r = await api(`${p}/members/${me.uid}`, 'PUT', { n: await seal(key, 'name', { n: me.name }), c: v.code });
    if (denied(r)) return toast('초대 링크가 바뀌었거나 없어졌어요. 새 링크를 받아 주세요.'); if (!r.ok) throw 0;
    const q = await fetch(await withAuth(url), { signal: wait20() }); if (!q.ok) throw 0; const t = await openRecords(key, await q.json()); t.room = v.room;
    const old = tripOf(t.id); if (old) { disconnect(old.id); mergeInto(old, t); } else state.trips.push(t);
    if (L.solo) L.solo = L.solo.filter(x => x !== t.id); hubSet(tripOf(t.id)); persist(); crewSoon(t); go('trip/' + t.id); toast('여행에 참여했어요. 이제 같이 고칠 수 있어요.');
  } catch { toast('참여하지 못했어요. 인터넷 연결을 확인하고 링크를 다시 열어 주세요.'); }
}

/* ---------- 일정만 보기 ---------- */
const VIEW_KEYS = ['id', 'cat', 'day', 'order', 'name', 'time', 'from', 'to', 'end', 'lat', 'lng'];
const viewOf = t => ({ name: t.name, start: t.start, days: t.days, cities: t.cities, items: live(t).filter(i => isPlace(i) || i.cat === 'flight').sort((a, b) => a.day - b.day || a.order - b.order || (a.id < b.id ? -1 : 1)).map(i => Object.fromEntries(VIEW_KEYS.filter(k => i[k] != null && i[k] !== '').map(k => [k, i[k]]))) });
const viewBody = async (t, secret, p, u = 0) => ({ r: p.slice(6), u: Math.max(Date.now(), u + 1), d: await seal(await viewKey(secret), 'view', viewOf(t)) });
// 고치거나 받은 내용이 있으면 잠시 뒤 사본을 맞춘다. 이미 같으면 쓰지 않는다.
const viewT = new Map();
function viewSoon(t, remote) { if (!isTeam(t) || !signed()) return; clearTimeout(viewT.get(t.id)); viewT.set(t.id, setTimeout(() => { viewT.delete(t.id); putView(t.id).catch(() => {}); }, remote ? 4000 + Math.random() * 4000 : 1200)); }
async function putView(id) {
  const t = tripOf(id); if (!isTeam(t)) return; const { key } = await roomOf(t.room), p = await teamPath(t.room), vs = await apiGet(`${p}/vs`); if (!vs) return;
  const { s } = await unseal(key, 'vs', vs), path = await viewPath(s), k = await viewKey(s), old = await apiGet(path);
  if (old) try { if (JSON.stringify(await unseal(k, 'view', old.d)) === JSON.stringify(viewOf(t))) return; } catch { /* 읽지 못하면 새로 쓴다 */ }
  await api(path, 'PUT', await viewBody(t, s, p, old?.u));
}
async function openView(secret, rec) { if (!rec) return null; const o = await unseal(await viewKey(secret), 'view', rec.d); return clean({ ...o, id: 'view', u: 0, items: o.items.map(i => ({ ...i, u: 0 })) }); }
async function loadView(secret) { const r = await fetch(`${server()}/${await viewPath(secret)}.json`, { signal: wait20() }); if (!r.ok) throw 0; return openView(secret, await r.json()); }
let viewing = null; // { s: 보기 열쇠, t: 여행, gone }
function closeView() { viewing?.es?.close(); viewing = null; }
async function startView(secret) {
  closeView(); const v = viewing = { s: secret, t: null, gone: '' }; if (!SECRET.test(secret) || !syncOn()) { v.gone = '링크가 잘렸을 수 있어요. 다시 받아 주세요.'; return; }
  const url = `${server()}/${await viewPath(secret)}.json`; if (viewing !== v) return; let q = Promise.resolve(); v.es = new EventSource(url);
  const show = () => { if (viewing !== v || route[0] !== 'view') return; if (sheet.open) later = true; else render(); };
  const on = e => { const m = JSON.parse(e.data); if (m.path !== '/') return; q = q.then(async () => { try { const t = await openView(secret, e.type === 'patch' ? null : m.data); v.t = t; v.gone = t ? '' : '이 링크는 더 열 수 없어요. 새 링크를 받아 주세요.'; } catch { v.gone = '일정을 읽지 못했어요. 링크를 다시 받아 주세요.'; } show(); }); };
  v.es.addEventListener('put', on); v.es.onerror = () => { if (!v.t && !v.gone) { v.gone = '일정을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; show(); } };
}
function viewJoin() { let s; try { s = sessionStorage.getItem('join-' + viewing.s); } catch { /* 없음 */ } return s && loginOn() && (signed() ? h('button', { onclick: () => joinTeam(s) }, '참여하기') : h('button', { onclick: () => login(s) }, '로그인하고 참여')); }
const viewBar = () => h('div', { class: 'ro' }, h('span', {}, '일정만 보는 중이에요'), viewJoin());
function viewPlace(i) {
  if (wide.matches) { day = i.day; return focusPlace(i); } const x = dt(viewing.t.start, i.day);
  openSheet(h('h2', {}, i.name), h('p', { class: 'meta' }, [`day ${i.day + 1} · ${md(x)}/${wd(x)}`, i.time, CATS[i.cat][0]].filter(Boolean).join(' · ')), hasLoc(i) ? wayBtn(viewing.t, i, 'cta', '길찾기') : h('p', {}, '위치가 없는 장소라 길찾기를 열 수 없어요.'));
}
function viewScreen(t) {
  if (!t || viewing.gone) return [[h('div', { class: 'bar' }, h('span', { class: 't' }, homeBtn())), h('div', { class: 'wrap home' }, h('div', { class: 'none', role: 'status' }, viewing?.gone || '일정을 불러오는 중…'))], null];
  const pc = wide.matches, host = h('div', { class: 'host' }), now = todayIdx(t);
  if (!pc && route[2] === 'map') { const ps = places(t, day);
    return [[bar('view/' + route[1], h('span', { class: 't' }, h('b', {}, t.name), h('small', {}, period(t.start, dayCount(t))))), h('div', { class: 'full' }, host, locBtn()), h('div', { class: 'chips' }, dayChips(t, d => { day = d; focusId = null; render(); })),
      h('div', { class: 'cards' }, ps.length ? ps.map(({ i, no }) => h('div', { class: 'pc', 'data-pc': i.id }, h('span', { class: 'thumb', style: catColor(i.cat) }, svg(CATS[i.cat][2])), h('span', { class: 't' }, h('b', {}, `${no}. ${i.name}`), h('small', {}, [i.time, CATS[i.cat][0]].filter(Boolean).join(' · '))), hasLoc(i) && wayBtn(t, i, 'round', svg(ICON.route)))) : h('div', { class: 'none' }, '이 날은 적어 둔 장소가 없어요'))], host]; }
  const secs = [...Array(dayCount(t)).keys()].map(d => {
    const x = dt(t.start, d), list = dayItems(t, d), out = []; let no = 0, prev = null;
    list.forEach((i, k) => {
      const air = i.cat === 'flight', num = h('span', { class: 'no' + (air ? ' air' : ''), style: air ? '' : catColor(i.cat) }, air ? svg(ICON.plane) : String(++no)), sub = air ? flightLine(i) || '항공편' : [i.time, CATS[i.cat][0]].filter(Boolean).join(' · ');
      if (!air) { if (prev && hasLoc(prev) && hasLoc(i)) out.push(h('a', { class: 'dist', href: routeUrl(prev, i), target: '_blank', rel: 'noopener', title: '직선거리 · 누르면 길찾기' }, dist(prev, i))); prev = i; }
      const text = [h('b', {}, i.name), h('small', {}, sub)], card = kids => air ? h('div', { class: 'card' }, kids) : h('button', { class: 'card', 'aria-label': `${i.name} 보기`, onclick: () => viewPlace(i) }, kids);
      out.push(pc ? h('div', { class: 'it', 'data-it': i.id }, card([num, h('span', { class: 'tx' }, text)])) : h('div', { class: 'it' + (k ? '' : ' first') + (k === list.length - 1 ? ' last' : ''), 'data-it': i.id }, num, card(text)));
    });
    const label = [`day ${d + 1}`, h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('em', {}, '오늘')];
    return pc ? h('section', { class: 'day' + (d === day ? ' on' : ''), 'data-day': d }, h('div', { class: 'dh' }, h('button', { class: 'd', title: '누르면 이 날의 지도', onclick: () => { jump(d); document.querySelectorAll('.board .day').forEach(e => e.classList.toggle('on', +e.dataset.day === d)); } }, h('b', {}, label[0]), label.slice(1), h('small', {}, no ? no + '곳' : ''))), h('div', { class: 'items' }, out, !list.length && h('p', { class: 'nil' }, '적어 둔 일정이 없어요')))
      : h('section', { class: 'day', 'data-day': d }, h('div', { class: 'dayh' }, h('h2', { class: 'd' }, label)), out, !list.length && h('p', { class: 'none', style: 'padding:0 20px' }, '적어 둔 일정이 없어요'));
  });
  if (pc) return [[viewBar(), h('div', { class: 'tool' }, h('span', { class: 'stat' }, `${dayCount(t)}일 · 장소 ${live(t).filter(isPlace).length}곳`)), h('div', { class: 'board' }, secs)], null];
  return [[h('div', { class: 'bar' }, h('span', { class: 't' }, homeBtn()), icon('map', '지도로 보기', () => go(`view/${route[1]}/map`))), viewBar(),
    h('div', { class: 'scroll', style: 'position:relative' }, h('div', { class: 'head' }, h('h1', {}, t.name), h('p', {}, period(t.start, dayCount(t)))), h('div', { class: 'strip' }, h('div', { class: 'smap' }, host, h('button', { class: 'open', 'aria-label': '지도 크게 보기', onclick: () => go(`view/${route[1]}/map`) }, svg(ICON.expand))), dayBar(t)), secs, h('div', { style: 'height:30vh' }))], host];
}
addEventListener('storage', e => { if (e.key === USER_KEY) { const was = me?.uid; me = readMe(); tok = null; if (me?.uid !== was && !sheet.open) render(); } if (e.key === CREW_KEY) crews = readJson(CREW_KEY) || {}; });
