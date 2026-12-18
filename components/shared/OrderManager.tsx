"use client";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { movePopup } from "@/lib/domain/popup-order";
import { useSubmitLock } from "@/lib/hooks/use-submit-lock";
import { notifySaved } from "@/lib/public-site";
import type { PublicSiteRefresh } from "@/lib/web-revalidate";

export type OrderItem = { id: string; title: string; detail?: ReactNode };

type SaveResult = { error?: string | null; site?: PublicSiteRefresh };

/**
 * 전체 목록 순서 편집(드래그·위아래 버튼·되돌리기·저장). 저장은 항상 전체 ID 목록을 보내고,
 * 서버가 현재 대상 전체와 일치하는지 확인한다. 실패하면 편집한 순서를 유지한다.
 * collapsible이면 처음에는 접혀 있다. hideDragOnMobile이면 767px 이하에서 드래그 손잡이를
 * 숨기고 위아래 버튼으로만 옮긴다(터치 기기는 HTML 드래그를 지원하지 않는다).
 */
export function OrderManager({
  id,
  heading,
  instructions,
  note,
  emptyText,
  rows: items,
  savedMessage,
  onSave,
  collapsible = false,
  hideDragOnMobile = false,
}: {
  id: string;
  heading: string;
  instructions?: string;
  note?: ReactNode;
  emptyText: ReactNode;
  rows: OrderItem[];
  savedMessage: string;
  onSave: (ids: string[]) => Promise<SaveResult>;
  collapsible?: boolean;
  hideDragOnMobile?: boolean;
}) {
  const [open, setOpen] = useState(!collapsible);
  // 순서(ID)만 상태로 두고 표시 내용은 최신 props를 쓴다. 대상이 바뀌면 상위에서 key로 다시 만든다.
  const [order, setOrder] = useState(() => items.map((item) => item.id));
  const [savedIds, setSavedIds] = useState(order);
  const byId = new Map(items.map((item) => [item.id, item]));
  const rows = order.flatMap((id) => byId.get(id) ?? []);
  const [dragging, setDragging] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { busy, run } = useSubmitLock();
  const dirty = rows.some((row, index) => row.id !== savedIds[index]);

  function move(from: string, to: string) {
    if (busy) return;
    const next = movePopup(rows, from, to);
    setOrder(next.map((row) => row.id));
    const index = next.findIndex((row) => row.id === from);
    if (index >= 0)
      setAnnouncement(
        `${next[index].title}: ${index + 1}번째로 이동했습니다. 순서 저장을 눌러 반영하세요.`,
      );
  }

  async function save() {
    await run(async () => {
      try {
        const ids = rows.map((row) => row.id);
        const result = await onSave(ids);
        if (result.error) {
          toast.error(result.error);
          return;
        }
        if (!result.site) return;
        setSavedIds(ids);
        notifySaved(savedMessage, result.site);
      } catch {
        toast.error(
          "순서를 저장하지 못했습니다. 변경한 순서는 유지되니 다시 시도해주세요.",
        );
      }
    });
  }

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className={collapsible ? "min-w-0 flex-1" : undefined}>
          <h2 id={`${id}-heading`} className="font-bold text-slate-900">
            {collapsible ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`${id}-body`}
                onClick={() => setOpen((value) => !value)}
                className="flex w-full items-center gap-2 text-left"
              >
                <span>{heading}</span>
                <span className="text-sm font-semibold text-slate-400">
                  {rows.length}
                </span>
                {dirty && !open && (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-700">
                    저장 안 됨
                  </span>
                )}
                <ChevronDown
                  className={`ml-auto size-5 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>
            ) : (
              heading
            )}
          </h2>
          {open && instructions && (
            <p
              id={`${id}-instructions`}
              className="mt-1 text-sm text-slate-500"
            >
              {instructions}
            </p>
          )}
          {open && note && (
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          )}
        </div>
        {open && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={!dirty || busy}
              onClick={() => setOrder(savedIds)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"
            >
              되돌리기
            </button>
            <button
              type="button"
              disabled={!dirty || busy}
              onClick={save}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {busy ? "저장 중..." : "순서 저장"}
            </button>
          </div>
        )}
      </div>
      {!open ? null : !rows.length ? (
        <p className="text-sm text-slate-500">{emptyText}</p>
      ) : (
        <ol
          id={`${id}-body`}
          className="space-y-2"
          aria-describedby={instructions ? `${id}-instructions` : undefined}
        >
          {rows.map((row, index) => (
            <li
              key={row.id}
              data-order-id={row.id}
              draggable={!busy}
              onDragStart={(event) => {
                if (busy) {
                  event.preventDefault();
                  return;
                }
                event.dataTransfer.setData("text/plain", row.id);
                event.dataTransfer.effectAllowed = "move";
                setDragging(row.id);
              }}
              onDragOver={(event) => {
                if (!busy) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                move(event.dataTransfer.getData("text/plain"), row.id);
                setDragging(null);
              }}
              onDragEnd={() => setDragging(null)}
              className={`flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 ${dragging === row.id ? "opacity-50" : ""} ${busy ? "" : hideDragOnMobile ? "md:cursor-grab md:active:cursor-grabbing" : "cursor-grab active:cursor-grabbing"}`}
            >
              <GripVertical
                className={`size-5 shrink-0 text-slate-400 ${hideDragOnMobile ? "max-md:hidden" : ""}`}
                aria-hidden
              />
              <span className="w-6 shrink-0 text-center text-sm font-bold text-blue-600">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold text-slate-700">
                  {row.title}
                </span>
                {row.detail && (
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {row.detail}
                  </span>
                )}
              </span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  disabled={busy || index === 0}
                  aria-label={`${row.title} 위로 이동`}
                  onClick={() => move(row.id, rows[index - 1].id)}
                  className="grid size-9 place-items-center rounded-md border bg-white text-slate-600 hover:text-blue-600 disabled:opacity-30"
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={busy || index === rows.length - 1}
                  aria-label={`${row.title} 아래로 이동`}
                  onClick={() => move(row.id, rows[index + 1].id)}
                  className="grid size-9 place-items-center rounded-md border bg-white text-slate-600 hover:text-blue-600 disabled:opacity-30"
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {open && dirty && (
        <p className="text-xs font-medium text-amber-700">
          아직 저장하지 않은 순서 변경이 있습니다.
        </p>
      )}
    </section>
  );
}
