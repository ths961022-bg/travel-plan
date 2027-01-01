'use strict';
/* 일정을 PDF나 사진으로 저장(휴대폰, #/paper/여행). 장소, 시간, 항공편만 담고 메모, 예약번호, 가계부는 빼 둔다.
   화면에 보이는 쪽 그림을 그대로 저장한다. PDF는 쪽마다 그림 한 장을 넣은 파일을 직접 만든다. */
const PP_W = 1080, PP_H = 1527, PP_M = 84;
function paperPages(t) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily, pages = [], n = dayCount(t); cv.width = PP_W; cv.height = PP_H; let y = 0;
  const font = (s, b) => { g.font = `${b ? 700 : 400} ${s}px ${F}`; }, text = (s, x, yy, c = '#222', al = 'left') => { g.fillStyle = c; g.textAlign = al; g.fillText(s, x, yy); };
  const wrap = (s, w, max) => { const out = ['']; for (const ch of [...s]) { if (g.measureText(out.at(-1) + ch).width > w) { if (out.length === max) { let x = out[max - 1]; while (x && g.measureText(x + '…').width > w) x = [...x].slice(0, -1).join(''); out[max - 1] = x + '…'; break; } out.push(ch.trim()); } else out[out.length - 1] += ch; } return out; };
  const open = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, PP_W, PP_H); y = PP_M; }, shut = () => { font(22); text('여행이야기', PP_M, PP_H - 44, '#8a9099'); text(String(pages.length + 1), PP_W - PP_M, PP_H - 44, '#8a9099', 'right'); pages.push(cv.toDataURL('image/jpeg', .92)); };
  const room = k => { if (y + k > PP_H - 90) { shut(); open(); } };
  open(); font(48, 1); for (const s of wrap(t.name, PP_W - PP_M * 2, 2)) { y += 50; text(s, PP_M, y); y += 8; } font(28); y += 42; text(period(t.start, n) + (n > 1 ? ` · ${n}일` : ''), PP_M, y, '#666'); y += 26;
  for (let d = 0; d < n; d++) {
    const l = dayItems(t, d).filter(i => i.cat === 'flight' || isPlace(i)), x = dt(t.start, d); let no = 0; room(170); y += 56; font(32, 1); text(`day ${d + 1}`, PP_M, y); const w = g.measureText(`day ${d + 1}`).width; font(28); text(`${md(x)}/${wd(x)}`, PP_M + w + 14, y, '#666'); y += 16; g.fillStyle = '#222'; g.fillRect(PP_M, y, PP_W - PP_M * 2, 3); y += 12;
    if (!l.length) { font(26); y += 38; text('적어 둔 일정이 없어요', PP_M, y, '#8a9099'); y += 8; }
    for (const i of l) {
      const air = i.cat === 'flight', sub = air && flightLine(i); font(29); const s = wrap(i.name, PP_W - PP_M * 2 - 54 - 110, 2); room(s.length * 38 + (sub ? 34 : 0) + 14); font(26, 1); text(air ? '✈' : String(++no), PP_M, y + 38, '#1f6fd6');
      if (i.time && !air) { font(27); text(i.time, PP_W - PP_M, y + 38, '#555', 'right'); } font(29); for (const r of s) { y += 38; text(r, PP_M + 54, y); } if (sub) { font(25); y += 34; text(wrap(sub, PP_W - PP_M * 2 - 54, 1)[0], PP_M + 54, y, '#555'); } y += 12;
    }
  }
  shut(); return pages;
}
const ppBytes = u => Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0));
function paperPdf(pages) {
  const out = [], at = []; let pos = 0; const w = x => { const b = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; out.push(b); pos += b.length; }, obj = (n, ...x) => { at[n] = pos; w(`${n} 0 obj\n`); x.forEach(w); w('\nendobj\n'); };
  w('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, k) => `${3 + k * 3} 0 R`).join(' ')}]>>`);
  pages.forEach((u, k) => { const n = 3 + k * 3, b = ppBytes(u), c = 'q 595 0 0 841.3 0 0.7 cm /P Do Q'; obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</P ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
    obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${PP_W}/Height ${PP_H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>\nstream\n`, b, '\nendstream'); obj(n + 2, `<</Length ${c.length}>>\nstream\n${c}\nendstream`); });
  const xref = pos; w(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(out, { type: 'application/pdf' });
}
async function paperSave(t, pages, pdf) {
  const name = t.name.replace(/[\\/:*?"<>|]/g, '_'), files = pdf ? [new File([paperPdf(pages)], name + '.pdf', { type: 'application/pdf' })] : pages.map((u, k) => new File([ppBytes(u)], `${name}${pages.length > 1 ? '_' + (k + 1) : ''}.jpg`, { type: 'image/jpeg' }));
  if (navigator.canShare?.({ files })) try { return await navigator.share({ files }); } catch (e) { if (e?.name === 'AbortError') return; } // 공유 창에서 사진 앱이나 파일에 저장한다. 안 되면 내려받는다
  for (const f of files) { const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); if (files.length > 1) await new Promise(r => setTimeout(r, 300)); } toast(pdf ? 'PDF를 저장했어요' : `사진 ${files.length}장을 저장했어요`);
}
function paperScreen(t) {
  const pages = paperPages(t);
  return [[bar(`${ppFrom}/${t.id}`, h('span', { class: 't' }, h('b', {}, '저장할 모양'))), h('div', { class: 'scroll ppw' }, pages.map((u, k) => h('img', { src: u, alt: `${t.name} 일정 ${k + 1}쪽` })), h('p', {}, '메모, 예약번호, 가계부는 들어가지 않아요.')),
    h('div', { class: 'foot duo' }, h('button', { class: 'cta gray', onclick: () => paperSave(t, pages, false) }, '사진으로 저장'), h('button', { class: 'cta', onclick: () => paperSave(t, pages, true) }, 'PDF로 저장'))]];
}
let ppFrom = 'trip'; // 공유 창을 연 화면으로 돌아간다
// 공유 창의 맨 아래 줄들. 사진과 PDF 저장은 휴대폰에만 있다
const copyOpts = () => h('div', {}, h('button', { class: 'opt', onclick: copySheet }, '지금 일정만 사본으로 보내기'), !wide.matches && h('button', { class: 'opt', onclick: () => { const t = curTrip(); ppFrom = ['trip', 'edit', 'map'].includes(route[0]) ? route[0] : 'trip'; sheet.close(); go('paper/' + t.id); } }, '일정을 PDF나 사진으로 저장'));
