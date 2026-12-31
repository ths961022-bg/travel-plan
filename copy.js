'use strict';
/* 지난 여행 가져오기(휴대폰). 준비물과 일정을 지금 여행으로 베껴 온다.
   항공권, 숙소, 예약번호, 가계부, 넣어 둔 시간은 가져오지 않는다. 주소는 #/copy/여행, 준비물만은 #/copy/여행/check */
const CP_KEY = 'travel-nocopy'; // [괜찮아요]를 누른 여행
let cpSt = null; // 고른 것 { who, chk, plan, days }
const cpChecks = t => ex(t, 'check').sort((a, b) => a.order - b.order);
const cpPlan = (t, d) => dayItems(t, d).filter(i => i.cat === 'memo' || isPlace(i) && i.cat !== 'stay');
const cpSum = t => [...Array(dayCount(t)).keys()].reduce((n, d) => n + cpPlan(t, d).filter(isPlace).length, 0);
const cpFrom = (t, only) => state.trips.filter(x => x.id !== t.id && (cpChecks(x).length || !only && cpSum(x))).sort((a, b) => a.start < b.start ? 1 : -1);
// 아무것도 없는 새 여행에서 한 번 묻는다
function cpAsk(t) {
  if (live(t).length || ex(t, 'check').length || read(CP_KEY, []).includes(t.id) || !cpFrom(t).length) return null;
  return h('div', { class: 'cpask' }, h('b', {}, '지난 여행에서 가져올까요?'), h('small', {}, '준비물이나 일정을 다시 적지 않아도 돼요.'), h('div', {}, h('button', { class: 'cta', onclick: () => go('copy/' + t.id) }, '고르기'),
    h('button', { class: 'cpn', onclick: () => { try { localStorage.setItem(CP_KEY, JSON.stringify([...read(CP_KEY, []), t.id].slice(-50))); } catch { /* 저장하지 못하면 다음에 다시 묻는다 */ } render(); toast('☰ 여행 설정에서 언제든 가져올 수 있어요'); } }, '괜찮아요')));
}
const cpFirst = (t, from) => [...Array(dayCount(from)).keys()].filter(d => cpPlan(from, d).length).slice(0, dayCount(t));
function cpDo(id, chk, days, to) {
  const T = curTrip(), from = state.trips.find(x => x.id === id); if (!from) { render(); return toast('그 여행이 삭제됐어요'); }
  const ids = [], have = new Set(ex(T, 'check').map(i => i.name)); let o = Math.max(0, ...ex(T, 'check').map(i => i.order)), n = 0, m = 0;
  if (chk) for (const i of cpChecks(from)) if (!have.has(i.name)) { have.add(i.name); ids.push(putItem(T, null, { cat: 'check', name: i.name, done: false, order: ++o }).id); n++; }
  days.forEach((d, k) => { for (const i of cpPlan(from, d)) { ids.push(putItem(T, null, { cat: i.cat, name: i.name, memo: i.memo || '', day: k, order: nextOrder(T, k), ...(hasLoc(i) ? { lat: i.lat, lng: i.lng } : {}), ...(i.pid ? { pid: i.pid, gt: i.gt } : {}) }).id); if (isPlace(i)) m++; } });
  if (!ids.length) return toast('이미 모두 들어 있어요');
  persist(); cpSt = null; fitKey = ''; back(to);
  toast(`${[n && `준비물 ${n}개`, m && `장소 ${m}곳`].filter(Boolean).join(', ') || '메모'}${m && !n ? '을' : '를'} 가져왔어요`.replace('곳를', '곳을'), ['되돌리기', () => { const t = state.trips.find(x => x.id === T.id); if (!t) return; for (const x of ids) if (t.items.some(i => i.id === x && !i.del)) dropItem(t, x); persist(); if (curTrip() === t) { if (EXTRA_SCREENS[route[0]]) swapLive(); else render(); } toast('되돌렸어요'); }]);
}
function cpScreen(t) {
  const only = route[2] === 'check', l = cpFrom(t, only), n = x => cpChecks(x).length, parent = (only ? 'check/' : 'trip/') + t.id;
  const row = (a, b, on, sq, fn) => h('button', { class: 'cpk' + (sq ? ' sq' : ''), 'aria-pressed': on == null ? null : String(on), onclick: fn }, on != null && h('i'), h('span', {}, h('b', {}, a), h('small', {}, b)));
  const top = bar(parent, h('span', { class: 't' }, h('b', {}, only ? '어느 여행에서 가져올까요?' : '지난 여행에서 가져오기'))), page = (kids, foot) => [[top, h('div', { class: 'scroll' }, h('div', { class: 'wrap cpfrom' }, kids)), foot]];
  if (!l.length) return page(h('div', { class: 'none' }, '가져올 준비물이나 일정이 있는 여행이 아직 없어요.'));
  if (only) return page(l.map(x => row(x.name, `준비물 ${n(x)}개 · ${cpChecks(x).slice(0, 3).map(i => i.name).join(', ')}${n(x) > 3 ? ' 등' : ''}`, null, 0, () => cpDo(x.id, true, [], parent))));
  let c = cpSt, from = c && l.find(x => x.id === c.who); if (!from) { from = l[0]; c = cpSt = { who: from.id, chk: n(from) > 0, plan: !n(from), days: cpFirst(t, from) }; }
  const max = dayCount(t), days = [...Array(dayCount(from)).keys()].filter(d => cpPlan(from, d).length), chk = c.chk && n(from) > 0, plan = c.plan && days.length > 0, pick = c.days.filter(d => days.includes(d)).slice(0, max);
  return page([h('h3', {}, '어느 여행에서요?'), l.map(x => row(x.name, `${period(x.start, x.days)} · 준비물 ${n(x)} · 장소 ${cpSum(x)}`, x === from, 0, () => { cpSt = { ...c, who: x.id, days: cpFirst(t, x) }; render(); })),
    h('h3', {}, '무엇을 가져올까요?'), n(from) > 0 && row(`준비물 ${n(from)}개`, '체크는 모두 풀려요', chk, 1, () => { c.chk = !chk; render(); }), days.length > 0 && row('일정', '장소와 순서, 메모를 가져와요', plan, 1, () => { c.plan = !plan; render(); }),
    plan && [h('p', { class: 'cph' }, `가져올 날짜를 고르세요. 앞 날짜부터 day 1에 들어가요.`), h('div', { class: 'cpd' }, days.map(d => h('button', { 'aria-pressed': String(pick.includes(d)), onclick: () => { if (pick.includes(d)) c.days = pick.filter(x => x !== d); else if (pick.length >= max) return toast(`이 여행이 ${max}일이라 ${max}일까지 고를 수 있어요`); else c.days = [...pick, d].sort((a, b) => a - b); render(); } }, `day ${d + 1} · ${cpPlan(from, d).filter(isPlace).length}곳`)))],
    h('p', { class: 'cph' }, '항공권, 숙소, 예약번호, 가계부, 넣어 둔 시간은 가져오지 않아요.')],
    h('div', { class: 'foot' }, h('button', { class: 'cta', disabled: !(chk || plan && pick.length), onclick: () => cpDo(from.id, chk, plan ? pick : [], parent) }, '가져오기')));
}
