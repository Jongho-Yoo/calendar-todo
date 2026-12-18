// 달력 계산 — 받은 것. client/lib/calendar.ts 로 복사해서 쓴다. 고칠 필요 없다.
//
// 날짜는 전부 "2026-12-18" 글자로 다룬다(SPEC 규칙 1).
// 계산할 때만 UTC 로 Date 를 잠깐 만들어서, 컴퓨터 시간대가 어디든 하루가 밀리지 않는다.

export type DayCell = {
  date: string; // "2026-12-18"
  day: number; // 18
  weekday: number; // 0 일 ~ 6 토
  inMonth: boolean; // 이 달의 날이면 true, 앞뒤 달에서 빌려 온 칸이면 false
};

const pad = (n: number) => String(n).padStart(2, "0");

/** 2026, 12 → "2026-12" (summary?month= 에 넣는 값) */
export function monthKey(year: number, month: number): string {
  return `${year}-${pad(month)}`;
}

/**
 * 달력 한 장 = 6주 × 7일 = 칸 42개. 일요일부터 시작한다.
 * getMonthGrid(2026, 12) → [{ date: "2026-11-29", inMonth: false, … }, …, { date: "2027-01-09", … }]
 */
export function getMonthGrid(year: number, month: number): DayCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay()); // 그 주 일요일로 당긴다

  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return {
      date: d.toISOString().slice(0, 10),
      day: d.getUTCDate(),
      weekday: d.getUTCDay(),
      inMonth: d.getUTCMonth() === month - 1,
    };
  });
}

/** 앞뒤 달로 넘긴다. shiftMonth(2026, 12, 1) → { year: 2027, month: 1 } */
export function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/** 이 컴퓨터 기준 오늘. "2026-12-18" */
export function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2026-12-18" → "12월 18일 금요일" (목록 머리에 쓴다) */
export function dayTitle(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${m}월 ${d}일 ${WEEKDAYS[w]}요일`;
}
