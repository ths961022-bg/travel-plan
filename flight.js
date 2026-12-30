'use strict';
/* 항공편 입력과 편명 조회. 조회 키는 이 기기의 저장소에만 두고 여행 자료나 공유 링크에는 넣지 않는다. */
const FKEY = 'travel-flight-key', FHOST = 'aerodatabox.p.rapidapi.com';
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
async function findFlights(no, date, key) {
  let r;
  try { r = await fetch(`https://${FHOST}/flights/number/${no.join('')}/${date}?dateLocalRole=Departure`, { headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': FHOST }, signal: AbortSignal.timeout(20000), referrerPolicy: 'no-referrer' }); }
  catch { throw Error('조회 서버에 연결하지 못했어요. 인터넷을 확인하거나 직접 입력해 주세요.'); }
  if (r.status === 401 || r.status === 403) throw Object.assign(Error('조회 키가 맞지 않거나 무료 요금제 신청이 안 되어 있어요.'), { key: true });
  if (r.status === 429) throw Error('조회 한도를 넘었거나 너무 빨리 눌렀어요. 잠시 뒤 다시 해 보세요.');
  if (r.status === 400) throw Error('이 편명이나 날짜는 조회할 수 없어요. 직접 입력해 주세요.');
  if (![200, 204, 404].includes(r.status)) throw Error('조회 서버에 문제가 있어요. 잠시 뒤 다시 하거나 직접 입력해 주세요.');
  let j = []; if (r.status === 200) try { j = await r.json(); } catch { throw Error('조회 결과를 읽지 못했어요. 직접 입력해 주세요.'); }
  const list = (Array.isArray(j) ? j : []).filter(f => { const d = when(f.departure)[0]; return !d || d === date; })
    .map(f => { const [d1, time] = when(f.departure), [d2, end] = when(f.arrival); return { from: spot(f.departure), to: spot(f.arrival), time, end, days: d1 && d2 ? Math.round((Date.parse(d2) - Date.parse(d1)) / 864e5) : 0, term: String(f.departure?.terminal || '').slice(0, 10), airline: AIRLINE[no[0]] || String(f.airline?.name || '').slice(0, 40) }; })
    .filter(f => f.from || f.to || f.time);
  if (!list.length) throw Error('이 날짜의 항공편을 찾지 못했어요. 편명과 날짜를 확인하거나 직접 입력해 주세요.');
  return list;
}
function flightSheet(d, i) {
  const t = curTrip(), inp = (v, p = {}) => h('input', { value: v || '', maxlength: 30, ...p });
  const name = inp(i?.name, { placeholder: '예: KE723', maxlength: 60, autocapitalize: 'characters', autocomplete: 'off' }), from = inp(i?.from, { placeholder: '인천' }), to = inp(i?.to, { placeholder: '간사이' }), time = inp(i?.time, { type: 'time' }), end = inp(i?.end, { type: 'time' }), memo = h('textarea', { rows: 2, maxlength: 1000, placeholder: '예약번호, 터미널, 좌석 등' }); memo.value = i?.memo || '';
  const sel = h('select', {}, [...Array(dayCount(t)).keys()].map(k => { const x = dt(t.start, k); return h('option', { value: k, selected: k === (i?.day ?? d) }, `day ${k + 1} · ${md(x)}/${wd(x)}`); }));
  const msg = h('p', { class: 'err', role: 'status' }), picks = h('div', {}), keyIn = inp('', { maxlength: 100, class: 'secret', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: '붙여넣기' });
  const say = (m, ok) => { msg.textContent = m; msg.classList.toggle('ok', !!ok); };
  const keyBox = h('div', { class: 'keybox', hidden: true }, h('p', {}, '편명으로 불러오려면 ', h('a', { href: 'https://rapidapi.com/aedbx-aedbx/api/aerodatabox', target: '_blank', rel: 'noopener noreferrer' }, 'AeroDataBox'), ' 조회 키가 필요해요. 키는 이 기기에만 저장되고 일행에게 공유되지 않아요.'), h('label', {}, '조회 키', keyIn),
    h('button', { class: 'cta soft', onclick: () => { const v = keyIn.value.trim(); if (v && !/^[\x21-\x7e]+$/.test(v)) return say('키에 한글이나 빈칸이 섞여 있어요. 다시 복사해 주세요.'); if (v) localStorage.setItem(FKEY, v); else localStorage.removeItem(FKEY); keyIn.value = ''; keyBox.hidden = true; say(v ? '키를 저장했어요. [불러오기]를 누르세요.' : '저장된 키를 지웠어요.', true); } }, '키 저장'));
  let auto = ''; // 직전 조회가 메모에 적은 줄. 다시 불러오면 지우고 새로 적는다.
  const fill = (f, no) => {
    name.value = `${f.airline} ${no.join('')}`.trim(); from.value = f.from; to.value = f.to; time.value = f.time; end.value = f.end; picks.replaceChildren();
    if (auto) memo.value = memo.value.split('\n').filter(x => x !== auto).join('\n');
    auto = [f.term && `출발 터미널 ${f.term}`, f.days > 0 && (f.days === 1 ? '다음 날 도착' : `${f.days}일 뒤 도착`), f.days < 0 && '현지 날짜로 전날 도착'].filter(x => x && !memo.value.includes(x)).join(', ');
    memo.value = [memo.value.trim(), auto].filter(Boolean).join('\n').slice(0, 1000);
    const miss = [!f.from && '출발지', !f.to && '도착지', !f.time && '출발 시각', !f.end && '도착 시각'].filter(Boolean);
    say(miss.length ? `불러왔지만 ${miss.join(', ')} 정보가 없어요. 직접 넣어 주세요.` : '불러왔어요. 항공권과 맞는지 확인하고 저장하세요.', !miss.length);
  };
  const load = h('button', { class: 'cta soft', onclick: async () => {
    const no = flightNo(name.value), key = localStorage.getItem(FKEY); picks.replaceChildren();
    if (!no) return say('편명을 KE723처럼 넣어 주세요.');
    if (!key) { keyBox.hidden = false; say(''); return keyIn.focus(); }
    const same = [name.value, sel.value].join(); load.disabled = true; load.textContent = '불러오는 중'; say('');
    try {
      const list = await findFlights(no, iso(dt(t.start, +sel.value)), key);
      if (same !== [name.value, sel.value].join()) say('편명이나 날짜가 바뀌었어요. 다시 불러오세요.');
      else if (list.length === 1) fill(list[0], no);
      else { say('항공편이 여러 개예요. 타는 구간을 고르세요.', true); picks.append(...list.map(f => h('button', { class: 'opt', onclick: () => fill(f, no) }, flightLine(f)))); }
    } catch (e) { say(e.message); if (e.key) keyBox.hidden = false; }
    load.disabled = false; load.textContent = '불러오기';
  } }, '불러오기');
  openSheet(h('h2', {}, i ? '항공편 수정' : '항공편 추가'), h('label', {}, '편명', name), h('label', {}, '출발 날짜', sel), load, msg, picks, keyBox,
    h('p', { class: 'src' }, h('a', { href: 'https://aerodatabox.com', target: '_blank', rel: 'noopener noreferrer' }, '항공편 정보: AeroDataBox'), ' · ', h('button', { onclick: () => { keyBox.hidden = !keyBox.hidden; } }, '조회 키 설정')),
    h('div', { class: 'g2' }, h('label', {}, '출발지', from), h('label', {}, '도착지', to)), h('div', { class: 'g2' }, h('label', {}, '출발 시각', time), h('label', {}, '도착 시각', end)), h('label', {}, '메모', memo),
    h('div', { class: i ? 'g2' : '' }, i && h('button', { class: 'cta gray', onclick: () => remove(i, i.name) }, '삭제'), h('button', { class: 'cta', onclick: () => {
      const T = curTrip(), v = { cat: 'flight', name: name.value.trim(), from: from.value.trim(), to: to.value.trim(), time: time.value, end: end.value, memo: memo.value.trim(), day: +sel.value };
      if (!v.name) return toast('편명을 입력하세요');
      if (!i || i.day !== v.day) { const o = dayItems(T, v.day), n = v.time ? o.find(x => x.time && x.time > v.time) : null; v.order = n ? n.order - .5 : v.time && o.length && !o.some(x => x.time) ? o[0].order - 1 : nextOrder(T, v.day); }
      putItem(T, i, v); sheet.close(); save(); } }, '저장')));
}
