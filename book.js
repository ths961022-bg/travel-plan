'use strict';
/* 예약 보관함(휴대폰). 일정에 있는 항공권·숙소·장소의 예약은 그 기록의 code, url에 적고, 일정에 없는 예약만 cat: 'book'으로 따로 둔다.
   보기 링크의 사본에는 넣지 않는다(account.js의 VIEW_KEYS). */
const BK = { air: '항공권', stay: '숙소', tick: '입장권', etc: '기타' };
const bkKind = i => i.cat === 'flight' ? 'air' : i.cat === 'stay' ? 'stay' : i.cat === 'book' ? i.kind : 'tick';
const hasBook = i => !!(i.code || i.url);
const bookings = t => [...live(t).filter(i => ['flight', 'stay'].includes(i.cat) || hasBook(i) || flOf(i.id).length).sort((a, b) => a.day - b.day || a.order - b.order), ...ex(t, 'book').sort((a, b) => a.order - b.order)];
let bkForm = null; // 열어 둔 입력칸 { id, kind, name, code, url, file }. 화면을 다시 그려도 쓰던 글이 남는다
async function bkCopy(code) { try { await navigator.clipboard.writeText(code); toast('예약번호를 복사했어요'); } catch { toast('자동 복사가 막혔어요. 예약 보관함에서 번호를 길게 눌러 복사해 주세요.'); } }
// 일정 카드는 전체가 버튼이라 span을 쓴다
const bkChip = i => i.code ? h('span', { class: 'bcode', title: '누르면 복사', onclick: e => { e.stopPropagation(); bkCopy(i.code); } }, `예약번호 ${i.code}`) : i.url && h('span', { class: 'bcode', title: '새 창으로 열기', onclick: e => openUrl(e, i.url) }, '바우처 열기');
function bkOpen(i) { bkForm = i ? { id: i.id, kind: bkKind(i), name: i.name, code: i.code || '', url: i.url || '' } : { id: '', kind: 'tick', name: '', code: '', url: '' }; render(); $('.vform')?.scrollIntoView({ block: 'nearest' }); }
async function bkSave() {
  const f = bkForm, T = curTrip(), old = f.id && T.items.find(x => x.id === f.id), code = f.code.trim(); let url = f.url.trim();
  if (f.id && (!old || old.del)) { bkForm = null; render(); return toast('이미 삭제된 일정이에요'); }
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  if (url) try { const u = new URL(url); if (!u.hostname.includes('.') || /\s/.test(url)) throw 0; } catch { return toast('바우처 링크를 확인해 주세요'); }
  const own = !old || old.cat === 'book'; if (own && !f.name.trim()) return toast('이름을 입력하세요'); if (!code && !url && !f.file && !(old && (old.cat === 'book' || flOf(old.id).length))) return toast('예약번호, 바우처 링크, 파일 중 하나를 넣어 주세요');
  const kept = putItem(T, old || null, { ...(own ? { cat: 'book', kind: f.kind, name: f.name.trim(), order: old ? old.order : Math.max(-1, ...ex(T, 'book').map(i => i.order)) + 1 } : {}), code, url });
  bkForm = null; save(); if (f.file) { if (!await flAdd(T, kept.id, f.file)) return; if (route[0] === 'book' && !bkForm) render(); } toast('예약을 저장했어요');
}
function bkDrop(i) { // 일정에 있는 예약은 일정은 두고 예약번호만 지운다
  const T = curTrip(), old = T.items.find(x => x.id === i.id); bkForm = null; if (!old || old.del) return render();
  if (old.cat === 'book') { const keep = { ...old }; dropItem(T, i.id); save(); return undoable(T, [keep], `'${keep.name.slice(0, 20)}' 예약을 삭제했어요`); }
  const was = { code: old.code || '', url: old.url || '' }; putItem(T, old, { code: '', url: '' }); save();
  toast('예약번호를 지웠어요. 일정은 그대로예요', ['되돌리기', () => { const t = state.trips.find(x => x.id === T.id), x = t?.items.find(y => y.id === i.id); if (!x || x.del) return toast('일정이 삭제되어 되돌리지 못했어요'); putItem(t, x, was); save(); toast('되돌렸어요'); }]);
}
function bkFormEl(t) {
  const f = bkForm, i = f.id && t.items.find(x => x.id === f.id), own = !i || i.cat === 'book';
  const inp = (k, label, p) => h('label', {}, label, h('input', { value: f[k], autocomplete: 'off', ...p, oninput: e => { f[k] = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) bkSave(); } }));
  const free = i ? [] : live(t).filter(x => (x.cat === 'flight' || isPlace(x)) && !hasBook(x)).sort((a, b) => a.day - b.day || a.order - b.order);
  return h('div', { class: 'vform' }, free.length > 0 && h('label', {}, '일정에서 고르기', h('select', { onchange: e => { const x = t.items.find(y => y.id === e.target.value); if (x) bkForm = { ...f, id: x.id, kind: bkKind(x), name: x.name, top: true }; render(); } }, h('option', { value: '' }, '일정에 없는 예약'), free.map(x => h('option', { value: x.id }, `day ${x.day + 1} · ${x.name}`)))),
    own ? [h('div', { class: 'vseg', role: 'group', 'aria-label': '예약 종류' }, Object.entries(BK).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === f.kind), onclick: () => { f.kind = k; render(); } }, n))), inp('name', '이름', { maxlength: 100, placeholder: '예: 유니버설 입장권' })] : h('b', { class: 'vname1' }, i.name),
    inp('code', '예약번호', { maxlength: 40, autocapitalize: 'characters', spellcheck: false }), inp('url', '바우처 링크 (선택)', { maxlength: 1000, inputmode: 'url', autocapitalize: 'none', placeholder: 'https://' }),
    f.file ? h('div', { class: 'vf' }, svg(FL_ICON), h('span', { class: 'o' }, h('b', {}, f.file.name), h('small', {}, '저장하면 이 휴대폰에만 붙어요')), h('button', { class: 'x', 'aria-label': '고른 파일 빼기', onclick: () => { f.file = null; render(); } }, '×')) : h('button', { class: 'vlink vfb', onclick: () => flPick(x => { if (bkForm !== f) return; f.file = x; render(); }) }, '+ 파일 붙이기 (선택)'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => { bkForm = null; render(); } }, '취소'), h('button', { class: 'cta', onclick: bkSave }, '저장')), i && (own || hasBook(i)) && h('button', { class: 'opt red mid', onclick: () => bkDrop(i) }, own ? '예약 삭제' : '예약번호 지우기'));
}
function bkCard(t, i) {
  if (bkForm?.id === i.id && !bkForm.top) return bkFormEl(t);
  const x = dt(t.start, i.day), when = i.cat === 'book' ? '' : [`day ${i.day + 1} ${md(x)}/${wd(x)}`, i.cat === 'flight' ? flightLine(i) : i.time].filter(Boolean).join(' · ');
  return h('div', { class: 'vcard', 'data-bk': i.id }, h('div', { class: 'vtop' }, h('div', {}, h('b', {}, i.name), when && h('small', {}, when)), (hasBook(i) || i.cat === 'book') && h('button', { class: 'ico', 'aria-label': `${i.name} 예약 고치기`, onclick: () => bkOpen(i) }, svg(ICON.pen))),
    i.code && h('div', { class: 'vno' }, h('div', {}, h('small', {}, '예약번호'), h('strong', {}, i.code)), h('button', { 'aria-label': `${i.name} 예약번호 복사`, onclick: () => bkCopy(i.code) }, '복사')),
    i.url && h('a', { class: 'vlink', href: i.url, target: '_blank', rel: 'noopener noreferrer' }, '바우처 열기'), flRows(i), h('div', { class: 'vls' }, !hasBook(i) && h('button', { class: 'vlink', onclick: () => bkOpen(i) }, '+ 예약번호 넣기'), flBtn(t, i)));
}
function bkScreen(t) {
  const all = bookings(t);
  return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '예약 보관함')), h('button', { class: 'vadd', onclick: () => bkOpen(null) }, '+ 추가')), h('div', { class: 'scroll' }, h('div', { class: 'wrap vault' }, bkForm && (!bkForm.id || bkForm.top) && bkFormEl(t),
    Object.entries(BK).map(([k, n]) => { const l = all.filter(i => bkKind(i) === k); return l.length > 0 && h('section', { 'aria-label': n }, h('h3', {}, n, h('span', {}, String(l.length))), l.map(i => bkCard(t, i))); }),
    !all.length && !bkForm && h('div', { class: 'none' }, '항공권, 숙소, 입장권의 예약번호를 모아 두는 곳이에요. 일정에 항공권이나 숙소를 넣으면 여기에도 나와요.')))]];
}
