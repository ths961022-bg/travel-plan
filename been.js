'use strict';
/* 다녀온 곳(휴대폰, #/been). 끝난 여행의 도시를 점 지도에 찍는다. 바탕의 점은 공항 위치(airports.js)라 구글 지도를 쓰지 않는다. */
const BEEN_AREA = { 전체: [-170, -76, 350, 134], '한국·일본': [122, -46.500, 27, 22], 아시아: [66, -52, 84, 63], 유럽: [-12, -66, 46, 34], 북미: [-168, -72, 116, 62], 남미: [-92, -14, 60, 70], 아프리카: [-20, -38, 74, 74], '호주·태평양': [110, 0, 70, 48] }; // 왼쪽 경도, 위쪽 위도(-), 너비, 높이
let beenArea = '전체';
const beenTrips = () => state.trips.filter(t => t.id !== 'example5days' && t.cities.length && lastDay(t) < today()).sort((a, b) => a.start < b.start ? 1 : -1);
function beenSum(l) { const c = new Map(); for (const t of l) for (const x of t.cities) if (!c.has(x.name)) c.set(x.name, { ...x, at: t.start }); return { cities: [...c.values()], days: l.reduce((n, t) => n + dayCount(t), 0) }; }
function beenCard() {
  const l = beenTrips(); if (!l.length) return null; const s = beenSum(l);
  return h('button', { class: 'been', onclick: () => go('been') }, svg('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'), h('span', {}, h('b', {}, '다녀온 곳'), h('small', {}, `도시 ${s.cities.length}곳 · ${s.days}일`)), h('i', {}, '›'));
}
function beenMap(cities) {
  const v = BEEN_AREA[beenArea], [x, y, w, H] = v, u = w / 350, all = beenArea === '전체', inn = (la, lo) => lo >= x && lo <= x + w && -la >= y && -la <= y + H;
  const el = (n, a, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; return e; }, s = el('svg', { class: 'bm', viewBox: v.join(' '), role: 'img', 'aria-label': `다녀온 도시: ${cities.map(c => c.name).join(', ')}` });
  s.append(el('path', { class: 'a', 'stroke-width': u * (all ? 3 : 6), d: [...AIR_AT.values()].filter(p => inn(p[0], p[1])).map(p => `M${p[1]} ${-p[0]}h0`).join('') }));
  const l = cities.filter(c => inn(c.lat, c.lng)), boxes = []; for (const c of l) s.append(el('circle', { class: 'c', cx: c.lng, cy: -c.lat, r: u * (all ? 5 : 8), 'stroke-width': u * 2 }));
  if (!all) for (const c of l) { // 이름이 서로 겹치면 뒤의 것은 적지 않는다. 아래 목록에 모두 나온다
    const len = c.name.length * 15 * u, left = c.lng + 13 * u + len > x + w, a = left ? c.lng - 13 * u - len : c.lng + 13 * u, b = [a, -c.lat - 9 * u, a + len, -c.lat + 9 * u];
    if (boxes.some(o => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) continue; boxes.push(b);
    s.append(el('text', { x: left ? c.lng - 13 * u : c.lng + 13 * u, y: -c.lat + 5 * u, 'text-anchor': left ? 'end' : 'start', 'font-size': 15 * u, 'stroke-width': 4 * u }, c.name));
  }
  return s;
}
function beenScreen() {
  const l = beenTrips(), { cities, days } = beenSum(l), tabs = Object.keys(BEEN_AREA).filter(k => { const [x, y, w, H] = BEEN_AREA[k]; return k === '전체' || cities.some(c => c.lng >= x && c.lng <= x + w && -c.lat >= y && -c.lat <= y + H); }); if (!tabs.includes(beenArea)) beenArea = '전체';
  return [[bar('', h('span', { class: 't' }, h('b', {}, '다녀온 곳'))), h('div', { class: 'scroll' }, h('div', { class: 'wrap beenp' }, !l.length ? h('div', { class: 'none' }, '여행을 다녀오면 도시가 여기에 모여요.') : [beenMap(cities),
    tabs.length > 1 && h('div', { class: 'bz', role: 'group', 'aria-label': '지역' }, tabs.map(k => h('button', { 'aria-pressed': String(k === beenArea), onclick: () => { beenArea = k; render(); } }, k))),
    h('div', { class: 'bn' }, [[cities.length + '곳', '다녀온 도시'], [l.length + '번', '여행'], [days + '일', '모두 합쳐']].map(([a, b]) => h('div', {}, h('b', {}, a), b))), cities.map(c => h('div', { class: 'bl' }, h('span', {}, c.name), h('small', {}, `${+c.at.slice(0, 4)}.${+c.at.slice(5, 7)}`)))]))]];
}
