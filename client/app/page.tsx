"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CalendarApp from "@/components/CalendarApp";
import TopBar from "@/components/TopBar";
import { api, ApiError } from "@/lib/api";

type User = { id: number; email: string };

// 문지기 화면: 로그인했는지 먼저 확인하고, 했으면 달력을, 안 했으면 로그인 화면으로 보낸다
export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    api<User>("/api/auth/me")
      .then((u) => {
        if (!ignore) setUser(u);
      })
      .catch((e) => {
        if (ignore) return;
        if (e instanceof ApiError && e.status === 401) router.replace("/login");
        else setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [router]);

  if (failed) {
    return (
      <div className="grid min-h-dvh place-items-center px-4 text-center text-sm text-stone-500">
        <div>
          <p className="font-semibold text-stone-700">서버에 닿지 않아요</p>
          <p className="mt-1">잠시 뒤 새로고침해 주세요.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="grid min-h-dvh place-items-center text-sm text-stone-400">불러오는 중…</div>;
  }

  return (
    <>
      <TopBar email={user.email} />
      <CalendarApp />
    </>
  );
}
