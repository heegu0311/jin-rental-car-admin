import { MONTHLY_SPECIAL_ORDER_MAX, POPUP_ORDER_MAX } from "./contracts.ts";

export function parsePopupOrderIds(value: unknown): string[] | null {
  return parseOrderedIds(value, POPUP_ORDER_MAX);
}

export function parseMonthlySpecialOrderIds(value: unknown): string[] | null {
  return parseOrderedIds(value, MONTHLY_SPECIAL_ORDER_MAX);
}

/** 전체 순서 저장용 UUID 목록. 비어 있거나 중복·형식 오류·순서 상한 초과면 null. */
function parseOrderedIds(value: unknown, max: number): string[] | null {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > max + 1 ||
    value.some(
      (id) =>
        typeof id !== "string" ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id),
    ) ||
    new Set(value.map((id: string) => id.toLowerCase())).size !== value.length
  )
    return null;
  return value as string[];
}

export function movePopup<T extends { id: string }>(
  rows: T[],
  from: string,
  to: string,
): T[] {
  const start = rows.findIndex((row) => row.id === from);
  const end = rows.findIndex((row) => row.id === to);
  if (start < 0 || end < 0 || start === end) return rows;
  const next = [...rows];
  const [row] = next.splice(start, 1);
  next.splice(end, 0, row);
  return next;
}
