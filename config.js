'use strict';
// 실시간 공유 서버 주소. Firebase 콘솔 > Realtime Database 화면에 보이는 https://... 주소를 따옴표 안에 넣는다.
// 비워 두면 실시간 공유 없이 사본 링크 방식으로 작동한다.
const SYNC_URL = 'https://trip-ed20b-default-rtdb.asia-southeast1.firebasedatabase.app';
// 항공편 조회 중간 서버 주소(Cloudflare Workers의 https://...workers.dev). 비워 두면 항공편은 직접 입력만 한다.
const FLIGHT_URL = 'https://travel-flight.sson308.workers.dev';
