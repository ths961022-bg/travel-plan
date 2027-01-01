'use strict';
/* 항공편 입력과 편명 조회. 조회 키는 중간 서버에만 있고 앱에는 없다. */
localStorage.removeItem('travel-flight-key'); // 이전 버전이 기기에 저장한 키를 지운다
const FURL = typeof FLIGHT_URL === 'string' ? FLIGHT_URL.replace(/\/+$/, '') : ''; // 게시 직후 옛 config.js가 남아 있어도 멈추지 않게 한다
const AIRPORT = { ICN: '인천', GMP: '김포', PUS: '김해', CJU: '제주', TAE: '대구', CJJ: '청주', MWX: '무안', KWJ: '광주', RSU: '여수', USN: '울산', YNY: '양양', KUV: '군산', KPO: '포항경주', HIN: '사천', WJU: '원주',
  KIX: '간사이', ITM: '이타미', UKB: '고베', NRT: '나리타', HND: '하네다', FUK: '후쿠오카', CTS: '신치토세', OKA: '오키나와', NGO: '나고야', KMJ: '구마모토', KOJ: '가고시마', OIT: '오이타', NGS: '나가사키', KMI: '미야자키', HIJ: '히로시마', TAK: '다카마쓰', MYJ: '마쓰야마', SDJ: '센다이', FSZ: '시즈오카', YGJ: '요나고', ISG: '이시가키',
  PEK: '베이징', PKX: '베이징 다싱', PVG: '상하이 푸둥', SHA: '상하이 훙차오', TAO: '칭다오', CAN: '광저우', SZX: '선전', HKG: '홍콩', MFM: '마카오', TPE: '타오위안', TSA: '쑹산', KHH: '가오슝', RMQ: '타이중',
  BKK: '방콕 수완나품', DMK: '방콕 돈므앙', CNX: '치앙마이', HKT: '푸껫', SGN: '호찌민', HAN: '하노이', DAD: '다낭', CXR: '나트랑', PQC: '푸꾸옥', DLI: '달랏', SIN: '싱가포르', KUL: '쿠알라룸푸르', BKI: '코타키나발루', DPS: '발리', CGK: '자카르타', MNL: '마닐라', CEB: '세부', KLO: '칼리보', MPH: '보라카이', CRK: '클라크', TAG: '보홀', GUM: '괌', SPN: '사이판', ULN: '울란바토르',
  CDG: '파리', LHR: '런던', FCO: '로마', MXP: '밀라노', BCN: '바르셀로나', MAD: '마드리드', LIS: '리스본', FRA: '프랑크푸르트', MUC: '뮌헨', ZRH: '취리히', VIE: '빈', PRG: '프라하', BUD: '부다페스트', AMS: '암스테르담', IST: '이스탄불', DXB: '두바이', DOH: '도하', HNL: '호놀룰루', LAX: '로스앤젤레스', SFO: '샌프란시스코', SEA: '시애틀', LAS: '라스베이거스', JFK: '뉴욕', YVR: '밴쿠버', YYZ: '토론토', SYD: '시드니', MEL: '멜버른', BNE: '브리즈번', AKL: '오클랜드' };
const AIRLINE = { KE: '대한항공', OZ: '아시아나항공', '7C': '제주항공', LJ: '진에어', TW: '티웨이항공', BX: '에어부산', RS: '에어서울', ZE: '이스타항공', YP: '에어프레미아', RF: '에어로케이', JL: '일본항공', NH: '전일본공수', MM: '피치항공', GK: '젯스타재팬', ZG: '집에어', CX: '캐세이퍼시픽', UO: '홍콩익스프레스', CI: '중화항공', BR: '에바항공', TG: '타이항공', VN: '베트남항공', VJ: '비엣젯항공', SQ: '싱가포르항공', TR: '스쿠트' };
const flightNo = s => { const m = [...s.toUpperCase().matchAll(/(?:^|[^A-Z0-9])([A-Z]{2}|[A-Z]\d|\d[A-Z])[ -]?(\d{1,4})(?![A-Z0-9])/g)].pop(); return m ? [m[1], m[2]] : null; };
const flightLine = i => [[i.from, i.time].filter(Boolean).join(' '), [i.to, i.end].filter(Boolean).join(' ')].filter(Boolean).join(' → ');
const spot = m => String(AIRPORT[m?.airport?.iata] || m?.airport?.municipalityName || m?.airport?.shortName || m?.airport?.name || '').slice(0, 30);
const when = m => /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)/.exec(m?.scheduledTime?.local || '')?.slice(1) || ['', ''];
// 성공하면 항공편 목록, 실패하면 화면에 보여 줄 문장을 담은 오류를 낸다.
const FERR = { day: '오늘 조회할 수 있는 횟수를 다 썼어요. 내일 다시 하거나 직접 입력해 주세요.', month: '이번 달 무료 조회를 모두 썼어요. 직접 입력해 주세요.', busy: '지금 조회가 몰려 있어요. 잠시 뒤 다시 해 보세요.', input: '이 편명이나 날짜는 조회할 수 없어요. 직접 입력해 주세요.' };
async function findFlights(no, date) {
  let r, j;
  try { r = await fetch(`${FURL}/flight/${no.join('')}/${date}`, { signal: AbortSignal.timeout(30000) }); }
  catch { throw Error('조회 서버에 연결하지 못했어요. 인터넷을 확인하거나 직접 입력해 주세요.'); }
  try { j = await r.json(); } catch { /* 아래에서 안내한다 */ }
  if (!r.ok || !Array.isArray(j)) throw Error(FERR[j?.error] || '조회 서버에 문제가 있어요. 잠시 뒤 다시 하거나 직접 입력해 주세요.');
  const list = j.filter(f => { const d = when(f.departure)[0]; return !d || d === date; })
    .map(f => { const [d1, time] = when(f.departure), [d2, end] = when(f.arrival); return { from: spot(f.departure), to: spot(f.arrival), fa: f.departure?.airport?.iata, ta: f.arrival?.airport?.iata, time, end, days: d1 && d2 ? Math.round((Date.parse(d2) - Date.parse(d1)) / 864e5) : 0, term: String(f.departure?.terminal || '').slice(0, 10), airline: AIRLINE[no[0]] || String(f.airline?.name || '').slice(0, 40) }; })
    .filter(f => f.from || f.to || f.time);
  if (!list.length) throw Error('이 날짜의 항공편을 찾지 못했어요. 편명과 날짜를 확인하거나 직접 입력해 주세요.');
  return list;
}
// 항공권과 숙소는 한 창에서 탭으로 나눈다. 탭을 오가도 쓰던 글은 그대로 남는다.
function bookSheet(d, first = 'air') {
  if (lockStop()) return;
  const forms = { air: flightForm(d), stay: stayForm(d) }, tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': '종류' }), box = h('div', { class: 'book' });
  for (const k in forms) { const l = forms[k].flat(Infinity).filter(Boolean); forms[k] = [h('div', { class: 'bf' }, l.slice(0, -1)), l.at(-1)]; } // 마지막은 저장 버튼
  const show = k => { tabs.replaceChildren(...[['air', '항공권'], ['stay', '숙소']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(v === k), onclick: () => show(v) }, n))); box.replaceChildren(...forms[k]); };
  show(first); openSheet(tabs, box);
  // 어느 탭을 눌러도 창 크기와 저장 버튼 자리가 같게, 더 긴 쪽 높이로 고정한다. 넘치는 내용은 안에서 스크롤한다.
  const tall = Math.max(...Object.keys(forms).map(k => { show(k); return box.offsetHeight; })); box.style.height = tall + 'px'; show(first);
}
function flightSheet(d, i) { if (lockStop()) return; i ? openSheet(h('h2', {}, '항공편 수정'), flightForm(d, i)) : bookSheet(d); }
const dayPick = (t, d) => h('select', {}, [...Array(dayCount(t)).keys()].map(k => { const x = dt(t.start, k); return h('option', { value: k, selected: k === d }, `day ${k + 1} · ${md(x)}/${wd(x)}`); }));
function stayForm(d) {
  const t = curTrip(), name = h('input', { id: 'stayName', maxlength: 100, placeholder: '예: 솔라리아 호텔 교토', enterkeyhint: 'search' }), sel = dayPick(t, d), slot = timeSlot(''), memo = h('textarea', { rows: 2, maxlength: 1000, placeholder: '예약번호, 조식, 체크아웃 시간 등' }), msg = h('p', { class: 'err', role: 'status' }), list = h('div', {});
  let at = null; const say = (m, ok) => { msg.textContent = m; msg.classList.toggle('ok', !!ok); };
  name.oninput = () => { if (at) { at = null; say(''); } };
  const pick = r => { at = r; // 이름은 직접 적은 그대로 두고 위치만 넣는다
    list.replaceChildren(); say(`위치를 넣었어요${r.addr ? ': ' + r.addr : ''}`, true); };
  const look = h('button', { type: 'button', class: 'cta soft', onclick: async () => {
    const q = name.value.trim(); if (!q) return say('숙소 이름을 입력하세요.');
    look.disabled = true; look.textContent = '찾는 중'; say(''); list.replaceChildren();
    try { const c = t.cities[0], r = (await search({ q, ...(c ? { near: { west: c.lng - .5, north: c.lat + .5, east: c.lng + .5, south: c.lat - .5 } } : {}) })).slice(0, 6); if (q === name.value.trim()) { if (r.length) { say('맞는 곳을 고르세요.', true); list.append(...r.map(x => h('button', { type: 'button', class: 'opt', onclick: () => pick(x) }, x.name, h('span', {}, x.addr))), h('p', { class: 'gsrc' }, 'Google Maps')); } else say('찾지 못했어요. 도시 이름을 함께 넣거나 이름만 저장해도 돼요.'); } }
    catch (e) { say(findErr(e)); }
    look.disabled = false; look.textContent = '위치 찾기';
  } }, '위치 찾기');
  name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) look.click(); };
  return [h('label', {}, '숙소 이름', name), look, msg, list, h('p', { class: 'src' }, h('button', { type: 'button', class: 'near', onclick: () => { sheet.close(); day = +sel.value; wide.matches ? openFind('stay') : go(`add/${t.id}/${day}/stay`); } }, '지도에서 주변 숙소 찾기')), h('label', {}, '체크인 날짜', sel), slot.el, h('label', {}, '메모', memo),
    h('button', { class: 'cta', onclick: () => { const T = curTrip(), n = name.value.trim(), k = +sel.value; if (!n) return say('숙소 이름을 입력하세요.'); putItem(T, null, { cat: 'stay', name: n, day: k, order: nextOrder(T, k), time: slot.input.value, memo: memo.value.trim(), ...(at ? geoOf(at) : {}) }); sheet.close(); save(); } }, '저장')];
}
function flightForm(d, i) {
  const t = curTrip(), inp = (v, p = {}) => h('input', { value: v || '', maxlength: 30, ...p });
  const name = inp(i?.name, { placeholder: '예: KE723', maxlength: 60, autocapitalize: 'characters', autocomplete: 'off' }), from = inp(i?.from, { placeholder: '인천' }), to = inp(i?.to, { placeholder: '간사이' }), time = inp(i?.time, { type: 'time' }), end = inp(i?.end, { type: 'time' }), memo = h('textarea', { rows: 2, maxlength: 1000, placeholder: '예약번호, 터미널, 좌석 등' }); memo.value = i?.memo || '';
  const sel = h('select', {}, [...Array(dayCount(t)).keys()].map(k => { const x = dt(t.start, k); return h('option', { value: k, selected: k === (i?.day ?? d) }, `day ${k + 1} · ${md(x)}/${wd(x)}`); }));
  const msg = h('p', { class: 'err', role: 'status' }), picks = h('div', {});
  const say = (m, ok) => { msg.textContent = m; msg.classList.toggle('ok', !!ok); };
  // 공항 코드는 불러왔거나 저장한 글을 그대로 둔 동안만 믿고, 고치면 적은 이름으로 다시 찾는다.
  let codes = { from: [i?.from, i?.fa], to: [i?.to, i?.ta] }; const codeOf = (k, x) => airCode(x.value, codes[k][0] === x.value ? codes[k][1] : '');
  const where = h('p', { class: 'fine', id: 'airNote', role: 'status' }), note = () => { const bad = [['from', from], ['to', to]].filter(([k, x]) => x.value.trim() && !codeOf(k, x)).map(([, x]) => `'${x.value.trim()}'`); where.textContent = bad.length ? `${bad.join(', ')} 공항은 위치를 몰라서 지도에 나오지 않아요. 간사이나 KIX처럼 공항 이름이나 코드로 적어 보세요.` : '여행지 쪽 공항이 지도에 나오고 일정과 이어져요.'; };
  from.oninput = to.oninput = note; note();
  let auto = '', last = null; // 직전 조회가 메모에 적은 줄과 칸에 채운 값
  const wipeMemo = () => { if (auto) memo.value = memo.value.split('\n').filter(x => x !== auto).join('\n'); auto = ''; };
  // 다른 편명이나 날짜를 찾을 때 앞 항공편의 값이 남아 잘못 저장되지 않게 비운다. 직접 고친 칸은 둔다.
  const wipe = of => { if (!last || last.of === of) return; [from, to, time, end].forEach((x, k) => { if (x.value === last.v[k]) x.value = ''; }); note(); wipeMemo(); last = null; };
  const fill = (f, no) => {
    name.value = `${f.airline} ${no.join('')}`.trim(); from.value = f.from; to.value = f.to; time.value = f.time; end.value = f.end; picks.replaceChildren(); codes = { from: [f.from, f.fa], to: [f.to, f.ta] }; note();
    wipeMemo(); last = { of: no.join('') + sel.value, v: [f.from, f.to, f.time, f.end] };
    auto = [f.term && `출발 터미널 ${f.term}`, f.days > 0 && (f.days === 1 ? '다음 날 도착' : `${f.days}일 뒤 도착`), f.days < 0 && '현지 날짜로 전날 도착'].filter(x => x && !memo.value.includes(x)).join(', ');
    memo.value = [memo.value.trim(), auto].filter(Boolean).join('\n').slice(0, 1000);
    const miss = [!f.from && '출발지', !f.to && '도착지', !f.time && '출발 시각', !f.end && '도착 시각'].filter(Boolean);
    say(miss.length ? `불러왔지만 ${miss.join(', ')} 정보가 없어요. 직접 넣어 주세요.` : '불러왔어요. 항공권과 맞는지 확인하고 저장하세요.', !miss.length);
  };
  const load = h('button', { class: 'cta soft', onclick: async () => {
    const no = flightNo(name.value); picks.replaceChildren();
    if (!no) return say('편명을 KE723처럼 넣어 주세요.');
    const same = [name.value, sel.value].join(); wipe(no.join('') + sel.value); load.disabled = true; load.textContent = '불러오는 중'; say('');
    try {
      const list = await findFlights(no, iso(dt(t.start, +sel.value)));
      if (same !== [name.value, sel.value].join()) say('편명이나 날짜가 바뀌었어요. 다시 불러오세요.');
      else if (list.length === 1) fill(list[0], no);
      else { say('항공편이 여러 개예요. 타는 구간을 고르세요.', true); picks.append(...list.map(f => h('button', { class: 'opt', onclick: () => fill(f, no) }, flightLine(f)))); }
    } catch (e) { say(e.message); }
    load.disabled = false; load.textContent = '불러오기';
  } }, '불러오기');
  return [h('label', {}, '편명', name), h('label', {}, '출발 날짜', sel), FURL && [load, msg, picks,
    h('p', { class: 'src' }, h('a', { href: 'https://aerodatabox.com', target: '_blank', rel: 'noopener noreferrer' }, '항공편 정보: AeroDataBox'))],
    h('div', { class: 'g2' }, h('label', {}, '출발지', from), h('label', {}, '도착지', to)), where, h('div', { class: 'g2' }, h('label', {}, '출발 시각', time), h('label', {}, '도착 시각', end)), h('label', {}, '메모', memo),
    h('div', { class: i ? 'g2' : '' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const T = curTrip(), v = { cat: 'flight', name: name.value.trim(), from: from.value.trim(), to: to.value.trim(), time: time.value, end: end.value, memo: memo.value.trim(), day: +sel.value, fa: codeOf('from', from), ta: codeOf('to', to) };
      for (const [k, c] of [['from', v.fa], ['to', v.ta]]) if (v[k].toUpperCase() === c && AIRPORT[c]) v[k] = AIRPORT[c]; // 코드로 적으면 이름으로 바꿔 둔다
      if (!v.name) return toast('편명을 입력하세요');
      if (!i || i.day !== v.day) { const o = dayItems(T, v.day), n = v.time ? o.find(x => x.time && x.time > v.time) : null; v.order = n ? n.order - .5 : v.time && o.length && !o.some(x => x.time) ? o[0].order - 1 : nextOrder(T, v.day); }
      const x = putItem(T, i, v), was = i && [i.from, i.to].join(), l = airStops(T, x); sheet.close(); save();
      if (route[0] === 'trip' && day !== v.day) jump(v.day); if (l.length && was !== [x.from, x.to].join()) toast(`${l.map(e => e.i.name).join(', ')}을 지도에 표시했어요`); } }, '저장'))];
}
