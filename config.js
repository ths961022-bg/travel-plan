'use strict';
// 실시간 공유 서버 주소. Firebase 콘솔 > Realtime Database 화면에 보이는 https://... 주소를 따옴표 안에 넣는다.
// 비워 두면 실시간 공유 없이 사본 링크 방식으로 작동한다.
const SYNC_URL = 'https://trip-ed20b-default-rtdb.asia-southeast1.firebasedatabase.app';
// 항공편 조회 중간 서버 주소(Cloudflare Workers의 https://...workers.dev). 비워 두면 항공편은 직접 입력만 한다.
const FLIGHT_URL = 'https://travel-flight.sson308.workers.dev';
// 구글 지도 키. 웹 지도 키는 앱을 여는 사람에게 보일 수밖에 없어서, 구글 콘솔에서 이 앱 주소와 두 기능(Maps JavaScript API, Places API (New))으로만 쓰게 제한해 두었다.
const MAP_KEY = 'AIzaSyB_Utm-l5Z6vb1Nx6ImSZkRUvr9TK6DJuw';
// 구글 로그인과 일행 초대. key는 Firebase 웹 앱의 apiKey, client는 구글 로그인의 웹 클라이언트 ID다. 둘 다 비밀번호가 아니다. 비워 두면 로그인 없이 예전처럼 [내 기기 연결]과 공유 링크를 쓴다.
const LOGIN = { key: 'AIzaSyAKaK1VIaV5MzqYCmdpr7CO5QuaVNP1WnU', client: '162118344758-6c2efqsccijups1fd4ihgkmvijppdj2c.apps.googleusercontent.com' };
