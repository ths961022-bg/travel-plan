'use strict';
/* PC 편집 도구: 되돌리기, 여러 개 선택, 바로 고치기, 붙여넣기, 장소 찾기 끌어 넣기, 단축키 */
const BUSY = '.board input,.board textarea,.board select,#side input:not([type=checkbox]),.costq input,.costq select,.cfind', busyEdit = () => !!document.activeElement?.matches(wide.matches ? BUSY : '.nmin,.vform input,.vform select,.bud input');
// 버튼을 누르는 사이에 화면을 새로 그리면 그 버튼이 사라져 눌리지 않는다. 손을 뗀 뒤에 그린다.
let held = false, heldT; const letGo = () => { clearTimeout(heldT); heldT = setTimeout(() => { held = false; }, 60); };
addEventListener('pointerdown', () => { clearTimeout(heldT); held = true; }, true); addEventListener('pointerup', letGo, true); addEventListener('pointercancel', letGo, true); addEventListener('dragend', letGo, true);
function catchUp() { if (held) return setTimeout(catchUp, 40); if (later && !$('#sheet').open && !busyEdit()) EXTRA_SCREENS[route[0]] ? (later = false, swapLive()) : render(); }
document.addEventListener('focusout', () => setTimeout(catchUp));

// 화면을 다시 그려도 쓰던 글과 커서를 남긴다. (다른 탭에 다녀오거나 일행이 고쳤을 때)
function holdDraft() {
  const all = () => [...document.querySelectorAll('.board .quick,.board .edit input,.board .edit select,.board .edit textarea')], key = e => (e.dataset.q ?? e.closest('.edit').dataset.it) + e.getAttribute('aria-label'), old = new Map(all().map(e => [key(e), e.value])), a = document.activeElement, on = a?.matches('.board .quick,.board .edit *') && a.value != null ? key(a) : null, at = on && [a.selectionStart, a.selectionEnd];
  return () => { for (const e of all()) { const k = key(e); if (old.get(k)) e.value = old.get(k); if (k === on) { e.focus({ preventScroll: true }); if (at[0] != null) e.setSelectionRange(...at); } } };
}

/* 되돌리기·다시 하기: 저장할 때마다 바뀐 기록만 적어 둔다. 그 사이 일행이 고친 것은 건드리지 않는다. */
let base = null, undoS = [], redoS = [];
const bare = i => { if (!i || i.del) return ''; const { u, ...o } = i; return JSON.stringify(Object.entries(o).sort()); };
const spanOf = t => ({ start: t.start, days: t.days }), sameSpan = (a, b) => a.start === b.start && a.days === b.days;
function rebase() { const t = wide.matches && curTrip(); base = t ? { id: t.id, span: spanOf(t), m: new Map(t.items.map(i => [i.id, { ...i }])) } : null; }
function note() {
  const t = curTrip(); if (!base || !t || base.id !== t.id) return;
  const ch = t.items.filter(i => bare(i) !== bare(base.m.get(i.id))).map(i => [i.id, base.m.get(i.id) || null, { ...i }]);
  const span = sameSpan(base.span, spanOf(t)) ? null : [base.span, spanOf(t)]; // 날짜 수가 바뀐 것도 함께 되돌린다
  if (ch.length || span) { undoS.push({ id: t.id, ch, span }); if (undoS.length > 100) undoS.shift(); redoS = []; }
}
function travel(from, to, msg) {
  if (lockStop()) return;
  const t = curTrip();
  for (;;) {
    const k = from.findLastIndex(e => e.id === t.id); if (k < 0) return toast(msg[1]);
    const e = from.splice(k, 1)[0], back = [];
    for (const [id, was, now] of e.ch) { const n = t.items.findIndex(x => x.id === id), cur = t.items[n]; if (!cur || bare(cur) !== bare(now)) continue;
      t.items[n] = was && !was.del ? { ...was, u: tick(cur) } : { id, del: 1, u: tick(cur) }; back.push([id, now, { ...t.items[n] }]); }
    const span = e.span && sameSpan(e.span[1], t) ? [e.span[1], e.span[0]] : null; if (span) Object.assign(t, span[1], { u: tick(t) });
    if (back.length || span) { day = Math.min(day, dayCount(t) - 1); to.push({ id: t.id, ch: back, span }); persist(); render(); return toast(msg[0]); }
  }
}
const undo = () => travel(undoS, redoS, ['되돌렸어요', '되돌릴 것이 없어요']), redo = () => travel(redoS, undoS, ['다시 했어요', '다시 할 것이 없어요']);
const done = m => toast(m, ['되돌리기', undo]);

/* 선택 */
let selIds = new Set(), editId = null, clip = null, drag = null;
const picks = t => live(t).filter(i => selIds.has(i.id)).sort((a, b) => a.day - b.day || a.order - b.order);
function pickItem(e, i) {
  const t = curTrip();
  if (e.ctrlKey || e.metaKey) { if (selIds.delete(i.id)) document.activeElement.blur(); else selIds.add(i.id); focusId = null; return sideDays(t); }
  if (e.shiftKey && selIds.size) { const l = dayItems(t, i.day), a = l.findIndex(x => selIds.has(x.id)), b = l.findIndex(x => x.id === i.id); if (a >= 0) { l.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => selIds.add(x.id)); getSelection().removeAllRanges(); focusId = null; return sideDays(t); } }
  selIds = new Set([i.id]);
  if (isPlace(i)) openPlace(i); else { focusId = null; if (day !== i.day) { day = i.day; drawMap(); } sideDays(t); }
}
function selBar(t) {
  const n = picks(t).length; if (n < 2) return null;
  return h('div', { class: 'selbar' }, h('b', {}, `${n}개 선택`), h('select', { 'aria-label': '고른 일정을 다른 날로', onchange: e => moveItems([...selIds], +e.target.value) }, h('option', {}, '다른 날로 이동'), [...Array(dayCount(t)).keys()].map(d => h('option', { value: d }, `day ${d + 1}`))), h('button', { class: 'btn', onclick: dupItems }, '복제'), h('button', { class: 'btn', onclick: delItems }, '삭제'), h('button', { class: 'btn', onclick: () => { selIds.clear(); sideDays(curTrip()); } }, '선택 해제'));
}

/* 옮기기·복제·삭제 */
const renum = (l, d) => l.forEach((x, n) => { if (x.day !== d || x.order !== n) Object.assign(x, { day: d, order: n, u: tick(x) }); });
function moveItems(ids, d, before) {
  if (lockStop()) return;
  const t = curTrip(), set = new Set(ids), mv = live(t).filter(i => set.has(i.id)).sort((a, b) => a.day - b.day || a.order - b.order), l = dayItems(t, d).filter(i => !set.has(i.id)), k = before ? l.findIndex(i => i.id === before) : -1;
  if (!mv.length) return; const other = mv.some(i => i.day !== d); l.splice(k < 0 ? l.length : k, 0, ...mv); renum(l, d); day = d; selIds = set; save(); if (other || mv.length > 1) done(`${mv.length > 1 ? mv.length + '개를' : `'${(mv[0].name || '메모').slice(0, 20)}'`} day ${d + 1}로 옮겼어요`);
}
function insert(d, news, before) { const t = curTrip(), l = dayItems(t, d), k = before ? l.findIndex(i => i.id === before) : -1; news = news.map(n => ({ time: '', memo: '', ...n, id: uid(), day: d, order: 0, u: Date.now() })); l.splice(k < 0 ? l.length : k, 0, ...news); t.items.push(...news); renum(l, d); day = d; selIds = new Set(news.map(n => n.id)); focusId = news.length === 1 && isPlace(news[0]) ? news[0].id : null; save(); return news; }
function dupItems() { if (lockStop()) return; const l = picks(curTrip()); if (!l.length) return; const d = l.at(-1).day, all = dayItems(curTrip(), d), nx = all[all.findIndex(i => i.id === l.at(-1).id) + 1]; insert(d, l, nx?.id); done(`${l.length}개를 복제했어요`); }
function delItems() { if (lockStop()) return; const t = curTrip(), l = picks(t); if (!l.length) return; l.forEach(i => dropItem(t, i.id)); selIds.clear(); focusId = null; save(); done(l.length > 1 ? `${l.length}개를 삭제했어요` : `'${(l[0].name || '메모').slice(0, 20)}' 삭제했어요`); }
function setAll(v, m) { if (lockStop()) return; picks(curTrip()).filter(i => !v.cat || isPlace(i)).forEach(i => Object.assign(i, v, { u: tick(i) })); save(); if (m) done(m); }

/* 글을 일정으로: "14:00 도톤보리", "오후 2시 반 점심", "day 2", 구글 지도 긴 주소 */
const guess = s => /호텔|숙소|체크인|료칸|게스트하우스|리조트/.test(s) ? 'stay' : /공항|역$|터미널|버스|기차|이동/.test(s) ? 'move' : /맛집|식당|아침|점심|저녁|카페|라멘|초밥|스시|커피|술집/.test(s) ? 'eat' : /시장|쇼핑|백화점|아울렛|몰$|마트|상점가/.test(s) ? 'shop' : 'see';
function parseLine(s) {
  s = s.replace(/^\s*(?:[-•*·▪]|\d{1,2}[.)](?=\s))\s*/, '').trim(); if (!s) return null;
  if (/^https?:/i.test(s)) { const c = parseCoords(s); return c ? { cat: guess(c.name), name: (c.name || '붙여넣은 위치').slice(0, 100), lat: c.lat, lng: c.lng } : { cat: 'memo', name: '메모', memo: s.slice(0, 1000) }; }
  const m = s.match(/^(오전|오후)?\s*(\d{1,2})(?::(\d{2})|시(?:\s*(\d{1,2})분|\s*(반))?)(?=\D|$)\s*(?:에\s)?[-~:|,]?\s*/); let time = '';
  if (m && +m[2] < 25) { let H = +m[2]; if (m[1] === '오후' && H < 12) H += 12; if (m[1] === '오전' && H === 12) H = 0; const M = +(m[3] || m[4] || (m[5] ? 30 : 0)); if (H < 24 && M < 60) { time = `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; s = s.slice(m[0].length).trim(); } }
  const [name, ...memo] = s.split(/\t+|\s+\/\s+/); return name ? { cat: guess(name), name: name.slice(0, 100), time, memo: memo.join('\n').slice(0, 1000) } : null;
}
function addText(txt, d) {
  if (lockStop()) return 0;
  const t = curTrip(), by = new Map(); let k = 0;
  for (const s of txt.split(/\r?\n/).slice(0, 300)) { const m = s.match(/^\s*(?:day\s*(\d{1,2})|(\d{1,2})\s*일\s*차)(?!\d)\s*[:.\-]?\s*(.*)$/i); let r = s; if (m) { d = Math.min(dayCount(t), Math.max(1, +(m[1] || m[2]))) - 1; r = m[3].replace(/^\(?\d{1,2}[./]\d{1,2}(?:[./]?\s*\(?[일월화수목금토]\)?)?\)?/, ''); } const i = parseLine(r); if (i) { by.set(d, [...(by.get(d) || []), i]); k++; } }
  if (!k) return 0; const ids = []; let n;
  for (const [dd, l] of by) { const at = dayItems(t, dd), news = l.map(x => ({ time: '', memo: '', ...x, id: uid(), day: dd, order: 0, u: Date.now() })); t.items.push(...news); renum([...at, ...news], dd); news.forEach(x => ids.push(x.id)); n = dd; }
  day = n; selIds = new Set(ids); focusId = null; save(); return k;
}
const quickIn = d => { const e = h('input', { class: 'quick', 'data-q': d, placeholder: '+ 장소 이름', 'aria-label': `day ${d + 1}에 바로 추가`, title: '이름을 적고 Enter. 시간도 넣으려면 "14:00 도톤보리"처럼 적으세요. 여러 줄을 붙여넣어도 됩니다.', maxlength: 200, onkeydown: k => { if (k.key === 'Escape') return e.blur(); const v = e.value.trim(); if (k.key !== 'Enter' || k.isComposing || !v) return; const i = parseLine(v); if (!i) return; e.value = ''; insert(d, [i]); $(`[data-q="${d}"]`)?.focus({ preventScroll: true }); } }); return e; };

/* 칸 안에서 바로 고치기 */
function editRow(i) {
  const memo = i.cat === 'memo', slot = timeSlot(i.time), time = slot.input, name = h('input', { value: i.name, maxlength: 100, 'aria-label': '이름' }), m = h('textarea', { rows: Math.min(6, Math.max(2, i.memo.split('\n').length)), maxlength: 1000, 'aria-label': '메모', placeholder: '메모' }), cat = h('select', { 'aria-label': '분류' }, Object.entries(CATS).map(([k, v]) => h('option', { value: k, selected: k === i.cat }, v[0])));
  m.value = i.memo; let over = false;
  const end = (ok, keys) => { if (over) return; over = true; editId = null; const x = curTrip()?.items.find(v => v.id === i.id); if (ok && x && !x.del) { const v = memo ? { memo: m.value.trim() } : { name: name.value.trim() || i.name, time: time.value, cat: cat.value, memo: m.value.trim() }; if (memo && !v.memo) dropItem(curTrip(), i.id); else if (Object.keys(v).some(k => v[k] !== x[k])) Object.assign(x, v, { u: tick(x) }); save(); } else render(); if (keys) document.querySelector(`[data-it="${i.id}"] .card`)?.focus({ preventScroll: true }); };
  const el = h('div', { class: 'edit', 'data-it': i.id, onkeydown: e => { if (e.isComposing) return; if (e.key === 'Escape') { e.stopPropagation(); end(false, true); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); end(true, true); } } },
    !memo && h('div', { class: 'eg' }, slot.el, cat), !memo && name, m, h('small', {}, 'Enter 저장 · Shift+Enter 줄바꿈 · Esc 취소'));
  el.addEventListener('focusout', e => { if (!el.contains(e.relatedTarget)) setTimeout(() => { if (el.isConnected && !el.contains(document.activeElement) && document.hasFocus()) end(true); }); });
  setTimeout(() => { const f = memo ? m : name; if (el.isConnected && !el.contains(document.activeElement)) { f.focus(); f.select(); } }); return el;
}
function startEdit(i) { if (lockStop()) return; if (i.cat === 'flight') return flightSheet(i.day, i); editId = i.id; selIds = new Set([i.id]); render(); }
function newMemo(d) { if (lockStop()) return; const [n] = insert(d, [{ cat: 'memo', name: '메모', memo: '새 메모' }]); startEdit(n); }

/* 날짜 칸 통째로 다루기 */
function swapDays(a, b) { if (lockStop()) return; const t = curTrip(), x = dayItems(t, a), y = dayItems(t, b); if (a === b) return; renum(x, b); renum(y, a); day = b; selIds.clear(); focusId = null; save(); done(`day ${a + 1}과 day ${b + 1} 일정을 서로 바꿨어요`); }
function sortDay(d) { if (lockStop()) return; let last = ''; const l = dayItems(curTrip(), d).map((i, n) => ({ i, n, k: last = i.time || last })); renum(l.sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : a.n - b.n).map(x => x.i), d); save(); done('시간순으로 정렬했어요'); }
function shiftTime(l, min) { if (lockStop()) return; const f = (v, m) => { const x = v.split(':'), n = +x[0] * 60 + +x[1] + m; return n < 0 || n > 1439 ? null : `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; }, on = l.filter(i => i.time && i.cat !== 'flight'); if (!on.length) return toast('시각을 적은 일정이 없어요'); if (on.some(i => !f(i.time, min))) return toast('자정을 넘는 일정이 있어 옮기지 않았어요'); on.forEach(i => Object.assign(i, { time: f(i.time, min), u: tick(i) })); save(); done(`${on.length}개 일정을 ${Math.abs(min)}분 ${min > 0 ? '늦췄어요' : '당겼어요'}`); }
function moreDay() { if (lockStop()) return; const t = curTrip(); if (t.days >= 60) return toast('60일까지 등록할 수 있어요'); Object.assign(t, { days: dayCount(t) + 1, u: tick(t) }); day = t.days - 1; save(); $('.board').scrollLeft = 1e6; toast(`day ${t.days}을 추가했어요`); }
// 하루를 지우면 그 날 일정도 지우고 뒤 날짜를 당긴다. 첫날을 지울 때는 출발일을 하루 늦춰 나머지 날짜를 그대로 둔다.
function dropDay(d) {
  if (lockStop()) return;
  const t = curTrip(), n = dayCount(t); if (n < 2) return toast('하루만 남아서 지울 수 없어요');
  const was = spanOf(t), olds = new Map(t.items.map(i => [i.id, { ...i }]));
  for (const c of ex(t, 'cost')) if (!c.date && c.day >= 0) Object.assign(c, { date: costDate(t, c), u: tick(c) }); // 지출의 실제 날짜는 바뀌지 않는다
  for (const i of live(t)) if (i.day === d) dropItem(t, i.id); else if (i.day > d) Object.assign(i, { day: i.day - 1, u: tick(i) });
  Object.assign(t, { days: n - 1, start: d ? t.start : iso(dt(t.start, 1)), u: tick(t) });
  for (const c of ex(t, 'cost')) if (c.date && c.day !== dayOf(t, c.date)) Object.assign(c, { day: dayOf(t, c.date), u: tick(c) });
  if (day > d || day > n - 2) day = Math.max(0, day - 1); focusId = null; fitKey = ''; selIds.clear(); save();
  toast(`day ${d + 1}을 지웠어요`, ['되돌리기', wide.matches ? undo : () => {
    const T = state.trips.find(x => x.id === t.id); if (!T) return;
    T.items.forEach((x, k) => { const o = olds.get(x.id); if (o && bare(o) !== bare(x)) T.items[k] = { ...o, u: tick(x) }; }); Object.assign(T, was, { u: tick(T) }); persist(); if (curTrip() === T) render(); toast('되돌렸어요');
  }]);
}
const dayDel = d => dayCount(curTrip()) > 1 && h('button', { class: 'ddel', 'aria-label': `day ${d + 1} 삭제`, title: '이 날 지우기', onclick: () => dropDay(d) }, '×');

/* 오른쪽 단추 메뉴 */
function openMenu(e, kids) {
  e.preventDefault(); e.stopPropagation(); closeMenu(); const m = h('div', { id: 'menu', role: 'menu', onclick: () => closeMenu() }, kids); document.body.append(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(e.clientX, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(4, Math.min(e.clientY, innerHeight - r.height - 8)) + 'px';
}
const closeMenu = () => $('#menu')?.remove(), mi = (n, f, k) => h('button', { role: 'menuitem', onclick: f }, n, k && h('kbd', {}, k));
addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) closeMenu(); }, true); addEventListener('hashchange', closeMenu);
function itemMenu(e, i) {
  const t = curTrip(); if (!selIds.has(i.id)) { selIds = new Set([i.id]); focusId = isPlace(i) ? i.id : null; if (day !== i.day) { day = i.day; drawMap(); } sideDays(t); drawPins(); } const l = picks(t), one = l.length === 1;
  openMenu(e, [one && mi('바로 고치기', () => startEdit(i), 'Enter'), one && isPlace(i) && hasLoc(i) && mi('길찾기', () => open(wayTo(t, i), '_blank', 'noopener')), mi('복제', dupItems, 'Ctrl+D'), mi('복사', () => document.execCommand('copy'), 'Ctrl+C'),
    h('div', { class: 'mrow' }, h('span', {}, '날짜'), h('div', { class: 'mg' }, [...Array(dayCount(t)).keys()].map(d => h('button', { disabled: one && d === i.day, onclick: () => moveItems([...selIds], d) }, String(d + 1))))),
    l.some(isPlace) && h('div', { class: 'mrow' }, h('span', {}, '분류'), h('div', { class: 'mg four' }, Object.entries(CATS).map(([k, v]) => h('button', { onclick: () => setAll({ cat: k }, `분류를 ${v[0]}(으)로 바꿨어요`) }, v[0])))),
    h('div', { class: 'mrow' }, h('span', {}, '시간'), h('div', { class: 'mg four' }, [-30, -10, 10, 30].map(m => h('button', { onclick: () => shiftTime(picks(curTrip()), m) }, `${m > 0 ? '+' : '−'}${Math.abs(m)}분`)))), mi(one ? '삭제' : `${l.length}개 삭제`, delItems, 'Delete')].filter(Boolean));
}
const dayMenu = (e, d) => openMenu(e, [mi('시간순으로 정렬', () => sortDay(d)), mi('이 날 일정 모두 선택', () => { selIds = new Set(dayItems(curTrip(), d).map(i => i.id)); focusId = null; sideDays(curTrip()); }), h('div', { class: 'mrow' }, h('span', {}, '전체 시간'), h('div', { class: 'mg four' }, [-30, -10, 10, 30].map(m => h('button', { onclick: () => shiftTime(dayItems(curTrip(), d), m) }, `${m > 0 ? '+' : '−'}${Math.abs(m)}분`)))), h('div', { class: 'mrow' }, h('span', {}, '맞바꾸기'), h('div', { class: 'mg' }, [...Array(dayCount(curTrip())).keys()].map(x => h('button', { disabled: x === d, 'aria-label': `day ${x + 1}과 맞바꾸기`, onclick: () => swapDays(d, x) }, String(x + 1)))))]);

/* 장소 찾기 칸: 결과를 날짜 칸으로 끌어 넣는다. */
let pane = 'info', found = [], findMsg = '', findQ = '', findNo = 0, locFor = null, locRes = [], pinFor = null;
async function lookup(params, cat) {
  const no = ++findNo; found = []; findMsg = '찾는 중…'; sideDays(curTrip()); drawPins();
  try { let r = await search(params); if (no !== findNo) return; if (cat) r = tidy(r, cat); found = r; findMsg = r.length ? '' : '결과가 없어요. 도시 이름을 함께 넣거나 지도를 옮겨 다시 찾아보세요.'; } catch (e) { if (no !== findNo) return; findMsg = findErr(e); }
  if (route[0] !== 'trip') return; sideDays(curTrip());
  if (found.length && !cat && map) map.fit(found, 40, 14); drawPins();
}
function findNear(cat) { if (!map) return toast('지도를 불러온 뒤에 쓸 수 있어요'); findQ = ''; lookup({ cat, near: map.box() }, cat); }
function openFind(cat) { pane = 'find'; sideDays(curTrip()); $('#findIn')?.focus(); if (cat) findNear(cat); }
function addFound(r, d = day, to) { if (lockStop()) return; named(r, () => { const i = toItem(r); insert(d, [i], to); done(`'${i.name.slice(0, 20)}' day ${d + 1}에 넣었어요`); }); }
function findPane() {
  const go2 = () => { const q = findQ.trim(); if (!q) return; const c = parseCoords(q); if (c) { found = [{ name: c.name || '붙여넣은 위치', addr: '', cat: guess(c.name), lat: c.lat, lng: c.lng }]; findMsg = ''; sideDays(curTrip()); return drawPins(); } lookup({ q, ...(map ? { near: map.box() } : {}) }); };
  return h('section', { class: 'find2' }, h('div', { class: 'fbar' }, h('input', { id: 'findIn', type: 'search', placeholder: '장소 이름이나 구글 지도 주소', 'aria-label': '장소 찾기', value: findQ, oninput: e => findQ = e.target.value, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) go2(); } }), h('button', { class: 'btn main', onclick: go2 }, '찾기')),
    h('div', { class: 'fchips' }, h('span', {}, '지도 주변'), Object.keys(NEAR).map(k => h('button', { class: 'btn', onclick: () => findNear(k) }, CATS[k][0]))), h('p', { class: 'more' }, findMsg || (found.length ? `날짜 칸으로 끌어 놓거나 +를 누르면 day ${day + 1}에 들어가요.` : '찾은 장소를 날짜 칸으로 끌어 넣을 수 있어요.')),
    found.map(r => h('div', { class: 'fr', draggable: 'true', ...glow(r), ondragstart: e => { drag = { add: r }; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', r.name); }, ondragend: endDrag }, h('span', { class: 'no', style: catColor(r.cat) }, svg(CATS[r.cat][2])), h('span', { class: 'tx' }, h('b', {}, r.name), h('small', {}, r.addr || CATS[r.cat][0])), h('button', { class: 'plus', 'aria-label': `${r.name} day ${day + 1}에 추가`, onclick: () => addFound(r) }, '+'))));
}
function locPane(i) { if (curTrip()?.lock) return null; // 위치 없이 적은 일정에 위치 붙이기
  const set = p => { const x = curTrip().items.find(v => v.id === i.id); if (!x || x.del) return; delete x.pid; delete x.gt; Object.assign(x, geoOf(p), { u: tick(x) }); locFor = pinFor = null; fitKey = ''; save(); done('위치를 넣었어요'); };
  const look = async () => { locFor = i.id; locRes = null; sideDays(curTrip()); let r = []; try { r = await search({ q: i.name, ...(map ? { near: map.box() } : {}) }); } catch (e) { toast(findErr(e)); } if (locFor === i.id) { locRes = r.slice(0, 6); sideDays(curTrip()); } };
  pinSet = set;
  return h('div', { class: 'loc2' }, h('div', { class: 'acts' }, h('button', { class: 'btn main', onclick: look }, '위치 찾기'), h('button', { class: 'btn', onclick: () => { pinFor = i.id; toast('지도에서 위치를 누르세요'); } }, '지도에서 찍기')),
    locFor === i.id && (locRes ? locRes.length ? locRes.map(r => h('button', { class: 'cand', onclick: () => set(r) }, h('b', {}, r.name), h('small', {}, r.addr))) : h('p', { class: 'more' }, '찾지 못했어요. 이름을 고치거나 지도에서 찍어 주세요.') : h('p', { class: 'more' }, '찾는 중…')));
}
let pinSet = null;
function mapPick(p) { if (!wide.matches || route[0] !== 'trip' || !pinFor || pinFor !== focusId) return; pinSet?.({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }); }

/* 끌기 */
function endDrag() { drag = null; document.querySelector('.dropline')?.remove(); document.querySelectorAll('.drag,.swapto').forEach(e => e.classList.remove('drag', 'swapto')); }
const dropAt = (box, y) => [...box.querySelectorAll('.it')].filter(e => !drag?.ids?.includes(e.dataset.it)).find(e => { const r = e.getBoundingClientRect(); return y < r.top + r.height / 2; });
const dropZone = (d, box) => ({ ondragover: e => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = drag.add ? 'copy' : 'move'; if (drag.day != null) { document.querySelectorAll('.swapto').forEach(x => x.classList.remove('swapto')); if (drag.day !== d) box.parentNode.classList.add('swapto'); return; } const b = dropAt(box, e.clientY), line = document.querySelector('.dropline') || h('div', { class: 'dropline' }); b ? b.before(line) : box.append(line); },
  ondrop: e => { if (!drag) return; e.preventDefault(); const g = drag, to = dropAt(box, e.clientY)?.dataset.it; endDrag(); if (g.day != null) swapDays(g.day, d); else if (g.add) addFound(g.add, d, to); else moveItems(g.ids, d, to); } });

/* 단축키·복사·붙여넣기 */
const typing = e => e.target.closest?.('input,textarea,select,[contenteditable]'), onBoard = () => wide.matches && route[0] === 'trip' && !$('#sheet').open;
addEventListener('keydown', e => {
  if (!onBoard() || typing(e) || e.isComposing) return; const at = e.target.closest('.card')?.closest('.it')?.dataset.it; // Tab으로 옮겨 간 일정이 있으면 그 일정에 적용한다
  if (at && !selIds.has(at) && (/^(Arrow|Delete|Backspace|Enter|F2)/.test(e.key) || ((e.ctrlKey || e.metaKey) && /^Key[CD]$/.test(e.code)))) { selIds = new Set([at]); focusId = null; sideDays(curTrip()); }
  const t = curTrip(), k = e.key, c = e.ctrlKey || e.metaKey, l = picks(t), i = l.at(-1), stop = () => e.preventDefault();
  if (c && e.code === 'KeyZ') { stop(); return e.shiftKey ? redo() : undo(); } if (c && e.code === 'KeyY') { stop(); return redo(); }
  if (c && e.code === 'KeyD') { stop(); return dupItems(); } if (c && e.code === 'KeyA') { stop(); selIds = new Set(dayItems(t, day).map(x => x.id)); focusId = null; return sideDays(t); }
  if (c) return;
  if (k === 'Escape') { if ($('#menu')) return closeMenu(); selIds.clear(); focusId = null; sideDays(t); return drawPins(); }
  if (k === '?') { stop(); return helpSheet(); } if (e.code === 'Slash') { stop(); return openFind(); } if (e.code === 'KeyN') { stop(); return $(`[data-q="${day}"]`)?.focus(); }
  if (!i) return; if (k === 'Delete' || k === 'Backspace') { stop(); return delItems(); }
  if ((k === 'Enter' || k === 'F2') && l.length === 1 && !e.target.closest('#side,#top,.tool,.del,.dist,.d,.two,#toast,#menu')) { stop(); return startEdit(i); }
  if (!/^Arrow/.test(k)) return; stop(); const a = dayItems(t, i.day), n = a.findIndex(x => x.id === i.id), f = a.findIndex(x => x.id === l[0].id);
  if (e.altKey) { const ids = l.map(x => x.id); if (k === 'ArrowUp' && f > 0 && l[0].day === i.day) moveItems(ids, i.day, a[f - 1].id); else if (k === 'ArrowDown' && n < a.length - 1 && l[0].day === i.day) moveItems(ids, i.day, a[n + 2]?.id); else if (k === 'ArrowLeft' && i.day > 0) moveItems(ids, i.day - 1); else if (k === 'ArrowRight' && i.day < dayCount(t) - 1) moveItems(ids, i.day + 1); }
  else { let to; if (k === 'ArrowUp') to = a[n - 1]; else if (k === 'ArrowDown') to = a[n + 1]; else for (let d = i.day + (k === 'ArrowRight' ? 1 : -1); d >= 0 && d < dayCount(t) && !to; d += k === 'ArrowRight' ? 1 : -1) { const b = dayItems(t, d); to = b[Math.min(n, b.length - 1)]; } if (to) pickItem({}, to); }
  document.querySelector(`[data-it="${[...selIds].at(-1)}"] .card`)?.focus(); 
});
const lineOf = i => i.cat === 'memo' ? i.memo : [i.time, i.name, i.cat === 'flight' && flightLine(i)].filter(Boolean).join(' ') + (i.memo ? ' / ' + i.memo.replace(/\n/g, ' ') : '');
addEventListener('copy', e => { if (!onBoard() || typing(e) || String(getSelection())) return; const l = picks(curTrip()); if (!l.length) return; const s = l.map(lineOf).join('\n'); clip = { s, l: l.map(i => ({ ...i })) }; e.clipboardData.setData('text/plain', s); e.preventDefault(); toast(`${l.length}개를 복사했어요. 날짜를 고르고 Ctrl+V로 붙여넣으세요.`); });
addEventListener('paste', e => {
  const s = e.clipboardData?.getData('text/plain')?.replace(/\r/g, '') || '', q = e.target.closest?.('.quick'), ck = e.target.closest?.('#wCheck,#checkIn');
  if (ck && wide.matches && /\n\s*\S/.test(s)) { e.preventDefault(); const T = curTrip(); let o = Math.max(0, ...ex(T, 'check').map(k => k.order)), n = 0; for (const x of s.split('\n').slice(0, 200)) { const v = x.replace(/^\s*(?:[-•*·▪☐☑✓✔]|\[[ xX]?\]|\d{1,2}[.)](?=\s))\s*/, '').trim().slice(0, 100); if (v) { putItem(T, null, { cat: 'check', name: v, done: false, order: ++o }); n++; } } ck.value = ''; if (route[0] === 'trip') save(); else { persist(); swapLive(); } return toast(`준비물 ${n}개를 넣었어요`); }
  if (!onBoard() || !s.trim() || (typing(e) && !(q && /\n\s*\S/.test(s)))) return; e.preventDefault();
  if (clip && s === clip.s && !q) { insert(day, clip.l); return done(`${clip.l.length}개를 day ${day + 1}에 붙여넣었어요`); }
  const n = addText(s, q ? +q.dataset.q : day); if (n) done(`${n}개를 일정에 넣었어요`);
});
const KEYS = [['Enter 또는 더블클릭', '칸 안에서 바로 고치기'], ['N', '고른 날짜에 새로 쓰기'], ['/', '장소 찾기'], ['화살표', '다른 일정 고르기'], ['Alt + 화살표', '일정 옮기기'], ['Ctrl/Shift + 클릭', '여러 개 고르기'], ['Ctrl + A', '그날 일정 모두 고르기'], ['Ctrl + C, V', '복사, 붙여넣기 (메모장·엑셀 글도 가능)'], ['Ctrl + D', '복제'], ['Delete', '삭제'], ['Ctrl + Z, Y', '되돌리기, 다시 하기'], ['오른쪽 클릭', '날짜·분류·시간 바꾸기 메뉴']];
const helpSheet = () => openSheet(h('h2', {}, '편하게 쓰는 방법'), h('table', { class: 'keys' }, KEYS.map(([a, b]) => h('tr', {}, h('th', {}, a), h('td', {}, b)))), h('p', {}, '여러 줄로 적은 일정을 붙여넣을 때 줄 앞에 day 2 또는 2일차라고 적으면 그 날짜 칸에 들어가요.'), h('button', { class: 'cta', onclick: () => $('#sheet').close() }, '닫기'));

/* 가계부 빠른 입력 줄 */
let costKeep = {};
function costQuick(t) {
  const last = ex(t, 'cost').sort((a, b) => b.u - a.u)[0], keep = costKeep, o = (k, v, n) => h('option', { value: k, selected: String(k) === String(v) }, n), f = (p, a = {}) => h('input', { placeholder: p, 'aria-label': p, maxlength: 100, ...a });
  const ty = h('select', { 'aria-label': '분류' }, Object.entries(COST).map(([k, v]) => o(k, keep.type || 'food', v))), nm = f('지출 장소', { id: 'costName', maxlength: 60 }), d = f('지출 날짜', { type: 'date', value: keep.date ?? today() }), amt = f('금액', { type: 'number', min: 0, step: 'any' }), cur = h('select', { 'aria-label': '통화' }, Object.keys(CURS).map(k => o(k, keep.cur || last?.cur || 'KRW', k))), de = f('상세'), mo = f('메모', { maxlength: 1000 });
  const add2 = async () => { if (!(+amt.value > 0)) return toast('금액을 입력하세요'); const c = cur.value, rate = await rateOf(c); if (!rate) return toast('환율을 가져오지 못했어요. [지출 추가]에서 직접 입력해 주세요.'); const T = curTrip(); costKeep = { date: d.value, type: ty.value, cur: c }; putItem(T, null, { cat: 'cost', name: nm.value.trim() || COST[ty.value], amt: +amt.value, cur: c, rate, type: ty.value, day: dayOf(T, d.value), date: d.value, detail: de.value.trim(), memo: mo.value.trim(), done: false }); persist(); swapLive(true); $('#costName')?.focus(); };
  return h('tr', { class: 'costq', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing && e.target.tagName !== 'BUTTON') { e.preventDefault(); add2(); } } }, h('td', {}, h('div', { class: 'eg' }, ty, nm)), h('td', {}, d), h('td', {}, h('div', { class: 'eg' }, amt, cur)), h('td', {}, de), h('td', {}), h('td', {}, h('div', { class: 'eg' }, mo, h('button', { class: 'btn main', onclick: add2 }, '추가'))));
}

/* 일정판과 지도 칸의 경계를 끌어 비율을 바꾼다. 두 번 누르면 처음 크기로 돌아간다. */
{
  const bar = document.getElementById('split'), root = document.documentElement, set = (w, keep) => {
    w = w && Math.round(Math.min(innerWidth * .6, Math.max(260, w))); w ? root.style.setProperty('--side', w + 'px') : root.style.removeProperty('--side'); document.body.classList.toggle('sized', !!w);
    if (keep) try { w ? localStorage.setItem('travel-side', w) : localStorage.removeItem('travel-side'); } catch { /* 저장하지 못해도 지금 화면에는 적용된다 */ }
  }, now = () => $('#mapSide').getBoundingClientRect().width;
  set(+localStorage.getItem('travel-side'));
  bar.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); bar.setPointerCapture(e.pointerId); bar.classList.add('on'); let moved = false;
    bar.onpointermove = v => { moved = true; set(innerWidth - v.clientX); };
    bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = bar.onpointerup = bar.onpointercancel = null; bar.classList.remove('on'); if (moved) set(now(), true); };
  };
  bar.ondblclick = () => set(0, true);
  bar.onkeydown = e => { const k = { ArrowLeft: 20, ArrowRight: -20 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); set(now() + k, true); } };
}
