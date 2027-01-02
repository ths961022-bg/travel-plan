'use strict';
/* 가계부의 예산과 남은 돈, 환율 계산기(휴대폰). 예산은 여행의 bud에 원으로 저장하고 0이면 정하지 않은 것이다. */
let budText = null; // 고치는 중인 예산. 화면을 다시 그려도 쓰던 글이 남는다
const digits = s => +String(s).replace(/[^\d]/g, '').slice(0, 12), comma = n => n ? n.toLocaleString('ko-KR') : '';
function budSet(v) { const T = curTrip(); Object.assign(T, { bud: v, u: tick(T) }); persist(); if (route[0] === 'cost') swapLive(); }
function budSave() {
  const v = digits(budText || ''), old = curTrip().bud || 0; budText = null; if (v === old) return swapLive(); budSet(v);
  const id = curTrip().id, back = () => { const T = state.trips.find(t => t.id === id); if (!T) return; if (curTrip() === T) budSet(old); else { Object.assign(T, { bud: old, u: tick(T) }); persist(); } toast('되돌렸어요'); };
  toast(v ? '예산을 저장했어요' : '예산을 지웠어요', old ? ['되돌리기', back] : null);
}
function budBox(t, sum) {
  if (budText != null) {
    const i = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 16, 'aria-label': '예산(원)', placeholder: '예: 1,000,000', value: budText, oninput: () => { if (i.selectionStart === i.value.length) i.value = comma(digits(i.value)); budText = i.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) budSave(); } });
    return h('div', { class: 'bud' }, h('div', { class: 'e' }, i, h('span', {}, '원'), h('button', { onclick: budSave }, '저장')), h('small', {}, '비우고 저장하면 예산이 지워져요'));
  }
  const open = () => { budText = comma(curTrip().bud || 0); swapLive(); $('.bud input').focus(); };
  if (!t.bud) return h('div', { class: 'bud bud0' }, h('button', { onclick: open }, '+ 예산 정하기'));
  const left = t.bud - sum, over = left < 0 ? 'over' : null, p = sum * 100 / t.bud;
  return h('div', { class: 'bud' }, h('div', { class: 'l' }, h('span', {}, over ? '예산보다 더 썼어요' : '남은 돈'), h('b', { class: over }, won(Math.abs(left)))), h('div', { class: 'g' }, h('i', { class: over, style: `width:${Math.min(100, p)}%` })),
    h('div', { class: 'l' }, h('span', {}, `예산 ${won(t.bud)} 중 ${Math.round(p)}% 썼어요`), h('button', { 'aria-label': '예산 고치기', onclick: open }, '고치기')));
}
/* 환율 계산기 */
const CALC_KEY = 'travel-cur';
function calcSheet() {
  const used = ex(curTrip(), 'cost').sort((a, b) => b.u - a.u).map(i => i.cur).filter(c => c !== 'KRW'); let saved = ''; try { saved = localStorage.getItem(CALC_KEY); } catch { /* 엔부터 보여 준다 */ }
  const quick = [...new Set([...used, 'JPY', 'USD', 'EUR'])].slice(0, 4), more = Object.keys(CURS).filter(c => c !== 'KRW' && !quick.includes(c)); let cur = used[0] || (Object.hasOwn(CURS, saved) && saved !== 'KRW' ? saved : 'JPY'), rate = null, no = 0;
  const amt = h('input', { inputmode: 'decimal', autocomplete: 'off', maxlength: 16, 'aria-label': '현지 가격', placeholder: '0' }), unit = h('span', {}), out = h('strong', { role: 'status' }), say = h('small', {}), chips = h('div', { class: 'cu' });
  const pick = h('select', { 'aria-label': '다른 통화', onchange: () => { if (pick.value) set(pick.value); } }, h('option', { value: '' }, '다른 통화'), more.map(c => h('option', { value: c }, CURS[c])));
  const calc = () => { out.textContent = rate ? `약 ${won((parseFloat(amt.value.replace(/,/g, '')) || 0) * rate)}` : ''; };
  async function set(c) {
    cur = c; rate = null; const n = ++no; try { localStorage.setItem(CALC_KEY, c); } catch { /* 다음에는 엔부터 */ }
    chips.replaceChildren(...quick.map(k => h('button', { 'aria-pressed': String(k === c), onclick: () => set(k) }, CURS[k])), pick); pick.value = more.includes(c) ? c : ''; pick.classList.toggle('on', more.includes(c)); unit.textContent = CURS[c]; say.textContent = '환율을 받고 있어요'; calc();
    const r = await rateOf(c); if (n !== no) return; rate = r; calc(); if (!r) { say.textContent = '환율을 받지 못했어요. 인터넷에 연결한 뒤 다시 열어 주세요.'; return; }
    const at = new Date(read('travel-rates', {}).t || Date.now()), per = r < 1 ? 100 : 1; say.textContent = `${per}${CURS[c].includes(' ') ? ' ' : ''}${CURS[c]} = ${(r * per).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}원 · ${at.getMonth() + 1}월 ${at.getDate()}일 환율`;
  }
  amt.oninput = calc; openSheet(h('h2', {}, '환율 계산'), h('div', { class: 'calc' }, chips, h('div', { class: 'cl' }, amt, unit), out, say), h('button', { class: 'cta gray', onclick: () => sheet.close() }, '닫기')); set(cur); amt.focus();
}
