'use strict';
/* 항공편·체크리스트·가계부 */
// talk은 없앤 일행톡, member는 없앤 정산의 옛 기록이다. 화면에 내지 않지만 지우지 않고, 장소로 잘못 읽지 않게 남겨 둔다.
const EXTRA = new Set(['check', 'cost', 'talk', 'member', 'book', 'wish']);
const CURS = { KRW: '원', JPY: '엔', USD: '미국 달러', EUR: '유로', CNY: '위안', TWD: '대만 달러', HKD: '홍콩 달러', MOP: '마카오 파타카', THB: '밧', VND: '동', SGD: '싱가포르 달러', MYR: '링깃', PHP: '페소', IDR: '루피아', GBP: '파운드', CHF: '스위스 프랑', CZK: '코루나', HUF: '포린트', TRY: '리라', AUD: '호주 달러', NZD: '뉴질랜드 달러', CAD: '캐나다 달러' };
const COST = { food: '식비', move: '교통', stay: '숙소', shop: '쇼핑', see: '관광', air: '항공', etc: '기타' };
const BASIC = ['여권', '항공권·탑승권', '숙소 예약 확인서', '여행자 보험', '현지 돈·해외 결제 카드', '유심·이심', '휴대폰 충전기', '보조배터리', '어댑터', '상비약', '세면도구', '갈아입을 옷'];
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const ex = (t, cat) => t.items.filter(i => !i.del && i.cat === cat);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
function putItem(t, i, v) { const x = i && t.items.find(y => y.id === i.id); if (x) { Object.assign(x, v, { u: tick(x) }); delete x.del; return x; } const n = { id: uid(), day: 0, order: 0, name: '', time: '', memo: '', ...v, u: Date.now() }; t.items.push(n); return n; }
function dropItem(t, id) { const k = t.items.findIndex(x => x.id === id); if (k >= 0) t.items[k] = { id, del: 1, u: tick(t.items[k]) }; }
function extraPills(t) {
  const c = ex(t, 'check'), sum = total(t), n = bookings(t).filter(hasBook).length;
  return [h('button', { class: 'pill', onclick: () => bookSheet(day) }, '+ 항공권·숙소'),
    h('button', { class: 'pill mob', onclick: () => go('check/' + t.id) }, '체크리스트' + (c.length ? ` ${c.filter(i => i.done).length}/${c.length}` : '')), h('button', { class: 'pill mob', onclick: () => go('cost/' + t.id) }, '가계부' + (sum ? ' ' + won(sum) : '')), h('button', { class: 'pill mob', onclick: () => go('book/' + t.id) }, '예약' + (n ? ' ' + n : '')), h('button', { class: 'pill mob', onclick: () => go('wish/' + t.id) }, h('i', { class: 'hrt' }, '♥'), '찜' + (wishes(t).length ? ' ' + wishes(t).length : ''))];
}
/* 항공편 */
/* 가계부 */
async function getRates() { // 환율 제공처는 하루에 한 번 갱신한다. t는 그 환율이 나온 시각이다.
  const j = await (await fetch('https://open.er-api.com/v6/latest/KRW', { cache: 'no-store', signal: AbortSignal.timeout(10000) })).json(); if (j.result !== 'success') throw Error('환율 오류');
  const r = { d: today(), t: (j.time_last_update_unix || 0) * 1000, r: Object.fromEntries(Object.keys(CURS).map(c => [c, j.rates[c]])) }; localStorage.setItem('travel-rates', JSON.stringify(r)); return r;
}
const wonPer = (r, cur) => r?.r[cur] ? +(1 / r.r[cur]).toPrecision(5) : null;
async function rateOf(cur) {
  if (cur === 'KRW') return 1;
  let r = read('travel-rates', null); if (!r || r.d !== today()) try { r = await getRates(); } catch { /* 저장된 환율을 쓴다 */ }
  return wonPer(r, cur);
}
function costSheet(i) {
  const t = curTrip(), last = ex(t, 'cost').sort((a, b) => b.u - a.u)[0]; let type = i?.type || 'food', touched = !!i;
  const name = h('input', { value: i?.name || '', maxlength: 60, placeholder: '예: 점심 라멘' }), amt = h('input', { value: i?.amt ?? '', type: 'number', inputmode: 'decimal', min: 0, step: 'any' }), cur = h('select', {}, Object.entries(CURS).map(([k, v]) => h('option', { value: k, selected: k === (i?.cur || last?.cur || 'KRW') }, `${k} ${v}`)));
  const rate = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: i?.rate ?? '', oninput: () => { touched = true; sum(); } }), rl = h('label', {}, h('span', {}), rate), note = h('p', { class: 'rnote', role: 'status' }), total = h('p', {});
  const fresh = h('button', { type: 'button', class: 'pill sm blue', onclick: async () => {
    const c = cur.value; fresh.disabled = true; note.textContent = '최신 환율을 받아오는 중…';
    try { const r = await getRates(), v = wonPer(r, c); if (!v) throw 0; if (c === cur.value) { const old = +rate.value; rate.value = v; touched = true; sum(); const x = new Date(r.t || Date.now()); note.textContent = `최신 환율 1 ${c} = ${v.toLocaleString('ko-KR', { maximumFractionDigits: 6 })}원 (${x.getMonth() + 1}월 ${x.getDate()}일 기준)${old && old !== v ? `. 이전 ${old.toLocaleString('ko-KR', { maximumFractionDigits: 6 })}원` : ''}`; } }
    catch { if (c === cur.value) note.textContent = '환율을 받아오지 못했어요. 적힌 환율은 그대로 뒀어요.'; }
    fresh.disabled = false;
  } }, '최신 환율 적용'), rx = h('div', { class: 'rx' }, rl, fresh, note);
  const sum = () => { rx.hidden = cur.value === 'KRW'; rl.firstChild.textContent = `적용 환율 (1 ${cur.value} = 몇 원)`; const v = amt.value * (cur.value === 'KRW' ? 1 : rate.value); total.textContent = cur.value !== 'KRW' && v ? `약 ${won(v)}` : ''; };
  const fill = async () => { sum(); if (touched) return; const c = cur.value, r = await rateOf(c); if (c === cur.value && !touched) { rate.value = r ?? ''; sum(); if (!r) toast('환율을 가져오지 못했어요. 직접 입력해 주세요.'); } };
  cur.onchange = () => { touched = false; rate.value = ''; note.textContent = ''; fill(); }; amt.oninput = sum;
  const date = h('input', { type: 'date', value: i ? costDate(t, i) : today() }), detail = h('input', { value: i?.detail || '', maxlength: 100, placeholder: '예: 결제한 곳, 산 것' }), memo = h('textarea', { rows: 2, maxlength: 1000, placeholder: '남겨 둘 내용' }); memo.value = i?.memo || '';
  const types = h('div', { class: 'cats' });
  const draw = () => { types.replaceChildren(...Object.entries(COST).map(([k, v]) => h('button', { type: 'button', style: '--c:var(--blue)', 'aria-pressed': String(k === type), onclick: () => { type = k; draw(); } }, v))); };
  draw(); fill();
  openSheet(h('h2', {}, i ? '지출 수정' : '지출 추가'), h('label', {}, '지출 장소', name), h('div', { class: 'g2' }, h('label', {}, '금액', amt), h('label', {}, '통화', cur)), rx, total, types, h('div', { class: 'g2' }, h('label', {}, '지출 날짜', date), h('label', {}, '상세', detail)), h('label', {}, '메모', memo),
    h('div', { class: i ? 'g2' : '' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const v = { cat: 'cost', name: name.value.trim() || COST[type], amt: +amt.value, cur: cur.value, rate: cur.value === 'KRW' ? 1 : +rate.value, type, day: dayOf(t, date.value), date: date.value, detail: detail.value.trim(), memo: memo.value.trim() };
      if (!(v.amt > 0)) return toast('금액을 입력하세요'); if (!(v.rate > 0)) return toast('환율을 입력하세요');
      putItem(curTrip(), i, v); sheet.close(); save(); } }, '저장')));
}
const EXTRA_SCREENS = {
  check(t) { // .live 안쪽만 다시 그려 쓰던 글을 지킨다.
    const input = h('input', { id: 'checkIn', maxlength: 100, placeholder: '준비물, 할 일 추가', 'aria-label': '체크리스트 항목', enterkeyhint: 'done' });
    const submit = () => { const v = input.value.trim(); if (v) { putChecks([v]); input.value = ''; } input.focus(); };
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) submit(); };
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '체크리스트'))), h('div', { class: 'scroll' }, h('section', { class: 'prep pcheck', 'aria-label': '체크리스트' },
      wide.matches && h('div', { class: 'ph' }, h('h2', {}, '체크리스트')), h('div', { class: 'say' }, input, h('button', { class: 'cta', onclick: submit }, '추가')), checkLive(t)))]];
  },
  cost(t) {
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '가계부'))), h('div', { class: 'scroll' }, h('section', { class: 'prep', 'aria-label': '가계부' },
      h('div', { class: 'ph' }, h('h2', {}, svg('M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9.500v5m12-5v5'), '지출내역'), h('button', { class: 'pill sm mob', onclick: calcSheet }, '환율 계산'), h('button', { class: 'pill sm blue', onclick: () => costSheet() }, '지출 추가')), costLive(t)))]];
  }
};
function putChecks(names) { const T = curTrip(); let o = Math.max(0, ...ex(T, 'check').map(i => i.order)); names.forEach(n => putItem(T, null, { cat: 'check', name: n, done: false, order: ++o })); persist(); swapLive(); }
function checkLive(t) {
  const list = ex(t, 'check').sort((a, b) => a.done - b.done || a.order - b.order), done = list.filter(i => i.done).length;
  return h('div', { class: 'live' }, h('p', { class: 'cnt' }, list.length ? `${list.length}개 중 ${done}개 완료` : '챙길 것과 할 일을 적어 두세요.'),
    !list.length && h('button', { class: 'pill blue', onclick: () => putChecks(BASIC) }, '기본 준비물 넣기'), !list.length && !wide.matches && cpFrom(t, true).length > 0 && h('button', { class: 'cta soft cpbtn', onclick: () => go(`copy/${t.id}/check`) }, '지난 여행에서 가져오기'),
    list.map(i => h('div', { class: 'ck' + (i.done ? ' done' : '') }, h('label', {}, h('input', { type: 'checkbox', checked: i.done, onchange: e => { putItem(curTrip(), i, { done: e.target.checked }); persist(); swapLive(); } }), h('span', {}, i.name)), h('button', { class: 'ico', 'aria-label': `${i.name} 삭제`, onclick: () => { const T = curTrip(), old = T.items.find(x => x.id === i.id); dropItem(T, i.id); persist(); swapLive(); if (old && !old.del) undoable(T, [old], `'${i.name.slice(0, 20)}' 삭제했어요`); } }, '×'))));
}
/* 지출내역: 전체지출 · 날짜별 · 분류별 */
const VIEWS = { all: ['전체지출', 'M3 5h18v14H3zM3 10h18M3 14.500h18M9 5v14'], date: ['날짜별', 'M4 6h16v14H4zM4 11h16M8 3v5m8-5v5'], type: ['분류별', 'M4 4h7v7H4zM17.500 4l3.500 7h-7zM7.500 21a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM14 14h7v7h-7z'] };
const COLS = [['지출 장소', 'M3 18l4-12 4 12M4.500 14h5M20 18v-7m0 3.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'], ['지출 날짜', VIEWS.date[1]], ['금액', 'M9 4 7 20M17 4l-2 16M4 9h16M4 15h16'], ['상세', 'M4 6h16M4 12h16M4 18h10'], ['완료', 'M5 4h14v16H5zM8 12l3 3 5-6'], ['메모', 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3']];
let costView = 'all', costSort = 'new', costFind = null;
const costDate = (t, i) => i.date || (i.day >= 0 ? iso(dt(t.start, i.day)) : '');
const dayOf = (t, d) => { const n = d ? Math.round((Date.parse(d) - Date.parse(t.start)) / 864e5) : -1; return n >= 0 && n < dayCount(t) ? n : -1; };
const longDate = d => d ? `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일` : '날짜 없음';
function costDone(i, on) { putItem(curTrip(), i, { done: on }); persist(); swapLive(); }
function costAll(on) { // 전체 체크와 전체 해제. 바뀐 것만 고치고 되돌릴 수 있게 한다
  const ids = ex(curTrip(), 'cost').filter(i => i.done !== on).map(i => i.id), set = v => { const T = curTrip(); if (T) ex(T, 'cost').filter(i => ids.includes(i.id)).forEach(i => putItem(T, i, { done: v })); persist(); if (route[0] === 'cost') swapLive(); };
  set(on); toast(on ? '모두 체크했어요' : '모두 해제했어요', ['되돌리기', () => set(!on)]);
}
function costHide() { // 찾는 글자가 없는 줄을 가린다. 다시 그리지 않아 한글 입력이 끊기지 않는다.
  const q = (costFind || '').trim().toLowerCase(); document.querySelectorAll('.live [data-find]').forEach(e => e.hidden = !!q && !e.dataset.find.includes(q));
  document.querySelectorAll('.live [data-g]').forEach(e => e.hidden = !!q && ![...document.querySelectorAll(`.live [data-in="${e.dataset.g}"]`)].some(x => !x.hidden));
}
function costLive(t) {
  const all = ex(t, 'cost'), sum = costSum, on = all.filter(i => i.done).length, dir = { new: [1, -1], old: [1, 1], big: [2, -1] }[costSort], key = i => dir[0] === 1 ? costDate(t, i) : i.amt * i.rate;
  const list = [...all].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * dir[1] || (a.id < b.id ? -1 : 1));
  const redraw = () => swapLive(), pick = k => { costView = k; redraw(); };
  const groups = costView === 'date' ? [...new Set(list.map(i => costDate(t, i)))].sort((a, b) => (a < b ? -1 : 1) * (costSort === 'old' ? 1 : -1)).map(d => { const n = dayOf(t, d); return [longDate(d) + (n >= 0 ? ` · day ${n + 1}` : ''), list.filter(i => costDate(t, i) === d)]; })
    : costView === 'type' ? Object.keys(COST).map(k => [COST[k], list.filter(i => i.type === k)]).filter(g => g[1].length).sort((a, b) => sum(b[1]) - sum(a[1])) : [['', list]];
  const find = i => [i.name, i.detail, i.memo, COST[i.type], longDate(costDate(t, i))].join(' ').toLowerCase(), other = i => i.cur !== 'KRW' && h('small', {}, `${i.amt.toLocaleString('ko-KR')} ${i.cur} × ${i.rate.toLocaleString('ko-KR', { maximumFractionDigits: 6 })}`);
  const check = i => h('input', { type: 'checkbox', checked: i.done, 'aria-label': `${i.name} 완료`, onclick: e => e.stopPropagation(), onchange: e => costDone(i, e.target.checked) });
  const row = (i, g) => wide.matches
    ? h('tr', { 'data-find': find(i), 'data-in': g, onclick: () => costSheet(i) }, h('td', {}, h('button', { class: 'cn' }, i.name)), h('td', {}, costDate(t, i) ? longDate(costDate(t, i)) : ''), h('td', { class: 'num' }, h('b', {}, won(i.amt * i.rate)), other(i)), h('td', {}, i.detail), h('td', { class: 'ok', onclick: e => e.stopPropagation() }, check(i)), h('td', { class: 'cm' }, links(i.memo, true)))
    : h('div', { class: 'cr', 'data-find': find(i), 'data-in': g }, h('label', { class: 'okm' }, check(i)), h('button', { class: 'row wide', onclick: () => costSheet(i) }, h('span', { class: 't' }, h('b', {}, i.name), h('small', {}, [costDate(t, i) && longDate(costDate(t, i)), i.detail].filter(Boolean).join(' · ') || COST[i.type]), i.memo && h('small', { class: 'cm' }, links(i.memo, true))), h('span', { class: 'amt' }, h('b', {}, won(i.amt * i.rate)), other(i))));
  const head = (name, l, g) => name && (wide.matches ? h('tr', { class: 'cg', 'data-g': g }, h('td', { colspan: 2 }, name, h('span', {}, `${l.length}건`)), h('td', { class: 'num' }, won(sum(l))), h('td', { colspan: 3 })) : h('div', { class: 'cg', 'data-g': g }, h('span', {}, name), h('b', {}, won(sum(l)))));
  const rows = groups.map(([name, l], g) => [head(name, l, g), l.map(i => row(i, g))]), search = costFind != null && h('input', { class: 'cfind', type: 'search', value: costFind, placeholder: '장소, 상세, 메모', 'aria-label': '지출 찾기', oninput: e => { costFind = e.target.value; costHide(); } });
  setTimeout(costHide);
  return h('div', { class: 'live' }, !wide.matches && budBox(t, sum(all)), h('div', { class: 'cv' }, h('div', { class: 'cvs', role: 'group', 'aria-label': '보기' }, Object.entries(VIEWS).map(([k, [n, d]]) => h('button', { 'aria-pressed': String(k === costView), onclick: () => pick(k) }, svg(d), n))),
      h('div', { class: 'cvt' }, costView === 'all' && all.length > 0 && costFind == null && h('div', { class: 'call' }, h('button', { disabled: on === all.length, onclick: () => costAll(true) }, '전체 체크'), h('button', { disabled: !on, onclick: () => costAll(false) }, '전체 해제')), search, h('button', { class: 'ico', 'aria-label': '지출 찾기', title: '찾기', 'aria-pressed': String(costFind != null), onclick: () => { costFind = costFind == null ? '' : null; redraw(); $('.cfind')?.focus(); } }, svg(ICON.search)),
        h('button', { class: 'csort', title: '정렬 바꾸기', onclick: () => { costSort = { new: 'old', old: 'big', big: 'new' }[costSort]; redraw(); } }, svg('M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4'), { new: '최근 날짜순', old: '오래된 순', big: '큰 금액순' }[costSort]))),
    wide.matches ? h('div', { class: 'ctw' }, h('table', { class: 'tbl cost' }, h('thead', {}, h('tr', {}, COLS.map(([n, d]) => h('th', {}, h('span', {}, svg(d), n))))), h('tbody', {}, costView === 'all' && costQuick(t), rows))) : rows,
    !list.length && h('div', { class: 'none' }, '지출을 넣으면 합계가 나와요.'),
    h('div', { class: 'ctot' }, h('span', {}, '총 지출', all.length > 0 && h('small', {}, `체크 ${on}/${all.length}건`)), h('b', { class: 'sum' }, won(sum(all)))),
    h('p', { class: 'src' }, h('a', { href: 'https://www.exchangerate-api.com', target: '_blank', rel: 'noopener' }, 'Rates By Exchange Rate API')));
}
// 글을 쓰는 중에도 입력칸은 그대로 두고 목록만 바꾼다. 빠른 지출 입력 줄에 적던 값도 옮겨 준다(fresh면 비운다).
const quickCost = () => [...document.querySelectorAll('.costq input,.costq select')];
function swapLive(fresh) {
  const t = curTrip(); drawTop(t);
  const cur = $('.live'); if (!cur || !EXTRA_SCREENS[route[0]]) return render();
  const old = fresh === true ? [] : quickCost(), at = old.indexOf(document.activeElement), s = $('.scroll'), y = s.scrollTop;
  cur.replaceWith((route[0] === 'cost' ? costLive : checkLive)(t));
  quickCost().forEach((e, k) => { if (old[k]) { e.value = old[k].value; if (k === at) e.focus({ preventScroll: true }); } }); s.scrollTop = y;
}
let later = false;
function remoteRender(t) {
  rebase();
  if (!['home', 'been'].includes(route[0]) && route[1] !== t.id) return;
  if (busyEdit() || drag) { later = true; return; }
  if ($('#sheet').open) { later = true; if (EXTRA_SCREENS[route[0]]) swapLive(); return; }
  if (EXTRA_SCREENS[route[0]]) swapLive(); else if (['trip', 'edit', 'map', 'set', 'book', 'copy', 'paper', 'wish', 'home', 'been'].includes(route[0])) render(); else drawMap();
}
