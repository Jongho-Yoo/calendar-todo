"use client";

import { getMonthGrid } from "@/lib/calendar";

type Summary = Record<string, { total: number; done: number }>;

type Props = {
  year: number;
  month: number;
  today: string;
  selected: string;
  summary: Summary;
  onSelect: (date: string) => void;
  onShift: (delta: number) => void;
  onToday: () => void;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export default function Calendar({
  year,
  month,
  today,
  selected,
  summary,
  onSelect,
  onShift,
  onToday,
}: Props) {
  const cells = getMonthGrid(year, month);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">
          {year}년 {month}월
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="이전 달"
            onClick={() => onShift(-1)}
            className="grid size-9 place-items-center rounded-lg text-xl text-stone-500 hover:bg-stone-100"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={onToday}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
          >
            오늘
          </button>
          <button
            type="button"
            aria-label="다음 달"
            onClick={() => onShift(1)}
            className="grid size-9 place-items-center rounded-lg text-xl text-stone-500 hover:bg-stone-100"
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-semibold text-stone-400">
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            className={`py-2 ${i === 0 ? "text-rose-500" : i === 6 ? "text-sky-600" : ""}`}
          >
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((c) => {
          const s = summary[c.date];
          const isSelected = c.date === selected;
          const isToday = c.date === today;
          const weekdayColor = !c.inMonth
            ? ""
            : c.weekday === 0
              ? "text-rose-500"
              : c.weekday === 6
                ? "text-sky-600"
                : "";
          return (
            <button
              key={c.date}
              type="button"
              onClick={() => onSelect(c.date)}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected}
              className={`flex h-14 flex-col items-center gap-1 rounded-xl pt-1.5 sm:h-20 ${
                isSelected
                  ? "bg-stone-900 text-white"
                  : c.inMonth
                    ? "hover:bg-stone-100"
                    : "text-stone-300 hover:bg-stone-50"
              }`}
            >
              <span
                className={`grid size-7 place-items-center rounded-full text-sm ${
                  isToday
                    ? "bg-orange-500 font-bold text-white"
                    : isSelected
                      ? "font-bold"
                      : weekdayColor
                }`}
              >
                {c.day}
              </span>
              {s && (
                <span
                  className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                    isSelected
                      ? "bg-white/15 text-white"
                      : s.done === s.total
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {s.done}/{s.total}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-stone-100 pt-4 text-xs text-stone-500">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-orange-500"></span>오늘
        </span>
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-stone-100 px-1.5 font-semibold tabular-nums text-stone-600">
            1/3
          </span>
          끝낸 것 / 전체
        </span>
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-emerald-100 px-1.5 font-semibold tabular-nums text-emerald-700">
            2/2
          </span>
          다 끝낸 날
        </span>
      </div>
    </section>
  );
}
