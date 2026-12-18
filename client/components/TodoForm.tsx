"use client";

import { useState, type FormEvent } from "react";

type Props = {
  // 성공하면 null, 실패하면 빨간 글씨로 보여 줄 문구를 돌려준다
  onAdd: (title: string) => Promise<string | null>;
};

export default function TodoForm({ onAdd }: Props) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const message = await onAdd(title);
    setBusy(false);
    if (message) {
      setError(message);
    } else {
      setTitle("");
      setError(null);
    }
  }

  return (
    <>
      <form className="flex gap-2" noValidate onSubmit={submit}>
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
          placeholder="할 일을 적고 Enter"
          aria-invalid={error ? true : undefined}
          className={`min-w-0 flex-1 rounded-xl border bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-stone-400 focus:ring-4 ${
            error
              ? "border-rose-400 focus:ring-rose-100"
              : "border-stone-300 focus:border-stone-900 focus:ring-stone-100"
          }`}
        />
        <button
          type="submit"
          disabled={busy}
          className="shrink-0 rounded-xl bg-stone-900 px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
        >
          추가
        </button>
      </form>
      {error && <p className="mt-1.5 px-1 text-sm text-rose-600">{error}</p>}
    </>
  );
}
