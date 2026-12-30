'use strict';
/* PC 화면(폭 900px 이상): 위쪽 메뉴, 날짜 목록, 지도 위 장소 창 */
const TABS = [['trip', '일정'], ['check', '체크리스트'], ['cost', '가계부'], ['talk', '일행톡']];
function drawTop(t) {
  const top = $('#top'); top.hidden = !wide.matches; if (top.hidden) return;
  const cur = ['edit', 'add', 'map'].includes(route[0]) ? 'trip' : route[0], n = t ? unread(t) : 0;
  top.replaceChildren(h('button', { class: 'brand', onclick: () => go('') }, '여행일정'),
    ...(t ? [h('button', { class: 'tname', title: '여행 이름·날짜 편집', onclick: () => tripSheet(curTrip()) }, h('b', {}, t.name), h('span', {}, period(t.start, t.days))),
      h('nav', {}, TABS.map(([r, name]) => h('button', { 'aria-current': r === cur ? 'page' : 'false', onclick: () => go(r + '/' + t.id) }, name, r === 'talk' && n > 0 && h('span', { class: 'badge', 'aria-label': `새 메시지 ${n}개` }, String(n))))),
      h('button', { class: 'pill blue', onclick: shareSheet }, '일행과 공유'), icon('menu', '여행 편집', () => tripSheet(curTrip()))]
      : [h('span', { class: 'gap' }), h('button', { class: 'pill', onclick: importSheet }, '받은 일정 열기'), h('button', { class: 'pill', onclick: () => back('example') }, '5일 예시 보기')]));
}
const railDays = t => { const now = todayIdx(t); return [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d), n = places(t, d).length;
  return h('button', { 'aria-pressed': String(d === day), onclick: () => jump(d) }, h('b', {}, 'day' + (d + 1)), h('small', {}, `${md(x)} ${wd(x)}`), h('small', {}, d === now ? h('em', {}, '오늘') : n ? n + '곳' : '비어 있음')); }); };

/* 지도 위 장소 창: 일정이 바뀌면 내용도 따라 바뀐다. */
let popId = null, pop = null, popKey = '';
function closePop() { const p = pop; popId = pop = null; popKey = ''; p?.remove(); }
function drawPop(t) {
  if (!popId) return;
  const x = wide.matches && route[0] === 'trip' && places(t, day).find(p => p.i.id === popId && hasLoc(p.i)); if (!x) return closePop();
  const { i, no } = x, key = JSON.stringify([i, no, t.start, wayTo(t, i)]); if (key === popKey) return;
  const id = popId, d = dt(t.start, i.day); closePop(); popId = id; popKey = key;
  const p = pop = new maplibregl.Popup({ offset: 24, maxWidth: '320px', closeOnClick: false, focusAfterOpen: false }).setLngLat([i.lng, i.lat]).setDOMContent(h('div', { class: 'pop' }, h('b', {}, `${no}. ${i.name}`), h('p', {}, [`${md(d)}/${wd(d)}`, i.time, CATS[i.cat][0]].filter(Boolean).join(' · ')), i.memo && h('div', { class: 'memo' }, i.memo),
    h('div', { class: 'pops' }, wayBtn(t, i, 'pill blue', '길찾기'), h('button', { class: 'pill', onclick: () => { const v = curTrip().items.find(y => y.id === i.id); if (v && !v.del) itemSheet(v); } }, '이름·시간·메모 수정')))).addTo(map);
  p.on('close', () => { if (pop === p) { popId = pop = null; popKey = ''; focusId = null; drawPins(); } });
}
function openPlace(i) {
  if (!wide.matches || !map || !hasLoc(i)) return placeSheet(i);
  if (day !== i.day) { day = i.day; sideDays(curTrip()); }
  focusId = popId = i.id; drawMap();
  const g = pinGroups(places(curTrip(), day).filter(x => hasLoc(x.i))).find(g => g.ps.some(p => p.i.id === i.id));
  map.easeTo({ center: [i.lng, i.lat], ...(g.ps.length > 1 ? { zoom: Math.max(15.5, map.getZoom()) } : {}), duration: 400 });
}
addEventListener('keydown', e => { if (e.key === 'Escape' && popId && !$('#sheet').open) { focusId = null; closePop(); drawPins(); } });
// 목록에 마우스를 올리면 지도에서 그 핀이 커진다.
const glow = id => ({ onmouseenter: () => lit(id, true), onmouseleave: () => lit(id, false) });
function lit(id, on) { if (wide.matches) for (const m of marks) if (m.ids?.includes(id)) m.getElement().classList.toggle('hov', on); }
