'use strict';
/* 날씨(휴대폰). Open-Meteo의 무료 예보를 쓴다. 키가 없고 비상업용만 무료이며 출처를 적어야 한다.
   오늘부터 16일치만 나온다. 도시 위치만 보내고, 받은 예보는 기기에 3시간 둔다. */
const WX_KEY = 'travel-weather', WX_DAYS = 16;
const WX = { sun: '<circle cx="12" cy="12" r="4.500" fill="#ffb52e" stroke="#ffb52e"/><path stroke="#ffb52e" d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5"/>',
  part: '<circle cx="8.500" cy="8" r="3.500" fill="#ffb52e" stroke="#ffb52e"/><path fill="#dfe5ec" stroke="#8d98a6" d="M9 19a3.500 3.500 0 0 1-.3-7 5 5 0 0 1 9.500 0A3.500 3.500 0 0 1 18 19z"/>', cloud: '<path fill="#dfe5ec" stroke="#8d98a6" d="M7 18a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 9a4.500 4.500 0 0 1 .5 9z"/>',
  fog: '<path stroke="#8d98a6" d="M4 8h16M6 12h12M4 16h16"/>', rain: '<path fill="#dfe5ec" stroke="#8d98a6" d="M7 14a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 5a4.500 4.500 0 0 1 .5 9z"/><path stroke="#368fff" d="M8 17l-1 3M12.500 17l-1 3M17 17l-1 3"/>',
  snow: '<path fill="#dfe5ec" stroke="#8d98a6" d="M7 14a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 5a4.500 4.500 0 0 1 .5 9z"/><path stroke="#5aa9e6" stroke-width="2.600" d="M8 18.500v0M12 20.500v0M16 18.500v0"/>' };
const WX_NAME = { sun: '맑음', part: '구름 조금', cloud: '흐림', fog: '안개', rain: '비', snow: '눈' };
const wxKind = c => c <= 1 ? 'sun' : c === 2 ? 'part' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c >= 71 && c <= 77 || c === 85 || c === 86 ? 'snow' : 'rain';
const wxIcon = k => { const e = document.createElement('span'); e.className = 'wi'; e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${WX[k]}</svg>`; return e; }; // 위에 적어 둔 그림만 넣는다
let wxOpen = '', wxBusy = new Set(), wxFail = {};
// 그 날 가는 곳과 가장 가까운 여행 도시. 도시에서 80km 넘게 떨어진 날만 그 장소 둘레(약 10km로 뭉뚱그림)를 쓴다.
function wxSpot(t, d) {
  const l = live(t).filter(i => isPlace(i) && hasLoc(i)).sort((a, b) => Math.abs(a.day - d) - Math.abs(b.day - d) || a.day - b.day || b.order - a.order), at = l[0];
  if (!at) return t.cities[0] && { name: t.cities[0].name, lat: +t.cities[0].lat.toFixed(2), lng: +t.cities[0].lng.toFixed(2) };
  const c = [...t.cities].sort((a, b) => airKm(a, at) - airKm(b, at))[0];
  return c && airKm(c, at) < 80 ? { name: c.name, lat: +c.lat.toFixed(2), lng: +c.lng.toFixed(2) } : { name: '', lat: +at.lat.toFixed(1), lng: +at.lng.toFixed(1) };
}
const wxId = s => `${s.lat},${s.lng}`, wxNear = s => s >= today() && s <= iso(dt(today(), WX_DAYS - 1));
function wxDay(t, d) { const s = iso(dt(t.start, d)), p = wxNear(s) && wxSpot(t, d); return p ? { ...read(WX_KEY, {})[wxId(p)]?.days?.[s], city: p.name, has: !!read(WX_KEY, {})[wxId(p)]?.days?.[s] } : null; }
function wxSay(x) {
  const k = wxKind(x.c), wet = k === 'rain' ? '비' : k === 'snow' ? '눈' : ''; if (!wet) return { sun: '하루 종일 맑아요', part: '구름이 조금 있어요', cloud: '흐린 날이에요', fog: '안개가 낄 수 있어요' }[k];
  const at = x.parts.findIndex(([c]) => ['rain', 'snow'].includes(wxKind(c))), tip = wet === '비' ? '우산을 챙기세요' : '따뜻하게 입으세요';
  return at < 0 || x.p < 30 ? `${wet}가 조금 올 수 있어요`.replace('눈가', '눈이') : `${['오전', '오후', '밤'][at]}에 ${wet === '비' ? '비가' : '눈이'} 와요. ${tip}`;
}
function wxHead(t, d) { // 날짜 제목 옆
  const s = iso(dt(t.start, d)); if (s < today()) return null; if (!wxNear(s)) return h('span', { class: 'wx0' }, '예보 전');
  const x = wxDay(t, d); if (!x?.has) return null; const k = wxKind(x.c), id = t.id + '/' + d;
  return h('button', { class: 'wx', 'aria-expanded': String(wxOpen === id), 'aria-label': `${x.city} ${WX_NAME[k]}, 최저 ${x.lo}도 최고 ${x.hi}도, 비 올 확률 ${x.p}%`, onclick: () => { wxOpen = wxOpen === id ? '' : id; wxFill(t); } }, wxIcon(k), `${x.lo}° / ${x.hi}°`, x.p >= 30 && h('b', {}, `${k === 'snow' ? '눈' : '비'} ${x.p}%`));
}
function wxMore(t, d) { // 누르면 펼치는 칸
  if (wxOpen !== t.id + '/' + d) return null; const x = wxDay(t, d); if (!x?.has) return null;
  return h('div', { class: 'wd' }, h('p', {}, [x.city, wxSay(x)].filter(Boolean).join(' · ')), h('div', {}, ['오전', '오후', '밤'].map((n, k) => h('span', {}, n, wxIcon(wxKind(x.parts[k][0])), `${x.parts[k][1]}°`))), h('small', {}, h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer' }, '날씨 정보: Open-Meteo')));
}
const wxSlot = (t, d) => h('span', { class: 'wxs', 'data-wx': d }, wxHead(t, d)), wxBox = (t, d) => h('div', { 'data-wd': d }, wxMore(t, d));
function wxFill(t) { // 화면 전체를 다시 그리지 않고 날씨 자리만 바꾼다
  if (!['trip', 'hub'].includes(route[0]) || curTrip()?.id !== t.id) return; t = curTrip(); if (route[0] === 'hub') return hubWxFill(t);
  for (const e of document.querySelectorAll('[data-wx]')) e.replaceChildren(...[wxHead(t, +e.dataset.wx)].filter(Boolean)); for (const e of document.querySelectorAll('[data-wd]')) e.replaceChildren(...[wxMore(t, +e.dataset.wd)].filter(Boolean));
}
async function wxGet(p) {
  const q = new URLSearchParams({ latitude: p.lat, longitude: p.lng, daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', hourly: 'weather_code,temperature_2m', timezone: 'auto', forecast_days: WX_DAYS });
  const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error('날씨 오류'); const j = await r.json(), D = j.daily, H = j.hourly, days = {}, n = v => Math.round(v) || 0;
  D.time.forEach((s, k) => { if (D.weather_code[k] == null || D.temperature_2m_max[k] == null) return; const v = [9, 15, 21].map(x => { const m = H.time.indexOf(`${s}T${String(x).padStart(2, '0')}:00`); return [+(H.weather_code[m] ?? D.weather_code[k]), n(H.temperature_2m[m] ?? D.temperature_2m_max[k])]; }); days[s] = { c: +D.weather_code[k], lo: n(D.temperature_2m_min[k]), hi: n(D.temperature_2m_max[k]), p: n(D.precipitation_probability_max[k]), parts: v }; });
  return days;
}
async function wxLoad(t) {
  if (wide.matches) return; const need = new Map(), have = read(WX_KEY, {}), now = Date.now();
  for (let d = 0; d < dayCount(t); d++) if (wxNear(iso(dt(t.start, d)))) { const p = wxSpot(t, d); if (p) need.set(wxId(p), p); }
  await Promise.all([...need].map(async ([id, p]) => {
    if (wxBusy.has(id) || now - (have[id]?.at || 0) < 108e5 || now - (wxFail[id] || 0) < 3e5) return; wxBusy.add(id);
    try { const days = await wxGet(p), all = Object.fromEntries(Object.entries(read(WX_KEY, {})).filter(([, v]) => now - v.at < 2592e5)); all[id] = { at: Date.now(), days }; try { localStorage.setItem(WX_KEY, JSON.stringify(all)); } catch { /* 저장 공간이 없으면 날씨만 뺀다 */ } wxFill(t); }
    catch { wxFail[id] = Date.now(); if (route[0] === 'hub') wxFill(t); } wxBusy.delete(id); // 못 받으면 날씨 자리만 비워 둔다
  }));
}
