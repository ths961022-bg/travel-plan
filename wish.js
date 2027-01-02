'use strict';
/* 찜(휴대폰, #/wish/여행). 날짜를 정하지 않은 장소를 cat: wish로 저장하고 분류는 kind에 둔다. 날짜에 넣으면 같은 기록의 cat만 바꾼다.
   찾기는 장소 추가 화면(#/add/여행/w)을 그대로 쓴다. 거기서 줄을 누르면 정보가 나오고 하트를 누르면 바로 찜한다. 날짜에 넣을 때는 다시 검색하지 않아 구글 사용량이 들지 않는다. */
const wishes = t => ex(t, 'wish').sort((a, b) => a.order - b.order || a.u - b.u);
const HEART = 'M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z';
// 검색 결과 r이 이미 찜한 곳이면 그 기록을 준다
const wishOf = (t, r) => wishes(t).find(w => r.pid ? w.pid === r.pid : w.id === r.wid);
function wishFlip(r) { // 하트: 누르면 바로 찜하고, 다시 누르면 뺀다
  const t = curTrip(), w = wishOf(t, r); if (sheet.open) sheet.close();
  if (w) { dropItem(t, w.id); persist(); render(); return toast('찜에서 뺐어요'); }
  named(r, () => { const T = curTrip(); if (!T || !add || wishOf(T, r)) return; const { cat, ...x } = toItem(r); r.wid = putItem(T, null, { ...x, cat: 'wish', kind: cat, order: Math.max(0, ...wishes(T).map(i => i.order)) + 1 }).id; persist(); render(); toast('찜했어요'); });
}
const placeUrl = p => 'https://www.google.com/maps/search/?api=1&query=' + (hasLoc(p) ? `${p.lat},${p.lng}` : encodeURIComponent(p.name)) + (/^[\w-]{10,300}$/.test(p.pid || '') ? '&query_place_id=' + p.pid : '');
function placeBox(pid) { // 별점, 영업시간, 사진. 받는 동안 자리를 잡아 두고, 못 받아도 나머지 창은 그대로 쓴다
  const box = h('div', { class: 'pmore', role: 'status' }, h('p', { class: 'fine' }, '정보를 불러오는 중…'));
  placeMore(pid).then(d => {
    const fig = x => h('figure', {}, h('img', { src: x.src, alt: '' }), x.by && h('figcaption', {}, '사진: ' + x.by));
    const today = d.hours[(new Date().getDay() + 6) % 7], n = Number.isFinite(d.rating);
    if (!n && !today && !d.photos.length) return box.replaceChildren(h('p', { class: 'fine' }, '구글에 등록된 별점이나 영업시간이 없어요.'));
    box.replaceChildren(...[d.photos.length > 0 && h('div', { class: 'pph' }, fig(d.photos[0]), d.photos.length > 1 && h('button', { class: 'pmorebtn', onclick: e => e.currentTarget.replaceWith(...d.photos.slice(1).map(fig)) }, '사진 더 보기')), // 사진은 한 장마다 사용량이 들어 첫 장만 먼저 받는다
      n && h('p', { class: 'pstar' }, h('i', {}, '★'), ` ${d.rating.toFixed(1)}`, d.count > 0 && h('small', {}, ` 후기 ${d.count.toLocaleString('ko-KR')}개`)),
      today && h('details', {}, h('summary', {}, today), d.hours.filter(x => x !== today).map(x => h('div', {}, x))), h('p', { class: 'gby' }, '정보 제공: Google Maps')].filter(Boolean));
  }).catch(e => box.replaceChildren(h('p', { class: 'fine' }, /RESOURCE_EXHAUSTED|quota|OVER_QUERY|429/i.test(e?.message || '') ? '오늘 장소 정보 한도를 다 썼어요. 구글 지도에서는 볼 수 있어요.' : '정보를 불러오지 못했어요. 구글 지도에서는 볼 수 있어요.')));
  return box;
}
function wishInfo(r) { // 장소 정보. r은 검색 결과이거나 찜한 기록이다
  const saved = r.cat === 'wish', on = saved || !!wishOf(curTrip(), r);
  if (!saved && map && hasLoc(r)) map.ease(r);
  openSheet(h('h2', {}, r.name), h('p', { class: 'meta' }, [CATS[saved ? r.kind : r.cat][0], r.addr, !hasLoc(r) && !r.pid && '위치 없음'].filter(Boolean).join(' · ')), r.pid && placeBox(r.pid),
    hasLoc(r) || r.pid ? h('div', { class: 'g2' }, h('a', { class: 'cta gray', href: placeUrl(r), target: '_blank', rel: 'noopener' }, r.pid ? '구글 지도에서 후기 보기' : '구글 지도에서 보기'),
      saved ? h('button', { class: 'cta', onclick: () => wishSheet(r) }, '날짜에 넣기') : h('button', { class: 'cta', id: 'wishFlip', onclick: () => wishFlip(r) }, on ? '찜 취소' : '찜하기'))
      : [h('p', {}, '위치가 없는 곳이라 지도에서 열 수 없어요.'), saved && h('button', { class: 'cta', onclick: () => wishSheet(r) }, '날짜에 넣기')]);
}
const wishRow = r => { const on = !!wishOf(curTrip(), r); return h('div', { class: 'row', ...glow(r) }, h('button', { class: 'rinfo', 'aria-label': `${r.name} 정보 보기`, onclick: () => wishInfo(r) }, h('span', { class: 'thumb', style: catColor(r.cat) }, svg(CATS[r.cat][2])), h('span', { class: 't' }, h('b', {}, r.name), h('small', {}, `${CATS[r.cat][0]}${r.addr ? ' · ' + r.addr : ''}`))),
  h('button', { class: 'heart' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': `${r.name} ${on ? '찜 취소' : '찜하기'}`, onclick: () => wishFlip(r) }, svg(HEART))); };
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
    l.length ? [h('p', {}, '날짜를 정하지 않은 곳이에요. 정해지면 날짜에 넣어 주세요.'), l.map(w => h('div', { class: 'wcard', 'data-w': w.id }, h('span', { class: 'thumb', style: catColor(w.kind) }, svg(CATS[w.kind][2])), h('button', { class: 't', 'aria-label': `${w.name} 정보 보기`, onclick: () => wishInfo(w) }, h('b', {}, w.name), h('small', {}, CATS[w.kind][0] + (hasLoc(w) || w.pid ? '' : ' · 위치 없음'))),
      h('button', { class: 'wgo', onclick: () => wishSheet(w) }, '날짜에 넣기'), h('button', { class: 'x', 'aria-label': `${w.name} 찜 지우기`, onclick: () => wishDrop(w) }, '×')))]
      : h('div', { class: 'none' }, '가고 싶은 곳을 먼저 모아 두고, 날짜는 나중에 정하세요.', h('button', { class: 'cta', onclick: more }, '장소 찾아 찜하기'))))]];
}
