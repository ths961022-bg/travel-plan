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
const catColor = c => `--c:var(${(CATS[c] || CATS.see)[1]})`;
const ICON = { home: 'M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6', back: 'M20 12H4m7-7-7 7 7 7', share: 'M12 15V3m-4 4 4-4 4 4M4 13v7h16v-7', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14',
  menu: 'M4 6h16M4 12h16M4 18h16', plane: 'M3 13l18-9-6 17-4-7zM11 14l10-10', down: 'M5 9l7 7 7-7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 5 5', route: 'M9 21V9h9m-4-4 4 4-4 4M9 9V4',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v5m0 10v5M2 12h5m10 0h5', grip: 'M5 9h14M5 15h14' };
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
  return { id: t.id, name: str(t.name, 60) || '이름 없는 여행', start: t.start, days: Math.min(60, Math.max(1, Math.trunc(num(t.days)))), u: stamp(t.u), ...(/^[\w-]{22}$/.test(t.room) ? { room: t.room } : {}),
    cities: (Array.isArray(t.cities) ? t.cities : []).slice(0, 20).filter(c => c && geo(c)).map(c => ({ name: str(c.name, 60), lat: c.lat, lng: c.lng })),
    items: t.items.slice(0, 5000).filter(i => i && /^[a-z0-9]{1,40}$/.test(i.id)).map(i => {
      const o = { id: i.id, u: stamp(i.u) }; if (i.del) return { ...o, del: 1 };
      const cat = ['memo', 'flight'].includes(i.cat) || EXTRA.has(i.cat) || Object.hasOwn(CATS, i.cat) ? i.cat : 'see';
      Object.assign(o, { cat, day: Math.min(59, Math.max(cat === 'cost' ? -1 : 0, Math.trunc(num(i.day)))), order: num(i.order), name: str(i.name, 100) || '이름 없음', time: hm(i.time), memo: str(i.memo, 1000) });
      if (cat === 'flight') Object.assign(o, { from: str(i.from, 30), to: str(i.to, 30), end: hm(i.end) });
      if (cat === 'check') o.done = !!i.done;
      if (cat === 'talk') Object.assign(o, { by: id(i.by), at: stamp(i.at) });
      if (cat === 'cost') Object.assign(o, { amt: Math.max(0, num(i.amt)), cur: Object.hasOwn(CURS, i.cur) ? i.cur : 'KRW', rate: num(i.rate) > 0 ? i.rate : 1, type: Object.hasOwn(COST, i.type) ? i.type : 'etc', payer: id(i.payer), who: (Array.isArray(i.who) ? i.who : []).map(id).filter(Boolean).slice(0, 50), date: ymd(i.date), detail: str(i.detail, 100), done: !!i.done });
      if (geo(i)) { o.lat = i.lat; o.lng = i.lng; } return o;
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
  if (b.u > a.u || tie && b.u === a.u) Object.assign(a, { name: b.name, start: b.start, days: b.days, cities: b.cities, u: b.u });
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
function routeUrl(a, b) {
  if (inKorea(b)) return `https://map.kakao.com/link/to/${encodeURIComponent(b.name.replace(/[,/]/g, ' '))},${b.lat},${b.lng}`;
  return 'https://www.google.com/maps/dir/?api=1' + (a ? `&origin=${a.lat},${a.lng}` : '') + `&destination=${b.lat},${b.lng}`;
}
function prevOf(t, i) { const p = places(t, i.day).map(x => x.i).filter(hasLoc); return p[p.findIndex(x => x.id === i.id) - 1]; }

/* ---------- 지도 ---------- */
let map, mapReady = false, marks = [], fitKey = '', focusId = null, meMark;
const mapEl = $('#map');
async function startMap() {
  if (!window.maplibregl) { mapEl.textContent = '지도를 불러오지 못했습니다. 인터넷 연결을 확인하세요.'; return; }
  try {
    const style = await (await fetch('https://tiles.openfreemap.org/styles/bright')).json();
    for (const l of style.layers) if (JSON.stringify(l.layout?.['text-field'] ?? '').includes('name')) l.layout['text-field'] = ['coalesce', ['get', 'name:ko'], ['get', 'name:latin'], ['get', 'name']];
    for (const l of style.layers) if (l.id === 'label_other') l.minzoom = 16; // 동네 이름은 크게 확대했을 때만 보인다.
    map = new maplibregl.Map({ container: mapEl, style, center: [127.9, 36.3], zoom: 5, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true } });
    map.touchZoomRotate.disableRotation(); map.on('zoomend', drawPins);
    map.on('load', () => {
      map.addSource('path', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'path', type: 'line', source: 'path', paint: { 'line-color': '#555', 'line-width': 2, 'line-dasharray': [2, 2] } });
      mapReady = true; drawMap();
      mapEl.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); // 출처는 ⓘ를 누르면 펼쳐진다.
    });
    map.on('click', e => { mapPick(e.lngLat.wrap()); if (add?.mode === 'mine') { const p = e.lngLat.wrap(); add.pt = { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }; drawMap(); mineState(); } });
    new ResizeObserver(() => { map.resize(); if (mapEl.offsetWidth) drawMap(); }).observe(mapEl);
    drawMap();
  } catch { mapEl.textContent = '지도를 불러오지 못했습니다. 인터넷 연결을 확인하세요.'; }
}
function hostMap(el) { (wide.matches && document.body.classList.contains('withmap') ? $('#sideHost') : el || $('#mapStore')).append(mapEl); }
function mark(p, label, cat, big, onclick, title, cls = '', ids = []) {
  const el = h('div', { class: `pin ${big ? 'big' : cls}`, style: catColor(cat), title }, label);
  if (onclick) el.onclick = e => { e.stopPropagation(); onclick(); };
  const m = new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map); m.ids = ids; marks.push(m);
}
function drawMap() {
  if (!map) return;
  fitMap(); drawPins(); // 확대 정도가 정해진 뒤 겹친 핀을 묶는다
}
function drawPins() {
  marks.forEach(m => m.remove()); marks = [];
  const t = curTrip(); if (!t || !mapEl.offsetWidth) return;
  for (const { ps } of pinGroups(places(t, day).filter(x => hasLoc(x.i)))) {
    const { i, no } = ps[0];
    if (ps.length === 1) { mark(i, String(no), i.cat, i.id === focusId, add ? null : () => focusPlace(i), i.name, '', [i.id]); continue; }
    const at = k => ps.reduce((a, p) => a + p.i[k], 0) / ps.length;
    mark({ lat: at('lat'), lng: at('lng') }, groupLabel(ps.map(p => p.no)), i.cat, false, add ? null : () => openGroup(ps), ps.map(p => p.i.name).join(', '), ps.some(p => p.i.id === focusId) ? 'many on' : 'many', ps.map(p => p.i.id));
  }
  if (!add && wide.matches && pane === 'find' && route[0] === 'trip') for (const r of found) mark(r, svg(CATS[r.cat][2]), r.cat, false, () => addFound(r), `${r.name} · 누르면 추가`, 'cand2', [r]);
  if (!add) return;
  for (const r of add.results) mark(r, svg(CATS[r.cat][2]), r.cat, add.sel.includes(r), () => toggle(r), r.name, '', [r]);
  for (const r of add.sel) if (!add.results.includes(r)) mark(r, svg(CATS[r.cat][2]), r.cat, true, null, r.name);
  if (add.mode === 'mine' && add.pt) mark(add.pt, '', add.cat, true);
}
function fitMap() {
  const t = curTrip(); if (!t) return;
  const ps = places(t, day).filter(x => hasLoc(x.i));
  if (mapReady) map.getSource('path').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ps.length > 1 ? ps.map(x => [x.i.lng, x.i.lat]) : [] } });
  let pts = ps.map(x => x.i), key = [['add', 'map'].includes(route[0]) ? route[0] : 'trip', t.id, day, pts.map(p => p.id + p.lat + p.lng), wide.matches].join();
  if (add) {
    key = ['add', t.id, add.fit].join();
    if (add.results.length) pts = add.results;
  }
  if (!mapEl.offsetWidth || key === fitKey) return;
  fitKey = key;
  if (!pts.length) {
    const c = live(t).filter(hasLoc).sort((a, b) => Math.abs(a.day - day) - Math.abs(b.day - day))[0] || t.cities[0];
    if (c) map.jumpTo({ center: [c.lng, c.lat], zoom: 12 });
    return;
  }
  const la = pts.map(p => p.lat), lo = pts.map(p => p.lng);
  map.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: wide.matches ? 70 : Math.min(60, mapEl.offsetHeight / 5), maxZoom: 15, duration: 0 });
}
function focusPlace(i) {
  focusId = i.id; drawMap(); if (wide.matches) sideDays(curTrip());
  const c = document.querySelector(`[data-pc="${i.id}"]`) || document.querySelector(`[data-it="${i.id}"]`);
  c?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
}
function locate() {
  if (!navigator.geolocation) return toast('이 기기에서는 현재 위치를 쓸 수 없습니다');
  navigator.geolocation.getCurrentPosition(p => {
    const c = [p.coords.longitude, p.coords.latitude];
    meMark?.remove(); meMark = new maplibregl.Marker({ element: h('div', { class: 'me' }) }).setLngLat(c).addTo(map); map.easeTo({ center: c, zoom: 15 });
  }, () => toast('현재 위치를 가져오지 못했습니다. 위치 권한을 확인하세요.'), { timeout: 10000 });
}
const locBtn = () => h('button', { class: 'loc', 'aria-label': '현재 위치', onclick: locate }, svg(ICON.locate));
$('#mapBox').append(locBtn());

/* ---------- 화면 이동 ---------- */
let route = ['home'], day = 0, draft = null, add = null, picked = new Set();
const go = p => { location.hash = '/' + p; }, back = p => location.replace('#/' + p);
const ROUTES = ['trip', 'map', 'edit', 'add', 'check', 'cost'], curTrip = () => ROUTES.includes(route[0]) ? state.trips.find(t => t.id === route[1]) : null;
const scrolls = {};
function onRoute() {
  if (/^#[trd]=/.test(location.hash)) return fromHash();
  const p = location.hash.replace(/^#\//, '').split('/'), old = route;
  const moved = { prep: 'check', talk: 'trip' }[p[0]]; if (moved) return back(moved + '/' + p[1]); // 예전 주소
  route = p[0] ? p : ['home'];
  if ($('#sheet').open) $('#sheet').close();
  if (route[0] === 'example') {
    const old = state.trips.find(t => t.id === 'example5days');
    if (old) { const have = new Set(old.items.map(i => i.id)); old.items.push(...clean(exampleTrip(old.start)).items.filter(i => !have.has(i.id))); persist(); }
    else { const t = clean(exampleTrip(iso(dt(today(), 14)))); state.trips.push(t); hubSet(t); persist(); }
    return back('trip/example5days');
  }
  if (route[1] !== old[1]) { const t = curTrip(); day = t ? Math.max(0, todayIdx(t)) : 0; focusId = null; if (t) delete scrolls['trip/' + t.id]; }
  if (route[0] === 'add') { day = +route[2] || 0; add = { mode: '', results: [], sel: [], fit: 0, cat: route[3] || 'see', msg: '' }; } else add = null;
  if (route[0] === 'edit') picked = new Set();
  render();
  if (route[0] === 'add' && route[3]) nearby(route[3], true);
}
function render() {
  const s = $('.scroll'), key = $('#panel').dataset.key; if (s && key) scrolls[key] = s.scrollTop;
  let r = route[0];
  if (ROUTES.includes(r) && !curTrip()) return back('');
  if (r === 'dates' && !draft) return back('');
  if (r === 'dates' && wide.matches && !draft.edit) return back('city');
  if ((r === 'map' || r === 'edit') && wide.matches) return back('trip/' + route[1]);
  later = false;
  const t = curTrip(); if (t && day >= dayCount(t)) day = 0;
  if (t) connect(t);
  document.body.classList.toggle('withmap', !!t && !EXTRA_SCREENS[r]); document.body.dataset.screen = SCREENS[r] ? r : 'home'; drawTop(t);
  $('#mapStore').append(mapEl);
  const [kids, host] = (SCREENS[r] || SCREENS.home)(t);
  const draftText = holdDraft(); $('#panel').replaceChildren(...kids.filter(Boolean)); draftText(); $('#panel').dataset.key = route.join('/');
  hostMap(host); if (t && wide.matches) afterBoard(t); sideDays(t);
  const n = $('.scroll'); if (n) { const to = scrolls[route.join('/')]; if (to == null && r === 'trip' && day) { hold = Date.now() + 700; n.scrollTop = document.querySelector(`[data-day="${day}"]`).offsetTop - ($('.strip')?.offsetHeight || 0); } else n.scrollTop = to || 0; if (r === 'trip') n.onscroll = spy; }
  if (r === 'map') cardSpy(); if (r === 'trip') markDay();
  map?.resize(); drawMap(); rebase();
}
wide.onchange = render;
const bar = (parent, ...rest) => h('div', { class: 'bar' }, parent != null && icon('back', '뒤로', () => back(parent)), ...rest);
const homeBtn = () => h('button', { class: 'brand', 'aria-label': '여행이야기 홈으로', title: '홈으로', onclick: () => go('') }, svg(ICON.home), '여행이야기');
const dayChips = (t, pick) => [...Array(dayCount(t)).keys()].map(d => h('button', { 'aria-pressed': String(d === day), onclick: () => pick(d) }, 'day' + (d + 1)));
// 휴대폰 일정의 날짜 줄. 좌우로 밀어 고르고, 아래로 넘기면 보고 있는 날짜가 따라온다.
function dayBar(t) {
  const now = todayIdx(t);
  return h('div', { class: 'dbar' }, h('div', { class: 'days', role: 'group', 'aria-label': '날짜' }, [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d); return h('button', { 'data-d': d, 'aria-pressed': String(d === day), onclick: () => jump(d) }, h('b', {}, `day ${d + 1}`), h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('i', { title: '오늘' })); })),
    live(t).length > 0 && h('button', { class: 'e', onclick: () => go('edit/' + t.id) }, '편집'));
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
let hold = 0, spyT;
function spy() {
  clearTimeout(spyT); spyT = setTimeout(() => {
    if (Date.now() < hold || route[0] !== 'trip') return;
    const s = $('.scroll'), y = s.scrollTop + ($('.strip')?.offsetHeight || 0) + 60;
    let d = 0; document.querySelectorAll('[data-day]').forEach(e => { if (e.offsetTop <= y) d = +e.dataset.day; });
    if (s.scrollTop > 0 && s.scrollTop + s.clientHeight >= s.scrollHeight - 2 && !places(curTrip(), d).length) return;
    if (d !== day) { day = d; focusId = null; markDay(); sideDays(curTrip()); drawMap(); }
  }, 120);
}

/* ---------- 각 화면 ---------- */
const PALETTE = ['#368fff', '#1fc3b1', '#9360f7', '#fd5a63', '#f59a23'];
const ava = n => h('span', { class: 'ava', style: `--c:${PALETTE[[...n].reduce((a, c) => a + c.codePointAt(0), 0) % 5]}` }, [...n][0]);
const SCREENS = {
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
      try { found = (await search({ q, limit: 5 })).map(x => ({ name: x.name, sub: x.addr, lat: x.lat, lng: x.lng })); if (!found.length) toast('찾은 도시가 없습니다'); }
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
      box.replaceChildren(h('div', { class: 'wrap list' }, show.map(([a, l]) => [h('h3', {}, a), l.map(row)]).flat(), q && h('button', { class: 'pill', disabled: busy, onclick: look }, busy ? '찾는 중…' : `'${q}' 전 세계에서 찾기`)));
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
        if (days < used(t)) return toast(`day${used(t)}에 일정이 있어요. 먼저 옮기거나 지워 주세요.`);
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
    const host = h('div', { class: 'host' }), now = todayIdx(t);
    const secs = [...Array(dayCount(t)).keys()].map(d => {
      const list = dayItems(t, d), x = dt(t.start, d), out = []; let no = 0, prev = null;
      list.forEach((i, k) => {
        const cls = 'it' + (k ? '' : ' first') + (k === list.length - 1 ? ' last' : '');
        if (i.cat === 'memo') { out.push(h('div', { class: cls }, h('span', { class: 'no dot' }), h('button', { class: 'card note', 'aria-label': '메모 수정', onclick: () => memoSheet(d, i) }, links(i.memo, true)), itDel(i, '메모'))); return; }
        if (i.cat === 'flight') { out.push(h('div', { class: cls }, h('span', { class: 'no air' }, svg(ICON.plane)), h('button', { class: 'card', 'aria-label': `${i.name} 항공편 열기`, onclick: () => flightSheet(d, i) }, h('b', {}, i.name), h('small', {}, flightLine(i) || '항공편'), i.memo && h('span', { class: 'm' }, links(i.memo, true))), itDel(i, i.name))); return; }
        no++;
        if (prev && hasLoc(prev) && hasLoc(i)) out.push(h('a', { class: 'dist', href: routeUrl(prev, i), target: '_blank', rel: 'noopener', title: '직선거리 · 누르면 길찾기', 'aria-label': `${prev.name}에서 ${i.name}까지 직선 ${dist(prev, i)}, 길찾기` }, dist(prev, i)));
        prev = i;
        out.push(h('div', { class: cls, 'data-it': i.id }, h('span', { class: 'no', style: catColor(i.cat) }, String(no)),
          h('button', { class: 'card', 'aria-label': `${i.name} 열기`, onclick: () => openPlace(i) }, h('b', {}, i.name), h('small', {}, [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · ')), i.memo && h('span', { class: 'm' }, links(i.memo, true))), itDel(i, i.name)));
      });
      return h('section', { class: 'day', 'data-day': d }, h('div', { class: 'dayh' }, h('h2', { class: 'd' }, `day ${d + 1}`, h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('em', {}, '오늘')), dayDel(d)),
        out, h('div', { class: 'two' }, h('button', { onclick: () => go(`add/${t.id}/${d}`) }, '장소 추가'), h('button', { onclick: () => memoSheet(d) }, '메모 추가')));
    });
    return [[bar('', h('span', { class: 't' }, homeBtn()), icon('share', '공유', shareSheet), icon('map', '지도로 보기', () => go('map/' + t.id), 'maponly'), icon('menu', '메뉴', () => tripSheet(t))),
      h('div', { class: 'scroll', style: 'position:relative' }, h('div', { class: 'head' }, h('h1', {}, t.name, ' ', h('button', { onclick: () => tripSheet(t) }, '편집')), h('p', {}, period(t.start, t.days)), t.room && syncOn() && h('p', { id: 'syncState', role: 'status', 'data-s': conns.get(t.id)?.state || 'wait' }, STATES[conns.get(t.id)?.state || 'wait']),
        h('div', { class: 'pills' }, h('button', { class: 'pill blue mob', onclick: shareSheet }, '+ Together'), extraPills(t))),
        h('div', { class: 'strip' }, h('div', { class: 'smap' }, host, h('button', { class: 'open', 'aria-label': '지도 크게 보기', onclick: () => go('map/' + t.id) })), dayBar(t)), secs, h('div', { style: 'height:30vh' }))], host];
  },
  map(t) {
    const host = h('div', { class: 'host' }), ps = places(t, day);
    if (!ps.some(x => x.i.id === focusId)) focusId = ps.find(x => hasLoc(x.i))?.i.id || null;
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, t.name), h('small', {}, period(t.start, t.days))), icon('share', '공유', shareSheet), icon('menu', '메뉴', () => tripSheet(t))),
      h('div', { class: 'full' }, host, locBtn()), h('div', { class: 'chips' }, dayChips(t, d => { day = d; focusId = null; render(); })),
      h('div', { class: 'cards' }, ps.length ? ps.map(({ i, no }) => h('div', { class: 'pc', 'data-pc': i.id }, h('span', { class: 'thumb', style: catColor(i.cat) }, svg(CATS[i.cat][2])),
        h('button', { class: 't', onclick: () => placeSheet(i) }, h('b', {}, `${no}. ${i.name}`), h('small', {}, [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · '))),
        hasLoc(i) && wayBtn(t, i, 'round', svg(ICON.route)))) : h('button', { class: 'cta gray', onclick: () => go(`add/${t.id}/${day}`) }, `day${day + 1} 장소 추가`))], host];
  },
  edit(t) {
    const box = h('div', { class: 'scroll', style: 'position:relative' }), foot = h('div', { class: 'foot duo' });
    const row = i => { const e = h('div', { class: 'er', 'data-id': i.id }, h('input', { type: 'checkbox', checked: picked.has(i.id), 'aria-label': `${i.cat === 'memo' ? '메모' : i.name} 선택`, onchange: v => { v.target.checked ? picked.add(i.id) : picked.delete(i.id); bottom(); } }),
      h('span', { class: 't' }, h('b', {}, i.cat === 'memo' ? '메모' : i.name), h('small', {}, i.cat === 'memo' ? i.memo.slice(0, 40) : i.cat === 'flight' ? '항공편' : CATS[i.cat][0])), h('button', { class: 'grip', 'aria-label': `${i.name || '메모'} 순서 변경, 위아래 화살표 키 사용` }, svg(ICON.grip)));
      dragRow(e, box, commit); return e; };
    for (let d = 0; d < dayCount(t); d++) { const x = dt(t.start, d); box.append(h('div', { class: 'eh', 'data-head': d }, `day ${d + 1} `, h('span', {}, `${md(x)}/${wd(x)}`)), ...dayItems(t, d).map(row)); }
    function commit() {
      const T = curTrip(); let d = 0, k = 0;
      for (const e of box.children) { if (e.dataset.head) { d = +e.dataset.head; k = 0; continue; }
        const i = T.items.find(x => x.id === e.dataset.id); if (i && !i.del && (i.day !== d || i.order !== k)) Object.assign(i, { day: d, order: k, u: tick(i) }); k++; }
      persist(); drawMap();
    }
    function bottom() {
      const n = picked.size, T = curTrip();
      foot.replaceChildren(h('button', { class: 'cta gray', disabled: !n, onclick: () => { const olds = T.items.filter(i => picked.has(i.id) && !i.del); olds.forEach(i => dropItem(T, i.id)); picked = new Set(); save(); undoable(T, olds, `${olds.length}개를 삭제했어요`); } }, '삭제'),
        h('button', { class: 'cta gray', disabled: !n, onclick: () => daySheet(T, d => { for (const i of live(T).filter(i => picked.has(i.id) && i.day !== d).sort((a, b) => a.day - b.day || a.order - b.order)) Object.assign(i, { order: nextOrder(T, d), day: d, u: tick(i) }); picked = new Set(); save(); }) }, '다른 날로 이동'));
    }
    bottom();
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '일정 편집')), h('button', { class: 'pill sm on', onclick: () => back('trip/' + t.id) }, '완료')), box, foot]];
  },
  add(t) {
    const host = h('div', { class: 'host' });
    const input = h('input', { type: 'search', id: 'q', placeholder: '관광지/맛집/숙소 검색', 'aria-label': '장소 검색', enterkeyhint: 'search', value: add.q || '' });
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) find(input.value); };
    const chip = (m, n) => h('button', { 'aria-pressed': String(add.mode === m), onclick: () => { if (m === 'mine') { add.mode = m; add.results = []; add.msg = ''; add.pt = null; render(); } else nearby(m); } }, n);
    const x = dt(t.start, day);
    return [[bar('trip/' + t.id, input, icon('search', '검색', () => find(input.value))), h('div', { class: 'addmap' }, host),
      h('div', { class: 'chips' }, chip('eat', '맛집'), chip('see', '관광'), chip('stay', '숙소'), chip('shop', '쇼핑'), chip('mine', '나만의 장소')),
      h('div', { class: 'scroll' }, h('div', { class: 'list' }, add.mode === 'mine' ? mineForm() : [add.msg && h('div', { class: 'none' }, add.msg),
        !add.msg && !add.results.length && h('div', { class: 'none' }, '이름으로 검색하거나, 위 버튼으로 지도에 보이는 곳 주변을 찾아보세요. 구글 지도의 긴 주소를 붙여넣어도 됩니다.'),
        add.results.map(r => h('div', { class: 'row', ...glow(r) }, h('span', { class: 'thumb', style: catColor(r.cat) }, svg(CATS[r.cat][2])), h('span', { class: 't' }, h('b', {}, r.name), h('small', {}, `${CATS[r.cat][0]}${r.addr ? ' · ' + r.addr : ''}`)),
          h('button', { class: 'pill sm' + (add.sel.includes(r) ? ' on' : ''), 'aria-label': `${r.name} ${add.sel.includes(r) ? '선택 취소' : '선택'}`, onclick: () => toggle(r) }, add.sel.includes(r) ? '취소' : '선택')))])),
      add.sel.length > 0 && h('div', { class: 'picked' }, add.sel.map(r => h('button', { 'aria-label': `${r.name} 빼기`, onclick: () => toggle(r) }, r.name + ' ×'))),
      h('div', { class: 'foot' }, h('button', { class: 'cta', disabled: !add.sel.length, onclick: () => {
        t = curTrip(); for (const r of add.sel) t.items.push({ id: uid(), cat: r.cat, day, order: nextOrder(t, day), name: r.name.slice(0, 100), time: '', memo: '', u: Date.now(), ...(hasLoc(r) ? { lat: r.lat, lng: r.lng } : {}) });
        persist(); back('trip/' + t.id); } }, `day${day + 1} (${md(x)}/${wd(x)})에 ${add.sel.length ? add.sel.length + '곳 ' : ''}추가`))], host];
  }
};
/* 순서 끌기: 날짜 머리글을 넘으면 그 날로 옮겨진다. */
function dragRow(row, box, commit) {
  const grip = row.querySelector('.grip');
  const shift = dir => { const o = dir < 0 ? row.previousElementSibling : row.nextElementSibling; if (!o || dir < 0 && o === box.firstElementChild) return; dir < 0 ? o.before(row) : o.after(row); };
  grip.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); shift(d); grip.focus(); commit(); } };
  grip.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); row.classList.add('drag'); let y = e.clientY, on = true;
    const place = () => { for (const o of box.children) { if (o === row) continue; const r = o.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) { const up = y < r.top + r.height / 2 && o !== box.firstElementChild; if (up ? o.previousElementSibling !== row : o.nextElementSibling !== row) up ? o.before(row) : o.after(row); break; } } };
    const mv = v => { if (v.pointerId === e.pointerId) { y = v.clientY; place(); } };
    const tick = () => { if (!on) return; const r = box.getBoundingClientRect(), k = y < r.top + 50 ? -8 : y > r.bottom - 50 ? 8 : 0; if (k) { box.scrollTop += k; place(); } requestAnimationFrame(tick); };
    const end = v => { if (v.pointerId !== e.pointerId) return; on = false; row.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); commit(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end); tick();
  };
}
function cardSpy() {
  const c = $('.cards'); let tm; const f = c.querySelector(`[data-pc="${focusId}"]`); if (f) c.scrollLeft = f.offsetLeft - 20;
  c.onscroll = () => { clearTimeout(tm); tm = setTimeout(() => {
    const mid = c.getBoundingClientRect().left + c.clientWidth / 2, e = [...c.querySelectorAll('[data-pc]')].find(x => { const r = x.getBoundingClientRect(); return r.left <= mid && r.right >= mid; });
    if (!e || e.dataset.pc === focusId) return; focusId = e.dataset.pc; drawMap();
    const i = curTrip()?.items.find(x => x.id === focusId); if (i && hasLoc(i)) map?.easeTo({ center: [i.lng, i.lat] });
  }, 120); };
}

/* ---------- 장소 찾기 ---------- */
let lastCall = 0;
async function search(params) {
  const wait = lastCall + 1100 - Date.now(); lastCall = Date.now() + Math.max(0, wait); // 검색 서버 사용 규칙: 초당 1회 이하
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 15, 'accept-language': 'ko', ...params }), { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(r.status);
  const type = x => x.category === 'shop' || x.type === 'marketplace' ? 'shop' : /^(hotel|hostel|guest_house|motel|apartment|chalet)$/.test(x.type) ? 'stay' : /^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$/.test(x.type) ? 'eat' : /^(railway|aeroway|public_transport)$/.test(x.category) || /^(bus_station|ferry_terminal)$/.test(x.type) ? 'move' : 'see';
  const seen = new Set();
  return (await r.json()).map(x => { const parts = x.display_name.split(', '); return { name: (x.name || parts[0]).split(';')[0].trim(), addr: parts.slice(1).filter(p => !/^[\d-]+$/.test(p)).slice(0, 3).join(', '), lat: +(+x.lat).toFixed(6), lng: +(+x.lon).toFixed(6), cat: type(x) }; })
    .filter(x => { const k = x.name + x.lat.toFixed(3) + x.lng.toFixed(3); return x.name && !seen.has(k) && seen.add(k); });
}
// 주변 찾기 결과: 가까이 있는 같은 이름의 관광지는 하나만 남기고, 한국어 이름이 있는 곳을 먼저 보여 준다.
function tidy(l, cat) {
  const out = []; for (const r of l) if (cat !== 'see' || !out.some(o => o.name === r.name && Math.abs(o.lat - r.lat) < .01 && Math.abs(o.lng - r.lng) < .01)) out.push(r);
  const ko = r => /[가-힣]/.test(r.name) ? 0 : 1; return out.sort((a, b) => ko(a) - ko(b)).slice(0, 20);
}
const box4 = b => [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].map(v => v.toFixed(5)).join();
async function runSearch(params, keepView, force) {
  const a = add; a.results = []; a.msg = '찾는 중…'; render(); const no = a.no = (a.no || 0) + 1;
  let res, msg = ''; try { res = await search(params); if (!res.length) msg = keepView ? '지도에 보이는 곳 주변에 결과가 없어요. 지도를 옮기거나 넓혀서 다시 눌러 주세요.' : '결과가 없어요. 도시 이름을 함께 넣거나 현지어로 찾아보세요. [나만의 장소]로 직접 넣을 수도 있어요.'; }
  catch { res = []; msg = '검색하지 못했어요. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.'; }
  if (add !== a || a.no !== no) return;
  if (force) { res = tidy(res, force); res.forEach(r => r.cat = force); }
  a.results = res.map(r => a.sel.find(s => s.name === r.name && s.lat === r.lat && s.lng === r.lng) || r); a.msg = msg; if (!keepView && res.length) a.fit++; render();
}
function nearby(cat, first) {
  const go = () => { add.mode = cat; add.q = ''; runSearch({ q: { eat: '[restaurant]', see: '[attraction]', stay: '[hotel]', shop: '[mall]' }[cat], limit: 40, bounded: 1, viewbox: box4(map.getBounds()) }, true, cat); };
  if (!map) { if (first) return; return toast('지도를 불러온 뒤에 쓸 수 있어요'); }
  go();
}
function find(q) {
  q = q.trim(); if (!q) return; add.q = q; add.mode = '';
  const c = parseCoords(q);
  if (c) { add.results = [{ name: c.name || '붙여넣은 위치', addr: '', cat: 'see', lat: c.lat, lng: c.lng }]; add.msg = ''; add.fit++; return render(); }
  if (/^https?:/i.test(q)) { add.results = []; add.msg = '이 주소에는 위치가 들어 있지 않아요. 짧은 주소라면 브라우저에서 연 뒤 주소창의 긴 주소를 붙여넣어 주세요.'; return render(); }
  runSearch({ q, ...(map ? { viewbox: box4(map.getBounds()) } : {}) });
}
function parseCoords(s) {
  let d = s; try { d = decodeURIComponent(s); } catch { /* 원문 그대로 사용 */ }
  const m = d.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || d.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || d.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || d.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m || Math.abs(m[1]) > 90 || Math.abs(m[2]) > 180) return null;
  const n = d.match(/\/place\/([^/@]+)/); return { lat: +m[1], lng: +m[2], name: n ? n[1].replace(/\+/g, ' ') : '' };
}
function toggle(r) { const k = add.sel.indexOf(r); k >= 0 ? add.sel.splice(k, 1) : add.sel.push(r); render(); }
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
function remove(i, label) { const t = curTrip(), old = t.items.find(x => x.id === i.id); sheet.close(); if (!old || old.del) return save(); dropItem(t, i.id); save(); undoable(t, [old], `'${label.slice(0, 20)}' 삭제했어요`); } // 일행에게도 삭제가 전달되도록 표시만 남긴다.
const itDel = (i, label) => h('button', { class: 'idel', 'aria-label': `${label} 삭제`, onclick: () => remove(i, label) }, '×');
function memoSheet(d, i) {
  const m = h('textarea', { rows: 5, maxlength: 1000, 'aria-label': '메모', placeholder: '이동 방법, 챙길 것 등을 적어 두세요' }); m.value = i?.memo || '';
  openSheet(h('h2', {}, i ? '메모 수정' : '메모 추가'), m, h('div', { class: i ? 'g2' : '', style: 'margin-top:14px' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, '메모') }, '삭제'), h('button', { class: 'cta', onclick: () => {
    const v = m.value.trim(); if (!v) return toast('메모를 입력하세요'); const t = curTrip(), x = i && t.items.find(y => y.id === i.id);
    if (x) Object.assign(x, { memo: v, u: tick(x) }); else t.items.push({ id: uid(), cat: 'memo', day: d, order: nextOrder(t, d), name: '메모', time: '', memo: v, u: Date.now() }); sheet.close(); save(); } }, '저장')));
}
function dropTrip(t) { // 지운 직후에는 알림의 [되돌리기]로 그대로 살릴 수 있다
  if (!confirm(`'${t.name}' 여행을 ${linked() ? '연결된 내 기기 모두에서' : '이 기기에서'} 삭제할까요?${t.room && !linked() ? ' 일행의 일정은 그대로 남아요.' : ''}`)) return;
  const old = state.trips.find(x => x.id === t.id); if (!old) return; disconnect(t.id); hubDrop(t.id); state.trips = state.trips.filter(x => x.id !== t.id); persist(); if (sheet.open) sheet.close(); if (route[0] === 'home') render(); else back('');
  toast(`'${t.name.slice(0, 20)}' 삭제했어요`, ['되돌리기', () => { if (!state.trips.some(x => x.id === old.id)) { state.trips.push(old); hubSet(old); persist(); } if (route[0] === 'home') render(); toast('되돌렸어요'); }]);
}
const tripDel = t => h('button', { class: 'tdel', 'aria-label': `${t.name} 여행 삭제`, title: '여행 삭제', onclick: e => { e.stopPropagation(); dropTrip(t); } }, '×');
function tripSheet(t) {
  const name = h('input', { value: t.name, maxlength: 60 });
  openSheet(h('h2', {}, '여행 편집'), h('label', {}, '여행 이름', name), h('button', { class: 'cta', onclick: () => { const n = name.value.trim(); if (!n) return toast('여행 이름을 입력하세요'); Object.assign(curTrip(), { name: n, u: tick(curTrip()) }); sheet.close(); save(); } }, '이름 저장'),
    h('button', { class: 'opt', onclick: () => { draft = { edit: t.id, cities: t.cities, start: t.start, end: iso(dt(t.start, t.days - 1)) }; sheet.close(); go('dates'); } }, '날짜 변경', h('span', {}, period(t.start, t.days))),
    !wide.matches && h('button', { class: 'opt', onclick: () => { sheet.close(); go('edit/' + t.id); } }, '일정 순서 편집'), h('button', { class: 'opt', onclick: importSheet }, '일행에게 받은 일정 합치기'),
    h('button', { class: 'opt red', onclick: () => dropTrip(t) }, '여행 삭제'));
}

/* ---------- 공유 ---------- */
// 일정은 주소의 # 뒤에 담는다. 이 부분은 서버로 전송되지 않는다.
async function pipe(b, s) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer()); }
async function encode(t) { let s = ''; for (const x of await pipe(new TextEncoder().encode(JSON.stringify(t)), new CompressionStream('deflate-raw'))) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function decode(s) { return clean(JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))))); }
const LOCAL = /^(localhost|127\.|192\.168\.|10\.|$)/.test(location.hostname);
const localNote = () => LOCAL && h('p', { class: 'err' }, '지금은 인터넷에 올리지 않은 상태라 링크를 눌러서는 열리지 않아요. 앱을 게시한 뒤에 보낸 링크라야 일행이 열 수 있어요.');
function shareSheet() {
  const t = curTrip(); if (!syncOn()) return copySheet();
  const copy = h('button', { class: 'opt', onclick: copySheet }, '지금 일정만 사본으로 보내기');
  if (!t.room) return openSheet(h('h2', {}, 'Together'), h('p', {}, '링크로 들어온 일행과 일정, 체크리스트, 가계부를 실시간으로 함께 써요. 누가 고치면 모두의 화면에 바로 반영됩니다.'), h('p', {}, '내용은 암호화해서 공유 서버에 올라가요. 링크를 가진 사람은 누구나 보고 고칠 수 있으니 일행에게만 보내 주세요.'),
    h('button', { class: 'cta', onclick: () => { curTrip().room = newSecret(); save(); shareSheet(); } }, '실시간 공유 시작'), copy);
  const url = location.origin + location.pathname + '#r=' + t.room, box = h('textarea', { id: 'shareUrl', rows: 2, readonly: true, 'aria-label': '초대 링크' }); box.value = url;
  openSheet(h('h2', {}, '일행 초대'), h('p', {}, '이 링크를 일행에게 보내면 함께 일정을 짤 수 있어요. 아이폰 홈 화면 앱에서는 첫 화면의 [일행에게 받은 일정 열기]에 붙여넣으면 돼요.'), linked() && h('p', {}, '링크를 가진 사람은 누구나 이 여행을 보고 고칠 수 있으니 일행에게만 보내 주세요.'), localNote(), box,
    h('div', { class: navigator.share ? 'g2' : '', style: 'margin-top:14px' }, h('button', { class: 'cta' + (navigator.share ? ' gray' : ''), onclick: () => copyText(url, box) }, '링크 복사'), navigator.share && h('button', { class: 'cta', onclick: () => navigator.share({ title: t.name, url }).then(() => sheet.close(), () => {}) }, '보내기')),
    copy, h('button', { class: 'opt red', onclick: () => { const T = curTrip(); if (!confirm(linked() ? '일행과 공유를 끌까요? 지금까지의 일정은 양쪽에 남고, 이후 바뀐 내용은 내 기기끼리만 주고받아요.' : '이 기기에서 실시간 공유를 끌까요? 지금까지의 일정은 남고, 이후 바뀐 내용은 주고받지 않습니다.')) return; disconnect(t.id); delete T.room; hubSet(T); sheet.close(); save(); } }, linked() ? '일행과 공유 끄기' : '이 기기에서 실시간 공유 끄기'));
}
async function copyText(url, box) { try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); sheet.close(); } catch { box.select(); toast('자동 복사가 막혔어요. 선택된 링크를 직접 복사해 주세요.'); } }
const snapshot = t => { const { room, ...x } = t; return { ...x, items: t.items.filter(i => i.cat !== 'talk') }; }; // 사본에는 초대 열쇠와 옛 대화 기록을 넣지 않는다.
async function copySheet() {
  const t = curTrip(); let url; try { url = location.origin + location.pathname + '#t=' + await encode(snapshot(t)); } catch { return toast('이 브라우저에서는 링크를 만들 수 없습니다. 업데이트해 주세요.'); }
  const box = h('textarea', { id: 'shareUrl', rows: 3, readonly: true, 'aria-label': '공유 링크' }); box.value = url;
  openSheet(h('h2', {}, '일정 사본 보내기'), h('p', {}, '링크를 받은 일행은 일정을 보고 고칠 수 있어요. 고친 뒤 다시 보내 준 링크를 열면 내 일정과 합쳐집니다.'), h('p', {}, '보낸 시점의 일정이 담겨요. 이후 바꾼 내용은 링크를 다시 보내야 전달되고, 링크를 가진 사람은 메모까지 볼 수 있어요.'),
    LOCAL && h('p', { class: 'err' }, '지금은 인터넷에 올리지 않은 상태라 링크를 눌러서는 열리지 않아요. 일행도 이 앱을 쓰고 있다면 [받은 일정 열기]에 붙여넣어 열 수 있어요.'), box,
    h('div', { class: 'g2', style: 'margin-top:14px' }, h('button', { class: 'cta gray', onclick: () => copyText(url, box) }, '링크 복사'),
      navigator.share ? h('button', { class: 'cta', onclick: () => navigator.share({ title: t.name, url }).then(() => sheet.close(), () => {}) }, '보내기') : h('button', { class: 'cta', onclick: () => fileSave(t) }, '파일로 저장')),
    navigator.share && h('button', { class: 'opt', onclick: () => fileSave(t) }, '파일로 저장'));
}
function fileSave(t) { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(snapshot(t))], { type: 'application/json' })), download: t.name.replace(/[\\/:*?"<>|]/g, '_') + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function importSheet() {
  const link = h('textarea', { rows: 4, id: 'inLink' }), file = h('input', { type: 'file', accept: '.json,application/json' }), err = h('p', { class: 'err', role: 'alert' });
  openSheet(h('h2', {}, '받은 일정 열기'), h('label', {}, '받은 링크 붙여넣기', link), h('label', {}, '또는 저장한 파일', file), err, h('button', { class: 'cta', onclick: async () => {
    const m = link.value.replace(/\s+/g, '').match(/#([trd])=([\w-]+)/); if (!m && !file.files[0]) { err.textContent = '일정 링크를 붙여넣거나 파일을 선택하세요.'; return; }
    if (m?.[1] === 'r') return joinRoom(m[2]); if (m?.[1] === 'd') return joinLink(m[2]);
    try { receive(m ? await decode(m[2]) : clean(JSON.parse(await file.files[0].text()))); } catch { err.textContent = '일정을 읽지 못했어요. 링크가 중간에 잘리지 않았는지 확인해 주세요.'; } } }, '열기'));
}
function receive(t) {
  const mine = state.trips.some(x => x.id === t.id);
  openSheet(h('h2', {}, t.room ? '이 여행에 참여할까요?' : mine ? '받은 내용을 합칠까요?' : '받은 일정을 추가할까요?'), h('p', {}, `${t.name} · ${period(t.start, t.days)} · 장소 ${live(t).filter(isPlace).length}곳`), mine && h('p', {}, '같은 장소를 양쪽에서 고쳤다면 나중에 고친 내용이 남아요.'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => sheet.close() }, '취소'), h('button', { class: 'cta', id: 'recvOk', onclick: () => {
      const k = state.trips.findIndex(x => x.id === t.id); if (k >= 0) mergeInto(state.trips[k], t); else state.trips.push(t); if (t.room || k < 0) hubSet(state.trips.find(x => x.id === t.id));
      persist(); sheet.close(); fitKey = ''; toast(mine ? '일정을 합쳤어요' : '일정을 추가했어요'); if (location.hash === '#/trip/' + t.id) render(); else go('trip/' + t.id); } }, t.room ? '참여하기' : mine ? '합치기' : '추가')));
}
async function fromHash() {
  const m = location.hash.match(/^#([trd])=([\w-]*)/); history.replaceState(null, '', location.pathname); route = ['home']; add = null; render();
  if (m[1] === 'r') return joinRoom(m[2]); if (m[1] === 'd') return joinLink(m[2]);
  try { receive(await decode(m[2])); } catch { toast('일정 링크를 읽지 못했어요. 링크가 잘렸을 수 있습니다.'); }
}
sheet.addEventListener('close', () => setTimeout(() => { if (later && !sheet.open) render(); }));
addEventListener('hashchange', onRoute);
Object.assign(SCREENS, EXTRA_SCREENS);
onRoute(); startMap(); hubOpen();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
