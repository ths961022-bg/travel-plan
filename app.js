'use strict';
const KEY = 'travel-plan-v1';
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const wide = matchMedia('(min-width:900px)');
// 분류별 색: 숙소 청록, 관광·쇼핑·교통 보라, 맛집 빨강
const CATS = {
  see: ['관광', '--see', 'M6 21V4m0 0h11l-2 4 2 4H6'], eat: ['맛집', '--eat', 'M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11M17 3c-2 1-3 4-3 7h3m0-7v18'],
  stay: ['숙소', '--stay', 'M5 21V4h14v17M3 21h18M9 8h2m2 0h2M9 12h2m2 0h2m-5 9v-4h4v4'], shop: ['쇼핑', '--see', 'M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2'],
  move: ['교통', '--see', 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8 21l1.500-4m6.500 4-1.500-4']
};
const catColor = c => c === 'air' ? '--c:var(--blue)' : `--c:var(${(CATS[c] || CATS.see)[1]})`;
const ICON = { pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', jet: 'M21 16v-2l-8-5V3.500a1.500 1.500 0 0 0-3 0V9l-8 5v2l8-2.500V19l-2 1.500V22l3.500-1 3.500 1v-1.500L13 19v-5.500z', back: 'M20 12H4m7-7-7 7 7 7', share: 'M12 15V3m-4 4 4-4 4 4M4 13v7h16v-7', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14',
  menu: 'M4 6h16M4 12h16M4 18h16', plane: 'M3 13l18-9-6 17-4-7zM11 14l10-10', down: 'M5 9l7 7 7-7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 5 5', route: 'M9 21V9h9m-4-4 4 4-4 4M9 9V4',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v5m0 10v5M2 12h5m10 0h5', grip: 'M5 9h14M5 15h14', expand: 'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7', up: 'M6 15l6-6 6 6' };
function svg(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e[k] = v; else if (k === 'style') e.style.cssText = v;
    else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return e;
}
const icon = (name, label, onclick, cls = '') => h('button', { class: 'ico ' + cls, 'aria-label': label, onclick }, svg(ICON[name]));
// 글 속의 주소를 눌러 새 창으로 연다. 카드는 전체가 버튼이라(inCard) a 대신 span을 쓴다.
const openUrl = (e, u) => { e.stopPropagation(); e.preventDefault(); window.open(u, '_blank', 'noopener'); };
const links = (s, inCard) => String(s ?? '').split(/(https?:\/\/[^\s<>"'가-힣]*[^\s<>"'가-힣.,;:!?)\]}])/).map((x, k) => k % 2 === 0 ? x : inCard ? h('span', { class: 'lnk', title: '새 창으로 열기', onclick: e => openUrl(e, x), ondblclick: e => e.stopPropagation() }, x) : h('a', { class: 'lnk', href: x, target: '_blank', rel: 'noopener noreferrer' }, x));
let toastTimer;
function toast(m, act) { // act: [버튼 글자, 누르면 할 일]
  const e = $('#toast'); e.replaceChildren(h('span', {}, m), ...(act ? [h('button', { onclick: () => { e.hidden = true; act[1](); } }, act[0])] : [])); e.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.hidden = true, act ? 7000 : 3500);
}

/* ---------- 데이터 ---------- */
// 받은 자료는 믿지 않고 형식과 길이를 다시 맞춘다.
function clean(t) {
  const str = (v, n) => String(v ?? '').slice(0, n), num = v => typeof v === 'number' && Number.isFinite(v) ? v : 0;
  const geo = o => Number.isFinite(o.lat) && Number.isFinite(o.lng) && Math.abs(o.lat) <= 90 && Math.abs(o.lng) <= 180;
  if (!t || typeof t !== 'object' || !/^[a-z0-9]{1,40}$/.test(t.id) || !Array.isArray(t.items) || !/^\d{4}-\d{2}-\d{2}$/.test(t.start) || isNaN(Date.parse(t.start))) throw new Error('형식 오류');
  const stamp = v => Math.min(num(v), Date.now() + 864e5), id = v => /^[a-z0-9]{1,40}$/.test(v) ? v : '', hm = v => /^\d\d:\d\d$/.test(v) ? v : '', ymd = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : '';
  return { id: t.id, name: str(t.name, 60) || '이름 없는 여행', start: t.start, days: Math.min(60, Math.max(1, Math.trunc(num(t.days)))), u: stamp(t.u), ...(/^~?[\w-]{22}$/.test(t.room) ? { room: t.room } : {}), ...(typeof t.bud === 'number' && t.bud >= 0 && t.bud < 1e13 ? { bud: Math.round(t.bud) } : {}), ...(t.lock === 1 || t.lock === 0 ? { lock: t.lock } : {}),
    cities: (Array.isArray(t.cities) ? t.cities : []).slice(0, 20).filter(c => c && geo(c)).map(c => ({ name: str(c.name, 60), lat: c.lat, lng: c.lng })),
    items: t.items.slice(0, 5000).filter(i => i && /^[a-z0-9]{1,40}$/.test(i.id)).map(i => {
      const o = { id: i.id, u: stamp(i.u) }; if (i.del) return { ...o, del: 1 };
      const cat = ['memo', 'flight'].includes(i.cat) || EXTRA.has(i.cat) || Object.hasOwn(CATS, i.cat) ? i.cat : 'see';
      Object.assign(o, { cat, day: Math.min(59, Math.max(cat === 'cost' ? -1 : 0, Math.trunc(num(i.day)))), order: num(i.order), name: str(i.name, 100) || '이름 없음', time: hm(i.time), memo: str(i.memo, 1000) });
      if (cat === 'flight') Object.assign(o, { from: str(i.from, 30), to: str(i.to, 30), end: hm(i.end), ...(/^[A-Z]{3}$/.test(i.fa) ? { fa: i.fa } : {}), ...(/^[A-Z]{3}$/.test(i.ta) ? { ta: i.ta } : {}) }); // fa, ta: 출발·도착 공항 코드
      if (str(i.code, 40).trim()) o.code = str(i.code, 40); if (/^https?:\/\/[^\s]+$/i.test(i.url) && i.url.length <= 1100) o.url = i.url; // 예약번호와 바우처 링크
      if (cat === 'book') o.kind = Object.hasOwn(BK, i.kind) ? i.kind : 'etc';
      if (cat === 'wish') o.kind = Object.hasOwn(CATS, i.kind) ? i.kind : 'see';
      if (cat === 'check') o.done = !!i.done;
      if (cat === 'talk') Object.assign(o, { by: id(i.by), at: stamp(i.at) });
      if (cat === 'cost') Object.assign(o, { amt: Math.max(0, num(i.amt)), cur: Object.hasOwn(CURS, i.cur) ? i.cur : 'KRW', rate: num(i.rate) > 0 ? i.rate : 1, type: Object.hasOwn(COST, i.type) ? i.type : 'etc', payer: id(i.payer), who: (Array.isArray(i.who) ? i.who : []).map(id).filter(Boolean).slice(0, 50), date: ymd(i.date), detail: str(i.detail, 100), done: !!i.done });
      if (/^[\w-]{10,300}$/.test(i.pid)) Object.assign(o, { pid: i.pid, gt: stamp(i.gt) }); // 구글 장소 번호와 좌표를 받은 때
      if (geo(i) && !(o.pid && Date.now() - o.gt > 30 * 864e5)) { o.lat = i.lat; o.lng = i.lng; }
      if (!o.pid && /^(0|[\w-]{10,300})$/.test(i.gid) && /^-?[\d.]+,-?[\d.]+@4\w*$/.test(i.gl)) { o.gid = i.gid; o.gl = i.gl; } return o; // gid: 길찾기용 장소 번호('0'은 찾아봤지만 없음), gl: 그 번호를 찾은 자리. 끝의 @4는 찾는 방식의 판 번호라 방식을 바꾸면 올려서 옛 번호를 버리고, 그 뒤 글자는 이름 표시라 이름을 고치면 다시 찾는다 // 구글 좌표는 30일까지만 둔다
    }) };
}
let state = { trips: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) state = { trips: s.trips.map(clean) }; for (const x of state.trips) if (x.id === 'example5days' && x.name === '예시) 오사카, 교토 여행') Object.assign(x, { name: '오사카, 교토 여행(예시)', u: Math.max(Date.now(), x.u + 1) }); }
catch { localStorage.setItem(KEY + '-손상-' + Date.now(), localStorage.getItem(KEY) || ''); } // 읽지 못한 원본은 따로 남긴다.
function persist() { hubFix(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('저장 공간이 부족해 저장하지 못했습니다'); } pushAll(); }
function save() { note(); persist(); render(); }
const tick = o => Math.max(Date.now(), (o?.u || 0) + 1); // 기기 시계가 조금 달라도 나중에 고친 쪽이 이기게 한다.
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { state = JSON.parse(e.newValue); if (!$('#sheet').open) render(); } });
// 장소마다 더 나중에 고친 쪽을 남긴다.
function mergeInto(a, b, tie) { // tie: 수정시각이 같을 때도 b를 따른다
  if (b.u > a.u || tie && b.u === a.u) Object.assign(a, { name: b.name, start: b.start, days: b.days, cities: b.cities, u: b.u, ...(b.bud != null ? { bud: b.bud } : {}), ...(b.lock != null ? { lock: b.lock } : {}) }); // 예산과 잠금을 모르는 옛 버전이 보낸 것은 지우지 않는다
  if (b.room) a.room = b.room;
  const at = new Map(a.items.map((i, k) => [i.id, k]));
  for (const i of b.items) { const k = at.get(i.id); if (k === undefined) { at.set(i.id, a.items.length); a.items.push(i); } else if (i.u > a.items[k].u || tie && i.u === a.items[k].u) a.items[k] = i; }
}
const live = t => t.items.filter(i => !i.del && !EXTRA.has(i.cat)), isPlace = i => Object.hasOwn(CATS, i.cat);
const used = t => Math.max(0, ...live(t).map(i => i.day + 1));
const dayCount = t => Math.max(t.days, used(t));
const dayItems = (t, d) => live(t).filter(i => i.day === d).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
const hasLoc = i => i.lat != null;
const places = (t, d) => dayItems(t, d).filter(isPlace).map((i, k) => ({ i, no: k + 1 }));
const nextOrder = (t, d) => Math.max(-1, ...dayItems(t, d).map(i => i.order)) + 1;
const dt = (s, d = 0) => new Date(Date.parse(s) + d * 864e5), iso = d => d.toISOString().slice(0, 10);
const md = x => `${x.getUTCMonth() + 1}.${x.getUTCDate()}`, wd = x => '일월화수목금토'[x.getUTCDay()];
const today = () => { const n = new Date(); return iso(new Date(n - n.getTimezoneOffset() * 6e4)); };
function period(s, n) { const a = dt(s), b = dt(s, n - 1); return `${a.getUTCFullYear()}.${md(a)}` + (n > 1 ? ` - ${a.getUTCFullYear() !== b.getUTCFullYear() ? b.getUTCFullYear() + '.' : ''}${md(b)}` : ''); }
function dist(a, b) {
  const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  const d = 12742 * Math.asin(Math.sqrt(s)); return d < 1 ? Math.round(d * 1000) + 'm' : d.toFixed(1) + 'km';
}
// 국내는 구글 길찾기가 제한적이라 카카오맵으로 연다.
const inKorea = p => p.lat > 33 && p.lat < 38.7 && p.lng > 124.5 && (p.lng < 129.7 && !(p.lat < 34.8 && p.lng > 129.1) || p.lat > 37 && p.lng < 131.9);
// 길찾기에 쓸 구글 장소 번호. 검색으로 넣은 곳은 pid, 그 밖의 곳은 findIds가 찾아 둔 gid를 쓴다. 자리를 옮긴 뒤의 옛 gid는 쓰지 않는다
const nameMark = s => { let h = 5381; for (const c of String(s || '')) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); }, locKey = p => `${(+p.lat).toFixed(5)},${(+p.lng).toFixed(5)}@4${nameMark(p.name)}`, gidOf = p => /^[\w-]{10,300}$/.test(p.pid || '') ? p.pid : p.gid && p.gid !== '0' && p.gl === locKey(p) ? p.gid : '';
function routeUrl(a, b) {
  if (inKorea(b)) return `https://map.kakao.com/link/to/${encodeURIComponent(b.name.replace(/[,/]/g, ' '))},${b.lat},${b.lng}`;
  // 구글 장소 번호가 있으면 함께 보낸다. 좌표만 보내면 구글 지도가 장소 대신 이름 없는 핀으로 연다
  const at = (k, p) => gidOf(p) ? `&${k}=${encodeURIComponent(p.name || '장소')}&${k}_place_id=${gidOf(p)}` : `&${k}=${p.lat},${p.lng}`; // 장소 번호가 있으면 좌표 대신 이름을 넣는다. 좌표를 넣으면 구글이 번호를 무시하고 그 좌표의 핀으로 연다(실제 구글에서 확인, 2027-01-03)
  return 'https://www.google.com/maps/dir/?api=1' + (a ? at('origin', a) : '') + at('destination', b);
}
function prevOf(t, i) { const p = stops(t, i.day).filter(x => hasLoc(x.i)), q = p[p.findIndex(x => x.i.id === i.id) - 1]; return q?.air === 'dep' ? undefined : q?.i; }

/* ---------- 지도 ---------- */
let map, mapReady = false, marks = [], fitKey = '', focusId = null, meMark;
const mapEl = $('#map');
document.addEventListener('gesturestart', e => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); }); // 아이폰: 두 손가락으로 화면 전체가 확대되지 않게 한다. 지도는 구글 지도가 따로 확대한다.
let mapBusy = false;
function mapDown(m) { marks.forEach(x => x.remove()); marks = []; map = null; mapReady = false; fitKey = ''; mapEl.replaceChildren(h('p', { class: 'mapoff' }, m)); }
async function startMap() { // 지도를 여는 횟수가 사용량이 되므로 여행을 처음 열 때 한 번만 만든다
  if (map || mapBusy || mapOff) return; mapBusy = true;
  try {
    await loadGoogle(); mapEl.replaceChildren(); map = new TripMap(mapEl); mapReady = true; map.on('zoom_changed', drawPins);
    map.on('click', e => { const p = { lat: +e.latLng.lat().toFixed(6), lng: +e.latLng.lng().toFixed(6) }; mapPick(p); if (add?.mode === 'mine') { add.pt = p; drawMap(); mineState(); } });
    drawMap(); const t = curTrip(); if (t && route[0] !== 'view') { freshen(t); findIds(t); } if (route[0] === 'add' && route[3] && !add.mode) nearby(route[3], true);
  } catch { mapDown('지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. 일정은 그대로 볼 수 있어요.'); }
  mapBusy = false;
}
new ResizeObserver(() => { if (mapEl.offsetWidth) drawMap(); }).observe(mapEl);
addEventListener('online', () => { if (curTrip() && !noMap()) startMap(); });
function hostMap(el) { (wide.matches && document.body.classList.contains('withmap') ? $('#sideHost') : el || $('#mapStore')).append(mapEl); }
function mark(p, label, cat, big, onclick, title, cls = '', ids = []) {
  const el = h('div', { class: `pin ${big ? 'big' : cls}`, style: catColor(cat), title }, label);
  if (onclick) el.onclick = e => { e.stopPropagation(); onclick(); };
  const m = map.pin(el, p); m.ids = ids; marks.push(m);
}
function drawMap() {
  if (!map) return;
  fitMap(); drawPins(); // 확대 정도가 정해진 뒤 겹친 핀을 묶는다
}
function drawPins() {
  marks.forEach(m => m.remove()); marks = [];
  const t = curTrip(); if (!map || !t || !mapEl.offsetWidth) return;
  for (const { ps } of pinGroups(places(t, day).filter(x => hasLoc(x.i)))) {
    const { i, no } = ps[0];
    if (ps.length === 1) { mark(i, String(no), i.cat, i.id === focusId, add ? null : () => focusPlace(i), i.name, '', [i.id]); continue; }
    const at = k => ps.reduce((a, p) => a + p.i[k], 0) / ps.length;
    mark({ lat: at('lat'), lng: at('lng') }, groupLabel(ps.map(p => p.no)), i.cat, false, add ? null : () => openGroup(ps), ps.map(p => p.i.name).join(', '), ps.some(p => p.i.id === focusId) ? 'many on' : 'many', ps.map(p => p.i.id));
  }
  for (const { i, air } of stops(t, day)) if (air) mark(i, svg(ICON.plane), 'air', i.id === focusId, add ? null : () => focusPlace(i), i.name, 'air', [i.id]);
  if (!add && wide.matches && pane === 'find' && route[0] === 'trip') for (const r of found) mark(r, svg(CATS[r.cat][2]), r.cat, false, () => addFound(r), `${r.name} · 누르면 추가`, 'cand2', [r]);
  if (!add) return;
  for (const r of add.results) mark(r, svg(CATS[r.cat][2]), r.cat, add.wish ? !!wishOf(t, r) : add.sel.includes(r), () => add.wish ? wishInfo(r) : toggle(r), r.name, '', [r]); // 찜할 곳을 찾을 때는 핀을 누르면 정보가 나온다
  for (const r of add.sel) if (!add.results.includes(r)) mark(r, svg(CATS[r.cat][2]), r.cat, true, null, r.name);
  if (add.mode === 'mine' && add.pt) mark(add.pt, '', add.cat, true);
}
let lookAt = null, wholeDay = true; // lookAt: 지도에서 보기로 고른 장소. wholeDay: 지금 하루 전체를 보여 주는 중
function fitMap() {
  const t = curTrip(); if (!t) return;
  const ps = stops(t, day).filter(x => hasLoc(x.i));
  map.path(ps.length > 1 ? ps.map(x => x.i) : []);
  let pts = ps.map(x => x.i), key = [['add', 'map'].includes(route[0]) ? route[0] : 'trip', t.id, day, pts.map(p => p.id + p.lat + p.lng), wide.matches].join();
  if (add) {
    key = ['add', t.id, add.fit].join();
    if (add.results.length) pts = add.results;
  }
  if (!mapEl.offsetWidth || key === fitKey) return;
  fitKey = key;
  if (!pts.length) {
    const c = live(t).filter(hasLoc).sort((a, b) => Math.abs(a.day - day) - Math.abs(b.day - day))[0] || t.cities[0];
    if (c) map.jump(c, 12);
    return;
  }
  map.fit(pts, wide.matches ? Math.min(70, mapEl.offsetHeight / 5) : Math.min(60, mapEl.offsetHeight / 5), 15); wholeDay = true;
  // 장소를 눌러 지도를 열면 그 장소를 가까이 보여 준다. 먼 곳이 섞인 날은 하루 전체로 맞추면 너무 넓다
  const one = lookAt && route[0] === 'map' && places(t, day).find(x => x.i.id === lookAt && hasLoc(x.i)); lookAt = null; if (one) { map.jump(one.i, Math.max(15, map.getZoom())); wholeDay = false; }
}
function focusPlace(i) {
  hold = Date.now() + 900; // 핀을 눌러 목록이 움직이는 동안은 지도가 따라가지 않는다
  focusId = i.id; drawMap(); if (wide.matches) sideDays(curTrip());
  const c = document.querySelector(`[data-pc="${i.id}"]`) || document.querySelector(`[data-it="${i.id}"],.scroll [data-id="${i.id}"]`);
  c?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
}
function locate() {
  if (!map) return toast('지도를 불러온 뒤에 쓸 수 있어요');
  if (!navigator.geolocation) return toast('이 기기에서는 현재 위치를 쓸 수 없습니다');
  navigator.geolocation.getCurrentPosition(p => {
    const c = { lat: p.coords.latitude, lng: p.coords.longitude }; if (!map) return;
    meMark?.remove(); meMark = map.pin(h('div', { class: 'me' }), c); map.ease(c, 15);
  }, () => toast('현재 위치를 가져오지 못했습니다. 위치 권한을 확인하세요.'), { timeout: 10000 });
}
const locBtn = () => h('button', { class: 'loc', 'aria-label': '현재 위치', onclick: locate }, svg(ICON.locate));
$('#mapBox').append(locBtn());

/* ---------- 화면 이동 ---------- */
let route = ['home'], day = 0, draft = null, add = null, picked = new Set();
const go = p => { location.hash = '/' + p; }, back = p => location.replace('#/' + p);
const ROUTES = ['trip', 'map', 'edit', 'add', 'check', 'cost', 'set', 'book', 'copy', 'paper', 'wish'], curTrip = () => ROUTES.includes(route[0]) ? state.trips.find(t => t.id === route[1]) : route[0] === 'view' ? viewing?.t : null;
const PLAIN = new Set(['set', 'book', 'copy', 'paper', 'wish']); // 지도 없이 여는 휴대폰 화면
const scrolls = {};
// 앱을 처음 연 기기에는 예시 여행 카드를 하나 넣어 둔다. 지우면 다시 생기지 않는다.
function firstExample() {
  try { if (localStorage.getItem(KEY) || state.trips.length || linked()) return; } catch { return; }
  state.trips.push(clean(exampleTrip(iso(dt(today(), 14))))); persist();
}
const untouched = t => t.id === 'example5days' && t.items.every(i => i.u === t.u); // 손대지 않은 예시
function onRoute() {
  if (isLoginHash()) return finishLogin();
  if (document.activeElement?.matches('.nmin')) document.activeElement.blur(); calSt = bkForm = cpSt = budText = null; // 고치던 이름은 저장하고 나간다
  if (/^#[trdjvm]=/.test(location.hash)) return moveLink() || fromHash();
  const p = location.hash.replace(/^#\//, '').split('/'), old = route;
  const moved = { prep: 'check', talk: 'trip', hub: 'trip' }[p[0]]; if (moved) return back(moved + '/' + p[1]); // 예전 주소
  route = p[0] ? p : ['home'];
  if (route[0] !== 'view') closeView(); else if (viewing?.s !== route[1]) startView(route[1]);
  if ($('#sheet').open) $('#sheet').close();
  if (route[0] === 'home') firstExample();
  if (route[0] === 'example') { // 버튼은 없앴고 시험할 때만 쓰는 주소
    const old = state.trips.find(t => t.id === 'example5days');
    if (old) { const have = new Set(old.items.map(i => i.id)); old.items.push(...clean(exampleTrip(old.start)).items.filter(i => !have.has(i.id))); persist(); }
    else { const t = clean(exampleTrip(iso(dt(today(), 14)))); state.trips.push(t); hubSet(t); persist(); }
    return back('trip/example5days');
  }
  if (route[1] !== old[1]) { const t = route[0] === 'view' ? null : curTrip(); day = t ? Math.max(0, todayIdx(t)) : 0; focusId = null; if (t) delete scrolls['trip/' + t.id]; }
  if (route[0] === 'add') { if (route[2] !== 'w') day = +route[2] || 0; add = { mode: '', results: [], sel: [], fit: 0, cat: route[3] || 'see', msg: '', wish: route[2] === 'w' }; } else add = null;
  // 휴대폰의 일정과 일정 편집은 같은 화면이다. 편집을 켜고 꺼도 보던 장소가 제자리에 있게 한다
  const same = ['trip', 'edit'].includes(route[0]) && ['trip', 'edit'].includes(old[0]) && route[1] === old[1], at = same && seen();
  if (route[0] === 'edit') { picked = new Set(); delete scrolls[route.join('/')]; }
  render(); if (at) backTo(at);
  if (route[0] === 'add' && route[3]) nearby(route[3], true);
}
function render() {
  const s = $('.scroll'), key = $('#panel').dataset.key; if (s && key) scrolls[key] = s.scrollTop;
  let r = route[0];
  if (ROUTES.includes(r) && !curTrip()) return back('');
  if (r === 'dates' && !draft || r === 'been' && wide.matches) return back('');
  if (r === 'dates' && wide.matches && !draft.edit) return back('city');
  if ((r === 'map' || r === 'edit' || PLAIN.has(r)) && wide.matches) return back('trip/' + route[1]);
  if (['edit', 'add', 'copy'].includes(r) && curTrip().lock && !add?.wish) { toast('잠긴 일정이에요', ['잠금 풀기', lockAsk]); return back('trip/' + route[1]); }
  later = false;
  const t = curTrip(); document.body.classList.toggle('locked', !!t?.lock); if (t && day >= dayCount(t)) day = 0;
  if (t) connect(t);
  document.body.classList.toggle('withmap', !!t && !EXTRA_SCREENS[r] && !PLAIN.has(r)); document.body.dataset.screen = SCREENS[r] ? r : 'home'; drawTop(t);
  $('#mapStore').append(mapEl);
  const [kids, host] = (SCREENS[r] || SCREENS.home)(t);
  const draftText = holdDraft(); $('#panel').replaceChildren(...kids.filter(Boolean)); draftText(); $('#panel').dataset.key = route.join('/');
  hostMap(host); if (t && wide.matches) afterBoard(t); sideDays(t);
  const n = $('.scroll'); if (n) { const to = scrolls[route.join('/')], days = r === 'trip' || r === 'view' || r === 'edit'; if (to == null && days && t && day) { hold = Date.now() + 700; n.scrollTop = document.querySelector(`[data-day="${day}"]`).offsetTop - ($('.strip')?.offsetHeight || 0); } else n.scrollTop = to || 0; if (days) n.onscroll = spy; }
  if ($('.cards')) cardSpy(); if (r === 'trip' || r === 'view' || r === 'edit') markDay();
  if (t && !EXTRA_SCREENS[r] && !PLAIN.has(r) && !noMap()) startMap(); drawMap(); rebase(); if (t && r !== 'view') { freshen(t); findIds(t); }
}
wide.onchange = render;
const bar = (parent, ...rest) => h('div', { class: 'bar' }, parent != null && icon('back', '뒤로', () => back(parent)), ...rest);
// 타이틀 글씨: Dongle 글꼴(OFL)의 '여행'과 '이야기'를 그림으로 바꾼 것
const TITLE = ['M103.4 0L106.4 0.2L108.2 1.1L109.5 2.4L110.5 4.2L110.8 6.1L110.8 11.8L111.9 13.2L112.5 13.5L122.5 13.5L124.6 13.8L126.4 14.7L127.4 15.7L128.4 17.6L128.7 19.4L128 22.4L126.6 24.2L125.2 25.3L121.4 26L122.9 29.4L123.2 33L122.6 37.2L122 39.1L120.2 42.4L117 45.8L114 47.9L110.4 49.5L106.1 50.3L104 50.4L100.7 50.1L96.7 48.9L92.2 46.2L89.3 43.3L86.9 39.4L85.7 35.1L85.7 30.3L86.9 26L84.3 25.6L82.8 25L81.2 23.3L80.2 20.9L80.2 18.2L80.5 17L81.8 15.1L83.4 14.1L86.1 13.5L96.1 13.5L97.3 12.9L98.1 11.2L98.1 4.8L98.4 3.9L99 2.7L101 0.8zM60.5 2.4L64 2.3L65.8 2.9L67.7 4.5L68.7 7L68.7 55.4L67.2 58.4L65.2 59.8L62.5 60.4L59.8 59.7L57.2 57.5L56.3 55.4L56.3 48.7L56 47.2L54.6 45.9L53.7 45.6L52.2 45.6L46.8 45.3L45 44.3L43.6 43L43 41.8L42.7 40L43 37.8L44.5 35.7L46.5 34.7L54 34.4L55.3 33.8L56 32.7L56.3 31.5L56 26.3L54.6 25L52.8 24.7L47.7 24.7L45.3 23.8L43.6 22.1L43 20.9L42.7 19.1L43 17L44.5 14.8L46.5 13.8L53.7 13.5L54.9 12.9L55.9 11.8L56.2 10.9L56.3 7.3L57 5.1L58.6 3.3zM138.6 7.3L142.1 7.4L143.3 8L145 10L145.9 13.3L145.9 22.7L146.5 24.5L147.9 25.6L152.1 25.5L153.5 24.2L154.1 22.4L154.1 13.6L154.4 11.5L155.3 9.4L156.4 8.3L157.9 7.5L159.4 7.2L162.4 7.4L165 9.1L166.1 11.2L166.5 13.6L166.5 53.6L166.2 55.7L164.9 58.1L162.7 59.8L161.5 60.1L158.8 60.1L157.1 59.3L155 57.2L154.2 54.2L154.1 38.8L152.7 36.8L151.2 36.2L148.8 36.2L147.6 36.6L146 38.4L145.9 53.6L145.5 55.7L144.4 57.8L142.1 59.5L141.2 59.8L138.2 59.8L135.8 58.6L134.8 57.5L133.9 55.7L133.5 53.3L133.5 13.3L133.9 11.2L135 9.1L136.7 7.7zM18.7 8.8L21.9 8.7L25.9 9.3L30.1 10.8L33.2 12.6L36.9 16L39 19.1L40.6 22.7L41.2 25.7L41.2 30.9L40.6 33.9L39.1 37.5L37.2 40.3L33.8 43.7L30.4 45.8L26.5 47.3L22.6 48L17.7 48L14.7 47.4L11.4 46.2L7.7 44L4.9 41.5L2.8 38.8L1.2 35.7L0 30.9L0 25.7L0.6 22.7L2.1 19.1L3.7 16.7L7.1 13.2L9.8 11.4L14.1 9.6zM18.6 20.8L15.9 22L13.6 24.2L12.7 26.6L12.7 30L13.6 32.4L15.9 34.7L18.9 35.9L22.6 35.8L25.3 34.7L27.5 32.4L28.5 30L28.4 26.3L26.9 23.3L25 21.7L22.3 20.7zM102.8 25.6L100.1 26.8L98.1 28.8L97.2 31.5L97.5 34.2L98.4 36L100.7 38L102.8 38.9L105.8 38.9L108.5 37.7L110.8 35.1L111.4 32.7L111.1 30L109.9 27.9L107.6 26.2L105.8 25.6zM140.2 61.8L143.3 61.7L148.5 62.5L152.7 64.3L155.2 65.9L157.6 68.1L160.4 71.8L161.7 74.5L162.5 78.1L162.6 83.3L162.2 85.1L160.9 88.7L158.9 92L155.5 95.5L153.3 97L148.5 99.1L143.9 99.9L140.6 100L135.5 99.1L133.1 98.2L129.1 96.1L125.7 92.9L123.6 89.9L122.3 87.2L121.4 83.3L121.4 78.1L122 75.4L123.5 71.8L125.7 68.7L129.1 65.6L133.1 63.4L136.7 62.2zM140 73.5L137.3 74.6L135.1 76.9L134.2 79.9L134.5 83.3L135.4 85.1L137.9 87.2L141.2 88.2L143.7 88L144.6 87.9L146.7 87L148.9 84.8L149.9 82.3L149.8 79L148.6 76.3L146.4 74.3L144 73.4z', 'M313.8 2.4L317.4 2.3L319.2 2.9L320.6 4.2L321.8 6.7L322.2 11.5L322.4 12.4L323.2 13.3L324.1 13.8L329.8 13.8L332.3 14.1L333.8 14.7L335.1 16L335.7 17.3L336 19.4L335.7 21.5L335.1 22.7L333.5 24.3L332 24.9L329.8 25.3L324.1 25.3L322.4 26.6L322.1 27.5L322.1 31.8L323.8 33.7L325.3 34.1L331.7 34.1L334.1 35L335.3 36.6L336 39.4L335.7 41.5L335.1 42.7L333.5 44.3L332.3 44.9L330.1 45.2L324.1 45.3L322.7 46.3L322.1 47.5L322.1 53.9L321.8 56L320.6 58.1L318.9 59.5L315.9 60.4L313.5 60L310.9 58.4L309.5 56L309.1 53.6L309.1 7.9L309.4 6.4L310.3 4.5L312.3 2.9zM235.5 7.3L239 7.1L241.1 8L243 10.3L243.7 13.3L243.7 53.6L243.4 55.4L242.5 57.2L240.8 58.8L238.7 59.5L237.5 59.8L235.4 59.5L233.6 58.6L231.6 56.6L230.7 53.9L230.7 13.3L231.4 10.9L232.5 9.1L234.2 7.7zM396.7 7.3L400.1 7.1L401.9 7.7L403.2 8.8L404.1 10L404.8 11.8L404.8 54.8L403.2 57.8L401.9 58.9L400.1 59.5L398.6 59.8L395.2 58.9L393 56.9L392.1 54.5L392.1 12.4L393.3 9.7L395.2 7.8zM198 8.8L201.2 8.7L206.3 9.6L210.6 11.4L213.3 13.2L216.8 16.7L218.6 19.4L220.1 23.3L220.6 26.9L220.4 31.8L219.7 34.5L218.3 37.8L216.1 40.9L213.9 43.1L210.3 45.6L205.7 47.4L202.1 48L197.2 48L193.9 47.3L190 45.8L186.6 43.7L183.2 40.3L181.5 37.5L180.1 34.5L179.3 29.7L179.3 26.9L180.1 22.1L182 18.2L183.8 15.7L187.2 12.6L190.3 10.8L194.5 9.3zM276 8.8L279.3 8.7L283.2 9.3L287.5 10.8L290.5 12.6L294.2 16L296.4 19.1L297.9 22.7L298.5 25.7L298.5 30.9L297.9 33.9L296.4 37.5L294.6 40.3L291.1 43.7L287.8 45.8L283.8 47.3L279.9 48L275 48L272 47.4L268.7 46.2L265.1 44L262.2 41.5L260.1 38.8L258.5 35.7L257.3 30.9L257.3 25.7L257.9 22.7L259.5 19.1L261 16.7L264.4 13.2L267.2 11.4L271.4 9.6zM346.7 12.4L374.3 12.3L378 13.5L380.5 15.7L381.7 18.2L382.1 19.7L382.1 44.5L381.1 46.6L380.4 47.4L379.5 48.3L377.4 49.2L375.6 49.5L373.7 49.2L371.3 47.7L370 45.7L369.7 44.5L369.6 30L369 27.5L367.4 25.3L365.3 24.4L348.3 24.3L345.6 23.8L343 21.8L342.1 19.7L342.1 16.7L342.4 15.7L343.8 13.8L345 13zM198.1 20.8L195.7 21.7L193.2 23.9L192.5 25.1L192 27.2L192.2 30.6L193.5 33L195.7 34.9L198.1 35.9L201.8 35.9L204.8 34.6L206.8 32.7L207.7 30.6L207.9 29.1L207.7 26L206.8 23.9L204.2 21.6L201.8 20.8zM276 20.8L273.2 22L271 24.2L270 26.6L270.1 30L271 32.4L273.2 34.7L276.3 35.9L279.9 35.8L282.6 34.7L284.9 32.4L285.8 30L285.7 26.3L284.2 23.3L282.3 21.7L279.6 20.7z'];
function title() { const s = svg(TITLE[0]), p = s.firstChild.cloneNode(); p.setAttribute('d', TITLE[1]); s.append(p); s.setAttribute('viewBox', '0 0 405 100'); s.setAttribute('class', 'wm'); return s; }
const homeBtn = () => h('button', { class: 'brand', 'aria-label': '여행이야기 홈으로', title: '홈으로', onclick: () => go('') }, svg(ICON.jet), title());
const dayChips = (t, pick) => [...Array(dayCount(t)).keys()].map(d => h('button', { 'aria-pressed': String(d === day), onclick: () => pick(d) }, 'day ' + (d + 1)));
// 휴대폰 일정과 일정 편집의 날짜 줄. 좌우로 밀어 고르고, 아래로 넘기면 보고 있는 날짜가 따라온다.
function dayBar(t) {
  const now = todayIdx(t);
  return h('div', { class: 'dbar' }, h('div', { class: 'days', role: 'group', 'aria-label': '날짜' }, [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d); return h('button', { 'data-d': d, 'aria-pressed': String(d === day), onclick: () => jump(d) }, h('b', {}, `day ${d + 1}`), h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('i', { title: '오늘' })); })),
    route[0] === 'edit' ? h('button', { class: 'e on', onclick: () => back('trip/' + t.id) }, '완료') : route[0] === 'trip' && live(t).length > 0 && h('button', { class: 'e', onclick: () => t.lock ? lockAsk() : go('edit/' + t.id) }, t.lock ? '잠김' : '편집'));
}
// 휴대폰의 작은 지도와 날짜 줄. 지도는 접어 둘 수 있고, 접은 상태를 기기가 기억한다. 접어 두면 구글 지도도 열지 않는다.
const FOLD_KEY = 'travel-nomap'; let folded = false; try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch { /* 저장 공간을 못 쓰면 펼친 채로 둔다 */ }
const noMap = () => folded && !wide.matches && ['trip', 'edit', 'view'].includes(route[0]);
const strip = (t, host, big) => h('div', { class: 'strip' + (folded ? ' nomap' : '') }, h('button', { class: 'unf', onclick: () => fold(false) }, '지도 펼치기', svg(ICON.down)),
  h('div', { class: 'smap' }, host, h('button', { class: 'open', 'aria-label': '지도 크게 보기', onclick: big }, svg(ICON.expand)), h('button', { class: 'fold', 'aria-label': '지도 접기', onclick: () => fold(true) }, svg(ICON.up))), dayBar(t));
function fold(on) {
  const at = seen(); folded = on; try { on ? localStorage.setItem(FOLD_KEY, '1') : localStorage.removeItem(FOLD_KEY); } catch { /* 이번에만 접는다 */ }
  $('.strip').classList.toggle('nomap', on); if (at) backTo(at); $(on ? '.unf' : '.fold').focus({ preventScroll: true });
  if (!on) { focusId = null; fitKey = ''; startMap(); drawMap(); }
}
// 보고 있던 장소(또는 날짜 머리글)와 그 자리를 기억했다가, 화면 모양이 바뀐 뒤 같은 자리로 되돌린다.
function seen() {
  const st = $('.strip'); if (!st?.offsetHeight) return null; const y = st.getBoundingClientRect().bottom;
  const e = [...document.querySelectorAll('.scroll .it,.scroll .dayh')].find(e => e.getBoundingClientRect().bottom > y + 20);
  return e && { id: e.dataset.id, day: e.parentNode.dataset.day, y: e.getBoundingClientRect().top - y };
}
function backTo(at) {
  const s = $('.scroll'), st = $('.strip'), e = st?.offsetHeight && document.querySelector(at.id ? `.scroll [data-id="${at.id}"]` : `.scroll [data-day="${at.day}"] .dayh`); if (!e) return; hold = Date.now() + 500;
  for (let k = 0; k < 2; k++) { const d = e.getBoundingClientRect().top - st.getBoundingClientRect().bottom - at.y; if (Math.abs(d) >= 1) s.scrollTop += d; }
}
function markDay() {
  const box = $('.dbar .days'); if (!box) return;
  box.querySelectorAll('[data-d]').forEach(e => { const on = +e.dataset.d === day; e.setAttribute('aria-pressed', String(on)); if (on) box.scrollTo({ left: e.offsetLeft - (box.clientWidth - e.offsetWidth) / 2, behavior: 'smooth' }); });
}
function jump(d) {
  day = d; focusId = null; if (wide.matches) { fitKey = ''; document.querySelector(`.board [data-day="${d}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); } const s = $('.scroll'), sec = document.querySelector(`[data-day="${d}"]`);
  if (s && sec) { hold = Date.now() + 700; s.scrollTo({ top: sec.offsetTop - ($('.strip')?.offsetHeight || 0), behavior: 'smooth' }); }
  markDay(); sideDays(curTrip()); drawMap();
}
// 일정을 넘기면 지도도 그 날로 바뀐다.
let hold = 0, spyT, folT = 0;
// 휴대폰: 목록을 넘기면 지도가 보고 있는 장소를 따라간다. 그 날의 첫 장소에서는 하루 전체를 보여 준다.
function follow() {
  folT = 0; const s = $('.scroll'), bar = $('.strip'); if (!s || !bar || !map || noMap() || drag || wide.matches || Date.now() < hold || !['trip', 'edit', 'view'].includes(route[0])) return;
  const top = bar.getBoundingClientRect().bottom, box = s.getBoundingClientRect().bottom, left = s.scrollHeight - s.clientHeight - s.scrollTop, line = Math.max(top + 90, box - 40 - left); // 맨 아래에서는 마지막 장소까지 닿게 한다
  const l = stops(curTrip(), day).filter(x => hasLoc(x.i)).map(x => x.i), on = l.filter(i => { const e = s.querySelector(`[data-it="${i.id}"],[data-id="${i.id}"]`); return e && e.getBoundingClientRect().top <= line; }).pop();
  if (!on || on === l[0]) { if (focusId) { focusId = null; fitKey = ''; drawMap(); } return; }
  if (on.id === focusId) return; const first = !focusId; focusId = on.id; if (first && map.getZoom() < 14) map.jump(on, 14); else map.glide(on); drawPins(); // 처음 따라갈 때만 동네가 보이게 확대하고, 그 뒤에는 손으로 맞춘 배율을 지킨다
}
function spy() {
  folT ||= setTimeout(follow, 80);
  clearTimeout(spyT); spyT = setTimeout(() => {
    if (Date.now() < hold || !['trip', 'view', 'edit'].includes(route[0]) || !$('.scroll')) return;
    const s = $('.scroll'), y = s.scrollTop + ($('.strip')?.offsetHeight || 0) + 60;
    let d = 0; document.querySelectorAll('[data-day]').forEach(e => { if (e.offsetTop <= y) d = +e.dataset.day; });
    if (s.scrollTop > 0 && s.scrollTop + s.clientHeight >= s.scrollHeight - 2 && !places(curTrip(), d).length) return;
    if (d !== day) { day = d; focusId = null; markDay(); sideDays(curTrip()); drawMap(); } follow();
  }, 120);
}

/* ---------- 각 화면 ---------- */
const PALETTE = ['#368fff', '#1fc3b1', '#9360f7', '#fd5a63', '#f59a23'];
const ava = n => h('span', { class: 'ava', style: `--c:${PALETTE[[...n].reduce((a, c) => a + c.codePointAt(0), 0) % 5]}` }, [...n][0]);
const SCREENS = {
  view(t) { return viewScreen(t); },
  home() { return homeScreen(); },
  city() {
    draft ||= { cities: [] };
    const box = h('div', { class: 'scroll' }), cta = h('button', { class: 'cta', onclick: () => go('dates') }), chips = h('div', { class: 'chips wrap' }), tabs = h('div', { class: 'tabs wrap' });
    let kr = false, area = '전체', found = [], busy = false;
    const input = h('input', { type: 'search', placeholder: '여행, 어디로 떠나시나요?', 'aria-label': '도시 검색', enterkeyhint: 'search' });
    const has = c => draft.cities.findIndex(x => x.name === c.name);
    const row = c => h('div', { class: 'row' }, ava(c.name), h('span', { class: 't' }, h('b', {}, c.name), h('small', {}, c.sub)),
      h('button', { class: 'pill sm' + (has(c) >= 0 ? ' on' : ''), 'aria-label': `${c.name} ${has(c) >= 0 ? '선택 취소' : '선택'}`, onclick: () => { const k = has(c); k >= 0 ? draft.cities.splice(k, 1) : draft.cities.push({ name: c.name, lat: c.lat, lng: c.lng }); draw(); } }, has(c) >= 0 ? '취소' : '선택'));
    async function look() {
      const q = input.value.trim(); if (!q || busy) return; busy = true; draw();
      try { found = (await searchCity(q)).map(x => ({ name: x.name, sub: x.addr, lat: x.lat, lng: x.lng })); if (!found.length) toast('찾은 도시가 없습니다'); }
      catch { toast('검색하지 못했습니다. 잠시 뒤 다시 시도하세요.'); }
      busy = false; draw();
    }
    function draw() {
      const q = input.value.trim();
      tabs.replaceChildren(...[['해외도시', false], ['국내도시', true]].map(([n, v]) => h('button', { 'aria-pressed': String(kr === v), onclick: () => { kr = v; area = '전체'; draw(); } }, n)));
      tabs.hidden = !!q; chips.hidden = !!q || kr;
      const areas = [...new Set(CITIES.map(c => c.area))].filter(a => a !== '국내');
      chips.replaceChildren(...['전체', ...areas].map(a => h('button', { 'aria-pressed': String(a === area), onclick: () => { area = a; draw(); } }, a)));
      const show = q ? [['검색 결과', [...CITIES.filter(c => (c.name + c.sub).includes(q)), ...found]]] : kr ? [['국내', CITIES.filter(c => c.area === '국내')]] : areas.filter(a => area === '전체' || a === area).map(a => [a, CITIES.filter(c => c.area === a)]);
      const y = box.scrollTop;
      box.replaceChildren(h('div', { class: 'wrap list' }, show.map(([a, l]) => [h('h3', {}, a), l.map(row)]).flat(), q && h('button', { class: 'pill', disabled: busy, onclick: look }, busy ? '찾는 중…' : `'${q}' 전 세계에서 찾기`), q && h('p', { class: 'more' }, h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '도시 정보: © OpenStreetMap'))));
      box.scrollTop = y;
      const n = draft.cities.length; drawPick(); cta.disabled = !n; cta.textContent = n ? `${draft.cities[0].name}${n > 1 ? ` 외 ${n - 1}개` : ''} 선택 완료` : '최소 1개 도시 선택';
    }
    input.oninput = () => { found = []; draw(); }; input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) look(); };
    draw();
    const kids = [h('div', { class: 'wrap find' }, bar('', input, icon('search', '검색', look))), tabs, chips, box, h('div', { class: 'foot wrap' }, cta)];
    return wide.matches ? newScreen(kids) : [kids];
  },
  dates() {
    const box = h('div', { class: 'scroll' }), cta = h('button', { class: 'cta' }), now = today();
    let a = draft.start || null, b = draft.end || null;
    const first = dt((draft.edit && a < now ? a : now).slice(0, 7) + '-01'), cells = [];
    const months = [...Array(18).keys()].map(m => {
      const f = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + m, 1)), n = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
      return h('div', {}, h('h3', {}, `${f.getUTCFullYear()}년 ${f.getUTCMonth() + 1}월`), h('div', { class: 'week pcw' }, [...'일월화수목금토'].map(x => h('span', {}, x))), h('div', { class: 'month' }, [...Array(f.getUTCDay())].map(() => h('span')), [...Array(n).keys()].map(k => {
        const s = iso(new Date(+f + k * 864e5)), e = h('button', { disabled: s < now && !draft.edit, 'data-d': s, 'aria-label': `${f.getUTCMonth() + 1}월 ${k + 1}일`, onclick: () => { if (!a || b || s < a) { a = s; b = null; } else b = s; draw(); } }, String(k + 1)); cells.push(e); return e; })));
    });
    const count = () => Math.round((Date.parse(b || a) - Date.parse(a)) / 864e5) + 1;
    function draw() {
      for (const e of cells) { const s = e.dataset.d; e.className = (dt(s).getUTCDay() ? '' : 'sun ') + (a && s === a ? 'a ' : '') + (a && s === (b || a) ? 'b ' : '') + (b && s > a && s < b ? 'in' : ''); e.setAttribute('aria-pressed', String(!!a && s >= a && s <= (b || a))); }
      cta.disabled = !a || count() > 60; cta.textContent = !a ? '여행 날짜를 선택하세요' : count() > 60 ? '60일까지 등록할 수 있어요' : `${period(a, count())} / 등록 완료`;
    }
    cta.onclick = () => {
      const days = count();
      if (draft.edit) {
        const t = state.trips.find(x => x.id === draft.edit); if (!t) return back('');
        if (days < used(t)) return toast(`day ${used(t)}에 일정이 있어요. 먼저 옮기거나 지워 주세요.`);
        Object.assign(t, { start: a, days, u: tick(t) }); draft = null; persist(); return back('trip/' + t.id);
      }
      if (!draft.cities.length) return toast('도시를 먼저 골라 주세요');
      const c = draft.cities, t = { id: uid(), name: (c.length > 3 ? c.slice(0, 3).map(x => x.name).join(', ') + ' 외' : c.map(x => x.name).join(', ')).slice(0, 56) + ' 여행', start: a, days, cities: c, items: [], u: Date.now() };
      state.trips.push(t); draft = null; persist(); back('trip/' + t.id);
    };
    draw(); box.append(h('div', { class: 'wrap cal' }, months));
    return [[h('div', { class: 'wrap' }, bar(draft.edit ? 'trip/' + draft.edit : 'city')), h('div', { class: 'lead wrap', style: 'padding:0 20px;margin:0 auto 14px' }, '여행일정 등록', h('small', {}, '출발일과 도착일을 차례로 눌러 주세요.')),
      h('div', { class: 'week wrap' }, [...'일월화수목금토'].map(x => h('span', {}, x))), box, h('div', { class: 'foot wrap' }, cta)]];
  },
  trip(t) {
    if (wide.matches) return boardScreen(t);
    const host = h('div', { class: 'host' }), now = todayIdx(t), ed = route[0] === 'edit'; if (ed) for (const id of picked) if (!live(t).some(i => i.id === id)) picked.delete(id);
    const secs = [...Array(dayCount(t)).keys()].map(d => {
      const list = dayItems(t, d), x = dt(t.start, d), out = []; let no = 0, prev = null;
      list.forEach((i, k) => {
        const cls = 'it' + (k ? '' : ' first') + (k === list.length - 1 ? ' last' : '');
        if (ed) { out.push(phoneRow(i, cls, isPlace(i) ? ++no : 0)); return; }
        if (i.cat === 'memo') { out.push(h('div', { class: cls, 'data-id': i.id }, h('span', { class: 'no dot' }), h('button', { class: 'card note', 'aria-label': '메모 수정', onclick: () => memoSheet(d, i) }, links(i.memo, true)), itDel(i, '메모'))); return; }
        if (i.cat === 'flight') { const a = airLink(t, i, prev); if (a.from) out.push(legLink(a.from)); prev = a.prev; out.push(h('div', { class: cls, 'data-id': i.id }, h('span', { class: 'no air' }, svg(ICON.plane)), h('button', { class: 'card', 'aria-label': `${i.name} 항공편 열기`, onclick: () => flightSheet(d, i) }, h('b', {}, i.name), h('small', {}, flightLine(i) || '항공편'), bkChip(i), i.memo && h('span', { class: 'm' }, links(i.memo, true))), itDel(i, i.name))); return; }
        no++;
        if (prev && hasLoc(prev) && hasLoc(i)) out.push(h('a', { class: 'dist', href: routeUrl(prev, i), target: '_blank', rel: 'noopener', title: '직선거리 · 누르면 길찾기', 'aria-label': `${prev.name}에서 ${i.name}까지 직선 ${dist(prev, i)}, 길찾기` }, dist(prev, i)));
        prev = i;
        out.push(h('div', { class: cls, 'data-it': i.id, 'data-id': i.id }, h('span', { class: 'no', style: catColor(i.cat) }, String(no)),
          h('button', { class: 'card', 'aria-label': `${i.name} 열기`, onclick: () => openPlace(i) }, h('b', {}, i.name), h('small', {}, [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · ')), bkChip(i), i.memo && h('span', { class: 'm' }, links(i.memo, true))), itDel(i, i.name)));
      });
      return h('section', { class: 'day', 'data-day': d }, h('div', { class: 'dayh' }, h('h2', { class: 'd' }, `day ${d + 1}`, h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('em', {}, '오늘')), ed && nearBtn(t, d), !ed && wxSlot(t, d), !ed && dayDel(d)), !ed && wxBox(t, d),
        out, ed ? h('p', { class: 'drop0' }, '여기로 끌어 놓을 수 있어요') : h('div', { class: 'two' }, h('button', { onclick: () => go(`add/${t.id}/${d}`) }, '장소 추가'), h('button', { onclick: () => memoSheet(d) }, '메모 추가')));
    });
    if (!ed) setTimeout(() => wxLoad(t));
    return [[bar(ed ? 'trip/' + t.id : '', h('span', { class: 't' }, homeBtn()), !ed && lockBtn(t), icon('share', '공유', shareSheet), icon('map', '지도로 보기', () => go('map/' + t.id), 'maponly'), icon('menu', '메뉴', () => go('set/' + t.id))),
      h('div', { class: 'scroll', style: 'position:relative' }, h('div', { class: 'head' }, nameSpot(t), dateSpot(t), t.room && syncOn() && h('p', { id: 'syncState', role: 'status', 'data-s': conns.get(t.id)?.state || 'wait' }, STATES[conns.get(t.id)?.state || 'wait']),
        h('div', { class: 'pills' }, h('button', { class: 'pill blue mob', onclick: shareSheet }, '+ Together'), extraPills(t)), !ed && cpAsk(t)),
        strip(t, host, () => go('map/' + t.id)), secs, h('div', { style: 'height:30vh' })), ed ? editFoot() : stayBtn(t)], host];
  },
  map(t) {
    const host = h('div', { class: 'host' }), ps = places(t, day);
    if (!ps.some(x => x.i.id === focusId)) focusId = ps.find(x => hasLoc(x.i))?.i.id || null;
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, t.name), h('small', {}, period(t.start, t.days))), icon('share', '공유', shareSheet), icon('menu', '메뉴', () => go('set/' + t.id))),
      h('div', { class: 'full' }, host, locBtn()), h('div', { class: 'chips' }, dayChips(t, d => { day = d; focusId = null; fitKey = ''; render(); })),
      h('div', { class: 'cards' }, ps.length ? ps.map(({ i, no }) => h('div', { class: 'pc', 'data-pc': i.id }, h('span', { class: 'thumb', style: catColor(i.cat) }, svg(CATS[i.cat][2])),
        h('button', { class: 't', onclick: () => placeSheet(i) }, h('b', {}, `${no}. ${i.name}`), h('small', {}, [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · '))),
        hasLoc(i) && wayBtn(t, i, 'round', svg(ICON.route)))) : h('button', { class: 'cta gray', onclick: () => go(`add/${t.id}/${day}`) }, `day ${day + 1} 장소 추가`))], host];
  },
  edit(t) { return SCREENS.trip(t); }, // 휴대폰에서는 일정 화면 그대로 고친다
  book(t) { return bkScreen(t); },
  copy(t) { return cpScreen(t); },
  paper(t) { return paperScreen(t); },
  wish(t) { return wishScreen(t); },
  been() { return beenScreen(); },
  set(t) { // 휴대폰의 여행 설정. 저장 버튼 없이 고치는 대로 저장한다
    const ok = h('small', { class: 'setok', role: 'status' }), name = h('input', { class: 'nmin', maxlength: 60, value: t.name, enterkeyhint: 'done' }); let wait;
    const keep = () => { clearTimeout(wait); if (commitName(t.id, name.value)) ok.textContent = '저장됐어요'; };
    name.oninput = () => { ok.textContent = ''; clearTimeout(wait); wait = setTimeout(keep, 400); };
    name.onblur = () => { keep(); if (!name.value.trim()) { name.value = state.trips.find(x => x.id === t.id)?.name || ''; toast('여행 이름은 비워 둘 수 없어요'); } };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) name.blur(); };
    const open = calSt?.id === t.id; if (t.lock) name.disabled = true;
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '여행 설정')), ok), h('div', { class: 'scroll' }, h('div', { class: 'wrap setp' }, t.lock && h('div', { class: 'lockn' }, h('span', {}, '잠긴 일정이라 이름과 날짜를 바꿀 수 없어요.'), h('button', { onclick: lockAsk }, '잠금 풀기')), h('label', {}, '여행 이름', name), h('b', { class: 'lb' }, '여행 날짜'),
      h('button', { class: 'rowb', 'aria-expanded': String(open), onclick: () => calOpen(t) }, `${period(t.start, t.days)} · ${t.days}일`, h('span', {}, open ? '접기' : '변경')), open && monthCal(t),
      h('div', { class: 'setm' }, h('button', { class: 'opt', onclick: () => go('copy/' + t.id) }, '지난 여행에서 가져오기'), h('button', { class: 'opt', onclick: importSheet }, '일행에게 받은 일정 합치기'), h('button', { class: 'opt red', onclick: () => dropTrip(t) }, '여행 삭제'))))]];
  },
  add(t) {
    const host = h('div', { class: 'host' });
    const input = h('input', { type: 'search', id: 'q', placeholder: '관광지/맛집/숙소 검색', 'aria-label': '장소 검색', enterkeyhint: 'search', value: add.q || '' });
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) find(input.value); };
    const chip = (m, n) => h('button', { 'aria-pressed': String(add.mode === m), onclick: () => { if (m === 'mine') { add.mode = m; add.results = []; add.msg = ''; add.pt = null; render(); } else nearby(m); } }, n);
    const x = dt(t.start, day);
    return [[bar(add.wish ? 'wish/' + t.id : 'trip/' + t.id, input, icon('search', '검색', () => find(input.value))), h('div', { class: 'addmap' }, host),
      h('div', { class: 'chips' }, chip('eat', '맛집'), chip('see', '관광'), chip('stay', '숙소'), chip('shop', '쇼핑'), chip('mine', '나만의 장소')),
      h('div', { class: 'scroll' }, h('div', { class: 'list' }, add.mode === 'mine' ? mineForm() : [add.msg && h('div', { class: 'none' }, add.msg),
        !add.msg && !add.results.length && h('div', { class: 'none' }, '이름으로 검색하거나, 위 버튼으로 지도에 보이는 곳 주변을 찾아보세요. 구글 지도의 긴 주소를 붙여넣어도 됩니다.'),
        add.results.map(r => add.wish ? wishRow(r) : h('div', { class: 'row', ...glow(r) }, h('span', { class: 'thumb', style: catColor(r.cat) }, svg(CATS[r.cat][2])), h('span', { class: 't' }, h('b', {}, r.name), h('small', {}, `${CATS[r.cat][0]}${r.addr ? ' · ' + r.addr : ''}`)),
          h('button', { class: 'pill sm' + (add.sel.includes(r) ? ' on' : ''), 'aria-label': `${r.name} ${add.sel.includes(r) ? '선택 취소' : '선택'}`, onclick: () => toggle(r) }, add.sel.includes(r) ? '취소' : '선택')))])),
      add.sel.length > 0 && h('div', { class: 'picked' }, add.sel.map(r => h('button', { 'aria-label': `${r.label || r.name} 빼기`, onclick: () => toggle(r) }, (r.label || r.name) + ' ×'))),
      h('div', { class: 'foot' }, add.wish ? h('button', { class: 'cta', onclick: () => back('wish/' + t.id) }, `찜한 곳 ${wishes(t).length ? wishes(t).length + '곳 ' : ''}보기`) : h('button', { class: 'cta', disabled: !add.sel.length, onclick: () => {
        t = curTrip(); if (lockStop()) return; for (const r of add.sel) t.items.push({ id: uid(), day, order: nextOrder(t, day), time: '', memo: '', u: Date.now(), ...toItem(r) });
        persist(); back('trip/' + t.id); } }, `day ${day + 1} (${md(x)}/${wd(x)})에 ${add.sel.length ? add.sel.length + '곳 ' : ''}추가`))], host];
  }
};
/* 순서 끌기: 날짜 머리글을 넘으면 그 날로 옮겨진다. */
/* 휴대폰 일정 편집: 카드를 눌러 고르고, 손잡이로 끌어 옮긴다. */
function phoneRow(i, cls, no) {
  const memo = i.cat === 'memo', name = memo ? '메모' : i.name, sub = memo ? i.memo.slice(0, 40) : i.cat === 'flight' ? flightLine(i) || '항공편' : [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · ');
  const box = h('input', { type: 'checkbox', checked: picked.has(i.id), 'aria-label': `${name} 선택`, onchange: () => { box.checked ? picked.add(i.id) : picked.delete(i.id); row.classList.toggle('pick', box.checked); $('.foot').replaceWith(editFoot()); } });
  const row = h('div', { class: `${cls} er${picked.has(i.id) ? ' pick' : ''}`, 'data-id': i.id, ...(no ? { 'data-it': i.id } : {}) }, memo ? h('span', { class: 'no dot' }) : no ? h('span', { class: 'no', style: catColor(i.cat) }, String(no)) : h('span', { class: 'no air' }, svg(ICON.plane)),
    h('label', { class: 'card' }, box, h('span', { class: 't' }, h('b', {}, name), h('small', {}, sub))), h('button', { class: 'grip', 'aria-label': `${name} 순서 변경, 위아래 화살표 키 사용` }, svg(ICON.grip)));
  dragRow(row); return row;
}
function editFoot() {
  const n = picked.size, T = curTrip();
  return h('div', { class: 'foot duo' }, h('button', { class: 'cta gray del', disabled: !n, onclick: () => { const olds = T.items.filter(i => picked.has(i.id) && !i.del); olds.forEach(i => dropItem(T, i.id)); picked = new Set(); save(); undoable(T, olds, `${olds.length}개를 삭제했어요`); } }, n ? `${n}개 삭제` : '삭제'),
    h('button', { class: 'cta' + (n ? '' : ' gray'), disabled: !n, onclick: () => daySheet(T, d => { for (const i of live(T).filter(i => picked.has(i.id) && i.day !== d).sort((a, b) => a.day - b.day || a.order - b.order)) Object.assign(i, { order: nextOrder(T, d), day: d, u: tick(i) }); picked = new Set(); save(); }) }, '다른 날로 이동'));
}
// 끌어 놓은 차례를 저장하고, 화면을 새로 그리지 않고 번호와 세로선만 맞춘다.
function keepOrder() {
  const T = curTrip(); if (!T) return;
  document.querySelectorAll('.scroll .day').forEach(sec => { let no = 0; const l = [...sec.querySelectorAll('.it')], d = +sec.dataset.day;
    l.forEach((e, k) => { e.classList.toggle('first', !k); e.classList.toggle('last', k === l.length - 1); if (e.dataset.it) e.querySelector('.no').textContent = ++no;
      const i = T.items.find(x => x.id === e.dataset.id); if (i && !i.del && (i.day !== d || i.order !== k)) Object.assign(i, { day: d, order: k, u: tick(i) }); }); });
  persist(); setTimeout(drawMap, 190); // 카드가 자리를 잡은 뒤 지도를 다시 그려야 끊기지 않는다
}
function dragRow(row) {
  const grip = row.querySelector('.grip'), line = () => [...document.querySelectorAll('.scroll .dayh,.scroll .it')].filter(e => e !== row);
  grip.onkeydown = e => {
    const up = e.key === 'ArrowUp'; if (!up && e.key !== 'ArrowDown') return; e.preventDefault();
    const sec = row.parentNode, near = up ? row.previousElementSibling : row.nextElementSibling;
    if (near?.classList.contains('it')) up ? near.before(row) : near.after(row);
    else if (up) { const p = sec.previousElementSibling; if (!p?.classList.contains('day')) return; [...p.querySelectorAll('.dayh,.it')].pop().after(row); }
    else { const n = sec.nextElementSibling; if (!n?.classList.contains('day')) return; n.querySelector('.dayh').after(row); }
    keepOrder(); grip.focus();
  };
  grip.onpointerdown = e => {
    if (e.button || drag) return; e.preventDefault(); drag = { row }; row.classList.add('drag');
    // 카드 자리는 화면에서 다시 재지 않고 목록 안의 자리(offsetTop)로 셈한다. 비켜나는 중인 카드도 정확하고 빠르다.
    const s = $('.scroll'), box = s.getBoundingClientRect(), mid = o => o.offsetTop + o.offsetHeight / 2, off = e.clientY - box.top + s.scrollTop - mid(row); let y = e.clientY, shift = 0, last = 0;
    const place = () => {
      const at = y - off - box.top + s.scrollTop, l = line(), a = l.filter(o => mid(o) < at).pop() || l[0];
      if (a.nextElementSibling !== row) { const was = l.map(o => o.offsetTop); a.after(row); l.forEach((o, k) => glideRow(o, was[k] - o.offsetTop)); }
      shift = at - mid(row); row.style.transform = `translateY(${shift}px)`;
    };
    const mv = v => { if (v.pointerId === e.pointerId) y = v.clientY; };
    const roll = now => { // 화면을 그릴 때마다 한 번만 옮긴다. 위아래 끝에 가까울수록 빨리 넘긴다
      if (drag?.row !== row) return; const t = Math.min(32, now - (last || now)); last = now;
      const top = $('.strip').getBoundingClientRect().bottom + 50 - y, end = y - box.bottom + 60, k = top > 0 ? -Math.min(top, 60) : end > 0 ? Math.min(end, 60) : 0;
      if (k) s.scrollTop += Math.sign(k) * Math.max(1, Math.round(Math.abs(k) * t / 90)); place(); requestAnimationFrame(roll);
    };
    const end = v => {
      if (v.pointerId !== e.pointerId) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      if (row.isConnected) place(); drag = null; row.classList.remove('drag'); row.style.transform = ''; if (!row.isConnected) return;
      glideRow(row, shift, 1); keepOrder(); setTimeout(() => { if (later && !drag && !sheet.open) render(); }, 200);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end); requestAnimationFrame(roll);
  };
}
// 자리가 바뀐 카드를 앞 자리에서 새 자리로 부드럽게 옮긴다. 아직 움직이는 중이면 지금 보이는 곳에서 이어 간다.
function glideRow(o, d, front) {
  if (!d || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const run = o.getAnimations().filter(a => a.id === 'glide'); if (run.length) { d += new DOMMatrixReadOnly(getComputedStyle(o).transform).m42; run.forEach(a => a.cancel()); }
  const z = front ? { zIndex: 2 } : {}; o.animate([{ transform: `translateY(${d}px)`, ...z }, { transform: 'none', ...z }], { id: 'glide', duration: 170, easing: 'cubic-bezier(.2,.7,.3,1)' });
}
function cardSpy() {
  const c = $('.cards'); let tm; const f = c.querySelector(`[data-pc="${focusId}"]`); if (f) c.scrollLeft = f.offsetLeft - 20;
  c.onscroll = () => { clearTimeout(tm); tm = setTimeout(() => {
    const mid = c.getBoundingClientRect().left + c.clientWidth / 2, e = [...c.querySelectorAll('[data-pc]')].find(x => { const r = x.getBoundingClientRect(); return r.left <= mid && r.right >= mid; });
    if (!e || e.dataset.pc === focusId) return; focusId = e.dataset.pc; drawMap();
    const i = curTrip()?.items.find(x => x.id === focusId); if (!map || !i || !hasLoc(i)) return;
    if (wholeDay && map.getZoom() < 14) map.jump(i, 14); else map.glide(i); wholeDay = false; drawPins(); // 처음 넘길 때만 확대하고, 그 뒤에는 손으로 맞춘 배율을 지킨다
  }, 120); };
}

/* ---------- 장소 찾기 ---------- */
let lastCall = 0;
async function searchCity(q) { // 새 여행의 도시 찾기. 도시 이름을 저장하므로 저장 제한이 없는 OpenStreetMap에서 찾는다.
  const wait = lastCall + 1100 - Date.now(); lastCall = Date.now() + Math.max(0, wait); // 검색 서버 사용 규칙: 초당 1회 이하
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 5, 'accept-language': 'ko', q }), { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(r.status);
  const seen = new Set();
  return (await r.json()).map(x => { const parts = x.display_name.split(', '); return { name: (x.name || parts[0]).split(';')[0].trim(), addr: parts.slice(1).filter(p => !/^[\d-]+$/.test(p)).slice(0, 3).join(', '), lat: +(+x.lat).toFixed(6), lng: +(+x.lon).toFixed(6) }; })
    .filter(x => { const k = x.name + x.lat.toFixed(3) + x.lng.toFixed(3); return x.name && !seen.has(k) && seen.add(k); });
}
// 주변 찾기 결과: 가까이 있는 같은 이름의 관광지는 하나만 남기고, 한국어 이름이 있는 곳을 먼저 보여 준다.
function tidy(l, cat) {
  const out = []; for (const r of l) if (cat !== 'see' || !out.some(o => o.name === r.name && Math.abs(o.lat - r.lat) < .01 && Math.abs(o.lng - r.lng) < .01)) out.push(r);
  const ko = r => /[가-힣]/.test(r.name) ? 0 : 1; return out.sort((a, b) => ko(a) - ko(b)).slice(0, 20);
}
async function runSearch(params, keepView, force) {
  const a = add; a.results = []; a.msg = '찾는 중…'; render(); const no = a.no = (a.no || 0) + 1;
  let res, msg = ''; try { res = await search(params); if (!res.length) msg = keepView ? '지도에 보이는 곳 주변에 결과가 없어요. 지도를 옮기거나 넓혀서 다시 눌러 주세요.' : '결과가 없어요. 도시 이름을 함께 넣어 보세요. [나만의 장소]로 직접 넣을 수도 있어요.'; }
  catch (e) { res = []; msg = findErr(e); }
  if (add !== a || a.no !== no) return;
  if (force) res = tidy(res, force);
  a.results = res.map(r => a.sel.find(s => s.name === r.name && s.lat === r.lat && s.lng === r.lng) || r); a.msg = msg; if (!keepView && res.length) a.fit++; render();
}
function nearby(cat, first) {
  const go = () => { add.mode = cat; add.q = ''; runSearch({ cat, near: map.box() }, true, cat); };
  if (!map) { if (first) return; return toast('지도를 불러온 뒤에 쓸 수 있어요'); }
  go();
}
function find(q) {
  q = q.trim(); if (!q) return; add.q = q; add.mode = '';
  const c = parseCoords(q);
  if (c) { add.results = [{ name: c.name || '붙여넣은 위치', addr: '', cat: 'see', lat: c.lat, lng: c.lng }]; add.msg = ''; add.fit++; return render(); }
  if (/^https?:/i.test(q)) { add.results = []; add.msg = '이 주소에는 위치가 들어 있지 않아요. 짧은 주소라면 브라우저에서 연 뒤 주소창의 긴 주소를 붙여넣어 주세요.'; return render(); }
  runSearch({ q, ...(map ? { near: map.box() } : {}) });
}
function parseCoords(s) {
  let d = s; try { d = decodeURIComponent(s); } catch { /* 원문 그대로 사용 */ }
  const m = d.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || d.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || d.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || d.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m || Math.abs(m[1]) > 90 || Math.abs(m[2]) > 180) return null;
  const n = d.match(/\/place\/([^/@]+)/); return { lat: +m[1], lng: +m[2], name: n ? n[1].replace(/\+/g, ' ') : '' };
}
function toggle(r) { const k = add.sel.indexOf(r); if (k >= 0) { add.sel.splice(k, 1); return render(); } named(r, () => { if (add && !add.sel.includes(r)) { add.sel.push(r); render(); } }); }
function catPick(cur, set) {
  const box = h('div', { class: 'cats', role: 'group', 'aria-label': '분류' });
  const draw = () => box.replaceChildren(...Object.entries(CATS).map(([k, v]) => h('button', { type: 'button', style: catColor(k), 'aria-pressed': String(k === cur), onclick: () => { cur = k; set(k); draw(); } }, v[0]))); draw(); return box;
}
function mineForm() {
  const name = h('input', { id: 'mineName', maxlength: 100, placeholder: '장소 이름', 'aria-label': '장소 이름', value: add.mineName || '', oninput: e => add.mineName = e.target.value });
  return h('div', { class: 'mine' }, name, h('p', { id: 'mineState' }, mineText()), catPick(add.cat, k => { add.cat = k; drawMap(); }),
    h('button', { class: 'pill blue', onclick: () => { const n = name.value.trim(); if (!n) { toast('장소 이름을 입력하세요'); return name.focus(); } add.sel.push({ name: n, addr: '', cat: add.cat, ...(add.pt || {}) }); add.pt = null; add.mineName = ''; render(); } }, '이 장소 선택'));
}
const mineText = () => add.pt ? '위치를 지정했어요. 지도를 다시 누르면 바뀝니다.' : '지도를 누르면 위치가 지정됩니다. 위치 없이 이름만 넣어도 돼요.';
function mineState() { const e = $('#mineState'); if (e) e.textContent = mineText(); }

/* ---------- 아래 창 ---------- */
const sheet = $('#sheet');
function openSheet(...kids) { sheet.replaceChildren(...kids.flat(Infinity).filter(Boolean)); if (!sheet.open) sheet.showModal(); }
sheet.onclick = e => { if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) sheet.close(); } };
function daySheet(t, pick) { openSheet(h('h2', {}, '날짜 선택'), [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d); return h('button', { class: 'opt', onclick: () => { sheet.close(); pick(d); } }, `day ${d + 1}`, h('span', {}, `${md(x)}/${wd(x)}`)); })); }
// 시간은 선택 사항이다. 넣은 시간이 없으면 입력칸 대신 [+ 시간 추가]만 보인다.
function timeSlot(value) {
  const input = h('input', { type: 'time', value, 'aria-label': '시간' }), el = h('div', { class: 'tslot' });
  const show = on => el.replaceChildren(...(on ? [input, h('button', { type: 'button', class: 'tx0', 'aria-label': '시간 빼기', title: '시간 빼기', onkeydown: e => { if (e.key === 'Enter') e.stopPropagation(); }, onclick: () => { input.value = ''; show(false); el.firstChild.focus(); } }, '×')]
    : [h('button', { type: 'button', class: 'tadd', onkeydown: e => { if (e.key === 'Enter') e.stopPropagation(); }, onclick: () => { show(true); input.focus(); } }, '+ 시간 추가')]));
  show(!!value); return { el, input };
}
function itemSheet(i) {
  if (lockStop()) return;
  const t = curTrip(); let cat = i.cat;
  const name = h('input', { value: i.name, maxlength: 100 }), slot = timeSlot(i.time), time = slot.input, memo = h('textarea', { rows: 3, maxlength: 1000, placeholder: '예약번호, 준비물 등' }), sel = h('select', {}, [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d); return h('option', { value: d, selected: d === i.day }, `day ${d + 1} · ${md(x)}/${wd(x)}`); }));
  memo.value = i.memo;
  openSheet(h('h2', {}, '장소 수정'),
    h('label', {}, '이름', name), catPick(cat, k => cat = k), h('label', {}, '날짜', sel), slot.el, h('label', {}, '메모', memo),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const n = name.value.trim(); if (!n) return toast('이름을 입력하세요');
      const T = curTrip(), x = T.items.find(v => v.id === i.id); if (!x || x.del) { sheet.close(); return toast('이미 삭제된 장소입니다'); }
      const d = +sel.value; if (d !== x.day) x.order = nextOrder(T, d); Object.assign(x, { name: n, cat, day: d, time: time.value, memo: memo.value.trim(), u: tick(x) }); sheet.close(); save(); } }, '저장')));
}
function remove(i, label) { if (lockStop()) return; const t = curTrip(), old = t.items.find(x => x.id === i.id); sheet.close(); if (!old || old.del) return save(); dropItem(t, i.id); save(); undoable(t, [old], `'${label.slice(0, 20)}' 삭제했어요`); } // 일행에게도 삭제가 전달되도록 표시만 남긴다.
const itDel = (i, label) => h('button', { class: 'idel', 'aria-label': `${label} 삭제`, onclick: () => remove(i, label) }, '×');
function memoSheet(d, i) {
  if (lockStop()) return;
  const m = h('textarea', { rows: 5, maxlength: 1000, 'aria-label': '메모', placeholder: '이동 방법, 챙길 것 등을 적어 두세요' }); m.value = i?.memo || '';
  openSheet(h('h2', {}, i ? '메모 수정' : '메모 추가'), m, h('div', { class: i ? 'g2' : '', style: 'margin-top:14px' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, '메모') }, '삭제'), h('button', { class: 'cta', onclick: () => {
    const v = m.value.trim(); if (!v) return toast('메모를 입력하세요'); const t = curTrip(), x = i && t.items.find(y => y.id === i.id);
    if (x) Object.assign(x, { memo: v, u: tick(x) }); else t.items.push({ id: uid(), cat: 'memo', day: d, order: nextOrder(t, d), name: '메모', time: '', memo: v, u: Date.now() }); sheet.close(); save(); } }, '저장')));
}
function dropTrip(t) { // 지운 직후에는 알림의 [되돌리기]로 그대로 살릴 수 있다
  if (tripOf(t.id)?.lock) { if (sheet.open) sheet.close(); return toast('잠긴 여행이에요. 일정에서 잠금을 풀고 지워 주세요.'); }
  if (!confirm(`'${t.name}' 여행을 ${linked() && !solo(t.id) ? me ? '내 계정에서' : '연결된 내 기기 모두에서' : '이 기기에서'} 삭제할까요?${isTeam(t) || t.room && !linked() ? ' 일행의 일정은 그대로 남아요.' : ''}`)) return;
  const old = state.trips.find(x => x.id === t.id); if (!old) return; disconnect(t.id); hubDrop(t.id); flTripGone(t.id); state.trips = state.trips.filter(x => x.id !== t.id); persist(); if (sheet.open) sheet.close(); if (route[0] === 'home') render(); else back('');
  toast(`'${t.name.slice(0, 20)}' 삭제했어요`, ['되돌리기', () => { if (!state.trips.some(x => x.id === old.id)) { state.trips.push(old); hubSet(old); persist(); } if (route[0] === 'home') render(); toast('되돌렸어요'); }]);
}
const tripDel = t => h('button', { class: 'tdel', 'aria-label': `${t.name} 여행 삭제`, title: '여행 삭제', onclick: e => { e.stopPropagation(); dropTrip(t); } }, '×');
/* 휴대폰: 여행 이름과 날짜를 그 자리에서 고친다 */
let calSt = null; // 펼친 달력 { id, a, b, m }. 화면을 다시 그려도 고르던 날짜가 남는다
function commitName(id, v) { const t = state.trips.find(x => x.id === id), n = v.trim(); if (!t || t.lock || !n || n === t.name) return false; Object.assign(t, { name: n, u: tick(t) }); persist(); return true; }
function nameSpot(t) {
  const h1 = h('h1', {}), show = () => { const n = state.trips.find(x => x.id === t.id)?.name || t.name; h1.replaceChildren(h('button', { class: 'nm', 'aria-label': `${n} 이름 고치기`, onclick: edit }, n, svg(ICON.pen))); };
  function edit() {
    if (lockStop()) return; const i = h('input', { class: 'nmin', maxlength: 60, 'aria-label': '여행 이름', enterkeyhint: 'done', value: state.trips.find(x => x.id === t.id)?.name || t.name }); let end = false;
    // 화면 전체를 다시 그리지 않는다. 다른 버튼을 눌러 끝냈을 때 그 버튼도 바로 눌리게 한다
    const fin = ok => { if (end) return; end = true; const done = ok && commitName(t.id, i.value); show(); if (done) toast('이름을 바꿨어요'); };
    i.onblur = () => fin(true); i.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); };
    h1.replaceChildren(i); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  }
  show(); return h1;
}
function calOpen(t) { if (lockStop()) return; calSt = calSt?.id === t.id ? null : { id: t.id, a: t.start, b: iso(dt(t.start, t.days - 1)), m: t.start.slice(0, 7) }; render(); }
const dateSpot = t => [h('p', { class: 'when1' }, h('button', { class: 'dpk', 'aria-expanded': String(calSt?.id === t.id), 'aria-label': `여행 날짜 ${period(t.start, t.days)} 바꾸기`, onclick: () => calOpen(t) }, `${period(t.start, t.days)} · ${t.days}일`)), calSt?.id === t.id && monthCal(t)];
function monthCal(t) {
  const c = calSt, f = dt(c.m + '-01'), y = f.getUTCFullYear(), m = f.getUTCMonth(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), turn = k => { c.m = iso(new Date(Date.UTC(y, m + k, 1))).slice(0, 7); render(); };
  const pick = s => {
    if (c.b || s < c.a) { c.a = s; c.b = null; return render(); }
    const T = state.trips.find(x => x.id === t.id), days = Math.round((Date.parse(s) - Date.parse(c.a)) / 864e5) + 1;
    if (days > 60) return toast('60일까지 등록할 수 있어요'); if (days < used(T)) return toast(`day ${used(T)}에 일정이 있어요. 먼저 옮기거나 지워 주세요.`);
    calSt = null; if (T.start === c.a && T.days === days) return render(); const old = { start: T.start, days: T.days }; Object.assign(T, { start: c.a, days, u: tick(T) }); save();
    toast('날짜를 바꿨어요', ['되돌리기', () => { const x = state.trips.find(v => v.id === t.id); if (!x) return; if (old.days < used(x)) return toast('그 사이 넣은 일정이 있어 되돌릴 수 없어요'); Object.assign(x, old, { u: tick(x) }); save(); toast('되돌렸어요'); }]);
  };
  return h('div', { class: 'mcal' }, h('div', { class: 'mh' }, h('button', { 'aria-label': '이전 달', onclick: () => turn(-1) }, '‹'), h('b', {}, `${y}년 ${m + 1}월`), h('button', { 'aria-label': '다음 달', onclick: () => turn(1) }, '›')),
    h('div', { class: 'month' }, [...'일월화수목금토'].map(x => h('span', { class: 'wk' }, x)), [...Array(f.getUTCDay())].map(() => h('span')), [...Array(n).keys()].map(k => { const s = iso(new Date(+f + k * 864e5)); return h('button', { 'data-d': s, 'aria-label': `${m + 1}월 ${k + 1}일`, 'aria-pressed': String(s >= c.a && s <= (c.b || c.a)), class: (dt(s).getUTCDay() ? '' : 'sun ') + (s === c.a ? 'a ' : '') + (s === (c.b || c.a) ? 'b ' : '') + (c.b && s > c.a && s < c.b ? 'in' : ''), onclick: () => pick(s) }, String(k + 1)); })),
    h('p', { role: 'status' }, c.b ? '바꾸려면 출발일을 누르세요' : '이제 도착일을 누르세요'));
}
function tripSheet(t) { // PC에서만 쓴다
  const name = h('input', { value: t.name, maxlength: 60 });
  openSheet(h('h2', {}, '여행 편집'), h('label', {}, '여행 이름', name), h('button', { class: 'cta', onclick: () => { if (lockStop()) return; const n = name.value.trim(); if (!n) return toast('여행 이름을 입력하세요'); Object.assign(curTrip(), { name: n, u: tick(curTrip()) }); sheet.close(); save(); } }, '이름 저장'),
    h('button', { class: 'opt', onclick: () => { if (lockStop()) return; draft = { edit: t.id, cities: t.cities, start: t.start, end: iso(dt(t.start, t.days - 1)) }; sheet.close(); go('dates'); } }, '날짜 변경', h('span', {}, period(t.start, t.days))),
    h('button', { class: 'opt', onclick: importSheet }, '일행에게 받은 일정 합치기'),
    h('button', { class: 'opt red', onclick: () => dropTrip(t) }, '여행 삭제'));
}

/* ---------- 공유 ---------- */
// 일정은 주소의 # 뒤에 담는다. 이 부분은 서버로 전송되지 않는다.
async function pipe(b, s) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer()); }
async function encode(t) { let s = ''; for (const x of await pipe(new TextEncoder().encode(JSON.stringify(t)), new CompressionStream('deflate-raw'))) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function unpack(s) { return JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); }
const decode = async s => clean(await unpack(s));
const LOCAL = /^(localhost|127\.|192\.168\.|10\.|$)/.test(location.hostname);
const localNote = () => LOCAL && h('p', { class: 'err' }, '지금은 인터넷에 올리지 않은 상태라 링크를 눌러서는 열리지 않아요. 앱을 게시한 뒤에 보낸 링크라야 일행이 열 수 있어요.');
function shareSheet() {
  const t = curTrip(); if (!syncOn()) return copySheet(); if (loginOn()) return teamSheet();
  const copy = copyOpts();
  if (!t.room) return openSheet(h('h2', {}, 'Together'), h('p', {}, '링크로 들어온 일행과 일정, 체크리스트, 가계부를 실시간으로 함께 써요. 누가 고치면 모두의 화면에 바로 반영됩니다.'), h('p', {}, '내용은 암호화해서 공유 서버에 올라가요. 링크를 가진 사람은 누구나 보고 고칠 수 있으니 일행에게만 보내 주세요.'),
    h('button', { class: 'cta', onclick: () => { curTrip().room = newSecret(); save(); shareSheet(); } }, '실시간 공유 시작'), copy);
  const url = baseUrl() + '#r=' + t.room, box = h('textarea', { id: 'shareUrl', rows: 2, readonly: true, 'aria-label': '초대 링크' }); box.value = url;
  openSheet(h('h2', {}, '일행 초대'), h('p', {}, '이 링크를 일행에게 보내면 함께 일정을 짤 수 있어요. 아이폰 홈 화면 앱에서는 첫 화면의 [일행에게 받은 일정 열기]에 붙여넣으면 돼요.'), linked() && h('p', {}, '링크를 가진 사람은 누구나 이 여행을 보고 고칠 수 있으니 일행에게만 보내 주세요.'), localNote(), box,
    h('div', { class: navigator.share ? 'g2' : '', style: 'margin-top:14px' }, h('button', { class: 'cta' + (navigator.share ? ' gray' : ''), onclick: () => copyText(url, box) }, '링크 복사'), navigator.share && h('button', { class: 'cta', onclick: () => navigator.share({ title: t.name, url }).then(() => sheet.close(), () => {}) }, '보내기')),
    copy, h('button', { class: 'opt red', onclick: () => { const T = curTrip(); if (!confirm(linked() ? '일행과 공유를 끌까요? 지금까지의 일정은 양쪽에 남고, 이후 바뀐 내용은 내 기기끼리만 주고받아요.' : '이 기기에서 실시간 공유를 끌까요? 지금까지의 일정은 남고, 이후 바뀐 내용은 주고받지 않습니다.')) return; disconnect(t.id); delete T.room; hubSet(T); sheet.close(); save(); } }, linked() ? '일행과 공유 끄기' : '이 기기에서 실시간 공유 끄기'));
}
async function copyText(url, box) { try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); sheet.close(); } catch { box.select(); toast('자동 복사가 막혔어요. 선택된 링크를 직접 복사해 주세요.'); } }
const snapshot = t => { const { room, lock, ...x } = t; return { ...x, items: t.items.filter(i => i.cat !== 'talk') }; }; // 사본에는 초대 열쇠와 옛 대화 기록을 넣지 않는다.
async function copySheet() {
  const t = curTrip(); let url; try { url = baseUrl() + '#t=' + await encode(snapshot(t)); } catch { return toast('이 브라우저에서는 링크를 만들 수 없습니다. 업데이트해 주세요.'); }
  const box = h('textarea', { id: 'shareUrl', rows: 3, readonly: true, 'aria-label': '공유 링크' }); box.value = url;
  openSheet(h('h2', {}, '일정 사본 보내기'), h('p', {}, '링크를 받은 일행은 일정을 보고 고칠 수 있어요. 고친 뒤 다시 보내 준 링크를 열면 내 일정과 합쳐집니다.'), h('p', {}, '보낸 시점의 일정이 담겨요. 이후 바꾼 내용은 링크를 다시 보내야 전달되고, 링크를 가진 사람은 메모와 예약번호까지 볼 수 있어요.'),
    LOCAL && h('p', { class: 'err' }, '지금은 인터넷에 올리지 않은 상태라 링크를 눌러서는 열리지 않아요. 일행도 이 앱을 쓰고 있다면 [받은 일정 열기]에 붙여넣어 열 수 있어요.'), box,
    h('div', { class: 'g2', style: 'margin-top:14px' }, h('button', { class: 'cta gray', onclick: () => copyText(url, box) }, '링크 복사'),
      navigator.share ? h('button', { class: 'cta', onclick: () => navigator.share({ title: t.name, url }).then(() => sheet.close(), () => {}) }, '보내기') : h('button', { class: 'cta', onclick: () => fileSave(t) }, '파일로 저장')),
    navigator.share && h('button', { class: 'opt', onclick: () => fileSave(t) }, '파일로 저장'));
}
function fileSave(t) { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(snapshot(t))], { type: 'application/json' })), download: t.name.replace(/[\\/:*?"<>|]/g, '_') + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function importSheet() {
  const link = h('textarea', { rows: 4, id: 'inLink' }), file = h('input', { type: 'file', accept: '.json,application/json' }), err = h('p', { class: 'err', role: 'alert' });
  openSheet(h('h2', {}, '받은 일정 열기'), h('label', {}, '받은 링크 붙여넣기', link), h('label', {}, '또는 저장한 파일', file), err, h('button', { class: 'cta', onclick: async () => {
    const m = link.value.replace(/\s+/g, '').match(/#([trdjv])=([\w-]+)/); if (!m && !file.files[0]) { err.textContent = '일정 링크를 붙여넣거나 파일을 선택하세요.'; return; }
    if (m?.[1] === 'j') { sheet.close(); return openInvite(m[2]); } if (m?.[1] === 'v') { sheet.close(); return go('view/' + m[2]); } if (m?.[1] === 'r') return joinRoom(m[2]); if (m?.[1] === 'd') return joinLink(m[2]);
    try { receive(m ? await decode(m[2]) : clean(JSON.parse(await file.files[0].text()))); } catch { err.textContent = '일정을 읽지 못했어요. 링크가 중간에 잘리지 않았는지 확인해 주세요.'; } } }, '열기'));
}
function receive(t) {
  const mine = state.trips.some(x => x.id === t.id);
  openSheet(h('h2', {}, t.room ? '이 여행에 참여할까요?' : mine ? '받은 내용을 합칠까요?' : '받은 일정을 추가할까요?'), h('p', {}, `${t.name} · ${period(t.start, t.days)} · 장소 ${live(t).filter(isPlace).length}곳`), mine && h('p', {}, '같은 장소를 양쪽에서 고쳤다면 나중에 고친 내용이 남아요.'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => sheet.close() }, '취소'), h('button', { class: 'cta', id: 'recvOk', onclick: () => {
      const k = state.trips.findIndex(x => x.id === t.id); if (k >= 0 && state.trips[k].lock && !t.room) { sheet.close(); return toast('잠긴 여행이에요. 일정에서 잠금을 풀고 합쳐 주세요.'); } if (k >= 0) mergeInto(state.trips[k], t); else state.trips.push(t); if (t.room || k < 0) hubSet(state.trips.find(x => x.id === t.id));
      persist(); sheet.close(); fitKey = ''; toast(mine ? '일정을 합쳤어요' : '일정을 추가했어요'); if (location.hash === '#/trip/' + t.id) render(); else go('trip/' + t.id); } }, t.room ? '참여하기' : mine ? '합치기' : '추가')));
}
async function fromHash() {
  const m = location.hash.match(/^#([trdjvm])=([\w-]*)/); history.replaceState(null, '', location.pathname); route = ['home']; add = null; render();
  if (m[1] === 'm') return openMoved(m[2]);
  if (m[1] === 'v') return back('view/' + m[2]); if (m[1] === 'j') return openInvite(m[2]); if (m[1] === 'r') return joinRoom(m[2]); if (m[1] === 'd') return joinLink(m[2]);
  try { receive(await decode(m[2])); } catch { toast('일정 링크를 읽지 못했어요. 링크가 잘렸을 수 있습니다.'); }
}
sheet.addEventListener('close', () => setTimeout(() => { if (later && !sheet.open) render(); }));
addEventListener('hashchange', onRoute);
Object.assign(SCREENS, EXTRA_SCREENS);
onRoute(); hubOpen(); moveNotice(); flLoad();
// 새 버전을 받으면 알린다. 처음 설치할 때는 알리지 않고, 입력창이나 다른 알림이 떠 있으면 끝난 뒤에 보여 준다.
function newVersion() { if (document.hidden || sheet.open || !$('#toast').hidden) return setTimeout(newVersion, 1000); toast('버전이 업데이트됐어요!', ['새로고침', () => location.reload()]); }
if ('serviceWorker' in navigator && isSecureContext) {
  const sw = navigator.serviceWorker; let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (had) newVersion(); had = true; });
  sw.register('sw.js').then(r => { const look = () => { if (!document.hidden) r.update().catch(() => {}); }; document.addEventListener('visibilitychange', look); setInterval(look, 18e5); }).catch(() => {});
}
navigator.storage?.persist?.();
