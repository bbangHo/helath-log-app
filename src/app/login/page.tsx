import { LoginForm } from "@/components/login-form";
import { SetupNotice } from "@/components/setup-notice";
import { allowSignup, isSupabaseConfigured } from "@/lib/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const params = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-50 via-slate-50 to-slate-50 px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/20">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12h4l2-5 3 10 2-5h7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Health Log</h1>
          <p className="mt-1 text-sm text-slate-500">식단 · 운동 · 체중 · 컨디션 기록</p>
        </div>

        <LoginForm
          next={params.next ?? "/"}
          allowSignup={allowSignup}
          initialError={params.error ? "로그인 처리가 완료되지 않았습니다. 다시 시도해 주세요." : null}
        />

        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
          개인 기록 앱입니다. 초대받은 계정만 사용하세요.
        </p>
      </div>
    </main>
  );
}

export const dynamic = "force-dynamic";
