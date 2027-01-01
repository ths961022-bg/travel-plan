'use strict';
/* 휴대폰 일정: 숙소에서 거리, 숙소로 돌아가기, 가까운 순서로 정리. 거리는 직선거리로 셈해 구글 사용량이 들지 않는다. */
const kmText = k => k < 1 ? Math.round(k * 1000) + 'm' : k.toFixed(1) + 'km';
// 그 날 밤에 돌아갈 숙소: 그 날까지 넣은 숙소 가운데 마지막 것
const stayOf = (t, d) => live(t).filter(i => i.cat === 'stay' && hasLoc(i) && i.day <= d).sort((a, b) => a.day - b.day || a.order - b.order).pop();
function stayGap(t, i) { const s = i.cat !== 'stay' && hasLoc(i) && stayOf(t, i.day); return s ? h('span', { class: 'mk' }, ` · 숙소에서 ${dist(s, i)}`) : null; }
// 여행 중이면 오늘 숙소로, 아니면 보고 있는 날의 숙소로 길찾기를 연다
const stayBack = t => stayOf(t, todayIdx(t) >= 0 ? todayIdx(t) : day) || live(t).filter(i => i.cat === 'stay' && hasLoc(i)).sort((a, b) => a.day - b.day)[0];
function stayBtn(t) {
  const s = stayBack(t); if (!s) return null;
  return h('a', { class: 'gohome', href: routeUrl(null, s), target: '_blank', rel: 'noopener', 'aria-label': '숙소로 길찾기', onclick: e => { const x = stayBack(curTrip()); if (x) e.currentTarget.href = routeUrl(null, x); } }, svg('M3 18V6m0 9h18v3m0-3v-3a3 3 0 0 0-3-3h-7v6M7 12a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z'), '숙소로');
}
/* 가까운 순서: 시간을 넣지 않은 장소만 서로 자리를 바꾼다. 시간을 넣은 일정, 숙소, 항공편, 메모, 위치 없는 장소는 제자리에 둔다. */
const canMove = i => isPlace(i) && i.cat !== 'stay' && !i.time && hasLoc(i);
function legsOf(t, l) { // 화면의 거리 표시와 같은 방식으로 더한다
  let km = 0, prev = null; const add = (a, b) => { if (a && hasLoc(a) && hasLoc(b)) km += airKm(a, b); };
  for (const i of l) if (isPlace(i)) { add(prev, i); prev = i; } else if (i.cat === 'flight') { const a = airLink(t, i, prev); if (a.from) add(...a.from); prev = a.prev; }
  return km;
}
function nearest(t, d) {
  const was = dayItems(t, d), at = was.map((i, k) => canMove(i) ? k : -1).filter(k => k >= 0), s = stayOf(t, d);
  const put = o => { const l = [...was]; at.forEach((k, n) => { l[k] = o[n]; }); return l; }, len = o => legsOf(t, put(o)) + (s ? airKm(s, o[0]) * 1e-4 : 0); // 길이가 같으면 숙소에서 가까운 곳부터
  let best = at.map(k => was[k]), low = len(best);
  if (at.length <= 7) { const go = (l, r) => { if (!r.length) { const n = len(l); if (n < low - 1e-9) { low = n; best = l; } } else r.forEach((x, k) => go([...l, x], r.filter((_, j) => j !== k))); }; go([], best); }
  else for (let on = true; on;) { on = false; // 많을 때는 한 곳씩 옮기거나 한 구간을 뒤집어 더 줄지 않을 때까지 고친다
    for (let a = 0; a < at.length; a++) for (let b = 0; b < at.length; b++) { if (a === b) continue; const m = [...best]; m.splice(b, 0, ...m.splice(a, 1)); const r = a < b ? [...best.slice(0, a), ...best.slice(a, b + 1).reverse(), ...best.slice(b + 1)] : m;
      for (const o of [m, r]) { const n = len(o); if (n < low - 1e-9) { low = n; best = o; on = true; } } } }
  return { was, now: put(best) };
}
function nearDay(d) {
  if (lockStop()) return; const T = curTrip(); if (!T) return; if (dayItems(T, d).filter(canMove).length < 2) return toast('시간을 넣지 않은 장소가 2곳부터 정리할 수 있어요');
  const { was, now } = nearest(T, d), a = legsOf(T, was), b = legsOf(T, now); if (a - b < .01) return toast('이미 가장 가까운 순서예요');
  const lay = l => { const t = state.trips.find(x => x.id === T.id); if (!t) return; l.forEach((i, k) => { const x = t.items.find(y => y.id === i.id); if (x && !x.del && x.day === d && x.order !== k) Object.assign(x, { order: k, u: tick(x) }); }); nearShow(d); };
  lay(now); toast(`${kmText(a)}에서 ${kmText(b)}로 줄었어요`, ['되돌리기', () => { lay(was); toast('되돌렸어요'); }]);
}
function nearShow(d) { // 카드가 미끄러지며 자리를 바꾼다
  const rows = () => [...document.querySelectorAll(`.scroll [data-day="${d}"] .it`)], top = new Map(rows().map(e => [e.dataset.id, e.offsetTop])); save();
  if (route[0] === 'edit') for (const e of rows()) if (top.has(e.dataset.id)) glideRow(e, top.get(e.dataset.id) - e.offsetTop);
}
const nearBtn = (t, d) => dayItems(t, d).filter(i => isPlace(i) && hasLoc(i)).length > 1 && h('button', { class: 'nearb', 'aria-label': `day ${d + 1} 가까운 순서로 정리`, onclick: () => nearDay(d) }, '가까운 순서로');
