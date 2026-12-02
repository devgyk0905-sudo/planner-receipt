# PLANNER RECEIPT

흑백 하루 플래너. 기록하고, 50mm 폭 감열 라벨(50×70 · 80 · 90 · 100mm 또는 직접 입력)용 영수증 PNG로 뽑습니다.

## 실행
- 폴더째 GitHub Pages 등에 올리고 주소로 열면 됩니다. 아이폰은 사파리 공유 → 홈 화면에 추가.
- 컴퓨터에서 확인만 할 때는 폴더에서 `python3 -m http.server` 실행 후 http://localhost:8000 접속.
  (index.html을 더블클릭해 file://로 열면 브라우저에 따라 폰트가 안 불러와질 수 있습니다.)

## 파일
- index.html — 화면 구조
- style.css — 앱 화면 디자인
- app.js — 일정·할 일·반복·화면 로직
- receipt.js — 영수증 PNG 그리기 (크기·글씨·항목 배치는 여기서 고칩니다)
- fonts/ — Departure Mono(영문), 갈무리11(국문). 둘 다 SIL OFL 1.1

## 폰트 바꾸기
fonts/에 파일을 넣고 style.css 위쪽 @font-face 경로와 receipt.js 맨 위 FAM 값을 바꾸면 됩니다.

## 데이터
기록은 이 기기 브라우저(localStorage)에만 저장됩니다. ⚙ 관리 → 내보내기로 백업하십시오.
