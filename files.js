'use strict';
/* 예약에 붙이는 티켓 파일(휴대폰). 파일은 이 기기의 IndexedDB에만 두고 서버, 공유 링크, 다른 기기로 보내지 않는다.
   meta: { id, item, trip, name, type, size, at }, data: { id, b }. 목록만 먼저 읽고 내용은 누를 때 읽는다. */
const FL_DB = 'travel-files', FL_MAX = 20 * 1024 * 1024, FL_GONE = 'travel-files-gone';
let flAll = [], flBase = null;
const flOf = id => flAll.filter(f => f.item === id).sort((a, b) => a.at - b.at);
const flOpen = () => flBase ||= new Promise((ok, no) => {
  const r = indexedDB.open(FL_DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('data', { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); flBase = null; }; ok(r.result); }; r.onerror = r.onblocked = () => { flBase = null; no(r.error); };
});
async function flDo(mode, fn) { const db = await flOpen(); return new Promise((ok, no) => { const x = db.transaction(['meta', 'data'], mode), r = fn(x.objectStore('meta'), x.objectStore('data')); x.oncomplete = () => ok(r?.result); x.onerror = x.onabort = () => no(x.error); }); }
const flPut = (m, b) => flDo('readwrite', (meta, data) => { meta.put(m); data.put({ id: m.id, b }); });
const flDel = ids => flDo('readwrite', (meta, data) => { for (const id of ids) { meta.delete(id); data.delete(id); } });
async function flLoad() {
  try { flAll = await flDo('readonly', meta => meta.getAll()); } catch { return; }
  // 지운 여행과, 지운 지 하루가 지난 일정의 파일을 정리한다. 로그아웃으로 안 보이는 여행의 파일은 남겨 둔다
  const gone = read(FL_GONE, []), dead = flAll.filter(f => { const t = state.trips.find(x => x.id === f.trip), i = t?.items.find(x => x.id === f.item); return t ? i?.del && i.u < Date.now() - 864e5 : gone.includes(f.trip); }).map(f => f.id);
  try { if (dead.length) { await flDel(dead); flAll = flAll.filter(f => !dead.includes(f.id)); } localStorage.removeItem(FL_GONE); } catch { /* 다음에 다시 정리한다 */ }
  if (route[0] === 'book' && flAll.length && !bkForm) render();
}
function flTripGone(id) { if (flAll.some(f => f.trip === id)) try { localStorage.setItem(FL_GONE, JSON.stringify([...read(FL_GONE, []), id])); } catch { /* 파일만 남는다 */ } }
function flPick(fn) { // 파일 고르기. 화면에 붙여 두어야 아이폰에서 고른 파일이 사라지지 않는다
  document.querySelector('#flIn')?.remove(); const e = h('input', { id: 'flIn', type: 'file', accept: 'application/pdf,image/*', hidden: true }); document.body.append(e);
  e.onchange = () => { const f = e.files[0]; e.remove(); if (!f) return; const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!pdf && !f.type.startsWith('image/')) return toast('PDF나 사진만 붙일 수 있어요'); if (f.size > FL_MAX) return toast('20MB까지 붙일 수 있어요'); fn(f); }; e.click();
}
async function flAdd(t, item, f) {
  try {
    const m = { id: uid(), item, trip: t.id, name: (f.name || '파일').slice(0, 100), type: f.type || 'application/pdf', size: f.size, at: Date.now() }; await flPut(m, await f.arrayBuffer()); flAll.push(m); return true;
  } catch { toast('파일을 저장하지 못했어요. 저장 공간을 확인해 주세요.'); return false; }
}
async function flDrop(f) {
  let b; try { b = (await flDo('readonly', (_, data) => data.get(f.id)))?.b; await flDel([f.id]); } catch { return toast('파일을 삭제하지 못했어요'); }
  const show = () => { if (route[0] === 'book') render(); }; flAll = flAll.filter(x => x.id !== f.id); show();
  toast(`'${f.name.slice(0, 20)}' 삭제했어요`, b && ['되돌리기', async () => { try { await flPut(f, b); } catch { return toast('되돌리지 못했어요'); } flAll.push(f); show(); toast('되돌렸어요'); }]);
}
async function flView(f) {
  let b; try { b = (await flDo('readonly', (_, data) => data.get(f.id)))?.b; } catch { /* 아래에서 알린다 */ } if (!b) return toast('파일을 열지 못했어요');
  const file = new File([b], f.name, { type: f.type }), url = URL.createObjectURL(file), img = f.type.startsWith('image/');
  const big = () => { if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(e => { if (e?.name !== 'AbortError') toast('파일을 열지 못했어요'); }); const a = h('a', { href: url, download: f.name }); a.click(); };
  openSheet(h('h2', { class: 'flt' }, f.name), img ? h('img', { class: 'flv', src: url, alt: f.name }) : navigator.pdfViewerEnabled ? h('iframe', { class: 'flv pdf', src: url, title: f.name }) : h('p', {}, '이 휴대폰에서는 PDF를 앱 안에서 볼 수 없어요. 아래 버튼으로 열어 주세요.'),
    h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => sheet.close() }, '닫기'), h('button', { class: 'cta', onclick: big }, '다른 앱으로 열기')));
  sheet.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 60000), { once: true });
}
const FL_ICON = 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5';
const flRows = i => flOf(i.id).map(f => h('div', { class: 'vf' }, svg(FL_ICON), h('button', { class: 'o', onclick: () => flView(f) }, h('b', {}, f.name), h('small', {}, '이 휴대폰에만 저장돼요')), h('button', { class: 'x', 'aria-label': `${f.name} 파일 삭제`, onclick: () => flDrop(f) }, '×')));
const flBtn = (t, i) => h('button', { class: 'vlink', onclick: () => flPick(async f => { if (await flAdd(t, i.id, f)) { if (route[0] === 'book') render(); toast('파일을 붙였어요. 이 휴대폰에서만 보여요'); } }) }, '+ 파일 붙이기');
