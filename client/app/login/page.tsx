import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-stone-900 text-lg font-bold text-white">18</span>
        <h1 className="text-2xl font-bold tracking-tight">달력 투두</h1>
        <p className="mt-1 text-sm text-stone-500">날짜마다 따로 적는 할 일</p>
      </div>
      <AuthForm />
    </main>
  );
}
