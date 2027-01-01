'use strict';
/* 찜(휴대폰, #/wish/여행). 날짜를 정하지 않은 장소를 cat: wish로 저장하고 분류는 kind에 둔다. 날짜에 넣으면 같은 기록의 cat만 바꾼다.
   찾기는 장소 추가 화면(#/add/여행/w)을 그대로 쓴다. 날짜에 넣을 때는 다시 검색하지 않아 구글 사용량이 들지 않는다. */
const wishes = t => ex(t, 'wish').sort((a, b) => a.order - b.order || a.u - b.u);
function wishAdd(t, sel) { // 이미 찜한 곳은 건너뛴다
  const have = new Set(wishes(t).map(i => i.pid).filter(Boolean)), l = sel.filter(r => !r.pid || !have.has(r.pid)); let o = Math.max(0, ...wishes(t).map(i => i.order));
  for (const r of l) { const { cat, ...x } = toItem(r); putItem(t, null, { ...x, cat: 'wish', kind: cat, order: ++o }); }
  persist(); back('wish/' + t.id); toast(l.length ? `${l.length}곳을 찜했어요` : '이미 찜한 곳이에요');
}
const wishNear = (t, w, d) => hasLoc(w) ? dayItems(t, d).filter(i => isPlace(i) && hasLoc(i)).map(i => ({ i, km: airKm(i, w) })).sort((a, b) => a.km - b.km)[0] : null;
function wishSheet(w) {
  if (lockStop()) return; const t = curTrip(), l = [...Array(dayCount(t)).keys()].map(d => wishNear(t, w, d)), low = Math.min(...l.filter(Boolean).map(x => x.km));
  openSheet(h('h2', {}, w.name), h('p', {}, '며칠에 갈까요?'), l.map((n, d) => { const x = dt(t.start, d); return h('button', { class: 'wday', onclick: () => { sheet.close(); wishPut(w.id, d); } }, h('b', {}, `day ${d + 1}`), h('span', {}, `${md(x)}/${wd(x)}` + (n ? ` · ${n.i.name}에서 ${kmText(n.km)}` : '')), n?.km === low && h('em', {}, '가까워요')); }));
}
function wishPut(id, d) { // 그 날의 가장 가까운 장소 바로 뒤에 넣는다
  const t = curTrip(), w = t?.items.find(i => i.id === id); if (!w || w.del || w.cat !== 'wish') return toast('이미 옮기거나 지운 곳이에요');
  const old = { ...w }, n = wishNear(t, w, d), l = dayItems(t, d), { kind, ...x } = w; x.cat = kind; x.time = ''; x.day = d; x.order = nextOrder(t, d); x.u = tick(w); t.items[t.items.indexOf(w)] = x;
  l.splice(n ? l.findIndex(i => i.id === n.i.id) + 1 : l.length, 0, x); renum(l, d); persist();
  day = d; focusId = id; addEventListener('hashchange', () => setTimeout(() => { const i = curTrip()?.items.find(y => y.id === id); if (route[0] !== 'trip' || !i) return; focusPlace(i); document.querySelector(`.scroll [data-id="${id}"]`)?.classList.add('wnew'); }, 60), { once: true }); go('trip/' + t.id);
  toast(`'${w.name.slice(0, 20)}' day ${d + 1}에 넣었어요`, ['되돌리기', () => { const T = state.trips.find(y => y.id === t.id), k = T ? T.items.findIndex(y => y.id === id) : -1; if (k < 0 || T.items[k].del || T.items[k].cat === 'wish') return toast('이미 바뀌어 되돌리지 못했어요'); T.items[k] = { ...old, u: tick(T.items[k]) }; persist(); render(); toast('되돌렸어요'); }]);
}
function wishDrop(w) { const t = curTrip(), old = t.items.find(i => i.id === w.id); if (!old || old.del) return render(); dropItem(t, w.id); save(); undoable(t, [old], `'${w.name.slice(0, 20)}' 찜을 지웠어요`); }
function wishScreen(t) {
  const l = wishes(t), more = () => go(`add/${t.id}/w`);
  return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '찜한 곳')), h('button', { class: 'vadd', onclick: more }, '+ 추가')), h('div', { class: 'scroll' }, h('div', { class: 'wrap wishp' },
    l.length ? [h('p', {}, '날짜를 정하지 않은 곳이에요. 정해지면 날짜에 넣어 주세요.'), l.map(w => h('div', { class: 'wcard', 'data-w': w.id }, h('span', { class: 'thumb', style: catColor(w.kind) }, svg(CATS[w.kind][2])), h('span', { class: 't' }, h('b', {}, w.name), h('small', {}, CATS[w.kind][0] + (hasLoc(w) || w.pid ? '' : ' · 위치 없음'))),
      h('button', { class: 'wgo', onclick: () => wishSheet(w) }, '날짜에 넣기'), h('button', { class: 'x', 'aria-label': `${w.name} 찜 지우기`, onclick: () => wishDrop(w) }, '×')))]
      : h('div', { class: 'none' }, '가고 싶은 곳을 먼저 모아 두고, 날짜는 나중에 정하세요.', h('button', { class: 'cta', onclick: more }, '장소 찾아 찜하기'))))]];
}
