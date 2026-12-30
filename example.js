'use strict';
// 화면 확인용 예시. 날짜|분류|이름|시간|위도|경도|메모 (분류가 memo면 메모만 표시)
function exampleTrip(start) {
  const rows = `0|move|간사이국제공항|11:00|34.43593|135.24341|입국 후 난카이 전철로 난바까지 이동
0|stay|난바 숙소 (예시)|13:00|34.66366|135.50178|짐 맡기기. 예약번호를 여기에 적어 두세요
0|eat|구로몬 시장|14:00|34.66670|135.50705|늦은 점심, 해산물과 꼬치
0|shop|신사이바시스지 상점가|16:00|34.67067|135.50133|
0|see|도톤보리|18:30|34.66879|135.50115|야경 보고 저녁 식사
1|see|오사카성|09:30|34.68718|135.52540|천수각과 공원 산책
1|shop|덴진바시스지 상점가|12:30|34.70014|135.51160|점심 먹고 상점가 구경
1|see|우메다 스카이 빌딩|17:00|34.70529|135.49053|해 질 무렵 공중정원 전망대
1|memo|메모||||내일 교토로 이동하니 짐을 미리 싸 두기
2|move|교토역|10:00|34.98461|135.75843|오사카에서 전철로 이동, 짐은 보관함에
2|see|기요미즈데라|11:00|34.99430|135.78444|
2|see|산넨자카|12:30|34.99753|135.78106|골목 산책, 점심
2|see|야사카 신사|14:30|35.00360|135.77826|
2|eat|니시키 시장|16:00|35.00502|135.76557|간식 먹기. 가게가 일찍 닫을 수 있어 먼저 확인
3|see|후시미이나리 신사|08:30|34.96752|135.77971|사람이 적은 아침에 방문
3|see|아라시야마 대나무숲|12:00|35.01695|135.67045|
3|see|도게쓰교|13:30|35.01287|135.67776|강가 산책 후 늦은 점심
3|memo|메모||||저녁에 오사카로 돌아가기
4|see|쓰텐카쿠|10:00|34.65254|135.50631|신세카이 구경
4|shop|난바 파크스|12:00|34.66168|135.50208|점심과 마지막 쇼핑
4|move|간사이국제공항|15:30|34.43593|135.24341|출발 시각에 맞춰 여유 있게 도착`.split('\n');
  const u = Date.now();
  const base = { u, day: 0, order: 0, time: '', memo: '' }, two = ['examplem1', 'examplem2'];
  const more = [
    { cat: 'flight', name: '예시항공 EX101', from: '인천', to: '간사이', time: '09:00', end: '10:50', order: -1, memo: '예약번호를 여기에 적어 두세요' },
    { cat: 'flight', name: '예시항공 EX102', from: '간사이', to: '인천', time: '18:00', end: '19:55', day: 4, order: 99 },
    ...['여권', '항공권', '숙소 예약 확인서', '유심·이심', '어댑터', '교통카드'].map((name, k) => ({ cat: 'check', name, done: k < 2, order: k })),
    { cat: 'cost', name: '숙소 4박 (예시 금액)', amt: 480000, cur: 'KRW', rate: 1, type: 'stay', day: -1, payer: two[0], who: two },
    { cat: 'cost', name: '구로몬 시장 점심 (예시 금액)', amt: 6000, cur: 'JPY', rate: 9.5, type: 'food', payer: two[1], who: two },
    { cat: 'cost', name: '전망대 입장권 (예시 금액)', amt: 4000, cur: 'JPY', rate: 9.5, type: 'see', day: 1, payer: two[1], who: two }
  ].map((o, k) => ({ ...base, id: 'examplex' + k, ...o })).concat([{ ...base, id: two[0], cat: 'member', name: '예시 지우' }, { ...base, id: two[1], cat: 'member', name: '예시 하늘' }]);
  return { id: 'example5days', name: '오사카, 교토 여행(예시)', start, days: 5, u, cities: [{ name: '오사카', lat: 34.69, lng: 135.5 }, { name: '교토', lat: 35.01, lng: 135.77 }],
    items: rows.map((r, k) => { const [day, cat, name, time, lat, lng, memo] = r.split('|'); return { id: 'example' + k, u, cat, day: +day, order: k, name, time, memo, ...(lat ? { lat: +lat, lng: +lng } : {}) }; }).concat(more) };
}
