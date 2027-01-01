'use strict';
/* 전체 백업(휴대폰 첫 화면 아래). 모든 여행을 파일 하나로 내보내고, 그 파일에서 지금 없는 여행만 다시 넣는다.
   서버에 올리지 않는다. 초대 열쇠(room)와 기기에만 있는 티켓 파일은 담지 않는다. */
const BU_AT = 'travel-backup-at';
const buDay = ms => { const d = new Date(ms); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
function buCard() {
  const at = +(read(BU_AT, 0)) || 0; return h('div', { class: 'bkup' }, h('b', {}, '전체 백업'), h('small', {}, at ? `마지막 백업 ${buDay(at)}` : '모든 여행을 파일 하나로 저장해요.'), h('div', {}, h('button', { disabled: !state.trips.length, onclick: buSheet }, '백업하기'), h('button', { onclick: buPick }, '되살리기')));
}
const buGone = t => !tripOf(t.id) && !(linked() && L.e[t.id] && !L.e[t.id].del); // 계정에서 아직 받는 중인 여행은 없어진 것이 아니다
const buFile = () => { const n = new Date(), p = v => String(v).padStart(2, '0'); return new File([JSON.stringify({ app: 'travel-backup', v: 1, at: Date.now(), trips: state.trips.map(({ room, ...t }) => ({ ...t, items: t.items.filter(i => !i.del) })) })], `여행이야기_백업_${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}.json`, { type: 'application/json' }); };
function buSheet() {
  openSheet(h('h2', {}, '전체 백업'), h('p', {}, `여행 ${state.trips.length}개의 일정, 찜, 준비물, 가계부, 예약번호를 파일 하나로 저장해요.`), h('p', {}, '이 휴대폰에 붙여 둔 티켓 파일과 일행 연결은 담기지 않아요. 예약번호가 들어 있으니 다른 사람에게 보내지 마세요.'), h('button', { class: 'cta', onclick: buSave }, '파일로 저장'));
}
async function buSave() {
  const f = buFile(), ok = () => { try { localStorage.setItem(BU_AT, JSON.stringify(Date.now())); } catch { /* 날짜만 남지 않는다 */ } if (sheet.open) sheet.close(); if (route[0] === 'home') render(); toast('백업 파일을 저장했어요'); };
  if (navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return ok(); } catch (e) { if (e?.name === 'AbortError') return; } // 아이폰은 공유 창의 [파일에 저장]. 안 되면 내려받는다
  const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); ok();
}
function buPick() { // 화면에 붙여 두어야 아이폰에서 고른 파일이 사라지지 않는다
  document.querySelector('#buIn')?.remove(); const e = h('input', { id: 'buIn', type: 'file', accept: '.json,application/json', hidden: true }); document.body.append(e);
  e.onchange = async () => { const f = e.files[0]; e.remove(); if (!f) return; let o, l = []; try { o = JSON.parse(await f.text()); if (o?.app !== 'travel-backup' || !Array.isArray(o.trips)) throw 0; } catch { return toast('여행이야기 백업 파일이 아니에요'); }
    for (const t of o.trips.slice(0, 1000)) try { const { room, ...x } = clean(t); if (!l.some(y => y.id === x.id)) l.push(x); } catch { /* 읽지 못한 여행은 건너뛴다 */ } buBack(l, o); }; e.click();
}
function buBack(l, o) {
  const gone = l.filter(buGone), bad = o.trips.length - l.length;
  openSheet(h('h2', {}, '백업에서 되살리기'), h('p', {}, `${Number.isFinite(o.at) ? buDay(o.at) + ' 백업 · ' : ''}여행 ${l.length}개`), bad > 0 && h('p', { class: 'err' }, `${bad}개는 읽지 못했어요.`),
    gone.length ? [h('p', {}, '지금 있는 여행은 그대로 두고, 없는 여행만 다시 넣어요.'), h('div', { class: 'bulist' }, gone.map(t => h('div', {}, h('b', {}, t.name), h('small', {}, period(t.start, dayCount(t)))))), h('button', { class: 'cta', onclick: () => {
      const add2 = gone.filter(buGone); for (const t of add2) { state.trips.push(t); hubSet(t); } persist(); sheet.close(); render(); toast(`여행 ${add2.length}개를 되살렸어요`); } }, `${gone.length}개 되살리기`)]
      : [h('p', {}, '없어진 여행이 없어요. 모두 그대로 있어요.'), h('button', { class: 'cta gray', onclick: () => sheet.close() }, '닫기')]);
}
