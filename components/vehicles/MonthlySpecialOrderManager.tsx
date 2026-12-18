"use client";
import { saveMonthlySpecialOrder } from "@/app/(dashboard)/vehicles/actions";
import { OrderManager } from "@/components/shared/OrderManager";
import {
  MONTHLY_SPECIAL_STATUS_LABELS,
  monthlySpecialStatus,
  type Car,
} from "@/lib/domain/vehicle-form";

const statusStyle = {
  active: "bg-blue-50 text-blue-700",
  scheduled: "bg-slate-100 text-slate-600",
  ended: "bg-slate-100 text-slate-400",
  incomplete: "bg-amber-50 text-amber-700",
} as const;

/** 특가로 지정한 전체 차량(기간 외 포함)의 홈 표시 순서. 검색·카테고리 필터와 무관하다. */
export function MonthlySpecialOrderManager({ cars }: { cars: Car[] }) {
  return (
    <OrderManager
      id="monthly-special-order"
      heading="월렌트 특가 차량 순서"
      collapsible
      hideDragOnMobile
      emptyText="차량 등록·수정에서 ‘월렌트 특가 차량’을 지정하면 여기에 표시됩니다."
      rows={cars.map((car) => {
        const status = monthlySpecialStatus(car);
        return {
          id: car.id,
          title: car.name,
          detail: (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={`rounded px-1.5 py-0.5 font-semibold ${statusStyle[status]}`}
              >
                {MONTHLY_SPECIAL_STATUS_LABELS[status]}
              </span>
              {typeof car.monthly_special_price === "number" && (
                <span>
                  월 {car.monthly_special_price.toLocaleString("ko-KR")}원
                </span>
              )}
              {car.monthly_special_starts_on && car.monthly_special_ends_on && (
                <span>
                  {car.monthly_special_starts_on} ~{" "}
                  {car.monthly_special_ends_on}
                </span>
              )}
            </span>
          ),
        };
      })}
      savedMessage="특가 차량 순서를 저장했습니다."
      onSave={saveMonthlySpecialOrder}
    />
  );
}
