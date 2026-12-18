"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";

type Mode = "login" | "signup";

const inputClass = (hasError: boolean) =>
  `w-full rounded-xl border px-3.5 py-2.5 text-[15px] outline-none focus:ring-4 ${
    hasError
      ? "border-rose-400 focus:ring-rose-100"
      : "border-stone-300 focus:border-stone-900 focus:ring-stone-100"
  }`;

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({}); // 칸별 문구 (400)
  const [formError, setFormError] = useState<string | null>(null); // 칸 밑이 아닌 문구 (401)
  const [busy, setBusy] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setFields({});
    setFormError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFields({});
    setFormError(null);
    try {
      await api(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fields).length > 0) setFields(err.fields);
        else setFormError(err.message);
      } else {
        setFormError("알 수 없는 오류예요");
      }
      setBusy(false);
    }
  }

  const label = mode === "login" ? "로그인" : "가입";

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
      <div className="mb-6 grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-semibold" role="tablist">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`rounded-lg py-2 ${mode === m ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-900"}`}
          >
            {m === "login" ? "로그인" : "가입"}
          </button>
        ))}
      </div>

      <form className="space-y-4" noValidate onSubmit={submit}>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">이메일</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            aria-invalid={fields.email ? true : undefined}
            className={inputClass(!!fields.email)}
          />
          {fields.email && <span className="mt-1.5 block px-1 text-sm text-rose-600">{fields.email}</span>}
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            비밀번호 {mode === "signup" && <span className="font-normal text-stone-400">8자 이상</span>}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            aria-invalid={fields.password ? true : undefined}
            className={inputClass(!!fields.password)}
          />
          {fields.password && <span className="mt-1.5 block px-1 text-sm text-rose-600">{fields.password}</span>}
        </label>

        {formError && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 ring-1 ring-rose-200">{formError}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-stone-900 py-3 text-[15px] font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
        >
          {busy ? `${label}하는 중…` : label}
        </button>
      </form>
    </section>
  );
}
