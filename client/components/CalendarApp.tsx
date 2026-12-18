"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Calendar from "@/components/Calendar";
import DayPanel from "@/components/DayPanel";
import { api, ApiError, type Todo } from "@/lib/api";
import { monthKey, shiftMonth, todayString } from "@/lib/calendar";

type Summary = Record<string, { total: number; done: number }>;
type SummaryRow = { date: string; total: number; done: number };

const toYm = (date: string) => {
  const [year, month] = date.split("-").map(Number);
  return { year, month };
};

// 실패했을 때 화면에 보여 줄 문구: 서버가 칸별로 준 문구(fields.title)가 먼저
const messageOf = (e: unknown) =>
  e instanceof ApiError ? (e.fields.title ?? e.message) : "알 수 없는 오류예요";

// 로그인을 확인한 뒤에만 그려지는 화면 (오늘 날짜는 여기서 처음 계산된다)
export default function CalendarApp() {
  const router = useRouter();

  // 달력: 오늘 · 보는 달 · 고른 날
  const [today] = useState(todayString);
  const [ym, setYm] = useState(() => toYm(todayString()));
  const [selected, setSelected] = useState(today);

  // 그날 목록
  const [todos, setTodos] = useState<Todo[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  // 달력 칸 숫자 (1/3 뱃지)
  const [summary, setSummary] = useState<Summary>({});
  const [summaryKey, setSummaryKey] = useState(0);
  const refreshSummary = () => setSummaryKey((k) => k + 1);

  // 고른 날이 바뀌면(또는 다시 불러오기를 누르면) 서버에서 그날 목록을 가져온다
  useEffect(() => {
    let ignore = false; // 날짜를 빨리 바꿨을 때 늦게 온 옛 답을 버린다
    api<Todo[]>(`/api/todos?date=${selected}`)
      .then((data) => {
        if (ignore) return;
        setTodos(data);
        setStatus("ok");
      })
      .catch((e) => {
        if (ignore) return;
        if (e instanceof ApiError && e.status === 401) {
          router.replace("/login"); // 로그인이 풀렸다
          return;
        }
        setStatus("error");
      });
    return () => {
      ignore = true;
    };
  }, [selected, reloadKey, router]);

  // 보는 달이 바뀌거나 할 일이 바뀌면 달력 숫자를 다시 가져온다
  useEffect(() => {
    let ignore = false;
    api<SummaryRow[]>(`/api/todos/summary?month=${monthKey(ym.year, ym.month)}`)
      .then((rows) => {
        if (ignore) return;
        setSummary(Object.fromEntries(rows.map((r) => [r.date, { total: r.total, done: r.done }])));
      })
      .catch(() => {
        // 숫자를 못 가져와도 달력은 그대로 쓴다
      });
    return () => {
      ignore = true;
    };
  }, [ym, summaryKey]);

  function selectDate(date: string) {
    if (date === selected) return;
    setSelected(date);
    setStatus("loading");
  }

  function reload() {
    setStatus("loading");
    setReloadKey((k) => k + 1);
  }

  // 추가 · 고치기 · 지우기: 서버에 보내고, 성공하면 화면의 목록과 달력 숫자도 같이 바꾼다
  async function addTodo(title: string): Promise<string | null> {
    try {
      const todo = await api<Todo>("/api/todos", {
        method: "POST",
        body: JSON.stringify({ date: selected, title }),
      });
      setTodos((cur) => [...cur, todo]);
      refreshSummary();
      return null;
    } catch (e) {
      return messageOf(e);
    }
  }

  async function patchTodo(id: number, body: { title?: string; done?: boolean }): Promise<string | null> {
    try {
      const updated = await api<Todo>(`/api/todos/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setTodos((cur) => cur.map((t) => (t.id === id ? updated : t)));
      refreshSummary();
      return null;
    } catch (e) {
      return messageOf(e);
    }
  }

  async function removeTodo(id: number) {
    try {
      await api<void>(`/api/todos/${id}`, { method: "DELETE" });
      setTodos((cur) => cur.filter((t) => t.id !== id));
      refreshSummary();
    } catch {
      // 실패하면 목록을 그대로 둔다
    }
  }

  return (
    <main className="mx-auto grid max-w-5xl items-start gap-4 p-4 lg:grid-cols-[1fr_380px] lg:gap-6 lg:p-6">
      <Calendar
        year={ym.year}
        month={ym.month}
        today={today}
        selected={selected}
        summary={summary}
        onSelect={selectDate}
        onShift={(d) => setYm((cur) => shiftMonth(cur.year, cur.month, d))}
        onToday={() => {
          setYm(toYm(today));
          selectDate(today);
        }}
      />
      <DayPanel
        date={selected}
        todos={todos}
        status={status}
        onAdd={addTodo}
        onToggle={(t) => patchTodo(t.id, { done: !t.done })}
        onRename={(id, title) => patchTodo(id, { title })}
        onRemove={removeTodo}
        onReload={reload}
      />
    </main>
  );
}
