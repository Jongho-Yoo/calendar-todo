"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function TopBar({ email }: { email: string }) {
  const router = useRouter();

  async function logout() {
    try {
      await api<void>("/api/auth/logout", { method: "POST" });
    } catch {
      // 이미 로그인이 풀렸어도 로그인 화면으로 보낸다
    }
    router.replace("/login");
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2 text-[15px] font-bold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-stone-900 text-xs font-bold text-white">18</span>
          달력 투두
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-stone-500 sm:inline">{email}</span>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg px-3 py-1.5 font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
          >
            로그아웃
          </button>
        </div>
      </div>
    </header>
  );
}
