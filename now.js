'use strict';
/* 여행 중 화면(오늘 일정·다음 갈 곳), 장소 보기, 되돌리기, 설치 안내, 겹친 핀 묶기 */
const todayIdx = t => { const n = Math.round((Date.parse(today()) - Date.parse(t.start)) / 864e5); return n >= 0 && n < dayCount(t) ? n : -1; };
const hmNow = (late = 0) => { const n = new Date(Date.now() - late * 6e4); return n.getDate() !== new Date().getDate() ? '00:00' : `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; };
// 시각이 30분 넘게 지난 마지막 일정의 다음 것을 고른다. 시각을 적지 않은 일정은 적어 둔 순서를 따른다.
function nextOf(t) {
  const list = dayItems(t, todayIdx(t)).filter(i => i.cat !== 'memo'), k = list.findLastIndex(i => i.time && i.time < hmNow(30));
  return { list, next: list[k + 1], timed: list.some(i => i.time) };
}
// 길찾기는 언제나 지금 있는 곳에서 출발한다(사용자 요청). 장소 사이 거리 표시만 앞 장소에서 출발한다.
const wayTo = (t, i) => routeUrl(null, i);
const wayBtn = (t, i, cls, ...kids) => h('a', { class: cls, href: wayTo(t, i), target: '_blank', rel: 'noopener', 'aria-label': `${i.name} 길찾기` }, ...kids);
function nowCard(t) {
  const d = todayIdx(t); if (d < 0) return null;
  const { list, next, timed } = nextOf(t), what = next && (next.cat === 'flight' ? flightLine(next) : [next.time, CATS[next.cat][0]].filter(Boolean).join(' · '));
  return h('div', { class: 'now' }, h('button', { class: 'nb', onclick: () => go('trip/' + t.id) }, h('small', {}, `${t.name} · day ${d + 1}`), h('em', {}, next ? timed ? '다음 일정' : '오늘 일정' : '오늘'),
    h('b', {}, next ? next.name : list.length ? '오늘 일정을 모두 마쳤어요' : '오늘은 적어 둔 일정이 없어요'), what && h('span', {}, what), next?.memo && h('span', { class: 'nm' }, links(next.memo, true))), next && isPlace(next) && hasLoc(next) && wayBtn(t, next, 'cta', '길찾기'));
}
// 화면을 켜 둔 채 날이 바뀌거나 시간이 지나면 다시 맞춘다.
let seenDay = '';
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { seenDay = today(); return; }
  if ($('#sheet').open) return;
  if (route[0] === 'home') return render();
  const t = curTrip(), d = t ? todayIdx(t) : -1; if (route[0] === 'trip' && d >= 0 && seenDay && seenDay !== today()) { render(); jump(d); }
});

/* 장소 보기 */
function placeSheet(i) {
  const t = curTrip(), x = dt(t.start, i.day);
  openSheet(h('h2', {}, i.name), h('p', { class: 'meta' }, [`day ${i.day + 1} · ${md(x)}/${wd(x)}`, i.time, CATS[i.cat][0]].filter(Boolean).join(' · ')), i.memo && h('div', { class: 'memo' }, links(i.memo)),
    hasLoc(i) ? h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => { sheet.close(); day = i.day; focusId = i.id; if (wide.matches) { drawMap(); map?.ease(i, 15); } else { lookAt = i.id; fitKey = ''; if (route[0] === 'map') render(); else go('map/' + t.id); } } }, '지도에서 보기'), wayBtn(t, i, 'cta', '길찾기')) : h('p', {}, '위치가 없는 장소라 길찾기를 열 수 없어요.'),
    !t.lock && h('button', { class: 'opt mid', onclick: () => { const v = curTrip().items.find(y => y.id === i.id); if (!v || v.del) { sheet.close(); return toast('이미 삭제된 장소입니다'); } itemSheet(v); } }, '이름·시간·메모 수정'));
}

/* 되돌리기: 지운 기록을 더 늦은 시각으로 다시 적어 일행에게도 되돌아가게 한다. */
function undoable(t, olds, label) {
  olds = olds.map(o => ({ ...o }));
  toast(label, ['되돌리기', () => {
    const T = state.trips.find(x => x.id === t.id); if (!T) return toast('여행이 삭제되어 되돌리지 못했어요');
    let n = 0; for (const o of olds) { const k = T.items.findIndex(x => x.id === o.id); if (k >= 0 && T.items[k].del) { T.items[k] = { ...o, u: tick(T.items[k]) }; n++; } }
    persist(); if (curTrip() === T) { if ($('#sheet').open) later = true; else if (EXTRA_SCREENS[route[0]]) swapLive(); else render(); } else if (route[0] === 'home') render();
    toast(n ? '되돌렸어요' : '이미 되돌아온 항목이에요');
  }]);
}

/* 아이폰 설치 안내: 닫으면 다시 나오지 않는다. */
const onIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function installCard() {
  if (!onIphone || installed() || localStorage.getItem('travel-install-seen')) return null;
  const e = h('div', { class: 'inst' }, h('button', { class: 'ico', 'aria-label': '설치 안내 닫기', onclick: () => { localStorage.setItem('travel-install-seen', '1'); e.remove(); } }, '×'), h('b', {}, '아이폰에 앱처럼 설치하기'),
    h('ol', {}, h('li', {}, '이 주소를 사파리로 여세요.'), h('li', {}, '공유 버튼(네모에 위쪽 화살표)을 누르세요. 안 보이면 ··· 버튼 안에 있어요.'), h('li', {}, '[홈 화면에 추가]를 누르세요.')),
    h('p', {}, '설치한 앱과 사파리는 일정을 따로 저장해요. 설치한 뒤에는 홈 화면 아이콘으로 열고, ' + (loginOn() ? '같은 계정으로 로그인하면 똑같이 보여요.' : '이미 만든 일정은 공유 링크로 옮겨 주세요.')));
  return e;
}

/* 겹친 핀 묶기 */
const PIN_NEAR = 16; // 핀 지름은 26px. 살짝 겹친 것은 따로 두고, 번호를 읽기 어려울 만큼 겹칠 때만 묶는다
function pinGroups(ps) {
  const out = [];
  for (const p of ps) {
    const c = map.project(p.i), g = out.find(g => Math.hypot(g.c.x - c.x, g.c.y - c.y) < PIN_NEAR);
    if (g) g.ps.push(p); else out.push({ c, ps: [p] });
  }
  return out;
}
const groupLabel = ns => ns.at(-1) - ns[0] === ns.length - 1 ? `${ns[0]}–${ns.at(-1)}` : ns.length < 4 ? ns.join('·') : ns.length + '곳';
function openGroup(ps) {
  const la = ps.map(p => p.i.lat), lo = ps.map(p => p.i.lng), a = [Math.min(...lo), Math.min(...la)], b = [Math.max(...lo), Math.max(...la)];
  if (map.getZoom() >= 17.5 || Math.max(b[0] - a[0], b[1] - a[1]) < 2e-4) return focusPlace(ps[0].i); // 같은 자리라 확대해도 나뉘지 않는다
  const z = map.getZoom(); map.fit(ps.map(p => p.i), Math.min(70, mapEl.offsetWidth / 5, mapEl.offsetHeight / 5), 18);
  if (map.getZoom() <= z) map.jump({ lat: (a[1] + b[1]) / 2, lng: (a[0] + b[0]) / 2 }, Math.min(18, Math.floor(z) + 1)); // 누를 때마다 적어도 한 단계는 확대한다
}
