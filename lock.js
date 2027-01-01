'use strict';
/* 일정 잠그기: 여행의 lock(1 잠금, 0 풀림)으로 일행과 함께 맞춘다. 장소, 항공편, 숙소, 메모, 날짜, 여행 이름을 고치거나 지우지 못하게 한다.
   체크리스트, 가계부, 예약번호, 찜하기는 그대로 쓴다. 잠그는 버튼은 휴대폰에만 있고, PC에서는 잠긴 여행에만 [잠김] 버튼이 나온다. */
const LOCK_ON = 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', LOCK_OFF = 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 5.800-1';
function lockStop() { if (!curTrip()?.lock) return false; if (sheet.open) sheet.close(); toast('잠긴 일정이에요', ['잠금 풀기', lockAsk]); return true; } // 고치는 함수마다 맨 앞에서 부른다
function lockSet(v) { const T = curTrip(); if (!T) return; Object.assign(T, { lock: v, u: tick(T) }); calSt = null; if (sheet.open) sheet.close(); persist(); render(); toast(v ? '일정을 잠갔어요. 이제 지워지지 않아요' : '잠금을 풀었어요'); }
function lockAsk() { if (!curTrip()?.lock) return; openSheet(h('h2', {}, '잠금을 풀까요?'), h('p', {}, '풀면 일정을 다시 고치고 지울 수 있어요. 함께 쓰는 일행에게도 풀려요.'), h('div', { class: 'g2' }, h('button', { class: 'cta gray', onclick: () => sheet.close() }, '취소'), h('button', { class: 'cta', onclick: () => lockSet(0) }, '잠금 풀기'))); }
const lockBtn = t => h('button', { class: 'ico lockb' + (t.lock ? ' on' : ''), 'aria-label': t.lock ? '잠금 풀기' : '일정 잠그기', onclick: () => t.lock ? lockAsk() : lockSet(1) }, svg(t.lock ? LOCK_ON : LOCK_OFF));
