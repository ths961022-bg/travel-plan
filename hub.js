'use strict';
/* 여행 요약(휴대폰). 첫 화면에서 여행을 누르면 먼저 나온다. 주소는 #/hub/여행.
   위에 날씨, 가운데 일정·체크리스트·지출, 아래에 출발 전에 볼 것. 여기서는 구글 지도를 열지 않는다. */
const HB = { trip: 'M4 6h16v14H4zM4 11h16M8 3v5m8-5v5', cost: 'M3 6h18v13H3zM3 10h18M15 15h3', check: 'M4 4h16v16H4zM8 12l3 3 5-6' };
let hubDay = 0, cameFrom = 'trip'; // 날씨에서 고른 날, 뒤로 갈 곳
const upTo = t => `${cameFrom}/${t.id}`;
function hubEnter(old) { // 화면을 옮길 때마다 부른다
  if (route[0] === 'hub') cameFrom = 'hub'; else if (['trip', 'edit'].includes(route[0])) cameFrom = 'trip';
  if (route[1] !== old[1]) { const t = curTrip(); hubDay = t ? Math.max(0, todayIdx(t)) : 0; if (t) delete scrolls['hub/' + t.id]; }
}
const hubLeft = t => Math.round((Date.parse(t.start) - Date.parse(today())) / 864e5);
function hubSay(t, d) { // 고른 날의 날씨 한 줄
  const s = iso(dt(t.start, d)); if (s < today()) return '지난 날이에요'; if (!wxNear(s)) return '아직 예보가 나오지 않았어요';
  const p = wxSpot(t, d), x = wxDay(t, d); if (!p) return '도시를 넣으면 날씨가 나와요'; if (x?.has) return [x.city, wxSay(x)].filter(Boolean).join(' · ');
  return wxFail[wxId(p)] ? '날씨를 받지 못했어요' : '날씨를 받고 있어요';
}
function hubWx(t) {
  const n = dayCount(t); if (iso(dt(t.start, n - 1)) < today()) return null; if (hubDay >= n) hubDay = 0;
  const say = h('p', { class: 'hbt', role: 'status' }, hubSay(t, hubDay)), row = h('div', { class: 'hbw' }, [...Array(n).keys()].map(d => {
    const s = iso(dt(t.start, d)), x = wxDay(t, d), a = dt(t.start, d), k = x?.has && wxKind(x.c), wet = x?.has && x.p >= 30 && `${k === 'snow' ? '눈' : '비'} ${x.p}%`;
    return h('button', { 'aria-pressed': String(d === hubDay), onclick: e => { hubDay = d; for (const b of row.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); say.textContent = hubSay(t, d); } },
      h('b', {}, md(a)), wd(a), k ? wxIcon(k) : h('span', { class: 'wi' }), h('span', {}, x?.has ? `${x.lo}° / ${x.hi}°` : s >= today() && !wxNear(s) ? '예보 전' : '-'), h('span', { class: 'r' }, wet || ''));
  }));
  return h('div', { class: 'hbx hbwx' }, h('div', { class: 'hbh' }, '날씨', h('em', {}, t.cities.map(c => c.name).join(', '))), row, say, h('small', {}, h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer' }, '날씨 정보: Open-Meteo')));
}
function hubWxFill(t) { const old = $('.hbwx'); if (!old) return; const x = old.querySelector('.hbw').scrollLeft, n = hubWx(t); if (!n) return old.remove(); old.replaceWith(n); n.querySelector('.hbw').scrollLeft = x; }
function hubNext(t) { // 출발하는 날까지만 보인다
  const left = hubLeft(t); if (left < 0) return null;
  const all = [...Array(dayCount(t)).keys()].flatMap(d => dayItems(t, d)), f = all.find(i => i.cat === 'flight'), s = all.find(i => i.cat === 'stay'), todo = ex(t, 'check').filter(i => !i.done).sort((a, b) => a.order - b.order);
  const when = (i, w) => { const x = dt(t.start, i.day); return `${md(x)}/${wd(x)} ${i.time ? i.time + ' ' : ''}${w}`; }, line = (c, ic, a, b, e, to) => h('button', { class: 'hbr', 'data-to': to, onclick: () => go(`${to}/${t.id}`) }, h('i', { style: '--c:' + c }, svg(ic)), h('span', {}, h('b', {}, a), h('small', {}, b)), h('em', {}, e));
  const l = [f && line('#368fff', ICON.jet, f.name, when(f, '출발'), f.code || f.url ? '예약번호 보기' : '예약번호 넣기', 'book'), s && line('#1fc3b1', CATS.stay[2], s.name, when(s, '체크인'), s.code || s.url ? '예약번호 보기' : '예약번호 넣기', 'book'),
    todo.length > 0 && line('#fd5a63', HB.check, `아직 안 챙긴 것 ${todo.length}개`, todo.slice(0, 2).map(i => i.name).join(', ') + (todo.length > 2 ? ' 등' : ''), '챙기기', 'check')].filter(Boolean);
  return l.length > 0 && h('div', { class: 'hbx hbn' }, h('div', { class: 'hbh' }, '출발 전에 볼 것', h('em', {}, left ? 'D-' + left : 'D-day')), l);
}
function hubScreen(t) {
  const left = hubLeft(t), n = dayCount(t), c = ex(t, 'check'), done = c.filter(i => i.done).length, sum = won(total(t)), bk = bookings(t).filter(hasBook).length;
  const box = (to, name, b, s) => h('button', { class: 'hbx', 'data-go': to, onclick: () => go(`${to}/${t.id}`) }, svg(HB[to]), h('span', {}, name), h('b', { style: '--n:' + b.length }, b), h('small', {}, s));
  setTimeout(() => wxLoad(t));
  return [[bar('', h('span', { class: 't' }, homeBtn()), icon('share', '공유', shareSheet), icon('map', '지도로 보기', () => go('map/' + t.id)), icon('menu', '메뉴', () => go('set/' + t.id))),
    h('div', { class: 'scroll' }, h('div', { class: 'hub' }, h('div', { class: 'hbtop' }, h('h1', {}, t.name), h('p', {}, period(t.start, n) + (n > 1 ? ` · ${n}일` : ''), h('span', {}, left > 0 ? 'D-' + left : left + n > 0 ? '여행 중' : '다녀온 여행')),
      h('div', { class: 'pills' }, h('button', { class: 'pill blue', onclick: shareSheet }, '+ Together'), h('button', { class: 'pill', onclick: () => bookSheet(0) }, '+ 항공권·숙소'), h('button', { class: 'pill', onclick: () => go('book/' + t.id) }, '예약' + (bk ? ' ' + bk : '')))),
      hubWx(t), h('div', { class: 'hb3' }, box('trip', '일정', `${cpSum(t)}곳`, `${n}일 동안`), box('check', '체크리스트', c.length ? `${done} / ${c.length}` : '0개', !c.length ? '아직 없어요' : done < c.length ? `${c.length - done}개 남음` : '다 챙겼어요'), box('cost', '지출', sum, '체크한 지출')), hubNext(t)))]];
}
