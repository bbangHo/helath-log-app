import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { SetupNotice } from "@/components/setup-notice";
import { allowSignup, isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "로그인",
  description: "Health Log 로그인 · 회원가입. 게스트로 쌓은 기록은 로그인하면 계정으로 옮겨집니다.",
  robots: { index: false, follow: false },
};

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

        <Link
          href="/"
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:bg-slate-50"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-800">로그인 없이 게스트로 사용하기</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
              기록은 이 브라우저에만 저장됩니다. 나중에 로그인·회원가입하면 그대로 계정으로 옮겨 드립니다.
            </span>
          </span>
          <span aria-hidden className="shrink-0 text-slate-400">
            →
          </span>
        </Link>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
          이메일로 로그인하면 기록이 계정에 저장되어 다른 기기에서도 이어집니다. 게스트 기록은 그 브라우저에만 남습니다.
        </p>
      </div>
    </main>
  );
}

export const dynamic = "force-dynamic";
