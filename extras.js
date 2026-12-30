'use strict';
/* 항공편·체크리스트·가계부·일행톡 */
const EXTRA = new Set(['check', 'cost', 'talk', 'member']);
const CURS = { KRW: '원', JPY: '엔', USD: '미국 달러', EUR: '유로', CNY: '위안', TWD: '대만 달러', HKD: '홍콩 달러', MOP: '마카오 파타카', THB: '밧', VND: '동', SGD: '싱가포르 달러', MYR: '링깃', PHP: '페소', IDR: '루피아', GBP: '파운드', CHF: '스위스 프랑', CZK: '코루나', HUF: '포린트', TRY: '리라', AUD: '호주 달러', NZD: '뉴질랜드 달러', CAD: '캐나다 달러' };
const COST = { food: '식비', move: '교통', stay: '숙소', shop: '쇼핑', see: '관광', air: '항공', etc: '기타' };
const BASIC = ['여권', '항공권·탑승권', '숙소 예약 확인서', '여행자 보험', '현지 돈·해외 결제 카드', '유심·이심', '휴대폰 충전기', '보조배터리', '어댑터', '상비약', '세면도구', '갈아입을 옷'];
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const ex = (t, cat) => t.items.filter(i => !i.del && i.cat === cat);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
let me = read('travel-me', null);
function putItem(t, i, v) { const x = i && t.items.find(y => y.id === i.id); if (x) { Object.assign(x, v, { u: tick(x) }); delete x.del; return x; } const n = { id: uid(), day: 0, order: 0, name: '', time: '', memo: '', ...v, u: Date.now() }; t.items.push(n); return n; }
function dropItem(t, id) { const k = t.items.findIndex(x => x.id === id); if (k >= 0) t.items[k] = { id, del: 1, u: tick(t.items[k]) }; }
// 이름은 일행톡과 가계부에 쓰인다.
function withMe(next) {
  const join = () => { const t = curTrip(), id = 'm' + me.id, m = t.items.find(i => i.id === id); if (!m || m.del || m.name !== me.name) { if (m) { t.items[t.items.indexOf(m)] = { id, cat: 'member', name: me.name, day: 0, order: 0, time: '', memo: '', u: tick(m) }; } else t.items.push({ id, cat: 'member', name: me.name, day: 0, order: 0, time: '', memo: '', u: Date.now() }); persist(); } next(); };
  if (me) return join();
  const n = h('input', { maxlength: 20, id: 'myName', placeholder: '예: 민지' });
  openSheet(h('h2', {}, '내 이름'), h('p', {}, '일행톡과 가계부에서 일행에게 보이는 이름이에요.'), h('label', {}, '이름', n), h('button', { class: 'cta', onclick: () => { const v = n.value.trim(); if (!v) return toast('이름을 입력하세요'); me = { id: uid(), name: v }; localStorage.setItem('travel-me', JSON.stringify(me)); sheet.close(); join(); } }, '확인'));
}
const unread = t => { const r = read('travel-read', {})[t.id] || 0; return ex(t, 'talk').filter(i => i.at > r && i.by !== me?.id).length; };
function extraPills(t) {
  const c = ex(t, 'check'), n = unread(t), sum = ex(t, 'cost').reduce((a, i) => a + i.amt * i.rate, 0);
  return [h('button', { class: 'pill', onclick: () => flightSheet(day) }, '+ 항공편'), h('button', { class: 'pill', onclick: () => go(`add/${t.id}/${day}/stay`) }, '+ 숙소'),
    h('button', { class: 'pill', onclick: () => go('check/' + t.id) }, '체크리스트' + (c.length ? ` ${c.filter(i => i.done).length}/${c.length}` : '')),
    h('button', { class: 'pill', onclick: () => go('cost/' + t.id) }, '가계부' + (sum ? ' ' + won(sum) : '')),
    h('button', { class: 'pill', onclick: () => go('talk/' + t.id) }, '일행톡', n > 0 && h('span', { class: 'badge', 'aria-label': `새 메시지 ${n}개` }, String(n)))];
}
/* 항공편 */
const flightLine = i => [[i.from, i.time].filter(Boolean).join(' '), [i.to, i.end].filter(Boolean).join(' ')].filter(Boolean).join(' → ');
function flightSheet(d, i) {
  const t = curTrip(), inp = (v, p = {}) => h('input', { value: v || '', maxlength: 30, ...p });
  const name = inp(i?.name, { placeholder: '예: 대한항공 KE723', maxlength: 60 }), from = inp(i?.from, { placeholder: '인천' }), to = inp(i?.to, { placeholder: '간사이' }), time = inp(i?.time, { type: 'time' }), end = inp(i?.end, { type: 'time' }), memo = h('textarea', { rows: 2, maxlength: 1000, placeholder: '예약번호, 터미널, 좌석 등' }); memo.value = i?.memo || '';
  const sel = h('select', {}, [...Array(dayCount(t)).keys()].map(k => { const x = dt(t.start, k); return h('option', { value: k, selected: k === (i?.day ?? d) }, `day ${k + 1} · ${md(x)}/${wd(x)}`); }));
  openSheet(h('h2', {}, i ? '항공편 수정' : '항공편 추가'), h('label', {}, '항공사·편명', name), h('div', { class: 'g2' }, h('label', {}, '출발지', from), h('label', {}, '도착지', to)), h('label', {}, '출발 날짜', sel), h('div', { class: 'g2' }, h('label', {}, '출발 시각', time), h('label', {}, '도착 시각', end)), h('label', {}, '메모', memo),
    h('div', { class: i ? 'g2' : '' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const T = curTrip(), v = { cat: 'flight', name: name.value.trim(), from: from.value.trim(), to: to.value.trim(), time: time.value, end: end.value, memo: memo.value.trim(), day: +sel.value };
      if (!v.name) return toast('편명을 입력하세요');
      if (!i || i.day !== v.day) { const o = dayItems(T, v.day), n = v.time ? o.find(x => x.time && x.time > v.time) : null; v.order = n ? n.order - .5 : v.time && o.length && !o.some(x => x.time) ? o[0].order - 1 : nextOrder(T, v.day); }
      putItem(T, i, v); sheet.close(); save(); } }, '저장')));
}
/* 가계부 */
async function rateOf(cur) {
  if (cur === 'KRW') return 1;
  let r = read('travel-rates', null);
  if (!r || r.d !== today()) try { const j = await (await fetch('https://open.er-api.com/v6/latest/KRW', { signal: AbortSignal.timeout(10000) })).json(); if (j.result === 'success') { r = { d: today(), r: Object.fromEntries(Object.keys(CURS).map(c => [c, j.rates[c]])) }; localStorage.setItem('travel-rates', JSON.stringify(r)); } } catch { /* 저장된 환율을 쓴다 */ }
  return r?.r[cur] ? +(1 / r.r[cur]).toPrecision(5) : null;
}
function settle(t) {
  const ms = ex(t, 'member'), ids = new Set(ms.map(m => m.id)), paid = {}, owe = {}; let skip = 0;
  for (const c of ex(t, 'cost')) { const who = c.who.filter(x => ids.has(x)), v = c.amt * c.rate; if (!ids.has(c.payer) || !who.length) { skip++; continue; } paid[c.payer] = (paid[c.payer] || 0) + v; for (const w of who) owe[w] = (owe[w] || 0) + v / who.length; }
  const bal = ms.map(m => ({ m, v: (paid[m.id] || 0) - (owe[m.id] || 0) })), get = bal.filter(b => b.v > .5).sort((a, b) => b.v - a.v).map(b => ({ ...b })), give = bal.filter(b => b.v < -.5).sort((a, b) => a.v - b.v).map(b => ({ ...b })), out = [];
  while (get.length && give.length) { const v = Math.min(get[0].v, -give[0].v); if (Math.round(v)) out.push({ from: give[0].m.name, to: get[0].m.name, v }); get[0].v -= v; give[0].v += v; if (get[0].v < .5) get.shift(); if (give[0].v > -.5) give.shift(); }
  return { ms, paid, owe, out, skip };
}
function costSheet(i) {
  const t = curTrip(), ms = ex(t, 'member'), last = ex(t, 'cost').sort((a, b) => b.u - a.u)[0]; let type = i?.type || 'food', who = new Set(i ? i.who : ms.map(m => m.id)), touched = !!i;
  const name = h('input', { value: i?.name || '', maxlength: 60, placeholder: '예: 점심 라멘' }), amt = h('input', { value: i?.amt ?? '', type: 'number', inputmode: 'decimal', min: 0, step: 'any' }), cur = h('select', {}, Object.entries(CURS).map(([k, v]) => h('option', { value: k, selected: k === (i?.cur || last?.cur || 'KRW') }, `${k} ${v}`)));
  const rate = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: i?.rate ?? '', oninput: () => { touched = true; sum(); } }), rl = h('label', {}, h('span', {}), rate), total = h('p', {});
  const sum = () => { rl.hidden = cur.value === 'KRW'; rl.firstChild.textContent = `환율 (1 ${cur.value} = 몇 원)`; const v = amt.value * (cur.value === 'KRW' ? 1 : rate.value); total.textContent = cur.value !== 'KRW' && v ? `약 ${won(v)}` : ''; };
  const fill = async () => { sum(); if (touched) return; const c = cur.value, r = await rateOf(c); if (c === cur.value && !touched) { rate.value = r ?? ''; sum(); if (!r) toast('환율을 가져오지 못했어요. 직접 입력해 주세요.'); } };
  cur.onchange = () => { touched = false; rate.value = ''; fill(); }; amt.oninput = sum;
  const days = h('select', {}, [-1, ...Array(dayCount(t)).keys()].map(d => h('option', { value: d, selected: d === (i?.day ?? day) }, d < 0 ? '여행 준비' : `day ${d + 1} · ${md(dt(t.start, d))}`)));
  const payer = h('select', {}, ms.map(m => h('option', { value: m.id, selected: m.id === (i?.payer || 'm' + me?.id) }, m.name)));
  const types = h('div', { class: 'cats' }), whos = h('div', { class: 'cats' });
  const draw = () => { types.replaceChildren(...Object.entries(COST).map(([k, v]) => h('button', { type: 'button', style: '--c:var(--blue)', 'aria-pressed': String(k === type), onclick: () => { type = k; draw(); } }, v))); whos.replaceChildren(...ms.map(m => h('button', { type: 'button', style: '--c:var(--blue)', 'aria-pressed': String(who.has(m.id)), onclick: () => { who.has(m.id) ? who.delete(m.id) : who.add(m.id); draw(); } }, m.name))); };
  draw(); fill();
  openSheet(h('h2', {}, i ? '지출 수정' : '지출 추가'), h('label', {}, '내용', name), h('div', { class: 'g2' }, h('label', {}, '금액', amt), h('label', {}, '통화', cur)), rl, total, types, h('div', { class: 'g2' }, h('label', {}, '날짜', days), h('label', {}, '낸 사람', payer)), h('label', { style: 'margin-bottom:6px' }, '함께 쓴 사람'), whos,
    h('div', { class: i ? 'g2' : '' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const v = { cat: 'cost', name: name.value.trim() || COST[type], amt: +amt.value, cur: cur.value, rate: cur.value === 'KRW' ? 1 : +rate.value, type, day: +days.value, payer: payer.value, who: [...who] };
      if (!(v.amt > 0)) return toast('금액을 입력하세요'); if (!(v.rate > 0)) return toast('환율을 입력하세요'); if (!who.size) return toast('함께 쓴 사람을 고르세요');
      putItem(curTrip(), i, v); sheet.close(); save(); } }, '저장')));
}
function memberSheet() {
  const n = h('input', { maxlength: 20, placeholder: '일행 이름', 'aria-label': '일행 이름' });
  const addM = () => { const v = n.value.trim(), t = curTrip(); if (!v) return; if (ex(t, 'member').some(m => m.name === v)) return toast('이미 있는 이름이에요'); putItem(t, null, { cat: 'member', name: v }); persist(); swapLive(); memberSheet(); };
  openSheet(h('h2', {}, '일행'), h('p', {}, '앱을 쓰지 않는 일행도 넣어 함께 정산할 수 있어요.'), ex(curTrip(), 'member').map(m => h('div', { class: 'row' }, h('span', { class: 't' }, h('b', {}, m.name + (m.id === 'm' + me?.id ? ' (나)' : ''))), h('button', { class: 'pill sm', 'aria-label': `${m.name} 빼기`, onclick: () => { const t = curTrip(); if (ex(t, 'cost').some(c => c.payer === m.id || c.who.includes(m.id))) return toast('지출 내역에 들어 있어 뺄 수 없어요'); dropItem(t, m.id); persist(); swapLive(); memberSheet(); } }, '빼기'))),
    n, h('button', { class: 'cta', style: 'margin-top:12px', onclick: addM }, '일행 추가'));
}
const EXTRA_SCREENS = {
  check(t) {
    const list = ex(t, 'check').sort((a, b) => a.done - b.done || a.order - b.order), done = list.filter(i => i.done).length;
    const input = h('input', { id: 'checkIn', maxlength: 100, placeholder: '준비물, 할 일 추가', 'aria-label': '체크리스트 항목', enterkeyhint: 'done' });
    const put = names => { const T = curTrip(); let o = Math.max(0, ...ex(T, 'check').map(i => i.order)); names.forEach(n => putItem(T, null, { cat: 'check', name: n, done: false, order: ++o })); persist(); swapLive(); };
    const submit = () => { const v = input.value.trim(); if (v) { put([v]); input.value = ''; } input.focus(); };
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) submit(); };
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '체크리스트'))), h('div', { class: 'scroll' }, h('div', { class: 'list', id: 'live' }, h('p', { class: 'cnt' }, list.length ? `${list.length}개 중 ${done}개 완료` : '챙길 것과 할 일을 적어 두세요.'),
      !list.length && h('button', { class: 'pill blue', onclick: () => put(BASIC) }, '기본 준비물 넣기'),
      list.map(i => h('div', { class: 'ck' + (i.done ? ' done' : '') }, h('label', {}, h('input', { type: 'checkbox', checked: i.done, onchange: e => { putItem(curTrip(), i, { done: e.target.checked }); persist(); swapLive(); } }), h('span', {}, i.name)), h('button', { class: 'ico', 'aria-label': `${i.name} 삭제`, onclick: () => { dropItem(curTrip(), i.id); persist(); swapLive(); } }, '×'))))),
      h('div', { class: 'foot say' }, input, h('button', { class: 'cta', onclick: submit }, '추가'))]];
  },
  cost(t) {
    const list = ex(t, 'cost'), sum = list.reduce((a, i) => a + i.amt * i.rate, 0), s = settle(t), by = {}; list.forEach(i => by[i.type] = (by[i.type] || 0) + i.amt * i.rate);
    const nameOf = id => s.ms.find(m => m.id === id)?.name || '알 수 없음';
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '가계부')), h('button', { class: 'pill sm', onclick: () => withMe(memberSheet) }, '일행')), h('div', { class: 'scroll' }, h('div', { class: 'list', id: 'live' },
      h('p', { class: 'cnt' }, '총 지출'), h('div', { class: 'sum' }, won(sum)), h('p', { class: 'cnt' }, Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${COST[k]} ${won(v)}`).join(' · ')),
      s.ms.length > 1 && list.length > 0 && [h('h3', {}, '정산'), s.out.length ? s.out.map(o => h('div', { class: 'pay' }, h('span', {}, `${o.from} → ${o.to}`), h('b', {}, won(o.v)))) : h('p', { class: 'cnt' }, '주고받을 돈이 없어요.'), s.ms.map(m => h('p', { class: 'cnt' }, `${m.name}: 낸 돈 ${won(s.paid[m.id] || 0)}, 쓴 돈 ${won(s.owe[m.id] || 0)}`)), s.skip > 0 && h('p', { class: 'cnt' }, `낸 사람이나 함께 쓴 사람이 없는 지출 ${s.skip}건은 정산에서 뺐어요.`)],
      [-1, ...Array(Math.max(dayCount(t), ...list.map(i => i.day + 1))).keys()].map(d => { const l = list.filter(i => i.day === d).sort((a, b) => a.id < b.id ? -1 : 1); return l.length ? [h('h3', {}, d < 0 ? '여행 준비' : `day ${d + 1} ${md(dt(t.start, d))}`), l.map(i => h('button', { class: 'row wide', onclick: () => costSheet(i) }, h('span', { class: 't' }, h('b', {}, i.name), h('small', {}, `${COST[i.type]} · ${nameOf(i.payer)} 결제 · ${i.who.length}명`)), h('span', { class: 'amt' }, h('b', {}, won(i.amt * i.rate)), i.cur !== 'KRW' && h('small', {}, `${i.amt.toLocaleString('ko-KR')} ${i.cur}`))))] : null; }),
      !list.length && h('div', { class: 'none' }, '지출을 넣으면 합계와 일행별 정산이 나와요.'), h('p', { class: 'src' }, h('a', { href: 'https://www.exchangerate-api.com', target: '_blank', rel: 'noopener' }, 'Rates By Exchange Rate API')))),
      h('div', { class: 'foot' }, h('button', { class: 'cta', onclick: () => withMe(() => costSheet()) }, '지출 추가'))]];
  },
  talk(t) {
    const list = ex(t, 'talk').sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)), r = read('travel-read', {}); let prev = '';
    if (list.length) { r[t.id] = list.at(-1).at; localStorage.setItem('travel-read', JSON.stringify(r)); }
    const input = h('input', { id: 'talkIn', maxlength: 1000, placeholder: '메시지 보내기', 'aria-label': '메시지', enterkeyhint: 'send', autocomplete: 'off' });
    const send = () => { const v = input.value.trim(); if (!v) return input.focus(); withMe(() => { const T = curTrip(), now = Math.max(Date.now(), ...ex(T, 'talk').map(i => i.at + 1).filter(x => x < Date.now() + 6e4)); putItem(T, null, { cat: 'talk', name: me.name, memo: v, by: me.id, at: now }); const f = $('#talkIn'); f.value = ''; persist(); swapLive(); f.focus(); }); };
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(); };
    return [[bar('trip/' + t.id, h('span', { class: 't' }, h('b', {}, '일행톡'), h('small', {}, t.name))), h('div', { class: 'scroll bottom' }, h('div', { class: 'talk', id: 'live' },
      !t.room && h('p', { class: 'cnt' }, '실시간 공유를 시작하면 일행에게 바로 전달돼요. ', h('button', { class: 'lnk', onclick: shareSheet }, '공유하기')), t.room && !list.length && h('p', { class: 'cnt' }, '이 여행의 일행끼리만 볼 수 있어요.'),
      list.map(i => { const d = new Date(i.at), day = `${d.getMonth() + 1}월 ${d.getDate()}일`, mine = i.by === me?.id, out = [day !== prev && h('div', { class: 'sep' }, day), h('div', { class: 'msg' + (mine ? ' mine' : '') }, !mine && h('small', {}, i.name), h('div', {}, h('span', { class: 'bub' }, i.memo), h('time', {}, `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)))]; prev = day; return out; }))),
      h('div', { class: 'foot say' }, input, h('button', { class: 'cta', onclick: send }, '보내기'))]];
  }
};
// 글을 쓰는 중에도 입력칸은 그대로 두고 목록만 바꾼다.
function swapLive() {
  const cur = $('#live'); if (!cur || !EXTRA_SCREENS[route[0]]) return render();
  const box = h('div', {}, EXTRA_SCREENS[route[0]](curTrip())[0]), s = $('.scroll'), end = s.scrollHeight - s.scrollTop - s.clientHeight < 80;
  cur.replaceWith(box.querySelector('#live')); if (route[0] === 'talk' && end) s.scrollTop = s.scrollHeight;
}
let later = false;
function remoteRender(t, talk) {
  if (talk.length && !(route[0] === 'talk' && route[1] === t.id)) { const n = talk.filter(i => i.by !== me?.id && i.at > Date.now() - 6e5).at(-1); if (n) toast(`${n.name}: ${n.memo.slice(0, 60)}`); }
  if (route[0] !== 'home' && route[1] !== t.id) return;
  if ($('#sheet').open) { later = true; if (EXTRA_SCREENS[route[0]]) swapLive(); return; }
  if (EXTRA_SCREENS[route[0]]) swapLive(); else if (['trip', 'map', 'home'].includes(route[0])) render(); else drawMap();
}
