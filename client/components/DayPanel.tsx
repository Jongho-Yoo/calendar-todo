"use client";

import type { Todo } from "@/lib/api";
import { dayTitle } from "@/lib/calendar";
import TodoForm from "./TodoForm";
import TodoItem from "./TodoItem";

type Props = {
  date: string;
  todos: Todo[];
  status: "loading" | "ok" | "error";
  onAdd: (title: string) => Promise<string | null>;
  onToggle: (todo: Todo) => void;
  onRename: (id: number, title: string) => Promise<string | null>;
  onRemove: (id: number) => void;
  onReload: () => void;
};

export default function DayPanel({
  date, todos, status, onAdd, onToggle, onRename, onRemove, onReload,
}: Props) {
  const doneCount = todos.filter((t) => t.done).length;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-6">
      <div className="mb-4">
        <p className="text-xs font-semibold tabular-nums text-stone-400">{date}</p>
        <h2 className="text-xl font-bold tracking-tight">{dayTitle(date)}</h2>
        {status === "ok" && todos.length > 0 && (
          <p className="mt-1 text-sm text-stone-500">
            할 일 {todos.length}개 · {doneCount}개 끝냄
          </p>
        )}
      </div>

      {/* key={date}: 날짜를 바꾸면 입력칸이 비워진다 */}
      <TodoForm key={date} onAdd={onAdd} />

      {/* 불러오는 중 */}
      {status === "loading" && (
        <ul className="mt-3 animate-pulse divide-y divide-stone-100" aria-busy="true">
          <li className="flex items-center gap-3 py-3"><span className="size-5 rounded bg-stone-200"></span><span className="h-4 w-2/3 rounded bg-stone-200"></span></li>
          <li className="flex items-center gap-3 py-3"><span className="size-5 rounded bg-stone-200"></span><span className="h-4 w-1/2 rounded bg-stone-200"></span></li>
          <li className="flex items-center gap-3 py-3"><span className="size-5 rounded bg-stone-200"></span><span className="h-4 w-3/4 rounded bg-stone-200"></span></li>
        </ul>
      )}

      {/* 서버 에러 */}
      {status === "error" && (
        <div className="mt-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <p className="font-semibold">서버에 닿지 않아요</p>
          <p className="mt-1 text-rose-600">잠시 뒤 다시 시도해요. 배포한 서버는 처음 깨는 데 1분쯤 걸려요.</p>
          <button
            type="button"
            onClick={onReload}
            className="mt-3 rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
          >
            다시 불러오기
          </button>
        </div>
      )}

      {/* 빈 날 */}
      {status === "ok" && todos.length === 0 && (
        <div className="py-8 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-stone-100 text-xl">🗓️</div>
          <p className="font-semibold">이날은 할 일이 없어요</p>
          <p className="mt-1 text-sm text-stone-500">위 칸에 적고 Enter 를 눌러요</p>
        </div>
      )}

      {/* 목록 */}
      {status === "ok" && todos.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100">
          {todos.map((t) => (
            <TodoItem key={t.id} todo={t} onToggle={onToggle} onRename={onRename} onRemove={onRemove} />
          ))}
        </ul>
      )}
    </section>
  );
}
