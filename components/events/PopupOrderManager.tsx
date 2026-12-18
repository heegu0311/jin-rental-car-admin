"use client";
import { savePopupOrder } from "@/app/(dashboard)/events/actions";
import { OrderManager } from "@/components/shared/OrderManager";

type PopupItem = {
  id: string;
  title: string;
  popup_order?: number;
  created_at: string;
};

/** 필터와 무관한 전체 팝업 목록. 서버에서도 전체 ID 일치를 확인해 누락 저장을 막는다. */
export function PopupOrderManager({ events }: { events: PopupItem[] }) {
  const rows = [...events].sort(
    (a, b) =>
      (a.popup_order ?? 0) - (b.popup_order ?? 0) ||
      b.created_at.localeCompare(a.created_at) ||
      b.id.localeCompare(a.id),
  );
  return (
    <OrderManager
      id="popup-order"
      heading="홈 팝업 순서"
      instructions="목록을 드래그한 뒤 순서를 저장하세요. 위쪽 이벤트부터 표시됩니다."
      note="검색·필터와 관계없이 팝업으로 설정한 전체 이벤트입니다. 비공개·기간 외 이벤트는 고객 웹에서 표시하지 않습니다."
      emptyText="이벤트 등록·수정에서 ‘홈 팝업으로 표시’를 선택하면 여기에 표시됩니다."
      rows={rows.map((row) => ({ id: row.id, title: row.title }))}
      savedMessage="팝업 순서를 저장했습니다."
      onSave={savePopupOrder}
    />
  );
}
