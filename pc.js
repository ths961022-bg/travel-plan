'use strict';
/* PC 화면(폭 900px 이상). 휴대폰 화면과 따로 그린다. */
const TABS = [['trip', '일정'], ['check', '체크리스트'], ['cost', '가계부'], ['talk', '일행톡']];
const total = t => ex(t, 'cost').reduce((a, i) => a + i.amt * i.rate, 0);
function drawTop(t) {
  const top = $('#top'); top.hidden = !wide.matches; if (top.hidden) return;
  const cur = ['edit', 'add', 'map'].includes(route[0]) ? 'trip' : route[0], n = t ? unread(t) : 0;
  top.replaceChildren(h('button', { class: 'brand', onclick: () => go('') }, '여행일정'),
    ...(t ? [h('select', { class: 'tpick', 'aria-label': '다른 여행으로 이동', onchange: e => go('trip/' + e.target.value) }, [...state.trips].sort((a, b) => a.start < b.start ? 1 : -1).map(x => h('option', { value: x.id, selected: x.id === t.id }, x.name))),
      h('span', { class: 'when' }, period(t.start, t.days)),
      h('nav', {}, TABS.map(([r, name]) => h('button', { 'aria-current': r === cur ? 'page' : 'false', onclick: () => go(r + '/' + t.id) }, name, r === 'talk' && n > 0 && h('span', { class: 'badge', 'aria-label': `새 메시지 ${n}개` }, String(n))))),
      h('span', { class: 'gap' }), h('button', { class: 'btn', onclick: () => tripSheet(curTrip()) }, '여행 편집'), h('button', { class: 'btn main', onclick: shareSheet }, '일행과 공유')]
      : [h('span', { class: 'gap' }), h('button', { class: 'btn', onclick: importSheet }, '받은 일정 열기'), h('button', { class: 'btn', onclick: () => back('example') }, '5일 예시 보기'), h('button', { class: 'btn main', onclick: () => { draft = { cities: [] }; go('city'); } }, '새 여행')]));
}

/* 일정판: 날짜마다 한 칸, 끌어서 순서와 날짜를 바꾼다. */
let dragId = null, boardAt = {};
function moveItem(id, d, before) {
  const t = curTrip(), i = t.items.find(x => x.id === id); if (!i || i.del || before === id) return;
  const l = dayItems(t, d).filter(x => x.id !== id), k = before ? l.findIndex(x => x.id === before) : -1;
  l.splice(k < 0 ? l.length : k, 0, i); l.forEach((x, n) => { if (x.day !== d || x.order !== n) Object.assign(x, { day: d, order: n, u: tick(x) }); });
  day = d; save();
}
function keyMove(e, i) {
  if (!e.altKey) return; const t = curTrip(), l = dayItems(t, i.day), k = l.findIndex(x => x.id === i.id), c = e.key;
  if (!/^Arrow(Up|Down|Left|Right)$/.test(c)) return; e.preventDefault();
  if (c === 'ArrowUp' && k > 0) moveItem(i.id, i.day, l[k - 1].id); else if (c === 'ArrowDown' && k < l.length - 1) moveItem(i.id, i.day, l[k + 2]?.id);
  else if (c === 'ArrowLeft' && i.day > 0) moveItem(i.id, i.day - 1); else if (c === 'ArrowRight' && i.day < dayCount(t) - 1) moveItem(i.id, i.day + 1);
  document.querySelector(`[data-it="${i.id}"] .card`)?.focus();
}
function boardItem(t, i, no, prev) {
  const plain = i.cat === 'memo', air = i.cat === 'flight', name = plain ? '메모' : i.name;
  const el = h('div', { class: `it ${plain ? 'memoit' : ''}${i.id === focusId ? ' sel' : ''}`, 'data-it': i.id, draggable: 'true', ...glow(i.id), ondragstart: e => { dragId = i.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); setTimeout(() => el.classList.add('drag')); }, ondragend: () => { dragId = null; el.classList.remove('drag'); document.querySelector('.dropline')?.remove(); } },
    h('button', { class: 'card', title: '끌어서 옮기기 · Alt+화살표 키로도 옮길 수 있어요', 'aria-label': `${name} 열기`, onkeydown: e => keyMove(e, i), onclick: () => plain ? memoSheet(i.day, i) : air ? flightSheet(i.day, i) : openPlace(i) },
      !plain && h('span', { class: 'no' + (air ? ' air' : ''), style: air ? '' : catColor(i.cat) }, air ? svg(ICON.plane) : String(no)),
      h('span', { class: 'tx' }, plain ? h('span', { class: 'm' }, i.memo) : [h('b', {}, i.name), h('small', {}, air ? flightLine(i) || '항공편' : [i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · ')), i.memo && h('span', { class: 'm' }, i.memo)])),
    h('button', { class: 'del', 'aria-label': `${name} 삭제`, title: '삭제', onclick: () => remove(i, name) }, '×'));
  return [prev && h('a', { class: 'dist', href: routeUrl(prev, i), target: '_blank', rel: 'noopener', title: '직선거리 · 누르면 길찾기', 'aria-label': `${prev.name}에서 ${i.name}까지 직선 ${dist(prev, i)}, 길찾기` }, dist(prev, i)), el];
}
function boardScreen(t) {
  const now = todayIdx(t), board = h('div', { class: 'board', onscroll: () => { boardAt = { id: t.id, x: board.scrollLeft, y: board.scrollTop }; } });
  for (let d = 0; d < dayCount(t); d++) {
    const x = dt(t.start, d), list = dayItems(t, d), out = []; let no = 0, prev = null;
    for (const i of list) { const p = isPlace(i); if (p) no++; out.push(boardItem(t, i, no, p && prev && hasLoc(prev) && hasLoc(i) && prev)); if (p) prev = i; }
    const items = h('div', { class: 'items' }, out, !list.length && h('p', { class: 'nil' }, '아직 일정이 없어요'));
    const at = y => [...items.querySelectorAll('.it')].filter(e => e.dataset.it !== dragId).find(e => { const r = e.getBoundingClientRect(); return y < r.top + r.height / 2; });
    board.append(h('section', { class: 'day', 'data-day': d, ondragover: e => { if (!dragId) return; e.preventDefault(); const b = at(e.clientY), line = document.querySelector('.dropline') || h('div', { class: 'dropline' }); b ? b.before(line) : items.append(line); },
      ondrop: e => { if (!dragId) return; e.preventDefault(); const id = dragId, to = at(e.clientY)?.dataset.it; dragId = null; moveItem(id, d, to); } },
      h('button', { class: 'd', title: '이 날의 지도 보기', onclick: () => jump(d) }, h('b', {}, `day ${d + 1}`), h('span', {}, `${md(x)}/${wd(x)}`), d === now && h('em', {}, '오늘'), h('small', {}, no ? no + '곳' : '')), items,
      h('div', { class: 'two' }, h('button', { onclick: () => go(`add/${t.id}/${d}`) }, '+ 장소'), h('button', { onclick: () => memoSheet(d) }, '+ 메모'))));
  }
  const s = conns.get(t.id)?.state || 'wait', c = ex(t, 'check');
  return [[h('div', { class: 'tool' }, h('span', { class: 'stat' }, `${dayCount(t)}일 · 장소 ${live(t).filter(isPlace).length}곳 · 준비물 ${c.filter(i => i.done).length}/${c.length} · 지출 ${won(total(t))}`), t.room && syncOn() && h('span', { id: 'syncState', role: 'status', 'data-s': s }, STATES[s]), h('span', { class: 'gap' }),
    h('button', { class: 'btn', onclick: () => flightSheet(day) }, '+ 항공편'), h('button', { class: 'btn', onclick: () => go(`add/${t.id}/${day}/stay`) }, '+ 숙소'), h('button', { class: 'btn', onclick: () => go(`add/${t.id}/${day}`) }, '+ 장소')), board], null];
}

/* 오른쪽 칸: 작은 지도, 고른 장소, 체크리스트, 가계부, 일행톡 */
function sideDays(t) {
  const side = $('#side'); if (!wide.matches || !t || route[0] !== 'trip') { side.replaceChildren(); return; }
  document.querySelectorAll('.board .day').forEach(e => e.classList.toggle('on', +e.dataset.day === day));
  document.querySelectorAll('.board .it').forEach(e => e.classList.toggle('sel', e.dataset.it === focusId));
  const typed = $('#wCheck'), keep = typed && [typed.value, document.activeElement === typed], x = dt(t.start, day), i = live(t).find(v => v.id === focusId && isPlace(v));
  const c = ex(t, 'check').sort((a, b) => a.done - b.done || a.order - b.order), s = settle(t), by = {}; ex(t, 'cost').forEach(v => by[v.type] = (by[v.type] || 0) + v.amt * v.rate);
  const talk = ex(t, 'talk').sort((a, b) => a.at - b.at).slice(-4), head = (n, sub, r, go2 = '전체 보기') => h('h3', {}, n, h('span', {}, sub), h('button', { onclick: () => go(r + '/' + t.id) }, go2));
  const input = h('input', { id: 'wCheck', placeholder: '준비물 추가 후 Enter', 'aria-label': '준비물 추가', maxlength: 100, onkeydown: e => { const v = input.value.trim(); if (e.key !== 'Enter' || e.isComposing || !v) return; input.value = ''; const T = curTrip(); putItem(T, null, { cat: 'check', name: v, done: false, order: Math.max(0, ...ex(T, 'check').map(k => k.order)) + 1 }); save(); $('#wCheck')?.focus(); } });
  const big = document.body.classList.contains('bigmap');
  side.replaceChildren(...[h('div', { class: 'mapcap' }, h('b', {}, `day ${day + 1} · ${md(x)}/${wd(x)}`), h('button', { onclick: () => { document.body.classList.toggle('bigmap'); fitKey = ''; map?.resize(); sideDays(curTrip()); drawMap(); } }, big ? '지도 작게' : '지도 크게')),
    i && h('section', { class: 'pick' }, h('button', { class: 'del', 'aria-label': '닫기', onclick: () => { focusId = null; fitKey = ''; sideDays(curTrip()); drawMap(); } }, '×'), h('b', {}, i.name), h('p', {}, [`day ${i.day + 1}`, i.time, CATS[i.cat][0], !hasLoc(i) && '위치 없음'].filter(Boolean).join(' · ')), i.memo && h('div', { class: 'memo' }, i.memo),
      h('div', { class: 'acts' }, hasLoc(i) && wayBtn(t, i, 'btn main', '길찾기'), h('button', { class: 'btn', onclick: () => { const v = curTrip().items.find(y => y.id === i.id); if (v && !v.del) itemSheet(v); } }, '이름·시간·메모 수정'))),
    h('section', {}, head('체크리스트', c.length ? `${c.filter(v => v.done).length}/${c.length}` : '', 'check'), c.slice(0, 6).map(v => h('label', { class: 'wck' + (v.done ? ' done' : '') }, h('input', { type: 'checkbox', checked: v.done, onchange: e => { putItem(curTrip(), v, { done: e.target.checked }); save(); } }), h('span', {}, v.name))), c.length > 6 && h('p', { class: 'more' }, `외 ${c.length - 6}개`), input),
    h('section', {}, head('가계부', won(total(t)), 'cost', '내역·추가'), Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('p', { class: 'ln' }, h('span', {}, COST[k]), h('b', {}, won(v)))), s.out.map(o => h('p', { class: 'ln pay2' }, h('span', {}, `${o.from} → ${o.to}`), h('b', {}, won(o.v)))), !total(t) && h('p', { class: 'more' }, '아직 지출이 없어요')),
    h('section', {}, head('일행톡', unread(t) ? `새 메시지 ${unread(t)}` : '', 'talk', '대화하기'), talk.map(v => h('p', { class: 'say1' }, h('b', {}, v.name), ' ', v.memo)), !talk.length && h('p', { class: 'more' }, '아직 대화가 없어요'))].filter(Boolean));
  if (keep) { const n = $('#wCheck'); n.value = keep[0]; if (keep[1]) n.focus(); }
}
function afterBoard(t) { // 보던 자리를 지키고, 처음 열면 오늘 칸을 보여 준다
  const b = $('.board'); if (!b) return;
  if (boardAt.id === t.id) { const { x, y } = boardAt; b.scrollLeft = x; b.scrollTop = y; } else { const e = b.querySelector(`[data-day="${day}"]`); if (e && day) b.scrollLeft = e.offsetLeft - 12; }
}
function openPlace(i) {
  if (!wide.matches) return placeSheet(i);
  day = i.day; focusId = i.id; sideDays(curTrip()); drawMap(); $('#mapSide').scrollTop = 0;
  if (!map || !hasLoc(i)) return;
  const g = pinGroups(places(curTrip(), day).filter(x => hasLoc(x.i))).find(g => g.ps.some(p => p.i.id === i.id));
  map.easeTo({ center: [i.lng, i.lat], ...(g.ps.length > 1 ? { zoom: Math.max(15, map.getZoom()) } : {}), duration: 400 });
}
// 목록에 마우스를 올리면 지도에서 그 핀이 커진다.
const glow = id => ({ onmouseenter: () => lit(id, true), onmouseleave: () => lit(id, false) });
function lit(id, on) { if (wide.matches) for (const m of marks) if (m.ids?.includes(id)) m.getElement().classList.toggle('hov', on); }

/* 첫 화면: 가까운 여행의 전체 일정과 여행 표 */
function homeScreen() {
  const now = today(), end = t => iso(dt(t.start, dayCount(t) - 1)), up = state.trips.filter(t => end(t) >= now).sort((a, b) => a.start < b.start ? -1 : 1), past = state.trips.filter(t => end(t) < now).sort((a, b) => a.start < b.start ? 1 : -1), t = up[0];
  const table = l => h('table', { class: 'tbl trips' }, h('thead', {}, h('tr', {}, ['여행', '기간', '일수', '장소', '준비물', '지출', ''].map(x => h('th', {}, x)))), h('tbody', {}, l.map(v => { const n = Math.round((Date.parse(v.start) - Date.parse(now)) / 864e5), c = ex(v, 'check');
    return h('tr', { class: 'trip', onclick: () => go('trip/' + v.id) }, h('td', {}, h('button', {}, v.name)), h('td', {}, period(v.start, v.days)), h('td', {}, v.days + '일'), h('td', {}, live(v).filter(isPlace).length + '곳'), h('td', {}, c.length ? `${c.filter(i => i.done).length}/${c.length}` : '-'), h('td', {}, total(v) ? won(total(v)) : '-'), h('td', { class: 'dday' }, end(v) < now ? '' : n > 0 ? 'D-' + n : '여행 중')); })));
  const plan = t && h('table', { class: 'tbl plan' }, h('tbody', {}, [...Array(dayCount(t)).keys()].map(d => { const x = dt(t.start, d), l = dayItems(t, d).filter(i => i.cat !== 'memo');
    return h('tr', { class: d === todayIdx(t) ? 'now2' : '', onclick: () => { boardAt = {}; go('trip/' + t.id); } }, h('th', {}, `day ${d + 1}`, h('small', {}, `${md(x)}/${wd(x)}`)), h('td', {}, l.length ? l.map(i => h('span', { class: 'stop' }, i.time && h('small', {}, i.time), i.name)) : h('span', { class: 'more' }, '아직 일정이 없어요'))); })));
  const left = t ? ex(t, 'check').filter(i => !i.done).sort((a, b) => a.order - b.order) : [];
  return [[h('div', { class: 'scroll' }, h('div', { class: 'desk' }, !state.trips.length ? h('div', { class: 'blank' }, h('h1', {}, '어디로 떠나시나요?'), h('p', {}, '도시와 날짜를 고르면 날짜별 일정판이 만들어져요.'), h('button', { class: 'btn main where', onclick: () => { draft = { cities: [] }; go('city'); } }, '새 여행 만들기')) : [
    t && h('div', { class: 'cols' }, h('section', {}, h('h2', {}, t.name, h('span', {}, period(t.start, t.days))), plan), h('aside', {}, nowCard(t), h('section', { class: 'box' }, h('h3', {}, '남은 준비물', h('span', {}, left.length + '개')), left.slice(0, 8).map(i => h('label', { class: 'wck' }, h('input', { type: 'checkbox', onchange: () => { putItem(t, i, { done: true }); save(); } }), h('span', {}, i.name))), !left.length && h('p', { class: 'more' }, '남은 준비물이 없어요')))),
    up.length > 0 && [h('h2', {}, '다가오는 여행'), table(up)], past.length > 0 && [h('h2', {}, '지난 여행'), table(past)]]))], null];
}
/* 새 여행: 도시와 날짜를 한 화면에서 고른다. */
function newScreen(kids) {
  const e = h('div', { class: 'newtrip' }, h('div', { class: 'newL' }, kids), h('div', { class: 'newR' }, h('h2', {}, '새 여행'), h('div', { id: 'newPick' }), SCREENS.dates()[0]));
  setTimeout(drawPick); return [[e], null];
}
function drawPick() { $('#newPick')?.replaceChildren(...(draft?.cities.length ? draft.cities.map(c => h('span', { class: 'tag' }, c.name)) : [h('span', { class: 'more' }, '왼쪽에서 도시를 고르고, 아래에서 날짜를 고르세요.')])); }
/* 가계부 표 */
const costTable = (t, list, nameOf) => h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['날짜', '분류', '내용', '낸 사람', '함께 쓴 사람', '금액'].map(x => h('th', {}, x)))), h('tbody', {}, [...list].sort((a, b) => a.day - b.day || (a.id < b.id ? -1 : 1)).map(i => h('tr', { onclick: () => costSheet(i) }, h('td', {}, i.day < 0 ? '여행 준비' : `day ${i.day + 1} · ${md(dt(t.start, i.day))}`), h('td', {}, COST[i.type]), h('td', {}, h('button', {}, i.name)), h('td', {}, nameOf(i.payer)), h('td', {}, i.who.map(nameOf).join(', ')), h('td', { class: 'num' }, h('b', {}, won(i.amt * i.rate)), i.cur !== 'KRW' && h('small', {}, `${i.amt.toLocaleString('ko-KR')} ${i.cur}`))))));
