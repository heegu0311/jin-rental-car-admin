# 월렌트 특가 차량 순서 조정 — 2026-12-18

- 차량 관리 상단 ‘월렌트 특가 차량 순서’에서 특가로 지정한 전체 차량(기간 외 포함)의 홈 표시 순서를 드래그 또는 위·아래 버튼으로 바꾸고 저장한다. 각 행에 진행 중/예정/종료/특가 설정 미완료 상태, 특별가, 기간을 표시한다.
- 마이그레이션 `supabase/migrations/20261218120000_vehicle_monthly_special_order.sql`
  - `vehicles.monthly_special_order` 추가, 기존 지정 차량을 최신 등록순으로 0부터 채움(배포 직후 홈 순서 유지).
  - 트리거 `place_monthly_special_vehicle`: 새로 지정하면 맨 뒤, 해제하면 0. 차량 편집·표 편집 모든 저장 경로에 적용된다.
  - RPC `reorder_monthly_special_vehicles(uuid[])`: SECURITY INVOKER, 관리자 role 확인, 중복·개수 검증, 테이블 잠금 후 현재 지정 차량 전체와 일치할 때만 저장(동시 변경 시 새로고침 안내).
- 서버 액션 `saveMonthlySpecialOrder`: requireAdmin → UUID 목록 검증(`parseMonthlySpecialOrderIds`) → RPC → 작업 로그 → 고객 사이트 즉시 반영 요청. 실패 시 편집한 순서를 유지하고 다시 시도할 수 있다.
- 이벤트 팝업 순서 화면을 공통 `components/shared/OrderManager`로 옮겨 두 화면이 함께 쓴다(문구·동작 동일).

검증: admin 테스트 56개, web 테스트 65개, 양쪽 타입 검사·린트·빌드 통과(admin 기존 StatusChips 경고 1건). 정렬·기간 상태·ID 검증을 테스트했다.
미검증: 마이그레이션은 운영 DB에 적용하지 않았고 로컬 DB도 없어 SQL 실행 검증을 하지 못했다. 관리자 로그인 브라우저 저장·홈 반영 확인은 마이그레이션 적용 후 필요하다.
