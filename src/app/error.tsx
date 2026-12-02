"use client";

import { useEffect } from "react";
import { buttonGhost, buttonPrimary } from "@/components/ui";

/** 루트 세그먼트 에러 바운더리 — 레이아웃까지 실패했을 때의 마지막 안전망 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Health Log</p>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
          페이지를 표시하지 못했습니다
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          네트워크나 Supabase 연결을 확인한 뒤 다시 시도해 주세요.
        </p>
        {error.digest ? (
          <p className="mt-2 text-[11px] text-slate-400">오류 코드: {error.digest}</p>
        ) : null}
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={() => reset()} className={buttonPrimary}>
            다시 시도
          </button>
          <a href="/" className={buttonGhost}>
            홈으로
          </a>
        </div>
      </div>
    </main>
  );
}
