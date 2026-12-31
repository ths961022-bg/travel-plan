'use strict';
/* 예전 주소에서 새 주소로 옮기기.
   저장 공간은 주소마다 따로라서, 예전 주소에 있던 여행을 새 주소의 # 뒤에 실어 보낸다. # 뒤는 서버로 가지 않는다.
   예전 주소에 있던 여행은 지우지 않는다. 두 번 옮겨도 장소마다 나중에 고친 쪽이 남는다. */
const OLD = location.hostname === 'ths961022-bg.github.io', LATER_KEY = 'travel-later';
const baseUrl = () => OLD ? SITE : location.origin + location.pathname; // 예전 주소에서 만든 링크도 새 주소로 보낸다
const LINK_HASH = /^#[trdjv]=[\w-]+$/;
const fromLogin = isLoginHash(); // 구글 로그인에서 돌아온 때에는 안내를 띄우지 않는다
let staying = '', leaving = false;
// 예전 주소로 받은 링크를 연다. 이 기기에 여행이 없거나 보기 링크면 묻지 않고 넘어간다.
function moveLink() {
  const link = location.hash; if (!OLD || staying === link) { staying = ''; return false; }
  if (link.startsWith('#v=') || !state.trips.some(t => !untouched(t))) { leaving = true; location.replace(SITE + link); return true; }
  history.replaceState(null, '', location.pathname); route = ['home']; add = null; render(); moveSheet(link); return true;
}
function moveNotice() {
  if (!OLD || sheet.open || leaving || fromLogin) return; try { if (sessionStorage.getItem(LATER_KEY)) return; } catch { /* 매번 보여 준다 */ }
  moveSheet('');
}
function moveSheet(link) {
  const mine = () => state.trips.filter(t => !untouched(t)), acc = loginOn() && !!me, own = acc ? mine().filter(t => solo(t.id)) : mine(); let going = false;
  const cta = h('button', { class: 'cta', id: 'moveGo', onclick: async () => {
    if (going) return; going = true; cta.disabled = true; cta.textContent = '옮기는 중…';
    try {
      // 로그인했으면 여행은 계정에 있다. 아직 올리지 못한 것이 있을 때만 함께 싣는다.
      const up = acc && await Promise.race([flush(), new Promise(r => setTimeout(r, 6000, false))]);
      const trips = mine().filter(t => !up || solo(t.id)).map(t => { const { room, ...o } = t; return isTeam(t) || acc ? o : t; });
      const url = SITE + '#m=' + await encode({ trips, ...(acc ? { acc: 1 } : {}), ...(link ? { next: link } : {}) });
      if (url.length > 1e6) throw 0; location.assign(url);
    } catch { toast('여행이 많아 한 번에 옮기지 못했어요. 로그인한 뒤 새 주소에서 같은 계정으로 로그인해 주세요.'); }
    going = false; cta.disabled = false; cta.textContent = '새 주소로 가기';
  } }, own.length ? '여행 가지고 새 주소로 가기' : '새 주소로 가기');
  openSheet(h('h2', {}, '주소가 바뀌었어요'), h('p', {}, '여행이야기가 새 주소로 옮겼어요. ' + (own.length ? `이 기기에 있는 여행 ${own.length}개도 함께 옮겨 드려요.` : acc ? '새 주소에서 같은 계정으로 로그인하면 여행이 그대로 보여요.' : '앞으로는 새 주소에서 열어 주세요.')),
    cta, h('button', { class: 'cta gray', style: 'margin-top:8px', id: 'moveLater', onclick: () => sheet.close() }, '나중에'),
    h('p', { class: 'fine' }, acc && own.length ? '계정에 있는 여행은 새 주소에서 같은 계정으로 로그인하면 보여요.' : '홈 화면이나 PC에 앱으로 두었다면 새 주소에서 다시 추가해 주세요.'));
  sheet.addEventListener('close', () => { // 나중에 옮기면 이번에는 예전 주소에서 그대로 쓴다
    try { sessionStorage.setItem(LATER_KEY, '1'); } catch { /* 다음에 다시 묻는다 */ }
    if (link && !going) { staying = link; location.hash = link; }
  }, { once: true });
}
// 새 주소: 예전 주소에서 싣고 온 여행을 넣는다.
async function openMoved(s) {
  let o; try { o = await unpack(s); } catch { return toast('여행을 옮기지 못했어요. 예전 주소에서 다시 눌러 주세요.'); }
  const trips = []; for (const t of (Array.isArray(o?.trips) ? o.trips : []).slice(0, 300)) try { trips.push(clean(t)); } catch { /* 읽지 못한 여행은 뺀다 */ }
  const lost = (Array.isArray(o?.trips) ? o.trips.length : 0) - trips.length, link = LINK_HASH.test(o?.next) ? o.next : '';
  const then = () => { if (link) location.hash = link; else if (o?.acc && loginOn() && !signed()) loginSheet(); };
  if (!trips.length) { if (lost) return toast('여행을 옮기지 못했어요. 예전 주소에서 다시 눌러 주세요.'); return then(); }
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  openSheet(h('h2', {}, `여행 ${trips.length}개를 가져왔어요`), h('ul', { class: 'mvl' }, trips.slice(0, 8).map(t => h('li', {}, h('b', {}, t.name), ' ', period(t.start, t.days))), trips.length > 8 && h('li', {}, `외 ${trips.length - 8}개`)),
    h('p', {}, '내가 쓰던 예전 주소에서 온 것이 맞으면 넣어 주세요.'), lost > 0 && h('p', { class: 'err' }, `읽지 못한 여행 ${lost}개는 예전 주소에 그대로 있어요.`),
    h('button', { class: 'cta', id: 'movedOk', onclick: () => {
      state.trips = state.trips.filter(t => !untouched(t) || trips.some(x => x.id === t.id));
      for (const t of trips) { const k = tripOf(t.id); if (!k) { state.trips.push(t); hubSet(t); } else { if (k.room) delete t.room; mergeInto(k, t); } }
      persist(); sheet.close(); render(); toast(`여행 ${trips.length}개를 넣었어요`); then();
    } }, '이 기기에 넣기'), h('button', { class: 'opt mid', onclick: () => sheet.close() }, '넣지 않기'),
    iphone && h('p', { class: 'fine' }, '아이폰은 홈 화면 앱과 Safari가 따로 저장돼요. 홈 화면에 둘 거라면 로그인해 주세요. 앱에서도 같은 여행이 보여요.'));
}
