"use client";

import { useState, type KeyboardEvent } from "react";
import type { Todo } from "@/lib/api";

type Props = {
  todo: Todo;
  onToggle: (todo: Todo) => void;
  // 성공하면 null, 실패하면 보여 줄 문구
  onRename: (id: number, title: string) => Promise<string | null>;
  onRemove: (id: number) => void;
};

export default function TodoItem({ todo, onToggle, onRename, onRemove }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(todo.title);
  const [error, setError] = useState<string | null>(null);

  function startEdit() {
    setDraft(todo.title);
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setError(null);
  }

  async function save() {
    const message = await onRename(todo.id, draft);
    if (message) {
      setError(message);
    } else {
      setEditing(false);
      setError(null);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return; // 한글을 조합하는 중의 Enter 는 무시
    if (e.key === "Enter") save();
    if (e.key === "Escape") cancel();
  }

  // 고치는 중
  if (editing) {
    return (
      <li className="flex flex-wrap items-center gap-2 py-3">
        <input
          type="checkbox"
          checked={todo.done}
          onChange={() => onToggle(todo)}
          className="size-5 shrink-0 cursor-pointer accent-emerald-600"
        />
        <input
          type="text"
          autoFocus
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          className={`ml-1 min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 outline-none focus:ring-4 ${
            error ? "border-rose-400 focus:ring-rose-100" : "border-stone-900 focus:ring-stone-100"
          }`}
        />
        <button
          type="button"
          onClick={save}
          className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-stone-700"
        >
          저장
        </button>
        <button
          type="button"
          onClick={cancel}
          className="rounded-lg px-3 py-1.5 text-sm text-stone-500 hover:bg-stone-100"
        >
          취소
        </button>
        <p className={`w-full pl-8 text-xs ${error ? "text-rose-600" : "text-stone-400"}`}>
          {error ?? "Enter 저장 · Esc 취소"}
        </p>
      </li>
    );
  }

  // 보통 (끝낸 것은 줄이 그어진다)
  return (
    <li className="flex items-center gap-2 py-3">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={todo.done}
          onChange={() => onToggle(todo)}
          className="size-5 shrink-0 cursor-pointer accent-emerald-600"
        />
        <span className={`truncate ${todo.done ? "text-stone-400 line-through" : ""}`}>{todo.title}</span>
      </label>
      <button
        type="button"
        aria-label="고치기"
        onClick={startEdit}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
      >
        ✎
      </button>
      <button
        type="button"
        aria-label="지우기"
        onClick={() => onRemove(todo.id)}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-stone-400 hover:bg-rose-50 hover:text-rose-600"
      >
        ✕
      </button>
    </li>
  );
}
