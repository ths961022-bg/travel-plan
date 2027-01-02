'use strict';
/* 구글 지도와 장소 검색. 키는 config.js의 MAP_KEY에 있고, 정해 둔 주소에서만 쓸 수 있게 구글 콘솔에서 제한한다.
   저장 규칙(구글 약관): 구글이 준 이름과 주소는 저장하지 않는다. 장소 번호(pid)는 계속, 좌표는 받은 때(gt)부터 30일까지만 둔다. */
let gLoad;
const loadGoogle = () => gLoad ||= new Promise((ok, no) => {
  const key = typeof MAP_KEY === 'string' ? MAP_KEY : ''; if (!key) return no(Error('지도 키 없음'));
  window.gmapLoaded = () => Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('places')]).then(ok, no);
  const s = document.createElement('script'); s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=quarterly&language=ko&loading=async&callback=gmapLoaded`; s.onerror = () => { s.remove(); no(Error('지도 불러오기 실패')); }; document.head.append(s);
}).catch(e => { gLoad = null; throw e; });
let mapOff = false; // 키 문제나 하루 한도: 다시 열 때까지 지도를 새로 만들지 않는다
window.gm_authFailure = () => { mapOff = true; mapDown('지도를 열지 못했어요. 오늘 사용량을 다 썼을 수 있어요. 일정은 그대로 볼 수 있어요.'); };

const toWorld = p => { const s = Math.min(Math.max(Math.sin(p.lat * Math.PI / 180), -.9999), .9999); return { x: (p.lng + 180) / 360 * 256, y: (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 }; };
const fromWorld = w => ({ lng: w.x / 256 * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * w.y / 256))) * 180 / Math.PI });
class TripMap {
  constructor(el) {
    this.el = el; this.g = new google.maps.Map(el, { center: { lat: 36.3, lng: 127.9 }, zoom: 5, disableDefaultUI: true, gestureHandling: 'greedy', clickableIcons: false, keyboardShortcuts: false });
    this.line = new google.maps.Polyline({ map: this.g, path: [], clickable: false, strokeOpacity: 0, icons: [{ icon: { path: 'M 0,-1 0,1', strokeColor: '#555', strokeOpacity: 1, strokeWeight: 2, scale: 2 }, offset: '0', repeat: '9px' }] });
    el.addEventListener('pointerdown', () => cancelAnimationFrame(this.gl), true);
  }
  on(name, f) { this.g.addListener(name, f); }
  getZoom() { return this.g.getZoom(); }
  project(p) { const w = toWorld(p), k = 2 ** this.getZoom(); return { x: w.x * k, y: w.y * k }; }
  jump(p, zoom) { cancelAnimationFrame(this.gl); this.g.moveCamera({ center: { lat: p.lat, lng: p.lng }, zoom }); }
  ease(p, zoom) { if (zoom && zoom !== this.getZoom()) this.jump(p, zoom); else this.g.panTo({ lat: p.lat, lng: p.lng }); }
  glide(p) { // 확대 정도는 그대로 두고 부드럽게 옮긴다. 아주 멀면 바로 옮긴다. 손으로 지도를 만지면 멈춘다
    cancelAnimationFrame(this.gl); const c = this.g.getCenter(); if (!c || matchMedia('(prefers-reduced-motion:reduce)').matches || Math.hypot(toWorld(p).x - toWorld({ lat: c.lat(), lng: c.lng() }).x, toWorld(p).y - toWorld({ lat: c.lat(), lng: c.lng() }).y) * 2 ** this.getZoom() > 3 * this.el.offsetWidth) return this.g.moveCamera({ center: { lat: p.lat, lng: p.lng } });
    const a = toWorld({ lat: c.lat(), lng: c.lng() }), b = toWorld(p), t0 = performance.now();
    const step = now => { const k = Math.min(1, Math.max(0, (now - t0) / 350)), e = 1 - (1 - k) ** 3; this.g.moveCamera({ center: k === 1 ? { lat: p.lat, lng: p.lng } : fromWorld({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }) }); if (k < 1) this.gl = requestAnimationFrame(step); };
    this.gl = requestAnimationFrame(step);
  }
  fit(ps, pad, maxZoom) {
    const w = ps.map(toWorld), xs = w.map(p => p.x), ys = w.map(p => p.y), a = [Math.min(...xs), Math.min(...ys)], b = [Math.max(...xs), Math.max(...ys)], room = v => Math.max(40, v - 2 * pad);
    const zoom = Math.max(2, Math.floor(Math.min(maxZoom, Math.log2(room(this.el.offsetWidth) / (b[0] - a[0] || 1e-9)), Math.log2(room(this.el.offsetHeight) / (b[1] - a[1] || 1e-9)))));
    this.jump(fromWorld({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }), zoom);
  }
  box() { // 지금 보이는 범위
    const c = this.g.getCenter(), w = toWorld({ lat: c.lat(), lng: c.lng() }), k = 2 ** this.getZoom() * 2, x = this.el.offsetWidth / k, y = this.el.offsetHeight / k, a = fromWorld({ x: w.x - x, y: w.y - y }), b = fromWorld({ x: w.x + x, y: w.y + y });
    return { west: a.lng, north: a.lat, east: b.lng, south: b.lat };
  }
  path(ps) { this.line.setPath(ps.map(p => ({ lat: p.lat, lng: p.lng }))); }
  pin(el, p) {
    const o = new google.maps.OverlayView(); el.style.position = 'absolute';
    o.onAdd = () => { google.maps.OverlayView.preventMapHitsFrom(el); o.getPanes().overlayMouseTarget.append(el); };
    o.draw = () => { const q = o.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(p.lat, p.lng)); if (q) el.style.transform = `translate(-50%,-50%) translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; };
    o.onRemove = () => el.remove(); o.setMap(this.g);
    return { remove: () => o.setMap(null), getElement: () => el };
  }
}

/* 장소 검색: q는 이름으로, cat은 보이는 곳 주변에서 분류로 찾는다. */
const NEAR = { eat: ['restaurant', 'cafe'], see: ['tourist_attraction'], stay: ['lodging'], shop: ['shopping_mall', 'market', 'department_store'] };
const GCAT = [['eat', /restaurant|cafe|coffee|bakery|^bar$|pub|food|meal|dessert|ice_cream|tea_house|izakaya/], ['stay', /hotel|lodging|hostel|motel|inn$|guest_house|resort|bed_and_breakfast/], ['shop', /store|shop|market|mall/], ['move', /station|airport|transit|ferry|bus_stop|train|subway/]];
const gcat = t => GCAT.find(([, r]) => r.test(t || ''))?.[0] || 'see';
async function search({ q, cat, near }) {
  await loadGoogle();
  const { Place } = google.maps.places, fields = ['id', 'displayName', 'location', 'formattedAddress', 'primaryType'];
  let r;
  if (cat) {
    const c = { lat: (near.north + near.south) / 2, lng: (near.east + near.west) / 2 }, km = dist(c, { lat: c.lat, lng: near.east }), radius = Math.min(50000, Math.max(300, parseFloat(km) * (km.endsWith('km') ? 1000 : 1)));
    r = await Place.searchNearby({ fields, locationRestriction: { center: c, radius }, includedTypes: NEAR[cat], maxResultCount: 20, language: 'ko' });
  } else r = await Place.searchByText({ textQuery: q, fields, maxResultCount: 10, language: 'ko', ...(near ? { locationBias: near } : {}) });
  const l = (r.places || []).filter(p => p.location && p.displayName);
  return l.map((p, k) => ({ name: p.displayName, addr: (p.formattedAddress || '').replace(/〒?\d{3}-?\d{4}\s*/, '').trim(), lat: +p.location.lat().toFixed(6), lng: +p.location.lng().toFixed(6), cat: cat || gcat(p.primaryType), pid: p.id, q: q || '', top: k === 0, only: l.length === 1 }));
}
const findErr = e => /RESOURCE_EXHAUSTED|quota|OVER_QUERY|429/i.test(e?.message || '') ? '오늘 장소 검색 한도를 다 썼어요. 내일 다시 되고, 그동안은 이름만 적거나 지도에서 직접 찍을 수 있어요.' : '검색하지 못했어요. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.';

/* 길찾기용 장소 번호: 구글 검색으로 넣지 않은 장소(파일로 받았거나 예전에 넣은 곳)는 좌표만 있어 길찾기가 이름 없는 핀으로 열린다.
   여행을 열 때 이름으로 그 자리 가까이를 검색해, 이름이 비슷하고 1km 안에 있는 곳을 gid에 적어 둔다. 이름과 좌표는 바꾸지 않는다.
   구글 이름과 다르게 적은 실제 장소(아라시야마 대나무숲)는 구글이 고른 1km 안의 곳을 붙인다(사용자 요청, 2027-01-03).
   '숙소', '점심'처럼 지어 붙인 이름(plainName)은 이름이 비슷할 때만 붙이고, 아니면 '0'을 적어 이름이나 자리를 고칠 때까지 다시 찾지 않는다.
   구글이 준 이름과 위치는 견주어 보기만 하고 저장하지 않는다. 장소 검색 사용량(Text Search Pro)을 장소마다 한 번 쓴다. 한 번에 30곳까지만 찾는다. */
function nameLike(a, b) { // 띄어쓰기와 표기 차이(도게쓰교·도게츠교)는 넘어가고, 다른 이름은 거른다
  const sq = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); a = sq(a); b = sq(b); if (a.length < 2 || b.length < 2) return false;
  if ((b.includes(a) || a.includes(b)) && Math.min(a.length, b.length) * 2 >= Math.max(a.length, b.length)) return true; // '카페'처럼 짧은 이름이 긴 가게 이름 속에 들어 있다고 같은 곳으로 보지 않는다
  let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return 1 - row[b.length] / Math.max(a.length, b.length) >= .6;
}
const SKIPW = new Set('체크인 체크아웃 숙소 아침 점심 저녁 식사 이동 휴식 산책 구경 쇼핑 예시 자유시간 자유 일정'.split(' ')), MADEUP = new Set('밥 브런치 간식 야식 카페 커피 술 호텔 관광 식당 맛집 먹기 시간 집 장소 우리'.split(' '));
const nameWords = s => String(s || '').replace(/[()\[\]:·,\-]/g, ' ').trim().split(/\s+/).filter(Boolean), coreName = s => nameWords(s).filter(x => !SKIPW.has(x)).join(' '); // 구글에 물을 이름: '칸데오호텔 체크인' → '칸데오호텔'
const plainName = s => { const w = nameWords(s), c = w.filter(x => !SKIPW.has(x)); return c.every(x => MADEUP.has(x)) || c.length === 1 && w.some(x => /^(숙소|아침|점심|저녁|식사)$/.test(x)); }; // '점심', '난바 숙소', '우리 숙소'처럼 지어 붙인 이름. 구글이 아무 가게나 골라 주므로 이름이 비슷할 때만 붙인다. '○○ 호텔', '○○ 식당', '○○호텔 체크인'은 실제 이름이다
let gidBusy = false;
async function findIds(t) {
  const need = i => !i.del && isPlace(i) && hasLoc(i) && !i.pid && i.gl !== locKey(i) && !inKorea(i) && i.name && i.name !== '이름 없음';
  if (gidBusy || !map) return; const l = t.items.filter(need).slice(0, 30).map(i => [i.id, i.name]); if (!l.length) return; gidBusy = true; let n = 0, hit = 0;
  try {
    for (const [id, name] of l) {
      const a = t.items.find(i => i.id === id); if (!a || !need(a)) continue; const at = locKey(a), dy = .01, dx = dy / Math.cos(a.lat * Math.PI / 180); let g = '0';
      if (!plainName(name)) try { // 지어 붙인 이름은 찾지 않는다(사용량도 쓰지 않는다)
        const r = await google.maps.places.Place.searchByText({ textQuery: coreName(name) || name, fields: ['id', 'displayName', 'location'], maxResultCount: 5, language: 'ko', locationBias: { north: a.lat + dy, south: a.lat - dy, east: a.lng + dx, west: a.lng - dx } });
        const far = p => p.location ? airKm(a, { lat: p.location.lat(), lng: p.location.lng() }) : 99, l = r.places || [];
        const p = l.find(p => nameLike(coreName(name) || name, p.displayName) && far(p) <= 2) || l.find(p => far(p) <= 1); if (p) g = p.id; // 이름이 비슷하면 2km, 이름이 달라도 실제 이름이면 구글이 고른 1km 안의 곳. 호텔은 구글 이름이 영어·일본어식이라 이름이 안 맞고, 옮겨 온 일정은 자리가 수백 m 어긋나 있어 300m로는 안 묶였다(2027-01-03)
      } catch { break; } // 한도나 연결 문제면 다음에 열 때 다시 찾는다
      const x = t.items.find(i => i.id === id); if (!x || x.del || x.pid || locKey(x) !== at || x.name !== name) continue;
      Object.assign(x, { gid: g, gl: at, u: x.u + 1 }); n++; if (g !== '0') hit++; // u는 1만 올려 그사이 고친 내용을 덮지 않게 한다
    }
  } finally { gidBusy = false; }
  if (!n) return; persist(); if (hit && curTrip() === t) { if (sheet.open || busyEdit()) later = true; else render(); }
}

/* 장소 정보: 별점, 영업시간, 사진을 그때그때 받아 보여 주기만 한다. 약관에 따라 저장하지 않고, 앱을 열어 둔 동안만 기억해 같은 곳을 다시 받지 않는다.
   사용량: 창을 한 번 열 때 Place Details Enterprise 1번과 첫 사진의 Place Details Photos 1번, [사진 더 보기]를 누르면 사진 2번 더(각각 매달 1,000번까지 무료). */
const moreSeen = new Map();
function placeMore(pid) {
  if (!moreSeen.has(pid)) moreSeen.set(pid, (async () => {
    await loadGoogle(); const p = new google.maps.places.Place({ id: pid, requestedLanguage: 'ko' }); await p.fetchFields({ fields: ['rating', 'userRatingCount', 'regularOpeningHours', 'photos'] });
    return { rating: p.rating, count: p.userRatingCount, hours: p.regularOpeningHours?.weekdayDescriptions || [], photos: (p.photos || []).slice(0, 3).map(x => ({ src: x.getURI({ maxHeight: 360 }), by: (x.authorAttributions || []).map(a => a.displayName).filter(Boolean).join(', ') })) };
  })().catch(e => { moreSeen.delete(pid); throw e; }));
  return moreSeen.get(pid);
}

/* 저장할 이름 정하기: 직접 검색한 이름이 맞으면 그대로 쓰고, 아니면 한 번 적게 한다. */
function named(r, ok) {
  if (!r.pid || r.label) return ok(r);
  const sq = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), a = sq(r.q), b = sq(r.name), t = curTrip();
  if (a.length > 1 && (r.only || a.includes(b) || r.top && b.includes(a)) && !live(t).some(i => i.name === r.q && i.pid && i.pid !== r.pid)) { r.label = r.q; return ok(r); }
  const input = h('input', { id: 'keepName', maxlength: 100, value: r.q, placeholder: '예: 점심 먹을 곳', 'aria-label': '일정에 적을 이름', enterkeyhint: 'done' });
  const put = () => { const v = input.value.trim(); if (!v) { toast('이름을 적어 주세요'); return input.focus(); } r.label = v; sheet.close(); ok(r); };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); put(); } };
  openSheet(h('h2', {}, '일정에 적을 이름'), h('p', { class: 'found' }, h('b', {}, r.name), h('span', {}, r.addr)), input, h('p', { class: 'hint' }, '구글이 알려 준 이름은 저장할 수 없어서, 직접 적은 이름으로 넣어요.'), h('button', { class: 'cta', onclick: put }, '이 이름으로 넣기'));
  input.focus(); input.select();
}
const toItem = r => ({ cat: r.cat, name: (r.label || r.name).slice(0, 100), ...geoOf(r) });
const geoOf = r => ({ ...(hasLoc(r) ? { lat: r.lat, lng: r.lng } : {}), ...(r.pid ? { pid: r.pid, gt: Date.now() } : {}) });

/* 좌표 새로 받기: 25일이 지난 좌표는 여행을 열 때 장소 번호로 다시 받는다. 30일이 지난 좌표는 clean()이 버린다. */
const freshed = new Set();
async function freshen(t) {
  const l = t.items.filter(i => !i.del && i.pid && !freshed.has(i.id) && (!hasLoc(i) || Date.now() - i.gt > 25 * 864e5)); if (!l.length || !map) return;
  l.forEach(i => freshed.add(i.id)); let n = 0;
  for (const { id, pid } of l) try {
    const p = new google.maps.places.Place({ id: pid }); await p.fetchFields({ fields: ['location'] });
    const x = t.items.find(i => i.id === id); if (!x || x.del || x.pid !== pid || !p.location) continue;
    Object.assign(x, { lat: +p.location.lat().toFixed(6), lng: +p.location.lng().toFixed(6), gt: Date.now(), u: x.u + 1 }); n++; // u는 1만 올려 그사이 고친 내용을 덮지 않게 한다
  } catch { /* 다음에 열 때 다시 받는다 */ }
  if (!n) return; persist(); if (curTrip() === t) { fitKey = ''; if (sheet.open || busyEdit()) later = true; else render(); }
}
