"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { migrateGuestData } from "@/app/actions/migrate";
import { clearGuest, hasGuestData, readGuest } from "@/lib/guest/store";

type State =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; total: number }
  | { status: "error"; message?: string };

/**
 * 로그인·회원가입이 끝난 뒤 한 번 실행된다.
 * 브라우저(localStorage)에 게스트 기록이 남아 있으면 계정 DB 로 옮기고, 끝나면 저장소를 비운다.
 * (중복 이관을 막기 위해 성공한 경우에만 지운다.)
 */
export function GuestMigrator() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle" });
  const [dismissed, setDismissed] = useState(false);
  const started = useRef(false);
  // 화면이 사라진 뒤에 도착한 응답으로 setState 하지 않기 위한 플래그.
  // (Strict Mode 의 effect 재실행에서도 이관이 한 번만 돌도록 started 와 분리해 둔다)
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!hasGuestData()) return;

    setState({ status: "running" });
    const tables = readGuest().tables as Record<string, unknown>;
    migrateGuestData({ tables })
      .then((result) => {
        if (cancelled.current) return;
        if (result.ok) {
          clearGuest();
          setState({ status: "done", total: result.total });
          router.refresh();
          return;
        }
        if (result.reason === "no-session") {
          // 아직 로그인 전(또는 세션 만료) — 기록은 그대로 둔다.
          setState({ status: "idle" });
          return;
        }
        if (result.reason === "empty") {
          clearGuest();
          setState({ status: "idle" });
          return;
        }
        setState({ status: "error", message: result.message });
      })
      .catch((error: unknown) => {
        if (cancelled.current) return;
        setState({ status: "error", message: error instanceof Error ? error.message : undefined });
      });
  }, [router]);

  if (dismissed) return null;

  if (state.status === "running") {
    return (
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6">
        <p className="rounded-full bg-slate-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg">
          게스트 기록을 계정으로 옮기는 중…
        </p>
      </div>
    );
  }

  if (state.status === "done") {
    return (
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6">
        <div className="flex w-full max-w-md items-start gap-3 rounded-2xl border border-brand-200 bg-white px-4 py-3 shadow-lg">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
            ✓
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">게스트 기록을 계정으로 옮겼습니다</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              {state.total}건을 저장했고, 브라우저 임시 저장은 비웠습니다. 이제 다른 기기에서 로그인해도 같은 기록이 보입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-50"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6">
        <div className="flex w-full max-w-md items-start gap-3 rounded-2xl border border-rose-200 bg-white px-4 py-3 shadow-lg">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">게스트 기록을 옮기지 못했습니다</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              기록은 이 브라우저에 그대로 남아 있습니다. 잠시 뒤 새로고침하면 다시 시도합니다.
              {state.message ? ` (${state.message})` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-50"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  return null;
}
