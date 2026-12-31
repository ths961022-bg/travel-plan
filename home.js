'use strict';
/* 첫 화면: 연도 → 국내/해외 → 여행 카드. PC와 휴대폰이 같은 구성을 쓴다. */
const isDomestic = t => { const p = t.cities.length ? t.cities : live(t).filter(hasLoc); return p.length > 0 && p.every(inKorea); };
const lastDay = t => iso(dt(t.start, dayCount(t) - 1));
function tripCard(t) {
  const now = today(), n = Math.round((Date.parse(t.start) - Date.parse(now)) / 864e5), past = lastDay(t) < now, c = ex(t, 'check'), sum = total(t);
  return h('div', { class: 'tcard' + (past ? ' past' : '') }, h('button', { class: 'trip', onclick: () => { boardAt = {}; go((wide.matches ? 'trip/' : 'hub/') + t.id); } }, ava(t.name), h('b', {}, t.name), h('small', {}, period(t.start, dayCount(t))),
    h('small', {}, `${dayCount(t)}일 · 장소 ${live(t).filter(isPlace).length}곳`), (c.length > 0 || sum > 0) && h('small', {}, [c.length && `준비물 ${c.filter(i => i.done).length}/${c.length}`, sum && won(sum)].filter(Boolean).join(' · ')),
    crewFaces(t), h('span', { class: 'dday' }, past ? '다녀온 여행' : n > 0 ? 'D-' + n : '여행 중')), tripDel(t));
}
function yearList() {
  const by = new Map(); for (const t of [...state.trips].sort((a, b) => a.start < b.start ? -1 : 1)) { const y = t.start.slice(0, 4); by.set(y, [...(by.get(y) || []), t]); }
  return [...by].map(([y, l]) => h('section', { class: 'year', 'aria-label': `${y}년 여행` }, h('h2', {}, y), [['국내', l.filter(isDomestic)], ['해외', l.filter(t => !isDomestic(t))]].map(([n, k]) => k.length > 0 && [h('h3', {}, n, h('span', {}, String(k.length))), h('div', { class: 'tcards' }, k.map(tripCard))])));
}
function homeScreen() {
  setTimeout(crewFresh);
  const start = () => { draft = { cities: [] }; go('city'); }, cards = state.trips.map(nowCard);
  if (wide.matches) return [[h('div', { class: 'scroll' }, h('div', { class: 'desk home' }, state.trips.length ? [cards, yearList()] : h('div', { class: 'blank' }, h('h1', {}, '어디로 떠나시나요?'), h('p', {}, '도시와 날짜를 고르면 날짜별 일정판이 만들어져요.'), h('button', { class: 'btn main', onclick: start }, '새 여행 만들기'))))], null];
  return [[h('div', { class: 'scroll' }, h('div', { class: 'wrap home' }, h('div', { class: 'hbar' }, homeBtn(), linkBtn('pill sm lk')), installCard(), cards, h('h1', {}, '어디로 떠나시나요?'), h('button', { class: 'where', onclick: start }, '도시를 골라 여행 일정 만들기', svg(ICON.search)), beenCard(),
    h('div', { class: 'years' }, state.trips.length ? yearList() : h('div', { class: 'none' }, '아직 등록한 여행이 없어요.')),
    h('div', { class: 'pills', style: 'margin-top:20px' }, h('button', { class: 'pill', onclick: importSheet }, '일행에게 받은 일정 열기'))))]];
}
